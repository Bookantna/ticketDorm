package com.ticketdorm.ticket;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface TicketRepository extends JpaRepository<Ticket, Long>, JpaSpecificationExecutor<Ticket> {

    @Override
    @EntityGraph(attributePaths = {"room", "reporter", "assignee"})
    Page<Ticket> findAll(Specification<Ticket> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"room", "reporter", "assignee"})
    @Query("select t from Ticket t where t.id = :id")
    Optional<Ticket> findDetailed(Long id);

    @Query("select t.room.id as roomId, count(t) as total from Ticket t where t.status in :statuses group by t.room.id")
    List<RoomTicketCount> countPerRoom(List<TicketStatus> statuses);

    @Query("""
            select new com.ticketdorm.ticket.TicketFacts(t.status, t.priority, t.category, t.createdAt, t.resolvedAt,
                   a.id, t.room.id)
            from Ticket t left join t.assignee a
            """)
    List<TicketFacts> allFacts();

    @Query("""
            select new com.ticketdorm.ticket.TicketFacts(t.status, t.priority, t.category, t.createdAt, t.resolvedAt,
                   a.id, t.room.id)
            from Ticket t left join t.assignee a
            where t.room.id in :roomIds
            """)
    List<TicketFacts> factsForRooms(List<Long> roomIds);

    interface RoomTicketCount {
        Long getRoomId();
        Long getTotal();
    }
}
