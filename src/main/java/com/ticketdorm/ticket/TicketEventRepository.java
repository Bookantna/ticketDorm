package com.ticketdorm.ticket;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface TicketEventRepository extends JpaRepository<TicketEvent, Long> {

    @Query("select e from TicketEvent e join fetch e.actor where e.ticket.id = :ticketId order by e.createdAt, e.id")
    List<TicketEvent> findForTicket(Long ticketId);
}
