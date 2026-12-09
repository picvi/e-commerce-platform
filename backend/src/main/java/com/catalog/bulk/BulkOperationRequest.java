package com.catalog.bulk;

import com.catalog.product.ProductStatus;

import java.util.List;

/**
 * The body of POST /bulk-operations. `target.mode` is IDS (with `ids`) or FILTER (with `filter` and optional `excludeIds`).
 * Empty `values` clears the value. Everything is checked in BulkOperationService.
 */
public record BulkOperationRequest(Target target, Long attributeId, List<Object> values) {

	public record Target(BulkMode mode, List<Long> ids, Filter filter, List<Long> excludeIds) {}

	/** The same filter as the query parameters of GET /products. */
	public record Filter(String q, Long categoryId, ProductStatus status, Long attributeId, Long valueId) {}
}
