package com.ticketdorm.auth;

import java.time.Instant;
import java.util.List;

import com.ticketdorm.ticket.TicketDtos.RoomRef;
import com.ticketdorm.user.Role;
import com.ticketdorm.user.User;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record LoginRequest(
            @NotBlank(message = "Enter your username") String username,
            @NotBlank(message = "Enter your password") String password) {
    }

    public record RegisterRequest(
            @NotBlank(message = "Pick a username")
            @Size(min = 3, max = 32, message = "Usernames are 3 to 32 characters")
            @Pattern(regexp = "[A-Za-z0-9._-]+", message = "Use letters, digits, dots, dashes or underscores")
            String username,
            @NotBlank(message = "Enter your email")
            @Email(message = "That doesn't look like an email address")
            @Size(max = 255) String email,
            @NotBlank(message = "Tell us your name")
            @Size(max = 80, message = "Keep your name under 80 characters") String displayName,
            @NotBlank(message = "Choose a password")
            @Size(min = 8, max = 128, message = "Passwords need at least 8 characters") String password,
            @NotBlank(message = "Enter the invite code from your room") String inviteCode) {
    }

    public record UpdateProfileRequest(
            @NotBlank(message = "Tell us your name")
            @Size(max = 80, message = "Keep your name under 80 characters") String displayName,
            @NotBlank(message = "Enter your email")
            @Email(message = "That doesn't look like an email address")
            @Size(max = 255) String email) {
    }

    public record ChangePasswordRequest(
            @NotBlank(message = "Enter your current password") String currentPassword,
            @NotBlank(message = "Choose a new password")
            @Size(min = 8, max = 128, message = "Passwords need at least 8 characters") String newPassword) {
    }

    public record Me(Long id, String username, String displayName, String email, Role role, List<RoomRef> rooms,
            Instant createdAt) {

        public static Me of(User u, List<RoomRef> rooms) {
            return new Me(u.getId(), u.getUsername(), u.getDisplayName(), u.getEmail(), u.getRole(), rooms,
                    u.getCreatedAt());
        }
    }

    public record SessionResponse(Me user, String token, Instant expiresAt) {
    }
}
