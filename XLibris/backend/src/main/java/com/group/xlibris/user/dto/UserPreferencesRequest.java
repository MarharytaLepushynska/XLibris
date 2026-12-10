
package com.group.xlibris.user.dto;

import com.group.xlibris.user.ThemeMode;
import com.group.xlibris.user.ColorPalette;
import jakarta.validation.constraints.NotNull;

public record UserPreferencesRequest(
        @NotNull ThemeMode themeMode,
        @NotNull ColorPalette colorPalette
) {}
