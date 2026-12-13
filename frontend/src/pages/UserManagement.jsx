import { useState, useEffect, useCallback } from 'react'
import { Plus, Search, Loader2, UserPlus, AlertCircle, CheckCircle, Key, RefreshCw } from 'lucide-react'
import { useAuth, api } from '../context/AuthContext'
import { UserTable } from '../components/UserTable'
import { RoleBadge, getRoleHierarchy, canAssignRole } from '../components/RoleBadge'

export function UserManagement() {
  const { user: currentUser, isOrgAdmin } = useAuth()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [message, setMessage] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [resettingPassword, setResettingPassword] = useState(null)
  const [formData, setFormData] = useState({
    email: '',
    full_name: '',
    phone: '',
    role: 'soc_viewer',
    send_invite: false
  })
  const [formErrors, setFormErrors] = useState({})
  const [permittedRoles, setPermittedRoles] = useState([])
  const [tempPassword, setTempPassword] = useState('')

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page,
        per_page: 20,
        ...(search && { search }),
        ...(roleFilter && { role: roleFilter }),
        ...(statusFilter && { status: statusFilter })
      })
      const response = await api.get(`/users?${params}`)
      setUsers(response.data.users)
      setTotalPages(response.data.pagination.pages)
    } catch (err) {
      showMessage('error', 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }, [page, search, roleFilter, statusFilter])

  const fetchPermittedRoles = async () => {
    try {
      const response = await api.get('/users/roles')
      setPermittedRoles(response.data.roles.map(r => r.name))
    } catch (err) {
      console.error('Failed to fetch roles:', err)
    }
  }

  useEffect(() => {
    fetchUsers()
    fetchPermittedRoles()
  }, [fetchUsers])

  const showMessage = (type, text) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 5000)
  }

  const validateForm = () => {
    const errors = {}
    if (!formData.email.trim()) errors.email = 'Email is required'
    else if (!/^[^@]+@[^@]+\.[^@]+$/.test(formData.email)) errors.email = 'Invalid email format'
    if (!formData.full_name.trim()) errors.full_name = 'Full name is required'
    if (!formData.role) errors.role = 'Role is required'
    else if (!permittedRoles.includes(formData.role)) errors.role = 'Cannot assign this role'
    if (!editingUser && !formData.send_invite) {
      // Password will be generated
    }
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) return

    setSaving(true)
    try {
      if (editingUser) {
        await api.patch(`/users/${editingUser.id}`, {
          full_name: formData.full_name,
          phone: formData.phone || null,
          role: formData.role
        })
        showMessage('success', 'User updated successfully')
      } else {
        const response = await api.post('/users', {
          email: formData.email,
          full_name: formData.full_name,
          phone: formData.phone || null,
          role: formData.role,
          send_invite: formData.send_invite
        })
        if (response.data.temp_password) {
          setTempPassword(response.data.temp_password)
          setTimeout(() => setTempPassword(''), 30000)
        }
        showMessage('success', 'User created successfully' + (formData.send_invite ? '. Invitation sent.' : ''))
      }
      closeModal()
      fetchUsers()
    } catch (err) {
      showMessage('error', err.response?.data?.error || 'Operation failed')
    } finally {
      setSaving(false)
    }
  }

  const handleStatusChange = async (targetUser, newStatus) => {
    try {
      await api.patch(`/users/${targetUser.id}/status`, { status: newStatus })
      showMessage('success', `User ${newStatus === 'active' ? 'activated' : 'suspended'}`)
      fetchUsers()
    } catch (err) {
      showMessage('error', err.response?.data?.error || 'Failed to update status')
    }
  }

  const handleResetPassword = async (targetUser) => {
    setResettingPassword(targetUser.id)
    try {
      const response = await api.post(`/users/${targetUser.id}/reset-password`)
      setTempPassword(response.data.temp_password)
      showMessage('success', 'Password reset successfully. Temporary password shown below.')
      setTimeout(() => setTempPassword(''), 30000)
    } catch (err) {
      showMessage('error', err.response?.data?.error || 'Failed to reset password')
    } finally {
      setResettingPassword(null)
    }
  }

  const handleDelete = async (targetUser) => {
    if (!window.confirm(`Are you sure you want to delete "${targetUser.full_name}"? This action cannot be undone.`)) return
    try {
      await api.delete(`/users/${targetUser.id}`)
      showMessage('success', 'User deleted')
      fetchUsers()
    } catch (err) {
      showMessage('error', err.response?.data?.error || 'Failed to delete user')
    }
  }

  const openCreateModal = () => {
    setEditingUser(null)
    setFormData({ email: '', full_name: '', phone: '', role: 'soc_viewer', send_invite: false })
    setFormErrors({})
    setShowModal(true)
  }

  const openEditModal = (targetUser) => {
    setEditingUser(targetUser)
    setFormData({
      email: targetUser.email,
      full_name: targetUser.full_name,
      phone: targetUser.phone || '',
      role: targetUser.roles?.[0] || 'soc_viewer',
      send_invite: false
    })
    setFormErrors({})
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingUser(null)
    setFormData({ email: '', full_name: '', phone: '', role: 'soc_viewer', send_invite: false })
    setFormErrors({})
  }

  const roleOptions = permittedRoles.map(role => {
    const hierarchy = getRoleHierarchy()
    return { value: role, label: role.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()) }
  })

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'active', label: 'Active' },
    { value: 'suspended', label: 'Suspended' },
    { value: 'pending', label: 'Pending' }
  ]

  if (!isOrgAdmin()) {
    return (
      <div className="min-h-screen bg-dark-950 flex items-center justify-center">
        <div className="card p-12 text-center max-w-md">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-dark-100 mb-2">Access Denied</h2>
          <p className="text-dark-400">Only Organisation Administrators can manage users.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-dark-950">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-dark-100">User Management</h1>
            <p className="text-dark-400 mt-1">Manage users within your organisation</p>
          </div>
          <button onClick={openCreateModal} className="btn-primary">
            <UserPlus className="w-4 h-4 mr-2" />
            Invite User
          </button>
        </div>

        {message && (
          <div className={`mb-6 flex items-center gap-3 p-4 rounded-lg ${
            message.type === 'success'
              ? 'bg-green-900/30 border border-green-500/30'
              : 'bg-red-900/30 border border-red-500/30'
          }`}>
            {message.type === 'success' ? <CheckCircle className="w-5 h-5 text-green-400" /> : <AlertCircle className="w-5 h-5 text-red-400" />}
            <span className={`text-sm ${message.type === 'success' ? 'text-green-300' : 'text-red-300'}`}>{message.text}</span>
          </div>
        )}

        {tempPassword && (
          <div className="mb-6 p-4 bg-primary-900/30 border border-primary-500/30 rounded-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Key className="w-5 h-5 text-primary-400" />
                <div>
                  <p className="text-sm text-primary-300">Temporary Password Generated</p>
                  <p className="font-mono text-lg text-primary-100">{tempPassword}</p>
                </div>
              </div>
              <button
                onClick={() => navigator.clipboard.writeText(tempPassword)}
                className="btn-secondary text-sm"
              >
                Copy
              </button>
            </div>
            <p className="text-xs text-primary-400 mt-2">Share this password securely. It will expire in 30 seconds.</p>
          </div>
        )}

        <div className="card p-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-500" />
              <input
                type="text"
                placeholder="Search users..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                className="input pl-10"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => { setRoleFilter(e.target.value); setPage(1) }}
              className="input w-full sm:w-40"
            >
              <option value="">All Roles</option>
              {roleOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
              className="input w-full sm:w-40"
            >
              {statusOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
            <button onClick={fetchUsers} disabled={loading} className="btn-secondary">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <UserTable
          users={users}
          onEdit={openEditModal}
          onStatusChange={handleStatusChange}
          onResetPassword={handleResetPassword}
          onDelete={handleDelete}
          currentUserId={currentUser?.id}
          permittedRoles={permittedRoles}
          loading={loading}
        />

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-6">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="btn-secondary"
            >
              Previous
            </button>
            <span className="text-dark-400">Page {page} of {totalPages}</span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="btn-secondary"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-dark-700 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-dark-100">{editingUser ? 'Edit User' : 'Invite New User'}</h2>
              <button onClick={closeModal} className="btn-ghost">✕</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
              {!editingUser && (
                <div>
                  <label htmlFor="email" className="label">Email</label>
                  <input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    className={`input ${formErrors.email ? 'input-error' : ''}`}
                    placeholder="user@company.com"
                    disabled={saving}
                  />
                  {formErrors.email && <p className="text-red-400 text-sm mt-1">{formErrors.email}</p>}
                </div>
              )}

              <div>
                <label htmlFor="full_name" className="label">Full Name</label>
                <input
                  id="full_name"
                  type="text"
                  value={formData.full_name}
                  onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
                  className={`input ${formErrors.full_name ? 'input-error' : ''}`}
                  placeholder="John Doe"
                  disabled={saving}
                />
                {formErrors.full_name && <p className="text-red-400 text-sm mt-1">{formErrors.full_name}</p>}
              </div>

              <div>
                <label htmlFor="phone" className="label">Phone (Optional)</label>
                <input
                  id="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                  className="input"
                  placeholder="+1 (555) 000-0000"
                  disabled={saving}
                />
              </div>

              <div>
                <label htmlFor="role" className="label">Role</label>
                <select
                  id="role"
                  value={formData.role}
                  onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value }))}
                  className={`input ${formErrors.role ? 'input-error' : ''}`}
                  disabled={saving}
                >
                  {roleOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                {formErrors.role && <p className="text-red-400 text-sm mt-1">{formErrors.role}</p>}
                <p className="text-xs text-dark-500 mt-1">You can only assign roles up to your permission level</p>
              </div>

              {!editingUser && (
                <div className="flex items-center gap-2">
                  <input
                    id="send_invite"
                    type="checkbox"
                    checked={formData.send_invite}
                    onChange={(e) => setFormData(prev => ({ ...prev, send_invite: e.target.checked }))}
                    className="w-4 h-4 rounded border-dark-600 bg-dark-800 text-primary-600 focus:ring-primary-500"
                  />
                  <label htmlFor="send_invite" className="text-sm text-dark-300 cursor-pointer">
                    Send invitation email with temporary password
                  </label>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-dark-700">
                <button type="button" onClick={closeModal} className="btn-secondary" disabled={saving}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : (editingUser ? 'Update' : 'Create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resettingPassword && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md">
            <div className="p-6 border-b border-dark-700">
              <h2 className="text-xl font-semibold text-dark-100">Password Reset</h2>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-dark-300">A temporary password has been generated for the user.</p>
              <div className="bg-dark-800 p-4 rounded-lg font-mono text-lg text-primary-300 break-all">
                {tempPassword}
              </div>
              <button
                onClick={() => navigator.clipboard.writeText(tempPassword)}
                className="btn-secondary w-full"
              >
                Copy Password
              </button>
              <p className="text-xs text-dark-500 text-center">Share this securely. It will auto-clear in 30 seconds.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}