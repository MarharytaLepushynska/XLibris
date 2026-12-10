
package com.group.xlibris.user;

import com.group.xlibris.user.dto.*;
import com.group.xlibris.user.internal.CreateUserCommand;
import com.group.xlibris.user.internal.UpdateUserCommand;
import com.group.xlibris.user.internal.UserUpdateAdminCommand;

import java.util.List;
import java.util.UUID;

public interface UserService {
    UserResponse getUserById(UUID id);

    User getUserReferenceById(UUID id);

    List<UserResponse> getAllUsers(String name, int page, int size);

    UserContactInfo getContactInfoById(UUID targetUserId, UUID viewerId);

    UserResponse createUser(CreateUserCommand command);

    UserResponse updateUser(UUID id, UpdateUserCommand command, UUID requesterId);

    UserResponse updateUserAdmin(UUID id, UUID callerId, UserUpdateAdminCommand command);

    void removeUser(UUID id, UUID callerId);

    User getEntityById(UUID id);

    UUID getUserByEmail(String email);

    AccountStatus getAccountStatus(String email);

    AccountStatusResponse updateAccountStatus(
            UUID targetId,
            UUID callerId,
            AccountStatus status
    );

    List<ModerationUserResponse> getUsersForModeration(int page, int size);

    MyProfileResponse getMyProfile(String email);

    MyProfileResponse updateMyPreferences(
            String email,
            UserPreferencesRequest request
    );

    void changePassword(String email, ChangePasswordRequest request);

    void recordLoanCreated(UUID ownerId, UUID renterId);

    void recordOverdueReturn(UUID renterId);

    void updateLoanRating(UUID userId, boolean asOwner, double rating);
}
