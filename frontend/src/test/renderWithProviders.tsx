import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'

import '../i18n'

export function renderWithProviders(ui: ReactElement, route = '/') {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
	return render(
		<MantineProvider env="test">
			<QueryClientProvider client={queryClient}>
				<MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
			</QueryClientProvider>
		</MantineProvider>,
	)
}
