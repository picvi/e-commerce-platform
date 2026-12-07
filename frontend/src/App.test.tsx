import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import App from './App'
import { renderWithProviders } from './test/renderWithProviders'

describe('App', () => {
	it('redirects to the product list', () => {
		renderWithProviders(<App />)
		expect(screen.getByRole('heading', { name: 'Produkty' })).toBeInTheDocument()
	})
})
