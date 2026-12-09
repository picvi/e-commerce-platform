import type { components } from './schema'
import { apiFetch } from './client.ts'

export type BulkOperationRequest = components['schemas']['BulkOperationRequest']
export type BulkOperationStatus = components['schemas']['BulkOperationStatus']
export type BulkTarget = BulkOperationRequest['target']

export function startBulkOperation(body: BulkOperationRequest) {
	return apiFetch<{ id: number }>('/bulk-operations', {
		method: 'POST',
		body: JSON.stringify(body),
	})
}

export function getBulkOperation(id: number) {
	return apiFetch<BulkOperationStatus>(`/bulk-operations/${id}`)
}
