package com.ticketdorm.ticket;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ticketdorm.common.ApiException;
import com.ticketdorm.common.PageResponse;
import com.ticketdorm.room.MembershipRepository;
import com.ticketdorm.room.Room;
import com.ticketdorm.room.RoomRepository;
import com.ticketdorm.ticket.TicketDtos.CreateTicketRequest;
import com.ticketdorm.ticket.TicketDtos.Permissions;
import com.ticketdorm.ticket.TicketDtos.TicketDetail;
import com.ticketdorm.ticket.TicketDtos.TicketSummary;
import com.ticketdorm.ticket.TicketDtos.TimelineItem;
import com.ticketdorm.ticket.TicketDtos.TimelineKind;
import com.ticketdorm.ticket.TicketDtos.UpdateTicketRequest;
import com.ticketdorm.user.Role;
import com.ticketdorm.user.User;
import com.ticketdorm.user.UserRepository;
import com.ticketdorm.user.UserSummary;

@Service
@Transactional
public class TicketService {

    private static final int MAX_PAGE_SIZE = 100;

    private final TicketRepository tickets;
    private final CommentRepository comments;
    private final TicketEventRepository events;
    private final RoomRepository rooms;
    private final MembershipRepository memberships;
    private final UserRepository users;
    private final Clock clock;

    public TicketService(TicketRepository tickets, CommentRepository comments, TicketEventRepository events,
            RoomRepository rooms, MembershipRepository memberships, UserRepository users, Clock clock) {
        this.tickets = tickets;
        this.comments = comments;
        this.events = events;
        this.rooms = rooms;
        this.memberships = memberships;
        this.users = users;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<TicketSummary> list(User user, TicketFilter filter, int page, int size) {
        List<Long> roomIds = user.isCrew() ? List.of() : memberships.roomIdsOf(user.getId());
        int safeSize = Math.clamp(size, 1, MAX_PAGE_SIZE);
        Page<Ticket> result = tickets.findAll(TicketSpecifications.build(user, roomIds, filter),
                PageRequest.of(Math.max(page, 0), safeSize));
        return PageResponse.of(result, TicketSummary::of);
    }

    @Transactional(readOnly = true)
    public TicketDetail get(User user, Long id) {
        return detail(user, loadVisible(user, id));
    }

    public TicketDetail create(User user, CreateTicketRequest req) {
        Room room = rooms.findById(req.roomId()).orElseThrow(() -> ApiException.notFound("Room"));
        if (!user.isCrew() && !memberships.existsByUserIdAndRoomId(user.getId(), room.getId())) {
            throw ApiException.forbidden("You can only report issues for rooms you live in.");
        }
        Instant now = now();
        Ticket ticket = tickets.save(new Ticket(req.title().trim(), req.description().trim(), req.category(),
                req.priority(), room, user, now));
        events.save(new TicketEvent(ticket, user, EventType.CREATED, null, TicketStatus.OPEN.name(), now));
        return detail(user, ticket);
    }

    public TicketDetail update(User user, Long id, UpdateTicketRequest req) {
        Ticket ticket = loadVisible(user, id);
        if (!TicketPolicy.canEdit(user, ticket)) {
            throw ApiException.forbidden("This ticket can't be edited any more.");
        }
        Instant now = now();
        boolean edited = false;
        if (req.title() != null && !req.title().isBlank() && !req.title().trim().equals(ticket.getTitle())) {
            ticket.setTitle(req.title().trim());
            edited = true;
        }
        if (req.description() != null && !req.description().isBlank()
                && !req.description().trim().equals(ticket.getDescription())) {
            ticket.setDescription(req.description().trim());
            edited = true;
        }
        if (req.category() != null && req.category() != ticket.getCategory()) {
            ticket.setCategory(req.category());
            edited = true;
        }
        if (edited) {
            events.save(new TicketEvent(ticket, user, EventType.EDITED, null, null, now));
        }
        if (req.priority() != null && req.priority() != ticket.getPriority()) {
            events.save(new TicketEvent(ticket, user, EventType.PRIORITY_CHANGED, ticket.getPriority().name(),
                    req.priority().name(), now));
            ticket.setPriority(req.priority());
            edited = true;
        }
        if (edited) {
            ticket.touch(now);
        }
        return detail(user, ticket);
    }

    public TicketDetail changeStatus(User user, Long id, TicketStatus target, String note) {
        Ticket ticket = loadVisible(user, id);
        if (ticket.getStatus() == target) {
            throw ApiException.conflict("no_change", "The ticket is already " + label(target) + ".");
        }
        if (!TicketPolicy.transitions(user, ticket).contains(target)) {
            throw ApiException.forbidden("You can't move this ticket from " + label(ticket.getStatus()) + " to "
                    + label(target) + ".");
        }
        Instant now = now();
        TicketStatus from = ticket.getStatus();

        if (target == TicketStatus.IN_PROGRESS && user.is(Role.TECHNICIAN) && ticket.getAssignee() == null) {
            ticket.setAssignee(user);
            events.save(new TicketEvent(ticket, user, EventType.ASSIGNED, null, user.getDisplayName(), now));
        }
        ticket.setStatus(target);
        ticket.setResolvedAt(target == TicketStatus.RESOLVED ? now : null);
        ticket.touch(now);
        events.save(new TicketEvent(ticket, user, EventType.STATUS_CHANGED, from.name(), target.name(), now));

        if (note != null && !note.isBlank()) {
            comments.save(new Comment(ticket, user, note.trim(), now));
        }
        return detail(user, ticket);
    }

    public TicketDetail assign(User user, Long id, Long assigneeId) {
        Ticket ticket = loadVisible(user, id);
        User target = assigneeId == null ? null
                : users.findById(assigneeId).orElseThrow(() -> ApiException.notFound("Technician"));
        if (target != null && !target.is(Role.TECHNICIAN)) {
            throw ApiException.badRequest("not_a_technician", "Only technicians can be assigned work.");
        }
        if (!TicketPolicy.canAssign(user, ticket, target)) {
            throw ApiException.forbidden("You can't change who's on this ticket.");
        }
        User previous = ticket.getAssignee();
        if (Objects.equals(previous == null ? null : previous.getId(), assigneeId)) {
            return detail(user, ticket);
        }
        Instant now = now();
        ticket.setAssignee(target);
        ticket.touch(now);
        if (target == null) {
            events.save(new TicketEvent(ticket, user, EventType.UNASSIGNED, previous.getDisplayName(), null, now));
        } else {
            events.save(new TicketEvent(ticket, user, EventType.ASSIGNED,
                    previous == null ? null : previous.getDisplayName(), target.getDisplayName(), now));
        }
        return detail(user, ticket);
    }

    public TicketDetail comment(User user, Long id, String body) {
        Ticket ticket = loadVisible(user, id);
        Instant now = now();
        comments.save(new Comment(ticket, user, body.trim(), now));
        ticket.touch(now);
        return detail(user, ticket);
    }

    public void delete(User user, Long id) {
        Ticket ticket = loadVisible(user, id);
        if (!TicketPolicy.canDelete(user)) {
            throw ApiException.forbidden("Only staff can delete tickets.");
        }
        tickets.delete(ticket);
    }

    private Ticket loadVisible(User user, Long id) {
        Ticket ticket = tickets.findDetailed(id).orElseThrow(() -> ApiException.notFound("Ticket"));
        List<Long> roomIds = user.isCrew() ? List.of() : memberships.roomIdsOf(user.getId());
        if (!TicketPolicy.canView(user, ticket, roomIds)) {
            // Don't leak the existence of tickets in other rooms.
            throw ApiException.notFound("Ticket");
        }
        return ticket;
    }

    private TicketDetail detail(User user, Ticket ticket) {
        tickets.flush();
        List<TimelineItem> timeline = new ArrayList<>();
        for (TicketEvent e : events.findForTicket(ticket.getId())) {
            timeline.add(new TimelineItem("e-" + e.getId(), TimelineKind.EVENT, UserSummary.of(e.getActor()),
                    e.getCreatedAt(), null, e.getType(), e.getFromValue(), e.getToValue()));
        }
        List<Comment> ticketComments = comments.findForTicket(ticket.getId());
        for (Comment c : ticketComments) {
            timeline.add(new TimelineItem("c-" + c.getId(), TimelineKind.COMMENT, UserSummary.of(c.getAuthor()),
                    c.getCreatedAt(), c.getBody(), null, null, null));
        }
        timeline.sort(Comparator.comparing(TimelineItem::createdAt)
                .thenComparing(i -> i.kind() == TimelineKind.EVENT ? 0 : 1));

        Set<TicketStatus> transitions = TicketPolicy.transitions(user, ticket);
        boolean canClaim = user.is(Role.TECHNICIAN) && TicketPolicy.canAssign(user, ticket, user);
        boolean canAssign = user.is(Role.STAFF) && ticket.getStatus().isActive();
        Permissions permissions = new Permissions(TicketPolicy.canEdit(user, ticket), true, canAssign, canClaim,
                TicketPolicy.canDelete(user), transitions);

        TicketSummary summary = TicketSummary.of(ticket);
        // The @Formula count is not refreshed inside the transaction; use the fresh list size instead.
        summary = new TicketSummary(summary.id(), summary.title(), summary.category(), summary.priority(),
                summary.status(), summary.room(), summary.reporter(), summary.assignee(), ticketComments.size(),
                summary.createdAt(), summary.updatedAt(), summary.resolvedAt());
        return new TicketDetail(summary, ticket.getDescription(), timeline, permissions);
    }

    private Instant now() {
        return clock.instant();
    }

    private static String label(TicketStatus s) {
        return s.name().toLowerCase().replace('_', ' ');
    }
}
