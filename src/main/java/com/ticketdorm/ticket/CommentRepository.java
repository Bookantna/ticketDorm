package com.ticketdorm.ticket;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CommentRepository extends JpaRepository<Comment, Long> {

    @Query("select c from Comment c join fetch c.author where c.ticket.id = :ticketId order by c.createdAt, c.id")
    List<Comment> findForTicket(Long ticketId);
}
