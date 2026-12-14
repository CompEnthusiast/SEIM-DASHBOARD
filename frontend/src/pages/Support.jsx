import { Link } from 'react-router-dom'
import { Mail, Terminal, KeyRound, ArrowLeft } from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'

export function Support() {
  return (
    <div className="min-h-screen bg-dark-950 flex items-center justify-center p-4">
      <div className="w-full max-w-lg card p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-dark-700 pb-4">
          <BrandLogo size="md" showSubtext subtext="SOC SUPPORT DESK" />
          <span className="eyebrow">/ HELP</span>
        </div>

        <div className="space-y-4 text-sm text-dark-300">
          <div className="bg-dark-800 p-4 rounded-lg border border-dark-700 flex gap-3">
            <KeyRound className="w-5 h-5 text-primary-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-dark-100">Locked out or forgot credentials?</p>
              <p className="text-dark-400 mt-1">
                Use the <Link to="/forgot-password" className="text-primary-400 hover:underline">Forgot Password</Link> flow or ask your Organisation Administrator to trigger a password reset.
              </p>
            </div>
          </div>

          <div className="bg-dark-800 p-4 rounded-lg border border-dark-700 flex gap-3">
            <Terminal className="w-5 h-5 text-primary-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-dark-100">AI Detection Engine</p>
              <p className="text-dark-400 mt-1">
                Configure Gemini or OpenAI keys in Settings or <code className="text-primary-300">backend/.env</code>. Local ML anomaly detection runs automatically as a fallback.
              </p>
            </div>
          </div>

          <div className="bg-dark-800 p-4 rounded-lg border border-dark-700 flex gap-3">
            <Mail className="w-5 h-5 text-primary-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-dark-100">SOC Escalation Desk</p>
              <p className="text-dark-400 mt-1">Contact your internal security team at <span className="text-dark-200">soc-admin@ai-siem.local</span>.</p>
            </div>
          </div>
        </div>

        <Link to="/login" className="btn-secondary w-full gap-2">
          <ArrowLeft className="w-4 h-4" />
          Back to Sign In
        </Link>
      </div>
    </div>
  )
}

