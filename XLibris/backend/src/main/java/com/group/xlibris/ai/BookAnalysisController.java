package com.group.xlibris.ai;

import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.data.web.PagedModel;
import org.springframework.http.MediaType;

import org.springframework.util.MimeType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.databind.ObjectMapper;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.*;
import java.io.IOException;
import java.io.InputStream;
import java.util.Iterator;
import java.util.Locale;

@RestController
@RequestMapping("/api/ai")
public class BookAnalysisController {
    private final BookAnalysisService analysisService;

    public BookAnalysisController(BookAnalysisService analysisService) {
        this.analysisService = analysisService;
    }

    @PostMapping(path = "/book-condition", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public BookConditionAnalysis analyzeCondition(@RequestParam("file") MultipartFile file) {
        MimeType mimeType = validateImage(file);
        return analysisService.analyzeBook(file.getResource(), mimeType, file.getOriginalFilename());
    }

    @PostMapping(path = "/book-recognition", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public BookSuggestion recognizeBook(@RequestParam("file") MultipartFile file) {
        MimeType mimeType = validateImage(file);
        return analysisService.recognizeBook(file.getResource(), mimeType, file.getOriginalFilename());
    }

    @GetMapping("/analyses")
    public PagedModel<AnalysisHistory> getHistory(@PageableDefault(size = 20, sort = "id") Pageable pageable) {
        return new PagedModel<>(analysisService.getHistory(pageable));
    }

    private MimeType validateImage(MultipartFile file) {
        String fileName = file.getOriginalFilename();
        if (file.isEmpty() || fileName == null || fileName.isBlank() || fileName.length() > 255) {
            throw new IllegalArgumentException("Завантажте непорожній файл з назвою до 255 символів");
        }

        String contentType = file.getContentType();
        MediaType expectedType;
        if (MediaType.IMAGE_JPEG_VALUE.equalsIgnoreCase(contentType)) {
            expectedType = MediaType.IMAGE_JPEG;
        } else if (MediaType.IMAGE_PNG_VALUE.equalsIgnoreCase(contentType)) {
            expectedType = MediaType.IMAGE_PNG;
        } else {
            throw new IllegalArgumentException("Підтримуються лише зображення JPEG і PNG");
        }

        try (InputStream input = file.getInputStream();
             ImageInputStream imageInputStream = ImageIO.createImageInputStream(input)) {
            if (imageInputStream == null) {
                throw new IllegalArgumentException("Не вдалося прочитати завантажене зображення");
            }

            Iterator<ImageReader> readerIterator = ImageIO.getImageReaders(imageInputStream);
            if (!readerIterator.hasNext()) {
                throw new IllegalArgumentException("Не вдалося розпізнати формат зображення");
            }

            ImageReader reader = readerIterator.next();
            try {
                String actualFormat = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!expectedType.getSubtype().equals(actualFormat)) {
                    throw new IllegalArgumentException("MIME-тип не відповідає формату зображення");
                }

                reader.setInput(imageInputStream);
                if (reader.getWidth(0) <= 0 || reader.getHeight(0) <= 0) {
                    throw new IllegalArgumentException("Зображення має некоректні розміри");
                }
            } finally {
                reader.dispose();
            }

        } catch (IOException ex) {
            throw new IllegalArgumentException("Не вдалося прочитати завантажене зображення", ex);
        }

        return expectedType;
    }

}
