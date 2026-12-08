package com.catalog.common;

/** What is wrong with one attribute of a product, e.g. REQUIRED, INVALID or NOT_IN_CATEGORY. */
public record FieldError(long attributeId, String code) {
}
