package com.group.xlibris.ai;

import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.util.MimeType;

public interface BookAnalysisService {
    BookConditionAnalysis analyzeBook(Resource imageResource, MimeType mimeType, String fileName);
    BookSuggestion recognizeBook(Resource imageResource, MimeType mimeType, String fileName);
    Page<AnalysisHistory> getHistory(Pageable pageable);
}