import { useState } from 'react'
import { User, Mail, Phone, Calendar, Shield, Building2, Bell, Key, AlertCircle, CheckCircle } from 'lucide-react'
import { useAuth, api } from '../context/AuthContext'
import { ProfileAvatar } from '../components/ProfileAvatar'
import { RoleBadge } from '../components/RoleBadge'
import { EditProfileForm } from '../components/EditProfileForm'
import { ChangePasswordForm } from '../components/ChangePasswordForm'

export function Profile() {
  const { user, updateUser } = useAuth()
  const [activeTab, setActiveTab] = useState('profile')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)
  const [avatarLoading, setAvatarLoading] = useState(false)

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'notifications', label: 'Notifications', icon: Bell }
  ]

  const showMessage = (type, text) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 5000)
  }

  const handleProfileUpdate = async (data) => {
    setSaving(true)
    try {
      const response = await api.patch('/profile', data)
      updateUser(response.data.user)
      showMessage('success', 'Profile updated successfully')
    } catch (err) {
      showMessage('error', err.response?.data?.error || 'Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarUpload = async (formData) => {
    setAvatarLoading(true)
    try {
      const response = await api.post('/profile/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      updateUser(response.data.user)
      showMessage('success', 'Avatar uploaded successfully')
    } catch (err) {
      showMessage('error', err.response?.data?.error || 'Failed to upload avatar')
    } finally {
      setAvatarLoading(false)
    }
  }

  const handleAvatarRemove = async () => {
    setAvatarLoading(true)
    try {
      await api.delete('/profile/avatar')
      updateUser({ ...user, profile_image_url: null })
      showMessage('success', 'Avatar removed successfully')
    } catch (err) {
      showMessage('error', err.response?.data?.error || 'Failed to remove avatar')
    } finally {
      setAvatarLoading(false)
    }
  }

  const handlePasswordChange = async (data) => {
    setSaving(true)
    try {
      await api.post('/auth/change-password', data)
      showMessage('success', 'Password changed successfully')
    } catch (err) {
      showMessage('error', err.response?.data?.error || 'Failed to change password')
    } finally {
      setSaving(false)
    }
  }

  const formatDate = (dateString) => {
    if (!dateString) return 'Unknown'
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  const getAccountStatus = (status) => {
    const configs = {
      active: { label: 'Active', className: 'badge-success', icon: '🟢' },
      suspended: { label: 'Suspended', className: 'badge-warning', icon: '🟡' },
      pending: { label: 'Pending', className: 'badge-gray', icon: '⚪' }
    }
    return configs[status] || configs.pending
  }

  if (!user) return null

  const statusConfig = getAccountStatus(user.status)

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <span className="eyebrow block">/ OPERATOR IDENTITY</span>
        <h1 className="font-display text-2xl font-bold uppercase text-white mt-1">Profile Settings</h1>
        <p className="font-mono text-xs text-dark-400 mt-1">Manage your account credentials, avatar, and notification preferences</p>
      </div>

      {message && (
        <div className={`flex items-center gap-3 p-4 rounded-sm border font-mono text-xs ${
          message.type === 'success'
            ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
            : 'bg-red-950/60 border-primary-500/40 text-red-200'
        }`}>
          {message.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-primary-400 flex-shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <div className="cyber-card overflow-hidden">
        <div className="border-b border-dark-700">
          <nav className="flex overflow-x-auto" aria-label="Profile tabs">
            {tabs.map(tab => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-6 py-4 font-mono text-xs uppercase tracking-wider font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'text-primary-400 border-b-2 border-primary-500 bg-primary-600/10'
                      : 'text-dark-400 hover:text-white'
                  }`}
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`panel-${tab.id}`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="p-6">
            {activeTab === 'profile' && (
              <div id="panel-profile" role="tabpanel">
                <div className="grid gap-8 lg:grid-cols-3">
                  <div className="lg:col-span-1">
                    <div className="card p-6 text-center space-y-4">
                      <ProfileAvatar
                        src={user.profile_image_url}
                        alt={user.full_name}
                        size="2xl"
                        editable
                        onRemove={handleAvatarRemove}
                      />

                      <div>
                        <h2 className="text-xl font-semibold text-dark-100">{user.full_name}</h2>
                        <RoleBadge role={user.roles?.[0] || 'soc_viewer'} size="md" />
                      </div>

                      <div className="pt-4 border-t border-dark-700 space-y-3 text-sm">
                        <div className="flex items-center justify-center gap-2 text-dark-400">
                          <Mail className="w-4 h-4" />
                          <span>{user.email}</span>
                        </div>
                        {user.phone && (
                          <div className="flex items-center justify-center gap-2 text-dark-400">
                            <Phone className="w-4 h-4" />
                            <span>{user.phone}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-center gap-2 text-dark-400">
                          <Building2 className="w-4 h-4" />
                          <span>{user.organisation_name || 'No organisation'}</span>
                        </div>
                        <div className="flex items-center justify-center gap-2 text-dark-400">
                          <Calendar className="w-4 h-4" />
                          <span>Joined {formatDate(user.created_at)}</span>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-dark-700">
                        <span className={statusConfig.className}>
                          {statusConfig.icon} {statusConfig.label}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-6">
                    <section>
                      <h3 className="text-lg font-semibold text-dark-100 mb-4 flex items-center gap-2">
                        <User className="w-5 h-5" />
                        Personal Information
                      </h3>
                      <EditProfileForm
                        user={user}
                        onUpdate={handleProfileUpdate}
                        onAvatarUpload={handleAvatarUpload}
                        onAvatarRemove={handleAvatarRemove}
                        loading={saving || avatarLoading}
                      />
                    </section>

                    <section className="pt-6 border-t border-dark-700">
                      <h3 className="text-lg font-semibold text-dark-100 mb-4 flex items-center gap-2">
                        <Shield className="w-5 h-5" />
                        Account Information
                      </h3>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="card p-4">
                          <p className="text-xs text-dark-500 uppercase tracking-wider mb-1">Account Status</p>
                          <p className="font-medium text-dark-100">{statusConfig.label}</p>
                        </div>
                        <div className="card p-4">
                          <p className="text-xs text-dark-500 uppercase tracking-wider mb-1">Primary Role</p>
                          <RoleBadge role={user.roles?.[0] || 'soc_viewer'} size="md" />
                        </div>
                        <div className="card p-4">
                          <p className="text-xs text-dark-500 uppercase tracking-wider mb-1">Organisation</p>
                          <p className="font-medium text-dark-100">{user.organisation_name || 'Not assigned'}</p>
                        </div>
                        <div className="card p-4">
                          <p className="text-xs text-dark-500 uppercase tracking-wider mb-1">Member Since</p>
                          <p className="font-medium text-dark-100">{formatDate(user.created_at)}</p>
                        </div>
                        {user.last_login && (
                          <div className="card p-4">
                            <p className="text-xs text-dark-500 uppercase tracking-wider mb-1">Last Login</p>
                            <p className="font-medium text-dark-100">{formatDate(user.last_login)}</p>
                          </div>
                        )}
                      </div>
                    </section>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'security' && (
              <div id="panel-security" role="tabpanel" className="space-y-8">
                <section>
                  <h3 className="text-lg font-semibold text-dark-100 mb-4 flex items-center gap-2">
                    <Key className="w-5 h-5" />
                    Change Password
                  </h3>
                  <div className="card p-6 max-w-md">
                    <ChangePasswordForm
                      onSubmit={handlePasswordChange}
                      loading={saving}
                    />
                  </div>
                </section>

                <section className="pt-6 border-t border-dark-700">
                  <h3 className="text-lg font-semibold text-dark-100 mb-4 flex items-center gap-2">
                    <Shield className="w-5 h-5" />
                    Security Settings
                  </h3>
                  <div className="card p-6 space-y-4">
                    <div className="flex items-center justify-between p-4 bg-dark-950 border border-dark-700 rounded-sm">
                      <div>
                        <p className="font-medium text-white">Two-Factor Authentication</p>
                        <p className="font-mono text-xs text-dark-400">Add an extra layer of security to your account</p>
                      </div>
                      <button className="btn-secondary" disabled>
                        Enable 2FA
                      </button>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-dark-950 border border-dark-700 rounded-sm">
                      <div>
                        <p className="font-medium text-white">Session Management</p>
                        <p className="font-mono text-xs text-dark-400">View and manage active sessions</p>
                      </div>
                      <button className="btn-secondary">View Sessions</button>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-dark-950 border border-dark-700 rounded-sm">
                      <div>
                        <p className="font-medium text-white">API Keys</p>
                        <p className="font-mono text-xs text-dark-400">Manage API access tokens</p>
                      </div>
                      <button className="btn-secondary">Manage Keys</button>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div id="panel-notifications" role="tabpanel" className="space-y-6">
                <section>
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <Bell className="w-5 h-5 text-primary-400" />
                    Notification Preferences
                  </h3>
                  <div className="card p-6 space-y-4">
                    {[
                      { id: 'email_alerts', label: 'Email Alerts', desc: 'Receive critical alerts via email' },
                      { id: 'weekly_reports', label: 'Weekly Reports', desc: 'Get weekly security summary reports' },
                      { id: 'incident_updates', label: 'Incident Updates', desc: 'Notifications for assigned incidents' },
                      { id: 'system_maintenance', label: 'System Maintenance', desc: 'Scheduled maintenance notifications' }
                    ].map(item => (
                      <div key={item.id} className="flex items-center justify-between p-4 bg-dark-950 border border-dark-700 rounded-sm">
                        <div>
                          <p className="font-medium text-white">{item.label}</p>
                          <p className="font-mono text-xs text-dark-400">{item.desc}</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" defaultChecked className="sr-only peer" />
                          <div className="w-11 h-6 bg-dark-700 border border-dark-600 rounded-sm peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-sm after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                        </label>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </div>
      </div>
    </div>
  )
}