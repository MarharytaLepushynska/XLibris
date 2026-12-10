package com.group.xlibris.user.internal;


import com.group.xlibris.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    List<User> findByNameContainingIgnoreCase(String name, Pageable pageable);

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    boolean existsByEmailAndIdNot(String email, UUID id);

    @Modifying
    @Query("""
        update User u
        set u.successfulOwnerLoans = u.successfulOwnerLoans + 1
        where u.id = :id
        """)
    void incrementOwnerLoans(@Param("id") UUID id);

    @Modifying
    @Query("""
        update User u
        set u.successfulBorrowerLoans = u.successfulBorrowerLoans + 1
        where u.id = :id
        """)
    void incrementBorrowerLoans(@Param("id") UUID id);

    @Modifying
    @Query("""
        update User u
        set u.overdueReturnsCount = u.overdueReturnsCount + 1
        where u.id = :id
        """)
    void incrementOverdueReturns(@Param("id") UUID id);

    @Modifying
    @Query("update User u set u.ownerRating = :rating where u.id = :id")
    void updateOwnerRating(@Param("id") UUID id, @Param("rating") double rating);

    @Modifying
    @Query("update User u set u.borrowerRating = :rating where u.id = :id")
    void updateBorrowerRating(@Param("id") UUID id, @Param("rating") double rating);
}
