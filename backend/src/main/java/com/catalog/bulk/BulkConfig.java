package com.catalog.bulk;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Configuration
@EnableScheduling
class BulkConfig {

	/** One thread: operations run one after another, so two of them never fight over the same products. */
	@Bean(destroyMethod = "shutdown")
	ExecutorService bulkExecutor() {
		return Executors.newSingleThreadExecutor(runnable -> {
			Thread thread = new Thread(runnable, "bulk-operation");
			thread.setDaemon(true);
			return thread;
		});
	}
}
