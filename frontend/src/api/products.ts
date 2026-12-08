import type { components } from './schema'
import { apiFetch } from './client.ts'
import type { ListUrlState } from '../hooks/useListUrlState.ts'

type ProductPage = components['schemas']['ProductPage']

export function listProducts(state: ListUrlState) {
	const params = new URLSearchParams()
	for (const [key, value] of Object.entries(state)) {
		if (value != null && value !== '') params.set(key, String(value))
	}
	return apiFetch<ProductPage>(`/products?${params}`)
}
