import { Button, Group, Paper, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'

interface BulkSelectionBarProps {
	count: number
	onClear: () => void
	onEdit: () => void
}

export function BulkSelectionBar({ count, onClear, onEdit }: BulkSelectionBarProps) {
	const { t } = useTranslation()

	return (
		<Paper withBorder p="xs" bg="var(--mantine-color-blue-light)">
			<Group justify="space-between">
				<Text size="sm" fw={500}>
					{t('products.bulk.selected', { count: count.toLocaleString('pl-PL') })}
				</Text>
				<Group gap="xs">
					<Button variant="subtle" size="xs" onClick={onClear}>
						{t('products.bulk.clear')}
					</Button>
					<Button size="xs" onClick={onEdit}>
						{t('products.bulk.edit')}
					</Button>
				</Group>
			</Group>
		</Paper>
	)
}
