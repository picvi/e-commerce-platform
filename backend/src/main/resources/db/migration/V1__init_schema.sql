-- pg_trgm: fast "contains" search on product names and dictionary labels
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Categories form a tree of any depth. Created by the generator, never edited by the app.
CREATE TABLE category (
	id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	parent_id bigint REFERENCES category (id),
	name      text NOT NULL
);

-- An attribute belongs to one category and applies to it and all its subcategories.
CREATE TABLE attribute (
	id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	owner_category_id bigint  NOT NULL REFERENCES category (id),
	code              text    NOT NULL,
	name              text    NOT NULL,
	type              text    NOT NULL CHECK (type IN ('TEXT', 'NUMBER', 'BOOLEAN', 'DICTIONARY')),
	required          boolean NOT NULL DEFAULT false,
	multiple          boolean NOT NULL DEFAULT false,
	UNIQUE (owner_category_id, code)
);

-- The dictionary of an attribute is all rows with its attribute_id.
CREATE TABLE dictionary_value (
	id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	attribute_id bigint NOT NULL REFERENCES attribute (id),
	label        text   NOT NULL CHECK (btrim(label) <> '')
);

-- No two equal values in one dictionary, ignoring case and extra whitespace.
CREATE UNIQUE INDEX dictionary_value_label_uq
	ON dictionary_value (attribute_id, lower(btrim(regexp_replace(label, '\s+', ' ', 'g'))));
CREATE INDEX dictionary_value_label_trgm ON dictionary_value USING gin (label gin_trgm_ops);

CREATE TABLE product (
	id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	ean         text   NOT NULL UNIQUE CHECK (ean ~ '^[0-9]{8}$|^[0-9]{13}$'),
	name        text   NOT NULL,
	category_id bigint NOT NULL REFERENCES category (id),
	status      text   NOT NULL CHECK (status IN ('DRAFT', 'ACTIVE')),
	version     bigint NOT NULL DEFAULT 0,
	updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX product_name_trgm ON product USING gin (name gin_trgm_ops);
CREATE INDEX product_category  ON product (category_id);
CREATE INDEX product_name_sort ON product (name, id);
CREATE INDEX product_updated   ON product (updated_at DESC, id);

-- One row per value. Multi-value attributes have several rows, ordered by position.
CREATE TABLE product_value (
	product_id          bigint NOT NULL REFERENCES product (id) ON DELETE CASCADE,
	attribute_id        bigint NOT NULL REFERENCES attribute (id),
	position            int    NOT NULL DEFAULT 0,
	text_value          text,
	number_value        numeric,
	boolean_value       boolean,
	dictionary_value_id bigint REFERENCES dictionary_value (id),
	PRIMARY KEY (product_id, attribute_id, position),
	CHECK (num_nonnulls(text_value, number_value, boolean_value, dictionary_value_id) = 1)
);

-- "All products with dictionary value X"
CREATE INDEX product_value_dictionary
	ON product_value (dictionary_value_id, product_id) WHERE dictionary_value_id IS NOT NULL;
