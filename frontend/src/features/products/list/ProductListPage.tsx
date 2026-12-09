import { Alert, Box, Button, Group, Pagination, Skeleton, Stack, Text, Title } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'

import { useListUrlState } from '../../../hooks/useListUrlState.ts'
import { ProductListFilters } from './ProductListFilters.tsx'
import { ProductsTable } from './ProductsTable.tsx'
import { useCategories } from '../hooks/useCategories.ts'
import { useProducts } from '../hooks/useProducts.ts'

export function ProductListPage() {
	const { t } = useTranslation()
	const { search } = useLocation()

	const { state, update } = useListUrlState()
	const { data, isPending, isError, isFetching, refetch } = useProducts(state)
	const { roots, chainOf, pathOf } = useCategories()

	const totalPages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1

	return (
		<Stack>
			<Group justify="space-between">
				<Title order={2}>{t('products.title')}</Title>
				<Button component={Link} to="/products/new" state={{ from: search }}>
					{t('products.add')}
				</Button>
			</Group>

			<ProductListFilters
				state={state}
				onChange={update}
				categoryRoots={roots}
				categoryChain={chainOf(state.categoryId)}
			/>

			{isError && (
				<Alert color="red" title={t('products.error')}>
					<Button variant="light" color="red" onClick={() => refetch()}>
						{t('products.retry')}
					</Button>
				</Alert>
			)}

			{isPending && !isError && (
				<Stack gap="xs">
					{Array.from({ length: 8 }, (_, i) => (
						<Skeleton key={i} height={36} />
					))}
				</Stack>
			)}

			{data && data.items.length === 0 && (
				<Stack align="center" gap={4} py="xl">
					<Text fw={500}>{t('products.empty')}</Text>
					<Text c="dimmed" size="sm">
						{t('products.emptyHint')}
					</Text>
				</Stack>
			)}

			{data && data.items.length > 0 && (
				<>
					{/* the old rows stay visible, dimmed, while the next page loads */}
					<Box opacity={isFetching ? 0.6 : 1} style={{ transition: 'opacity 150ms' }}>
						<ProductsTable
							items={data.items}
							pathOf={pathOf}
							sort={state.sort}
							onSortChange={(sort) => update({ sort })}
						/>
					</Box>
					<Group justify="space-between">
						<Text size="sm" c="dimmed">
							{t('products.total', { total: data.total.toLocaleString('pl-PL') })}
						</Text>
						<Pagination
							total={totalPages}
							value={state.page}
							onChange={(page) => update({ page })}
						/>
					</Group>
				</>
			)}
		</Stack>
	)
}
