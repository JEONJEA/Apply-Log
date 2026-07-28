package com.applylog.trash;

import java.time.Clock;
import java.util.List;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class TrashPurgeScheduler {
    private final TrashDeletionGroupRepository repository;
    private final TrashPurgeProcessor processor;
    private final Clock clock;
    private final TrashPurgeFailureRecorder failureRecorder;

    public TrashPurgeScheduler(TrashDeletionGroupRepository repository, TrashPurgeProcessor processor, Clock clock,
                               TrashPurgeFailureRecorder failureRecorder) {
        this.repository = repository;
        this.processor = processor;
        this.clock = clock;
        this.failureRecorder = failureRecorder;
    }

    @Scheduled(cron = "${app.trash.purge-cron:0 0 3 * * *}", zone = "UTC")
    public void purgeExpiredGroups() {
        repository.findAllByStatusInAndPurgeAtLessThanEqual(
                List.of(TrashGroupStatus.TRASHED, TrashGroupStatus.PURGE_FAILED), clock.instant())
                .forEach(group -> {
                    try { processor.purge(group.getId()); }
                    catch (RuntimeException exception) { failureRecorder.record(group.getId(), exception); }
                });
    }
}
