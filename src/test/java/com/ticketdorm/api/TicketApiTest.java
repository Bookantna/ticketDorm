package com.ticketdorm.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

@DisplayName("Tickets API")
class TicketApiTest extends ApiTestSupport {

    String maya, leo, priya, kai, somchai, noor;
    long mayaRoom, priyaRoom;

    @BeforeEach
    void signIn() throws Exception {
        maya = token("maya");
        leo = token("leo");
        priya = token("priya");
        kai = token("kai");
        somchai = token("somchai");
        noor = token("noor");
        mayaRoom = roomOf(maya);
        priyaRoom = roomOf(priya);
    }

    private long userId(String token) throws Exception {
        return body(getAs(token, "/api/auth/me")).get("id").asLong();
    }

    @Nested
    @DisplayName("reporting")
    class Reporting {

        @Test
        void residentReportsIssueInOwnRoom() throws Exception {
            Map<String, Object> req = Map.of("title", "  Leaky radiator valve  ", "description", "Puddle under it.",
                    "category", "HEATING_COOLING", "priority", "HIGH", "roomId", mayaRoom);
            postAs(maya, "/api/tickets", req)
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.ticket.title").value("Leaky radiator valve"))
                    .andExpect(jsonPath("$.ticket.status").value("OPEN"))
                    .andExpect(jsonPath("$.ticket.room.number").value("204"))
                    .andExpect(jsonPath("$.ticket.reporter.username").value("maya"))
                    .andExpect(jsonPath("$.ticket.assignee").isEmpty())
                    .andExpect(jsonPath("$.description").value("Puddle under it."))
                    .andExpect(jsonPath("$.timeline[0].eventType").value("CREATED"))
                    .andExpect(jsonPath("$.permissions.canEdit").value(true))
                    .andExpect(jsonPath("$.permissions.transitions[0]").value("CANCELLED"));
        }

        @Test
        void residentCannotReportForSomeoneElsesRoom() throws Exception {
            Map<String, Object> req = Map.of("title", "Not my room", "description", "x", "category", "OTHER",
                    "priority", "LOW", "roomId", priyaRoom);
            postAs(maya, "/api/tickets", req)
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("forbidden"));
        }

        @Test
        void validationErrorsAreFieldByField() throws Exception {
            postAs(maya, "/api/tickets", Map.of("title", "ab", "description", "", "category", "OTHER"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors.title").value("Titles are 3 to 120 characters"))
                    .andExpect(jsonPath("$.errors.description").exists())
                    .andExpect(jsonPath("$.errors.priority").value("Pick a priority"))
                    .andExpect(jsonPath("$.errors.roomId").value("Pick a room"));
        }

        @Test
        void unknownRoomIs404() throws Exception {
            postAs(noor, "/api/tickets", Map.of("title", "Ghost room", "description", "x", "category", "OTHER",
                    "priority", "LOW", "roomId", 999_999)).andExpect(status().isNotFound());
        }

        @Test
        void unauthenticatedCannotTouchTickets() throws Exception {
            getAs(null, "/api/tickets").andExpect(status().isUnauthorized());
        }
    }

    @Nested
    @DisplayName("visibility")
    class Visibility {

        @Test
        void roommatesSeeEachOthersTickets_butOtherResidentsDoNot() throws Exception {
            long id = createTicket(maya, mayaRoom, unique("Roommate visible "));

            getAs(leo, "/api/tickets/{id}", id).andExpect(status().isOk());
            getAs(priya, "/api/tickets/{id}", id)
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.code").value("not_found"));

            JsonNode priyaList = body(getAs(priya, "/api/tickets?size=100"));
            for (JsonNode t : priyaList.get("content")) {
                assertThat(t.get("room").get("id").asLong()).isEqualTo(priyaRoom);
            }
        }

        @Test
        void crewSeesEverything() throws Exception {
            long id = createTicket(priya, priyaRoom, unique("Crew visible "));
            getAs(kai, "/api/tickets/{id}", id).andExpect(status().isOk());
            getAs(noor, "/api/tickets/{id}", id).andExpect(status().isOk());
        }

        @Test
        void missingTicketIs404() throws Exception {
            getAs(noor, "/api/tickets/{id}", 987_654).andExpect(status().isNotFound());
        }
    }

    @Nested
    @DisplayName("workflow")
    class Workflow {

        @Test
        void fullLifecycle_claimResolveReopen() throws Exception {
            long id = createTicket(maya, mayaRoom, unique("Lifecycle "));
            long kaiId = userId(kai);

            // Residents can't start work.
            postAs(maya, "/api/tickets/{id}/status", Map.of("status", "IN_PROGRESS"), id)
                    .andExpect(status().isForbidden());

            // Technician starts work and is auto-assigned.
            postAs(kai, "/api/tickets/{id}/status", Map.of("status", "IN_PROGRESS"), id)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.ticket.status").value("IN_PROGRESS"))
                    .andExpect(jsonPath("$.ticket.assignee.id").value(kaiId))
                    .andExpect(jsonPath("$.permissions.canEdit").value(false));

            // Another technician can't resolve Kai's work.
            postAs(somchai, "/api/tickets/{id}/status", Map.of("status", "RESOLVED"), id)
                    .andExpect(status().isForbidden());

            // Reporter can no longer edit once work started.
            patchAs(maya, "/api/tickets/{id}", Map.of("title", "Changed my mind"), id)
                    .andExpect(status().isForbidden());

            // Resolve with a note: becomes a comment on the timeline.
            JsonNode resolved = body(postAs(kai, "/api/tickets/{id}/status",
                    Map.of("status", "RESOLVED", "note", "Replaced the washer."), id));
            assertThat(resolved.get("ticket").get("status").asString()).isEqualTo("RESOLVED");
            assertThat(resolved.get("ticket").get("resolvedAt").isNull()).isFalse();
            assertThat(resolved.get("ticket").get("commentCount").asInt()).isEqualTo(1);
            JsonNode last = resolved.get("timeline").get(resolved.get("timeline").size() - 1);
            assertThat(last.get("kind").asString()).isEqualTo("COMMENT");
            assertThat(last.get("body").asString()).isEqualTo("Replaced the washer.");

            // Same status again is a conflict.
            postAs(kai, "/api/tickets/{id}/status", Map.of("status", "RESOLVED"), id)
                    .andExpect(status().isConflict());

            // Reporter reopens.
            postAs(maya, "/api/tickets/{id}/status", Map.of("status", "OPEN"), id)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.ticket.status").value("OPEN"))
                    .andExpect(jsonPath("$.ticket.resolvedAt").isEmpty());

            List<String> types = new ArrayList<>();
            for (JsonNode item : body(getAs(maya, "/api/tickets/{id}", id)).get("timeline")) {
                types.add(item.get("kind").asString().equals("EVENT") ? item.get("eventType").asString() : "COMMENT");
            }
            assertThat(types).containsExactly("CREATED", "ASSIGNED", "STATUS_CHANGED", "STATUS_CHANGED", "COMMENT",
                    "STATUS_CHANGED");
        }

        @Test
        void reporterCanCancelOpenTicket_andOnlyStaffCanRestoreIt() throws Exception {
            long id = createTicket(maya, mayaRoom, unique("Cancel me "));
            postAs(leo, "/api/tickets/{id}/status", Map.of("status", "CANCELLED"), id)
                    .andExpect(status().isForbidden());
            postAs(maya, "/api/tickets/{id}/status", Map.of("status", "CANCELLED"), id)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.permissions.transitions.length()").value(0));
            postAs(maya, "/api/tickets/{id}/status", Map.of("status", "OPEN"), id)
                    .andExpect(status().isForbidden());
            postAs(noor, "/api/tickets/{id}/status", Map.of("status", "OPEN"), id)
                    .andExpect(status().isOk());
        }

        @Test
        void reporterEditsWhileOpen_andPriorityChangesAreAudited() throws Exception {
            long id = createTicket(maya, mayaRoom, unique("Edit me "));
            patchAs(maya, "/api/tickets/{id}", Map.of("title", "Edited title", "priority", "URGENT"), id)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.ticket.title").value("Edited title"))
                    .andExpect(jsonPath("$.ticket.priority").value("URGENT"))
                    .andExpect(jsonPath("$.timeline[?(@.eventType == 'PRIORITY_CHANGED')].from").value("NORMAL"))
                    .andExpect(jsonPath("$.timeline[?(@.eventType == 'EDITED')]").exists());
            patchAs(leo, "/api/tickets/{id}", Map.of("title", "Roommate edit"), id)
                    .andExpect(status().isForbidden());
        }
    }

    @Nested
    @DisplayName("assignment")
    class Assignment {

        @Test
        void staffAssignsTechnicians_butNotResidents() throws Exception {
            long id = createTicket(maya, mayaRoom, unique("Assign "));
            long somchaiId = userId(somchai);
            postAs(noor, "/api/tickets/{id}/assignee", Map.of("assigneeId", somchaiId), id)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.ticket.assignee.username").value("somchai"));

            postAs(noor, "/api/tickets/{id}/assignee", Map.of("assigneeId", userId(leo)), id)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("not_a_technician"));

            Map<String, Object> unassign = new HashMap<>();
            unassign.put("assigneeId", null);
            postAs(noor, "/api/tickets/{id}/assignee", unassign, id)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.ticket.assignee").isEmpty())
                    .andExpect(jsonPath("$.timeline[?(@.eventType == 'UNASSIGNED')]").exists());
        }

        @Test
        void technicianClaimsUnassignedWork_butCannotStealIt() throws Exception {
            long id = createTicket(maya, mayaRoom, unique("Claim "));
            JsonNode before = body(getAs(kai, "/api/tickets/{id}", id));
            assertThat(before.get("permissions").get("canClaim").asBoolean()).isTrue();

            postAs(kai, "/api/tickets/{id}/assignee", Map.of("assigneeId", userId(kai)), id)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.ticket.assignee.username").value("kai"));
            postAs(somchai, "/api/tickets/{id}/assignee", Map.of("assigneeId", userId(somchai)), id)
                    .andExpect(status().isForbidden());
            postAs(maya, "/api/tickets/{id}/assignee", Map.of("assigneeId", userId(kai)), id)
                    .andExpect(status().isForbidden());
        }
    }

    @Nested
    @DisplayName("listing")
    class Listing {

        @Test
        void filtersBySearchStatusAndAssignee() throws Exception {
            String marker = unique("zebra");
            long id = createTicket(maya, mayaRoom, "Broken " + marker);

            getAs(maya, "/api/tickets?q={q}", marker)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.totalElements").value(1))
                    .andExpect(jsonPath("$.content[0].id").value(id));
            getAs(maya, "/api/tickets?q={q}", "#" + id)
                    .andExpect(jsonPath("$.content[0].id").value(id));
            getAs(maya, "/api/tickets?q={q}&status=RESOLVED", marker)
                    .andExpect(jsonPath("$.totalElements").value(0));

            postAs(kai, "/api/tickets/{id}/status", Map.of("status", "IN_PROGRESS"), id);
            JsonNode mine = body(getAs(kai, "/api/tickets?assignee=me&size=100"));
            assertThat(mine.get("content").findValuesAsString("title")).contains("Broken " + marker);
            for (JsonNode t : body(getAs(noor, "/api/tickets?assignee=unassigned&size=100")).get("content")) {
                assertThat(t.get("assignee").isNull()).isTrue();
            }
        }

        @Test
        void prioritySortPutsUrgentFirst_andPagingIsBounded() throws Exception {
            JsonNode page = body(getAs(noor, "/api/tickets?sort=priority&size=500"));
            assertThat(page.get("size").asInt()).isEqualTo(100);
            List<String> order = List.of("URGENT", "HIGH", "NORMAL", "LOW");
            int previous = 0;
            for (JsonNode t : page.get("content")) {
                int rank = order.indexOf(t.get("priority").asString());
                assertThat(rank).isGreaterThanOrEqualTo(previous);
                previous = rank;
            }
            getAs(noor, "/api/tickets?page=0&size=2")
                    .andExpect(jsonPath("$.content.length()").value(2))
                    .andExpect(jsonPath("$.size").value(2));
        }

        @Test
        void mineOnlyReturnsTicketsIReported() throws Exception {
            createTicket(leo, mayaRoom, unique("Leo's "));
            for (JsonNode t : body(getAs(maya, "/api/tickets?mine=true&size=100")).get("content")) {
                assertThat(t.get("reporter").get("username").asString()).isEqualTo("maya");
            }
        }
    }

    @Nested
    @DisplayName("comments and deletion")
    class CommentsAndDeletion {

        @Test
        void anyoneWhoCanSeeCanComment() throws Exception {
            long id = createTicket(maya, mayaRoom, unique("Comment "));
            postAs(leo, "/api/tickets/{id}/comments", Map.of("body", "  Same problem here  "), id)
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.ticket.commentCount").value(1))
                    .andExpect(jsonPath("$.timeline[1].body").value("Same problem here"))
                    .andExpect(jsonPath("$.timeline[1].actor.username").value("leo"));
            postAs(priya, "/api/tickets/{id}/comments", Map.of("body", "sneaky"), id)
                    .andExpect(status().isNotFound());
            postAs(leo, "/api/tickets/{id}/comments", Map.of("body", " "), id)
                    .andExpect(status().isBadRequest());
        }

        @Test
        void onlyStaffDeletes() throws Exception {
            long id = createTicket(maya, mayaRoom, unique("Delete "));
            deleteAs(maya, "/api/tickets/{id}", id).andExpect(status().isForbidden());
            deleteAs(kai, "/api/tickets/{id}", id).andExpect(status().isForbidden());
            deleteAs(noor, "/api/tickets/{id}", id).andExpect(status().isNoContent());
            getAs(noor, "/api/tickets/{id}", id).andExpect(status().isNotFound());
        }
    }
}
