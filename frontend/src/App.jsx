import { Routes, Route, Navigate } from 'react-router-dom'
import { PublicRoute, ProtectedRoute } from './components/ProtectedRoute'
import { Login } from './pages/Login'
import { Register } from './pages/Register'
import { ForgotPassword } from './pages/ForgotPassword'
import { Support } from './pages/Support'
import {
  Dashboard, AIAnalyzerPage, AlertsPage, IncidentsPage, ThreatIntelPage,
  ReportsPage, SettingsPage, DashboardLayout
} from './pages/Dashboard'
import { Profile } from './pages/Profile'
import { OrganisationManagement } from './pages/OrganisationManagement'
import { UserManagement } from './pages/UserManagement'
import { AlertCircle } from 'lucide-react'

function ProfilePage() {
  return (
    <ProtectedRoute>
      <DashboardLayout>
        <Profile />
      </DashboardLayout>
    </ProtectedRoute>
  )
}

function OrganisationPage() {
  return (
    <ProtectedRoute requiredRoles={['super_admin']}>
      <DashboardLayout>
        <OrganisationManagement />
      </DashboardLayout>
    </ProtectedRoute>
  )
}

function UsersPage() {
  return (
    <ProtectedRoute requiredRoles={['org_admin', 'super_admin']}>
      <DashboardLayout>
        <UserManagement />
      </DashboardLayout>
    </ProtectedRoute>
  )
}

function AccessDenied() {
  return (
    <div className="card p-12 text-center max-w-md mx-auto mt-12">
      <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
      <h2 className="text-xl font-semibold text-dark-100 mb-2">Access Denied</h2>
      <p className="text-dark-400">You do not have permission to view this page.</p>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>

      <Route path="/support" element={<Support />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/ai-analyzer" element={<AIAnalyzerPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/alerts" element={<AlertsPage />} />
        <Route path="/incidents" element={<IncidentsPage />} />
        <Route path="/threat-intel" element={<ThreatIntelPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/organisations" element={<OrganisationPage />} />
        <Route path="/users" element={<UsersPage />} />
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

export { AccessDenied }
