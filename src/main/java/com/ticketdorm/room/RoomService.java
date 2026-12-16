package com.ticketdorm.room;

import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ticketdorm.common.ApiException;
import com.ticketdorm.room.RoomDtos.CreateRoomRequest;
import com.ticketdorm.room.RoomDtos.RoomView;
import com.ticketdorm.room.RoomDtos.UpdateRoomRequest;
import com.ticketdorm.ticket.TicketRepository;
import com.ticketdorm.ticket.TicketStatus;
import com.ticketdorm.user.Role;
import com.ticketdorm.user.User;
import com.ticketdorm.user.UserSummary;

@Service
@Transactional
public class RoomService {

    private final RoomRepository rooms;
    private final MembershipRepository memberships;
    private final TicketRepository tickets;
    private final InviteCodes inviteCodes;
    private final Clock clock;

    public RoomService(RoomRepository rooms, MembershipRepository memberships, TicketRepository tickets,
            InviteCodes inviteCodes, Clock clock) {
        this.rooms = rooms;
        this.memberships = memberships;
        this.tickets = tickets;
        this.inviteCodes = inviteCodes;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<RoomView> list(User user) {
        List<Room> visible = user.isCrew() ? rooms.findAllByOrderByNumberAsc() : rooms.findByMember(user.getId());
        Map<Long, Long> members = memberships.countPerRoom().stream()
                .collect(Collectors.toMap(MembershipRepository.RoomCount::getRoomId, MembershipRepository.RoomCount::getTotal));
        Map<Long, Long> open = tickets.countPerRoom(List.of(TicketStatus.OPEN, TicketStatus.IN_PROGRESS)).stream()
                .collect(Collectors.toMap(TicketRepository.RoomTicketCount::getRoomId, TicketRepository.RoomTicketCount::getTotal));
        return visible.stream()
                .map(r -> new RoomView(r.getId(), r.getNumber(), r.getFloor(), r.getDescription(), r.getInviteCode(),
                        members.getOrDefault(r.getId(), 0L), open.getOrDefault(r.getId(), 0L), null))
                .toList();
    }

    @Transactional(readOnly = true)
    public RoomView get(User user, Long id) {
        Room room = rooms.findById(id).orElseThrow(() -> ApiException.notFound("Room"));
        if (!user.isCrew() && !memberships.existsByUserIdAndRoomId(user.getId(), id)) {
            throw ApiException.notFound("Room");
        }
        return view(room);
    }

    public RoomView create(User user, CreateRoomRequest req) {
        requireStaff(user);
        String number = req.number().trim();
        if (rooms.existsByNumberIgnoreCase(number)) {
            throw ApiException.conflict("room_exists", "Room " + number + " already exists.");
        }
        Room room = rooms.save(new Room(number, blankToNull(req.floor()), blankToNull(req.description()),
                inviteCodes.next(), clock.instant()));
        return view(room);
    }

    public RoomView update(User user, Long id, UpdateRoomRequest req) {
        requireStaff(user);
        Room room = rooms.findById(id).orElseThrow(() -> ApiException.notFound("Room"));
        room.setFloor(blankToNull(req.floor()));
        room.setDescription(blankToNull(req.description()));
        return view(room);
    }

    public RoomView rotateInviteCode(User user, Long id) {
        requireStaff(user);
        Room room = rooms.findById(id).orElseThrow(() -> ApiException.notFound("Room"));
        room.setInviteCode(inviteCodes.next());
        return view(room);
    }

    public RoomView join(User user, String rawCode) {
        if (!user.is(Role.RESIDENT)) {
            throw ApiException.badRequest("residents_only", "Only residents join rooms with an invite code.");
        }
        Room room = rooms.findByInviteCode(InviteCodes.normalize(rawCode))
                .orElseThrow(() -> ApiException.badRequest("invalid_invite_code",
                        "That invite code doesn't match any room."));
        if (memberships.existsByUserIdAndRoomId(user.getId(), room.getId())) {
            throw ApiException.conflict("already_member", "You're already in room " + room.getNumber() + ".");
        }
        memberships.save(new Membership(user, room, clock.instant()));
        return view(room);
    }

    public void leave(User user, Long roomId) {
        Membership membership = memberships.findByUserIdAndRoomId(user.getId(), roomId)
                .orElseThrow(() -> ApiException.notFound("Membership"));
        memberships.delete(membership);
    }

    private RoomView view(Room room) {
        List<Membership> members = memberships.findByRoomWithUser(room.getId());
        long open = tickets.countPerRoom(List.of(TicketStatus.OPEN, TicketStatus.IN_PROGRESS)).stream()
                .filter(c -> c.getRoomId().equals(room.getId()))
                .mapToLong(TicketRepository.RoomTicketCount::getTotal)
                .sum();
        return new RoomView(room.getId(), room.getNumber(), room.getFloor(), room.getDescription(),
                room.getInviteCode(), members.size(), open,
                members.stream().map(m -> UserSummary.of(m.getUser())).toList());
    }

    private static void requireStaff(User user) {
        if (!user.is(Role.STAFF)) {
            throw ApiException.forbidden("Only staff can manage rooms.");
        }
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
