package com.catalog.product;

import com.catalog.common.IssueReason;

/**
 * Everything the product list can be filtered, sorted and paged by.
 * Optional filters are null when not set; sort, page and size always have a value.
 */
public record ProductListFilter(
	String q,
	Long categoryId,
	ProductStatus status,
	Long attributeId,
	Long valueId,
	Long bulkOperationId,
	IssueReason issueReason,
	String sort,
	int page,
	int size) {
}
