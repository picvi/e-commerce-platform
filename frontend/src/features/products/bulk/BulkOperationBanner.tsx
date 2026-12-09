import { Alert, Anchor, Group, Progress, Stack, Text } from '@mantine/core'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { getBulkOperation } from '../../../api/bulk.ts'

interface BulkOperationBannerProps {
	operationId: number
	onClose: () => void
}

export function BulkOperationBanner({ operationId, onClose }: BulkOperationBannerProps) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const { data: status, isError } = useQuery({
		queryKey: ['bulkOperation', operationId],
		queryFn: () => getBulkOperation(operationId),
		refetchInterval: (query) => {
			const state = query.state.data?.state
			return query.state.status === 'error' || state === 'DONE' || state === 'FAILED'
				? false
				: 1000
		},
	})
	const finished = status?.state === 'DONE' || status?.state === 'FAILED'

	useEffect(() => {
		if (finished) void queryClient.invalidateQueries({ queryKey: ['products'] })
	}, [finished, queryClient])

	const link = (reason?: string) =>
		`/products?bulkOperationId=${operationId}${reason ? `&issueReason=${reason}` : ''}`

	return (
		<Alert
			color={status?.state === 'FAILED' || isError ? 'red' : finished ? 'green' : 'blue'}
			title={t('products.bulk.banner', { id: operationId })}
			withCloseButton={finished || isError}
			closeButtonLabel={t('products.bulk.dismiss')}
			onClose={onClose}
		>
			<Stack gap={4}>
				{isError && <Text size="sm">{t('products.bulk.expired')}</Text>}
				{status && !finished && (
					<Progress
						value={status.total === 0 ? 0 : (status.processed / status.total) * 100}
						animated
					/>
				)}
				{status && (
					<Text size="sm">
						{finished && status.state === 'FAILED'
							? t('products.bulk.state.FAILED')
							: t(`products.bulk.state.${status.state}`)}
						{' · '}
						{t('products.bulk.result', {
							updated: status.updated,
							skipped: status.skipped,
						})}
					</Text>
				)}
				{finished && status && status.skipped > 0 && (
					<Group gap="md">
						<Anchor component={Link} to={link()} size="sm">
							{t('products.bulk.showSkipped')}
						</Anchor>
						{Object.entries(status.skippedByReason).map(([reason, count]) => (
							<Anchor key={reason} component={Link} to={link(reason)} size="sm">
								{t(`products.bulk.reason.${reason}`)}: {count}
							</Anchor>
						))}
					</Group>
				)}
			</Stack>
		</Alert>
	)
}
