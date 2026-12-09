import {
	Alert,
	Anchor,
	Button,
	Group,
	List,
	SegmentedControl,
	SimpleGrid,
	Skeleton,
	Stack,
	Text,
	TextInput,
	Title,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import type { Attribute } from '../../../api/attributes.ts'
import { ApiError } from '../../../api/client.ts'
import {
	createProduct,
	type Product,
	type ProductWrite,
	updateProduct,
} from '../../../api/products.ts'
import { AttributeField } from './fields/AttributeField.tsx'
import { CategoryField } from './fields/CategoryField.tsx'
import {
	attributesToRemove,
	keepOnly,
	type ProductFormValues,
	validateProduct,
	valuesToSend,
} from './productForm.ts'
import { useCategories } from '../hooks/useCategories.ts'
import { categoryAttributesQuery, useCategoryAttributes } from '../hooks/useCategoryAttributes.ts'

const NO_ATTRIBUTES: Attribute[] = []

export function ProductForm({ product }: { product?: Product }) {
	const { t } = useTranslation()
	const navigate = useNavigate()
	// The list passes its own filters, sort and page along, so the user comes back to the same view.
	const listUrl = `/products${useLocation().state?.from ?? ''}`
	const queryClient = useQueryClient()
	const { roots, chainOf } = useCategories()

	const [conflict, setConflict] = useState(false)
	const [changingCategory, setChangingCategory] = useState(false)

	const form = useForm<ProductFormValues>({
		initialValues: {
			name: product?.name ?? '',
			ean: product?.ean ?? '',
			categoryId: product?.categoryId ?? null,
			status: product?.status ?? 'DRAFT',
			values: product?.values ?? {},
		},
		validate: (formValues) => validateProduct(formValues, currentAttributes, t),
		validateInputOnBlur: ['name', 'ean'],
	})
	const { categoryId, status, values } = form.values

	// The attributes of the selected category. They change with the category, and so does the validation.
	const attributesQuery = useCategoryAttributes(categoryId)
	const currentAttributes: Attribute[] =
		categoryId != null && attributesQuery.isSuccess ? attributesQuery.data : NO_ATTRIBUTES

	const loadingAttributes = categoryId != null && attributesQuery.isPending

	const save = useMutation({
		mutationFn: (payload: ProductWrite) =>
			product
				? updateProduct(product.id, { ...payload, version: product.version })
				: createProduct(payload),
		onSuccess: (saved) => {
			queryClient.setQueryData(['product', saved.id], saved)
			void queryClient.invalidateQueries({ queryKey: ['products'] })
			notifications.show({
				color: 'green',
				message: t(product ? 'products.form.saved' : 'products.form.created'),
			})
			navigate(listUrl)
		},
		onError: (error) => {
			if (error instanceof ApiError && error.code === 'VERSION_CONFLICT') {
				setConflict(true)
			} else if (error instanceof ApiError && error.code === 'EAN_TAKEN') {
				form.setFieldError('ean', t('products.form.errors.eanTaken'))
			} else {
				notifications.show({ color: 'red', message: t('products.form.saveFailed') })
			}
		},
	})

	/** Whether an attribute is required depends on the status and the category, so its errors go when either changes. */
	function clearAttributeErrors() {
		form.setErrors(
			Object.fromEntries(
				Object.entries(form.errors).filter(([path]) => !path.startsWith('values.')),
			),
		)
	}

	function handleSave() {
		if (loadingAttributes) return

		save.mutate({
			ean: form.values.ean.trim(),
			name: form.values.name.trim(),
			categoryId: categoryId!,
			status,
			values: valuesToSend(values, currentAttributes),
		})
	}

	const loadAttributes = (id: number | null) =>
		id == null ? Promise.resolve([]) : queryClient.query(categoryAttributesQuery(id))

	/**
	 * The attributes of the new category have to be known before we can tell which values would be lost,
	 * so the category changes only after they are loaded (and after the user agrees, if values would go).
	 */
	async function changeCategory(newCategoryId: number) {
		if (newCategoryId === categoryId) return
		setChangingCategory(true)
		try {
			const [oldAttributes, newAttributes] = await Promise.all([
				loadAttributes(categoryId),
				loadAttributes(newCategoryId),
			])

			const apply = () => {
				form.setFieldValue('categoryId', newCategoryId)
				form.setFieldValue('values', keepOnly(form.getValues().values, newAttributes))
				clearAttributeErrors()
			}

			const removed = attributesToRemove(
				form.getValues().values,
				oldAttributes,
				newAttributes,
			)
			if (removed.length === 0) {
				apply()
				return
			}

			modals.openConfirmModal({
				title: t('products.form.confirmTitle'),
				children: (
					<>
						<Text size="sm">{t('products.form.confirmText')}</Text>
						<List size="sm" mt="xs">
							{removed.map((attribute) => (
								<List.Item key={attribute.id}>{attribute.name}</List.Item>
							))}
						</List>
					</>
				),
				labels: {
					confirm: t('products.form.confirmChange'),
					cancel: t('products.form.cancel'),
				},
				confirmProps: { color: 'red' },
				onConfirm: apply,
			})
		} catch {
			notifications.show({ color: 'red', message: t('products.form.attributesLoadFailed') })
		} finally {
			setChangingCategory(false)
		}
	}

	return (
		<form onSubmit={form.onSubmit(handleSave)}>
			<Stack>
				<Group justify="space-between">
					<Title order={2}>{product ? t('products.edit') : t('products.new')}</Title>
					<Anchor component={Link} to={listUrl}>
						{t('products.form.back')}
					</Anchor>
				</Group>

				{conflict && product && (
					<Alert color="red" title={t('products.form.conflictTitle')}>
						<Text size="sm" mb="xs">
							{t('products.form.conflictText')}
						</Text>
						<Button
							variant="light"
							color="red"
							onClick={() =>
								queryClient.invalidateQueries({ queryKey: ['product', product.id] })
							}
						>
							{t('products.form.conflictReload')}
						</Button>
					</Alert>
				)}

				<SimpleGrid cols={{ base: 1, sm: 2 }}>
					<TextInput
						label={t('products.form.name')}
						withAsterisk
						{...form.getInputProps('name')}
					/>
					<TextInput
						label={t('products.form.ean')}
						withAsterisk
						{...form.getInputProps('ean')}
					/>
					<CategoryField
						roots={roots}
						chain={chainOf(categoryId ?? undefined)}
						onChange={changeCategory}
						disabled={changingCategory}
						error={form.errors.categoryId}
					/>
					<Stack gap={4}>
						<Text size="sm" fw={500}>
							{t('products.form.status')}
						</Text>
						<SegmentedControl
							value={status}
							onChange={(value) => {
								form.setFieldValue('status', value as ProductFormValues['status'])
								clearAttributeErrors()
							}}
							data={[
								{ value: 'DRAFT', label: t('products.status.DRAFT') },
								{ value: 'ACTIVE', label: t('products.status.ACTIVE') },
							]}
						/>
						<Text size="xs" c="dimmed">
							{t('products.form.requiredHint')}
						</Text>
					</Stack>
				</SimpleGrid>

				<Group justify="space-between" mt="md">
					<Title order={4}>{t('products.form.attributes')}</Title>
				</Group>

				{categoryId == null ? (
					<Text c="dimmed">{t('products.form.pickCategory')}</Text>
				) : loadingAttributes ? (
					<Stack gap="xs">
						<Skeleton height={36} />
						<Skeleton height={36} />
					</Stack>
				) : currentAttributes.length === 0 ? (
					<Text c="dimmed">{t('products.form.noAttributes')}</Text>
				) : (
					<SimpleGrid cols={{ base: 1, sm: 2 }}>
						{currentAttributes.map((attribute) => (
							<AttributeField
								key={attribute.id}
								attribute={attribute}
								value={values[attribute.id] ?? []}
								onChange={(value) =>
									form.setFieldValue(`values.${attribute.id}`, value)
								}
								error={form.errors[`values.${attribute.id}`]}
							/>
						))}
					</SimpleGrid>
				)}

				<Group justify="flex-end" mt="md">
					<Button variant="default" component={Link} to={listUrl}>
						{t('products.form.cancel')}
					</Button>
					<Button type="submit" loading={save.isPending} disabled={loadingAttributes}>
						{t('products.form.save')}
					</Button>
				</Group>
			</Stack>
		</form>
	)
}
