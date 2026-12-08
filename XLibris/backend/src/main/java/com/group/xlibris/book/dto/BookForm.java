package com.group.xlibris.book.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
public class BookForm {

    @NotBlank(message = "Title is required")
    @Size(max = 100, message = "Title must not exceed 100 characters")
    private String title;

    @NotBlank(message = "Description is required")
    @Size(max = 2000, message = "Description must not exceed 2000 characters")
    private String description;

    private MultipartFile coverImage;

    @Size(max = 255, message = "Author name must not exceed 255 characters")
    private String authorName;

    private UUID genreId;

    @Size(max = 50, message = "Genre name must not exceed 50 characters")
    private String newGenreName;
}
