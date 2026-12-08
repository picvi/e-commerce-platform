package com.catalog.product;

import com.catalog.common.Page;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RequiredArgsConstructor
@Repository
public class ProductRepository {
	private static final String DEFAULT_SORT = "name:asc";
	private static final Map<String, String> SORTS = Map.of(
		"name:asc", "p.name, p.id",
		"name:desc", "p.name desc, p.id desc",
		"updatedAt:desc", "p.updated_at desc, p.id desc",
		"updatedAt:asc", "p.updated_at, p.id"
	);

	private final JdbcClient jdbc;

	Page<ProductListItem> findPage(ProductListFilter f) {
		String cte = "";
		List<String> where = new ArrayList<>();
		Map<String, Object> params = new HashMap<>();

		if (f.q() != null && !f.q().isBlank()) {
			where.add("(p.name ilike '%' || :q || '%' or p.ean like :q || '%')");
			params.put("q", f.q().strip());
		}

		if (f.status() != null) {
			where.add("p.status = :status");
			params.put("status", f.status().name());
		}

		if (f.categoryId() != null) {
			cte = """
				with recursive tree as (
					select id from category where id = :categoryId
					union all
					select c.id from category c join tree t on c.parent_id = t.id)
				""";
			where.add("p.category_id in (select id from tree)");
			params.put("categoryId", f.categoryId());
		}

		if (f.attributeId() != null && f.valueId() != null) {
			where.add("""
				exists (select 1 from product_value pv
						where pv.product_id = p.id
							and pv.attribute_id = :attributeId
							and pv.dictionary_value_id = :valueId)""");
			params.put("attributeId", f.attributeId());
			params.put("valueId", f.valueId());
		}

		String whereSql = where.isEmpty() ? "" : " where " + String.join(" and ", where);

		long total = jdbc.sql((cte + "select count(*) from product p" + whereSql))
			.params(params)
			.query(Long.class)
			.single();

		Map<String, Object> dataParams = new HashMap<>(params);
		dataParams.put("size", f.size());
		dataParams.put("offset", (f.page() - 1) * f.size());

		List<ProductListItem> items = jdbc.sql(cte + """
				select p.id, p.name, p.ean, p.category_id, p.status, p.updated_at
				from product p""" + whereSql
				+ " order by " + SORTS.getOrDefault(f.sort(), SORTS.get(DEFAULT_SORT))
				+ " limit :size offset :offset")
			.params(dataParams)
			.query((rs, n) -> new ProductListItem(
				rs.getLong("id"),
				rs.getString("name"),
				rs.getString("ean"),
				rs.getLong("category_id"),
				ProductStatus.valueOf(rs.getString("status")),
				0, 0,                                      // requiredFilled / requiredTotal: step 5
				rs.getObject("updated_at", OffsetDateTime.class)))
			.list();

		return new Page<>(withRequiredCounts(items), total, f.page(), f.size());

	}


	/**
	 * Fills requiredFilled / requiredTotal, only for the products of the current page.
	 * requiredTotal: required attributes owned by the category of the product or by any of its ancestors.
	 * requiredFilled: how many of them the product has a value for.
	 */
	private List<ProductListItem> withRequiredCounts(List<ProductListItem> items) {
		if (items.isEmpty()) return items;

		List<Long> productIds = items.stream().map(ProductListItem::id).toList();
		List<Long> categoryIds = items.stream().map(ProductListItem::categoryId).distinct().toList();

		Map<Long, Integer> totalByCategory = new HashMap<>();
		jdbc.sql("""
				with recursive chain(category_id, owner_id) as (
					select id, id from category where id in (:categoryIds)
					union all
					select chain.category_id, c.parent_id
					from chain join category c on c.id = chain.owner_id
					where c.parent_id is not null)
				select chain.category_id, count(*)
				from chain join attribute a on a.owner_category_id = chain.owner_id and a.required
				group by chain.category_id
				""")
			.param("categoryIds", categoryIds)
			.query(rs -> {
				totalByCategory.put(rs.getLong(1), rs.getInt(2));
			});

		Map<Long, Integer> filledByProduct = new HashMap<>();
		jdbc.sql("""
				select pv.product_id, count(distinct pv.attribute_id)
				from product_value pv join attribute a on a.id = pv.attribute_id and a.required
				where pv.product_id in (:productIds)
				group by pv.product_id
				""")
			.param("productIds", productIds)
			.query(rs -> {
				filledByProduct.put(rs.getLong(1), rs.getInt(2));
			});

		return items.stream()
			.map(i -> new ProductListItem(i.id(), i.name(), i.ean(), i.categoryId(), i.status(),
				filledByProduct.getOrDefault(i.id(), 0),
				totalByCategory.getOrDefault(i.categoryId(), 0),
				i.updatedAt()))
			.toList();
	}
}
