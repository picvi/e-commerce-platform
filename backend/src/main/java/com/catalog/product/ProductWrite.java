package com.catalog.product;

import java.util.List;
import java.util.Map;

/** The body of POST /products. Everything is validated in ProductService, so any field can be null here. */
public record ProductWrite(
	String ean,
	String name,
	Long categoryId,
	ProductStatus status,
	Map<Long, List<Object>> values) {
}
