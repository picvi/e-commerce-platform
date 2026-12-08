package com.catalog.product;

import com.catalog.attribute.Attribute;
import com.catalog.attribute.AttributeRepository;
import com.catalog.common.ApiException;
import com.catalog.common.FieldError;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Types;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Creates and updates products. Every write goes through the same checks:
 * the values must fit the attributes of the category, and an ACTIVE product needs all required ones.
 */
@Service
@RequiredArgsConstructor
public class ProductService {
	private static final Pattern EAN = Pattern.compile("^([0-9]{8}|[0-9]{13})$");

	private final JdbcClient jdbc;
	private final ProductRepository productRepository;
	private final AttributeRepository attributeRepository;

	@Transactional
	public Product create(ProductWrite write) {
		List<ValueRow> rows = validate(write);

		long id;
		try {
			id = jdbc.sql("""
					insert into product (ean, name, category_id, status)
					values (:ean, :name, :categoryId, :status) returning id""")
				.param("ean", write.ean())
				.param("name", write.name().trim())
				.param("categoryId", write.categoryId())
				.param("status", write.status().name())
				.query(Long.class)
				.single();
		} catch (DuplicateKeyException e) {
			throw eanTaken();
		}

		insertValues(id, rows);
		return productRepository.findById(id).orElseThrow();
	}

	@Transactional
	public Product update(long id, ProductUpdate update) {
		if (update.version() == null) {
			throw ApiException.validation("The version is required");
		}
		ProductWrite write = update.toWrite();
		List<ValueRow> rows = validate(write);

		// The version in the where clause is the conflict check: someone else saved first => 0 rows.
		int changed;
		try {
			changed = jdbc.sql("""
					update product
					set ean = :ean, name = :name, category_id = :categoryId, status = :status,
					    version = version + 1, updated_at = now()
					where id = :id and version = :version""")
				.param("ean", write.ean())
				.param("name", write.name().trim())
				.param("categoryId", write.categoryId())
				.param("status", write.status().name())
				.param("id", id)
				.param("version", update.version())
				.update();
		} catch (DuplicateKeyException e) {
			throw eanTaken();
		}

		if (changed == 0) {
			boolean exists = jdbc.sql("select exists (select 1 from product where id = :id)")
				.param("id", id)
				.query(Boolean.class)
				.single();
			if (!exists) throw ApiException.notFound("Product not found");
			throw ApiException.conflict("VERSION_CONFLICT", "The product was changed by someone else");
		}

		jdbc.sql("delete from product_value where product_id = :id").param("id", id).update();
		insertValues(id, rows);
		return productRepository.findById(id).orElseThrow();
	}

	/** Checks the whole write and returns the rows to store. Throws ApiException when something is wrong. */
	private List<ValueRow> validate(ProductWrite write) {
		if (write.name() == null || write.name().isBlank()) {
			throw ApiException.validation("The name is required");
		}
		if (write.ean() == null || !EAN.matcher(write.ean()).matches()) {
			throw ApiException.validation("The EAN must have 8 or 13 digits");
		}
		if (write.status() == null) {
			throw ApiException.validation("The status is required");
		}
		if (write.categoryId() == null || !attributeRepository.categoryExists(write.categoryId())) {
			throw ApiException.validation("Unknown category");
		}

		Map<Long, Attribute> attributes = new LinkedHashMap<>();
		for (Attribute attribute : attributeRepository.findByCategory(write.categoryId())) {
			attributes.put(attribute.id(), attribute);
		}

		List<ValueRow> rows = new ArrayList<>();
		List<FieldError> invalid = new ArrayList<>();
		Map<Long, List<Object>> values = write.values() == null ? Map.of() : write.values();

		for (Map.Entry<Long, List<Object>> entry : values.entrySet()) {
			long attributeId = entry.getKey();
			List<Object> list = entry.getValue();
			if (list == null || list.isEmpty()) continue; // no value, same as not sent

			Attribute attribute = attributes.get(attributeId);
			if (attribute == null) {
				invalid.add(new FieldError(attributeId, "NOT_IN_CATEGORY"));
				continue;
			}
			if (list.size() > 1 && !attribute.multiple()) {
				invalid.add(new FieldError(attributeId, "INVALID"));
				continue;
			}

			List<ValueRow> attributeRows = new ArrayList<>();
			for (int position = 0; position < list.size(); position++) {
				ValueRow row = toRow(attribute, list.get(position), position);
				if (row == null) break;
				attributeRows.add(row);
			}
			if (attributeRows.size() == list.size()) {
				rows.addAll(attributeRows);
			} else {
				invalid.add(new FieldError(attributeId, "INVALID"));
			}
		}

		if (!invalid.isEmpty()) {
			throw ApiException.unprocessable("INVALID_VALUE",
				"Some values do not fit their attributes or the category", invalid);
		}

		if (write.status() == ProductStatus.ACTIVE) {
			List<Long> filled = rows.stream().map(ValueRow::attributeId).distinct().toList();
			List<FieldError> missing = attributes.values().stream()
				.filter(Attribute::required)
				.filter(a -> !filled.contains(a.id()))
				.map(a -> new FieldError(a.id(), "REQUIRED"))
				.toList();
			if (!missing.isEmpty()) {
				throw ApiException.unprocessable("REQUIRED_ATTRIBUTES_MISSING",
					"An ACTIVE product needs all required attributes", missing);
			}
		}

		return rows;
	}

	/** The row for one value, or null when the value does not fit the attribute. */
	private ValueRow toRow(Attribute attribute, Object value, int position) {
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
				&& attributeRepository.dictionaryValueExists(id, valueId.longValue())
				? new ValueRow(id, position, null, null, null, valueId.longValue()) : null;
		};
	}

	private void insertValues(long productId, List<ValueRow> rows) {
		for (ValueRow row : rows) {
			jdbc.sql("""
					insert into product_value
					    (product_id, attribute_id, position, text_value, number_value, boolean_value, dictionary_value_id)
					values (:productId, :attributeId, :position, :text, :number, :bool, :dictionaryValueId)""")
				.param("productId", productId)
				.param("attributeId", row.attributeId())
				.param("position", row.position())
				.param("text", row.text(), Types.VARCHAR)
				.param("number", row.number(), Types.NUMERIC)
				.param("bool", row.bool(), Types.BOOLEAN)
				.param("dictionaryValueId", row.dictionaryValueId(), Types.BIGINT)
				.update();
		}
	}

	private static ApiException eanTaken() {
		return ApiException.conflict("EAN_TAKEN", "Another product already has this EAN");
	}

	/** One row of product_value; exactly one of the four value fields is filled. */
	private record ValueRow(long attributeId, int position, String text, BigDecimal number, Boolean bool,
							Long dictionaryValueId) {}
}
