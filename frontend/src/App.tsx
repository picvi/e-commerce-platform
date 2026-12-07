import { Navigate, Route, Routes } from 'react-router-dom'

import { AppLayout } from './components/AppLayout'
import { ProductFormPage } from './features/products/ProductFormPage'
import { ProductListPage } from './features/products/ProductListPage'

export default function App() {
	return (
		<Routes>
			<Route element={<AppLayout />}>
				<Route index element={<Navigate to="/products" replace />} />
				<Route path="/products" element={<ProductListPage />} />
				<Route path="/products/new" element={<ProductFormPage />} />
				<Route path="/products/:id" element={<ProductFormPage />} />
			</Route>
		</Routes>
	)
}
