import { MultiSelect, type OptionsFilter, Select } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
	addDictionaryValue,
	type Attribute,
	type DictionaryValue,
	searchDictionary,
} from '../../../../api/attributes.ts'

const serverFiltered: OptionsFilter = ({ options }) => options

/** The special option that adds what the user typed to the dictionary. */
const ADD_OPTION = '__add__'

interface DictionaryFieldProps {
	attribute: Attribute
	value: DictionaryValue[]
	onChange: (value: DictionaryValue[]) => void
	error?: ReactNode
	disabled?: boolean
}

/**
 * A dictionary can have 50 000 values, so they are searched on the server while typing.
 * When the value the user needs is missing, they can add it right here.
 */
export function DictionaryField({
	attribute,
	value,
	onChange,
	error,
	disabled,
}: DictionaryFieldProps) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const [search, setSearch] = useState('')
	const [debouncedSearch] = useDebouncedValue(search, 300)

	// After a pick the select shows the label as its text; that is not a search.
	const selectedLabels = value.map((v) => v.label)
	const query = selectedLabels.includes(debouncedSearch) ? '' : debouncedSearch

	const found = useQuery({
		queryKey: ['dictionary', attribute.id, query],
		queryFn: () => searchDictionary(attribute.id, { q: query }),
		enabled: !disabled,
	})

	// The selected values come first, so their labels are always known.
	const known = useMemo(() => {
		const byId = new Map<number, DictionaryValue>()
		for (const v of [...value, ...(found.data ?? [])]) byId.set(v.id, v)
		return byId
	}, [value, found.data])

	const typed = search.trim()
	const canAdd =
		!disabled &&
		typed !== '' &&
		!selectedLabels.includes(typed) &&
		![...known.values()].some((v) => v.label.toLowerCase() === typed.toLowerCase())

	const data = [
		...[...known.values()].map((v) => ({ value: String(v.id), label: v.label })),
		...(canAdd
			? [{ value: ADD_OPTION, label: t('products.form.dictionaryAdd', { value: typed }) }]
			: []),
	]

	const add = useMutation({
		mutationFn: (label: string) => addDictionaryValue(attribute.id, label),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dictionary', attribute.id] }),
		onError: () =>
			notifications.show({ color: 'red', message: t('products.form.dictionaryAddFailed') }),
	})

	// The server returns the new value, or the existing one when an equal value was already there.
	function addTyped() {
		add.mutate(typed, {
			onSuccess: (added) => onChange(attribute.multiple ? [...value, added] : [added]),
		})
	}

	const shared = {
		label: attribute.name,
		withAsterisk: attribute.required,
		placeholder: t('products.form.dictionaryPlaceholder'),
		data,
		onSearchChange: setSearch,
		filter: serverFiltered,
		searchable: true,
		nothingFoundMessage: found.isFetching
			? t('products.form.dictionarySearching')
			: t('products.form.dictionaryNothing'),
		error,
		disabled,
	}

	if (attribute.multiple) {
		return (
			<MultiSelect
				{...shared}
				value={value.map((v) => String(v.id))}
				onChange={(ids) => {
					if (ids.includes(ADD_OPTION)) return addTyped()
					onChange(ids.flatMap((id) => known.get(Number(id)) ?? []))
				}}
			/>
		)
	}

	return (
		<Select
			{...shared}
			clearable
			value={value[0] ? String(value[0].id) : null}
			onChange={(id) => {
				if (id === ADD_OPTION) return addTyped()
				const picked = id == null ? undefined : known.get(Number(id))
				onChange(picked ? [picked] : [])
			}}
		/>
	)
}
