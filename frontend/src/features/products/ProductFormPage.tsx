import { Stack, Title } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'

export function ProductFormPage() {
	const { t } = useTranslation()
	const { id } = useParams()

	return (
		<Stack>
			<Title order={2}>{id ? t('products.edit') : t('products.new')}</Title>
			{/* TODO: dynamic attribute form */}
		</Stack>
	)
}
