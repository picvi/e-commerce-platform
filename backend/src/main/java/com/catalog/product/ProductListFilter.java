package com.catalog.product;

/**
 * Everything the product list can be filtered, sorted and paged by.
 * Optional filters are null when not set; sort, page and size always have a value.
 */
record ProductListFilter(
	String q,
	Long categoryId,
	ProductStatus status,
	Long attributeId,
	Long valueId,
	String sort,
	int page,
	int size) {
}
