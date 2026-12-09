import type { components } from './schema'
import { apiFetch } from './client.ts'
import type { ListUrlState } from '../hooks/useListUrlState.ts'

type ProductPage = components['schemas']['ProductPage']
export type Product = components['schemas']['Product']
export type ProductWrite = components['schemas']['ProductWrite']
export type ProductUpdate = components['schemas']['ProductUpdate']

export function listProducts(state: ListUrlState) {
	const params = new URLSearchParams()
	for (const [key, value] of Object.entries(state)) {
		if (value != null && value !== '') params.set(key, String(value))
	}
	return apiFetch<ProductPage>(`/products?${params}`)
}

export function getProduct(id: number) {
	return apiFetch<Product>(`/products/${id}`)
}

export function createProduct(body: ProductWrite) {
	return apiFetch<Product>('/products', { method: 'POST', body: JSON.stringify(body) })
}

export function updateProduct(id: number, body: ProductUpdate) {
	return apiFetch<Product>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(body) })
}
