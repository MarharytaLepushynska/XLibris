package com.group.xlibris.user.dto;

import java.util.UUID;

public record CurrentUserResponse(
        UUID id,
        String email
) {
}
