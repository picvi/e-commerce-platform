package com.catalog.product;

import com.catalog.attribute.Attribute;
import com.catalog.attribute.AttributeRepository;

import java.math.BigDecimal;
import java.util.Map;

/** One row of product_value; exactly one of the four value fields is filled. */
public record ValueRow(long attributeId, int position, String text, BigDecimal number, Boolean bool,
					   Long dictionaryValueId) {

	/** The row for one value, or null when the value does not fit the attribute. */
	public static ValueRow of(Attribute attribute, Object value, int position, AttributeRepository attributes) {
		long id = attribute.id();
		return switch (attribute.type()) {
			case TEXT -> value instanceof String text && !text.isBlank()
				? new ValueRow(id, position, text.trim(), null, null, null) : null;
			case NUMBER -> value instanceof Number number
				? new ValueRow(id, position, null, new BigDecimal(number.toString()), null, null) : null;
			case BOOLEAN -> value instanceof Boolean bool
				? new ValueRow(id, position, null, null, bool, null) : null;
			case DICTIONARY -> value instanceof Map<?, ?> map
				&& map.get("id") instanceof Number valueId
				&& attributes.dictionaryValueExists(id, valueId.longValue())
				? new ValueRow(id, position, null, null, null, valueId.longValue()) : null;
		};
	}
}
