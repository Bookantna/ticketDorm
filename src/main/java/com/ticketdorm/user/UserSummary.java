package com.ticketdorm.user;

/** The public face of a user, safe to embed anywhere. */
public record UserSummary(Long id, String username, String displayName, Role role) {

    public static UserSummary of(User u) {
        return u == null ? null : new UserSummary(u.getId(), u.getUsername(), u.getDisplayName(), u.getRole());
    }
}
