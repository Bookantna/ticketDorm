package com.ticketdorm.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

@DisplayName("People & stats API")
class PeopleAndStatsApiTest extends ApiTestSupport {

    @Test
    void crewListsPeople_residentsCannot() throws Exception {
        JsonNode techs = body(getAs(token("noor"), "/api/users?role=TECHNICIAN"));
        assertThat(techs.findValuesAsString("username")).contains("kai", "somchai");
        assertThat(techs.findValuesAsString("role")).containsOnly("TECHNICIAN");
        getAs(token("maya"), "/api/users").andExpect(status().isForbidden());
    }

    @Test
    void staffAddsTeammates_butNotResidents() throws Exception {
        String noor = token("noor");
        String username = unique("tech");
        postAs(noor, "/api/users", Map.of("username", username, "email", username + "@example.com",
                        "displayName", "New Tech", "password", "longenough", "role", "TECHNICIAN"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("TECHNICIAN"));
        postAs(noor, "/api/users", Map.of("username", unique("res"), "email", unique("e") + "@example.com",
                        "displayName", "Nope", "password", "longenough", "role", "RESIDENT"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("use_invite_codes"));
        postAs(token("kai"), "/api/users", Map.of("username", unique("x"), "email", unique("e") + "@example.com",
                        "displayName", "Nope", "password", "longenough", "role", "STAFF"))
                .andExpect(status().isForbidden());
    }

    @Test
    void overviewIsScopedAndShapedForTheDashboard() throws Exception {
        JsonNode crew = body(getAs(token("noor"), "/api/stats/overview"));
        JsonNode resident = body(getAs(token("priya"), "/api/stats/overview"));

        assertThat(crew.get("daily").size()).isEqualTo(14);
        assertThat(crew.get("active").asLong())
                .isEqualTo(crew.get("open").asLong() + crew.get("inProgress").asLong());
        assertThat(crew.get("resolved").asLong()).isGreaterThanOrEqualTo(5);
        assertThat(crew.get("avgResolutionHours").isNumber()).isTrue();
        long crewTotal = crew.get("open").asLong() + crew.get("inProgress").asLong() + crew.get("resolved").asLong()
                + crew.get("cancelled").asLong();
        long residentTotal = resident.get("open").asLong() + resident.get("inProgress").asLong()
                + resident.get("resolved").asLong() + resident.get("cancelled").asLong();
        assertThat(residentTotal).isLessThan(crewTotal);
    }
}
