import { Alert, Button, Group, SegmentedControl, Stack, TextInput } from '@mantine/core'
import { useDebouncedCallback } from '@mantine/hooks'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Category } from '../../../api/categories.ts'
import type { ListUrlState } from '../../../hooks/useListUrlState.ts'
import { CategoryFilter } from './CategoryFilter.tsx'
import { DictionaryFilter } from './DictionaryFilter.tsx'

interface ProductListFiltersProps {
	state: ListUrlState
	onChange: (patch: Partial<ListUrlState>) => void
	categoryRoots: Category[]
	categoryChain: Category[]
}

export function ProductListFilters({
	state,
	onChange,
	categoryRoots,
	categoryChain,
}: ProductListFiltersProps) {
	const { t } = useTranslation()

	const [search, setSearch] = useState(state.q)
	const lastSent = useRef(state.q)
	const sendSearch = useDebouncedCallback((value: string) => {
		lastSent.current = value
		onChange({ q: value })
	}, 300)

	// When the URL changes from outside (reset button, back button), update the input.
	useEffect(() => {
		if (state.q !== lastSent.current) {
			lastSent.current = state.q
			setSearch(state.q)
		}
	}, [state.q])

	const hasFilters = state.q !== '' || state.status || state.categoryId || state.attributeId
	const clearSkipped = () => onChange({ bulkOperationId: undefined, issueReason: undefined })

	return (
		<Stack>
			{state.bulkOperationId && (
				<Alert
					color="yellow"
					withCloseButton
					closeButtonLabel={t('products.bulk.clearSkipped')}
					onClose={clearSkipped}
				>
					{t('products.bulk.skippedFilter', { id: state.bulkOperationId })}
					{state.issueReason && `: ${t(`products.bulk.reason.${state.issueReason}`)}`}
				</Alert>
			)}
			<Group align="flex-end" wrap="wrap">
				<TextInput
					label={t('products.filters.search')}
					value={search}
					onChange={(event) => {
						setSearch(event.currentTarget.value)
						sendSearch(event.currentTarget.value)
					}}
					style={{ flex: 1, minWidth: 240 }}
				/>
				<CategoryFilter
					roots={categoryRoots}
					chain={categoryChain}
					onChange={(categoryId) => onChange({ categoryId })}
				/>
				<DictionaryFilter
					attributeId={state.attributeId}
					valueId={state.valueId}
					onChange={onChange}
				/>
				<SegmentedControl
					value={state.status ?? 'ALL'}
					onChange={(value) =>
						onChange({
							status: value === 'ALL' ? undefined : (value as ListUrlState['status']),
						})
					}
					data={[
						{ value: 'ALL', label: t('products.status.ALL') },
						{ value: 'ACTIVE', label: t('products.status.ACTIVE') },
						{ value: 'DRAFT', label: t('products.status.DRAFT') },
					]}
				/>
				{hasFilters && (
					<Button
						variant="subtle"
						onClick={() => {
							sendSearch.cancel()
							onChange({
								q: '',
								status: undefined,
								categoryId: undefined,
								attributeId: undefined,
								valueId: undefined,
							})
						}}
					>
						{t('products.filters.reset')}
					</Button>
				)}
			</Group>
		</Stack>
	)
}
