package com.ticketdorm.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

@DisplayName("Rooms API")
class RoomApiTest extends ApiTestSupport {

    @Test
    void residentsSeeOnlyTheirRooms_crewSeesAll() throws Exception {
        JsonNode mine = body(getAs(token("maya"), "/api/rooms"));
        assertThat(mine.size()).isEqualTo(1);
        assertThat(mine.get(0).get("number").asString()).isEqualTo("204");
        assertThat(mine.get(0).get("inviteCode").asString()).isEqualTo("DEMO0204");
        assertThat(mine.get(0).get("memberCount").asLong()).isGreaterThanOrEqualTo(2);

        JsonNode all = body(getAs(token("kai"), "/api/rooms"));
        assertThat(all.size()).isGreaterThanOrEqualTo(12);
    }

    @Test
    void residentCannotOpenAnotherRoom() throws Exception {
        long priyaRoom = roomOf(token("priya"));
        getAs(token("maya"), "/api/rooms/{id}", priyaRoom).andExpect(status().isNotFound());
        getAs(token("priya"), "/api/rooms/{id}", priyaRoom)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.members[0].username").value("priya"));
    }

    @Test
    void staffCreatesRooms_withUniqueNumbers() throws Exception {
        String number = unique("R").substring(0, 8);
        String noor = token("noor");
        JsonNode created = body(postAs(noor, "/api/rooms",
                Map.of("number", number, "floor", "Fourth floor", "description", "Brand new")));
        assertThat(created.get("number").asString()).isEqualTo(number);
        assertThat(created.get("inviteCode").asString()).matches("[A-Z2-9]{8}");
        assertThat(created.get("memberCount").asLong()).isZero();

        postAs(noor, "/api/rooms", Map.of("number", number))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("room_exists"));
        postAs(token("maya"), "/api/rooms", Map.of("number", unique("X").substring(0, 6)))
                .andExpect(status().isForbidden());
        postAs(noor, "/api/rooms", Map.of("number", "<script>"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rotatingTheInviteCodeInvalidatesTheOldOne() throws Exception {
        String noor = token("noor");
        JsonNode room = body(postAs(noor, "/api/rooms", Map.of("number", unique("Q").substring(0, 7))));
        long id = room.get("id").asLong();
        String oldCode = room.get("inviteCode").asString();

        String newCode = body(postAs(noor, "/api/rooms/{id}/invite-code", null, id)).get("inviteCode").asString();
        assertThat(newCode).isNotEqualTo(oldCode);

        String resident = registerResident("DEMO0103");
        postAs(resident, "/api/rooms/join", Map.of("inviteCode", oldCode))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_invite_code"));
        postAs(resident, "/api/rooms/join", Map.of("inviteCode", newCode.toLowerCase().substring(0, 4) + "-"
                        + newCode.substring(4)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id));
        postAs(resident, "/api/rooms/join", Map.of("inviteCode", newCode))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("already_member"));

        assertThat(body(getAs(resident, "/api/rooms")).size()).isEqualTo(2);
        deleteAs(resident, "/api/rooms/{id}/membership", id).andExpect(status().isNoContent());
        assertThat(body(getAs(resident, "/api/rooms")).size()).isEqualTo(1);
    }

    @Test
    void crewDoesNotJoinRooms() throws Exception {
        postAs(token("kai"), "/api/rooms/join", Map.of("inviteCode", "DEMO0101"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("residents_only"));
    }

    @Test
    void staffUpdatesRoomDetails() throws Exception {
        String noor = token("noor");
        long id = body(postAs(noor, "/api/rooms", Map.of("number", unique("U").substring(0, 7)))).get("id").asLong();
        patchAs(noor, "/api/rooms/{id}", Map.of("floor", "Roof", "description", "Penthouse"), id)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.floor").value("Roof"));
        patchAs(token("kai"), "/api/rooms/{id}", Map.of("floor", "Basement"), id)
                .andExpect(status().isForbidden());
    }

    private String registerResident(String inviteCode) throws Exception {
        String username = unique("r");
        Map<String, Object> req = Map.of("username", username, "email", username + "@example.com",
                "displayName", "Room Hopper", "password", "longenough", "inviteCode", inviteCode);
        return body(mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/auth/register")
                        .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf())
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(req))))
                .get("token").asString();
    }
}
