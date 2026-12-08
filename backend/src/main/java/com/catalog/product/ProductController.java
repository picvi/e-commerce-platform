package com.catalog.product;

import com.catalog.common.Page;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/products")
@RequiredArgsConstructor
public class ProductController {
	private static final int MAX_PAGE_SIZE = 100;

	private final ProductRepository productRepository;

	@GetMapping
	Page<ProductListItem> list(
		@RequestParam(required = false) String q,
		@RequestParam(required = false) Long categoryId,
		@RequestParam(required = false) ProductStatus status,
		@RequestParam(required = false) Long attributeId,
		@RequestParam(required = false) Long valueId,
		@RequestParam(defaultValue = "name:asc") String sort,
		@RequestParam(defaultValue = "1") int page,
		@RequestParam(defaultValue = "20") int size) {

		ProductListFilter filter = new ProductListFilter(q, categoryId, status, attributeId, valueId, sort, Math.max(page, 1), Math.clamp(size, 1, MAX_PAGE_SIZE));

		return productRepository.findPage(filter);
	}

}
