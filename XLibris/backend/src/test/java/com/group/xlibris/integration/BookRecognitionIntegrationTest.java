package com.group.xlibris.integration;

import com.group.xlibris.TestcontainersConfiguration;
import com.group.xlibris.ai.AIAnalysisRepository;
import com.group.xlibris.author.Author;
import com.group.xlibris.author.AuthorRepository;
import com.group.xlibris.genre.Genre;
import com.group.xlibris.genre.GenreRepository;
import com.group.xlibris.user.UserService;
import com.group.xlibris.user.internal.CreateUserCommand;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.google.genai.GoogleGenAiChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.google.genai.GoogleGenAiChatOptions;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.ObjectMapper;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.hamcrest.Matchers.nullValue;

@SpringBootTest(properties = "security.jwt.secret=xlibris-ai-integration-test-secret-key")
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
@WithMockUser(username = "ai-analysis-test@example.com", roles = "USER")
class BookRecognitionIntegrationTest {
    private static final String TEST_USER_EMAIL = "ai-analysis-test@example.com";

    @Autowired
    private UserService userService;

    @Autowired
    private JdbcClient jdbcClient;

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private AIAnalysisRepository repository;

    @Autowired
    private AuthorRepository authorRepository;

    @Autowired
    private GenreRepository genreRepository;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean(name = "googleGenAiChatModel")
    private GoogleGenAiChatModel chatModel;

    private MockMvc mvc;

    private final UUID authorId = UUID.randomUUID();
    private final UUID genreId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        userService.createUser(new CreateUserCommand(
                "AI Test User",
                "Kyiv",
                null,
                TEST_USER_EMAIL,
                "+380501234567",
                "TestPassword123"
        ));

        when(chatModel.getOptions())
                .thenReturn(GoogleGenAiChatOptions.builder().build());

        mvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @AfterEach
    void cleanUp() {
        repository.deleteAllInBatch();
        authorRepository.deleteById(authorId);
        genreRepository.deleteById(genreId);
        jdbcClient.sql("DELETE FROM users WHERE email = :email")
                .param("email", TEST_USER_EMAIL)
                .update();
    }

    @Test
    void shouldRecognizeAndSaveBookFields() throws Exception {
        authorRepository.save(new Author(authorId, "J.K. Rowling"));
        genreRepository.save(new Genre(genreId, "Fantasy"));

        when(chatModel.call(any(Prompt.class))).thenReturn(
                response("""
                    {"title":"Harry Potter and the Philosopher's Stone","author":"J.K. Rowling","language":"en"}
                    """),
                response("""
                    {"genre":"Fantasy"}
                    """));

        var httpResult = mvc.perform(
                        multipart("/api/ai/book-recognition")
                                .file(bookPhoto()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Harry potter and the philosopher's stone"))
                .andExpect(jsonPath("$.authorName").value("J.K. Rowling"))
                .andExpect(jsonPath("$.authorId").value(authorId.toString()))
                .andExpect(jsonPath("$.genreName").value("Fantasy"))
                .andExpect(jsonPath("$.genreId").value(genreId.toString()))
                .andExpect(jsonPath("$.language").value("en"))
                .andExpect(jsonPath("$.analysisId").isNotEmpty())
                .andReturn();

        ArgumentCaptor<Prompt> prompts =
                ArgumentCaptor.forClass(Prompt.class);

        verify(chatModel, times(2)).call(prompts.capture());

        assertThat(prompts.getAllValues()
                .getFirst()
                .getUserMessage()
                .getMedia())
                .hasSize(1);

        var body = objectMapper.readTree(
                httpResult.getResponse().getContentAsString());

        UUID id = UUID.fromString(body.path("analysisId").asText());

        var saved = repository.findById(id).orElseThrow();

        assertThat(saved.getFileName())
                .isEqualTo("cover.png");

        assertThat(saved.getContentType())
                .isEqualTo(MediaType.IMAGE_PNG_VALUE);

        assertThat(saved.getProcessingTimeMs())
                .isNotNegative();

        assertThat(objectMapper.readTree(saved.getStructuredResult()))
                .isEqualTo(body);

        mvc.perform(get("/api/ai/analyses")
                        .param("page", "0")
                        .param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(id.toString()))
                .andExpect(jsonPath("$.content[0].result.title")
                        .value("Harry potter and the philosopher's stone"))
                .andExpect(jsonPath("$.page.size").value(1))
                .andExpect(jsonPath("$.page.totalElements").value(1));
    }

    @Test
    void shouldSaveFallbackWhenModelFails() throws Exception {
        when(chatModel.call(any(Prompt.class)))
                .thenThrow(new IllegalStateException("Model unavailable"));

        var httpResult = mvc.perform(
                        multipart("/api/ai/book-recognition")
                                .file(bookPhoto()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value(nullValue()))
                .andExpect(jsonPath("$.authorName").value(nullValue()))
                .andExpect(jsonPath("$.authorId").value(nullValue()))
                .andExpect(jsonPath("$.genreName").value(nullValue()))
                .andExpect(jsonPath("$.genreId").value(nullValue()))
                .andExpect(jsonPath("$.language").value(nullValue()))
                .andExpect(jsonPath("$.analysisId").isNotEmpty())
                .andReturn();

        var body = objectMapper.readTree(
                httpResult.getResponse().getContentAsString());

        UUID id = UUID.fromString(body.path("analysisId").asText());

        var saved = repository.findById(id).orElseThrow();

        assertThat(saved.getFileName())
                .isEqualTo("cover.png");

        assertThat(objectMapper.readTree(saved.getStructuredResult()))
                .isEqualTo(body);

        assertThat(repository.count()).isEqualTo(1);
    }

    @Test
    void shouldRejectInvalidFile() throws Exception {
        var invalid = new MockMultipartFile(
                "file",
                "fake.png",
                "image/png",
                new byte[]{1, 2, 3}
        );

        mvc.perform(multipart("/api/ai/book-recognition")
                        .file(invalid))
                .andExpect(status().isBadRequest());

        verify(chatModel, never()).call(any(Prompt.class));

        assertThat(repository.count()).isZero();
    }

    private ChatResponse response(String json) {
        return new ChatResponse(
                List.of(new Generation(new AssistantMessage(json)))
        );
    }

    private MockMultipartFile bookPhoto() throws IOException {
        BufferedImage image = new BufferedImage(
                4, 4, BufferedImage.TYPE_INT_RGB
        );

        ByteArrayOutputStream bytes = new ByteArrayOutputStream();

        ImageIO.write(image, "png", bytes);

        return new MockMultipartFile(
                "file",
                "cover.png",
                MediaType.IMAGE_PNG_VALUE,
                bytes.toByteArray()
        );
    }
}