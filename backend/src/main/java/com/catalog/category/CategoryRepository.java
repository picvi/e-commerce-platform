package com.catalog.category;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Repository
@RequiredArgsConstructor
class CategoryRepository {

	private record Row(long id, Long parentId, String name) {}

	private final JdbcClient jdbc;

	List<Category> findTree() {
		List<Row> rows = jdbc.sql("select id, parent_id, name from category order by id")
			.query((rs, n) -> new Row(
				rs.getLong("id"),
				rs.getObject("parent_id", Long.class),
				rs.getString("name")))
			.list();

		Map<Long, Category> byId = new HashMap<>();
		for (Row row : rows) {
			byId.put(row.id(), new Category(row.id(), row.parentId(), row.name(), new ArrayList<>()));
		}

		List<Category> roots = new ArrayList<>();
		for (Row row : rows) {
			Category node = byId.get(row.id());
			if (row.parentId() == null) {
				roots.add(node);
			} else {
				byId.get(row.parentId()).children().add(node);
			}
		}
		return roots;
	}
}
