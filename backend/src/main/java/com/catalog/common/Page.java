package com.catalog.common;

import java.util.List;

/** One page of results, as returned by every list endpoint. */
public record Page<T>(List<T> items, long total, int page, int size) {
}
