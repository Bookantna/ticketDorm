package com.ticketdorm.room;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "rooms")
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String number;

    @Column(length = 40)
    private String floor;

    @Column(length = 255)
    private String description;

    @Column(name = "invite_code", nullable = false, unique = true, length = 16)
    private String inviteCode;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Room() {
    }

    public Room(String number, String floor, String description, String inviteCode, Instant createdAt) {
        this.number = number;
        this.floor = floor;
        this.description = description;
        this.inviteCode = inviteCode;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public String getNumber() { return number; }
    public String getFloor() { return floor; }
    public String getDescription() { return description; }
    public String getInviteCode() { return inviteCode; }
    public Instant getCreatedAt() { return createdAt; }

    public void setFloor(String floor) { this.floor = floor; }
    public void setDescription(String description) { this.description = description; }
    public void setInviteCode(String inviteCode) { this.inviteCode = inviteCode; }
}
