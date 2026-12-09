-- Products left out of a FILTER operation.
CREATE TABLE bulk_operation_excluded (
	operation_id bigint NOT NULL REFERENCES bulk_operation (id) ON DELETE CASCADE,
	product_id   bigint NOT NULL REFERENCES product (id) ON DELETE CASCADE,
	PRIMARY KEY (operation_id, product_id)
);
