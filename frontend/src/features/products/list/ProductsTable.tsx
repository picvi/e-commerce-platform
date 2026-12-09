import { Anchor, Badge, Center, Checkbox, Group, Table, Text, UnstyledButton } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'

import type { components } from '../../../api/schema'
import { IconChevronDown, IconChevronUp, IconSelector } from '@tabler/icons-react'

type ProductListItem = components['schemas']['ProductListItem']

const dateFormat = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'short', timeStyle: 'short' })

interface ProductsTableProps {
	items: ProductListItem[]
	pathOf: (categoryId: number) => string
	sort: string
	onSortChange: (sort: string) => void
	isSelected: (id: number) => boolean
	allChecked: boolean
	indeterminate: boolean
	onToggle: (item: ProductListItem) => void
	onToggleAll: () => void
	selectAllDisabled?: boolean
}

interface ThProps {
	label: string
	sorted: boolean
	reversed: boolean
	onSort: () => void
}

export function ProductsTable({
	items,
	pathOf,
	sort,
	onSortChange,
	isSelected,
	allChecked,
	indeterminate,
	onToggle,
	onToggleAll,
	selectAllDisabled,
}: ProductsTableProps) {
	const { t } = useTranslation()
	// The product page brings the user back to the list as it is now (filters, sort, page).
	const { search } = useLocation()

	const [sortField, sortDirection] = sort.split(':')

	function Th({ label, sorted, reversed, onSort }: ThProps) {
		const Icon = sorted ? (reversed ? IconChevronUp : IconChevronDown) : IconSelector

		return (
			<Table.Th aria-sort={sorted ? (reversed ? 'descending' : 'ascending') : undefined}>
				<UnstyledButton onClick={onSort} w="100%">
					<Group justify="space-between" wrap="nowrap">
						<Text fw={500} fz="sm">
							{label}
						</Text>
						<Center>
							<Icon size={16} stroke={1.5} />
						</Center>
					</Group>
				</UnstyledButton>
			</Table.Th>
		)
	}
	const FIRST_DIRECTION = { name: 'asc', updatedAt: 'desc' } as const
	type SortField = keyof typeof FIRST_DIRECTION

	function sortableTh(field: SortField, label: string) {
		return (
			<Th
				label={label}
				sorted={sortField === field}
				reversed={sortDirection === 'desc'}
				onSort={() => {
					const direction =
						sortField === field
							? sortDirection === 'asc'
								? 'desc'
								: 'asc'
							: FIRST_DIRECTION[field]
					onSortChange(`${field}:${direction}`)
				}}
			></Th>
		)
	}

	return (
		<Table.ScrollContainer minWidth={900}>
			<Table stickyHeader highlightOnHover verticalSpacing="xs">
				<Table.Thead>
					<Table.Tr>
						<Table.Th w={40}>
							<Checkbox
								aria-label={t('products.bulk.selectAll')}
								checked={allChecked}
								indeterminate={indeterminate && !allChecked}
								onChange={onToggleAll}
								disabled={selectAllDisabled}
							/>
						</Table.Th>
						{sortableTh('name', t('products.columns.name'))}
						<Table.Th>{t('products.columns.ean')}</Table.Th>
						<Table.Th>{t('products.columns.category')}</Table.Th>
						<Table.Th>{t('products.columns.status')}</Table.Th>
						<Table.Th>{t('products.columns.completeness')}</Table.Th>
						{sortableTh('updatedAt', t('products.columns.updatedAt'))}
					</Table.Tr>
				</Table.Thead>
				<Table.Tbody>
					{items.map((p) => (
						<Table.Tr
							key={p.id}
							bg={isSelected(p.id) ? 'var(--mantine-color-blue-light)' : undefined}
						>
							<Table.Td>
								<Checkbox
									aria-label={t('products.bulk.selectProduct', { name: p.name })}
									checked={isSelected(p.id)}
									onChange={() => onToggle(p)}
								/>
							</Table.Td>
							<Table.Td>
								<Anchor
									component={Link}
									to={`/products/${p.id}`}
									state={{ from: search }}
								>
									{p.name}
								</Anchor>
							</Table.Td>
							<Table.Td>{p.ean}</Table.Td>
							<Table.Td>
								<Text size="sm" c="dimmed">
									{pathOf(p.categoryId)}
								</Text>
							</Table.Td>
							<Table.Td>
								<Badge
									color={p.status === 'ACTIVE' ? 'green' : 'gray'}
									variant="light"
								>
									{t(`products.status.${p.status}`)}
								</Badge>
							</Table.Td>
							<Table.Td>
								<Text
									size="sm"
									c={p.requiredFilled < p.requiredTotal ? 'orange' : undefined}
								>
									{p.requiredTotal === 0
										? '—'
										: `${p.requiredFilled} / ${p.requiredTotal}`}
								</Text>
							</Table.Td>
							<Table.Td>{dateFormat.format(new Date(p.updatedAt))}</Table.Td>
						</Table.Tr>
					))}
				</Table.Tbody>
			</Table>
		</Table.ScrollContainer>
	)
}
