package com.group.xlibris.user;

import com.group.xlibris.common.DomainException;

public class DuplicateEmailException extends DomainException {
    public DuplicateEmailException() {
        super("Акаунт із такою електронною поштою вже існує.");
    }
}
