package com.catalog.bulk;

import com.catalog.common.IssueReason;

public record BulkOperationIssue(long productId, String productName, String ean, IssueReason reason) {
}
