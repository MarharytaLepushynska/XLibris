package com.group.xlibris.notification.internal;

import com.group.xlibris.notification.NotificationService;
import com.group.xlibris.notification.NotificationType;
import com.group.xlibris.report.ReportCreatedEvent;
import com.group.xlibris.report.ReportRejectedEvent;
import com.group.xlibris.report.ReportResolvedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;
import com.group.xlibris.report.ReportAction;

@Component
@RequiredArgsConstructor
public class ReportNotificationListener {

    private final NotificationService notificationService;

    @ApplicationModuleListener
    public void handleReportCreated(ReportCreatedEvent event) {

        notificationService.createSystemNotification(
                event.reporterId(),
                NotificationType.REPORT_STATUS_CHANGED,
                "Вашу скаргу «" + event.title()
                + "» прийнято. Очікуйте на розгляд модератором"
        );
    }

    @ApplicationModuleListener
    public void handleReportResolved(ReportResolvedEvent event) {

        String comment = event.moderatorComment() == null
                         || event.moderatorComment().isBlank()
                ? ""
                : ". Коментар модератора: " + event.moderatorComment();

        notificationService.createSystemNotification(
                event.reporterId(),
                NotificationType.REPORT_STATUS_CHANGED,
                "Вашу скаргу розглянуто. Рішення: "
                + translateVerdict(event.verdict())
                + comment
        );

        notificationService.createSystemNotification(
                event.targetUserId(),
                NotificationType.REPORT_STATUS_CHANGED,
                "Скаргу щодо вас розглянуто. Рішення: "
                + translateVerdict(event.verdict())
                + comment
        );
    }

    @ApplicationModuleListener
    public void handleReportRejected(ReportRejectedEvent event) {

        String reason = event.reason() == null
                        || event.reason().isBlank()
                ? ""
                : ". Причина: " + event.reason();

        notificationService.createSystemNotification(
                event.reporterId(),
                NotificationType.REPORT_STATUS_CHANGED,
                "Вашу скаргу відхилено"
                + reason
        );
    }
    private String translateVerdict(ReportAction verdict) {
        if (verdict == null) {
            return "Не визначено";
        }

        return switch (verdict) {
            case NONE -> "Без застосування санкцій";
            case WARNING -> "Попередження";
            case RATING_PENALTY -> "Зниження рейтингу";
            case TEMPORARY_BAN -> "Тимчасове блокування";
        };
    }
}