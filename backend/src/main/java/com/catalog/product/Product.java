package com.catalog.product;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

/**
 * One product with all its attribute values.
 * `values` maps an attribute id to its values in order. A value is a String, a BigDecimal,
 * a Boolean or a DictionaryValue, depending on the attribute type.
 */
public record Product(
	long id,
	String ean,
	String name,
	long categoryId,
	ProductStatus status,
	Map<Long, List<Object>> values,
	long version,
	OffsetDateTime updatedAt) {
}
