package com.catalog.bulk;

import com.catalog.common.IssueReason;
import com.catalog.common.Page;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/bulk-operations")
@RequiredArgsConstructor
class BulkOperationController {
	private final BulkOperationService service;

	@PostMapping
	ResponseEntity<Map<String, Long>> start(@RequestBody BulkOperationRequest body) {
		return ResponseEntity.accepted().body(Map.of("id", service.start(body)));
	}

	@GetMapping("/{id}")
	BulkOperationStatus get(@PathVariable long id) {
		return service.status(id);
	}

	@GetMapping("/{id}/issues")
	Page<BulkOperationIssue> issues(
		@PathVariable long id,
		@RequestParam(required = false) IssueReason reason,
		@RequestParam(defaultValue = "1") int page,
		@RequestParam(defaultValue = "20") int size) {
		return service.issues(id, reason, page, size);
	}
}
