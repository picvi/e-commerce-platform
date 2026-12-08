package com.catalog.category;

import java.util.List;

public record Category(long id, Long parentId, String name, List<Category> children) {
}
