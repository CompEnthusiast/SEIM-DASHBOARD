import { useState, useEffect, useCallback } from 'react'
import { Shield, Plus, Loader2, Sparkles, Trash2, ChevronDown, ChevronUp } from 'lucide-react'
import { api, useAuth } from '../context/AuthContext'

const sevColors = {
  critical: 'badge-danger',
  high: 'bg-orange-900/40 text-orange-300 badge',
  medium: 'badge-warning',
  low: 'badge-primary'
}

export function Incidents() {
  const { isSecurityAnalyst, isOrgAdmin } = useAuth()
  const [incidents, setIncidents] = useState([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', severity: 'high' })
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState(null)

  const notify = (type, text) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 5000)
  }

  const fetchIncidents = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get('/incidents')
      setIncidents(res.data.incidents || [])
    } catch {
      notify('error', 'Failed to load incidents')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchIncidents()
  }, [fetchIncidents])

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) return
    setSubmitting(true)
    try {
      await api.post('/incidents', form)
      setForm({ title: '', description: '', severity: 'high' })
      setShowModal(false)
      notify('success', 'Incident created with AI response playbook')
      fetchIncidents()
    } catch (err) {
      notify('error', err.response?.data?.error || 'Failed to create incident')
    } finally {
      setSubmitting(false)
    }
  }

  const handleStatusChange = async (id, status) => {
    try {
      await api.patch(`/incidents/${id}`, { status })
      fetchIncidents()
    } catch {
      notify('error', 'Failed to update incident status')
    }
  }

  const handleRegeneratePlaybook = async (id) => {
    try {
      await api.post(`/incidents/${id}/playbook`)
      notify('success', 'AI playbook regenerated')
      fetchIncidents()
    } catch {
      notify('error', 'Failed to regenerate playbook')
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this incident?')) return
    try {
      await api.delete(`/incidents/${id}`)
      notify('success', 'Incident deleted')
      fetchIncidents()
    } catch {
      notify('error', 'Failed to delete incident')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="eyebrow block">/ INCIDENT RESPONSE</span>
          <h1 className="font-display text-2xl font-bold uppercase text-white mt-1">Security Incidents</h1>
          <p className="font-mono text-xs text-dark-400 mt-1">Track investigations, containment status, and AI response playbooks</p>
        </div>
        {isSecurityAnalyst() && (
          <button onClick={() => setShowModal(true)} className="btn-primary gap-2 self-start">
            <Plus className="w-4 h-4" />
            New Incident
          </button>
        )}
      </div>

      {message && (
        <div className={`p-3 rounded-sm border font-mono text-xs ${message.type === 'success' ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' : 'bg-red-950/60 border-primary-500/40 text-red-200'}`}>
          {message.text}
        </div>
      )}

      {loading ? (
        <div className="card p-12 text-center"><Loader2 className="w-8 h-8 animate-spin text-primary-400 mx-auto" /></div>
      ) : incidents.length === 0 ? (
        <div className="card p-12 text-center">
          <Shield className="w-12 h-12 text-dark-600 mx-auto mb-3" />
          <p className="text-dark-300 font-medium">No active incidents</p>
          <p className="text-sm text-dark-500 mt-1">Escalate an alert or create an incident manually.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {incidents.map(inc => {
            const isOpen = expandedId === inc.id
            const pb = inc.ai_playbook
            return (
              <div key={inc.id} className="card p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-dark-100">#{inc.id} · {inc.title}</span>
                      <span className={sevColors[inc.severity] || 'badge-gray'}>{inc.severity.toUpperCase()}</span>
                      <span className="badge badge-gray">{inc.alert_count || 0} linked alert(s)</span>
                    </div>
                    <p className="text-xs text-dark-500 mt-1">Created {new Date(inc.created_at).toLocaleString()}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isSecurityAnalyst() && (
                      <>
                        <select
                          value={inc.status}
                          onChange={(e) => handleStatusChange(inc.id, e.target.value)}
                          className="input py-1.5 px-2.5 text-xs w-36"
                        >
                          <option value="open">Open</option>
                          <option value="investigating">Investigating</option>
                          <option value="contained">Contained</option>
                          <option value="resolved">Resolved</option>
                        </select>
                        <button onClick={() => handleRegeneratePlaybook(inc.id)} className="btn-secondary py-1.5 px-2.5 text-xs gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-primary-400" />
                          AI Playbook
                        </button>
                      </>
                    )}
                    <button onClick={() => setExpandedId(isOpen ? null : inc.id)} className="btn-ghost py-1.5 px-2 text-xs gap-1">
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      Details
                    </button>
                    {isOrgAdmin() && (
                      <button onClick={() => handleDelete(inc.id)} className="btn-ghost p-1.5 text-red-400">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {inc.description && <p className="text-sm text-dark-300 whitespace-pre-line">{inc.description}</p>}

                {isOpen && pb && (
                  <div className="mt-3 pt-3 border-t border-dark-700 grid gap-4 md:grid-cols-3 text-xs">
                    <div>
                      <p className="font-semibold text-primary-400 uppercase mb-1.5">Containment</p>
                      <ul className="list-disc pl-4 space-y-1 text-dark-300">
                        {(pb.containment_steps || []).map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-yellow-400 uppercase mb-1.5">Investigation</p>
                      <ul className="list-disc pl-4 space-y-1 text-dark-300">
                        {(pb.investigation_steps || []).map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-green-400 uppercase mb-1.5">Recovery</p>
                      <ul className="list-disc pl-4 space-y-1 text-dark-300">
                        {(pb.recovery_steps || []).map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-lg">
            <div className="p-5 border-b border-dark-700 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-dark-100">Create Security Incident</h2>
              <button onClick={() => setShowModal(false)} className="btn-ghost">✕</button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              <div>
                <label className="label">Incident Title</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
                  className="input"
                  placeholder="Suspected Ransomware Activity on filesrv-02"
                  required
                />
              </div>
              <div>
                <label className="label">Severity</label>
                <select
                  value={form.severity}
                  onChange={(e) => setForm(prev => ({ ...prev, severity: e.target.value }))}
                  className="input"
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label className="label">Description</label>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                  className="input"
                  placeholder="Observed indicators, impacted hosts, and timeline..."
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Incident'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

