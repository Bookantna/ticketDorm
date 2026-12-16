package com.ticketdorm.ticket;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.test.util.ReflectionTestUtils;

import com.ticketdorm.room.Room;
import com.ticketdorm.user.Role;
import com.ticketdorm.user.User;

@DisplayName("TicketPolicy: who may do what")
class TicketPolicyTest {

    private static final AtomicLong IDS = new AtomicLong();
    private static final Instant NOW = Instant.parse("2026-01-01T10:00:00Z");

    private final Room room = withId(new Room("204", null, null, "CODE", NOW));
    private final User reporter = user(Role.RESIDENT);
    private final User roommate = user(Role.RESIDENT);
    private final User tech = user(Role.TECHNICIAN);
    private final User otherTech = user(Role.TECHNICIAN);
    private final User staff = user(Role.STAFF);

    private static <T> T withId(T entity) {
        ReflectionTestUtils.setField(entity, "id", IDS.incrementAndGet());
        return entity;
    }

    private static User user(Role role) {
        return withId(new User("u" + IDS.get(), "u@x", "U", "hash", role, NOW));
    }

    private Ticket ticket(TicketStatus status, User assignee) {
        Ticket t = withId(new Ticket("t", "d", Category.OTHER, Priority.LOW, room, reporter, NOW));
        t.setStatus(status);
        t.setAssignee(assignee);
        return t;
    }

    @Test
    void openTicket() {
        Ticket t = ticket(TicketStatus.OPEN, null);
        assertThat(TicketPolicy.transitions(reporter, t)).containsExactly(TicketStatus.CANCELLED);
        assertThat(TicketPolicy.transitions(roommate, t)).isEmpty();
        assertThat(TicketPolicy.transitions(tech, t)).containsExactly(TicketStatus.IN_PROGRESS);
        assertThat(TicketPolicy.transitions(staff, t))
                .containsExactlyInAnyOrder(TicketStatus.IN_PROGRESS, TicketStatus.CANCELLED);
    }

    @Test
    void inProgressBelongsToItsAssignee() {
        Ticket t = ticket(TicketStatus.IN_PROGRESS, tech);
        assertThat(TicketPolicy.transitions(tech, t)).containsExactlyInAnyOrder(TicketStatus.RESOLVED, TicketStatus.OPEN);
        assertThat(TicketPolicy.transitions(otherTech, t)).isEmpty();
        assertThat(TicketPolicy.transitions(reporter, t)).isEmpty();
        assertThat(TicketPolicy.transitions(staff, t)).containsExactlyInAnyOrder(TicketStatus.RESOLVED, TicketStatus.OPEN);
    }

    @Test
    void resolvedCanBeReopenedByReporterOrStaff() {
        Ticket t = ticket(TicketStatus.RESOLVED, tech);
        assertThat(TicketPolicy.transitions(reporter, t)).containsExactly(TicketStatus.OPEN);
        assertThat(TicketPolicy.transitions(staff, t)).containsExactly(TicketStatus.OPEN);
        assertThat(TicketPolicy.transitions(tech, t)).isEmpty();
        assertThat(TicketPolicy.transitions(roommate, t)).isEmpty();
    }

    @Test
    void cancelledCanOnlyBeRestoredByStaff() {
        Ticket t = ticket(TicketStatus.CANCELLED, null);
        assertThat(TicketPolicy.transitions(reporter, t)).isEmpty();
        assertThat(TicketPolicy.transitions(staff, t)).containsExactly(TicketStatus.OPEN);
    }

    @Test
    void editing() {
        assertThat(TicketPolicy.canEdit(reporter, ticket(TicketStatus.OPEN, null))).isTrue();
        assertThat(TicketPolicy.canEdit(reporter, ticket(TicketStatus.IN_PROGRESS, tech))).isFalse();
        assertThat(TicketPolicy.canEdit(roommate, ticket(TicketStatus.OPEN, null))).isFalse();
        assertThat(TicketPolicy.canEdit(tech, ticket(TicketStatus.OPEN, null))).isFalse();
        assertThat(TicketPolicy.canEdit(staff, ticket(TicketStatus.RESOLVED, tech))).isTrue();
        assertThat(TicketPolicy.canEdit(staff, ticket(TicketStatus.CANCELLED, null))).isFalse();
    }

    @Test
    void assignment() {
        Ticket open = ticket(TicketStatus.OPEN, null);
        assertThat(TicketPolicy.canAssign(staff, open, tech)).isTrue();
        assertThat(TicketPolicy.canAssign(staff, open, reporter)).isFalse();
        assertThat(TicketPolicy.canAssign(tech, open, tech)).isTrue();
        assertThat(TicketPolicy.canAssign(tech, open, otherTech)).isFalse();
        assertThat(TicketPolicy.canAssign(reporter, open, tech)).isFalse();

        Ticket claimed = ticket(TicketStatus.IN_PROGRESS, tech);
        assertThat(TicketPolicy.canAssign(tech, claimed, null)).isTrue();
        assertThat(TicketPolicy.canAssign(otherTech, claimed, otherTech)).isFalse();
        assertThat(TicketPolicy.canAssign(staff, ticket(TicketStatus.RESOLVED, tech), otherTech)).isFalse();
    }

    @ParameterizedTest
    @EnumSource(TicketStatus.class)
    void visibility(TicketStatus status) {
        Ticket t = ticket(status, null);
        assertThat(TicketPolicy.canView(reporter, t, List.of())).isTrue();
        assertThat(TicketPolicy.canView(roommate, t, List.of(room.getId()))).isTrue();
        assertThat(TicketPolicy.canView(roommate, t, List.of(999L))).isFalse();
        assertThat(TicketPolicy.canView(tech, t, List.of())).isTrue();
        assertThat(TicketPolicy.canView(staff, t, List.of())).isTrue();
    }

    @Test
    void onlyStaffDeletes() {
        assertThat(TicketPolicy.canDelete(staff)).isTrue();
        assertThat(TicketPolicy.canDelete(tech)).isFalse();
        assertThat(TicketPolicy.canDelete(reporter)).isFalse();
    }
}
