package com.catalog.bulk;

import com.catalog.common.IssueReason;
import com.catalog.common.Page;
import com.catalog.product.ProductListFilter;
import com.catalog.product.ProductStatus;
import com.catalog.product.ValueRow;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.Types;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
@RequiredArgsConstructor
class BulkOperationRepository {
	private final JdbcClient jdbc;

	/**
	 * What the runner needs to know about an operation.
	 * IDS: the products are in bulk_operation_product. FILTER: the products are the ones `filter` selects.
	 */
	record Operation(long id, BulkMode mode, long attributeId, ProductListFilter filter) {
		boolean byIds() {
			return mode == BulkMode.IDS;
		}
	}

	/** A product of the current batch and whether the attribute applies to its category. */
	record BatchProduct(long id, ProductStatus status, boolean applicable) {}

	long create(BulkMode mode, long attributeId, BulkOperationRequest.Filter filter) {
		return jdbc.sql("""
				insert into bulk_operation
				    (state, mode, attribute_id, filter_q, filter_category_id, filter_status, filter_attribute_id, filter_value_id)
				values ('QUEUED', :mode, :attributeId, :q, :categoryId, :status, :filterAttributeId, :valueId)
				returning id""")
			.param("mode", mode.name())
			.param("attributeId", attributeId)
			.param("q", filter == null ? null : filter.q(), Types.VARCHAR)
			.param("categoryId", filter == null ? null : filter.categoryId(), Types.BIGINT)
			.param("status", filter == null || filter.status() == null ? null : filter.status().name(), Types.VARCHAR)
			.param("filterAttributeId", filter == null ? null : filter.attributeId(), Types.BIGINT)
			.param("valueId", filter == null ? null : filter.valueId(), Types.BIGINT)
			.query(Long.class)
			.single();
	}

	void addValues(long operationId, List<ValueRow> rows) {
		for (ValueRow row : rows) {
			jdbc.sql("""
					insert into bulk_operation_value
					    (operation_id, position, text_value, number_value, boolean_value, dictionary_value_id)
					values (:operationId, :position, :text, :number, :bool, :dictionaryValueId)""")
				.param("operationId", operationId)
				.param("position", row.position())
				.param("text", row.text(), Types.VARCHAR)
				.param("number", row.number(), Types.NUMERIC)
				.param("bool", row.bool(), Types.BOOLEAN)
				.param("dictionaryValueId", row.dictionaryValueId(), Types.BIGINT)
				.update();
		}
	}

	/** Stores the ids that belong to existing products. */
	void addProducts(long operationId, List<Long> productIds) {
		jdbc.sql("""
				insert into bulk_operation_product (operation_id, product_id)
				select :operationId, id from product where id in (:ids)
				on conflict do nothing""")
			.param("operationId", operationId)
			.param("ids", productIds)
			.update();
	}

	void addExcluded(long operationId, List<Long> productIds) {
		jdbc.sql("""
				insert into bulk_operation_excluded (operation_id, product_id)
				select :operationId, id from product where id in (:ids)
				on conflict do nothing""")
			.param("operationId", operationId)
			.param("ids", productIds)
			.update();
	}

	List<Long> excludedIds(long operationId) {
		return jdbc.sql("select product_id from bulk_operation_excluded where operation_id = :id")
			.param("id", operationId)
			.query(Long.class)
			.list();
	}

	/** The ids of the products and the excluded ids are only needed while the operation runs. */
	void deleteTargets(long operationId) {
		jdbc.sql("delete from bulk_operation_product where operation_id = :id").param("id", operationId).update();
		jdbc.sql("delete from bulk_operation_excluded where operation_id = :id").param("id", operationId).update();
	}

	/** Deletes finished operations older than `days`; their values, ids and issues go with them. */
	int deleteFinishedOlderThan(int days) {
		return jdbc.sql("""
				delete from bulk_operation
				where state in ('DONE', 'FAILED') and created_at < now() - make_interval(days => :days)""")
			.param("days", days)
			.update();
	}

	long countProducts(long operationId) {
		return jdbc.sql("select count(*) from bulk_operation_product where operation_id = :id")
			.param("id", operationId)
			.query(Long.class)
			.single();
	}

	long countValues(long operationId) {
		return jdbc.sql("select count(*) from bulk_operation_value where operation_id = :id")
			.param("id", operationId)
			.query(Long.class)
			.single();
	}

	void setTotal(long operationId, long total) {
		jdbc.sql("update bulk_operation set total = :total where id = :id")
			.param("total", total)
			.param("id", operationId)
			.update();
	}

	void setState(long operationId, BulkState state) {
		jdbc.sql("update bulk_operation set state = :state where id = :id")
			.param("state", state.name())
			.param("id", operationId)
			.update();
	}

	/** After a restart nobody is running the operations that were queued or running. */
	int failInterrupted() {
		return jdbc.sql("update bulk_operation set state = 'FAILED' where state in ('QUEUED', 'RUNNING')").update();
	}

	void addProgress(long operationId, long processed, long updated) {
		jdbc.sql("update bulk_operation set processed = processed + :processed, updated = updated + :updated where id = :id")
			.param("processed", processed)
			.param("updated", updated)
			.param("id", operationId)
			.update();
	}

	Optional<Operation> find(long operationId) {
		return jdbc.sql("select id, mode, attribute_id, filter_q, filter_category_id, filter_status, "
				+ "filter_attribute_id, filter_value_id from bulk_operation where id = :id")
			.param("id", operationId)
			.query((rs, n) -> {
				String status = rs.getString("filter_status");
				BulkMode mode = BulkMode.valueOf(rs.getString("mode"));
				ProductListFilter filter = mode == BulkMode.FILTER
					? new ProductListFilter(
						rs.getString("filter_q"),
						rs.getObject("filter_category_id", Long.class),
						status == null ? null : ProductStatus.valueOf(status),
						rs.getObject("filter_attribute_id", Long.class),
						rs.getObject("filter_value_id", Long.class),
						null,
						null,
						"name:asc", 1, 1)
					: null;
				return new Operation(rs.getLong("id"), mode, rs.getLong("attribute_id"), filter);
			})
			.optional();
	}

	/** The next ids of an IDS operation, in id order, after `afterId`. Only products that still exist. */
	List<Long> nextProductIds(long operationId, long afterId, int limit) {
		return jdbc.sql("""
				select bp.product_id from bulk_operation_product bp
				join product p on p.id = bp.product_id
				where bp.operation_id = :id and bp.product_id > :afterId
				order by bp.product_id limit :limit""")
			.param("id", operationId)
			.param("afterId", afterId)
			.param("limit", limit)
			.query(Long.class)
			.list();
	}

	/**
	 * Status and "does the attribute apply" for each product. The rows stay locked until the end of the batch,
	 * so a user saving a product at the same time waits instead of being overwritten.
	 *  The attribute applies when its owner is the category or an ancestor. */
	List<BatchProduct> batchProducts(List<Long> productIds, long ownerCategoryId) {
		return jdbc.sql("""
				with recursive chain(category_id, owner_id) as (
					select id, id from category
					where id in (select category_id from product where id in (:ids))
					union all
					select chain.category_id, c.parent_id
					from chain join category c on c.id = chain.owner_id
					where c.parent_id is not null)
				select p.id, p.status,
				       exists (select 1 from chain where chain.category_id = p.category_id
				                                      and chain.owner_id = :ownerCategoryId) as applicable
				from product p where p.id in (:ids)
				order by p.id
				for update of p""")
			.param("ids", productIds)
			.param("ownerCategoryId", ownerCategoryId)
			.query((rs, n) -> new BatchProduct(
				rs.getLong("id"), ProductStatus.valueOf(rs.getString("status")), rs.getBoolean("applicable")))
			.list();
	}

	/** Replaces the values of the attribute for these products with the values of the operation, and bumps their version. */
	void replaceValues(long operationId, long attributeId, List<Long> productIds, boolean clearing) {
		jdbc.sql("delete from product_value where attribute_id = :attributeId and product_id in (:ids)")
			.param("attributeId", attributeId)
			.param("ids", productIds)
			.update();

		if (!clearing) {
			jdbc.sql("""
					insert into product_value
					    (product_id, attribute_id, position, text_value, number_value, boolean_value, dictionary_value_id)
					select p.id, :attributeId, v.position, v.text_value, v.number_value, v.boolean_value, v.dictionary_value_id
					from product p cross join bulk_operation_value v
					where p.id in (:ids) and v.operation_id = :operationId""")
				.param("attributeId", attributeId)
				.param("operationId", operationId)
				.param("ids", productIds)
				.update();
		}

		jdbc.sql("update product set version = version + 1, updated_at = now() where id in (:ids)")
			.param("ids", productIds)
			.update();
	}

	void addIssues(long operationId, List<Long> productIds, IssueReason reason) {
		if (productIds.isEmpty()) return;
		jdbc.sql("""
				insert into bulk_operation_issue (operation_id, product_id, reason)
				select :operationId, id, :reason from product where id in (:ids)
				on conflict do nothing""")
			.param("operationId", operationId)
			.param("reason", reason.name())
			.param("ids", productIds)
			.update();
	}

	Optional<BulkOperationStatus> findStatus(long operationId) {
		return jdbc.sql("select id, state, total, processed, updated from bulk_operation where id = :id")
			.param("id", operationId)
			.query((rs, n) -> new BulkOperationStatus(
				rs.getLong("id"), BulkState.valueOf(rs.getString("state")), rs.getLong("total"),
				rs.getLong("processed"), rs.getLong("updated"), 0, Map.of()))
			.optional()
			.map(status -> {
				Map<IssueReason, Long> byReason = skippedByReason(operationId);
				long skipped = byReason.values().stream().mapToLong(Long::longValue).sum();
				return new BulkOperationStatus(status.id(), status.state(), status.total(), status.processed(),
					status.updated(), skipped, byReason);
			});
	}

	/** Reasons with no skipped products are left out. */
	private Map<IssueReason, Long> skippedByReason(long operationId) {
		Map<IssueReason, Long> result = new EnumMap<>(IssueReason.class);
		jdbc.sql("select reason, count(*) from bulk_operation_issue where operation_id = :id group by reason")
			.param("id", operationId)
			.query(rs -> {
				result.put(IssueReason.valueOf(rs.getString(1)), rs.getLong(2));
			});
		return result;
	}

	Page<BulkOperationIssue> findIssues(long operationId, IssueReason reason, int page, int size) {
		String where = reason == null ? "" : " and i.reason = :reason";

		var count = jdbc.sql("select count(*) from bulk_operation_issue i where i.operation_id = :id" + where)
			.param("id", operationId);
		var items = jdbc.sql("""
				select i.product_id, p.name, p.ean, i.reason
				from bulk_operation_issue i join product p on p.id = i.product_id
				where i.operation_id = :id""" + where + " order by i.product_id limit :size offset :offset")
			.param("id", operationId)
			.param("size", size)
			.param("offset", (page - 1) * size);
		if (reason != null) {
			count = count.param("reason", reason.name());
			items = items.param("reason", reason.name());
		}

		long total = count.query(Long.class).single();
		List<BulkOperationIssue> list = items
			.query((rs, n) -> new BulkOperationIssue(
				rs.getLong("product_id"), rs.getString("name"), rs.getString("ean"),
				IssueReason.valueOf(rs.getString("reason"))))
			.list();
		return new Page<>(list, total, page, size);
	}
}
