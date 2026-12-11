package com.group.xlibris.web;

import com.group.xlibris.audit.AuditAspect;
import com.group.xlibris.audit.AuditLogService;
import com.group.xlibris.audit.AuditRequest;
import com.group.xlibris.book.BookInUseException;
import com.group.xlibris.bookRequest.DuplicateBookRequestException;
import com.group.xlibris.bookRequest.InvalidBookRequestStateException;
import com.group.xlibris.bookRequest.InvalidBookStateException;
import com.group.xlibris.common.AccessDeniedException;
import com.group.xlibris.common.IdMismatch;
import com.group.xlibris.common.NotFoundException;
import com.group.xlibris.feedback.DuplicateFeedbackException;
import com.group.xlibris.feedback.SelfFeedbackException;
import com.group.xlibris.feedback.FeedbackBeforeLoanReturnedException;
import com.group.xlibris.feedback.InvalidFeedbackParticipantsException;
import com.group.xlibris.loan.InvalidLoanStateException;
import com.group.xlibris.loan.InvalidReturnDateException;
import com.group.xlibris.loan.SameParticipantException;
import com.group.xlibris.report.*;
import com.group.xlibris.user.ContactAccessDeniedException;
import com.group.xlibris.user.DuplicateEmailException;
import com.group.xlibris.user.UserHasActiveLoansException;
import com.group.xlibris.validator.ValidatorService;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.HandlerMapping;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;


@Order(Ordered.HIGHEST_PRECEDENCE)
@RestControllerAdvice
public class GlobalExceptionHandler {

    private final ValidatorService validatorService;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;
    private static final Logger log  = LoggerFactory.getLogger(AuditAspect.class);

    public GlobalExceptionHandler(ValidatorService validatorService, AuditLogService auditLogService, ObjectMapper objectMapper) {
        this.validatorService = validatorService;
        this.auditLogService = auditLogService;
        this.objectMapper = objectMapper;
    }

    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<ProblemDetail> handleNotFound(
            NotFoundException exception
    ) {

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.NOT_FOUND,
                exception.getMessage()
        );

        problem.setTitle("Resource not found");

        return ResponseEntity
                .status(HttpStatus.NOT_FOUND)
                .body(problem);
    }

    @ExceptionHandler(IdMismatch.class)
    public ResponseEntity<ProblemDetail> handleIdMismatch(
            IdMismatch exception
    ) {

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                exception.getMessage()
        );

        problem.setTitle("ID mismatch");

        return ResponseEntity
                .badRequest()
                .body(problem);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> handleValidation(
            MethodArgumentNotValidException exception,
            HttpServletRequest request
    ) {

        auditInvalidRequest(request, exception);
        ProblemDetail problem =
                validatorService.createValidationProblem(exception);

        return ResponseEntity
                .badRequest()
                .body(problem);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ProblemDetail> handleUnreadableMessage(
            HttpMessageNotReadableException exception,
            HttpServletRequest request
    ) {

        auditInvalidRequest(request, exception);
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                exception.getMessage()
        );

        problem.setTitle("Invalid request body");

        return ResponseEntity
                .badRequest()
                .body(problem);
    }

    @ExceptionHandler(SelfFeedbackException.class)
    public ResponseEntity<ProblemDetail> handleSelfFeedback(
            SelfFeedbackException exception
    ) {

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                exception.getMessage()
        );

        problem.setTitle("Business rule error");

        return ResponseEntity
                .badRequest()
                .body(problem);
    }

    @ExceptionHandler(DuplicateFeedbackException.class)
    public ResponseEntity<ProblemDetail> handleDuplicateFeedback(
            DuplicateFeedbackException exception
    ) {

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT,
                exception.getMessage()
        );

        problem.setTitle("Business rule violation");

        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(problem);
    }

    @ExceptionHandler(FeedbackBeforeLoanReturnedException.class)
    public ResponseEntity<ProblemDetail> handleFeedbackBeforeLoanReturned(
            FeedbackBeforeLoanReturnedException exception
    ) {

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.UNPROCESSABLE_CONTENT,
                exception.getMessage()
        );

        problem.setTitle("Loan has not been returned");

        return ResponseEntity
                .status(HttpStatus.UNPROCESSABLE_CONTENT)
                .body(problem);
    }

    @ExceptionHandler(InvalidFeedbackParticipantsException.class)
    public ResponseEntity<ProblemDetail> handleInvalidFeedbackParticipants(
            InvalidFeedbackParticipantsException exception
    ) {

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                exception.getMessage()
        );

        problem.setTitle("Invalid feedback participants");

        return ResponseEntity
                .badRequest()
                .body(problem);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ProblemDetail> handleIllegalArgument(IllegalArgumentException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, ex.getMessage());

        pd.setTitle("Business rule error");

        return ResponseEntity.badRequest().body(pd);
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<ProblemDetail> handleIllegalState(
            IllegalStateException exception
    ) {

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT,
                exception.getMessage()
        );

        problem.setTitle("Business rule violation");

        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(problem);
    }

    @ExceptionHandler(ContactAccessDeniedException.class)
    public ResponseEntity<ProblemDetail> handleContactAccessDenied(ContactAccessDeniedException exception) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.FORBIDDEN,
                exception.getMessage()
        );

        problem.setTitle("Access to contact information denied");

        return ResponseEntity
                .status(HttpStatus.FORBIDDEN)
                .body(problem);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ProblemDetail> handleAccessDenied(AccessDeniedException exception) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.FORBIDDEN,
                exception.getMessage()
        );

        problem.setTitle("Access to denied");

        return ResponseEntity
                .status(HttpStatus.FORBIDDEN)
                .body(problem);
    }

    @ExceptionHandler(InvalidBookRequestStateException.class)
    public ResponseEntity<ProblemDetail> handleInvalidBookRequestStateException(InvalidBookRequestStateException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.UNPROCESSABLE_CONTENT,
                ex.getMessage()
        );

        problem.setTitle("Invalid status for book request");

        return ResponseEntity
                .status(HttpStatus.UNPROCESSABLE_CONTENT)
                .body(problem);
    }

    @ExceptionHandler(InvalidBookStateException.class)
    public ResponseEntity<ProblemDetail> handleInvalidBookStateException(InvalidBookStateException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.UNPROCESSABLE_CONTENT,
                ex.getMessage()
        );

        problem.setTitle("Invalid status for book to borrow");

        return ResponseEntity
                .status(HttpStatus.UNPROCESSABLE_CONTENT)
                .body(problem);
    }


    @ExceptionHandler(InvalidLoanStateException.class)
    public ResponseEntity<ProblemDetail> handleInvalidLoanStateException(InvalidLoanStateException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.UNPROCESSABLE_CONTENT,
                ex.getMessage()
        );
        problem.setTitle("Invalid loan state");

        return ResponseEntity
                .status(HttpStatus.UNPROCESSABLE_CONTENT)
                .body(problem);
    }

    @ExceptionHandler(SameParticipantException.class)
    public ResponseEntity<ProblemDetail> handleSameParticipantException(SameParticipantException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                ex.getMessage()
        );
        problem.setTitle("Same participant violation");

        return ResponseEntity
                .badRequest()
                .body(problem);
    }

    @ExceptionHandler(InvalidReturnDateException.class)
    public ResponseEntity<ProblemDetail> handleInvalidReturnDateException(InvalidReturnDateException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                ex.getMessage()
        );
        problem.setTitle("Invalid return date");

        return ResponseEntity
                .badRequest()
                .body(problem);
    }

    @ExceptionHandler(SelfReportException.class)
    public ResponseEntity<ProblemDetail> handleSelfReportException(SelfReportException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                ex.getMessage()
        );
        problem.setTitle("Self report violation");

        return ResponseEntity
                .badRequest()
                .body(problem);
    }

    @ExceptionHandler(NotLoanParticipantException.class)
    public ResponseEntity<ProblemDetail> handleNotLoanParticipantException(NotLoanParticipantException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                ex.getMessage()
        );
        problem.setTitle("Not a loan participant");

        return ResponseEntity
                .badRequest()
                .body(problem);
    }

    @ExceptionHandler(InvalidReportStateException.class)
    public ResponseEntity<ProblemDetail> handleInvalidReportStateException(InvalidReportStateException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.UNPROCESSABLE_CONTENT,
                ex.getMessage()
        );
        problem.setTitle("Invalid report state transition");

        return ResponseEntity
                .status(HttpStatus.UNPROCESSABLE_CONTENT)
                .body(problem);
    }

    @ExceptionHandler(InvalidReportResolutionException.class)
    public ResponseEntity<ProblemDetail> handleInvalidReportResolutionException(InvalidReportResolutionException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.UNPROCESSABLE_CONTENT,
                ex.getMessage()
        );
        problem.setTitle("Invalid report resolution");

        return ResponseEntity
                .status(HttpStatus.UNPROCESSABLE_CONTENT)
                .body(problem);
    }

    @ExceptionHandler(DuplicateBookRequestException.class)
    public ResponseEntity<ProblemDetail> handleDuplicateBookRequestException(DuplicateBookRequestException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT,
                ex.getMessage()
        );

        problem.setTitle("Book request duplicate");

        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(problem);
    }

    @ExceptionHandler(UserHasActiveLoansException.class)
    public ResponseEntity<ProblemDetail> handleUserHasActiveLoansException(UserHasActiveLoansException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT,
                ex.getMessage()
        );

        problem.setTitle("User has active loans and cannot be deleted");

        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(problem);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ProblemDetail> handleTypeMismatch(
            MethodArgumentTypeMismatchException exception,
            HttpServletRequest request
    ) {
        auditInvalidRequest(request, exception);
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                "Invalid value for parameter '" + exception.getName() + "'"
        );
        return ResponseEntity.badRequest().body(problem);
    }

    @ExceptionHandler(DuplicateEmailException.class)
    public ResponseEntity<ProblemDetail> handleDuplicateEmail(
            DuplicateEmailException exception
    ) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT,
                exception.getMessage()
        );
        problem.setTitle("Email already in use");
        return ResponseEntity.status(HttpStatus.CONFLICT).body(problem);
    }

    private void auditInvalidRequest(HttpServletRequest request, Exception exception) {
        Object handler = request.getAttribute(HandlerMapping.BEST_MATCHING_HANDLER_ATTRIBUTE);
        if (!(handler instanceof HandlerMethod method)) {
            return;
        }

        AuditRequest auditRequest = method.getMethodAnnotation(AuditRequest.class);
        if (auditRequest == null) {
            return;
        }

        Instant timeStamp = Instant.now();
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String actorName = authentication != null
                && authentication.isAuthenticated()
                && !(authentication instanceof AnonymousAuthenticationToken)
                ? authentication.getName() : null;

        Object variables = request.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE);
        String arguments = null;
        if (variables != null) {
            try {
                arguments = objectMapper.writeValueAsString(variables);
            } catch (RuntimeException ex) {
                log.warn("Exception while serializing request args for {}", auditRequest.value(), ex);
            }
        }

        try {
            auditLogService.register(
                    auditRequest.value(),
                    actorName,
                    method.getBeanType().getSimpleName() + "." + method.getMethod().getName(),
                    arguments,
                    null,
                    exception.getClass().getName(),
                    timeStamp
            );
        } catch (RuntimeException ex){
            log.error("Exception while saving request audit for {}", auditRequest.value(), ex);
        }
    }

    @ExceptionHandler(DuplicateReportException.class)
    public ResponseEntity<ProblemDetail> handleDuplicateReportException(DuplicateReportException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT,
                ex.getMessage()
        );
        problem.setTitle("Report duplicate");

        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(problem);
    }

    @ExceptionHandler(BookInUseException.class)
    public ResponseEntity<ProblemDetail> handleBookInUseException(BookInUseException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Book is in use");
        return ResponseEntity.status(HttpStatus.CONFLICT).body(problem);
    }
}