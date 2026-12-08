package com.catalog.attribute;

public record Attribute(
	long id,
	String code,
	String name,
	AttributeType type,
	boolean required,
	boolean multiple,
	long ownerCategoryId) {
}
