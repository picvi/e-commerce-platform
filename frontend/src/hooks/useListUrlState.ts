import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

export interface ListUrlState {
	page: number
	size: number
	sort: string
	q: string
}

const DEFAULTS: ListUrlState = { page: 1, size: 20, sort: 'name,asc', q: '' }

/** List state (page, size, sort, search) lives in the URL, so reload and shared links work. */
export function useListUrlState() {
	const [params, setParams] = useSearchParams()

	const state: ListUrlState = {
		page: Number(params.get('page')) || DEFAULTS.page,
		size: Number(params.get('size')) || DEFAULTS.size,
		sort: params.get('sort') ?? DEFAULTS.sort,
		q: params.get('q') ?? DEFAULTS.q,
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
