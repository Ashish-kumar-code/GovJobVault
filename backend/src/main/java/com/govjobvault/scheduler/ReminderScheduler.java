package com.govjobvault.scheduler;

import com.govjobvault.entity.JobApplication;
import com.govjobvault.enums.ApplicationStatus;
import com.govjobvault.enums.NotificationType;
import com.govjobvault.repository.JobApplicationRepository;
import com.govjobvault.repository.NotificationRepository;
import com.govjobvault.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class ReminderScheduler {

    private final JobApplicationRepository appRepo;
    private final NotificationRepository notificationRepo;
    private final NotificationService notificationService;

    /**
     * Runs daily at 8:00 AM. Creates reminder notifications for:
     * - Exam in 7 days
     * - Exam tomorrow
     * - Exam today (improvement #2)
     * - Admit card date passed but status still APPLIED
     */
    @Scheduled(cron = "0 0 8 * * *")
    @Transactional
    public void sendDailyReminders() {
        LocalDate today = LocalDate.now();
        LocalDateTime startOfDay = today.atStartOfDay();
        LocalDateTime weekAgo = today.minusDays(7).atStartOfDay();
        log.info("Running daily reminder scheduler for {}", today);

        // ── Exam in 7 days ──
        List<JobApplication> in7Days = appRepo.findByExamDate(today.plusDays(7));
        for (JobApplication app : in7Days) {
            notifyIfAbsent(app,
                    "Exam in 7 days: " + app.getJobTitle(),
                    "Your exam for " + app.getJobTitle() + " (" + app.getDepartment() + ") is in 7 days on " + app.getExamDate() + ".",
                    NotificationType.EXAM, startOfDay);
        }

        // ── Exam tomorrow ──
        List<JobApplication> tomorrow = appRepo.findByExamDate(today.plusDays(1));
        for (JobApplication app : tomorrow) {
            notifyIfAbsent(app,
                    "Exam TOMORROW: " + app.getJobTitle(),
                    "Your exam for " + app.getJobTitle() + " (" + app.getDepartment() + ") is TOMORROW on " + app.getExamDate() + ". Good luck!",
                    NotificationType.EXAM, startOfDay);
        }

        // ── Exam today (improvement #2) ──
        List<JobApplication> todayExams = appRepo.findByExamDate(today);
        for (JobApplication app : todayExams) {
            notifyIfAbsent(app,
                    "Exam TODAY: " + app.getJobTitle(),
                    "Your exam for " + app.getJobTitle() + " (" + app.getDepartment() + ") is TODAY! All the best!",
                    NotificationType.EXAM, startOfDay);
        }

        // ── Admit card date passed, status still APPLIED (remind at most once every 7 days) ──
        List<JobApplication> admitCardPending = appRepo.findByAdmitCardDateLessThanEqualAndStatus(today, ApplicationStatus.APPLIED);
        for (JobApplication app : admitCardPending) {
            notifyIfAbsent(app,
                    "Admit Card Reminder: " + app.getJobTitle(),
                    "The admit card date for " + app.getJobTitle() + " has passed. Please check if your admit card is available and update the status.",
                    NotificationType.ADMIT_CARD, weekAgo);
        }

        log.info("Daily reminders complete. Checked {} + {} + {} + {} applications",
                in7Days.size(), tomorrow.size(), todayExams.size(), admitCardPending.size());
    }

    private void notifyIfAbsent(JobApplication app, String title, String message, NotificationType type, LocalDateTime since) {
        if (notificationRepo.existsByUserAndRelatedApplicationIdAndTitleAndCreatedAtGreaterThanEqual(
                app.getUser(), app.getId(), title, since)) {
            return;
        }
        notificationService.createNotification(app.getUser(), title, message, type, app.getId());
    }
}
