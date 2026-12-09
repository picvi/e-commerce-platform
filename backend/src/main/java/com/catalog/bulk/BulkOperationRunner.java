package com.catalog.bulk;

import com.catalog.common.IssueReason;
import com.catalog.attribute.Attribute;
import com.catalog.attribute.AttributeRepository;
import com.catalog.bulk.BulkOperationRepository.BatchProduct;
import com.catalog.bulk.BulkOperationRepository.Operation;
import com.catalog.product.ProductRepository;
import com.catalog.product.ProductStatus;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.List;

/**
 * Does the work of one bulk operation, in batches. Every batch is its own transaction,
 * so the progress is visible while it runs, locks are short and one bad batch does not undo the rest.
 */
@Slf4j
@Component
@RequiredArgsConstructor
class BulkOperationRunner {
	static final int BATCH_SIZE = 500;

	private final BulkOperationRepository repository;
	private final ProductRepository productRepository;
	private final AttributeRepository attributeRepository;
	private final TransactionTemplate transaction;

	void run(long operationId) {
		try {
			Operation operation = repository.find(operationId).orElseThrow();
			Attribute attribute = attributeRepository.findById(operation.attributeId()).orElseThrow();
			boolean clearing = repository.countValues(operationId) == 0;
			List<Long> excluded = operation.byIds() ? List.of() : repository.excludedIds(operationId);

			repository.setState(operationId, BulkState.RUNNING);

			long last = 0;
			while (true) {
				List<Long> ids = operation.byIds()
					? repository.nextProductIds(operationId, last, BATCH_SIZE)
					: productRepository.idsMatching(operation.filter(), excluded, last, BATCH_SIZE);
				if (ids.isEmpty()) break;
				last = ids.get(ids.size() - 1);

				try {
					transaction.executeWithoutResult(status -> processBatch(operationId, attribute, clearing, ids));
				} catch (RuntimeException e) {
					log.warn("Batch of bulk operation {} failed", operationId, e);
					transaction.executeWithoutResult(status -> {
						repository.addIssues(operationId, ids, IssueReason.FAILED);
						repository.addProgress(operationId, ids.size(), 0);
					});
				}
			}

			repository.setState(operationId, BulkState.DONE);
		} catch (RuntimeException e) {
			log.error("Bulk operation {} failed", operationId, e);
			repository.setState(operationId, BulkState.FAILED);
		}
		repository.deleteTargets(operationId);
	}

	private void processBatch(long operationId, Attribute attribute, boolean clearing, List<Long> ids) {
		List<Long> toUpdate = new ArrayList<>();
		List<Long> notApplicable = new ArrayList<>();
		List<Long> requiredMissing = new ArrayList<>();

		for (BatchProduct product : repository.batchProducts(ids, attribute.ownerCategoryId())) {
			if (!product.applicable()) {
				notApplicable.add(product.id());
			} else if (clearing && attribute.required() && product.status() == ProductStatus.ACTIVE) {
				requiredMissing.add(product.id());
			} else {
				toUpdate.add(product.id());
			}
		}

		repository.addIssues(operationId, notApplicable, IssueReason.ATTRIBUTE_NOT_APPLICABLE);
		repository.addIssues(operationId, requiredMissing, IssueReason.REQUIRED_ATTRIBUTE_MISSING);
		if (!toUpdate.isEmpty()) {
			repository.replaceValues(operationId, attribute.id(), toUpdate, clearing);
		}
		repository.addProgress(operationId, ids.size(), toUpdate.size());
	}
}
