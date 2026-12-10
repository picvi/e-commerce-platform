package com.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.catalog.common.ApiException;
import com.catalog.common.FieldError;
import com.catalog.product.Product;
import com.catalog.product.ProductService;
import com.catalog.product.ProductStatus;
import com.catalog.product.ProductUpdate;
import com.catalog.product.ProductWrite;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;

/** The rules of creating and updating a product, against a real database. */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class ProductServiceTests {
	private static final AtomicLong EAN = new AtomicLong(20_000_000);

	@Autowired JdbcClient jdbc;
	@Autowired ProductService service;

	long root;      // owns both attributes
	long child;     // under root: the attributes apply here
	long other;     // another tree: no attributes
	long note;      // optional TEXT attribute
	long title;     // required TEXT attribute

	@BeforeEach
	void createData() {
		root = category(null);
		child = category(root);
		other = category(null);
		note = attribute(root, "note", false);
		title = attribute(root, "title", true);
	}

	@Test
	void createsAProductWithInheritedAttributeValues() {
		Product product = service.create(write(child, ProductStatus.ACTIVE, values(title, "Required", note, "Optional")));

		assertThat(product.categoryId()).isEqualTo(child);
		assertThat(product.version()).isEqualTo(0);
		assertThat(product.values().get(title)).containsExactly("Required");
		assertThat(product.values().get(note)).containsExactly("Optional");
	}

	@Test
	void refusesAnEanThatIsAlreadyTaken() {
		ProductWrite first = write(child, ProductStatus.DRAFT, Map.of());
		service.create(first);

		assertThatThrownBy(() -> service.create(first))
			.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("EAN_TAKEN"));
	}

	@Test
	void anActiveProductNeedsTheRequiredAttributesButADraftDoesNot() {
		ProductWrite withoutRequired = write(child, ProductStatus.ACTIVE, values(note, "Optional"));

		assertThatThrownBy(() -> service.create(withoutRequired))
			.isInstanceOfSatisfying(ApiException.class, e -> {
				assertThat(e.code()).isEqualTo("REQUIRED_ATTRIBUTES_MISSING");
				assertThat(e.fieldErrors()).containsExactly(new FieldError(title, "REQUIRED"));
			});

		Product draft = service.create(write(child, ProductStatus.DRAFT, values(note, "Optional")));
		assertThat(draft.status()).isEqualTo(ProductStatus.DRAFT);
	}

	@Test
	void refusesAValueOfAnAttributeTheCategoryDoesNotHave() {
		ProductWrite write = write(other, ProductStatus.DRAFT, values(note, "Not here"));

		assertThatThrownBy(() -> service.create(write))
			.isInstanceOfSatisfying(ApiException.class, e -> {
				assertThat(e.code()).isEqualTo("INVALID_VALUE");
				assertThat(e.fieldErrors()).containsExactly(new FieldError(note, "NOT_IN_CATEGORY"));
			});
	}

	@Test
	void anUpdateWithAnOldVersionIsAConflict() {
		Product product = service.create(write(child, ProductStatus.DRAFT, Map.of()));
		service.update(product.id(), update(product, child, product.version(), values(note, "First")));

		ProductUpdate stale = update(product, child, product.version(), values(note, "Second"));

		assertThatThrownBy(() -> service.update(product.id(), stale))
			.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("VERSION_CONFLICT"));
		String stored = jdbc.sql("select text_value from product_value where product_id = ? and attribute_id = ?")
			.params(product.id(), note).query(String.class).single();
		assertThat(stored).isEqualTo("First");
	}

	@Test
	void changingTheCategoryDropsTheValuesOfAttributesTheNewCategoryDoesNotHave() {
		Product product = service.create(write(child, ProductStatus.DRAFT, values(note, "Old")));

		Product moved = service.update(product.id(), update(product, other, product.version(), Map.of()));

		assertThat(moved.categoryId()).isEqualTo(other);
		assertThat(moved.values()).isEmpty();
		assertThat(moved.version()).isEqualTo(product.version() + 1);
	}

	/** Pairs of attribute id and a single text value. */
	private static Map<Long, List<Object>> values(Object... pairs) {
		Map<Long, List<Object>> values = new HashMap<>();
		for (int i = 0; i < pairs.length; i += 2) {
			values.put((Long) pairs[i], List.of(pairs[i + 1]));
		}
		return values;
	}

	private ProductWrite write(long category, ProductStatus status, Map<Long, List<Object>> values) {
		return new ProductWrite(String.valueOf(EAN.incrementAndGet()), "Test product", category, status, values);
	}

	private ProductUpdate update(Product product, long category, long version, Map<Long, List<Object>> values) {
		return new ProductUpdate(product.ean(), product.name(), category, product.status(), values, version);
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
}
