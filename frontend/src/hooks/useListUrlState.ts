import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

import type { components } from '../api/schema'

type Status = components['schemas']['Status']
type IssueReason = components['schemas']['IssueReason']

export interface ListUrlState {
	page: number
	size: number
	sort: string
	q: string
	status?: Status
	categoryId?: number
	attributeId?: number
	valueId?: number
	bulkOperationId?: number
	issueReason?: IssueReason
}

const numberParam = (value: string | null) => (value ? Number(value) || undefined : undefined)
const statusParam = (value: string | null): Status | undefined =>
	value === 'DRAFT' || value === 'ACTIVE' ? value : undefined

const REASONS = [
	'ATTRIBUTE_NOT_APPLICABLE',
	'REQUIRED_ATTRIBUTE_MISSING',
	'INVALID_VALUE',
	'FAILED',
]
const reasonParam = (value: string | null) =>
	REASONS.includes(value ?? '') ? (value as IssueReason) : undefined

const DEFAULTS: ListUrlState = { page: 1, size: 20, sort: 'name:asc', q: '' }

/** List state (page, size, sort, search, filters) lives in the URL, so reload and shared links work. */
export function useListUrlState() {
	const [params, setParams] = useSearchParams()

	const state: ListUrlState = {
		page: Number(params.get('page')) || DEFAULTS.page,
		size: Number(params.get('size')) || DEFAULTS.size,
		sort: params.get('sort') ?? DEFAULTS.sort,
		q: params.get('q') ?? DEFAULTS.q,
		status: statusParam(params.get('status')),
		categoryId: numberParam(params.get('categoryId')),
		attributeId: numberParam(params.get('attributeId')),
		valueId: numberParam(params.get('valueId')),
		bulkOperationId: numberParam(params.get('bulkOperationId')),
		issueReason: reasonParam(params.get('issueReason')),
	}

	const update = useCallback(
		(patch: Partial<ListUrlState>) => {
			setParams((prev) => {
				const next = new URLSearchParams(prev)
				const resetPage = Object.keys(patch).some((key) => key !== 'page')
				for (const [key, value] of Object.entries(patch)) {
					if (
						value === undefined ||
						value === '' ||
						value === DEFAULTS[key as keyof ListUrlState]
					) {
						next.delete(key)
					} else {
						next.set(key, String(value))
					}
				}
				if (resetPage && !('page' in patch)) next.delete('page')
				return next
			})
		},
		[setParams],
	)

	return { state, update }
}
