
package com.group.xlibris.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangePasswordRequest(
        @NotBlank
        String currentPassword,

        @NotBlank
        @Size(min = 8, message = "Новий пароль має містити щонайменше 8 символів.")
        String newPassword
) {
}
