package com.ticketdorm.room;

import java.security.SecureRandom;
import java.util.Locale;

import org.springframework.stereotype.Component;

/** Generates unguessable, human friendly invite codes like {@code K7QX-M2PA}. */
@Component
public class InviteCodes {

    private static final char[] ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789".toCharArray();
    private static final int LENGTH = 8;

    private final SecureRandom random = new SecureRandom();
    private final RoomRepository rooms;

    public InviteCodes(RoomRepository rooms) {
        this.rooms = rooms;
    }

    public String next() {
        for (int attempt = 0; attempt < 20; attempt++) {
            StringBuilder sb = new StringBuilder(LENGTH);
            for (int i = 0; i < LENGTH; i++) {
                sb.append(ALPHABET[random.nextInt(ALPHABET.length)]);
            }
            String code = sb.toString();
            if (!rooms.existsByInviteCode(code)) {
                return code;
            }
        }
        throw new IllegalStateException("Could not allocate a unique invite code");
    }

    /** Accepts {@code k7qx-m2pa}, {@code K7QX M2PA} etc. and returns the canonical stored form. */
    public static String normalize(String raw) {
        if (raw == null) {
            return "";
        }
        return raw.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
    }
}
