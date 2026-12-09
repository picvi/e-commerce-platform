import { useState } from 'react'

const KEY = 'bulkOperations'

function load(): number[] {
	try {
		return JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as number[]
	} catch {
		return []
	}
}

/** Operation ids survive leaving the list page (to edit a product) and coming back. */
export function useBulkOperations() {
	const [ids, setIds] = useState(load)

	function change(update: (previous: number[]) => number[]) {
		const next = update(ids)
		setIds(next)
		try {
			sessionStorage.setItem(KEY, JSON.stringify(next))
		} catch {
			// storage unavailable: the banners just won't survive navigation
		}
	}

	return {
		ids,
		add: (id: number) => change((previous) => [...previous, id]),
		remove: (id: number) => change((previous) => previous.filter((o) => o !== id)),
	}
}
