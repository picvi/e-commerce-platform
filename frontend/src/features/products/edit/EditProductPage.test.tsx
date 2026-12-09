import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '../../../test/renderWithProviders'
import { EditProductPage } from './EditProductPage'

const categories = [
	{
		id: 1,
		parentId: null,
		name: 'Książki',
		children: [{ id: 2, parentId: 1, name: 'Fantasy', children: [] }],
	},
	{ id: 4, parentId: null, name: 'Muzyka', children: [] },
]

const attribute = (id: number, name: string, type: string, required = false) => ({
	id,
	code: `a${id}`,
	name,
	type,
	required,
	multiple: false,
	ownerCategoryId: 1,
})

const attributesByCategory: Record<string, unknown[]> = {
	'2': [
		attribute(1, 'Autor', 'TEXT', true),
		attribute(2, 'Liczba stron', 'NUMBER'),
		attribute(3, 'Z autografem', 'BOOLEAN'),
		attribute(4, 'Wydawnictwo', 'DICTIONARY'),
	],
	'4': [attribute(5, 'Wykonawca', 'TEXT')],
}

const dictionary = [
	{ id: 7, label: 'Znak' },
	{ id: 8, label: 'Wydawnictwo Literackie' },
]

const product = {
	id: 10,
	ean: '9788375780635',
	name: 'Wiedźmin',
	categoryId: 2,
	status: 'DRAFT',
	values: { 1: ['Tolkien'], 2: [300], 3: [true], 4: [{ id: 7, label: 'Znak' }] },
	version: 3,
	updatedAt: '2026-12-08T10:00:00Z',
}

interface Call {
	method: string
	path: string
	body?: any // eslint-disable-line @typescript-eslint/no-explicit-any
}

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' },
	})

/** Answers like the backend and records every request. `save` is the answer to PUT /products/{id}. */
function mockApi(
	options: {
		product?: object
		save?: () => Response
		attributes?: Record<string, unknown[]>
	} = {},
) {
	const attributes = { ...attributesByCategory, ...options.attributes }
	const calls: Call[] = []
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
		const url = new URL(String(input), 'http://localhost')
		const method = init?.method ?? 'GET'
		const body = init?.body ? JSON.parse(String(init.body)) : undefined
		calls.push({ method, path: url.pathname, body })

		const path = url.pathname.replace('/api', '')
		if (path === '/categories') return json(categories)
		const categoryAttributes = path.match(/^\/categories\/(\d+)\/attributes$/)
		if (categoryAttributes) return json(attributes[categoryAttributes[1]] ?? [])
		if (path.endsWith('/dictionary') && method === 'POST')
			return json({ id: 9, label: body.label }, 201)
		if (path.endsWith('/dictionary')) {
			const q = (url.searchParams.get('q') ?? '').toLowerCase()
			return json(dictionary.filter((v) => v.label.toLowerCase().includes(q)))
		}
		if (path === '/products/10' && method === 'PUT') {
			return options.save?.() ?? json({ ...(options.product ?? product), version: 4 })
		}
		if (path === '/products/10') return json(options.product ?? product)
		return json({}, 404)
	})
	return calls
}

/** Stands in for the list, and shows which filters it was opened with. */
function ListStub() {
	return <p>Lista: {useLocation().search}</p>
}

function renderForm(route: string | { pathname: string; state: unknown } = '/products/10') {
	renderWithProviders(
		<Routes>
			<Route path="/products/:id" element={<EditProductPage />} />
			<Route path="/products" element={<ListStub />} />
		</Routes>,
		route,
	)
}

const saveButton = () => screen.getByRole('button', { name: 'Zapisz' })
const puts = (calls: Call[]) => calls.filter((c) => c.method === 'PUT')

describe('EditProductPage', () => {
	afterEach(() => vi.restoreAllMocks())

	it('fills the form with the product and picks an input for every attribute type', async () => {
		mockApi()
		renderForm()

		expect(await screen.findByDisplayValue('Wiedźmin')).toBeInTheDocument()
		expect(await screen.findByDisplayValue('Tolkien')).toBeInTheDocument() // text
		expect(screen.getByDisplayValue('300')).toBeInTheDocument() // number
		expect(screen.getByRole('switch', { name: 'Z autografem' })).toBeChecked() // boolean
		expect(screen.getByDisplayValue('Znak')).toBeInTheDocument() // dictionary
	})

	it('does not save an ACTIVE product while a required attribute is empty', async () => {
		const user = userEvent.setup()
		const calls = mockApi({ product: { ...product, values: {} } })
		renderForm()
		await screen.findByText('Autor')

		await user.click(screen.getByText('Aktywny'))
		await user.click(saveButton())

		expect(
			await screen.findByText('To pole jest wymagane dla aktywnego produktu'),
		).toBeInTheDocument()
		expect(puts(calls)).toHaveLength(0)
	})

	it('asks before a category change removes values, and removes them only after the user agrees', async () => {
		const user = userEvent.setup()
		const calls = mockApi()
		renderForm()
		await screen.findByDisplayValue('Tolkien')

		await user.click(screen.getAllByLabelText(/Kategoria/)[0])
		await user.click(await screen.findByText('Muzyka'))

		expect(await screen.findByText('Usunąć niewspierane atrybuty?')).toBeInTheDocument()
		expect(within(screen.getByRole('dialog')).getByText('Autor')).toBeInTheDocument()
		expect(screen.getByDisplayValue('Tolkien')).toBeInTheDocument() // nothing changed yet

		await user.click(screen.getByRole('button', { name: 'Anuluj' }))
		expect(screen.getByDisplayValue('Tolkien')).toBeInTheDocument() // cancelled: nothing is lost

		await user.click(screen.getAllByLabelText(/Kategoria/)[0])
		await user.click(await screen.findByText('Muzyka'))
		await user.click(await screen.findByRole('button', { name: 'Zmień kategorię' }))
		expect(await screen.findByText('Wykonawca')).toBeInTheDocument() // the new category's attribute
		expect(screen.queryByDisplayValue('Tolkien')).not.toBeInTheDocument()

		await user.click(saveButton())
		await waitFor(() => expect(puts(calls)).toHaveLength(1))
		const sent = puts(calls)[0].body
		expect(sent.categoryId).toBe(4)
		expect(sent.values).toEqual({})
		expect(sent.version).toBe(3)
	})

	it('adds a dictionary value that is not there yet and selects it', async () => {
		const user = userEvent.setup()
		const calls = mockApi({ product: { ...product, values: {} } })
		renderForm()
		await screen.findByText('Autor')

		await user.type(screen.getAllByLabelText(/Wydawnictwo/)[0], 'Nowe Wydawnictwo')
		await user.click(await screen.findByRole('option', { name: 'Dodaj „Nowe Wydawnictwo”' }))

		await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
		expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ label: 'Nowe Wydawnictwo' })
		expect(await screen.findByDisplayValue('Nowe Wydawnictwo')).toBeInTheDocument()
	})

	it('saves a DRAFT and goes back to the list with the filters it had', async () => {
		const user = userEvent.setup()
		const calls = mockApi()
		renderForm({ pathname: '/products/10', state: { from: '?q=wied&page=2' } })
		await screen.findByDisplayValue('Tolkien')

		await user.click(saveButton())

		expect(await screen.findByText('Lista: ?q=wied&page=2')).toBeInTheDocument()
		expect(puts(calls)).toHaveLength(1)
		expect(puts(calls)[0].body.status).toBe('DRAFT')
	})

	it('shows a taken EAN on the EAN field and stays on the form', async () => {
		const user = userEvent.setup()
		mockApi({ save: () => json({ code: 'EAN_TAKEN', message: 'taken' }, 409) })
		renderForm({ pathname: '/products/10', state: { from: '?q=wied' } })
		await screen.findByDisplayValue('Tolkien')

		await user.click(saveButton())

		expect(await screen.findByText('Inny produkt ma już ten EAN')).toBeInTheDocument()
		expect(screen.queryByText(/Lista:/)).not.toBeInTheDocument()
	})

	it('tells the user when the product was changed by someone else', async () => {
		const user = userEvent.setup()
		mockApi({ save: () => json({ code: 'VERSION_CONFLICT', message: 'stale' }, 409) })
		renderForm()
		await screen.findByDisplayValue('Tolkien')

		await user.click(saveButton())

		expect(
			await screen.findByText('Produkt został w międzyczasie zmieniony przez kogoś innego'),
		).toBeInTheDocument()
	})
})
