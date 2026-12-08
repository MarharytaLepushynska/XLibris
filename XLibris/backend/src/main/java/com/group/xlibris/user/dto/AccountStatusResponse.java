package com.group.xlibris.user.dto;

import com.group.xlibris.user.AccountStatus;
import org.springframework.modulith.NamedInterface;

@NamedInterface("api")
public record AccountStatusResponse(AccountStatus status) {
}
