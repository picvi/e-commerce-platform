import { Navigate, Route, Routes } from 'react-router-dom'

import { AppLayout } from './components/AppLayout'
import { CreateProductPage } from './features/products/create/CreateProductPage'
import { EditProductPage } from './features/products/edit/EditProductPage'
import { ProductListPage } from './features/products/list/ProductListPage'

export default function App() {
	return (
		<Routes>
			<Route element={<AppLayout />}>
				<Route index element={<Navigate to="/products" replace />} />
				<Route path="/products" element={<ProductListPage />} />
				<Route path="/products/new" element={<CreateProductPage />} />
				<Route path="/products/:id" element={<EditProductPage />} />
			</Route>
		</Routes>
	)
}
