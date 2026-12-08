import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '../../test/renderWithProviders'
import { ProductListPage } from './ProductListPage'

const categories = [
	{
		id: 1,
		parentId: null,
		name: 'Książki',
		children: [
			{ id: 2, parentId: 1, name: 'Fantasy', children: [] },
			{ id: 3, parentId: 1, name: 'Poezja', children: [] },
		],
	},
	{ id: 4, parentId: null, name: 'Muzyka', children: [] },
]

const product = {
	id: 10,
	name: 'Wiedźmin',
	ean: '9788375780635',
	categoryId: 2,
	status: 'DRAFT',
	requiredFilled: 1,
	requiredTotal: 3,
	updatedAt: '2026-12-08T10:00:00Z',
}

function lastProductsParams(fetchMock: ReturnType<typeof mockApi>) {
	const urls = fetchMock.mock.calls
		.map(([url]) => String(url))
		.filter((u) => u.includes('/products'))
	return new URL(urls.at(-1)!, 'http://localhost').searchParams
}

function jsonResponse(body: unknown) {
	return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })
}

function mockApi(products: unknown[]) {
	return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const url = String(input)
		const body = url.startsWith('/api/categories')
			? categories
			: { items: products, total: products.length, page: 1, size: 20 }
		return new Response(JSON.stringify(body), {
			headers: { 'Content-Type': 'application/json' },
		})
	})
}

describe('ProductListPage', () => {
	afterEach(() => vi.restoreAllMocks())

	it('shows products with the category path built from the tree', async () => {
		mockApi([
			{
				id: 10,
				name: 'Wiedźmin',
				ean: '9788375780635',
				categoryId: 2,
				status: 'DRAFT',
				requiredFilled: 1,
				requiredTotal: 3,
				updatedAt: '2026-12-08T10:00:00Z',
			},
		])

		renderWithProviders(<ProductListPage />, '/products')

		const table = await screen.findByRole('table')
		expect(await within(table).findByText('Wiedźmin')).toBeInTheDocument()
		expect(await within(table).findByText('Książki › Fantasy')).toBeInTheDocument()
		expect(within(table).getByText('1 / 3')).toBeInTheDocument()
	})

	it('sends the filters from the URL to the server and shows the empty state', async () => {
		const fetchMock = mockApi([])

		renderWithProviders(<ProductListPage />, '/products?status=DRAFT&q=xyz')

		expect(await screen.findByText('Brak produktów')).toBeInTheDocument()
		const productCall = fetchMock.mock.calls
			.map(([url]) => String(url))
			.find((u) => u.includes('/products'))
		expect(productCall).toContain('status=DRAFT')
		expect(productCall).toContain('q=xyz')
	})

	it('changes the sort on header clicks and goes back to the first page', async () => {
		const user = userEvent.setup()
		const fetchMock = mockApi([product])

		renderWithProviders(<ProductListPage />, '/products?page=3')

		const table = await screen.findByRole('table')
		await within(table).findByText('Wiedźmin')

		// the default sort is name:asc, so a click on the name flips it
		await user.click(within(table).getByRole('button', { name: 'Nazwa' }))
		await waitFor(() => expect(lastProductsParams(fetchMock).get('sort')).toBe('name:desc'))
		expect(lastProductsParams(fetchMock).get('page')).toBe('1')

		// another column starts with its own first direction, then flips
		await user.click(within(table).getByRole('button', { name: 'Zmieniono' }))
		await waitFor(() =>
			expect(lastProductsParams(fetchMock).get('sort')).toBe('updatedAt:desc'),
		)
		await user.click(within(table).getByRole('button', { name: 'Zmieniono' }))
		await waitFor(() => expect(lastProductsParams(fetchMock).get('sort')).toBe('updatedAt:asc'))
	})

	it('shows an error and loads the list again after Retry', async () => {
		const user = userEvent.setup()
		const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
			const url = String(input)
			if (url.startsWith('/api/categories')) return jsonResponse(categories)
			return new Response('{}', { status: 500 })
		})

		renderWithProviders(<ProductListPage />, '/products')

		expect(await screen.findByText('Nie udało się pobrać produktów')).toBeInTheDocument()

		fetchMock.mockImplementation(async (input) =>
			jsonResponse(
				String(input).startsWith('/api/categories')
					? categories
					: { items: [product], total: 1, page: 1, size: 20 },
			),
		)
		await user.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }))

		const table = await screen.findByRole('table')
		expect(await within(table).findByText('Wiedźmin')).toBeInTheDocument()
	})
})
