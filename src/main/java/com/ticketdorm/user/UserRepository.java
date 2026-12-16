package com.ticketdorm.user;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByUsernameIgnoreCase(String username);

    boolean existsByUsernameIgnoreCase(String username);

    boolean existsByEmailIgnoreCase(String email);

    List<User> findAllByOrderByRoleAscDisplayNameAsc();

    List<User> findByRoleOrderByDisplayNameAsc(Role role);

    long countByRole(Role role);
}
