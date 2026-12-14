import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Shield, AlertTriangle, Bell, Activity, TrendingUp, Users, Settings as SettingsIcon, ChevronDown, LogOut, User, Menu, X, Brain, Database } from 'lucide-react'
import { useAuth, api } from '../context/AuthContext'
import { ProfileAvatar } from '../components/ProfileAvatar'
import { RoleBadge } from '../components/RoleBadge'
import { BrandLogo } from '../components/BrandLogo'
import { BRAND_ATTRIBUTION } from '../utils/branding'
import { ProtectedRoute } from '../components/ProtectedRoute'
import { Alerts } from './Alerts'
import { Incidents } from './Incidents'
import { ThreatIntel } from './ThreatIntel'
import { Reports } from './Reports'
import { Settings } from './Settings'
import { AIAnalyzer } from './AIAnalyzer'

const navItems = [
  { path: '/dashboard', label: 'Dashboard', icon: Activity, roles: ['soc_viewer', 'security_analyst', 'org_admin', 'super_admin'] },
  { path: '/ai-analyzer', label: 'AI Analyzer & Train', icon: Brain, roles: ['soc_viewer', 'security_analyst', 'org_admin', 'super_admin'] },
  { path: '/alerts', label: 'Alerts', icon: AlertTriangle, roles: ['soc_viewer', 'security_analyst', 'org_admin', 'super_admin'] },
  { path: '/incidents', label: 'Incidents', icon: Shield, roles: ['soc_viewer', 'security_analyst', 'org_admin', 'super_admin'] },
  { path: '/threat-intel', label: 'Threat Intel', icon: TrendingUp, roles: ['security_analyst', 'org_admin', 'super_admin'] },
  { path: '/reports', label: 'Reports', icon: Bell, roles: ['soc_viewer', 'security_analyst', 'org_admin', 'super_admin'] },
  { path: '/users', label: 'User Management', icon: Users, roles: ['org_admin', 'super_admin'] },
  { path: '/organisations', label: 'Organisations', icon: Shield, roles: ['super_admin'] },
  { path: '/settings', label: 'Settings', icon: SettingsIcon, roles: ['org_admin', 'super_admin'] }
]

export function DashboardLayout({ children }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [health, setHealth] = useState(null)

  useEffect(() => {
    api.get('/health')
      .then(res => setHealth(res.data))
      .catch(() => {})
  }, [])

  const filteredNavItems = navItems.filter(item =>
    item.roles.some(role => user?.roles?.includes(role))
  )

  const handleLogout = async () => {
    setProfileMenuOpen(false)
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-dark-950 flex">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-dark-900 border-r border-dark-700 transform transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex flex-col h-full">
          <div className="p-4 border-b border-dark-700 flex items-center justify-between">
            <Link to="/dashboard">
              <BrandLogo size="sm" showSubtext subtext="CYBER DEFENSE" />
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden btn-ghost p-2"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto scrollbar-thin" aria-label="Main navigation">
            {filteredNavItems.map(item => {
              const Icon = item.icon
              const isActive = location.pathname === item.path
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-sm font-mono text-xs uppercase tracking-wider transition-colors ${
                    isActive
                      ? 'bg-primary-600/15 text-primary-400 border-l-2 border-primary-500'
                      : 'text-dark-300 hover:bg-dark-800 hover:text-white border-l-2 border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <div className="p-4 border-t border-dark-700 space-y-3">
            {health?.mongodb && (
              <div className="px-2.5 py-2 bg-dark-950 border border-dark-700 rounded-sm flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase text-dark-400 flex items-center gap-1.5">
                  <Database className="w-3 h-3 text-primary-400" />
                  MongoDB
                </span>
                <span className={`font-mono text-[10px] uppercase ${health.mongodb.connected ? 'text-emerald-400' : 'text-red-400'}`}>
                  {health.mongodb.connected ? 'ONLINE' : 'OFFLINE'}
                </span>
              </div>
            )}

            <Link to="/profile" className="flex items-center gap-3 px-2 py-1.5 rounded-sm hover:bg-dark-800 transition-colors">
              <ProfileAvatar
                src={user?.profile_image_url}
                alt={user?.full_name}
                size="sm"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-dark-100 truncate">{user?.full_name}</p>
                <p className="font-mono text-[10px] uppercase text-dark-400 truncate">{user?.organisation_name}</p>
              </div>
            </Link>

            <div
              className="pt-2 border-t border-dark-800 flex items-center justify-between text-[9px] font-mono uppercase tracking-wider text-dark-500"
              title={`${BRAND_ATTRIBUTION.copyright} · ${BRAND_ATTRIBUTION.email}`}
            >
              <span className="truncate">© 2026 {BRAND_ATTRIBUTION.author}</span>
              <span className="text-primary-500/80">{BRAND_ATTRIBUTION.sha256.slice(0, 8)}</span>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col lg:pl-64">
        <header className="sticky top-0 z-30 bg-dark-900/85 backdrop-blur-sm border-b border-dark-700">
          <div className="flex items-center justify-between h-16 px-4 lg:px-6">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden btn-ghost p-2"
                aria-label="Open sidebar"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="hidden sm:block">
                <span className="eyebrow block leading-none">/ ACTIVE MODULE</span>
                <h1 className="font-display text-lg font-bold uppercase tracking-wide text-white mt-0.5">
                  {filteredNavItems.find(item => location.pathname === item.path)?.label || 'AI-SIEM'}
                </h1>
              </div>
            </div>

            <div className="relative">
              <button
                onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                className="flex items-center gap-2 p-1.5 rounded-sm hover:bg-dark-800 transition-colors"
                aria-expanded={profileMenuOpen}
                aria-haspopup="true"
              >
                <ProfileAvatar
                  src={user?.profile_image_url}
                  alt={user?.full_name}
                  size="sm"
                />
                <span className="hidden md:block font-mono text-xs uppercase text-dark-100">{user?.full_name}</span>
                <ChevronDown className="w-4 h-4 text-dark-400" />
              </button>

              {profileMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setProfileMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2 w-56 card shadow-lg border-dark-600 py-1 z-50">
                    <Link
                      to="/profile"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2 font-mono text-xs uppercase text-dark-300 hover:bg-dark-800"
                    >
                      <User className="w-4 h-4" />
                      Profile
                    </Link>
                    <hr className="my-1 border-dark-700" />
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-3 w-full px-4 py-2 font-mono text-xs uppercase text-primary-400 hover:bg-primary-900/20 text-left"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          {children}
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
  )
}

function DashboardHome() {
  const { user, isSuperAdmin } = useAuth()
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

  const metrics = stats?.metrics || {}
  const recentAlerts = stats?.recent_alerts || []

  const statCards = [
    { label: 'Active Alerts', value: loading ? '—' : String(metrics.active_alerts ?? 0), icon: AlertTriangle, color: 'text-amber-400' },
    { label: 'Open Incidents', value: loading ? '—' : String(metrics.open_incidents ?? 0), icon: Shield, color: 'text-primary-400' },
    { label: 'Security Score', value: loading ? '—' : `${metrics.security_score ?? 100}%`, icon: TrendingUp, color: 'text-emerald-400' },
    { label: 'SOC Operators', value: loading ? '—' : String(metrics.total_users ?? 0), icon: Users, color: 'text-dark-200' }
  ]

  return (
    <div className="space-y-6">
      {/* Quantra-style Crimson Ember Banner */}
      <div className="cyber-hero border border-dark-700 p-6 sm:p-8 relative">
        <div className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-primary-500" />
        <div className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-primary-500" />
        <div className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-primary-500" />
        <div className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-primary-500" />

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="eyebrow mb-2">/ BUILT TO SECURE YOUR DIGITAL WORLD</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase text-white">
              SOC COMMAND &amp; THREAT INTELLIGENCE
            </h1>
            <p className="font-mono text-xs text-dark-300 mt-1.5">
              OPERATOR: {user?.full_name?.toUpperCase()} · ORG: {user?.organisation_name?.toUpperCase()}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <RoleBadge role={user?.roles?.[0] || 'soc_viewer'} size="md" />
            <Link to="/ai-analyzer" className="btn-primary py-2.5 px-4">
              OPEN AI ANALYZER
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, i) => (
          <div key={i} className="cyber-card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-dark-400">{stat.label}</p>
                <p className="font-display text-3xl font-bold text-white mt-1.5">{stat.value}</p>
              </div>
              <div className={`p-3 rounded-sm bg-dark-950 border border-dark-700 ${stat.color}`}>
                <stat.icon className="w-5 h-5" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="cyber-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="eyebrow block">/ TELEMETRY FEED</span>
              <h2 className="font-display text-lg font-bold uppercase text-white mt-0.5">Recent Alerts</h2>
            </div>
            <Link to="/alerts" className="font-mono text-xs uppercase text-primary-400 hover:text-primary-300">View all →</Link>
          </div>
          {recentAlerts.length === 0 ? (
            <div className="text-center py-8 text-dark-400">
              <AlertTriangle className="w-10 h-10 mx-auto mb-3 text-dark-600" />
              <p className="font-mono text-xs uppercase">No recent alerts</p>
              <p className="text-xs text-dark-500 mt-1">Run AI Analyzer or simulate attack logs in Alerts</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentAlerts.map(a => (
                <div key={a.id} className="p-3 rounded-sm bg-dark-950 border border-dark-700 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{a.rule_name}</p>
                    <p className="font-mono text-xs text-dark-400 truncate">{a.source_ip || a.source} · Risk {a.risk_score}/100</p>
                  </div>
                  <span className={`badge flex-shrink-0 ${a.severity === 'critical' ? 'badge-danger' : a.severity === 'high' ? 'badge-warning' : 'badge-primary'}`}>
                    {a.severity}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="cyber-card p-6">
          <span className="eyebrow block">/ CORE MODULES</span>
          <h2 className="font-display text-lg font-bold uppercase text-white mt-0.5 mb-4">Quick Actions</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link to="/ai-analyzer" className="btn-secondary w-full justify-start gap-3 p-4 hover:border-primary-500 transition-colors">
              <Brain className="w-4 h-4 text-primary-400" />
              <span>AI Log Analyzer</span>
            </Link>
            <Link to="/alerts" className="btn-secondary w-full justify-start gap-3 p-4 hover:border-primary-500 transition-colors">
              <Shield className="w-4 h-4 text-primary-400" />
              <span>Investigate Alerts</span>
            </Link>
            <Link to="/incidents" className="btn-secondary w-full justify-start gap-3 p-4 hover:border-primary-500 transition-colors">
              <Activity className="w-4 h-4 text-primary-400" />
              <span>View Incidents</span>
            </Link>
            <Link to="/reports" className="btn-secondary w-full justify-start gap-3 p-4 hover:border-primary-500 transition-colors">
              <Bell className="w-4 h-4 text-primary-400" />
              <span>Generate Report</span>
            </Link>
          </div>
        </div>
      </div>

      {isSuperAdmin() && stats?.platform && (
        <div className="cyber-card p-6">
          <span className="eyebrow block">/ GLOBAL OVERVIEW</span>
          <h2 className="font-display text-lg font-bold uppercase text-white mt-0.5 mb-4">Platform Statistics</h2>
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="bg-dark-950 border border-dark-700 p-4 rounded-sm">
              <p className="font-mono text-[11px] uppercase text-dark-400">Total Organisations</p>
              <p className="font-display text-2xl font-bold text-white mt-1">{stats.platform.total_organisations}</p>
            </div>
            <div className="bg-dark-950 border border-dark-700 p-4 rounded-sm">
              <p className="font-mono text-[11px] uppercase text-dark-400">Active Organisations</p>
              <p className="font-display text-2xl font-bold text-white mt-1">{stats.platform.active_organisations}</p>
            </div>
            <div className="bg-dark-950 border border-dark-700 p-4 rounded-sm">
              <p className="font-mono text-[11px] uppercase text-dark-400">Platform Alerts</p>
              <p className="font-display text-2xl font-bold text-white mt-1">{stats.platform.total_alerts}</p>
            </div>
            <div className="bg-dark-950 border border-dark-700 p-4 rounded-sm">
              <p className="font-mono text-[11px] uppercase text-dark-400">Platform Incidents</p>
              <p className="font-display text-2xl font-bold text-white mt-1">{stats.platform.total_incidents}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function Dashboard() {
  return (
    <ProtectedRoute>
      <DashboardLayout>
        <DashboardHome />
      </DashboardLayout>
    </ProtectedRoute>
  )
}

export function AIAnalyzerPage() {
  return (
    <ProtectedRoute>
      <DashboardLayout>
        <AIAnalyzer />
      </DashboardLayout>
    </ProtectedRoute>
  )
}

export function AlertsPage() {
  return (
    <ProtectedRoute>
      <DashboardLayout>
        <Alerts />
      </DashboardLayout>
    </ProtectedRoute>
  )
}

export function IncidentsPage() {
  return (
    <ProtectedRoute>
      <DashboardLayout>
        <Incidents />
      </DashboardLayout>
    </ProtectedRoute>
  )
}

export function ThreatIntelPage() {
  return (
    <ProtectedRoute requiredRoles={['security_analyst', 'org_admin', 'super_admin']}>
      <DashboardLayout>
        <ThreatIntel />
      </DashboardLayout>
    </ProtectedRoute>
  )
}

export function ReportsPage() {
  return (
    <ProtectedRoute>
      <DashboardLayout>
        <Reports />
      </DashboardLayout>
    </ProtectedRoute>
  )
}

export function SettingsPage() {
  return (
    <ProtectedRoute requiredRoles={['org_admin', 'super_admin']}>
      <DashboardLayout>
        <Settings />
      </DashboardLayout>
    </ProtectedRoute>
  )
}
