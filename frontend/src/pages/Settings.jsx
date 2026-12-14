import { useState, useEffect } from 'react'
import { Settings as SettingsIcon, Brain, Save, Loader2, CheckCircle, AlertCircle, Zap } from 'lucide-react'
import { api } from '../context/AuthContext'

export function Settings() {
  const [form, setForm] = useState({
    ai_provider: 'freellm',
    freellm_api_key: '',
    freellm_base_url: 'http://localhost:3001/v1',
    gemini_api_key: '',
    openai_api_key: '',
    auto_triage: true,
    anomaly_threshold: 60,
    retention_days: 90,
    alert_email: '',
    wazuh_enabled: false,
    wazuh_url: '',
    webhook_url: ''
  })
  const [meta, setMeta] = useState({ has_freellm_key: false, has_gemini_key: false, has_openai_key: false })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    api.get('/settings')
      .then(res => {
        const s = res.data.settings
        setForm(prev => ({
          ...prev,
          ai_provider: s.ai_provider || 'freellm',
          freellm_base_url: s.freellm_base_url || 'http://localhost:3001/v1',
          auto_triage: Boolean(s.auto_triage),
          anomaly_threshold: s.anomaly_threshold ?? 60,
          retention_days: s.retention_days ?? 90,
          alert_email: s.alert_email || '',
          wazuh_enabled: Boolean(s.wazuh_enabled),
          wazuh_url: s.wazuh_url || '',
          webhook_url: s.webhook_url || ''
        }))
        setMeta({
          has_freellm_key: s.has_freellm_key || s.env_has_freellm_key,
          freellm_masked: s.freellm_api_key_masked || (s.env_has_freellm_key ? 'Loaded from .env' : ''),
          has_gemini_key: s.has_gemini_key || s.env_has_gemini_key,
          has_openai_key: s.has_openai_key || s.env_has_openai_key,
          gemini_masked: s.gemini_api_key_masked || (s.env_has_gemini_key ? 'Loaded from .env' : ''),
          openai_masked: s.openai_api_key_masked || (s.env_has_openai_key ? 'Loaded from .env' : ''),
          mongodb: s.mongodb
        })
      })
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      const payload = { ...form }
      if (!payload.freellm_api_key) delete payload.freellm_api_key
      if (!payload.gemini_api_key) delete payload.gemini_api_key
      if (!payload.openai_api_key) delete payload.openai_api_key
      const res = await api.patch('/settings', payload)
      setMessage({ type: 'success', text: res.data.message })
      setForm(prev => ({ ...prev, freellm_api_key: '', gemini_api_key: '', openai_api_key: '' }))
      setMeta({
        has_freellm_key: res.data.settings.has_freellm_key || meta.has_freellm_key,
        freellm_masked: res.data.settings.freellm_api_key_masked || meta.freellm_masked,
        has_gemini_key: res.data.settings.has_gemini_key,
        has_openai_key: res.data.settings.has_openai_key,
        gemini_masked: res.data.settings.gemini_api_key_masked,
        openai_masked: res.data.settings.openai_api_key_masked,
        mongodb: meta.mongodb
      })
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to save settings' })
    } finally {
      setSaving(false)
    }
  }

  const handleTestAI = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const res = await api.post('/settings/test-ai')
      setTestResult(res.data)
    } finally {
      setTesting(false)
    }
  }

  if (loading) {
    return <div className="card p-12 text-center"><Loader2 className="w-8 h-8 animate-spin text-primary-400 mx-auto" /></div>
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="eyebrow block">/ PLATFORM CONFIGURATION</span>
          <h1 className="font-display text-2xl font-bold uppercase text-white flex items-center gap-2 mt-1">
            <SettingsIcon className="w-6 h-6 text-primary-400" />
            SIEM &amp; AI Configuration
          </h1>
          <p className="font-mono text-xs text-dark-400 mt-1">Configure AI detection providers, anomaly thresholds, and integrations</p>
        </div>
        <button onClick={handleTestAI} className="btn-secondary gap-2" disabled={testing}>
          {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 text-yellow-400" />}
          Test AI Engine
        </button>
      </div>

      {message && (
        <div className={`p-3 rounded-sm border flex items-center gap-2 font-mono text-xs ${message.type === 'success' ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' : 'bg-red-950/60 border-primary-500/40 text-red-200'}`}>
          {message.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{message.text}</span>
        </div>
      )}

      {testResult && (
        <div className="cyber-card p-4 border-primary-500/40 bg-primary-900/10 text-sm">
          <p className="font-mono text-xs uppercase text-primary-300">
            AI Engine Active Mode: <span className="font-bold">{testResult.active_mode}</span>
          </p>
          <p className="text-dark-300 text-xs mt-1">{testResult.sample_result?.summary}</p>
        </div>
      )}

      {meta.mongodb && (
        <div className="cyber-card p-4 flex items-center justify-between">
          <div>
            <p className="eyebrow">/ DATABASE TELEMETRY</p>
            <p className="font-display text-base font-bold uppercase text-white mt-0.5">
              MongoDB Atlas ({meta.mongodb.database || 'ai_siem'})
            </p>
          </div>
          <span className={meta.mongodb.connected ? 'badge-success' : 'badge-danger'}>
            {meta.mongodb.connected ? 'CONNECTED' : 'DISCONNECTED'}
          </span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="card p-6 space-y-4">
          <h2 className="text-lg font-semibold text-dark-100 flex items-center gap-2">
            <Brain className="w-5 h-5 text-primary-400" />
            AI Threat Detection Engine
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">
                FreeLLM API Key {meta.has_freellm_key && <span className="text-emerald-400 text-xs">({meta.freellm_masked})</span>}
              </label>
              <input
                type="password"
                value={form.freellm_api_key}
                onChange={(e) => setForm(p => ({ ...p, freellm_api_key: e.target.value }))}
                className="input"
                placeholder={meta.has_freellm_key ? 'Leave blank to keep existing key' : 'freellmapi-...'}
              />
            </div>
            <div>
              <label className="label">FreeLLM Base URL</label>
              <input
                type="url"
                value={form.freellm_base_url}
                onChange={(e) => setForm(p => ({ ...p, freellm_base_url: e.target.value }))}
                className="input font-mono text-sm"
                placeholder="http://localhost:3001/v1 (or http://127.0.0.1:31415/v1)"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">AI Provider Mode</label>
              <select value={form.ai_provider} onChange={(e) => setForm(p => ({ ...p, ai_provider: e.target.value }))} className="input">
                <option value="freellm">FreeLLM Gateway (with Local ML Fallback)</option>
                <option value="auto">Auto (FreeLLM / Gemini / OpenAI + Local ML)</option>
                <option value="local">Local ML Engine Only (Offline)</option>
                <option value="gemini">Google Gemini (with Local ML Fallback)</option>
                <option value="openai">OpenAI (with Local ML Fallback)</option>
              </select>
            </div>
            <div>
              <label className="label">Anomaly Alert Threshold ({form.anomaly_threshold}/100)</label>
              <input
                type="range"
                min={10}
                max={95}
                value={form.anomaly_threshold}
                onChange={(e) => setForm(p => ({ ...p, anomaly_threshold: Number(e.target.value) }))}
                className="w-full mt-2"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">
                FreeLLM API Key {meta.has_freellm_key && <span className="text-emerald-400 text-xs">({meta.freellm_masked})</span>}
              </label>
              <input
                type="password"
                value={form.freellm_api_key}
                onChange={(e) => setForm(p => ({ ...p, freellm_api_key: e.target.value }))}
                className="input"
                placeholder={meta.has_freellm_key ? 'Leave blank to keep existing key' : 'freellmapi-...'}
              />
            </div>
            <div>
              <label className="label">FreeLLM Base URL</label>
              <input
                type="url"
                value={form.freellm_base_url}
                onChange={(e) => setForm(p => ({ ...p, freellm_base_url: e.target.value }))}
                className="input font-mono text-sm"
                placeholder="http://localhost:3001/v1 (or http://127.0.0.1:31415/v1)"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">
                Gemini API Key {meta.has_gemini_key && <span className="text-green-400 text-xs">({meta.gemini_masked})</span>}
              </label>
              <input
                type="password"
                value={form.gemini_api_key}
                onChange={(e) => setForm(p => ({ ...p, gemini_api_key: e.target.value }))}
                className="input"
                placeholder={meta.has_gemini_key ? 'Leave blank to keep existing key' : 'Enter Gemini API key (optional)'}
              />
            </div>
            <div>
              <label className="label">
                OpenAI API Key {meta.has_openai_key && <span className="text-green-400 text-xs">({meta.openai_masked})</span>}
              </label>
              <input
                type="password"
                value={form.openai_api_key}
                onChange={(e) => setForm(p => ({ ...p, openai_api_key: e.target.value }))}
                className="input"
                placeholder={meta.has_openai_key ? 'Leave blank to keep existing key' : 'Enter OpenAI API key (optional)'}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.auto_triage}
              onChange={(e) => setForm(p => ({ ...p, auto_triage: e.target.checked }))}
              className="w-4 h-4 rounded border-dark-600 bg-dark-800"
            />
            <span className="text-sm text-dark-200">Automatically triage incoming alerts with AI</span>
          </label>
        </div>

        <div className="card p-6 space-y-4">
          <h2 className="text-lg font-semibold text-dark-100">Integrations &amp; Retention</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">
                FreeLLM API Key {meta.has_freellm_key && <span className="text-emerald-400 text-xs">({meta.freellm_masked})</span>}
              </label>
              <input
                type="password"
                value={form.freellm_api_key}
                onChange={(e) => setForm(p => ({ ...p, freellm_api_key: e.target.value }))}
                className="input"
                placeholder={meta.has_freellm_key ? 'Leave blank to keep existing key' : 'freellmapi-...'}
              />
            </div>
            <div>
              <label className="label">FreeLLM Base URL</label>
              <input
                type="url"
                value={form.freellm_base_url}
                onChange={(e) => setForm(p => ({ ...p, freellm_base_url: e.target.value }))}
                className="input font-mono text-sm"
                placeholder="http://localhost:3001/v1 (or http://127.0.0.1:31415/v1)"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Alert Notification Email</label>
              <input
                type="email"
                value={form.alert_email}
                onChange={(e) => setForm(p => ({ ...p, alert_email: e.target.value }))}
                className="input"
                placeholder="soc-alerts@company.com"
              />
            </div>
            <div>
              <label className="label">Log Retention (Days)</label>
              <input
                type="number"
                min={7}
                max={3650}
                value={form.retention_days}
                onChange={(e) => setForm(p => ({ ...p, retention_days: Number(e.target.value) }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">Wazuh Manager URL</label>
              <input
                type="url"
                value={form.wazuh_url}
                onChange={(e) => setForm(p => ({ ...p, wazuh_url: e.target.value }))}
                className="input"
                placeholder="https://wazuh.internal:55000"
              />
            </div>
            <div>
              <label className="label">SOAR / Slack Webhook URL</label>
              <input
                type="url"
                value={form.webhook_url}
                onChange={(e) => setForm(p => ({ ...p, webhook_url: e.target.value }))}
                className="input"
                placeholder="https://hooks.slack.com/services/..."
              />
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.wazuh_enabled}
              onChange={(e) => setForm(p => ({ ...p, wazuh_enabled: e.target.checked }))}
              className="w-4 h-4 rounded border-dark-600 bg-dark-800"
            />
            <span className="text-sm text-dark-200">Enable Wazuh agent ingestion</span>
          </label>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="btn-primary gap-2" disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Configuration
          </button>
        </div>
      </form>
    </div>
  )
}

