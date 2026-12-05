package com.group.xlibris.ai;

import com.group.xlibris.author.Author;
import com.group.xlibris.author.AuthorRepository;
import com.group.xlibris.genre.Genre;
import com.group.xlibris.genre.GenreRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.util.MimeType;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.UUID;

@Service
public class BookAnalysisServiceImpl implements BookAnalysisService {

    private static final Logger log = LoggerFactory.getLogger(BookAnalysisServiceImpl.class);

    private final ChatClient bookAnalysisChatClient;
    private final ChatClient bookRecognitionChatClient;
    private final AIAnalysisRepository aiAnalysisRepository;
    private final AuthorRepository authorRepository;
    private final GenreRepository genreRepository;
    private final ObjectMapper objectMapper;

    public BookAnalysisServiceImpl(
            @Qualifier("bookAnalysisChatClient") ChatClient bookAnalysisChatClient,
            @Qualifier("bookRecognitionChatClient") ChatClient bookRecognitionChatClient,
            AIAnalysisRepository aiAnalysisRepository,
            AuthorRepository authorRepository,
            GenreRepository genreRepository,
            ObjectMapper objectMapper
    ) {
        this.bookAnalysisChatClient = bookAnalysisChatClient;
        this.bookRecognitionChatClient = bookRecognitionChatClient;
        this.aiAnalysisRepository = aiAnalysisRepository;
        this.authorRepository = authorRepository;
        this.genreRepository = genreRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    public BookConditionAnalysis analyzeBook(
            Resource imageResource,
            MimeType mimeType,
            String fileName
    ) {
        long startTime = System.nanoTime();
        BookConditionAnalysis result;

        try {
            result = bookAnalysisChatClient.prompt()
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

            if (result == null || isBlank(result.overallCondition()) || isBlank(result.summary()) || result.damages() == null) {
                throw new IllegalStateException("Incomplete book condition analysis");
            }

        } catch (RuntimeException ex) {
            log.warn("Condition analysis failed for '{}'", fileName, ex);
            result = new BookConditionAnalysis("UNKNOWN", "Не вдалося визначити стан за фото", List.of());
        }

        saveAnalysis(UUID.randomUUID(), fileName, mimeType, result, elapsedMs(startTime));
        return result;
    }

    @Override
    public BookSuggestion recognizeBook(
            Resource imageResource,
            MimeType mimeType,
            String fileName
    ) {
        long startTime = System.nanoTime();
        UUID analysisId = UUID.randomUUID();
        BookCoverExtraction cover;
        try {
            cover = extractFromCover(imageResource, mimeType);
        } catch (RuntimeException ex) {
            log.warn("Cover recognition failed for '{}'", fileName, ex);
            cover = null;
        }

        BookSuggestion suggestion;

        if (cover == null || cover.title() == null || cover.title().isBlank()) {
            log.info("Could not read the title from the cover of '{}'", fileName);
            suggestion = new BookSuggestion(null, null, null, null, null, null, analysisId);
        } else {
            String authorName = isBlank(cover.author()) ? null : cover.author().trim();
            Author author = authorName == null ? null
                    : authorRepository.findFirstByNameIgnoreCase(authorName).orElse(null);

            Genre genre = chooseGenre(cover.title(), authorName);

            suggestion = new BookSuggestion(
                    cover.title().trim(),
                    authorName,
                    author == null ? null : author.getId(),
                    genre == null ? null : genre.getName(),
                    genre == null ? null : genre.getId(),
                    cover.language(),
                    analysisId
            );
        }

        saveAnalysis(analysisId, fileName, mimeType, suggestion, elapsedMs(startTime));

        return suggestion;
    }

    @Override
    public Page<AnalysisHistory> getHistory(Pageable pageable) {
        return aiAnalysisRepository.findAll(pageable).map(analysis ->
                    new AnalysisHistory(
                            analysis.getId(),
                            analysis.getFileName(),
                            analysis.getContentType(),
                            objectMapper.readTree(analysis.getStructuredResult()),
                            analysis.getProcessingTimeMs()
                    )
                );
    }

    private BookCoverExtraction extractFromCover(Resource imageResource, MimeType mimeType) {
        return bookRecognitionChatClient.prompt()
                .user(userSpec -> userSpec
                        .text("""
                                Проаналізуй фотографію книги.
                                Прочитай з обкладинки назву книги, ім'я автора та мову тексту.
                                Повертай лише те, що справді написано на обкладинці.
                                Якщо назву чи автора не видно або не можеш розпізнати — постав null.
                                Мову поверни двобуквеним кодом (uk, en).
                                """)
                        .media(mimeType, imageResource))
                .call()
                .entity(BookCoverExtraction.class);
    }

    private Genre chooseGenre(String title, String authorName) {
        List<Genre> genres = genreRepository.findAll();
        if (genres.isEmpty()) {
            return null;
        }

        String genreNames = String.join(", ", genres.stream().map(Genre::getName).toList());

        try {
            GenreChoice choice = bookRecognitionChatClient.prompt()
                    .user(userSpec -> userSpec
                            .text("""
                                    Книга: "{title}", автор: {author}.
                                    Жанри, що існують у бібліотеці: {genres}.
                                    Оберіть ОДИН жанр зі списку, який найкраще підходить книзі.
                                    Повертайте назву рівно так, як у списку.
                                    Якщо жоден не підходить або ви не впевнені — поверніть null.
                                    """)
                            .param("title", title)
                            .param("author", authorName == null ? "невідомий" : authorName)
                            .param("genres", genreNames))
                    .call()
                    .entity(GenreChoice.class);

            if (choice == null || isBlank(choice.genre())) {
                return null;
            }

            return genres.stream()
                    .filter(g -> g.getName().equalsIgnoreCase(choice.genre().trim()))
                    .findFirst()
                    .orElse(null);

        } catch (Exception ex) {
            log.warn("Genre selection failed for '{}': {}", title, ex.getMessage());
            return null;
        }
    }

    private void saveAnalysis(
            UUID id,
            String fileName,
            MimeType mimeType,
            Object result,
            long processingTimeMs
    ) {
        try {
            String structuredResult = objectMapper.writeValueAsString(result);

            aiAnalysisRepository.save(new AIAnalysis(
                    id,
                    fileName,
                    mimeType.toString(),
                    structuredResult,
                    processingTimeMs
            ));
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to save AI analysis", ex);
        }
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private static long elapsedMs(long startNanos) {
        return (System.nanoTime() - startNanos) / 1_000_000;
    }
}