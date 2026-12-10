package com.group.xlibris.notification;

import com.group.xlibris.common.AccessDeniedException;
import com.group.xlibris.notification.dto.NotificationRequest;
import com.group.xlibris.notification.dto.NotificationResponse;
import com.group.xlibris.user.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/notifications")
@Tag(name = "Notifications",
        description = "Endpoints for managing notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private final UserService userService;

    public NotificationController(
            NotificationService notificationService,
            UserService userService
    ) {
        this.notificationService = notificationService;
        this.userService = userService;
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get notification by ID")
    public ResponseEntity<NotificationResponse> getById(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserDetails principal
    ) {

        UUID userId = getCurrentUserId(principal);

        return ResponseEntity.ok(
                notificationService.getForUser(id, userId)
        );
    }

    @GetMapping
    @Operation(summary = "Get current user's notifications")
    public ResponseEntity<List<NotificationResponse>> getAll(
            @RequestParam(required = false) UUID userId,
            @AuthenticationPrincipal UserDetails principal
    ) {

        UUID currentUserId = getCurrentUserId(principal);

        if (userId != null && !userId.equals(currentUserId)) {
            throw new AccessDeniedException(
                    "You can only access your own notifications"
            );
        }

        return ResponseEntity.ok(
                notificationService.getAll(currentUserId)
        );
    }

    @GetMapping("/unread-count")
    @Operation(summary = "Get unread notifications count")
    public ResponseEntity<Map<String, Long>> getUnreadCount(
            @AuthenticationPrincipal UserDetails principal
    ) {

        UUID userId = getCurrentUserId(principal);

        return ResponseEntity.ok(
                Map.of("count", notificationService.countUnread(userId))
        );
    }

    @PatchMapping("/{id}/read")
    @Operation(summary = "Mark notification as read")
    public ResponseEntity<NotificationResponse> markAsRead(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserDetails principal
    ) {

        UUID userId = getCurrentUserId(principal);

        return ResponseEntity.ok(
                notificationService.markAsRead(id, userId)
        );
    }

    @PatchMapping("/read-all")
    @Operation(summary = "Mark all notifications as read")
    public ResponseEntity<Map<String, Integer>> markAllAsRead(
            @AuthenticationPrincipal UserDetails principal
    ) {

        UUID userId = getCurrentUserId(principal);

        return ResponseEntity.ok(
                Map.of(
                        "updatedCount",
                        notificationService.markAllAsRead(userId)
                )
        );
    }

    @PostMapping(produces = "application/json")
    @Operation(summary = "Create notification")
    public ResponseEntity<NotificationResponse> create(
            @Valid @RequestBody NotificationRequest request
    ) {

        NotificationResponse response =
                notificationService.create(request);

        URI location = ServletUriComponentsBuilder
                .fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(response.id())
                .toUri();

        return ResponseEntity
                .created(location)
                .body(response);
    }

    private UUID getCurrentUserId(UserDetails principal) {

        return userService.getUserByEmail(
                principal.getUsername()
        );
    }
}