package com.group.xlibris.book;

import com.group.xlibris.author.AuthorService;
import com.group.xlibris.author.dto.AuthorRequest;
import com.group.xlibris.author.dto.AuthorResponse;
import com.group.xlibris.book.dto.BookResponse;
import com.group.xlibris.book.dto.BookForm;
import com.group.xlibris.book.dto.BookRequest;
import com.group.xlibris.genre.GenreService;
import com.group.xlibris.genre.dto.GenreRequest;
import com.group.xlibris.genre.dto.GenreResponse;
import com.group.xlibris.user.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;
import com.group.xlibris.ai.BookAnalysisService;
import com.group.xlibris.ai.BookSuggestion;
import org.springframework.http.MediaType;
import org.springframework.util.MimeType;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.multipart.MultipartFile;

import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Controller
@RequiredArgsConstructor
public class BookWebController {

    private final BookService bookService;
    private final AuthorService authorService;
    private final GenreService genreService;
    private final UserService userService;
    private final BookAnalysisService analysisService;

    @GetMapping("/books")
    public String getAllBooks(
            Model model,
            Authentication authentication) {

        model.addAttribute("books", bookService.getAllBookCards());

        UUID currentUserId =
                userService.getUserByEmail(authentication.getName());

        Set<UUID> editableBookIds = bookService.getAllBooks()
                .stream()
                .filter(book -> currentUserId.equals(book.ownerId()))
                .map(BookResponse::id)
                .collect(Collectors.toSet());

        model.addAttribute("editableBookIds", editableBookIds);

        return "books/list";
    }

    @GetMapping("/books/{id}/edit")
    public String showEditForm(
            @PathVariable UUID id,
            Authentication authentication,
            Model model) {

        BookResponse book = bookService.getBookById(id);
        checkEditPermission(book, authentication);

        BookForm form = new BookForm();

        form.setTitle(book.title());
        form.setDescription(book.description());

        if (book.authorId() != null) {
            AuthorResponse author =
                    authorService.getAuthorById(book.authorId());

            form.setAuthorName(author.name());
        }

        form.setGenreId(book.genreId());

        model.addAttribute("form", form);
        model.addAttribute("bookId", id);

        addFormLookups(model);

        return "books/edit";
    }

    @PostMapping("/books/{id}/edit")
    public String updateBook(
            @PathVariable UUID id,
            @Valid @ModelAttribute("form") BookForm form,
            BindingResult bindingResult,
            Authentication authentication,
            Model model,
            RedirectAttributes redirectAttributes) {

        BookResponse book = bookService.getBookById(id);

        checkEditPermission(book, authentication);

        if (bindingResult.hasErrors()) {
            model.addAttribute("bookId", id);
            addFormLookups(model);

            return "books/edit";
        }

        UUID authorId = resolveAuthorId(form);
        UUID genreId = resolveGenreId(form);

        BookRequest request = new BookRequest(
                id,
                form.getTitle(),
                form.getDescription(),
                null,
                book.ownerId(),
                authorId,
                genreId
        );

        UUID currentUserId =
                userService.getUserByEmail(authentication.getName());

        bookService.updateBook(id, request, currentUserId);

        redirectAttributes.addFlashAttribute(
                "successMessage",
                "Book updated successfully!"
        );

        return "redirect:/books";
    }

    private void checkEditPermission(
            BookResponse book,
            Authentication authentication) {

        UUID currentUserId =
                userService.getUserByEmail(authentication.getName());

        if (!currentUserId.equals(book.ownerId())) {
            throw new AccessDeniedException(
                    "You can only edit your own books"
            );
        }
    }

    @GetMapping("/books/new")
    public String showCreateForm(Model model) {

        model.addAttribute("form", new BookForm());
        addFormLookups(model);

        return "books/add";
    }

    @PostMapping("/books")
    public String createBook(
            @Valid @ModelAttribute("form") BookForm form,
            BindingResult bindingResult,
            Authentication authentication,
            Model model,
            RedirectAttributes redirectAttributes) {

        if (bindingResult.hasErrors()) {
            addFormLookups(model);
            return "books/add";
        }

        UUID currentUserId =
                userService.getUserByEmail(authentication.getName());

        UUID authorId = resolveAuthorId(form);
        UUID genreId = resolveGenreId(form);

        BookRequest request = new BookRequest(
                null,
                form.getTitle(),
                form.getDescription(),
                null,
                currentUserId,
                authorId,
                genreId
        );

        bookService.createBook(request);

        redirectAttributes.addFlashAttribute(
                "successMessage",
                "Book created successfully!"
        );

        return "redirect:/books";
    }

    @PostMapping(
            path = "/books/recognize",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @ResponseBody
    public BookSuggestion recognizeBook(
            @RequestParam("file") MultipartFile file) {

        if (file.isEmpty()) {
            throw new IllegalArgumentException("Завантажте зображення обкладинки");
        }

        String contentType = file.getContentType();

        if (!MediaType.IMAGE_JPEG_VALUE.equalsIgnoreCase(contentType)
                && !MediaType.IMAGE_PNG_VALUE.equalsIgnoreCase(contentType)) {
            throw new IllegalArgumentException(
                    "Підтримуються лише зображення JPEG і PNG"
            );
        }

        MimeType mimeType = MimeType.valueOf(contentType);

        return analysisService.recognizeBook(
                file.getResource(),
                mimeType,
                file.getOriginalFilename()
        );
    }

    private UUID resolveAuthorId(BookForm form) {

        String authorName = form.getAuthorName();

        if (authorName == null || authorName.isBlank()) {
            return null;
        }

        String normalizedName = authorName.trim();

        return authorService.getAllAuthors()
                .stream()
                .filter(author ->
                        author.name().equalsIgnoreCase(normalizedName))
                .map(AuthorResponse::id)
                .findFirst()
                .orElseGet(() ->
                        authorService.createAuthor(
                                new AuthorRequest(null, normalizedName)
                        ).id()
                );
    }

    private UUID resolveGenreId(BookForm form) {

        String newGenreName = form.getNewGenreName();

        if (newGenreName == null || newGenreName.isBlank()) {
            return form.getGenreId();
        }

        String normalizedName = newGenreName.trim();

        return genreService.getAllGenres()
                .stream()
                .filter(genre ->
                        genre.name().equalsIgnoreCase(normalizedName))
                .map(GenreResponse::id)
                .findFirst()
                .orElseGet(() ->
                        genreService.createGenre(
                                new GenreRequest(null, normalizedName)
                        ).id()
                );
    }

    private void addFormLookups(Model model) {

        model.addAttribute("authors", authorService.getAllAuthors());
        model.addAttribute("genres", genreService.getAllGenres());
    }
}