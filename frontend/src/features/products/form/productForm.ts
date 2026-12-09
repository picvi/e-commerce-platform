import type { Attribute, DictionaryValue } from '../../../api/attributes.ts'
import type { components } from '../../../api/schema'

export type AttributeValue = components['schemas']['AttributeValue']
export type ProductValues = components['schemas']['ProductValues']
type Status = components['schemas']['Status']

export interface ProductFormValues {
	name: string
	ean: string
	categoryId: number | null
	status: Status
	values: ProductValues
}

const EAN = /^([0-9]{8}|[0-9]{13})$/

const hasValue = (values: AttributeValue[] | undefined) =>
	values?.some((value) => typeof value !== 'string' || value.trim() !== '') ?? false

function isSatisfied(attribute: Attribute, values: ProductValues) {
	return attribute.type === 'BOOLEAN' || hasValue(values[attribute.id])
}

type Translate = (key: string) => string

export function validateProduct(
	form: ProductFormValues,
	attributes: Attribute[],
	t: Translate,
): Record<string, string> {
	const errors: Record<string, string> = {}

	if (form.name.trim() === '') errors.name = t('products.form.errors.nameRequired')
	if (!EAN.test(form.ean.trim())) errors.ean = t('products.form.errors.eanFormat')
	if (form.categoryId == null) errors.categoryId = t('products.form.errors.categoryRequired')

	if (form.status === 'ACTIVE') {
		for (const attribute of attributes) {
			if (attribute.required && !isSatisfied(attribute, form.values)) {
				errors[`values.${attribute.id}`] = t('products.form.errors.required')
			}
		}
	}

	return errors
}

/** Attributes of the old category that have a value and that the new category does not have. */
export function attributesToRemove(
	values: ProductValues,
	oldAttributes: Attribute[],
	newAttributes: Attribute[],
): Attribute[] {
	const newIds = new Set(newAttributes.map((attribute) => attribute.id))
	return oldAttributes.filter(
		(attribute) => !newIds.has(attribute.id) && hasValue(values[attribute.id]),
	)
}

/** The values of the given attributes only. */
export function keepOnly(values: ProductValues, attributes: Attribute[]): ProductValues {
	const ids = new Set(attributes.map((attribute) => String(attribute.id)))
	return Object.fromEntries(Object.entries(values).filter(([id]) => ids.has(id)))
}

/** What is sent to the server: only the attributes of the selected category, without empty values. */
export function valuesToSend(values: ProductValues, current: Attribute[]): ProductValues {
	const result: ProductValues = {}
	for (const attribute of current) {
		const filled = (values[attribute.id] ?? []).filter(
			(value) => typeof value !== 'string' || value.trim() !== '',
		)
		if (filled.length > 0) {
			result[attribute.id] = filled
		} else if (attribute.type === 'BOOLEAN' && attribute.required) {
			result[attribute.id] = [false]
		}
	}
	return result
}

export const isDictionaryValue = (value: AttributeValue): value is DictionaryValue =>
	typeof value === 'object'
