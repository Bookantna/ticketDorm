package com.ticketdorm.config;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("app")
public record AppProperties(Jwt jwt, Cookie cookie, Seed seed, Login login) {

    public record Jwt(String secret, Duration ttl) {
    }

    public record Cookie(boolean secure) {
    }

    public record Seed(boolean demo) {
    }

    public record Login(int maxFailures, Duration window) {
    }
}
