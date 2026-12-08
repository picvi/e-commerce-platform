import { apiFetch } from './client.ts'
import type { components } from './schema'

export type Category = components['schemas']['Category']

export function listCategories() {
	return apiFetch<Category[]>('/categories')
}
