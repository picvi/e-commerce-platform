package com.catalog.bulk;

public enum BulkState {
	QUEUED,
	RUNNING,
	DONE,
	FAILED;

	public boolean finished() {
		return this == DONE || this == FAILED;
	}
}
