package com.group.xlibris.ai;

import java.util.List;

public record BookConditionAnalysis(
        String overallCondition,
        String summary,
        List<DamageFinding> damages
) {
}