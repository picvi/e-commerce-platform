import { TreeSelect } from '@mantine/core'
import { type ReactNode, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import type { Category } from '../../../../api/categories.ts'
import { toTreeData } from '../../categoryTree.ts'

interface CategoryFieldProps {
	roots: Category[]
	/** The selected category with its ancestors, from the root down. Empty = nothing selected. */
	chain: Category[]
	onChange: (categoryId: number) => void
	error?: ReactNode
	disabled?: boolean
}

/** The category of a product. It cannot be empty, so there is no clear button. */
export function CategoryField({ roots, chain, onChange, error, disabled }: CategoryFieldProps) {
	const { t } = useTranslation()

	const data = useMemo(() => toTreeData(roots), [roots])
	const selected = chain.at(-1)

	return (
		<TreeSelect
			key={roots.length} // the tree arrives after the first render; start again once it is there
			label={t('products.form.category')}
			withAsterisk
			data={data}
			value={selected ? String(selected.id) : null}
			onChange={(value) => value && onChange(Number(value))}
			defaultExpandedValues={chain.map((category) => String(category.id))}
			searchable
			nothingFoundMessage={t('products.filters.categoryNothing')}
			error={error}
			disabled={disabled}
		/>
	)
}
