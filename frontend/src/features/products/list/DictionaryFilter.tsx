import { Group, Select } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { listAttributes, searchDictionary } from '../../../api/attributes.ts'
import type { ListUrlState } from '../../../hooks/useListUrlState.ts'

interface DictionaryFilterProps {
	attributeId?: number
	valueId?: number
	onChange: (patch: Pick<ListUrlState, 'attributeId' | 'valueId'>) => void
}

/** "All products where <attribute> is <value>": pick a dictionary attribute, then one of its values. */
export function DictionaryFilter({ attributeId, valueId, onChange }: DictionaryFilterProps) {
	const { t } = useTranslation()

	const [search, setSearch] = useState('')
	const [debouncedSearch] = useDebouncedValue(search, 300)

	// Only dictionary attributes are offered; the list is small and does not change.
	const attributes = useQuery({
		queryKey: ['attributes', 'DICTIONARY'],
		queryFn: () => listAttributes('DICTIONARY'),
		staleTime: Infinity,
	})

	// A dictionary can have 50 000 values, so they are searched on the server while typing.
	const found = useQuery({
		queryKey: ['dictionary', attributeId, debouncedSearch],
		queryFn: () => searchDictionary(attributeId!, { q: debouncedSearch }),
		enabled: attributeId != null,
	})

	// The value from the URL may not be among the search results (e.g. after a refresh),
	// so it is loaded by its id to show its label.
	const selected = useQuery({
		queryKey: ['dictionary', attributeId, 'value', valueId],
		queryFn: () => searchDictionary(attributeId!, { valueId }),
		enabled: attributeId != null && valueId != null,
		staleTime: Infinity,
	})

	const attributeOptions = useMemo(
		() => (attributes.data ?? []).map((a) => ({ value: String(a.id), label: a.name })),
		[attributes.data],
	)

	const valueOptions = useMemo(() => {
		const byId = new Map<number, string>()
		for (const v of [...(selected.data ?? []), ...(found.data ?? [])]) byId.set(v.id, v.label)
		return [...byId].map(([id, label]) => ({ value: String(id), label }))
	}, [selected.data, found.data])

	return (
		<Group align="flex-end" wrap="nowrap">
			<Select
				label={t('products.filters.attribute')}
				data={attributeOptions}
				value={attributeId != null ? String(attributeId) : null}
				onChange={(value) => {
					setSearch('')
					onChange({ attributeId: value ? Number(value) : undefined, valueId: undefined })
				}}
				searchable
				clearable
				nothingFoundMessage={t('products.filters.attributeNothing')}
				w={220}
			/>
			{attributeId != null && (
				<Select
					label={t('products.filters.value')}
					placeholder={t('products.filters.valuePlaceholder')}
					data={valueOptions}
					value={valueId != null ? String(valueId) : null}
					onChange={(value) => onChange({ valueId: value ? Number(value) : undefined })}
					onSearchChange={setSearch}
					searchable
					clearable
					nothingFoundMessage={
						found.isFetching
							? t('products.filters.valueSearching')
							: t('products.filters.valueNothing')
					}
					w={260}
				/>
			)}
		</Group>
	)
}
