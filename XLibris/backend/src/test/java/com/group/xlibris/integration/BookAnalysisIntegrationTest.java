package com.group.xlibris.integration;

import com.group.xlibris.TestcontainersConfiguration;
import com.group.xlibris.ai.AIAnalysis;
import com.group.xlibris.ai.AIAnalysisRepository;
import com.group.xlibris.user.UserService;
import com.group.xlibris.user.internal.CreateUserCommand;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.ollama.OllamaChatModel;
import org.springframework.ai.ollama.api.OllamaChatOptions;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "security.jwt.secret=xlibris-ai-integration-test-secret-key")
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
@WithMockUser(username = "ai-analysis-test@example.com", roles = "USER")
public class BookAnalysisIntegrationTest {
    private static final String TEST_USER_EMAIL = "ai-analysis-test@example.com";

    @Autowired
    private UserService userService;

    @Autowired
    private JdbcClient jdbcClient;

    @Autowired
    private WebApplicationContext context;

    private MockMvc mvc;

    @Autowired
    private AIAnalysisRepository repository;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean(name = "ollamaChatModel")
    private OllamaChatModel chatModel;

    @BeforeEach
    void setUpMockMvc() {
        userService.createUser(new CreateUserCommand(
                "AI Test User",
                "Kyiv",
                null,
                TEST_USER_EMAIL,
                "+380501234567",
                "TestPassword123"
        ));

        when(chatModel.getOptions()).thenReturn(OllamaChatOptions.builder().build());

        mvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @AfterEach
    void clearAnalysisHistory() {
        repository.deleteAllInBatch();
        jdbcClient.sql("DELETE FROM users WHERE email = :email")
                .param("email", TEST_USER_EMAIL)
                .update();
    }

    @Test
    void shouldSaveModelResultAndReturnIt() throws Exception {
        when(chatModel.call(any(Prompt.class))).thenReturn(
                new ChatResponse(List.of(new Generation(new AssistantMessage("""
                        {
                            "overallCondition": "DAMAGED",
                            "summary": "Подряпини на обкладинці",
                            "damages": [
                                {
                                    "type": "scratch",
                                    "severity": "minor",
                                    "description": "Подряпина обкладинки"
                                }
                            ]
                        }
                        """))))
        );

        mvc.perform(multipart("/api/ai/book-condition").file(bookPhoto()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.overallCondition").value("DAMAGED"))
                .andExpect(jsonPath("$.damages[0].type").value("scratch"));

        ArgumentCaptor<Prompt> prompt = ArgumentCaptor.forClass(Prompt.class);
        verify(chatModel).call(prompt.capture());
        assertThat(prompt.getValue().getUserMessage().getMedia()).hasSize(1);

        assertThat(repository.findAll()).singleElement().satisfies(saved -> {
            assertThat(saved.getFileName()).isEqualTo("cover.png");
            assertThat(saved.getContentType()).isEqualTo(MediaType.IMAGE_PNG_VALUE);
            assertThat(saved.getProcessingTimeMs()).isNotNegative();

            var result = objectMapper.readTree(saved.getStructuredResult());
            assertThat(result.path("overallCondition").asText()).isEqualTo("DAMAGED");
            assertThat(result.path("damages").get(0).path("type").asText()).isEqualTo("scratch");
        });

        mvc.perform(get("/api/ai/analyses").param("page", "0").param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].filename").value("cover.png"))
                .andExpect(jsonPath("$.content[0].result.overallCondition").value("DAMAGED"))
                .andExpect(jsonPath("$.page.size").value(1))
                .andExpect(jsonPath("$.page.totalElements").value(1));
    }

    @Test
    void shouldFallbackWhenFails() throws Exception {
        when(chatModel.call(any(Prompt.class))).thenThrow(new IllegalStateException("Model unavailable"));

        mvc.perform(multipart("/api/ai/book-condition").file(bookPhoto()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.overallCondition").value("UNKNOWN"))
                .andExpect(jsonPath("$.damages").isEmpty());

        assertThat(repository.findAll())
                .singleElement()
                .extracting(AIAnalysis::getStructuredResult)
                .satisfies(json -> assertThat(objectMapper.readTree(json)
                        .path("overallCondition").asText()).isEqualTo("UNKNOWN"));
    }

    @Test
    void shouldRejectIncorrectImage() throws Exception {
        MockMultipartFile invalidFile = new MockMultipartFile(
                "file", "fake.png", MediaType.IMAGE_PNG_VALUE, new byte[]{1, 2, 3}
        );

        mvc.perform(multipart("/api/ai/book-condition").file(invalidFile))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(chatModel);
        assertThat(repository.count()).isZero();
    }

    private MockMultipartFile bookPhoto() throws IOException {
        BufferedImage image = new BufferedImage(4, 4, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        ImageIO.write(image, "png", bytes);
        return new MockMultipartFile(
                "file", "cover.png", MediaType.IMAGE_PNG_VALUE, bytes.toByteArray()
        );
    }
}
