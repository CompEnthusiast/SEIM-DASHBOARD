import { useState, useEffect, useCallback } from 'react'
import { FileText, Plus, Download, Trash2, Loader2 } from 'lucide-react'
import { api, useAuth } from '../context/AuthContext'

export function Reports() {
  const { isSecurityAnalyst, isOrgAdmin } = useAuth()
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [reportType, setReportType] = useState('executive_summary')
  const [title, setTitle] = useState('')

  const fetchReports = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get('/reports')
      setReports(res.data.reports || [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchReports()
  }, [fetchReports])

  const handleGenerate = async (e) => {
    e.preventDefault()
    setGenerating(true)
    try {
      await api.post('/reports', {
        report_type: reportType,
        ...(title.trim() && { title: title.trim() })
      })
      setTitle('')
      fetchReports()
    } finally {
      setGenerating(false)
    }
  }

  const handleExport = async (reportId, format) => {
    const res = await api.get(`/reports/${reportId}/export?format=${format}`, {
      responseType: 'blob'
    })
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const a = document.createElement('a')
    a.href = url
    a.download = `siem_report_${reportId}.${format}`
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this report?')) return
    await api.delete(`/reports/${id}`)
    fetchReports()
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="eyebrow block">/ COMPLIANCE &amp; POSTURE</span>
        <h1 className="font-display text-2xl font-bold uppercase text-white mt-1">Security Reports</h1>
        <p className="font-mono text-xs text-dark-400 mt-1">Generate live SOC posture snapshots and export CSV/JSON audit reports</p>
      </div>

      {isSecurityAnalyst() && (
        <form onSubmit={handleGenerate} className="card p-5 flex flex-col md:flex-row gap-3 items-end">
          <div className="flex-1 w-full">
            <label className="label">Report Title (Optional)</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input"
              placeholder="Weekly SOC Posture Review"
            />
          </div>
          <div className="w-full md:w-56">
            <label className="label">Report Type</label>
            <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="input">
              <option value="executive_summary">Executive Summary</option>
              <option value="incident_summary">Incident Summary</option>
              <option value="compliance_audit">Compliance Audit</option>
            </select>
          </div>
          <button type="submit" className="btn-primary gap-2 w-full md:w-auto" disabled={generating}>
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Generate Report
          </button>
        </form>
      )}

      {loading ? (
        <div className="card p-12 text-center"><Loader2 className="w-8 h-8 animate-spin text-primary-400 mx-auto" /></div>
      ) : reports.length === 0 ? (
        <div className="card p-12 text-center">
          <FileText className="w-12 h-12 text-dark-600 mx-auto mb-3" />
          <p className="text-dark-300">No reports generated yet</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {reports.map(r => (
            <div key={r.id} className="card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-dark-100">{r.title}</h3>
                  <p className="text-xs text-dark-400 mt-0.5">
                    {r.report_type.replace('_', ' ')} · {new Date(r.created_at).toLocaleString()}
                  </p>
                </div>
                {isOrgAdmin() && (
                  <button onClick={() => handleDelete(r.id)} className="btn-ghost p-1.5 text-red-400">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="bg-dark-950 border border-dark-700 p-2.5 rounded-sm">
                  <p className="font-mono text-[10px] uppercase text-dark-400">Score</p>
                  <p className="font-display text-lg font-bold text-emerald-400">{r.summary?.security_score ?? '—'}</p>
                </div>
                <div className="bg-dark-950 border border-dark-700 p-2.5 rounded-sm">
                  <p className="font-mono text-[10px] uppercase text-dark-400">Alerts</p>
                  <p className="font-display text-lg font-bold text-white">{r.summary?.total_alerts ?? 0}</p>
                </div>
                <div className="bg-dark-950 border border-dark-700 p-2.5 rounded-sm">
                  <p className="font-mono text-[10px] uppercase text-dark-400">Incidents</p>
                  <p className="font-display text-lg font-bold text-amber-400">{r.summary?.total_incidents ?? 0}</p>
                </div>
                <div className="bg-dark-950 border border-dark-700 p-2.5 rounded-sm">
                  <p className="font-mono text-[10px] uppercase text-dark-400">IOCs</p>
                  <p className="font-display text-lg font-bold text-primary-400">{r.summary?.total_iocs ?? 0}</p>
                </div>
              </div>

              <div className="flex gap-2">
                <button onClick={() => handleExport(r.id, 'csv')} className="btn-secondary flex-1 py-1.5 text-xs gap-1">
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
                <button onClick={() => handleExport(r.id, 'json')} className="btn-secondary flex-1 py-1.5 text-xs gap-1">
                  <Download className="w-3.5 h-3.5" />
                  Export JSON
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

