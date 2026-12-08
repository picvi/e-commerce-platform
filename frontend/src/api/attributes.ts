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
