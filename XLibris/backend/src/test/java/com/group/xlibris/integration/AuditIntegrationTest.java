package com.group.xlibris.integration;

import com.group.xlibris.IntegrationTest;
import com.group.xlibris.audit.AuditLogRepository;
import com.group.xlibris.book.BookService;
import com.group.xlibris.book.dto.BookRequest;
import com.group.xlibris.bookRequest.BookRequestService;
import com.group.xlibris.bookRequest.InvalidBookRequestStateException;
import com.group.xlibris.bookRequest.internal.CreateBookRequestCommand;
import com.group.xlibris.bookRequest.internal.UpdateBookRequestCommand;
import com.group.xlibris.common.BookRequestStatus;
import com.group.xlibris.genre.GenreService;
import com.group.xlibris.genre.dto.GenreRequest;
import com.group.xlibris.user.UserService;
import com.group.xlibris.user.internal.CreateUserCommand;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.http.MediaType;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.MethodArgumentNotValidException;
import tools.jackson.databind.ObjectMapper;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@IntegrationTest
public class AuditIntegrationTest {
    private static final String ACTION = "BOOK_REQUEST_UPDATE_STATUS";

    @Autowired
    BookRequestService bookRequestService;

    @Autowired
    UserService userService;

    @Autowired
    GenreService genreService;

    @Autowired
    BookService bookService;

    @Autowired
    JdbcClient jdbcClient;

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper objectMapper;

    @Autowired
    AuditLogRepository auditLogRepository;

    private String ownerEmail;
    private UUID ownerId;
    private UUID requestId;

    @BeforeEach
    void createPendingRequest() {
        ownerEmail = UUID.randomUUID() + "@test.com";
        ownerId = createUser("Owner", ownerEmail, "+380501234567");

        UUID requesterId = createUser(
                "Requester",
                UUID.randomUUID() + "@test.com",
                "+380671234567"
        );

        UUID genreId = genreService
                .createGenre(new GenreRequest(null, "Genre"))
                .id();

        UUID bookId = bookService.createBook(new BookRequest(
                null, "Test book", "Book for audit integration tests",
                null, ownerId, null, genreId
        )).id();

        requestId = bookRequestService.create(
                new CreateBookRequestCommand(bookId, requesterId, 14)
        ).id();
    }

    @AfterEach
    void cleanUp() {
        SecurityContextHolder.clearContext();
        auditLogRepository.deleteAll();
    }

    @Test
    void savesAuditWhenServiceOperationSucceeds() {
        authenticateOwner();

        var response = bookRequestService.updateStatus(
                new UpdateBookRequestCommand(requestId, ownerId, BookRequestStatus.APPROVED)
        );

        assertThat(response.status()).isEqualTo(BookRequestStatus.APPROVED);

        var audit = auditRow();
        assertThat(audit.get("actor_name")).isEqualTo(ownerEmail);
        assertThat(audit.get("method_name")).asString().contains("updateStatus");
        assertThat(audit.get("time_stamp")).isNotNull();
        assertThat(audit.get("exception")).isNull();

        var arguments = objectMapper.readTree((String) audit.get("arguments"));
        assertThat(arguments.get(0).get("requestId").asString())
                .isEqualTo(requestId.toString());
        assertThat(arguments.get(0).get("targetStatus").asString())
                .isEqualTo("APPROVED");

        var result = objectMapper.readTree((String) audit.get("result"));
        assertThat(result.get("status").asString()).isEqualTo("APPROVED");
    }

    @Test
    void savesAuditWhenServiceRejectsStatusTransition() {
        authenticateOwner();

        assertThatThrownBy(() -> bookRequestService.updateStatus(
                new UpdateBookRequestCommand(requestId, ownerId, BookRequestStatus.PENDING)
        )).isInstanceOf(InvalidBookRequestStateException.class);

        assertThat(bookRequestService.getById(requestId).status())
                .isEqualTo(BookRequestStatus.PENDING);

        var audit = auditRow();
        assertThat(audit.get("actor_name")).isEqualTo(ownerEmail);
        assertThat(audit.get("method_name")).asString().contains("updateStatus");
        assertThat(audit.get("exception"))
                .isEqualTo(InvalidBookRequestStateException.class.getName());
        assertThat(audit.get("result")).isNull();
    }

    @Test
    void savesAuditWhenMvcRejectsInvalidRequestBody() throws Exception {
        mvc.perform(patch("/api/book-requests/{id}", requestId)
                        .with(user(ownerEmail).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("actorId", ownerId))))
                .andExpect(status().isBadRequest());

        assertThat(bookRequestService.getById(requestId).status())
                .isEqualTo(BookRequestStatus.PENDING);

        var audit = auditRow();
        assertThat(audit.get("actor_name")).isEqualTo(ownerEmail);
        assertThat(audit.get("method_name"))
                .isEqualTo("BookRequestController.updateStatus");
        assertThat(audit.get("exception"))
                .isEqualTo(MethodArgumentNotValidException.class.getName());
        assertThat(audit.get("result")).isNull();

        var arguments = objectMapper.readTree((String) audit.get("arguments"));
        assertThat(arguments.get("id").asString()).isEqualTo(requestId.toString());
    }

    private UUID createUser(String name, String email, String phone) {
        return userService.createUser(new CreateUserCommand(name, "Kyiv", null, email, phone, "TestPass123")).id();
    }

    private void authenticateOwner() {
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                ownerEmail,
                null,
                AuthorityUtils.createAuthorityList("ROLE_USER")
        ));
        SecurityContextHolder.setContext(context);
    }

    private Map<String, Object> auditRow() {
        return jdbcClient.sql("""
                SELECT actor_name, method_name, arguments, result, exception, time_stamp
                FROM audit_log
                WHERE action = :action
                AND arguments LIKE :requestId
                """)
                .param("action", ACTION)
                .param("requestId", "%" + requestId + "%")
                .query()
                .singleRow();
    }
}
