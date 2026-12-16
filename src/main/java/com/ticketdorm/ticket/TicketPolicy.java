package com.ticketdorm.ticket;

import java.util.Collection;
import java.util.EnumSet;
import java.util.Set;

import com.ticketdorm.user.Role;
import com.ticketdorm.user.User;

/**
 * The single source of truth for who may do what to a ticket. Pure logic, no I/O.
 *
 * <pre>
 *   OPEN ──(crew)──▶ IN_PROGRESS ──(assignee/staff)──▶ RESOLVED
 *    │                   │                                │
 *    │                   └──(assignee/staff)──▶ OPEN      └──(reporter/staff)──▶ OPEN  (reopen)
 *    └──(reporter/staff)──▶ CANCELLED ──(staff)──▶ OPEN
 * </pre>
 */
public final class TicketPolicy {

    private TicketPolicy() {
    }

    public static boolean canView(User user, Ticket ticket, Collection<Long> memberRoomIds) {
        return user.isCrew() || ticket.isReportedBy(user) || memberRoomIds.contains(ticket.getRoom().getId());
    }

    public static boolean canEdit(User user, Ticket ticket) {
        if (user.is(Role.STAFF)) {
            return ticket.getStatus() != TicketStatus.CANCELLED;
        }
        return ticket.isReportedBy(user) && ticket.getStatus() == TicketStatus.OPEN;
    }

    /** Technicians may act on work that is theirs or nobody's yet. */
    private static boolean actsAsAssignee(User user, Ticket ticket) {
        return user.is(Role.STAFF)
                || (user.is(Role.TECHNICIAN) && (ticket.getAssignee() == null || ticket.isAssignedTo(user)));
    }

    public static Set<TicketStatus> transitions(User user, Ticket ticket) {
        Set<TicketStatus> next = EnumSet.noneOf(TicketStatus.class);
        boolean staff = user.is(Role.STAFF);
        boolean reporter = ticket.isReportedBy(user);
        switch (ticket.getStatus()) {
            case OPEN -> {
                if (actsAsAssignee(user, ticket)) {
                    next.add(TicketStatus.IN_PROGRESS);
                }
                if (reporter || staff) {
                    next.add(TicketStatus.CANCELLED);
                }
            }
            case IN_PROGRESS -> {
                if (actsAsAssignee(user, ticket)) {
                    next.add(TicketStatus.RESOLVED);
                    next.add(TicketStatus.OPEN);
                }
            }
            case RESOLVED -> {
                if (reporter || staff) {
                    next.add(TicketStatus.OPEN);
                }
            }
            case CANCELLED -> {
                if (staff) {
                    next.add(TicketStatus.OPEN);
                }
            }
        }
        return next;
    }

    public static boolean canAssign(User user, Ticket ticket, User target) {
        if (!ticket.getStatus().isActive()) {
            return false;
        }
        if (target != null && !target.is(Role.TECHNICIAN)) {
            return false;
        }
        if (user.is(Role.STAFF)) {
            return true;
        }
        if (user.is(Role.TECHNICIAN)) {
            boolean claimingSelf = target != null && target.getId().equals(user.getId()) && ticket.getAssignee() == null;
            boolean releasingSelf = target == null && ticket.isAssignedTo(user);
            return claimingSelf || releasingSelf;
        }
        return false;
    }

    public static boolean canDelete(User user) {
        return user.is(Role.STAFF);
    }
}
