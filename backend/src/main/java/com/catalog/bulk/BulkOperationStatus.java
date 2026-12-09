package com.catalog.bulk;

import com.catalog.common.IssueReason;
import java.util.Map;

public record BulkOperationStatus(
	long id,
	BulkState state,
	long total,
	long processed,
	long updated,
	long skipped,
	Map<IssueReason, Long> skippedByReason) {
}
