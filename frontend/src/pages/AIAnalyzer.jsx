import { useState, useEffect, useCallback, useRef } from 'react'
import { Brain, Play, CheckCircle, ShieldAlert, Loader2, Sparkles, Terminal, GraduationCap, Database, Upload } from 'lucide-react'
import { api, useAuth } from '../context/AuthContext'

const sevColors = {
  critical: 'badge-danger',
  high: 'badge-warning',
  medium: 'badge-primary',
  low: 'badge-gray',
  info: 'badge-gray'
}

export function AIAnalyzer() {
  const { isSecurityAnalyst } = useAuth()
  const [activeTab, setActiveTab] = useState('analyze')
  const [logText, setLogText] = useState('')
  const [source, setSource] = useState('manual_analyzer')
  const [createAlerts, setCreateAlerts] = useState(true)
  const [samples, setSamples] = useState([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [resultSevFilter, setResultSevFilter] = useState('')
  const [resultCatFilter, setResultCatFilter] = useState('')
  const [onlyThreats, setOnlyThreats] = useState(false)
  const fileInputRef = useRef(null)

  const [modelStatus, setModelStatus] = useState(null)
  const [trainText, setTrainText] = useState(
    'threat | Dec 14 03:11:00 web01 sshd: Failed password for root from 91.240.118.12 port 44120\n' +
    'threat | 198.51.100.77 GET /admin?id=1 UNION SELECT password FROM users--\n' +
    'benign | 10.0.1.22 GET /api/health HTTP/1.1 200 OK'
  )
  const [trainFromAlerts, setTrainFromAlerts] = useState(true)
  const [training, setTraining] = useState(false)
  const [trainMsg, setTrainMsg] = useState(null)

  const loadModelStatus = useCallback(() => {
    api.get('/ai/model-status')
      .then(res => setModelStatus(res.data))
      .catch(() => {})
  }, [])

  useEffect(() => {
    api.get('/ai/samples')
      .then(res => setSamples(res.data.samples || []))
      .catch(() => {})
    loadModelStatus()
  }, [loadModelStatus])

  const handleAnalyze = async (e) => {
    e?.preventDefault()
    if (!logText.trim()) {
      setError('Paste one or more security log lines or upload a log file to analyze.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await api.post('/ai/analyze', {
        logs: logText,
        source,
        create_alerts: isSecurityAnalyst() ? createAlerts : false
      })
      setResult(res.data)
      setResultSevFilter('')
      setResultCatFilter('')
      setOnlyThreats(false)
      loadModelStatus()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to analyze logs')
    } finally {
      setLoading(false)
    }
  }

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('create_alerts', isSecurityAnalyst() && createAlerts ? 'true' : 'false')
      const res = await api.post('/ai/upload-logs', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setResult(res.data)
      setSource(`file:${file.name}`)
      setResultSevFilter('')
      setResultCatFilter('')
      setOnlyThreats(false)
      loadModelStatus()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to scan uploaded log file')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleTrain = async (e) => {
    e.preventDefault()
    setTraining(true)
    setTrainMsg(null)
    try {
      const parsedSamples = trainText
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean)
        .map(line => {
          const idx = line.indexOf('|')
          if (idx === -1) return { label: 'threat', log: line }
          return { label: line.slice(0, idx).trim(), log: line.slice(idx + 1).trim() }
        })
        .filter(s => s.log)

      const res = await api.post('/ai/train', {
        samples: parsedSamples,
        from_alerts: trainFromAlerts
      })
      setTrainMsg({ type: 'success', text: res.data.message })
      loadModelStatus()
    } catch (err) {
      setTrainMsg({ type: 'error', text: err.response?.data?.error || 'Training failed' })
    } finally {
      setTraining(false)
    }
  }

  const loadAllSamples = () => {
    setLogText(samples.map(s => s.log).join('\n'))
    setSource('multi_stream')
    setError('')
  }

  const filteredResults = (result?.results || []).filter(item => {
    if (onlyThreats && !item.is_threat) return false
    if (resultSevFilter && item.severity !== resultSevFilter) return false
    if (resultCatFilter && item.category !== resultCatFilter) return false
    return true
  })

  const resultCategories = Array.from(new Set((result?.results || []).map(r => r.category).filter(Boolean)))

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="eyebrow block">/ NEURAL &amp; STATISTICAL DETECTION</span>
          <h1 className="font-display text-2xl font-bold uppercase text-white flex items-center gap-2 mt-1">
            <Brain className="w-6 h-6 text-primary-400" />
            AI Threat Analyzer &amp; Model Trainer
          </h1>
          <p className="font-mono text-xs text-dark-400 mt-1">
            Upload log files or paste telemetry for FreeLLM + trainable ML classifier analysis
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('analyze')}
            className={activeTab === 'analyze' ? 'btn-primary' : 'btn-secondary'}
          >
            Analyze Logs
          </button>
          <button
            onClick={() => setActiveTab('train')}
            className={activeTab === 'train' ? 'btn-primary gap-1.5' : 'btn-secondary gap-1.5'}
          >
            <GraduationCap className="w-4 h-4" />
            Train AI Model
          </button>
        </div>
      </div>

      {modelStatus && (
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="cyber-card p-4">
            <p className="font-mono text-[10px] uppercase text-dark-400">ML Training Samples</p>
            <p className="font-display text-2xl font-bold text-white mt-1">{modelStatus.model?.total_samples ?? 0}</p>
          </div>
          <div className="cyber-card p-4">
            <p className="font-mono text-[10px] uppercase text-dark-400">Vocabulary / Accuracy</p>
            <p className="font-display text-2xl font-bold text-primary-400 mt-1">
              {modelStatus.model?.vocabulary_size ?? 0} · {Math.round((modelStatus.model?.last_accuracy || 0) * 100)}%
            </p>
          </div>
          <div className="cyber-card p-4">
            <p className="font-mono text-[10px] uppercase text-dark-400">Active AI Provider</p>
            <p className="font-mono text-xs text-dark-200 mt-2">
              FreeLLM: <span className={modelStatus.providers?.has_freellm_key ? 'text-emerald-400' : 'text-dark-400'}>{modelStatus.providers?.has_freellm_key ? 'YES' : 'NO'}</span> · Mode: {(modelStatus.providers?.configured_mode || 'freellm').toUpperCase()}
            </p>
          </div>
          <div className="cyber-card p-4">
            <p className="font-mono text-[10px] uppercase text-dark-400 flex items-center gap-1">
              <Database className="w-3 h-3 text-primary-400" />
              MongoDB Events
            </p>
            <p className="font-display text-2xl font-bold text-emerald-400 mt-1">
              {modelStatus.mongodb?.connected ? modelStatus.mongodb.events_count : 'OFFLINE'}
            </p>
          </div>
        </div>
      )}

      {activeTab === 'analyze' && (
        <>
          {samples.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {samples.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setLogText(s.log)
                    setSource(s.source)
                    setError('')
                  }}
                  className="px-3 py-1.5 rounded-sm font-mono text-[11px] uppercase bg-dark-900 hover:bg-dark-800 text-dark-200 border border-dark-700 hover:border-primary-500/60 transition-colors"
                >
                  + {s.label}
                </button>
              ))}
              <button onClick={loadAllSamples} className="btn-secondary py-1.5 px-3 text-[11px] gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-primary-400" />
                Load Batch
              </button>
            </div>
          )}

          <form onSubmit={handleAnalyze} className="cyber-card p-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Log Source</label>
                <input
                  type="text"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="input font-mono text-sm"
                  placeholder="auth.log, nginx-waf, endpoint-edr"
                />
              </div>
              {isSecurityAnalyst() && (
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createAlerts}
                      onChange={(e) => setCreateAlerts(e.target.checked)}
                      className="w-4 h-4 rounded-sm border-dark-600 bg-dark-950 text-primary-600"
                    />
                    <span className="font-mono text-xs text-dark-200">Auto-create SIEM Alerts for detected threats</span>
                  </label>
                </div>
              )}
            </div>

            <div>
              <label className="label flex items-center gap-2">
                <Terminal className="w-4 h-4 text-primary-400" />
                Raw Log / JSON Event Stream (one event per line)
              </label>
              <textarea
                rows={6}
                value={logText}
                onChange={(e) => setLogText(e.target.value)}
                className="input font-mono text-xs"
                placeholder='Paste raw syslog, WAF/Nginx HTTP logs, or JSON telemetry here...'
              />
            </div>

            {error && (
              <div className="p-3 rounded-sm bg-red-950/60 border border-primary-500/50 font-mono text-xs text-red-200">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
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
                  {uploading ? 'Scanning File...' : 'Upload Log File (.log, .txt, .json, .csv)'}
                </button>
              </div>

              <button type="submit" className="btn-primary gap-2" disabled={loading}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                {loading ? 'Analyzing...' : 'Run AI Analysis'}
              </button>
            </div>
          </form>

          {result && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="cyber-card p-4">
                  <p className="font-mono text-[10px] uppercase text-dark-400">Logs Scanned {result.filename ? `(${result.filename})` : ''}</p>
                  <p className="font-display text-2xl font-bold text-white mt-1">{result.total_logs}</p>
                </div>
                <div className="cyber-card p-4">
                  <p className="font-mono text-[10px] uppercase text-dark-400">Threats Detected</p>
                  <p className="font-display text-2xl font-bold text-primary-400 mt-1">{result.threats_detected}</p>
                </div>
                <div className="cyber-card p-4">
                  <p className="font-mono text-[10px] uppercase text-dark-400">Max Risk Score</p>
                  <p className="font-display text-2xl font-bold text-amber-400 mt-1">{result.max_risk_score}/100</p>
                </div>
                <div className="cyber-card p-4">
                  <p className="font-mono text-[10px] uppercase text-dark-400">Alerts Created</p>
                  <p className="font-display text-2xl font-bold text-white mt-1">{result.created_alert_ids?.length || 0}</p>
                </div>
              </div>

              {/* Filter scan results */}
              <div className="cyber-card p-3 flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer font-mono text-xs text-dark-200">
                  <input
                    type="checkbox"
                    checked={onlyThreats}
                    onChange={(e) => setOnlyThreats(e.target.checked)}
                    className="w-4 h-4 rounded-sm"
                  />
                  Threats Only
                </label>
                <select value={resultSevFilter} onChange={(e) => setResultSevFilter(e.target.value)} className="input py-1.5 px-2.5 text-xs w-40">
                  <option value="">All Severities</option>
                  <option value="critical">CRITICAL</option>
                  <option value="high">HIGH</option>
                  <option value="medium">MEDIUM</option>
                  <option value="low">LOW</option>
                  <option value="info">INFO</option>
                </select>
                <select value={resultCatFilter} onChange={(e) => setResultCatFilter(e.target.value)} className="input py-1.5 px-2.5 text-xs w-44">
                  <option value="">All Alert Types</option>
                  {resultCategories.map(c => (
                    <option key={c} value={c}>{c.replace(/_/g, ' ').toUpperCase()}</option>
                  ))}
                </select>
                <span className="font-mono text-xs text-dark-400 ml-auto">
                  Showing {filteredResults.length} of {result.results?.length || 0}
                </span>
              </div>

              <div className="space-y-3">
                {filteredResults.map((item, i) => (
                  <div key={i} className="cyber-card p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.is_threat ? (
                          <ShieldAlert className="w-5 h-5 text-primary-400" />
                        ) : (
                          <CheckCircle className="w-5 h-5 text-emerald-400" />
                        )}
                        <h3 className="font-display font-bold uppercase text-white">{item.rule_name}</h3>
                        <span className={sevColors[item.severity] || 'badge-gray'}>{item.severity.toUpperCase()}</span>
                        <span className="badge badge-gray">{(item.category || 'anomaly').replace(/_/g, ' ')}</span>
                        <span className="badge badge-gray">{item.analysis_mode}</span>
                      </div>
                      <div className="font-mono text-xs text-dark-300">
                        Risk: <span className="font-bold text-primary-400">{item.risk_score}/100</span> · ML Prob: {Math.round((item.ml_threat_probability ?? 0.5) * 100)}%
                      </div>
                    </div>

                    <p className="text-xs font-mono bg-dark-950 p-3 rounded-sm border border-dark-800 text-dark-300 break-all">
                      {item.raw_log}
                    </p>

                    <div className="grid gap-3 md:grid-cols-2 text-sm">
                      <div>
                        <p className="font-mono text-[10px] uppercase text-dark-500">AI Assessment</p>
                        <p className="text-dark-200 mt-1">{item.summary}</p>
                        {item.mitre_technique && item.mitre_technique !== 'None' && (
                          <p className="font-mono text-xs text-primary-400 mt-2">
                            MITRE: {item.mitre_tactic} · {item.mitre_technique}
                          </p>
                        )}
                      </div>
                      <div>
                        <p className="font-mono text-[10px] uppercase text-dark-500">Recommended Remediation</p>
                        <p className="text-dark-300 mt-1">{item.remediation}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {activeTab === 'train' && (
        <form onSubmit={handleTrain} className="cyber-card p-6 space-y-4">
          <div>
            <span className="eyebrow block">/ SUPERVISED FEEDBACK LEARNING</span>
            <h2 className="font-display text-lg font-bold uppercase text-white mt-0.5">
              Train Local ML Threat Classifier
            </h2>
            <p className="font-mono text-xs text-dark-400 mt-1">
              Format one sample per line as <code className="text-primary-400">threat | log_line</code> or <code className="text-emerald-400">benign | log_line</code>. You can also retrain automatically from Alerts marked as False Positive vs Confirmed Threats.
            </p>
          </div>

          <textarea
            rows={7}
            value={trainText}
            onChange={(e) => setTrainText(e.target.value)}
            className="input font-mono text-xs"
          />

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={trainFromAlerts}
              onChange={(e) => setTrainFromAlerts(e.target.checked)}
              className="w-4 h-4 rounded-sm border-dark-600 bg-dark-950 text-primary-600"
            />
            <span className="font-mono text-xs text-dark-200">
              Include existing SIEM Alerts as training feedback (false_positive → benign, others → threat)
            </span>
          </label>

          {trainMsg && (
            <div className={`p-3 rounded-sm border font-mono text-xs ${trainMsg.type === 'success' ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300' : 'bg-red-950/60 border-primary-500/40 text-red-200'}`}>
              {trainMsg.text}
            </div>
          )}

          <div className="flex justify-end">
            <button type="submit" className="btn-primary gap-2" disabled={training}>
              {training ? <Loader2 className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4" />}
              {training ? 'Training Classifier...' : 'Train & Save Model'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
