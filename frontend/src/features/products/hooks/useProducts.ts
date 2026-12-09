import type { ListUrlState } from '../../../hooks/useListUrlState.ts'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { listProducts } from '../../../api/products.ts'

export function useProducts(state: ListUrlState) {
	return useQuery({
		queryKey: ['products', state],
		queryFn: () => listProducts(state),
		placeholderData: keepPreviousData,
	})
}
