import { useState } from 'react'

interface Row {
	id: number
	categoryId: number
}

interface Selection {
	filterKey: string
	/** Rows picked one by one (not "all matching"), with their categories. */
	picked: Map<number, number>
	/** "All products matching the filters" is selected; `excluded` are the rows unchecked since. */
	allMatching: boolean
	excluded: Set<number>
}

const empty = (filterKey: string): Selection => ({
	filterKey,
	picked: new Map(),
	allMatching: false,
	excluded: new Set(),
})

/** The selection belongs to one set of filters: when `filterKey` changes it starts empty again. */
export function useRowSelection(filterKey: string, total: number) {
	const [stored, setStored] = useState(() => empty(filterKey))
	const current = stored.filterKey === filterKey ? stored : empty(filterKey)

	const update = (change: (selection: Selection) => Partial<Selection>) =>
		setStored({ ...current, ...change(current) })

	return {
		allMatching: current.allMatching,
		hasSelection: current.allMatching || current.picked.size > 0,
		count: current.allMatching ? total - current.excluded.size : current.picked.size,
		excludedIds: [...current.excluded],
		pickedIds: [...current.picked.keys()],
		pickedCategoryIds: new Set(current.picked.values()),
		allChecked: current.allMatching && current.excluded.size === 0,
		indeterminate: current.allMatching ? current.excluded.size > 0 : current.picked.size > 0,
		isSelected: (id: number) =>
			current.allMatching ? !current.excluded.has(id) : current.picked.has(id),

		toggle: (row: Row) =>
			update((selection) => {
				if (selection.allMatching) {
					const excluded = new Set(selection.excluded)
					if (excluded.has(row.id)) excluded.delete(row.id)
					else excluded.add(row.id)
					return { excluded }
				}
				const picked = new Map(selection.picked)
				if (picked.has(row.id)) picked.delete(row.id)
				else picked.set(row.id, row.categoryId)
				return { picked }
			}),

		toggleAll: () =>
			setStored(
				current.allMatching && current.excluded.size === 0
					? empty(filterKey)
					: { ...empty(filterKey), allMatching: true },
			),

		clear: () => setStored(empty(filterKey)),
	}
}
