import { useState, useEffect } from 'react'
import { Plus, Search, Loader2, Building2, Users, Activity, AlertCircle, CheckCircle } from 'lucide-react'
import { useAuth, api } from '../context/AuthContext'
import { OrganisationCard, OrganisationList } from '../components/OrganisationCard'
import { RoleBadge } from '../components/RoleBadge'

export function OrganisationManagement() {
  const { isSuperAdmin } = useAuth()
  const [organisations, setOrganisations] = useState([])
  const [statsMap, setStatsMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [message, setMessage] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [editingOrg, setEditingOrg] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    logo_url: '',
    admin_email: '',
    admin_name: '',
    admin_password: ''
  })
  const [formErrors, setFormErrors] = useState({})

  const fetchOrganisations = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page,
        per_page: 10,
        ...(search && { search }),
        ...(statusFilter && { status: statusFilter })
      })
      const response = await api.get(`/organisations?${params}`)
      setOrganisations(response.data.organisations)
      setTotalPages(response.data.pagination.pages)

      const stats = {}
      for (const org of response.data.organisations) {
        const statsResponse = await api.get(`/organisations/${org.id}/users`)
        stats[org.id] = {
          total_users: statsResponse.data.pagination.total,
          active_users: statsResponse.data.users.filter(u => u.status === 'active').length
        }
      }
      setStatsMap(stats)
    } catch (err) {
      showMessage('error', 'Failed to load organisations')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOrganisations()
  }, [page, search, statusFilter])

  const showMessage = (type, text) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 5000)
  }

  const validateForm = () => {
    const errors = {}
    if (!formData.name.trim()) errors.name = 'Organisation name is required'
    if (!formData.admin_email.trim()) errors.admin_email = 'Admin email is required'
    else if (!/^[^@]+@[^@]+\.[^@]+$/.test(formData.admin_email)) errors.admin_email = 'Invalid email format'
    if (!formData.admin_name.trim()) errors.admin_name = 'Admin name is required'
    if (!editingOrg && !formData.admin_password) errors.admin_password = 'Admin password is required'
    else if (formData.admin_password && formData.admin_password.length < 8) errors.admin_password = 'Password must be at least 8 characters'
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) return

    setSaving(true)
    try {
      if (editingOrg) {
        await api.patch(`/organisations/${editingOrg.id}`, {
          name: formData.name,
          logo_url: formData.logo_url || null
        })
        showMessage('success', 'Organisation updated successfully')
      } else {
        await api.post('/organisations', formData)
        showMessage('success', 'Organisation created successfully')
      }
      closeModal()
      fetchOrganisations()
    } catch (err) {
      showMessage('error', err.response?.data?.error || 'Operation failed')
    } finally {
      setSaving(false)
    }
  }

  const handleStatusChange = async (orgId, newStatus) => {
    try {
      await api.patch(`/organisations/${orgId}/status`, { status: newStatus })
      showMessage('success', `Organisation ${newStatus === 'active' ? 'activated' : 'suspended'}`)
      fetchOrganisations()
    } catch (err) {
      showMessage('error', err.response?.data?.error || 'Failed to update status')
    }
  }

  const handleDelete = async (org) => {
    if (!window.confirm(`Are you sure you want to delete "${org.name}"? This action cannot be undone.`)) return
    try {
      await api.delete(`/organisations/${org.id}`)
      showMessage('success', 'Organisation deleted')
      fetchOrganisations()
    } catch (err) {
      showMessage('error', err.response?.data?.error || 'Failed to delete organisation')
    }
  }

  const openCreateModal = () => {
    setEditingOrg(null)
    setFormData({ name: '', logo_url: '', admin_email: '', admin_name: '', admin_password: '' })
    setFormErrors({})
    setShowModal(true)
  }

  const openEditModal = (org) => {
    setEditingOrg(org)
    setFormData({ name: org.name, logo_url: org.logo_url || '', admin_email: '', admin_name: '', admin_password: '' })
    setFormErrors({})
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingOrg(null)
    setFormData({ name: '', logo_url: '', admin_email: '', admin_name: '', admin_password: '' })
    setFormErrors({})
  }

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'active', label: 'Active' },
    { value: 'suspended', label: 'Suspended' },
    { value: 'pending', label: 'Pending' }
  ]

  if (!isSuperAdmin()) {
    return (
      <div className="min-h-screen bg-dark-950 flex items-center justify-center">
        <div className="card p-12 text-center max-w-md">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-dark-100 mb-2">Access Denied</h2>
          <p className="text-dark-400">Only Super Administrators can manage organisations.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-dark-950">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-dark-100">Organisation Management</h1>
            <p className="text-dark-400 mt-1">Manage organisations and their administrators</p>
          </div>
          <button onClick={openCreateModal} className="btn-primary">
            <Plus className="w-4 h-4 mr-2" />
            Create Organisation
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

        <div className="card p-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-500" />
              <input
                type="text"
                placeholder="Search organisations..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                className="input pl-10"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
              className="input w-full sm:w-48"
            >
              {statusOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
          </div>
        </div>

        <OrganisationList
          organisations={organisations}
          statsMap={statsMap}
          onEdit={openEditModal}
          onStatusChange={handleStatusChange}
          onDelete={handleDelete}
          emptyMessage="No organisations found"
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
              <h2 className="text-xl font-semibold text-dark-100">{editingOrg ? 'Edit Organisation' : 'Create Organisation'}</h2>
              <button onClick={closeModal} className="btn-ghost">✕</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
              <div>
                <label htmlFor="name" className="label">Organisation Name</label>
                <input
                  id="name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className={`input ${formErrors.name ? 'input-error' : ''}`}
                  placeholder="Acme Corporation"
                  disabled={saving}
                />
                {formErrors.name && <p className="text-red-400 text-sm mt-1">{formErrors.name}</p>}
              </div>

              <div>
                <label htmlFor="logo_url" className="label">Logo URL (Optional)</label>
                <input
                  id="logo_url"
                  type="url"
                  value={formData.logo_url}
                  onChange={(e) => setFormData(prev => ({ ...prev, logo_url: e.target.value }))}
                  className="input"
                  placeholder="https://example.com/logo.png"
                  disabled={saving}
                />
              </div>

              {!editingOrg && (
                <>
                  <div className="pt-4 border-t border-dark-700">
                    <h3 className="text-lg font-medium text-dark-100 mb-4">Initial Admin Account</h3>
                  </div>
                  <div>
                    <label htmlFor="admin_email" className="label">Admin Email</label>
                    <input
                      id="admin_email"
                      type="email"
                      value={formData.admin_email}
                      onChange={(e) => setFormData(prev => ({ ...prev, admin_email: e.target.value }))}
                      className={`input ${formErrors.admin_email ? 'input-error' : ''}`}
                      placeholder="admin@acme.com"
                      disabled={saving}
                    />
                    {formErrors.admin_email && <p className="text-red-400 text-sm mt-1">{formErrors.admin_email}</p>}
                  </div>
                  <div>
                    <label htmlFor="admin_name" className="label">Admin Full Name</label>
                    <input
                      id="admin_name"
                      type="text"
                      value={formData.admin_name}
                      onChange={(e) => setFormData(prev => ({ ...prev, admin_name: e.target.value }))}
                      className={`input ${formErrors.admin_name ? 'input-error' : ''}`}
                      placeholder="John Doe"
                      disabled={saving}
                    />
                    {formErrors.admin_name && <p className="text-red-400 text-sm mt-1">{formErrors.admin_name}</p>}
                  </div>
                  <div>
                    <label htmlFor="admin_password" className="label">Admin Password</label>
                    <input
                      id="admin_password"
                      type="password"
                      value={formData.admin_password}
                      onChange={(e) => setFormData(prev => ({ ...prev, admin_password: e.target.value }))}
                      className={`input ${formErrors.admin_password ? 'input-error' : ''}`}
                      placeholder="••••••••"
                      disabled={saving}
                    />
                    {formErrors.admin_password && <p className="text-red-400 text-sm mt-1">{formErrors.admin_password}</p>}
                    <p className="text-xs text-dark-500 mt-1">Minimum 8 characters</p>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-dark-700">
                <button type="button" onClick={closeModal} className="btn-secondary" disabled={saving}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : (editingOrg ? 'Update' : 'Create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}