package com.catalog.attribute;

import com.catalog.common.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class AttributeController {
	private static final int MAX_DICTIONARY_LIMIT = 100;

	private final AttributeRepository attributeRepository;

	@GetMapping("/categories/{id}/attributes")
	List<Attribute> listCategoryAttributes(@PathVariable long id) {
		if (!attributeRepository.categoryExists(id)) {
			throw ApiException.notFound("Category not found");
		}
		return attributeRepository.findByCategory(id);
	}

	@GetMapping("/attributes")
	List<Attribute> list(@RequestParam(required = false) AttributeType type) {
		return attributeRepository.findAll(type);
	}

	@GetMapping("/attributes/{id}/dictionary")
	List<DictionaryValue> searchDictionary(
		@PathVariable long id,
		@RequestParam(required = false) String q,
		@RequestParam(required = false) Long valueId,
		@RequestParam(defaultValue = "20") int limit) {
		if (!attributeRepository.attributeExists(id)) {
			throw ApiException.notFound("Attribute not found");
		}
		return attributeRepository.searchDictionary(id, q, valueId, Math.clamp(limit, 1, MAX_DICTIONARY_LIMIT));
	}

	@PostMapping("/attributes/{id}/dictionary")
	ResponseEntity<DictionaryValue> addDictionaryValue(@PathVariable long id, @RequestBody NewDictionaryValue body) {
		if (!attributeRepository.attributeExists(id)) {
			throw ApiException.notFound("Attribute not found");
		}
		if (body.label() == null || body.label().isBlank()) {
			throw ApiException.validation("The label must not be blank");
		}

		return attributeRepository.addDictionaryValue(id, body.label())
			.map(created -> ResponseEntity.status(HttpStatus.CREATED).body(created))
			.orElseGet(() -> ResponseEntity.ok(
				attributeRepository.findDictionaryValueByLabel(id, body.label()).orElseThrow()));
	}
}
