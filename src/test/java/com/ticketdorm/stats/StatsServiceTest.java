package com.ticketdorm.stats;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.ticketdorm.ticket.Category;
import com.ticketdorm.ticket.Priority;
import com.ticketdorm.ticket.TicketFacts;
import com.ticketdorm.ticket.TicketStatus;

class StatsServiceTest {

    private static final Instant NOW = Instant.parse("2026-03-15T12:00:00Z");

    private static TicketFacts fact(TicketStatus s, Priority p, Category c, int createdDaysAgo, Integer resolvedDaysAgo,
            Long assignee) {
        return new TicketFacts(s, p, c, NOW.minus(Duration.ofDays(createdDaysAgo)),
                resolvedDaysAgo == null ? null : NOW.minus(Duration.ofDays(resolvedDaysAgo)), assignee, 1L);
    }

    @Test
    void emptyDormHasZerosAndAFullChartWindow() {
        StatsService.Overview o = StatsService.compute(List.of(), 1L, NOW);
        assertThat(o.active()).isZero();
        assertThat(o.avgResolutionHours()).isNull();
        assertThat(o.daily()).hasSize(14);
        assertThat(o.daily().getLast().date()).isEqualTo(LocalDate.parse("2026-03-15"));
        assertThat(o.daily().getFirst().date()).isEqualTo(LocalDate.parse("2026-03-02"));
    }

    @Test
    void countsAndAverages() {
        List<TicketFacts> facts = List.of(
                fact(TicketStatus.OPEN, Priority.URGENT, Category.PLUMBING, 1, null, null),
                fact(TicketStatus.OPEN, Priority.LOW, Category.PLUMBING, 2, null, 7L),
                fact(TicketStatus.IN_PROGRESS, Priority.HIGH, Category.ELECTRICAL, 3, null, 7L),
                fact(TicketStatus.RESOLVED, Priority.NORMAL, Category.INTERNET, 4, 2, 9L),
                fact(TicketStatus.RESOLVED, Priority.NORMAL, Category.INTERNET, 10, 9, 9L),
                fact(TicketStatus.CANCELLED, Priority.LOW, Category.OTHER, 40, null, null));

        StatsService.Overview o = StatsService.compute(facts, 7L, NOW);
        assertThat(o.open()).isEqualTo(2);
        assertThat(o.inProgress()).isEqualTo(1);
        assertThat(o.active()).isEqualTo(3);
        assertThat(o.resolved()).isEqualTo(2);
        assertThat(o.cancelled()).isEqualTo(1);
        assertThat(o.urgentActive()).isEqualTo(1);
        assertThat(o.unassigned()).isEqualTo(1);
        assertThat(o.assignedToMe()).isEqualTo(2);
        assertThat(o.resolvedLast7Days()).isEqualTo(1);
        assertThat(o.avgResolutionHours()).isEqualTo(36.0); // (48h + 24h) / 2
        assertThat(o.activeByCategory().getFirst().category()).isEqualTo(Category.PLUMBING);
        assertThat(o.daily().stream().mapToLong(StatsService.DayCount::created).sum()).isEqualTo(5);
        assertThat(o.daily().stream().mapToLong(StatsService.DayCount::resolved).sum()).isEqualTo(2);
    }
}
