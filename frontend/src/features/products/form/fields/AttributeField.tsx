import { NumberInput, Switch, TagsInput, TextInput } from '@mantine/core'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Attribute } from '../../../../api/attributes.ts'
import { DictionaryField } from './DictionaryField.tsx'
import { type AttributeValue, isDictionaryValue } from '../productForm.ts'

interface AttributeFieldProps {
	attribute: Attribute
	value: AttributeValue[]
	onChange: (value: AttributeValue[]) => void
	error?: ReactNode
	disabled?: boolean
}

/** One field of the product form. The attribute decides which Mantine input is used. */
export function AttributeField({
	attribute,
	value,
	onChange,
	error,
	disabled,
}: AttributeFieldProps) {
	const { t } = useTranslation()
	const shared = { label: attribute.name, withAsterisk: attribute.required, error, disabled }

	switch (attribute.type) {
		case 'TEXT':
			return attribute.multiple ? (
				<TagsInput
					{...shared}
					value={value.filter((v) => typeof v === 'string')}
					onChange={onChange}
				/>
			) : (
				<TextInput
					{...shared}
					value={typeof value[0] === 'string' ? value[0] : ''}
					onChange={(event) => {
						const text = event.currentTarget.value
						onChange(text === '' ? [] : [text])
					}}
				/>
			)

		case 'NUMBER':
			return <NumberField {...shared} value={value[0]} onChange={onChange} />

		case 'BOOLEAN':
			return (
				<Switch
					label={attribute.name}
					error={error}
					disabled={disabled}
					color="green"
					size="md"
					onLabel={t('products.form.yes')}
					offLabel={t('products.form.no')}
					checked={value[0] === true}
					onChange={(event) => onChange([event.currentTarget.checked])}
				/>
			)

		case 'DICTIONARY':
			return (
				<DictionaryField
					attribute={attribute}
					value={value.filter(isDictionaryValue)}
					onChange={onChange}
					error={error}
					disabled={disabled}
				/>
			)
	}
}

interface NumberFieldProps {
	label: string
	withAsterisk: boolean
	error?: ReactNode
	disabled?: boolean
	value: AttributeValue | undefined
	onChange: (value: AttributeValue[]) => void
}

/** Keeps what is typed (e.g. "12,") in its own state, because it is not a number yet. */
function NumberField({ value, onChange, ...shared }: NumberFieldProps) {
	const [typed, setTyped] = useState<number | string>(typeof value === 'number' ? value : '')

	return (
		<NumberInput
			{...shared}
			value={typed}
			decimalSeparator=","
			onChange={(next) => {
				setTyped(next)
				onChange(typeof next === 'number' ? [next] : [])
			}}
		/>
	)
}
