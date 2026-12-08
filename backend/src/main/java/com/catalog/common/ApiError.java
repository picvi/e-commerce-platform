package com.catalog.common;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

/** The body of every error response. `code` is one of the codes listed in docs/openapi.yaml. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiError(String code, String message, List<FieldError> fieldErrors) {

	public ApiError(String code, String message) {
		this(code, message, null);
	}
}
