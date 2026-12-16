package com.ticketdorm.room;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface RoomRepository extends JpaRepository<Room, Long> {

    Optional<Room> findByInviteCode(String inviteCode);

    boolean existsByNumberIgnoreCase(String number);

    boolean existsByInviteCode(String inviteCode);

    List<Room> findAllByOrderByNumberAsc();

    @Query("select m.room from Membership m where m.user.id = :userId order by m.room.number")
    List<Room> findByMember(Long userId);
}
