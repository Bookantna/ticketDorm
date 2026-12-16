package com.ticketdorm.ticket;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;

import org.springframework.data.jpa.domain.Specification;

import com.ticketdorm.user.User;

import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;

final class TicketSpecifications {

    private TicketSpecifications() {
    }

    static Specification<Ticket> build(User user, Collection<Long> memberRoomIds, TicketFilter f) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (!user.isCrew()) {
                Predicate inMyRooms = memberRoomIds.isEmpty() ? cb.disjunction()
                        : root.get("room").get("id").in(memberRoomIds);
                predicates.add(cb.or(inMyRooms, cb.equal(root.get("reporter").get("id"), user.getId())));
            }
            if (f.status() != null && !f.status().isEmpty()) {
                predicates.add(root.get("status").in(f.status()));
            }
            if (f.priority() != null && !f.priority().isEmpty()) {
                predicates.add(root.get("priority").in(f.priority()));
            }
            if (f.category() != null && !f.category().isEmpty()) {
                predicates.add(root.get("category").in(f.category()));
            }
            if (f.roomId() != null) {
                predicates.add(cb.equal(root.get("room").get("id"), f.roomId()));
            }
            if (Boolean.TRUE.equals(f.mine())) {
                predicates.add(cb.equal(root.get("reporter").get("id"), user.getId()));
            }
            if (f.assignee() != null && !f.assignee().isBlank()) {
                String a = f.assignee().trim().toLowerCase(Locale.ROOT);
                if (a.equals("me")) {
                    predicates.add(cb.equal(root.get("assignee").get("id"), user.getId()));
                } else if (a.equals("unassigned")) {
                    predicates.add(cb.isNull(root.get("assignee")));
                } else if (a.matches("\\d+")) {
                    predicates.add(cb.equal(root.get("assignee").get("id"), Long.valueOf(a)));
                }
            }
            if (f.q() != null && !f.q().isBlank()) {
                String q = f.q().trim();
                String idCandidate = q.startsWith("#") ? q.substring(1) : q;
                String like = "%" + q.toLowerCase(Locale.ROOT).replace("%", "\\%").replace("_", "\\_") + "%";
                Predicate text = cb.or(cb.like(cb.lower(root.get("title")), like, '\\'),
                        cb.like(cb.lower(root.get("description")), like, '\\'),
                        cb.like(cb.lower(root.get("room").get("number")), like, '\\'));
                if (idCandidate.matches("\\d{1,18}")) {
                    text = cb.or(text, cb.equal(root.get("id"), Long.valueOf(idCandidate)));
                }
                predicates.add(text);
            }

            // Ordering is only meaningful for the data query, never for the count query.
            if (query != null && query.getResultType() != Long.class && query.getResultType() != long.class) {
                String sort = f.sort() == null ? "newest" : f.sort();
                switch (sort) {
                    case "oldest" -> query.orderBy(cb.asc(root.get("createdAt")), cb.asc(root.get("id")));
                    case "updated" -> query.orderBy(cb.desc(root.get("updatedAt")), cb.desc(root.get("id")));
                    case "priority" -> {
                        Expression<Integer> rank = cb.<Integer>selectCase()
                                .when(cb.equal(root.get("priority"), Priority.URGENT), 0)
                                .when(cb.equal(root.get("priority"), Priority.HIGH), 1)
                                .when(cb.equal(root.get("priority"), Priority.NORMAL), 2)
                                .otherwise(3);
                        query.orderBy(cb.asc(rank), cb.desc(root.get("createdAt")), cb.desc(root.get("id")));
                    }
                    default -> query.orderBy(cb.desc(root.get("createdAt")), cb.desc(root.get("id")));
                }
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}
