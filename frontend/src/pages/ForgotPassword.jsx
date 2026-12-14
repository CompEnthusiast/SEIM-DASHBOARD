import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Key, Lock, Loader2, AlertCircle, CheckCircle, ArrowLeft } from 'lucide-react'
import { api } from '../context/AuthContext'
import { BrandLogo } from '../components/BrandLogo'

export function ForgotPassword() {
  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const handleRequestToken = async (e) => {
    e.preventDefault()
    if (!email.trim()) {
      setError('Email is required')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await api.post('/auth/forgot-password', { email })
      setMessage(res.data.message)
      if (res.data.reset_token) {
        setToken(res.data.reset_token)
      }
      setStep(2)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to generate reset token')
    } finally {
      setLoading(false)
    }
  }

  const handleReset = async (e) => {
    e.preventDefault()
    if (!token.trim() || !newPassword || !confirmPassword) {
      setError('All fields are required')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await api.post('/auth/reset-password', {
        token,
        new_password: newPassword,
        confirm_password: confirmPassword
      })
      setMessage(res.data.message)
      setStep(3)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reset password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-dark-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/login" className="inline-flex mb-4">
            <BrandLogo size="lg" />
          </Link>
          <p className="eyebrow mb-1">/ CREDENTIAL RECOVERY</p>
          <h2 className="font-display text-2xl font-bold uppercase text-white">Reset your password</h2>
          <p className="font-mono text-xs text-dark-400 mt-1">Recover access to your AI-SIEM account</p>
        </div>

        <div className="card p-8">
          {error && (
            <div className="mb-4 flex items-center gap-3 p-3 bg-red-900/30 border border-red-500/30 rounded-lg text-sm text-red-300">
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="mb-4 flex items-center gap-3 p-3 bg-green-900/30 border border-green-500/30 rounded-lg text-sm text-green-300">
              <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleRequestToken} className="space-y-4">
              <div>
                <label htmlFor="reset-email" className="label">Account Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-500" />
                  <input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input pl-10"
                    placeholder="admin@ai-siem.local"
                    disabled={loading}
                  />
                </div>
              </div>
              <button type="submit" className="btn-primary w-full py-2.5" disabled={loading}>
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Request Reset Token'}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label htmlFor="token" className="label">Reset Token</label>
                <div className="relative">
                  <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-500" />
                  <input
                    id="token"
                    type="text"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    className="input pl-10 font-mono text-sm"
                    placeholder="Paste reset token"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="new_pw" className="label">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-500" />
                  <input
                    id="new_pw"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="input pl-10"
                    placeholder="••••••••"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="confirm_pw" className="label">Confirm Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-500" />
                  <input
                    id="confirm_pw"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="input pl-10"
                    placeholder="••••••••"
                  />
                </div>
              </div>
              <button type="submit" className="btn-primary w-full py-2.5" disabled={loading}>
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Update Password'}
              </button>
            </form>
          )}

          {step === 3 && (
            <Link to="/login" className="btn-primary w-full py-2.5">
              Back to Sign In
            </Link>
          )}

          <div className="mt-6 pt-4 border-t border-dark-700 text-center">
            <Link to="/login" className="inline-flex items-center gap-2 text-sm text-primary-400 hover:text-primary-300">
              <ArrowLeft className="w-4 h-4" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

