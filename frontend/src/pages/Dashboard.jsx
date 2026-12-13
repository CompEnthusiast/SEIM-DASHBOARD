import { useState, useEffect } from 'react'
import { Shield, AlertTriangle, Bell, Activity, TrendingUp, Users, Loader2, Settings, ChevronDown, LogOut, User, Menu, X } from 'lucide-react'
import { useAuth, api } from '../context/AuthContext'
import { ProfileAvatar } from '../components/ProfileAvatar'
import { RoleBadge } from '../components/RoleBadge'
import { ProtectedRoute } from '../components/ProtectedRoute'

export function Dashboard() {
  const { user, logout, isSuperAdmin, isOrgAdmin, isSecurityAnalyst } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await api.get('/dashboard/stats')
        setStats(response.data)
      } catch (err) {
        console.error('Failed to fetch stats:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchStats()
  }, [])

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: Activity, roles: ['soc_viewer', 'security_analyst', 'org_admin', 'super_admin'] },
    { path: '/alerts', label: 'Alerts', icon: AlertTriangle, roles: ['soc_viewer', 'security_analyst', 'org_admin', 'super_admin'] },
    { path: '/incidents', label: 'Incidents', icon: Shield, roles: ['soc_viewer', 'security_analyst', 'org_admin', 'super_admin'] },
    { path: '/threat-intel', label: 'Threat Intel', icon: TrendingUp, roles: ['security_analyst', 'org_admin', 'super_admin'] },
    { path: '/reports', label: 'Reports', icon: Bell, roles: ['soc_viewer', 'security_analyst', 'org_admin', 'super_admin'] },
    { path: '/users', label: 'User Management', icon: Users, roles: ['org_admin', 'super_admin'] },
    { path: '/organisations', label: 'Organisations', icon: Shield, roles: ['super_admin'] },
    { path: '/settings', label: 'Settings', icon: Settings, roles: ['org_admin', 'super_admin'] }
  ]

  const filteredNavItems = navItems.filter(item =>
    item.roles.some(role =>
      user?.roles?.includes(role)
    )
  )

  const handleLogout = async () => {
    await logout()
    setProfileMenuOpen(false)
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-dark-950 flex">
        <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-dark-900 border-r border-dark-700 transform transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="flex flex-col h-full">
            <div className="p-4 border-b border-dark-700 flex items-center justify-between">
              <Link to="/dashboard" className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-600 flex items-center justify-center">
                  <Shield className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-dark-100">AI-SIEM</h1>
                  <p className="text-xs text-dark-500">Security Operations</p>
                </div>
              </Link>
              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden btn-ghost p-2"
                aria-label="Close sidebar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 p-4 space-y-1 overflow-y-auto" role="navigation" aria-label="Main navigation">
              {filteredNavItems.map(item => {
                const Icon = item.icon
                const isActive = window.location.pathname === item.path
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-primary-600/20 text-primary-400'
                        : 'text-dark-300 hover:bg-dark-800 hover:text-dark-100'
                    }`}
                  >
                    <Icon className="w-5 h-5 flex-shrink-0" />
                    {item.label}
                  </Link>
                )
              })}
            </nav>

            <div className="p-4 border-t border-dark-700">
              <div className="flex items-center gap-3 px-3 py-2">
                <ProfileAvatar
                  src={user?.profile_image_url}
                  alt={user?.full_name}
                  size="sm"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-dark-100 truncate">{user?.full_name}</p>
                  <p className="text-xs text-dark-500 truncate">{user?.organisation_name}</p>
                </div>
                <RoleBadge role={user?.roles?.[0] || 'soc_viewer'} size="sm" />
              </div>
            </div>
          </div>
        </aside>

        <div className="flex-1 flex flex-col lg:pl-64">
          <header className="sticky top-0 z-30 bg-dark-900/80 backdrop-blur-sm border-b border-dark-700">
            <div className="flex items-center justify-between h-16 px-4 lg:px-6">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden btn-ghost p-2"
                  aria-label="Open sidebar"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <h1 className="text-xl font-semibold text-dark-100 hidden sm:block">
                  {filteredNavItems.find(item => window.location.pathname === item.path)?.label || 'Dashboard'}
                </h1>
              </div>

              <div className="flex items-center gap-4">
                <div className="relative">
                  <button
                    onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                    className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-dark-800 transition-colors"
                    aria-expanded={profileMenuOpen}
                    aria-haspopup="true"
                  >
                    <ProfileAvatar
                      src={user?.profile_image_url}
                      alt={user?.full_name}
                      size="sm"
                    />
                    <span className="hidden md:block text-sm font-medium text-dark-100">{user?.full_name}</span>
                    <ChevronDown className="w-4 h-4 text-dark-400" />
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute right-0 mt-2 w-56 card shadow-lg border-dark-600 py-1 z-50">
                      <Link
                        to="/profile"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2 text-sm text-dark-300 hover:bg-dark-800"
                      >
                        <User className="w-4 h-4" />
                        Profile
                      </Link>
                      <hr className="my-1 border-dark-700" />
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 w-full px-4 py-2 text-sm text-red-400 hover:bg-red-900/20 text-left"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  )}

                  <div
                    className="fixed inset-0 z-40 lg:hidden"
                    onClick={() => setProfileMenuOpen(false)}
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 p-4 lg:p-6">
            {window.location.pathname === '/dashboard' && (
              <DashboardContent user={user} stats={stats} loading={loading} isSuperAdmin={isSuperAdmin} />
            )}
            {window.location.pathname === '/profile' && <ProfilePage />}
            {window.location.pathname === '/organisations' && <OrganisationManagementPage />}
            {window.location.pathname === '/users' && <UserManagementPage />}
            {window.location.pathname === '/alerts' && <PlaceholderPage title="Alerts" icon={AlertTriangle} />}
            {window.location.pathname === '/incidents' && <PlaceholderPage title="Incidents" icon={Shield} />}
            {window.location.pathname === '/threat-intel' && <PlaceholderPage title="Threat Intelligence" icon={TrendingUp} />}
            {window.location.pathname === '/reports' && <PlaceholderPage title="Reports" icon={Bell} />}
            {window.location.pathname === '/settings' && <PlaceholderPage title="Settings" icon={Settings} />}
          </main>
        </div>

        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}
      </div>
    </ProtectedRoute>
  )
}

function DashboardContent({ user, stats, loading, isSuperAdmin }) {
  const statCards = [
    { label: 'Total Users', value: stats?.user?.organisation_id ? '—' : '—', icon: Users, color: 'text-blue-400' },
    { label: 'Active Alerts', value: '0', icon: AlertTriangle, color: 'text-yellow-400' },
    { label: 'Open Incidents', value: '0', icon: Shield, color: 'text-red-400' },
    { label: 'Security Score', value: '94%', icon: TrendingUp, color: 'text-green-400' }
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-dark-100">SOC Dashboard</h1>
          <p className="text-dark-400">Welcome back, {user?.full_name}</p>
        </div>
        <div className="flex items-center gap-2">
          <RoleBadge role={user?.roles?.[0] || 'soc_viewer'} size="md" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, i) => (
          <div key={i} className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-dark-400">{stat.label}</p>
                <p className="text-2xl font-bold text-dark-100 mt-1">{loading ? '—' : stat.value}</p>
              </div>
              <div className={`p-3 rounded-xl bg-dark-800 ${stat.color}`}>
                <stat.icon className="w-6 h-6" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-dark-100 mb-4">Recent Alerts</h2>
          <div className="text-center py-8 text-dark-400">
            <AlertTriangle className="w-12 h-12 mx-auto mb-4 text-dark-600" />
            <p>No recent alerts</p>
            <p className="text-sm mt-1">Alerts from Wazuh integration will appear here</p>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="text-lg font-semibold text-dark-100 mb-4">Quick Actions</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <button className="btn-secondary w-full justify-start gap-3 p-4 hover:border-primary-500 transition-colors">
              <Shield className="w-5 h-5" />
              <span>Investigate Alerts</span>
            </button>
            <button className="btn-secondary w-full justify-start gap-3 p-4 hover:border-primary-500 transition-colors">
              <Activity className="w-5 h-5" />
              <span>View Incidents</span>
            </button>
            <button className="btn-secondary w-full justify-start gap-3 p-4 hover:border-primary-500 transition-colors">
              <TrendingUp className="w-5 h-5" />
              <span>Threat Intelligence</span>
            </button>
            <button className="btn-secondary w-full justify-start gap-3 p-4 hover:border-primary-500 transition-colors">
              <Bell className="w-5 h-5" />
              <span>Generate Report</span>
            </button>
          </div>
        </div>
      </div>

      {isSuperAdmin && (
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-dark-100 mb-4">Platform Statistics</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="bg-dark-800 p-4 rounded-lg">
              <p className="text-sm text-dark-400">Total Organisations</p>
              <p className="text-2xl font-bold text-dark-100">{stats?.platform?.total_organisations || 0}</p>
            </div>
            <div className="bg-dark-800 p-4 rounded-lg">
              <p className="text-sm text-dark-400">Active Organisations</p>
              <p className="text-2xl font-bold text-dark-100">{stats?.platform?.active_organisations || 0}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ProfilePage() {
  return <div>Profile page - use Profile.jsx component</div>
}

function OrganisationManagementPage() {
  return <div>Organisation Management - use OrganisationManagement.jsx component</div>
}

function UserManagementPage() {
  return <div>User Management - use UserManagement.jsx component</div>
}

function PlaceholderPage({ title, icon: Icon }) {
  return (
    <div className="card p-12 text-center">
      <Icon className="w-16 h-16 text-dark-600 mx-auto mb-4" />
      <h2 className="text-xl font-semibold text-dark-100 mb-2">{title}</h2>
      <p className="text-dark-400">{title} page - to be implemented</p>
    </div>
  )
}

import { Link } from 'react-router-dom'