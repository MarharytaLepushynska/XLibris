package com.group.xlibris.ai;

import io.swagger.v3.oas.annotations.media.Schema;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.UUID;

@JsonInclude(JsonInclude.Include.ALWAYS)
@Schema(description = "AI-пропозиція даних для нової книги за фотографією обкладинки")
public record BookSuggestion(

        @Schema(description = "Назва, розпізнана на обкладинці", example = "Harry Potter and the Philosopher's Stone")
        String title,

        @Schema(description = "Автор, розпізнаний на обкладинці", example = "J.K. Rowling")
        String authorName,

        @Schema(description = "Id автора, якщо такий уже є в бібліотеці (інакше null)")
        UUID authorId,

        @Schema(description = "Назва жанру зі списку жанрів бібліотеки (null, якщо не вдалося підібрати)", example = "Fantasy")
        String genreName,

        @Schema(description = "Id жанру з бібліотеки (null, якщо не вдалося підібрати)")
        UUID genreId,

        @Schema(description = "Мова книги", example = "en")
        String language,

        @Schema(description = "Id запису в історії AI-аналізів")
        UUID analysisId
) {
}