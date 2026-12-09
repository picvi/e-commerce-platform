import { queryOptions, useQuery } from '@tanstack/react-query'

import { listCategoryAttributes } from '../../../api/attributes.ts'

/** The attributes of a category (own and inherited). Attributes are defined by the generator and never change. */
export const categoryAttributesQuery = (categoryId: number) =>
	queryOptions({
		queryKey: ['categoryAttributes', categoryId],
		queryFn: () => listCategoryAttributes(categoryId),
		staleTime: Infinity,
	})

/** Nothing is loaded until there is a category. */
export function useCategoryAttributes(categoryId: number | null | undefined) {
	return useQuery({ ...categoryAttributesQuery(categoryId!), enabled: categoryId != null })
}
