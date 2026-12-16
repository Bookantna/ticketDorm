package com.ticketdorm.ticket;

import java.time.Instant;

import com.ticketdorm.user.User;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** Append-only audit trail of everything that happened to a ticket. */
@Entity
@Table(name = "ticket_events")
public class TicketEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ticket_id")
    private Ticket ticket;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "actor_id")
    private User actor;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private EventType type;

    @Column(name = "from_value", length = 80)
    private String fromValue;

    @Column(name = "to_value", length = 80)
    private String toValue;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected TicketEvent() {
    }

    public TicketEvent(Ticket ticket, User actor, EventType type, String fromValue, String toValue, Instant createdAt) {
        this.ticket = ticket;
        this.actor = actor;
        this.type = type;
        this.fromValue = fromValue;
        this.toValue = toValue;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Ticket getTicket() { return ticket; }
    public User getActor() { return actor; }
    public EventType getType() { return type; }
    public String getFromValue() { return fromValue; }
    public String getToValue() { return toValue; }
    public Instant getCreatedAt() { return createdAt; }
}
