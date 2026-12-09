import { Alert, Anchor, Skeleton, Stack } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'

import { ApiError } from '../../../api/client.ts'
import { getProduct } from '../../../api/products.ts'
import { ProductForm } from '../form/ProductForm.tsx'

export function EditProductPage() {
	const { t } = useTranslation()
	const { id } = useParams()
	const productId = Number(id)

	const query = useQuery({
		queryKey: ['product', productId],
		queryFn: () => getProduct(productId),
		// A refetch in the background would replace what the user is typing.
		refetchOnWindowFocus: false,
	})

	if (query.isPending) {
		return (
			<Stack>
				<Skeleton height={36} width={240} />
				<Skeleton height={200} />
			</Stack>
		)
	}

	if (query.isError) {
		const notFound = query.error instanceof ApiError && query.error.status === 404
		return (
			<Stack align="flex-start">
				<Alert
					color="red"
					title={t(notFound ? 'products.form.notFound' : 'products.form.loadFailed')}
				/>
				<Anchor component={Link} to="/products">
					{t('products.form.back')}
				</Anchor>
			</Stack>
		)
	}

	return <ProductForm key={query.data.version} product={query.data} />
}
