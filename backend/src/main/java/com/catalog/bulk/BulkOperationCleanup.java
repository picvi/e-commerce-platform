package com.catalog.bulk;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Finished operations (and their reports) are kept for a week. */
@Slf4j
@Component
@RequiredArgsConstructor
class BulkOperationCleanup {
	static final int RETENTION_DAYS = 7;

	private final BulkOperationRepository repository;

	@Scheduled(cron = "0 0 3 * * *")
	void deleteOldOperations() {
		int deleted = repository.deleteFinishedOlderThan(RETENTION_DAYS);
		if (deleted > 0) log.info("Deleted {} bulk operation(s) older than {} days", deleted, RETENTION_DAYS);
	}
}
