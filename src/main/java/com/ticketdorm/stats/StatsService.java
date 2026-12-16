package com.ticketdorm.stats;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ticketdorm.room.MembershipRepository;
import com.ticketdorm.ticket.Category;
import com.ticketdorm.ticket.Priority;
import com.ticketdorm.ticket.TicketFacts;
import com.ticketdorm.ticket.TicketRepository;
import com.ticketdorm.ticket.TicketStatus;
import com.ticketdorm.user.User;

@Service
@Transactional(readOnly = true)
public class StatsService {

    static final int DAYS = 14;

    private final TicketRepository tickets;
    private final MembershipRepository memberships;
    private final Clock clock;

    public StatsService(TicketRepository tickets, MembershipRepository memberships, Clock clock) {
        this.tickets = tickets;
        this.memberships = memberships;
        this.clock = clock;
    }

    public record DayCount(LocalDate date, long created, long resolved) {
    }

    public record CategoryCount(Category category, long count) {
    }

    public record Overview(long open, long inProgress, long resolved, long cancelled, long active, long urgentActive,
            long unassigned, long assignedToMe, long resolvedLast7Days, Double avgResolutionHours,
            List<DayCount> daily, List<CategoryCount> activeByCategory) {
    }

    public Overview overview(User user) {
        List<TicketFacts> facts;
        if (user.isCrew()) {
            facts = tickets.allFacts();
        } else {
            List<Long> roomIds = memberships.roomIdsOf(user.getId());
            facts = roomIds.isEmpty() ? List.of() : tickets.factsForRooms(roomIds);
        }
        return compute(facts, user.getId(), clock.instant());
    }

    static Overview compute(List<TicketFacts> facts, Long userId, Instant now) {
        Map<TicketStatus, Long> byStatus = new EnumMap<>(TicketStatus.class);
        Map<Category, Long> byCategory = new EnumMap<>(Category.class);
        long urgent = 0, unassigned = 0, mine = 0, resolved7 = 0;
        long resolutionSeconds = 0, resolutionCount = 0;
        Instant weekAgo = now.minus(Duration.ofDays(7));
        Instant monthAgo = now.minus(Duration.ofDays(30));

        LocalDate today = LocalDate.ofInstant(now, ZoneOffset.UTC);
        LocalDate first = today.minusDays(DAYS - 1);
        long[] created = new long[DAYS];
        long[] resolvedDaily = new long[DAYS];

        for (TicketFacts f : facts) {
            byStatus.merge(f.status(), 1L, Long::sum);
            if (f.status().isActive()) {
                byCategory.merge(f.category(), 1L, Long::sum);
                if (f.priority() == Priority.URGENT) urgent++;
                if (f.assigneeId() == null) unassigned++;
                if (userId.equals(f.assigneeId())) mine++;
            }
            int createdIdx = (int) (LocalDate.ofInstant(f.createdAt(), ZoneOffset.UTC).toEpochDay() - first.toEpochDay());
            if (createdIdx >= 0 && createdIdx < DAYS) created[createdIdx]++;

            if (f.status() == TicketStatus.RESOLVED && f.resolvedAt() != null) {
                if (f.resolvedAt().isAfter(weekAgo)) resolved7++;
                if (f.resolvedAt().isAfter(monthAgo)) {
                    resolutionSeconds += Duration.between(f.createdAt(), f.resolvedAt()).toSeconds();
                    resolutionCount++;
                }
                int idx = (int) (LocalDate.ofInstant(f.resolvedAt(), ZoneOffset.UTC).toEpochDay() - first.toEpochDay());
                if (idx >= 0 && idx < DAYS) resolvedDaily[idx]++;
            }
        }

        List<DayCount> daily = new ArrayList<>(DAYS);
        for (int i = 0; i < DAYS; i++) {
            daily.add(new DayCount(first.plusDays(i), created[i], resolvedDaily[i]));
        }
        List<CategoryCount> cats = byCategory.entrySet().stream()
                .map(e -> new CategoryCount(e.getKey(), e.getValue()))
                .sorted(Comparator.comparingLong(CategoryCount::count).reversed())
                .toList();
        long open = byStatus.getOrDefault(TicketStatus.OPEN, 0L);
        long inProgress = byStatus.getOrDefault(TicketStatus.IN_PROGRESS, 0L);
        Double avg = resolutionCount == 0 ? null
                : Math.round(resolutionSeconds / 3600.0 / resolutionCount * 10) / 10.0;
        return new Overview(open, inProgress, byStatus.getOrDefault(TicketStatus.RESOLVED, 0L),
                byStatus.getOrDefault(TicketStatus.CANCELLED, 0L), open + inProgress, urgent, unassigned, mine,
                resolved7, avg, daily, cats);
    }
}
