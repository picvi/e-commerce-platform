package com.catalog.product;

import com.catalog.common.IssueReason;
import com.catalog.common.ApiException;
import com.catalog.common.Page;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/products")
@RequiredArgsConstructor
public class ProductController {
	private static final int MAX_PAGE_SIZE = 100;

	private final ProductRepository productRepository;
	private final ProductService productService;

	@GetMapping
	Page<ProductListItem> list(
		@RequestParam(required = false) String q,
		@RequestParam(required = false) Long categoryId,
		@RequestParam(required = false) ProductStatus status,
		@RequestParam(required = false) Long attributeId,
		@RequestParam(required = false) Long valueId,
		@RequestParam(required = false) Long bulkOperationId,
		@RequestParam(required = false) IssueReason issueReason,
		@RequestParam(defaultValue = "name:asc") String sort,
		@RequestParam(defaultValue = "1") int page,
		@RequestParam(defaultValue = "20") int size) {

		ProductListFilter filter = new ProductListFilter(q, categoryId, status, attributeId, valueId, bulkOperationId, issueReason, sort, Math.max(page, 1), Math.clamp(size, 1, MAX_PAGE_SIZE));

		return productRepository.findPage(filter);
	}

	@GetMapping("/{id}")
	Product get(@PathVariable long id) {
		return productRepository.findById(id)
			.orElseThrow(() -> ApiException.notFound("Product not found"));
	}

	@PostMapping
	ResponseEntity<Product> create(@RequestBody ProductWrite body) {
		return ResponseEntity.status(HttpStatus.CREATED).body(productService.create(body));
	}

	@PutMapping("/{id}")
	Product update(@PathVariable long id, @RequestBody ProductUpdate body) {
		return productService.update(id, body);
	}
}
