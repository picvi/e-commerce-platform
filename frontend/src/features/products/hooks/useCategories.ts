import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { type Category, listCategories } from '../../../api/categories.ts'

/**
 * Loads the category tree once and gives helpers to work with it:
 * - roots: the first level of the tree
 * - chainOf(id): the categories from the root down to this one, e.g. [Książki, Fantasy]
 * - pathOf(id): the same as text, "Książki › Fantasy"
 */
export function useCategories() {
	const { data } = useQuery({
		queryKey: ['categories'],
		queryFn: listCategories,
		staleTime: Infinity, // the tree never changes while the app runs
	})

	return useMemo(() => {
		const roots = data ?? []

		const byId = new Map<number, Category>()
		const index = (nodes: Category[]) => {
			for (const node of nodes) {
				byId.set(node.id, node)
				index(node.children)
			}
		}
		index(roots)

		const chainOf = (id: number | undefined): Category[] => {
			const chain: Category[] = []
			for (
				let c = id == null ? undefined : byId.get(id);
				c;
				c = c.parentId == null ? undefined : byId.get(c.parentId)
			) {
				chain.unshift(c)
			}
			return chain
		}

		const pathOf = (id: number) =>
			chainOf(id)
				.map((c) => c.name)
				.join(' › ')

		return { roots, chainOf, pathOf }
	}, [data])
}
