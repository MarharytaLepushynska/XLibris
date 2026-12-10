
package com.group.xlibris.user;

import com.group.xlibris.user.internal.CreateUserCommand;
import com.group.xlibris.user.internal.UpdateUserCommand;
import com.group.xlibris.user.internal.UserUpdateAdminCommand;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@AllArgsConstructor
@Getter
@Entity
@Table(name = "users",
        uniqueConstraints = @UniqueConstraint(
                name = "users_email",
                columnNames = "email"
        )
)
public class User {

    protected User() {}

    public User(
            UUID id,
            String name,
            String city,
            String photoURL,
            String email,
            String phone,
            Instant registrationDate,
            Role role,
            String password,
            Double ownerRating,
            Double borrowerRating,
            int successfulOwnerLoans,
            int successfulBorrowerLoans,
            int overdueReturnsCount
    ) {
        this.id = id;
        this.name = name;
        this.city = normalizeCity(city);
        this.photoURL = photoURL;
        this.email = email;
        this.phone = phone;
        this.registrationDate = registrationDate;
        this.role = role;
        this.password = password;
        this.ownerRating = ownerRating;
        this.borrowerRating = borrowerRating;
        this.successfulOwnerLoans = successfulOwnerLoans;
        this.successfulBorrowerLoans = successfulBorrowerLoans;
        this.overdueReturnsCount = overdueReturnsCount;
    }

    @Id
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, length = 70)
    private String city;

    @Column
    private String photoURL;

    @Column(nullable = false)
    private String email;

    @Column(nullable = false)
    private String phone;

    @Column(nullable = false, updatable = false)
    private Instant registrationDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Column(nullable = false)
    private String password;

    private Double ownerRating;
    private Double borrowerRating;
    private int successfulOwnerLoans;
    private int successfulBorrowerLoans;
    private int overdueReturnsCount;

    @Enumerated(EnumType.STRING)
    @Column(name = "account_status", nullable = false, length = 16)
    private AccountStatus accountStatus = AccountStatus.ACTIVE;

    @Enumerated(EnumType.STRING)
    @Column(name = "theme_mode", nullable = false, length = 10,
            columnDefinition = "varchar(10) default 'LIGHT'")
    private ThemeMode themeMode = ThemeMode.LIGHT;

    @Enumerated(EnumType.STRING)
    @Column(name = "color_palette", nullable = false, length = 16,
            columnDefinition = "varchar(16) default 'LATTE'")
    private ColorPalette colorPalette = ColorPalette.LATTE;

    public void updatePreferences(ThemeMode themeMode, ColorPalette colorPalette) {
        this.themeMode = themeMode;
        this.colorPalette = colorPalette;
    }

    private static String normalizeCity(String city) {
        if (city == null || city.isBlank()) {
            return city;
        }

        String normalized = city.trim().replaceAll("\\s+", " ");
        Locale ukrainian = Locale.forLanguageTag("uk");

        return normalized.substring(0, 1).toUpperCase(ukrainian)
                + normalized.substring(1).toLowerCase(ukrainian);
    }

    public static User create(CreateUserCommand command) {
        return new User(
                UUID.randomUUID(),
                command.name(),
                command.city(),
                command.photoURL(),
                command.email(),
                command.phone(),
                Instant.now(),
                Role.USER,
                command.password(),
                0.0, 0.0, 0, 0, 0
        );
    }

    public void updateDetails(UpdateUserCommand command) {
        this.name = command.name();
        this.city = normalizeCity(command.city());
        this.photoURL = command.photoURL();
        this.email = command.email();
        this.phone = command.phone();
    }

    public void updateDetails(UserUpdateAdminCommand command) {
        this.name = command.name();
        this.city = normalizeCity(command.city());
        this.photoURL = command.photoURL();
        this.email = command.email();
        this.phone = command.phone();
        this.role = command.role();
        this.ownerRating = command.ownerRating();
        this.borrowerRating = command.borrowerRating();
        this.successfulOwnerLoans = command.successfulOwnerLoans();
        this.successfulBorrowerLoans = command.successfulBorrowerLoans();
        this.overdueReturnsCount = command.overdueReturnsCount();
    }

    public void block() {
        this.accountStatus = AccountStatus.BLOCKED;
    }

    public void unblock() {
        this.accountStatus = AccountStatus.ACTIVE;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public void recordLoanAsOwner() {
        successfulOwnerLoans++;
    }

    public void recordLoanAsBorrower() {
        successfulBorrowerLoans++;
    }

    public void recordOverdueReturn() {
        overdueReturnsCount++;
    }

    public void updateOwnerRating(Double rating) {
        ownerRating = rating;
    }

    public void updateBorrowerRating(Double rating) {
        borrowerRating = rating;
    }
}
