import { Button, Checkbox, Group, Modal, Select, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { listAttributes } from '../../../api/attributes.ts'
import { type BulkTarget, startBulkOperation } from '../../../api/bulk.ts'
import { AttributeField } from '../form/fields/AttributeField.tsx'
import type { AttributeValue } from '../form/productForm.ts'
import { useCategoryAttributes } from '../hooks/useCategoryAttributes.ts'

interface BulkEditModalProps {
	target: BulkTarget
	count: number
	categoryId?: number
	onClose: () => void
	onStarted: (operationId: number) => void
}

export function BulkEditModal({
	target,
	count,
	categoryId,
	onClose,
	onStarted,
}: BulkEditModalProps) {
	const { t } = useTranslation()

	const categoryAttributes = useCategoryAttributes(categoryId)
	const allAttributes = useQuery({
		queryKey: ['attributes'],
		queryFn: () => listAttributes(),
		enabled: categoryId == null,
	})
	const attributes = (categoryId == null ? allAttributes.data : categoryAttributes.data) ?? []

	const [attributeId, setAttributeId] = useState<string | null>(null)
	const [value, setValue] = useState<AttributeValue[]>([])
	const [clear, setClear] = useState(false)

	const attribute = attributes.find((a) => String(a.id) === attributeId)
	const values = clear ? [] : value.filter((v) => typeof v !== 'string' || v.trim() !== '')

	const start = useMutation({
		mutationFn: () => startBulkOperation({ target, attributeId: attribute!.id, values }),
		onSuccess: ({ id }) => onStarted(id),
		onError: () =>
			notifications.show({ color: 'red', message: t('products.bulk.startFailed') }),
	})

	return (
		<Modal
			opened
			onClose={onClose}
			title={t('products.bulk.title', { count: count.toLocaleString('pl-PL') })}
		>
			<Stack>
				<Select
					label={t('products.bulk.attribute')}
					searchable
					data={attributes.map((a) => ({ value: String(a.id), label: a.name }))}
					value={attributeId}
					onChange={(id) => {
						setAttributeId(id)
						setValue([])
						setClear(false)
					}}
				/>
				{attribute && (
					<>
						<AttributeField
							key={attribute.id}
							attribute={attribute}
							value={value}
							onChange={setValue}
							disabled={clear}
						/>
						<Checkbox
							label={t('products.bulk.clearValue')}
							checked={clear}
							onChange={(event) => setClear(event.currentTarget.checked)}
						/>
					</>
				)}
				{categoryId == null && (
					<Text size="sm" c="dimmed">
						{t('products.bulk.skipHint')}
					</Text>
				)}
				<Group justify="flex-end">
					<Button variant="default" onClick={onClose}>
						{t('products.form.cancel')}
					</Button>
					<Button
						loading={start.isPending}
						disabled={!attribute || (!clear && values.length === 0)}
						onClick={() => start.mutate()}
					>
						{t('products.bulk.submit', { count: count.toLocaleString('pl-PL') })}
					</Button>
				</Group>
			</Stack>
		</Modal>
	)
}
