package com.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

@SpringBootTest
@Import(TestcontainersConfiguration.class)
class CatalogApplicationTests {

	@Autowired
	JdbcClient jdbc;

	@Test
	void migrationsRunOnStartup() {
		int tables = jdbc.sql("""
				select count(*) from information_schema.tables
				where table_schema = 'public'
				  and table_name in ('category', 'attribute', 'dictionary_value', 'product', 'product_value')
				""")
				.query(Integer.class)
				.single();

		assertThat(tables).isEqualTo(5);
	}

}
