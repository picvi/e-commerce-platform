package com.catalog.product;

import java.util.List;
import java.util.Map;

/** The body of PUT /products/{id}: the same as ProductWrite plus the version the form was loaded with. */
public record ProductUpdate(
	String ean,
	String name,
	Long categoryId,
	ProductStatus status,
	Map<Long, List<Object>> values,
	Long version) {

	ProductWrite toWrite() {
		return new ProductWrite(ean, name, categoryId, status, values);
	}
}
