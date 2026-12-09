package com.group.xlibris.user.dto;

import com.group.xlibris.user.AccountStatus;
import com.group.xlibris.user.Role;
import com.group.xlibris.user.User;

import java.time.Instant;
import java.util.UUID;

public record MyProfileResponse(
        UUID id,
        String name,
        String city,
        String photoURL,
        String email,
        String phone,
        Instant registrationDate,
        Role role,
        AccountStatus accountStatus,
        Double ownerRating,
        Double borrowerRating,
        int successfulOwnerLoans,
        int successfulBorrowerLoans,
        int overdueReturnsCount
) {
    public static MyProfileResponse from(User user) {
        return new MyProfileResponse(
                user.getId(),
                user.getName(),
                user.getCity(),
                user.getPhotoURL(),
                user.getEmail(),
                user.getPhone(),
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