import { Routes, Route, Navigate } from 'react-router-dom'
import { PublicRoute, ProtectedRoute } from './components/ProtectedRoute'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { Profile } from './pages/Profile'
import { OrganisationManagement } from './pages/OrganisationManagement'
import { UserManagement } from './pages/UserManagement'
import { useAuth } from './context/AuthContext'
import { Loader2 } from 'lucide-react'

function AppRoutes() {
  const { loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
      </div>
    )
  }

  return (
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<Login />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/organisations" element={<OrganisationManagement />} />
        <Route path="/users" element={<UserManagement />} />
        <Route path="/alerts" element={<Dashboard />} />
        <Route path="/incidents" element={<Dashboard />} />
        <Route path="/threat-intel" element={<Dashboard />} />
        <Route path="/reports" element={<Dashboard />} />
        <Route path="/settings" element={<Dashboard />} />
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

export default function App() {
  return <AppRoutes />
}