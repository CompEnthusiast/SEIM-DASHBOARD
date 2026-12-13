import { useState } from 'react'
import { Lock, Eye, EyeOff, Check, Loader2, AlertCircle } from 'lucide-react'

const passwordRequirements = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter', test: (p) => /[a-z]/.test(p) },
  { label: 'One number', test: (p) => /\d/.test(p) },
  { label: 'One special character', test: (p) => /[!@#$%^&*(),.?":{}|<>]/.test(p) }
]

export function ChangePasswordForm({ onSubmit, loading = false }) {
  const [formData, setFormData] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  })
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [errors, setErrors] = useState({})
  const [submitted, setSubmitted] = useState(false)

  const validate = () => {
    const newErrors = {}

    if (!formData.current_password) {
      newErrors.current_password = 'Current password is required'
    }

    if (!formData.new_password) {
      newErrors.new_password = 'New password is required'
    } else {
      passwordRequirements.forEach(req => {
        if (!req.test(formData.new_password)) {
          newErrors.new_password = req.label
        }
      })
    }

    if (formData.new_password !== formData.confirm_password) {
      newErrors.confirm_password = 'Passwords do not match'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setSubmitted(true)
    if (validate()) {
      onSubmit(formData)
    }
  }

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  const PasswordInput = ({
    label,
    name,
    value,
    onChange,
    show,
    onToggleShow,
    error,
    requirements = []
  }) => (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <div className="relative">
        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-500" />
        <input
          id={name}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`input pl-10 pr-12 ${error ? 'input-error' : ''}`}
          disabled={loading}
          autoComplete={name === 'current_password' ? 'current-password' : 'new-password'}
        />
        <button
          type="button"
          onClick={onToggleShow}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-500 hover:text-dark-300"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
        </button>
      </div>
      {error && (
        <p className="text-red-400 text-sm mt-1 flex items-center gap-1">
          <AlertCircle className="w-4 h-4" />
          {error}
        </p>
      )}
      {requirements.length > 0 && (
        <div className="mt-2 space-y-1">
          {requirements.map((req, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              {req.test(value) ? (
                <Check className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
              ) : (
                <div className="w-3.5 h-3.5 border border-dark-600 rounded flex-shrink-0" />
              )}
              <span className={req.test(value) ? 'text-green-400' : 'text-dark-500'}>
                {req.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <PasswordInput
        label="Current Password"
        name="current_password"
        value={formData.current_password}
        onChange={(v) => handleChange('current_password', v)}
        show={showCurrent}
        onToggleShow={() => setShowCurrent(!showCurrent)}
        error={errors.current_password}
      />

      <PasswordInput
        label="New Password"
        name="new_password"
        value={formData.new_password}
        onChange={(v) => handleChange('new_password', v)}
        show={showNew}
        onToggleShow={() => setShowNew(!showNew)}
        error={errors.new_password}
        requirements={passwordRequirements}
      />

      <PasswordInput
        label="Confirm New Password"
        name="confirm_password"
        value={formData.confirm_password}
        onChange={(v) => handleChange('confirm_password', v)}
        show={showConfirm}
        onToggleShow={() => setShowConfirm(!showConfirm)}
        error={errors.confirm_password}
      />

      <div className="flex justify-end gap-3 pt-4 border-t border-dark-700">
        <button
          type="button"
          onClick={() => {
            setFormData({ current_password: '', new_password: '', confirm_password: '' })
            setErrors({})
            setSubmitted(false)
          }}
          className="btn-secondary"
          disabled={loading}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="btn-primary"
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Updating...
            </>
          ) : (
            'Change Password'
          )}
        </button>
      </div>
    </form>
  )
}