package com.group.xlibris.ai;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.util.MimeType;
import tools.jackson.databind.ObjectMapper;

import java.util.UUID;

@Service
public class BookAnalysisServiceImpl implements BookAnalysisService {

    private final ChatClient bookAnalysisChatClient;
    private final AIAnalysisRepository aiAnalysisRepository;
    private final ObjectMapper objectMapper;

    public BookAnalysisServiceImpl(
            ChatClient bookAnalysisChatClient,
            AIAnalysisRepository aiAnalysisRepository,
            ObjectMapper objectMapper
    ) {
        this.bookAnalysisChatClient = bookAnalysisChatClient;
        this.aiAnalysisRepository = aiAnalysisRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    public BookConditionAnalysis analyzeBook(
            Resource imageResource,
            MimeType mimeType,
            String fileName
    ) {
        long startTime = System.nanoTime();

        BookConditionAnalysis result = bookAnalysisChatClient.prompt()
                .user(userSpec -> userSpec
                        .text("""
                                Проаналізуй фотографію книги.
                                Визнач її загальний фізичний стан.
                                Знайди видимі пошкодження обкладинки та сторінок.
                                Не вигадуй пошкоджень, яких не видно.
                                Якщо пошкоджень немає, поверни порожній список.
                                """)
                        .media(mimeType, imageResource))
                .call()
                .entity(BookConditionAnalysis.class);

        long processingTimeMs =
                (System.nanoTime() - startTime) / 1_000_000;

        try {
            String structuredResult = objectMapper.writeValueAsString(result);

            AIAnalysis analysis = new AIAnalysis(
                    UUID.randomUUID(),
                    fileName,
                    mimeType.toString(),
                    structuredResult,
                    processingTimeMs
            );

            aiAnalysisRepository.save(analysis);

            return result;

        } catch (Exception ex) {
            throw new IllegalStateException(
                    "Failed to save AI book analysis", ex
            );
        }
    }
}