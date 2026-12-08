import { type TreeNodeData, TreeSelect } from '@mantine/core'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import type { Category } from '../../api/categories.ts'

interface CategoryFilterProps {
	roots: Category[]
	/** The selected category with its ancestors, from the root down, e.g. [Książki, Fantasy]. Empty = nothing selected. */
	chain: Category[]
	/** The selected category, or undefined when the filter is cleared. */
	onChange: (categoryId: number | undefined) => void
}

/** Mantine wants tree nodes as { value: string, label, children }. */
function toTreeData(categories: Category[]): TreeNodeData[] {
	return categories.map((category) => ({
		value: String(category.id),
		label: category.name,
		children: category.children.length > 0 ? toTreeData(category.children) : undefined,
	}))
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
