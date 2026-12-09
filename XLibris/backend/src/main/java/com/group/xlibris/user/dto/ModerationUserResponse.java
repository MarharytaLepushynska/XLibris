package com.group.xlibris.user.dto;

import com.group.xlibris.user.AccountStatus;
import com.group.xlibris.user.Role;
import com.group.xlibris.user.User;

import java.time.Instant;
import java.util.UUID;

public record ModerationUserResponse(
        UUID id,
        String name,
        String email,
        String phone,
        String city,
        String photoUrl,
        Instant registrationDate,
        Role role,
        AccountStatus accountStatus,
        Double ownerRating,
        Double borrowerRating,
        int successfulOwnerLoans,
        int successfulBorrowerLoans,
        int overdueReturnsCount
) {
    public static ModerationUserResponse from(User user) {
        return new ModerationUserResponse(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getPhone(),
                user.getCity(),
                user.getPhotoURL(),
                user.getRegistrationDate(),
                user.getRole(),
                user.getAccountStatus(),
                user.getOwnerRating(),
                user.getBorrowerRating(),
                user.getSuccessfulOwnerLoans(),
                user.getSuccessfulBorrowerLoans(),
                user.getOverdueReturnsCount()
        );
    }
}
