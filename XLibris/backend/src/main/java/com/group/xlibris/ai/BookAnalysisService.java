package com.group.xlibris.ai;

import org.springframework.core.io.Resource;
import org.springframework.util.MimeType;

public interface BookAnalysisService {
    BookConditionAnalysis analyzeBook(Resource imageResource, MimeType mimeType, String fileName);
    BookSuggestion recognizeBook(Resource imageResource, MimeType mimeType, String fileName);
}