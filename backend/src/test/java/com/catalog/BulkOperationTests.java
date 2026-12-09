package com.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.catalog.bulk.BulkOperationRequest;
import com.catalog.bulk.BulkOperationRequest.Filter;
import com.catalog.bulk.BulkOperationRequest.Target;
import com.catalog.bulk.BulkOperationService;
import com.catalog.bulk.BulkOperationStatus;
import com.catalog.bulk.BulkMode;
import com.catalog.bulk.BulkState;
import com.catalog.common.IssueReason;
import com.catalog.common.ApiException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Runs real bulk operations against a database. The products and categories are the test's own,
 * and the operations only touch the products they name, so the sample data does not matter.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class BulkOperationTests {
	private static final AtomicLong EAN = new AtomicLong(10_000_000);

	@Autowired JdbcClient jdbc;
	@Autowired BulkOperationService service;

	long root;          // owns both attributes
	long child;         // under root: the attributes apply here
	long other;         // another tree: the attributes do not apply
	long note;          // optional TEXT attribute
	long title;         // required TEXT attribute
	long inChildDraft;
	long inChildActive;
	long inOther;

	@BeforeEach
	void createData() {
		root = category(null);
		child = category(root);
		other = category(null);
		note = attribute(root, "note", false);
		title = attribute(root, "title", true);
		inChildDraft = product(child, "DRAFT");
		inChildActive = product(child, "ACTIVE");
		inOther = product(other, "DRAFT");
		// the ACTIVE product has the required value
		jdbc.sql("insert into product_value (product_id, attribute_id, text_value) values (?, ?, 'Original')")
			.params(inChildActive, title).update();
	}

	@Test
	void setsTheValueAndSkipsProductsThatDoNotHaveTheAttribute() {
		BulkOperationStatus result = run(byIds(note, "Hello", inChildDraft, inChildActive, inOther));

		assertThat(result.state()).isEqualTo(BulkState.DONE);
		assertThat(result.total()).isEqualTo(3);
		assertThat(result.updated()).isEqualTo(2);
		assertThat(result.skippedByReason()).containsOnly(Map.entry(IssueReason.ATTRIBUTE_NOT_APPLICABLE, 1L));
		assertThat(textOf(inChildDraft, note)).isEqualTo("Hello");
		assertThat(textOf(inChildActive, note)).isEqualTo("Hello");
		assertThat(textOf(inOther, note)).isNull();

		// changed products get a new version, so an open form gets a 409; the skipped one is untouched
		assertThat(versionOf(inChildDraft)).isEqualTo(1);
		assertThat(versionOf(inChildActive)).isEqualTo(1);
		assertThat(versionOf(inOther)).isEqualTo(0);
		assertThat(statusOf(inChildActive)).isEqualTo("ACTIVE"); // the status never changes
	}

	@Test
	void doesNotClearARequiredValueOfAnActiveProduct() {
		BulkOperationStatus result = run(byIds(title, null, inChildDraft, inChildActive));

		assertThat(result.updated()).isEqualTo(1); // the DRAFT
		assertThat(result.skippedByReason()).containsOnly(Map.entry(IssueReason.REQUIRED_ATTRIBUTE_MISSING, 1L));
		assertThat(textOf(inChildActive, title)).isEqualTo("Original");
		assertThat(versionOf(inChildActive)).isEqualTo(0);
		assertThat(service.issues(result.id(), IssueReason.REQUIRED_ATTRIBUTE_MISSING, 1, 20).items())
			.extracting(issue -> issue.productId())
			.containsExactly(inChildActive);
	}

	@Test
	void changesTheProductsOfAFilterExceptTheExcluded() {
		BulkOperationRequest request = new BulkOperationRequest(
			new Target(BulkMode.FILTER, null, new Filter(null, child, null, null, null), List.of(inChildActive)),
			note, List.of("By filter"));

		BulkOperationStatus result = run(request);

		assertThat(result.total()).isEqualTo(1);
		assertThat(result.updated()).isEqualTo(1);
		assertThat(textOf(inChildDraft, note)).isEqualTo("By filter");
		assertThat(textOf(inChildActive, note)).isNull();
	}

	@Test
	void refusesAValueThatDoesNotFitTheAttribute() {
		BulkOperationRequest request = new BulkOperationRequest(
			new Target(BulkMode.IDS, List.of(inChildDraft), null, null), note, List.of(42));

		assertThatThrownBy(() -> service.start(request)).isInstanceOf(ApiException.class);
	}

	private BulkOperationStatus run(BulkOperationRequest request) {
		long id = service.start(request);
		for (int i = 0; i < 200; i++) {
			BulkOperationStatus status = service.status(id);
			if (status.state().finished()) return status;
			try {
				Thread.sleep(50);
			} catch (InterruptedException e) {
				throw new IllegalStateException(e);
			}
		}
		throw new AssertionError("The operation did not finish in 10 seconds");
	}

	private BulkOperationRequest byIds(long attributeId, String value, Long... ids) {
		return new BulkOperationRequest(
			new Target(BulkMode.IDS, List.of(ids), null, null), attributeId, value == null ? List.of() : List.of(value));
	}

	private long category(Long parent) {
		return jdbc.sql("insert into category (parent_id, name) values (?, 'Test') returning id")
			.param(parent).query(Long.class).single();
	}

	private long attribute(long owner, String code, boolean required) {
		return jdbc.sql("""
				insert into attribute (owner_category_id, code, name, type, required)
				values (?, ?, ?, 'TEXT', ?) returning id""")
			.params(owner, code, code, required).query(Long.class).single();
	}

	private long product(long category, String status) {
		long ean = EAN.incrementAndGet();
		return jdbc.sql("insert into product (ean, name, category_id, status) values (?, 'Test product', ?, ?) returning id")
			.params(String.valueOf(ean), category, status).query(Long.class).single();
	}

	private String textOf(long product, long attribute) {
		return jdbc.sql("select text_value from product_value where product_id = ? and attribute_id = ?")
			.params(product, attribute).query(String.class).optional().orElse(null);
	}

	private long versionOf(long product) {
		return jdbc.sql("select version from product where id = ?").param(product).query(Long.class).single();
	}

	private String statusOf(long product) {
		return jdbc.sql("select status from product where id = ?").param(product).query(String.class).single();
	}
}
