import { AppShell, Group, Title } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { Link, Outlet } from 'react-router-dom'

export function AppLayout() {
	const { t } = useTranslation()

	return (
		<AppShell header={{ height: 56 }} padding="md">
			<AppShell.Header>
				<Group h="100%" px="md">
					<Link to="/products" style={{ textDecoration: 'none', color: 'inherit' }}>
						<Title order={3}>{t('app.title')}</Title>
					</Link>
				</Group>
			</AppShell.Header>
			<AppShell.Main>
				<Outlet />
			</AppShell.Main>
		</AppShell>
	)
}
