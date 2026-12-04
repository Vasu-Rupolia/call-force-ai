import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import AdminLayout from './components/AdminLayout'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import OrganizationsPage from './pages/OrganizationsPage'
import AgentsPage from './pages/AgentsPage'
import PackagesPage from './pages/PackagesPage'
import PurchasesPage from './pages/PurchasesPage'
import FinancePage from './pages/FinancePage'
import CampaignsPage from './pages/CampaignsPage'
import CheckoutPage from './pages/CheckoutPage'

function OrganizationsRoute() {
  const { user } = useAuth()

  if (!user || !['super_admin', 'support'].includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <OrganizationsPage />
}

function AgentsRoute() {
  const { user } = useAuth()

  if (!user || !['super_admin', 'support'].includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <AgentsPage />
}

function PackagesRoute() {
  const { user } = useAuth()

  if (!user || !['super_admin', 'support'].includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <PackagesPage />
}

function PurchasesRoute() {
  const { user } = useAuth()

  if (!user || !['super_admin', 'finance', 'support'].includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <PurchasesPage />
}

function FinanceRoute() {
  const { user } = useAuth()

  if (!user || !['super_admin', 'finance'].includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <FinancePage />
}

function CampaignsRoute() {
  const { user } = useAuth()

  if (!user || !['super_admin', 'support'].includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <CampaignsPage />
}

function CheckoutRoute() {
  const { user } = useAuth()

  if (!user || user.role !== 'super_admin') {
    return <Navigate to="/" replace />
  }

  return <CheckoutPage />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />

          <Route path="/organizations" element={<OrganizationsRoute />} />
          <Route path="/agents" element={<AgentsRoute />} />
          <Route path="/packages" element={<PackagesRoute />} />
          <Route path="/purchases" element={<PurchasesRoute />} />
          <Route path="/finance" element={<FinanceRoute />} />
          <Route path="/campaigns" element={<CampaignsRoute />} />
          <Route path="/checkout" element={<CheckoutRoute />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}