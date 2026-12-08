package com.catalog.common;

import org.springframework.http.HttpStatus;

import java.util.List;

/** Thrown by controllers and services; ApiExceptionHandler turns it into an ApiError response. */
public class ApiException extends RuntimeException {
	private final HttpStatus status;
	private final String code;
	private final List<FieldError> fieldErrors;

	public ApiException(HttpStatus status, String code, String message, List<FieldError> fieldErrors) {
		super(message);
		this.status = status;
		this.code = code;
		this.fieldErrors = fieldErrors;
	}

	public ApiException(HttpStatus status, String code, String message) {
		this(status, code, message, null);
	}

	public HttpStatus status() {
		return status;
	}

	public String code() {
		return code;
	}

	public List<FieldError> fieldErrors() {
		return fieldErrors;
	}

	public static ApiException notFound(String message) {
		return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", message);
	}

	public static ApiException validation(String message) {
		return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", message);
	}

	public static ApiException conflict(String code, String message) {
		return new ApiException(HttpStatus.CONFLICT, code, message);
	}

	public static ApiException unprocessable(String code, String message, List<FieldError> fieldErrors) {
		return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, code, message, fieldErrors);
	}
}
