package com.ticketdorm.room;

import java.util.List;

import com.ticketdorm.user.UserSummary;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class RoomDtos {

    private RoomDtos() {
    }

    public record RoomView(Long id, String number, String floor, String description, String inviteCode,
            long memberCount, long openTickets, List<UserSummary> members) {
    }

    public record CreateRoomRequest(
            @NotBlank(message = "Room number is required")
            @Size(max = 20, message = "Keep the room number under 20 characters")
            @Pattern(regexp = "[A-Za-z0-9 .\\-]+", message = "Use letters, digits, spaces, dots or dashes")
            String number,
            @Size(max = 40, message = "Keep the floor under 40 characters") String floor,
            @Size(max = 255, message = "Keep the description under 255 characters") String description) {
    }

    public record UpdateRoomRequest(
            @Size(max = 40, message = "Keep the floor under 40 characters") String floor,
            @Size(max = 255, message = "Keep the description under 255 characters") String description) {
    }

    public record JoinRoomRequest(@NotBlank(message = "Enter an invite code") String inviteCode) {
    }
}
