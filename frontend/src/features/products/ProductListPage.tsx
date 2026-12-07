import { Button, Group, Stack, Title } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

export function ProductListPage() {
	const { t } = useTranslation()

	return (
		<Stack>
			<Group justify="space-between">
				<Title order={2}>{t('products.title')}</Title>
				<Button component={Link} to="/products/new">
					{t('products.add')}
				</Button>
			</Group>
			{/* TODO: filters, table, pagination (server-side, state in URL) */}
		</Stack>
	)
}
