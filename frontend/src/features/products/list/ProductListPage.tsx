import { Alert, Box, Button, Group, Pagination, Skeleton, Stack, Text, Title } from '@mantine/core'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'

import type { BulkTarget } from '../../../api/bulk.ts'
import { useListUrlState } from '../../../hooks/useListUrlState.ts'
import { BulkEditModal } from '../bulk/BulkEditModal.tsx'
import { BulkOperationBanner } from '../bulk/BulkOperationBanner.tsx'
import { useBulkOperations } from '../bulk/useBulkOperations.ts'
import { useRowSelection } from '../bulk/useRowSelection.ts'
import { BulkSelectionBar } from '../bulk/BulkSelectionBar.tsx'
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

	const [editing, setEditing] = useState(false)
	const operations = useBulkOperations()

	const bulkFilter = {
		q: state.q || undefined,
		categoryId: state.categoryId,
		status: state.status,
		attributeId: state.attributeId,
		valueId: state.valueId,
	}
	const selection = useRowSelection(
		JSON.stringify([bulkFilter, state.bulkOperationId, state.issueReason]),
		data?.total ?? 0,
	)

	const attributesCategoryId =
		!selection.allMatching && selection.pickedCategoryIds.size === 1
			? [...selection.pickedCategoryIds][0]
			: state.categoryId

	const target: BulkTarget = selection.allMatching
		? { mode: 'FILTER', filter: bulkFilter, excludeIds: selection.excludedIds }
		: { mode: 'IDS', ids: selection.pickedIds }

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

			{operations.ids.map((id) => (
				<BulkOperationBanner
					key={id}
					operationId={id}
					onClose={() => operations.remove(id)}
				/>
			))}

			{selection.hasSelection && (
				<BulkSelectionBar
					count={selection.count}
					onClear={selection.clear}
					onEdit={() => setEditing(true)}
				/>
			)}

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
							isSelected={selection.isSelected}
							allChecked={selection.allChecked}
							indeterminate={selection.indeterminate}
							onToggle={selection.toggle}
							onToggleAll={selection.toggleAll}
							selectAllDisabled={state.bulkOperationId != null}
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

			{editing && (
				<BulkEditModal
					target={target}
					count={selection.count}
					categoryId={attributesCategoryId}
					onClose={() => setEditing(false)}
					onStarted={(id) => {
						setEditing(false)
						operations.add(id)
						selection.clear()
					}}
				/>
			)}
		</Stack>
	)
}
