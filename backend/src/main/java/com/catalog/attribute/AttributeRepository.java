package com.catalog.attribute;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RequiredArgsConstructor
@Repository
public class AttributeRepository {
	private static final String ATTRIBUTE_COLUMNS =
		"a.id, a.code, a.name, a.type, a.required, a.multiple, a.owner_category_id";

	// the same expression as the unique index on dictionary_value, so equal values match
	private static final String NORMALIZED_LABEL = "lower(btrim(regexp_replace(label, '\\s+', ' ', 'g')))";

	private final JdbcClient jdbc;

	public boolean categoryExists(long categoryId) {
		return jdbc.sql("select exists (select 1 from category where id = :id)")
			.param("id", categoryId)
			.query(Boolean.class)
			.single();
	}

	public boolean attributeExists(long attributeId) {
		return jdbc.sql("select exists (select 1 from attribute where id = :id)")
			.param("id", attributeId)
			.query(Boolean.class)
			.single();
	}

	public Optional<Attribute> findById(long attributeId) {
		return jdbc.sql("select " + ATTRIBUTE_COLUMNS + " from attribute a where a.id = :id")
			.param("id", attributeId)
			.query(Attribute.class)
			.optional();
	}

	/** True when `valueId` is a value of the dictionary of this attribute. */
	public boolean dictionaryValueExists(long attributeId, long valueId) {
		return jdbc.sql("select exists (select 1 from dictionary_value where id = :valueId and attribute_id = :attributeId)")
			.param("valueId", valueId)
			.param("attributeId", attributeId)
			.query(Boolean.class)
			.single();
	}

	/** Attributes of a category and of all its ancestors: required first, then by name. */
	public List<Attribute> findByCategory(long categoryId) {
		return jdbc.sql("""
				with recursive chain(id, parent_id) as (
					select id, parent_id from category where id = :categoryId
					union all
					select c.id, c.parent_id from category c join chain on c.id = chain.parent_id)
				select %s
				from attribute a join chain on a.owner_category_id = chain.id
				order by a.required desc, a.name, a.id""".formatted(ATTRIBUTE_COLUMNS))
			.param("categoryId", categoryId)
			.query(Attribute.class)
			.list();
	}

	/** All attributes, or only those of one type when `type` is set. */
	public List<Attribute> findAll(AttributeType type) {
		String where = type == null ? "" : " where a.type = :type";
		var statement = jdbc.sql("select " + ATTRIBUTE_COLUMNS + " from attribute a" + where + " order by a.name, a.id");
		if (type != null) {
			statement = statement.param("type", type.name());
		}
		return statement.query(Attribute.class).list();
	}

	/** Values of one dictionary, by label fragment and/or by id. */
	public List<DictionaryValue> searchDictionary(long attributeId, String q, Long valueId, int limit) {
		List<String> where = new ArrayList<>();
		Map<String, Object> params = new HashMap<>();

		where.add("attribute_id = :attributeId");
		params.put("attributeId", attributeId);
		params.put("limit", limit);

		if (valueId != null) {
			where.add("id = :valueId");
			params.put("valueId", valueId);
		}
		if (q != null && !q.isBlank()) {
			where.add("label ilike :q");
			params.put("q", "%" + escapeLike(q.trim()) + "%");
		}

		return jdbc.sql("select id, label from dictionary_value where " + String.join(" and ", where)
				+ " order by label, id limit :limit")
			.params(params)
			.query(DictionaryValue.class)
			.list();
	}

	/** Adds a value. Empty when an equal value (ignoring case and extra whitespace) already exists. */
	public Optional<DictionaryValue> addDictionaryValue(long attributeId, String label) {
		return jdbc.sql("insert into dictionary_value (attribute_id, label) values (:attributeId, :label)"
				+ " on conflict (attribute_id, " + NORMALIZED_LABEL + ") do nothing returning id, label")
			.param("attributeId", attributeId)
			.param("label", normalize(label))
			.query(DictionaryValue.class)
			.optional();
	}

	/** The value that is equal to `label` ignoring case and extra whitespace, if there is one. */
	public Optional<DictionaryValue> findDictionaryValueByLabel(long attributeId, String label) {
		return jdbc.sql("select id, label from dictionary_value where attribute_id = :attributeId and "
				+ NORMALIZED_LABEL + " = lower(:label)")
			.param("attributeId", attributeId)
			.param("label", normalize(label))
			.query(DictionaryValue.class)
			.optional();
	}

	private static String normalize(String label) {
		return label.trim().replaceAll("\\s+", " ");
	}

	private static String escapeLike(String text) {
		return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
	}
}
