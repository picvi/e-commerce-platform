import { apiFetch } from './client.ts'
import type { components } from './schema'

export type Attribute = components['schemas']['Attribute']
export type AttributeType = components['schemas']['AttributeType']
export type DictionaryValue = components['schemas']['DictionaryValue']

export function listAttributes(type?: AttributeType) {
	const params = new URLSearchParams()
	if (type) params.set('type', type)
	return apiFetch<Attribute[]>(`/attributes?${params}`)
}

interface DictionarySearch {
	q?: string
	valueId?: number
	limit?: number
}

/** Values of one dictionary by label fragment, or just the one with `valueId`. */
export function searchDictionary(attributeId: number, search: DictionarySearch = {}) {
	const params = new URLSearchParams()
	for (const [key, value] of Object.entries(search)) {
		if (value != null && value !== '') params.set(key, String(value))
	}
	return apiFetch<DictionaryValue[]>(`/attributes/${attributeId}/dictionary?${params}`)
}

/** Attributes of a category, including the ones it inherits from its ancestors. */
export function listCategoryAttributes(categoryId: number) {
	return apiFetch<Attribute[]>(`/categories/${categoryId}/attributes`)
}

/** Adds a value to a dictionary, or returns the existing one when an equal value is already there. */
export function addDictionaryValue(attributeId: number, label: string) {
	return apiFetch<DictionaryValue>(`/attributes/${attributeId}/dictionary`, {
		method: 'POST',
		body: JSON.stringify({ label }),
	})
}
