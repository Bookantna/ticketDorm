package com.ticketdorm.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import com.ticketdorm.common.ApiException;
import com.ticketdorm.config.AppProperties;

/** Simple in-memory brute-force guard keyed by username and client address. */
@Component
public class LoginThrottle {

    private final Map<String, Window> failures = new ConcurrentHashMap<>();
    private final Clock clock;
    private final int maxFailures;
    private final Duration window;

    public LoginThrottle(Clock clock, AppProperties props) {
        this.clock = clock;
        this.maxFailures = props.login() != null && props.login().maxFailures() > 0 ? props.login().maxFailures() : 8;
        this.window = props.login() != null && props.login().window() != null ? props.login().window()
                : Duration.ofMinutes(15);
    }

    public void check(String username, String client) {
        Window w = failures.get(key(username, client));
        Instant now = clock.instant();
        if (w != null && w.until.isAfter(now) && w.count >= maxFailures) {
            long minutes = Math.max(1, Duration.between(now, w.until).toMinutes());
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "too_many_attempts",
                    "Too many attempts. Try again in " + minutes + " minute" + (minutes == 1 ? "" : "s") + ".");
        }
    }

    public void failed(String username, String client) {
        Instant now = clock.instant();
        failures.compute(key(username, client), (k, w) -> {
            if (w == null || w.until.isBefore(now)) {
                return new Window(1, now.plus(window));
            }
            return new Window(w.count + 1, w.until);
        });
        if (failures.size() > 10_000) {
            failures.entrySet().removeIf(e -> e.getValue().until.isBefore(now));
        }
    }

    public void succeeded(String username, String client) {
        failures.remove(key(username, client));
    }

    private static String key(String username, String client) {
        return (username == null ? "" : username.toLowerCase(Locale.ROOT)) + "|" + client;
    }

    private record Window(int count, Instant until) {
    }
}
