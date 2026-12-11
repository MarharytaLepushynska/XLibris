package com.group.xlibris.user.internal;

import com.group.xlibris.common.IdMismatch;
import com.group.xlibris.common.NotFoundException;
import com.group.xlibris.user.*;
import com.group.xlibris.user.dto.*;
import com.group.xlibris.common.AccessDeniedException;
import jakarta.transaction.Transactional;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;


import java.util.List;
import java.util.UUID;

@Service
public class UserServiceImpl implements UserService {
    private final UserRepository userRepository;
    private final UserLoanCheck userLoanCheck;


    private static final Logger log = LoggerFactory.getLogger(UserServiceImpl.class);
    private static final String USER_NOT_FOUND = "User not found";

    private final PasswordEncoder passwordEncoder;

    public UserServiceImpl(UserRepository userRepository, UserLoanCheck userLoanCheck, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.userLoanCheck = userLoanCheck;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public UserResponse getUserById(UUID id) {

        log.debug("Finding user by id={}", id);
        User user = findUserOrThrow(id);
        return UserResponse.from(user);
    }

    @Override
    public User getUserReferenceById(UUID id) {
        return userRepository.getReferenceById(id);
    }

    @Override
    public List<UserResponse> getAllUsers(String name, int page, int size) {

        log.debug("Fetching users: name={}, page={}, size={}", name, page, size);

        Pageable pageable = PageRequest.of(page, size, Sort.by("name").ascending());
        List<User> users = name == null
                ? userRepository.findAll(pageable).getContent()
                : userRepository.findByNameContainingIgnoreCase(name, pageable);

        return users.stream()
                .map(UserResponse::from)
                .toList();
    }

    @Override
    public UserContactInfo getContactInfoById(UUID targetUserId, UUID viewerId) {

        log.debug("Checking contact information access: targetUserId={}, viewerId={}", targetUserId, viewerId);

        User user = findUserOrThrow(targetUserId);
        if (!userLoanCheck.canViewContacts(targetUserId, viewerId)) {
            throw new ContactAccessDeniedException("No confirmed loan");
        }

        return new UserContactInfo(user.getEmail(), user.getPhone());
    }

    @Override
    public UserResponse createUser(CreateUserCommand command) {
        if (userRepository.existsByEmail(command.email())) {
            throw new DuplicateEmailException();
        }

        User user = User.create(command);
        user.setPassword(passwordEncoder.encode(command.password()));
        User saved = userRepository.save(user);
        log.info("User with id={} was created", saved.getId());
        log.atInfo().addArgument(() -> passwordEncoder.encode("demo-password")).log("Demo encoded password: {}");
        return UserResponse.from(saved);
    }

    @Override
    public UserResponse updateUser(UUID id, UpdateUserCommand command, UUID requesterId) {
        if (!id.equals(command.id())) {
            throw new IdMismatch("Id mismatch");
        }

        if (!id.equals(requesterId)) {
            throw new AccessDeniedException("User can only change their information");
        }

        if (userRepository.existsByEmailAndIdNot(command.email(), id)) {
            throw new DuplicateEmailException();
        }

        User user = findUserOrThrow(id);
        user.updateDetails(command);
        User updated = userRepository.save(user);
        log.info("User information with id={} was updated", updated.getId());
        return UserResponse.from(updated);
    }

    @Override
    public UserResponse updateUserAdmin(UUID id, UUID callerId, UserUpdateAdminCommand command) {
        if (!id.equals(command.id())) {
            throw new IdMismatch("Id mismatch");
        }

        User caller = findUserOrThrow(callerId);
        if(caller.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("Only admins can update roles and ratings");
        }

        User user = findUserOrThrow(id);
        user.updateDetails(command);
        User updated = userRepository.save(user);
        log.info("User information with id={} was updated by admin", updated.getId());
        return UserResponse.from(updated);
    }

    @Override
    public void removeUser(UUID id, UUID callerId) {
        if(!userRepository.existsById(id)) {
            throw new NotFoundException("User (id= " + id + ") was not found");
        }

        User caller = findUserOrThrow(callerId);
        if (!id.equals(callerId) && caller.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("User can only change their information");
        }

        if (userLoanCheck.hasActiveLoans(id)) {
            throw new UserHasActiveLoansException("User has active loans and cannot be deleted");
        }

        userRepository.deleteById(id);
        log.info("User with id={} was deleted", id);
    }

    private User findUserOrThrow(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("User (id= " + id + ") was not found"));
    }

    @Override
    public UUID getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .map(User::getId)
                .orElseThrow(() ->
                        new NotFoundException(USER_NOT_FOUND));
    }

    @Override
    public AccountStatus getAccountStatus(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new NotFoundException(USER_NOT_FOUND));

        return user.getAccountStatus();
    }

    @Override
    @Transactional
    public AccountStatusResponse updateAccountStatus(UUID targetId, UUID callerId, AccountStatus status) {
        User caller = findUserOrThrow(callerId);

        if (caller.getAccountStatus() != AccountStatus.ACTIVE
                || caller.getRole() == Role.USER
                || callerId.equals(targetId)) {
            throw new AccessDeniedException("You cannot change this account's status");
        }

        User target = findUserOrThrow(targetId);
        boolean canManageTarget = target.getRole() == Role.USER
                || (caller.getRole() == Role.ADMIN && target.getRole() == Role.MODERATOR);

        if (!canManageTarget) {
            throw new AccessDeniedException("You cannot change this account's status");
        }

        switch (status) {
            case BLOCKED -> target.block();
            case ACTIVE -> target.unblock();
        }
        return new AccountStatusResponse(target.getAccountStatus());
    }

    @Override
    public List<ModerationUserResponse> getUsersForModeration(int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("name", "id"));

        return userRepository.findAll(pageable)
                .map(ModerationUserResponse::from)
                .getContent();
    }

    @Override
    public User getEntityById(UUID id) {
        return findUserOrThrow(id);
    }

    @Override
    public MyProfileResponse getMyProfile(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new NotFoundException(USER_NOT_FOUND));

        return MyProfileResponse.from(user);
    }

    @Override
    @Transactional
    public MyProfileResponse updateMyPreferences(
            String email,
            UserPreferencesRequest request
    ) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new NotFoundException(USER_NOT_FOUND));

        user.updatePreferences(
                request.themeMode(),
                request.colorPalette()
        );

        User updated = userRepository.save(user);

        log.info("Preferences updated for user with id={}", updated.getId());

        return MyProfileResponse.from(updated);
    }


    @Override
    @Transactional
    public void changePassword(String email, ChangePasswordRequest request) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new NotFoundException(USER_NOT_FOUND));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new IllegalArgumentException("Поточний пароль неправильний.");
        }

        if (request.currentPassword().equals(request.newPassword())) {
            throw new IllegalArgumentException(
                    "Новий пароль має відрізнятися від поточного."
            );
        }

        user.setPassword(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        log.info("Password changed for user with id={}", user.getId());
    }

    @Override
    @Transactional
    public void recordLoanCreated(UUID ownerId, UUID renterId) {
        if (ownerId.compareTo(renterId) < 0) {
            userRepository.incrementOwnerLoans(ownerId);
            userRepository.incrementBorrowerLoans(renterId);
        } else {
            userRepository.incrementBorrowerLoans(renterId);
            userRepository.incrementOwnerLoans(ownerId);
        }
    }

    @Override
    public void recordOverdueReturn(UUID renterId) {
        userRepository.incrementOverdueReturns(renterId);
    }

    @Override
    public void updateLoanRating(UUID userId, boolean asOwner, double rating) {
        if (asOwner) {
            userRepository.updateOwnerRating(userId, rating);
        } else {
            userRepository.updateBorrowerRating(userId, rating);
        }
    }


}
