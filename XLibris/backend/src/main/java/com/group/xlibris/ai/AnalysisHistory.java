package com.group.xlibris.ai;

import tools.jackson.databind.JsonNode;

import java.util.UUID;

public record AnalysisHistory(
        UUID id,
        String filename,
        String contentType,
        JsonNode result,
        long processingTime
) {
}
