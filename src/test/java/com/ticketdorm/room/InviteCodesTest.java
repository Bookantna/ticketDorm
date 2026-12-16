package com.ticketdorm.room;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class InviteCodesTest {

    @ParameterizedTest
    @ValueSource(strings = {"k7qx-m2pa", "K7QX M2PA", " k7QXm2pa ", "K7QX—M2PA"})
    void normalizesHumanInput(String raw) {
        assertThat(InviteCodes.normalize(raw)).isEqualTo("K7QXM2PA");
    }

    @Test
    void nullIsEmpty() {
        assertThat(InviteCodes.normalize(null)).isEmpty();
    }
}
