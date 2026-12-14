import { useState, useEffect, useCallback, useRef } from 'react'
import { AlertTriangle, Search, Plus, Sparkles, ArrowUpRight, Trash2, Loader2, Brain, ShieldAlert, Upload, X } from 'lucide-react'
import { api, useAuth } from '../context/AuthContext'

const severityBadges = {
  critical: 'badge-danger',
  high: 'badge-warning',
  medium: 'badge-primary',
  low: 'badge-gray',
  info: 'badge-gray'
}

const KNOWN_CATEGORIES = [
  'injection',
  'execution',
  'credential_access',
  'privilege_escalation',
  'impact',
  'discovery',
  'reconnaissance',
  'exfiltration',
  'anomaly',
  'normal'
]

const formatCategory = (cat) => (cat || 'anomaly').replace(/_/g, ' ')

export function Alerts() {
  const { isSecurityAnalyst, isOrgAdmin } = useAuth()
  const [alerts, setAlerts] = useState([])
  const [facets, setFacets] = useState({ categories: [], sources: [], severity_counts: {}, status_counts: {}, category_counts: {} })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [severityFilter, setSeverityFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [sourceFilter, setSourceFilter] = useState('')
  const [minRiskFilter, setMinRiskFilter] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [rawLog, setRawLog] = useState('')
  const [source, setSource] = useState('firewall')
  const [submitting, setSubmitting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [message, setMessage] = useState(null)
  const fileInputRef = useRef(null)

  const notify = (type, text) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 6000)
  }

  const fetchAlerts = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        per_page: 50,
        ...(search && { search }),
        ...(severityFilter && { severity: severityFilter }),
        ...(statusFilter && { status: statusFilter }),
        ...(categoryFilter && { category: categoryFilter }),
        ...(sourceFilter && { source: sourceFilter }),
        ...(minRiskFilter && { min_risk: minRiskFilter })
      })
      const res = await api.get(`/alerts?${params}`)
      setAlerts(res.data.alerts || [])
      if (res.data.facets) {
        setFacets(res.data.facets)
      }
    } catch {
      notify('error', 'Failed to load alerts')
    } finally {
      setLoading(false)
    }
  }, [search, severityFilter, statusFilter, categoryFilter, sourceFilter, minRiskFilter])

  useEffect(() => {
    fetchAlerts()
  }, [fetchAlerts])

  const clearFilters = () => {
    setSearch('')
    setSeverityFilter('')
    setStatusFilter('')
    setCategoryFilter('')
    setSourceFilter('')
    setMinRiskFilter('')
  }

  const hasActiveFilters = Boolean(search || severityFilter || statusFilter || categoryFilter || sourceFilter || minRiskFilter)

  const handleSeedDemo = async () => {
    setSubmitting(true)
    try {
      const res = await api.post('/alerts/seed-demo')
      notify('success', res.data.message)
      fetchAlerts()
    } catch (err) {
      notify('error', err.response?.data?.error || 'Failed to simulate alerts')
    } finally {
      setSubmitting(false)
    }
  }

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('create_alerts', isSecurityAnalyst() ? 'true' : 'false')
      const res = await api.post('/ai/upload-logs', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      const createdCount = res.data.created_alert_ids?.length || 0
      notify(
        'success',
        `Scanned ${res.data.total_logs} log(s) from "${file.name}": ${res.data.threats_detected} threat(s) found, ${createdCount} alert(s) created.`
      )
      fetchAlerts()
    } catch (err) {
      notify('error', err.response?.data?.error || 'Failed to upload and scan log file')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleIngest = async (e) => {
    e.preventDefault()
    if (!rawLog.trim()) return
    setSubmitting(true)
    try {
      await api.post('/alerts', { raw_log: rawLog, source })
      setRawLog('')
      setShowModal(false)
      notify('success', 'Log analyzed and alert created')
      fetchAlerts()
    } catch (err) {
      notify('error', err.response?.data?.error || 'Failed to ingest log')
    } finally {
      setSubmitting(false)
    }
  }

  const handleStatusChange = async (alertId, status) => {
    setBusyId(alertId)
    try {
      await api.patch(`/alerts/${alertId}`, { status })
      fetchAlerts()
    } catch {
      notify('error', 'Failed to update alert status')
    } finally {
      setBusyId(null)
    }
  }

  const handleTriage = async (alertId) => {
    setBusyId(alertId)
    try {
      await api.post(`/alerts/${alertId}/triage`)
      notify('success', 'AI triage refreshed')
      fetchAlerts()
    } catch {
      notify('error', 'AI triage failed')
    } finally {
      setBusyId(null)
    }
  }

  const handleEscalate = async (alertId) => {
    setBusyId(alertId)
    try {
      await api.post(`/alerts/${alertId}/escalate`)
      notify('success', 'Alert escalated to incident with AI playbook')
      fetchAlerts()
    } catch {
      notify('error', 'Failed to escalate alert')
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (alertId) => {
    if (!window.confirm('Delete this alert?')) return
    setBusyId(alertId)
    try {
      await api.delete(`/alerts/${alertId}`)
      notify('success', 'Alert deleted')
      fetchAlerts()
    } catch {
      notify('error', 'Failed to delete alert')
    } finally {
      setBusyId(null)
    }
  }

  const availableCategories = Array.from(new Set([...(facets.categories || []), ...KNOWN_CATEGORIES]))

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="eyebrow block">/ THREAT DETECTION QUEUE</span>
          <h1 className="font-display text-2xl font-bold uppercase text-white mt-1">Security Alerts</h1>
          <p className="font-mono text-xs text-dark-400 mt-1">Upload log files, inspect AI threat detections, and filter by alert type</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".log,.txt,.json,.jsonl,.ndjson,.csv"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-secondary gap-2"
            disabled={uploading}
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin text-primary-400" /> : <Upload className="w-4 h-4 text-primary-400" />}
            {uploading ? 'Scanning File...' : 'Upload Log File'}
          </button>

          {isSecurityAnalyst() && (
            <>
              <button onClick={handleSeedDemo} className="btn-secondary gap-2" disabled={submitting}>
                <Sparkles className="w-4 h-4 text-primary-400" />
                Simulate Logs
              </button>
              <button onClick={() => setShowModal(true)} className="btn-primary gap-2">
                <Plus className="w-4 h-4" />
                Ingest Log
              </button>
            </>
          )}
        </div>
      </div>

      {message && (
        <div className={`p-3 rounded-sm border font-mono text-xs ${message.type === 'success' ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' : 'bg-red-950/60 border-primary-500/40 text-red-200'}`}>
          {message.text}
        </div>
      )}

      {/* Quick Category / Alert Type Chips */}
      {Object.keys(facets.category_counts || {}).length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter('')}
            className={`px-3 py-1.5 rounded-sm font-mono text-[11px] uppercase border transition-colors ${
              !categoryFilter ? 'bg-primary-600 text-white border-primary-500' : 'bg-dark-900 text-dark-300 border-dark-700 hover:border-primary-500/50'
            }`}
          >
            All Types
          </button>
          {Object.entries(facets.category_counts).map(([cat, count]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(categoryFilter === cat ? '' : cat)}
              className={`px-3 py-1.5 rounded-sm font-mono text-[11px] uppercase border transition-colors ${
                categoryFilter === cat
                  ? 'bg-primary-600 text-white border-primary-500'
                  : 'bg-dark-900 text-dark-300 border-dark-700 hover:border-primary-500/50'
              }`}
            >
              {formatCategory(cat)} ({count})
            </button>
          ))}
        </div>
      )}

      {/* Full Multi-Filter Bar */}
      <div className="cyber-card p-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-9"
              placeholder="Search rule, IP, MITRE, raw log..."
            />
          </div>

          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input md:col-span-2" aria-label="Filter by alert category">
            <option value="">All Categories</option>
            {availableCategories.map(cat => (
              <option key={cat} value={cat}>
                {formatCategory(cat).toUpperCase()} {facets.category_counts?.[cat] ? `(${facets.category_counts[cat]})` : ''}
              </option>
            ))}
          </select>

          <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="input md:col-span-2" aria-label="Filter by severity">
            <option value="">All Severities</option>
            {['critical', 'high', 'medium', 'low', 'info'].map(sev => (
              <option key={sev} value={sev}>
                {sev.toUpperCase()} {facets.severity_counts?.[sev] ? `(${facets.severity_counts[sev]})` : ''}
              </option>
            ))}
          </select>

          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input md:col-span-2" aria-label="Filter by status">
            <option value="">All Statuses</option>
            <option value="open">OPEN</option>
            <option value="investigating">INVESTIGATING</option>
            <option value="resolved">RESOLVED</option>
            <option value="false_positive">FALSE POSITIVE</option>
          </select>

          <select value={minRiskFilter} onChange={(e) => setMinRiskFilter(e.target.value)} className="input md:col-span-2" aria-label="Filter by minimum risk">
            <option value="">Any Risk Score</option>
            <option value="85">Risk 85+ (Critical)</option>
            <option value="70">Risk 70+ (High+)</option>
            <option value="45">Risk 45+ (Medium+)</option>
            <option value="20">Risk 20+ (Low+)</option>
          </select>
        </div>

        {(facets.sources?.length > 0 || hasActiveFilters) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dark-700/70">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] uppercase text-dark-400">Source:</span>
              <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="input py-1 px-2.5 text-xs w-48">
                <option value="">All Sources</option>
                {(facets.sources || []).map(src => (
                  <option key={src} value={src}>{src}</option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button type="button" onClick={clearFilters} className="btn-ghost py-1 px-2.5 text-xs gap-1 text-primary-400">
                <X className="w-3.5 h-3.5" />
                Reset Filters
              </button>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="cyber-card p-12 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary-400 mx-auto" />
        </div>
      ) : alerts.length === 0 ? (
        <div className="cyber-card p-12 text-center">
          <AlertTriangle className="w-12 h-12 text-dark-600 mx-auto mb-3" />
          <p className="font-mono text-xs uppercase text-dark-300 font-medium">No security alerts match these filters</p>
          <p className="font-mono text-xs text-dark-500 mt-1">Upload a `.log`/`.json`/`.csv` file, simulate logs, or clear filters.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map(alert => (
            <div key={alert.id} className="cyber-card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <ShieldAlert className="w-5 h-5 text-primary-400 flex-shrink-0" />
                    <span className="font-display font-bold uppercase text-white">{alert.rule_name}</span>
                    <span className={severityBadges[alert.severity] || 'badge-gray'}>{alert.severity.toUpperCase()}</span>
                    <span className="badge badge-gray">{formatCategory(alert.category)}</span>
                    <span className="badge badge-gray">Risk {alert.risk_score}/100</span>
                    <span className="badge badge-gray">{alert.source}</span>
                  </div>
                  <p className="font-mono text-xs text-dark-400">
                    {alert.source_ip ? `Source IP: ${alert.source_ip} · ` : ''}
                    {alert.mitre_technique && alert.mitre_technique !== 'None' ? `${alert.mitre_tactic}: ${alert.mitre_technique} · ` : ''}
                    {new Date(alert.created_at).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isSecurityAnalyst() && (
                    <>
                      <select
                        value={alert.status}
                        disabled={busyId === alert.id}
                        onChange={(e) => handleStatusChange(alert.id, e.target.value)}
                        className="input py-1.5 px-2.5 text-xs w-36"
                      >
                        <option value="open">Open</option>
                        <option value="investigating">Investigating</option>
                        <option value="resolved">Resolved</option>
                        <option value="false_positive">False Positive</option>
                      </select>
                      <button
                        onClick={() => handleTriage(alert.id)}
                        disabled={busyId === alert.id}
                        className="btn-secondary py-1.5 px-2.5 text-xs gap-1"
                        title="Re-run AI triage"
                      >
                        <Brain className="w-3.5 h-3.5" />
                        AI Triage
                      </button>
                      <button
                        onClick={() => handleEscalate(alert.id)}
                        disabled={busyId === alert.id}
                        className="btn-primary py-1.5 px-2.5 text-xs gap-1"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        {alert.incident_id ? `Incident #${alert.incident_id}` : 'Escalate'}
                      </button>
                    </>
                  )}
                  {isOrgAdmin() && (
                    <button
                      onClick={() => handleDelete(alert.id)}
                      disabled={busyId === alert.id}
                      className="btn-ghost p-1.5 text-primary-400 hover:text-primary-300"
                      aria-label="Delete alert"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <p className="text-xs font-mono bg-dark-950 p-2.5 rounded-sm border border-dark-800 text-dark-300 break-all">
                {alert.raw_log}
              </p>

              {alert.ai_summary && (
                <div className="text-xs text-dark-300 flex flex-col sm:flex-row sm:justify-between gap-2">
                  <span><strong className="text-white font-mono uppercase text-[11px]">AI Summary:</strong> {alert.ai_summary}</span>
                  <span className="font-mono text-dark-500 uppercase flex-shrink-0">Engine: {alert.analysis_mode}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="cyber-card w-full max-w-lg">
            <div className="p-5 border-b border-dark-700 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold uppercase text-white">Ingest &amp; Analyze Security Log</h2>
              <button onClick={() => setShowModal(false)} className="btn-ghost">✕</button>
            </div>
            <form onSubmit={handleIngest} className="p-5 space-y-4">
              <div>
                <label className="label">Source</label>
                <input type="text" value={source} onChange={(e) => setSource(e.target.value)} className="input" />
              </div>
              <div>
                <label className="label">Raw Log Event</label>
                <textarea
                  rows={4}
                  value={rawLog}
                  onChange={(e) => setRawLog(e.target.value)}
                  className="input font-mono text-xs"
                  placeholder="Failed password for root from 203.0.113.10 port 22 ssh2"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Analyze & Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
