package com.group.xlibris.notification.controller;

import com.group.xlibris.IntegrationTest;
import com.group.xlibris.notification.NotificationType;
import com.group.xlibris.notification.dto.NotificationRequest;
import com.group.xlibris.notification.internal.Notification;
import com.group.xlibris.notification.internal.NotificationRepository;
import com.group.xlibris.user.Role;
import com.group.xlibris.user.User;
import com.group.xlibris.user.internal.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import com.group.xlibris.security.jwt.JwtService;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@IntegrationTest
@Transactional
class NotificationControllerTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private UserDetailsService userDetailsService;

    private String token;

    private UUID notificationId;
    private UUID userId;

    @BeforeEach
    void resetRepository() {

        notificationRepository.deleteAll();

        notificationId =
                UUID.fromString("550e8400-e29b-41d4-a716-446655440500");

        UUID notificationId2 =
                UUID.fromString("550e8400-e29b-41d4-a716-446655440501");

        userId =
                UUID.fromString("550e8400-e29b-41d4-a716-446655440600");

        UUID userId2 =
                UUID.fromString("550e8400-e29b-41d4-a716-446655440601");

        User user1 = createUser(
                userId,
                "User One",
                "user1@example.com"
        );

        User user2 = createUser(
                userId2,
                "User Two",
                "user2@example.com"
        );

        userRepository.save(user1);
        userRepository.save(user2);

        Notification notification1 = new Notification(
                notificationId,
                user1,
                NotificationType.LOAN_STATUS_CHANGED,
                "Loan status changed",
                Instant.now()
        );

        Notification notification2 = new Notification(
                notificationId2,
                user2,
                NotificationType.REPORT_STATUS_CHANGED,
                "Report status changed",
                Instant.now()
        );

        notificationRepository.save(notification1);
        notificationRepository.save(notification2);

        var userDetails = userDetailsService
                .loadUserByUsername("user1@example.com");

        token = jwtService.generateToken(userDetails);
    }

    @Test
    void shouldCreateNotification() throws Exception {

        UUID newUserId = UUID.randomUUID();

        User newUser = createUser(
                newUserId,
                "New User",
                "new.user@example.com"
        );

        userRepository.save(newUser);

        NotificationRequest request = new NotificationRequest(
                newUserId,
                NotificationType.LOAN_DEADLINE_APPROACHING,
                "The loan deadline is approaching"
        );

        performAuthenticated(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.userId")
                        .value(newUserId.toString()))
                .andExpect(jsonPath("$.type")
                        .value("LOAN_DEADLINE_APPROACHING"))
                .andExpect(jsonPath("$.message")
                        .value("The loan deadline is approaching"));
    }

    @Test
    void shouldGetNotificationById() throws Exception {

        performAuthenticated(
                        get(
                                "/api/notifications/{id}",
                                notificationId
                        ))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id")
                        .value(notificationId.toString()))
                .andExpect(jsonPath("$.userId")
                        .value(userId.toString()))
                .andExpect(jsonPath("$.type")
                        .value("LOAN_STATUS_CHANGED"))
                .andExpect(jsonPath("$.message")
                        .value("Loan status changed"));
    }

    @Test
    void shouldGetAllNotifications() throws Exception {

        performAuthenticated(get("/api/notifications"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].userId")
                        .value(userId.toString()));
    }

    @Test
    void shouldFilterNotificationsByUserId() throws Exception {

        performAuthenticated(get("/api/notifications")
                        .param(
                                "userId",
                                userId.toString()
                        ))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].userId")
                        .value(userId.toString()));
    }

    @Test
    void shouldReturnProblemDetailWithValidationError()
            throws Exception {

        NotificationRequest request =
                new NotificationRequest(
                        null,
                        NotificationType.LOAN_STATUS_CHANGED,
                        ""
                );

        performAuthenticated(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title")
                        .value("Validation failed"))
                .andExpect(jsonPath("$.errors.userId").exists())
                .andExpect(jsonPath("$.errors.message").exists());
    }

    @Test
    void shouldReturnUnreadableProblemDetail() throws Exception {

        performAuthenticated(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{ invalid json }"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title")
                        .value("Invalid request body"));
    }

    @Test
    void shouldReturnNotFoundProblemDetail() throws Exception {

        UUID id =
                UUID.fromString(
                        "550e8400-e29b-41d4-a716-446655440999"
                );

        performAuthenticated(
                        get(
                                "/api/notifications/{id}",
                                id
                        ))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title")
                        .value("Resource not found"));
    }

    @Test
    void shouldRejectUnknownJsonField() throws Exception {

        String requestBody = """
                {
                  "userId": "550e8400-e29b-41d4-a716-446655440600",
                  "type": "LOAN_STATUS_CHANGED",
                  "message": "Loan status changed",
                  "unknownField": "unexpected"
                }
                """;

        performAuthenticated(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title")
                        .value("Invalid request body"));
    }

    @Test
    void shouldGetUnreadCount() throws Exception {

        performAuthenticated(get("/api/notifications/unread-count"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(1));
    }

    @Test
    void shouldMarkNotificationAsRead() throws Exception {

        performAuthenticated(patch("/api/notifications/{id}/read",
                        notificationId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.read").value(true))
                .andExpect(jsonPath("$.readAt").exists());

        performAuthenticated(get("/api/notifications/unread-count"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(0));
    }

    @Test
    void shouldMarkAllNotificationsAsRead() throws Exception {

        performAuthenticated(patch("/api/notifications/read-all"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.updatedCount").value(1));

        performAuthenticated(get("/api/notifications/unread-count"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(0));
    }

    @Test
    void shouldRejectReadingAnotherUsersNotification()
            throws Exception {

        UUID anotherNotificationId = UUID.fromString(
                "550e8400-e29b-41d4-a716-446655440501"
        );

        performAuthenticated(patch("/api/notifications/{id}/read",
                        anotherNotificationId))
                .andExpect(status().isForbidden());
    }

    @Test
    void shouldRejectGettingAnotherUsersNotifications()
            throws Exception {

        performAuthenticated(get("/api/notifications")
                        .param("userId",
                                "550e8400-e29b-41d4-a716-446655440601"))
                .andExpect(status().isForbidden());
    }

    private User createUser(
            UUID id,
            String name,
            String email
    ) {

        return new User(
                id,
                name,
                "Kyiv",
                null,
                email,
                "+380501234567",
                Instant.now(),
                Role.USER,
                "TestPassword",
                0.0,
                0.0,
                0,
                0,
                0
        );
    }

    private ResultActions performAuthenticated(
            MockHttpServletRequestBuilder request
    ) throws Exception {

        return mvc.perform(
                request.header("Authorization", "Bearer " + token)
        );
    }

}