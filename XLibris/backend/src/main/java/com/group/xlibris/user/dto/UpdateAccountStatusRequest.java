package com.group.xlibris.user.dto;

import com.group.xlibris.user.AccountStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateAccountStatusRequest(@NotNull AccountStatus status) {
}
