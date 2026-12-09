import { TreeSelect } from '@mantine/core'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import type { Category } from '../../../api/categories.ts'
import { toTreeData } from '../categoryTree.ts'

interface CategoryFilterProps {
	roots: Category[]
	/** The selected category with its ancestors, from the root down, e.g. [Książki, Fantasy]. Empty = nothing selected. */
	chain: Category[]
	/** The selected category, or undefined when the filter is cleared. */
	onChange: (categoryId: number | undefined) => void
}

export function CategoryFilter({ roots, chain, onChange }: CategoryFilterProps) {
	const { t } = useTranslation()

	const data = useMemo(() => toTreeData(roots), [roots])
	const selected = chain.at(-1)

	return (
		<TreeSelect
			key={roots.length}
			label={t('products.filters.category')}
			data={data}
			value={selected ? String(selected.id) : null}
			onChange={(value) => onChange(value ? Number(value) : undefined)}
			defaultExpandedValues={chain.map((category) => String(category.id))}
			searchable
			clearable
			nothingFoundMessage={t('products.filters.categoryNothing')}
			w={340}
		/>
	)
}
