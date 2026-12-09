-- A bulk operation changes the values of one attribute for many products. It runs in the background.
CREATE TABLE bulk_operation (
	id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	state        text   NOT NULL CHECK (state IN ('QUEUED', 'RUNNING', 'DONE', 'FAILED')),
	attribute_id bigint NOT NULL REFERENCES attribute (id),
	-- IDS: the products are in bulk_operation_product. FILTER: the products are the ones the filter columns select.
	mode         text   NOT NULL CHECK (mode IN ('IDS', 'FILTER')),
	filter_q            text,
	filter_category_id  bigint,
	filter_status       text,
	filter_attribute_id bigint,
	filter_value_id     bigint,
	total        bigint NOT NULL DEFAULT 0,
	processed    bigint NOT NULL DEFAULT 0,
	updated      bigint NOT NULL DEFAULT 0,
	created_at   timestamptz NOT NULL DEFAULT now()
);

-- The new values, in the same shape as product_value. No rows means "clear the value".
CREATE TABLE bulk_operation_value (
	operation_id        bigint NOT NULL REFERENCES bulk_operation (id) ON DELETE CASCADE,
	position            int    NOT NULL,
	text_value          text,
	number_value        numeric,
	boolean_value       boolean,
	dictionary_value_id bigint REFERENCES dictionary_value (id),
	PRIMARY KEY (operation_id, position),
	CHECK (num_nonnulls(text_value, number_value, boolean_value, dictionary_value_id) = 1)
);

CREATE TABLE bulk_operation_product (
	operation_id bigint NOT NULL REFERENCES bulk_operation (id) ON DELETE CASCADE,
	product_id   bigint NOT NULL REFERENCES product (id) ON DELETE CASCADE,
	PRIMARY KEY (operation_id, product_id)
);

-- Products that were skipped, with the reason.
CREATE TABLE bulk_operation_issue (
	operation_id bigint NOT NULL REFERENCES bulk_operation (id) ON DELETE CASCADE,
	product_id   bigint NOT NULL REFERENCES product (id) ON DELETE CASCADE,
	reason       text   NOT NULL CHECK (reason IN
		('ATTRIBUTE_NOT_APPLICABLE', 'REQUIRED_ATTRIBUTE_MISSING', 'INVALID_VALUE', 'FAILED')),
	PRIMARY KEY (operation_id, product_id)
);

CREATE INDEX bulk_operation_issue_reason ON bulk_operation_issue (operation_id, reason, product_id);
