package com.catalog.product;


import java.time.OffsetDateTime;

public record ProductListItem(long id,
                              String name,
                              String ean,
                              long categoryId,
                              ProductStatus status,
                              int requiredFilled,
                              int requiredTotal,
                              OffsetDateTime updatedAt) {
}
