import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, Loader2, AlertCircle, CheckCircle, Activity, Cpu, Database } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { BrandLogo } from '../components/BrandLogo'
import { BRAND_ATTRIBUTION } from '../utils/branding'

export function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    remember_me: false
  })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  const from = location.state?.from?.pathname || '/dashboard'

  const validate = () => {
    if (!formData.email.trim()) {
      setError('Email is required')
      return false
    }
    if (!/^[^@]+@[^@]+\.[^@]+$/.test(formData.email)) {
      setError('Invalid email format')
      return false
    }
    if (!formData.password) {
      setError('Password is required')
      return false
    }
    setError('')
    return true
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    setError('')

    const result = await login(formData.email, formData.password, formData.remember_me)

    if (result.success) {
      setSuccess(true)
      setTimeout(() => navigate(from, { replace: true }), 400)
    } else {
      setError(result.error)
    }
    setLoading(false)
  }

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (error) setError('')
  }

  return (
    <div className="min-h-screen bg-dark-950 text-dark-50 flex flex-col">
      {/* Quantra-style top tactical navbar */}
      <header className="border-b border-dark-700 bg-dark-950/90 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/login">
            <BrandLogo size="sm" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 font-mono text-xs uppercase tracking-widest text-dark-300">
            <span className="text-white">Platform</span>
            <Link to="/support" className="hover:text-white transition-colors">Capabilities</Link>
            <Link to="/register" className="hover:text-white transition-colors">Register</Link>
            <Link to="/support" className="hover:text-white transition-colors">Support</Link>
          </nav>

          <Link to="/register" className="btn-primary py-2 px-4 text-[11px]">
            Deploy Workspace
          </Link>
        </div>
      </header>

      {/* Main Hero + Tactical Sign In Grid */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12 grid lg:grid-cols-12 gap-8 items-center">
        {/* Left Quantra Hero Panel */}
        <section className="lg:col-span-7 cyber-hero border border-dark-700 p-8 sm:p-10 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-primary-500" />
          <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-primary-500" />
          <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-primary-500" />
          <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-primary-500" />

          <p className="eyebrow mb-4">/ QUANTUM-GRADE CYBER DEFENSE</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-tight text-white leading-[1.05]">
            PROTECT YOUR BUSINESS FROM CYBER THREATS
          </h1>
          <p className="font-mono text-xs sm:text-sm uppercase tracking-wider text-dark-300 mt-5 max-w-xl leading-relaxed">
            WE HELP ORGANIZATIONS PREVENT, DETECT, AND RESPOND TO DIGITAL ATTACKS WITH AI-DRIVEN LOG INTELLIGENCE AND REAL-TIME SOC TELEMETRY.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn-primary px-6 py-3">
              GET STARTED
            </Link>
            <Link to="/support" className="btn-secondary px-6 py-3">
              SEE CAPABILITIES
            </Link>
          </div>

          <div className="mt-10 pt-6 border-t border-dark-700/80 grid grid-cols-3 gap-4">
            <div className="bg-dark-950/70 border border-dark-700 p-4">
              <div className="flex items-center gap-2 text-primary-400 mb-1">
                <Cpu className="w-4 h-4" />
                <span className="font-mono text-[10px] uppercase tracking-widest">AI Engine</span>
              </div>
              <p className="font-display text-2xl font-bold text-white">HYBRID ML</p>
              <p className="font-mono text-[10px] uppercase text-dark-400 mt-0.5">LLM + TRAINABLE CLASSIFIER</p>
            </div>
            <div className="bg-dark-950/70 border border-dark-700 p-4">
              <div className="flex items-center gap-2 text-primary-400 mb-1">
                <Activity className="w-4 h-4" />
                <span className="font-mono text-[10px] uppercase tracking-widest">MITRE Map</span>
              </div>
              <p className="font-display text-2xl font-bold text-white">REAL-TIME</p>
              <p className="font-mono text-[10px] uppercase text-dark-400 mt-0.5">AUTOMATED TRIAGE &amp; PLAYBOOKS</p>
            </div>
            <div className="bg-dark-950/70 border border-dark-700 p-4">
              <div className="flex items-center gap-2 text-primary-400 mb-1">
                <Database className="w-4 h-4" />
                <span className="font-mono text-[10px] uppercase tracking-widest">Telemetry</span>
              </div>
              <p className="font-display text-2xl font-bold text-white">MULTI-DB</p>
              <p className="font-mono text-[10px] uppercase text-dark-400 mt-0.5">SQL + MONGODB ATLAS</p>
            </div>
          </div>
        </section>

        {/* Right Sign In Card */}
        <section className="lg:col-span-5">
          <div className="cyber-card p-8 relative">
            <div className="absolute top-0 left-0 w-2.5 h-2.5 border-t border-l border-primary-500" />
            <div className="absolute top-0 right-0 w-2.5 h-2.5 border-t border-r border-primary-500" />
            <div className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b border-l border-primary-500" />
            <div className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b border-r border-primary-500" />

            <p className="eyebrow mb-2">/ SOC OPERATOR ACCESS</p>
            <h2 className="font-display text-2xl font-bold uppercase text-white">Sign in to Command Center</h2>
            <p className="font-mono text-xs text-dark-400 mt-1 mb-6">
              Enter your credentials to access live alerts &amp; AI telemetry
            </p>

            {success && (
              <div className="mb-5 flex items-center gap-3 p-3.5 bg-emerald-950/50 border border-emerald-500/40 rounded-sm">
                <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span className="font-mono text-xs text-emerald-300">Authentication verified. Entering SOC...</span>
              </div>
            )}

            {error && (
              <div className="mb-5 flex items-center gap-3 p-3.5 bg-red-950/60 border border-primary-500/50 rounded-sm">
                <AlertCircle className="w-4 h-4 text-primary-400 flex-shrink-0" />
                <span className="font-mono text-xs text-red-200">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="email" className="label">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-400" />
                  <input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    className={`input pl-10 font-mono text-sm ${error && !formData.email ? 'input-error' : ''}`}
                    placeholder="admin@ai-siem.local"
                    disabled={loading}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="label">Password</label>
                  <Link
                    to="/forgot-password"
                    className="font-mono text-[11px] uppercase tracking-wider text-primary-400 hover:text-primary-300"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-400" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => handleChange('password', e.target.value)}
                    className={`input pl-10 pr-12 font-mono text-sm ${error && !formData.password ? 'input-error' : ''}`}
                    placeholder="••••••••"
                    disabled={loading}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-400 hover:text-dark-200"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.remember_me}
                    onChange={(e) => handleChange('remember_me', e.target.checked)}
                    className="w-4 h-4 rounded-sm border-dark-600 bg-dark-950 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="font-mono text-xs text-dark-300">Keep session active (30d)</span>
                </label>
              </div>

              <button
                type="submit"
                className="btn-primary w-full py-3 mt-2"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    AUTHENTICATING...
                  </>
                ) : (
                  'SIGN IN TO SOC'
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-dark-700 text-center space-y-2">
              <p className="font-mono text-xs text-dark-400">
                New organisation?{' '}
                <Link to="/register" className="text-primary-400 hover:text-primary-300 font-semibold uppercase">
                  Create Account
                </Link>
              </p>
              <p className="font-mono text-[11px] text-dark-500">
                {BRAND_ATTRIBUTION.product} v2.0 · ENGINEERED BY {BRAND_ATTRIBUTION.author.toUpperCase()}
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
