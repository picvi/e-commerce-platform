import { MantineProvider } from '@mantine/core'
import { ModalsProvider } from '@mantine/modals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { type InitialEntry, MemoryRouter } from 'react-router-dom'

import '../i18n/index'

export function renderWithProviders(ui: ReactElement, route: InitialEntry = '/') {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
	return render(
		<MantineProvider env="test">
			<ModalsProvider>
				<QueryClientProvider client={queryClient}>
					<MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
				</QueryClientProvider>
			</ModalsProvider>
		</MantineProvider>,
	)
}
