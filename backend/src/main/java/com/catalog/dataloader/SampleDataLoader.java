package com.catalog.dataloader;

import com.catalog.attribute.AttributeType;
import com.catalog.product.ProductStatus;
import lombok.RequiredArgsConstructor;
import net.datafaker.Faker;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Types;
import java.text.Normalizer;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Random;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Fills an empty database with sample data on startup.
 */
@Component
@RequiredArgsConstructor
class SampleDataLoader implements SmartInitializingSingleton {
	private final JdbcClient jdbc;
	private final JdbcTemplate jdbcTemplate;
	private final TransactionTemplate tx;

	private static final int CATEGORY_COUNT = 500;
	private static final int MAX_LEVEL = 6;
	private static final int ATTRIBUTE_COUNT = 300;
	private static final int ATTRIBUTES_PER_ROOT = 10;
	private static final int BATCH_SIZE = 5000;
	private static final int PRODUCT_COUNT = 200_000;
	private static final int BIG_DICTIONARY_SIZE = 50_000;
	private static final int OTHER_DICTIONARY_MAX = 2_000;

	private final Faker faker = new Faker(Locale.of("pl"), new Random(42));

	private static final List<String> SUBCATEGORIES = List.of(
		"Nowości", "Bestsellery", "Dla dzieci", "Dla dorosłych", "Klasyka",
		"Prezenty", "Akcesoria", "Kolekcje", "Zestawy", "Premium",
		"Edukacyjne", "Rodzinne", "Podróże", "Hobby", "Młodzież");

	private record AttributeDef(String name, AttributeType type) {}

	// The one attribute with the huge dictionary (50 000 values).
	private static final AttributeDef BIG_DICTIONARY = new AttributeDef("Wydawnictwo", AttributeType.DICTIONARY);

	private static final List<AttributeDef> ATTRIBUTE_DEFS = List.of(
		BIG_DICTIONARY,
		new AttributeDef("Marka", AttributeType.DICTIONARY),
		new AttributeDef("Producent", AttributeType.DICTIONARY),
		new AttributeDef("Gatunek", AttributeType.DICTIONARY),
		new AttributeDef("Język", AttributeType.DICTIONARY),
		new AttributeDef("Kolor", AttributeType.DICTIONARY),
		new AttributeDef("Materiał", AttributeType.DICTIONARY),
		new AttributeDef("Seria", AttributeType.DICTIONARY),
		new AttributeDef("Format", AttributeType.DICTIONARY),
		new AttributeDef("Oprawa", AttributeType.DICTIONARY),
		new AttributeDef("Platforma", AttributeType.DICTIONARY),
		new AttributeDef("Kraj produkcji", AttributeType.DICTIONARY),
		new AttributeDef("Kolekcja", AttributeType.DICTIONARY),
		new AttributeDef("Przeznaczenie", AttributeType.DICTIONARY),
		new AttributeDef("Rozmiar", AttributeType.DICTIONARY),
		new AttributeDef("Liczba stron", AttributeType.NUMBER),
		new AttributeDef("Rok wydania", AttributeType.NUMBER),
		new AttributeDef("Waga (g)", AttributeType.NUMBER),
		new AttributeDef("Wysokość (cm)", AttributeType.NUMBER),
		new AttributeDef("Szerokość (cm)", AttributeType.NUMBER),
		new AttributeDef("Pojemność (ml)", AttributeType.NUMBER),
		new AttributeDef("Moc (W)", AttributeType.NUMBER),
		new AttributeDef("Wiek od (lat)", AttributeType.NUMBER),
		new AttributeDef("Liczba elementów", AttributeType.NUMBER),
		new AttributeDef("Czas trwania (min)", AttributeType.NUMBER),
		new AttributeDef("Autor", AttributeType.TEXT),
		new AttributeDef("Tłumacz", AttributeType.TEXT),
		new AttributeDef("Ilustrator", AttributeType.TEXT),
		new AttributeDef("Model", AttributeType.TEXT),
		new AttributeDef("Numer katalogowy", AttributeType.TEXT),
		new AttributeDef("Opis wydawcy", AttributeType.TEXT),
		new AttributeDef("Zawartość zestawu", AttributeType.TEXT),
		new AttributeDef("Wersja kolekcjonerska", AttributeType.BOOLEAN),
		new AttributeDef("Z autografem", AttributeType.BOOLEAN),
		new AttributeDef("Nadaje się na prezent", AttributeType.BOOLEAN),
		new AttributeDef("Nowość", AttributeType.BOOLEAN),
		new AttributeDef("Wodoodporny", AttributeType.BOOLEAN),
		new AttributeDef("Bezprzewodowy", AttributeType.BOOLEAN));

	private record GeneratedCategory(long id, Long parentId, int level) {}
	private record Attribute(long id, long ownerCategoryId, String name, AttributeType type, boolean required, boolean multiple) {}
	private record NewProduct(String ean, String name, long categoryId, ProductStatus status, OffsetDateTime updatedAt) {}
	private record StoredProduct(long id, long categoryId, ProductStatus status) {}
	private record ValueRow(long productId, long attributeId, int position,
							String text, BigDecimal number, Boolean bool, Long dictionaryValueId) {}

	@Override
	public void afterSingletonsInstantiated() {
		if (alreadyHasProducts()) return;

		tx.executeWithoutResult(status -> {
			List<GeneratedCategory> categories = createCategories();
			List<Attribute> attributes = createAttributes(categories);
			Map<Long, List<Long>> dictionaries = createDictionaryValues(attributes);
			createProducts(categories, attributes, dictionaries);
		});
	}

	private boolean alreadyHasProducts() {
		return jdbc.sql("select exists (select 1 from product)").query(Boolean.class).single();
	}

	// ---------- categories ----------

	private List<GeneratedCategory> createCategories() {
		List<GeneratedCategory> all = new ArrayList<>(CATEGORY_COUNT);
		Set<String> usedNames = new HashSet<>();

		// 1. the hand-written tree: indentation of 2 spaces = one level
		List<GeneratedCategory> parents = new ArrayList<>();
		for (String line : readLines("data/categories.txt")) {
			int level = (line.length() - line.stripLeading().length()) / 2 + 1;
			Long parentId = level == 1 ? null : parents.get(level - 2).id();
			String name = line.strip();
			GeneratedCategory category = insertCategory(parentId, level, name);
			usedNames.add(parentId + "|" + name);
			if (parents.size() >= level) parents.set(level - 1, category); else parents.add(category);
			all.add(category);
		}

		// 2. generated subcategories up to CATEGORY_COUNT, below level 1
		Random random = new Random(42);
		while (all.size() < CATEGORY_COUNT) {
			GeneratedCategory parent = all.get(random.nextInt(all.size()));
			if (parent.level() < 2 || parent.level() >= MAX_LEVEL) continue;
			String name = SUBCATEGORIES.get(random.nextInt(SUBCATEGORIES.size()));
			if (!usedNames.add(parent.id() + "|" + name)) continue;
			all.add(insertCategory(parent.id(), parent.level() + 1, name));
		}
		return all;
	}

	private GeneratedCategory insertCategory(Long parentId, int level, String name) {
		long id = jdbc.sql("insert into category (parent_id, name) values (?, ?) returning id")
			.params(parentId, name)
			.query(Long.class)
			.single();
		return new GeneratedCategory(id, parentId, level);
	}

	private List<String> readLines(String path) {
		try (var in = new ClassPathResource(path).getInputStream()) {
			return new String(in.readAllBytes(), StandardCharsets.UTF_8).lines().filter(l -> !l.isBlank()).toList();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	// ---------- attributes ----------

	private List<Attribute> createAttributes(List<GeneratedCategory> categories) {
		Random random = new Random(43);
		List<Attribute> result = new ArrayList<>();
		Set<String> usedCodes = new HashSet<>();

		// 1. ATTRIBUTES_PER_ROOT on every root category: inherited by everything below it
		boolean firstRoot = true;
		for (GeneratedCategory root : categories) {
			if (root.level() != 1) continue;
			List<AttributeDef> defs = new ArrayList<>(ATTRIBUTE_DEFS);
			Collections.shuffle(defs, random);
			if (firstRoot) {                      // the big dictionary lives on the first root
				defs.remove(BIG_DICTIONARY);
				defs.add(0, BIG_DICTIONARY);
				firstRoot = false;
			}
			for (AttributeDef def : defs.subList(0, ATTRIBUTES_PER_ROOT)) {
				result.add(insertAttribute(root.id(), def, random));
				usedCodes.add(root.id() + "|" + code(def.name()));
			}
		}

		// 2. the rest on random deeper categories (levels 2-5)
		while (result.size() < ATTRIBUTE_COUNT) {
			GeneratedCategory owner = categories.get(random.nextInt(categories.size()));
			if (owner.level() < 2 || owner.level() >= MAX_LEVEL) continue;
			AttributeDef def = ATTRIBUTE_DEFS.get(random.nextInt(ATTRIBUTE_DEFS.size()));
			if (def.equals(BIG_DICTIONARY)) continue;
			if (!usedCodes.add(owner.id() + "|" + code(def.name()))) continue;
			result.add(insertAttribute(owner.id(), def, random));
		}
		return result;
	}

	private Attribute insertAttribute(long ownerCategoryId, AttributeDef def, Random random) {
		boolean big = def.equals(BIG_DICTIONARY);
		boolean required = big || random.nextDouble() < 0.15;
		boolean multiple = !big && (def.type() == AttributeType.DICTIONARY || def.type() == AttributeType.TEXT)
			&& random.nextDouble() < 0.15;
		long id = jdbc.sql("""
				insert into attribute (owner_category_id, code, name, type, required, multiple)
				values (?, ?, ?, ?, ?, ?) returning id
				""")
			.params(ownerCategoryId, code(def.name()), def.name(), def.type().name(), required, multiple)
			.query(Long.class)
			.single();
		return new Attribute(id, ownerCategoryId, def.name(), def.type(), required, multiple);
	}

	/** "Liczba stron" -> "liczba_stron" */
	private String code(String name) {
		return Normalizer.normalize(name.replace("ł", "l").replace("Ł", "L"), Normalizer.Form.NFD)
			.replaceAll("\\p{M}", "")
			.toLowerCase()
			.replaceAll("[^a-z0-9]+", "_")
			.replaceAll("^_|_$", "");
	}

	// ---------- dictionaries ----------

	/** Returns attribute id -> ids of its dictionary values. */
	private Map<Long, List<Long>> createDictionaryValues(List<Attribute> attributes) {
		Random random = new Random(44);
		Map<Long, List<Long>> result = new HashMap<>();

		for (Attribute attribute : attributes) {
			if (attribute.type() != AttributeType.DICTIONARY) continue;
			boolean big = attribute.name().equals(BIG_DICTIONARY.name());
			int size = big ? BIG_DICTIONARY_SIZE : 20 + random.nextInt(OTHER_DICTIONARY_MAX - 20);

			List<String> labels = generateLabels(attribute.name(), size, big);
			jdbcTemplate.batchUpdate(
				"insert into dictionary_value (attribute_id, label) values (?, ?)",
				labels, BATCH_SIZE,
				(ps, label) -> {
					ps.setLong(1, attribute.id());
					ps.setString(2, label);
				});

			result.put(attribute.id(), jdbc.sql("select id from dictionary_value where attribute_id = ? order by id")
				.param(attribute.id())
				.query(Long.class)
				.list());
		}
		return result;
	}

	/**
	 * Unique labels (ignoring case and extra spaces, like the DB index).
	 * Small natural domains (colors, languages) simply end up smaller than asked;
	 * the big dictionary always reaches its size by adding a number to a repeated name.
	 */
	private List<String> generateLabels(String attributeName, int size, boolean mustReachSize) {
		List<String> labels = new ArrayList<>(size);
		Set<String> seen = new HashSet<>();
		int misses = 0;
		while (labels.size() < size && (mustReachSize || misses < 50)) {
			String label = labelFor(attributeName);
			if (mustReachSize && misses > 0) label = label + " " + (labels.size() + 1);
			if (seen.add(label.strip().replaceAll("\\s+", " ").toLowerCase())) {
				labels.add(label);
				misses = 0;
			} else {
				misses++;
			}
		}
		return labels;
	}

	private String labelFor(String attributeName) {
		return switch (attributeName) {
			case "Wydawnictwo", "Marka", "Producent" -> faker.company().name();
			case "Kolor" -> faker.color().name();
			case "Gatunek" -> faker.book().genre();
			case "Materiał" -> faker.commerce().material();
			default -> faker.commerce().productName();
		};
	}

	// ---------- products ----------

	private void createProducts(List<GeneratedCategory> categories, List<Attribute> attributes,
								Map<Long, List<Long>> dictionaries) {
		Random random = new Random(45);

		// products live in leaf categories
		Set<Long> parentIds = categories.stream().map(GeneratedCategory::parentId).filter(Objects::nonNull)
			.collect(Collectors.toSet());
		List<GeneratedCategory> leaves = categories.stream().filter(c -> !parentIds.contains(c.id())).toList();

		// for every category: its own attributes + those inherited from all ancestors
		Map<Long, List<Attribute>> ownedBy = attributes.stream()
			.collect(Collectors.groupingBy(Attribute::ownerCategoryId));
		Map<Long, Long> parentOf = new HashMap<>();
		for (GeneratedCategory c : categories) {
			if (c.parentId() != null) parentOf.put(c.id(), c.parentId());
		}
		Map<Long, List<Attribute>> visible = new HashMap<>();
		for (GeneratedCategory c : categories) {
			List<Attribute> list = new ArrayList<>();
			for (Long current = c.id(); current != null; current = parentOf.get(current)) {
				list.addAll(ownedBy.getOrDefault(current, List.of()));
			}
			visible.put(c.id(), list);
		}

		// 1. the products themselves, 80% ACTIVE and 20% DRAFT
		List<NewProduct> products = new ArrayList<>(PRODUCT_COUNT);
		for (int i = 0; i < PRODUCT_COUNT; i++) {
			GeneratedCategory category = leaves.get(random.nextInt(leaves.size()));
			ProductStatus status = random.nextDouble() < 0.8 ? ProductStatus.ACTIVE : ProductStatus.DRAFT;
			OffsetDateTime updatedAt = OffsetDateTime.now().minus(random.nextInt(365 * 24 * 60), ChronoUnit.MINUTES);
			products.add(new NewProduct(ean13(i), faker.commerce().productName(), category.id(), status, updatedAt));
		}
		jdbcTemplate.batchUpdate(
			"insert into product (ean, name, category_id, status, updated_at) values (?, ?, ?, ?, ?)",
			products, BATCH_SIZE,
			(ps, p) -> {
				ps.setString(1, p.ean());
				ps.setString(2, p.name());
				ps.setLong(3, p.categoryId());
				ps.setString(4, p.status().name());
				ps.setObject(5, p.updatedAt());
			});

		// 2. their values; ACTIVE products always get every required attribute
		List<StoredProduct> stored = jdbc.sql("select id, category_id, status from product order by id")
			.query((rs, n) -> new StoredProduct(rs.getLong(1), rs.getLong(2), ProductStatus.valueOf(rs.getString(3))))
			.list();

		List<ValueRow> rows = new ArrayList<>(BATCH_SIZE + 100);
		for (StoredProduct product : stored) {
			boolean active = product.status() == ProductStatus.ACTIVE;
			for (Attribute attribute : visible.get(product.categoryId())) {
				boolean fill = random.nextDouble() < 0.7 || (attribute.required() && active);
				if (!fill) continue;
				addValues(rows, product.id(), attribute, dictionaries, random);
			}
			if (rows.size() >= BATCH_SIZE) {
				insertValues(rows);
				rows.clear();
			}
		}
		insertValues(rows);
	}

	private void addValues(List<ValueRow> rows, long productId, Attribute attribute,
						   Map<Long, List<Long>> dictionaries, Random random) {
		int count = attribute.multiple() ? 1 + random.nextInt(3) : 1;
		Set<Long> picked = new HashSet<>();     // no repeated dictionary value on one product
		int position = 0;
		for (int i = 0; i < count; i++) {
			switch (attribute.type()) {
				case TEXT -> rows.add(new ValueRow(productId, attribute.id(), position++,
					faker.lorem().sentence(3), null, null, null));
				case NUMBER -> rows.add(new ValueRow(productId, attribute.id(), position++,
					null, BigDecimal.valueOf(1 + random.nextInt(1000)), null, null));
				case BOOLEAN -> rows.add(new ValueRow(productId, attribute.id(), position++,
					null, null, random.nextBoolean(), null));
				case DICTIONARY -> {
					List<Long> ids = dictionaries.get(attribute.id());
					// cubing the random number makes low indexes much more common: a few popular values
					long valueId = ids.get((int) (ids.size() * Math.pow(random.nextDouble(), 3)));
					if (picked.add(valueId)) {
						rows.add(new ValueRow(productId, attribute.id(), position++, null, null, null, valueId));
					}
				}
				default -> throw new IllegalStateException("Unknown type " + attribute.type());
			}
		}
	}

	private void insertValues(List<ValueRow> rows) {
		jdbcTemplate.batchUpdate("""
				insert into product_value
					(product_id, attribute_id, position, text_value, number_value, boolean_value, dictionary_value_id)
				values (?, ?, ?, ?, ?, ?, ?)
				""",
			rows, BATCH_SIZE,
			(ps, r) -> {
				ps.setLong(1, r.productId());
				ps.setLong(2, r.attributeId());
				ps.setInt(3, r.position());
				ps.setObject(4, r.text(), Types.VARCHAR);
				ps.setObject(5, r.number(), Types.NUMERIC);
				ps.setObject(6, r.bool(), Types.BOOLEAN);
				ps.setObject(7, r.dictionaryValueId(), Types.BIGINT);
			});
	}

	/** A valid, unique EAN-13 for a running number. */
	private String ean13(long n) {
		String body = "59" + String.format("%010d", n);       // 12 digits
		int sum = 0;
		for (int i = 0; i < 12; i++) {
			int digit = body.charAt(i) - '0';
			sum += (i % 2 == 0) ? digit : digit * 3;
		}
		return body + (10 - sum % 10) % 10;
	}
}
