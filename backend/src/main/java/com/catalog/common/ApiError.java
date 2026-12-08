package com.catalog.common;

/** The body of every error response. `code` is one of the codes listed in docs/openapi.yaml. */
public record ApiError(String code, String message) {
}
