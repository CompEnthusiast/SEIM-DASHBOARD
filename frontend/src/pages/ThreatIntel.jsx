import { useState, useEffect, useCallback } from 'react'
import { TrendingUp, Search, Plus, ShieldBan, ShieldCheck, Trash2, Loader2 } from 'lucide-react'
import { api, useAuth } from '../context/AuthContext'

const sevColors = {
  critical: 'badge-danger',
  high: 'bg-orange-900/40 text-orange-300 badge',
  medium: 'badge-warning',
  low: 'badge-primary'
}

export function ThreatIntel() {
  const { isSecurityAnalyst, isOrgAdmin } = useAuth()
  const [indicators, setIndicators] = useState([])
  const [loading, setLoading] = useState(true)
  const [lookupQuery, setLookupQuery] = useState('')
  const [lookupResult, setLookupResult] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({
    ioc_type: 'ip',
    value: '',
    threat_type: 'C2 Server',
    severity: 'high',
    confidence: 90,
    source: 'SOC Analyst',
    is_blocked: true
  })

  const fetchIndicators = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get('/threat-intel')
      setIndicators(res.data.indicators || [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchIndicators()
  }, [fetchIndicators])

  const handleLookup = async (e) => {
    e.preventDefault()
    if (!lookupQuery.trim()) return
    const res = await api.post('/threat-intel/lookup', { value: lookupQuery })
    setLookupResult(res.data)
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!form.value.trim()) return
    await api.post('/threat-intel', form)
    setForm({ ioc_type: 'ip', value: '', threat_type: 'C2 Server', severity: 'high', confidence: 90, source: 'SOC Analyst', is_blocked: true })
    setShowModal(false)
    fetchIndicators()
  }

  const toggleBlock = async (ind) => {
    await api.patch(`/threat-intel/${ind.id}`, { is_blocked: !ind.is_blocked })
    fetchIndicators()
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this indicator?')) return
    await api.delete(`/threat-intel/${id}`)
    fetchIndicators()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="eyebrow block">/ IOC REPUTATION FEED</span>
          <h1 className="font-display text-2xl font-bold uppercase text-white mt-1">Threat Intelligence</h1>
          <p className="font-mono text-xs text-dark-400 mt-1">Manage Indicators of Compromise (IOCs) and correlate against SIEM alerts</p>
        </div>
        {isSecurityAnalyst() && (
          <button onClick={() => setShowModal(true)} className="btn-primary gap-2 self-start">
            <Plus className="w-4 h-4" />
            Add IOC
          </button>
        )}
      </div>

      <form onSubmit={handleLookup} className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-500" />
          <input
            type="text"
            value={lookupQuery}
            onChange={(e) => setLookupQuery(e.target.value)}
            className="input pl-9"
            placeholder="Lookup IP, domain, file hash, or CVE across threat feed & alerts..."
          />
        </div>
        <button type="submit" className="btn-secondary">Check Reputation</button>
      </form>

      {lookupResult && (
        <div className={`card p-4 border ${lookupResult.is_known_malicious ? 'border-red-500/40 bg-red-900/10' : 'border-green-500/30 bg-green-900/10'}`}>
          <p className="text-sm font-medium text-dark-100">
            Lookup for <span className="font-mono text-primary-400">{lookupResult.query}</span>:{' '}
            {lookupResult.is_known_malicious
              ? `Matched ${lookupResult.matches.length} known threat indicator(s)`
              : 'No known IOC matches'}
            {' · '}Related alerts: {lookupResult.related_alerts.length}
          </p>
        </div>
      )}

      {loading ? (
        <div className="card p-12 text-center"><Loader2 className="w-8 h-8 animate-spin text-primary-400 mx-auto" /></div>
      ) : indicators.length === 0 ? (
        <div className="card p-12 text-center">
          <TrendingUp className="w-12 h-12 text-dark-600 mx-auto mb-3" />
          <p className="text-dark-300">No threat indicators yet</p>
          <p className="text-sm text-dark-500 mt-1">Add IPs, domains, hashes, or CVEs—or simulate attack logs on the Alerts page.</p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-dark-800 border-b border-dark-700 text-xs uppercase text-dark-400">
                <tr>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">Indicator</th>
                  <th className="px-4 py-3 text-left">Threat</th>
                  <th className="px-4 py-3 text-left">Severity</th>
                  <th className="px-4 py-3 text-left">Confidence</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-700">
                {indicators.map(ind => (
                  <tr key={ind.id} className="hover:bg-dark-800/40">
                    <td className="px-4 py-3 uppercase font-mono text-xs text-primary-400">{ind.ioc_type}</td>
                    <td className="px-4 py-3 font-mono text-dark-100">{ind.value}</td>
                    <td className="px-4 py-3 text-dark-300">{ind.threat_type}</td>
                    <td className="px-4 py-3"><span className={sevColors[ind.severity] || 'badge-gray'}>{ind.severity}</span></td>
                    <td className="px-4 py-3 text-dark-300">{ind.confidence}%</td>
                    <td className="px-4 py-3">
                      <span className={ind.is_blocked ? 'badge-danger' : 'badge-gray'}>
                        {ind.is_blocked ? 'Blocked' : 'Monitoring'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {isSecurityAnalyst() && (
                        <button onClick={() => toggleBlock(ind)} className="btn-ghost p-1.5" title={ind.is_blocked ? 'Unblock' : 'Block'}>
                          {ind.is_blocked ? <ShieldCheck className="w-4 h-4 text-green-400" /> : <ShieldBan className="w-4 h-4 text-red-400" />}
                        </button>
                      )}
                      {isOrgAdmin() && (
                        <button onClick={() => handleDelete(ind.id)} className="btn-ghost p-1.5 text-red-400">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md">
            <div className="p-5 border-b border-dark-700 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-dark-100">Add Threat Indicator</h2>
              <button onClick={() => setShowModal(false)} className="btn-ghost">✕</button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">IOC Type</label>
                  <select value={form.ioc_type} onChange={(e) => setForm(p => ({ ...p, ioc_type: e.target.value }))} className="input">
                    <option value="ip">IP Address</option>
                    <option value="domain">Domain</option>
                    <option value="hash">File Hash</option>
                    <option value="url">URL</option>
                    <option value="cve">CVE</option>
                  </select>
                </div>
                <div>
                  <label className="label">Severity</label>
                  <select value={form.severity} onChange={(e) => setForm(p => ({ ...p, severity: e.target.value }))} className="input">
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Value</label>
                <input type="text" value={form.value} onChange={(e) => setForm(p => ({ ...p, value: e.target.value }))} className="input font-mono" placeholder="185.220.101.44" required />
              </div>
              <div>
                <label className="label">Threat Type</label>
                <input type="text" value={form.threat_type} onChange={(e) => setForm(p => ({ ...p, threat_type: e.target.value }))} className="input" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">Save IOC</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

