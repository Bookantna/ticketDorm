package com.ticketdorm.room;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MembershipRepository extends JpaRepository<Membership, Long> {

    boolean existsByUserIdAndRoomId(Long userId, Long roomId);

    Optional<Membership> findByUserIdAndRoomId(Long userId, Long roomId);

    @Query("select m from Membership m join fetch m.user where m.room.id = :roomId order by m.joinedAt")
    List<Membership> findByRoomWithUser(Long roomId);

    @Query("select m.room.id as roomId, count(m) as total from Membership m group by m.room.id")
    List<RoomCount> countPerRoom();

    @Query("select m.room.id from Membership m where m.user.id = :userId")
    List<Long> roomIdsOf(Long userId);

    interface RoomCount {
        Long getRoomId();
        Long getTotal();
    }
}
