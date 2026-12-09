import type { TreeNodeData } from '@mantine/core'

import type { Category } from '../../api/categories.ts'

/** Mantine wants tree nodes as { value: string, label, children }. */
export function toTreeData(categories: Category[]): TreeNodeData[] {
	return categories.map((category) => ({
		value: String(category.id),
		label: category.name,
		children: category.children.length > 0 ? toTreeData(category.children) : undefined,
	}))
}
