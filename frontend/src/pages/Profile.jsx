import { useState, useEffect } from 'react'
import { User, Mail, Phone, Calendar, Shield, Building2, Camera, Bell, Key, Loader2, Save, AlertCircle, CheckCircle } from 'lucide-react'
import { useAuth, api } from '../context/AuthContext'
import { ProfileAvatar } from '../components/ProfileAvatar'
import { RoleBadge } from '../components/RoleBadge'
import { EditProfileForm } from '../components/EditProfileForm'
import { ChangePasswordForm } from '../components/ChangePasswordForm'

export function Profile() {
  const { user, updateUser, fetchUser } = useAuth()
  const [activeTab, setActiveTab] = useState('profile')
  const [loading, setLoading] = useState(false)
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
    <div className="min-h-screen bg-dark-950">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-dark-100">Profile Settings</h1>
          <p className="text-dark-400 mt-1">Manage your account settings and preferences</p>
        </div>

        {message && (
          <div className={`mb-6 flex items-center gap-3 p-4 rounded-lg ${
            message.type === 'success'
              ? 'bg-green-900/30 border border-green-500/30'
              : 'bg-red-900/30 border border-red-500/30'
          }`}>
            {message.type === 'success' ? (
              <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
            )}
            <span className={`text-sm ${message.type === 'success' ? 'text-green-300' : 'text-red-300'}`}>
              {message.text}
            </span>
          </div>
        )}

        <div className="card overflow-hidden">
          <div className="border-b border-dark-700">
            <nav className="flex overflow-x-auto" aria-label="Profile tabs">
              {tabs.map(tab => {
                const Icon = tab.icon
                const isActive = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'text-primary-400 border-b-2 border-primary-500'
                        : 'text-dark-400 hover:text-dark-200'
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
                    <div className="flex items-center justify-between p-4 bg-dark-800 rounded-lg">
                      <div>
                        <p className="font-medium text-dark-100">Two-Factor Authentication</p>
                        <p className="text-sm text-dark-400">Add an extra layer of security to your account</p>
                      </div>
                      <button className="btn-secondary" disabled>
                        Enable 2FA
                      </button>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-dark-800 rounded-lg">
                      <div>
                        <p className="font-medium text-dark-100">Session Management</p>
                        <p className="text-sm text-dark-400">View and manage active sessions</p>
                      </div>
                      <button className="btn-secondary">View Sessions</button>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-dark-800 rounded-lg">
                      <div>
                        <p className="font-medium text-dark-100">API Keys</p>
                        <p className="text-sm text-dark-400">Manage API access tokens</p>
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
                  <h3 className="text-lg font-semibold text-dark-100 mb-4 flex items-center gap-2">
                    <Bell className="w-5 h-5" />
                    Notification Preferences
                  </h3>
                  <div className="card p-6 space-y-4">
                    {[
                      { id: 'email_alerts', label: 'Email Alerts', desc: 'Receive critical alerts via email' },
                      { id: 'weekly_reports', label: 'Weekly Reports', desc: 'Get weekly security summary reports' },
                      { id: 'incident_updates', label: 'Incident Updates', desc: 'Notifications for assigned incidents' },
                      { id: 'system_maintenance', label: 'System Maintenance', desc: 'Scheduled maintenance notifications' }
                    ].map(item => (
                      <div key={item.id} className="flex items-center justify-between p-4 bg-dark-800 rounded-lg">
                        <div>
                          <p className="font-medium text-dark-100">{item.label}</p>
                          <p className="text-sm text-dark-400">{item.desc}</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" defaultChecked className="sr-only peer" />
                          <div className="w-11 h-6 bg-dark-600 peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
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
    </div>
  )
}