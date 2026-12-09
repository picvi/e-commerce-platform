package com.catalog.bulk;

import com.catalog.common.IssueReason;
import com.catalog.attribute.Attribute;
import com.catalog.attribute.AttributeRepository;
import com.catalog.common.ApiException;
import com.catalog.common.Page;
import com.catalog.product.ProductListFilter;
import com.catalog.product.ProductRepository;
import com.catalog.product.ValueRow;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.ExecutorService;
import java.util.function.Consumer;

@Slf4j
@Service
@RequiredArgsConstructor
public class BulkOperationService {
	/** Longer lists should use a filter. */
	static final int MAX_IDS = 10_000;
	private static final int ID_CHUNK = 1_000;

	private final BulkOperationRepository repository;
	private final BulkOperationRunner runner;
	private final ProductRepository productRepository;
	private final AttributeRepository attributeRepository;
	private final TransactionTemplate transaction;
	private final ExecutorService bulkExecutor;

	/** Checks the request, stores the operation and queues it. Returns its id at once; the work happens later. */
	public long start(BulkOperationRequest request) {
		if (request == null || request.target() == null || request.attributeId() == null) {
			throw ApiException.validation("The target and the attribute are required");
		}
		Attribute attribute = attributeRepository.findById(request.attributeId())
			.orElseThrow(() -> ApiException.validation("Unknown attribute"));
		List<ValueRow> rows = valueRows(attribute, request.values());

		BulkOperationRequest.Target target = request.target();
		if (target.mode() == null) {
			throw ApiException.validation("The target mode must be IDS or FILTER");
		}
		boolean byIds = target.mode() == BulkMode.IDS;
		if (!byIds && target.filter() == null) {
			throw ApiException.validation("The filter is required");
		}
		List<Long> ids = distinct(byIds ? target.ids() : target.excludeIds());
		if (byIds && ids.isEmpty()) {
			throw ApiException.validation("Select at least one product");
		}

		long id = Objects.requireNonNull(transaction.execute(status -> {
			long operationId = repository.create(target.mode(), attribute.id(), byIds ? null : target.filter());
			repository.addValues(operationId, rows);

			long total;
			if (byIds) {
				inChunks(ids, chunk -> repository.addProducts(operationId, chunk));
				total = repository.countProducts(operationId);
			} else {
				inChunks(ids, chunk -> repository.addExcluded(operationId, chunk));
				total = productRepository.countMatching(toFilter(target.filter()), ids);
			}
			repository.setTotal(operationId, total);
			return operationId;
		}));

		// The operation is committed, so the runner can see it.
		bulkExecutor.execute(() -> runner.run(id));
		return id;
	}

	public BulkOperationStatus status(long id) {
		return repository.findStatus(id).orElseThrow(() -> ApiException.notFound("Bulk operation not found"));
	}

	public Page<BulkOperationIssue> issues(long id, IssueReason reason, int page, int size) {
		status(id); // 404 for an unknown operation
		return repository.findIssues(id, reason, Math.max(page, 1), Math.clamp(size, 1, 100));
	}

	/** An operation that was queued or running when the application stopped will never finish. */
	@EventListener(ApplicationReadyEvent.class)
	void failInterruptedOperations() {
		int failed = repository.failInterrupted();
		if (failed > 0) log.warn("{} bulk operation(s) were interrupted by a restart and are marked FAILED", failed);
	}

	/** The values as rows. Throws when a value does not fit the attribute, so a bad request never starts. */
	private List<ValueRow> valueRows(Attribute attribute, List<Object> values) {
		if (values == null || values.isEmpty()) return List.of();
		if (values.size() > 1 && !attribute.multiple()) {
			throw ApiException.validation("This attribute takes one value");
		}
		List<ValueRow> rows = new ArrayList<>();
		for (int position = 0; position < values.size(); position++) {
			ValueRow row = ValueRow.of(attribute, values.get(position), position, attributeRepository);
			if (row == null) throw ApiException.validation("The value does not fit the attribute");
			rows.add(row);
		}
		return rows;
	}

	private static List<Long> distinct(List<Long> ids) {
		List<Long> distinct = ids == null ? List.of() : ids.stream().distinct().toList();
		if (distinct.size() > MAX_IDS) {
			throw ApiException.validation("At most " + MAX_IDS + " product ids can be sent");
		}
		return distinct;
	}

	private static void inChunks(List<Long> ids, Consumer<List<Long>> action) {
		for (int from = 0; from < ids.size(); from += ID_CHUNK) {
			action.accept(ids.subList(from, Math.min(from + ID_CHUNK, ids.size())));
		}
	}

	static ProductListFilter toFilter(BulkOperationRequest.Filter f) {
		return new ProductListFilter(f.q(), f.categoryId(), f.status(), f.attributeId(), f.valueId(),
			null, null, "name:asc", 1, 1);
	}
}
