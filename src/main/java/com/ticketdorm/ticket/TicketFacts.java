package com.ticketdorm.ticket;

import java.time.Instant;

/** Lightweight projection used for dashboards. */
public record TicketFacts(TicketStatus status, Priority priority, Category category, Instant createdAt,
        Instant resolvedAt, Long assigneeId, Long roomId) {
}
