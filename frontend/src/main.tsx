import '@mantine/core/styles.css'
import '@mantine/notifications/styles.css'
import './i18n/index'

import { MantineProvider } from '@mantine/core'
import { ModalsProvider } from '@mantine/modals'
import { Notifications } from '@mantine/notifications'
import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import { queryClient } from './api/queryClient'
import App from './App'

createRoot(document.getElementById('root')!).render(
	<StrictMode>
		<MantineProvider>
			<ModalsProvider>
				<Notifications />
				<QueryClientProvider client={queryClient}>
					<BrowserRouter>
						<App />
					</BrowserRouter>
				</QueryClientProvider>
			</ModalsProvider>
		</MantineProvider>
	</StrictMode>,
)
