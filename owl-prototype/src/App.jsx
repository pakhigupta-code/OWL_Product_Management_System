// Routes. Pages not built yet render a "coming soon" placeholder.
import { Routes, Route, Navigate } from 'react-router-dom'
import { useApp } from './context/AppContext'
import { menuFor, can } from './data/users'
import Layout from './components/Layout'
import Login from './pages/Login'
import ProductList from './pages/ProductList'
import ComingSoon from './pages/ComingSoon'
import ProductImport from './pages/ProductImport'
import AddProduct from './pages/AddProduct'
import Approvals from './pages/Approvals'
import ExportPage from './pages/Export'
import UserManagement from './pages/UserManagement'
import Settings from './pages/Settings'
import Metrics from './pages/Metrics'
import ImageMapping from './pages/ImageMapping'

export default function App() {
  const { user } = useApp()
  if (!user) return <Login />

  // Guard: only allow routes the role's menu includes
  const allowed = menuFor(user)
  const guard = (key, el) => (allowed.includes(key) ? el : <Navigate to="/products" replace />)

  return (
    <Layout>
      <Routes>
        <Route path="/products" element={<ProductList />} />
        <Route path="/import" element={(can(user, 'upload') ? <ProductImport /> : <Navigate to="/products" replace />)} />
        <Route path="/add" element={guard('add', <AddProduct />)} />
        <Route path="/mapping" element={guard('mapping', <ImageMapping />)} />
        <Route path="/approvals" element={guard('approvals', <Approvals />)} />
        <Route path="/users" element={guard('users', <UserManagement />)} />
        <Route path="/export" element={guard('export', <ExportPage />)} />
        <Route path="/metrics" element={guard('metrics', <Metrics />)} />
        <Route path="/settings" element={guard('settings', <Settings />)} />
        <Route path="*" element={<Navigate to="/products" replace />} />
      </Routes>
    </Layout>
  )
}
