import { useState, useEffect } from 'react'
import { User, Phone, Camera, X, Loader2 } from 'lucide-react'
import { ProfileAvatar } from './ProfileAvatar'

export function EditProfileForm({ user, onUpdate, onAvatarUpload, onAvatarRemove, loading = false }) {
  const [formData, setFormData] = useState({
    full_name: '',
    phone: ''
  })
  const [avatarPreview, setAvatarPreview] = useState(null)
  const [errors, setErrors] = useState({})
  const [avatarError, setAvatarError] = useState('')

  useEffect(() => {
    if (user) {
      setFormData({
        full_name: user.full_name || '',
        phone: user.phone || ''
      })
    }
  }, [user])

  const validate = () => {
    const newErrors = {}
    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Full name is required'
    }
    if (formData.phone && formData.phone.length > 50) {
      newErrors.phone = 'Phone number too long'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validate()) return
    onUpdate(formData)
  }

  const handleAvatarSelect = (e) => {
    const file = e.target.files[0]
    if (!file) return

    setAvatarError('')

    if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type)) {
      setAvatarError('Invalid file type. Allowed: PNG, JPG, JPEG, GIF, WebP')
      e.target.value = ''
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarError('File too large. Maximum size: 5MB')
      e.target.value = ''
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      setAvatarPreview(event.target.result)
    }
    reader.readAsDataURL(file)

    const formData = new FormData()
    formData.append('avatar', file)
    onAvatarUpload(formData)
  }

  const handleAvatarRemove = () => {
    setAvatarPreview(null)
    onAvatarRemove()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center gap-6">
        <ProfileAvatar
          src={avatarPreview || user?.profile_image_url}
          alt={user?.full_name}
          size="2xl"
          editable
          onRemove={handleAvatarRemove}
        />
        <div className="flex-1">
          <label className="btn-secondary w-full sm:w-auto" htmlFor="avatar-upload">
            <Camera className="w-4 h-4 mr-2" />
            {avatarPreview || user?.profile_image_url ? 'Change Avatar' : 'Upload Avatar'}
          </label>
          <input
            id="avatar-upload"
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            onChange={handleAvatarSelect}
            className="hidden"
            disabled={loading}
          />
          {avatarError && <p className="text-red-400 text-sm mt-1">{avatarError}</p>}
          <p className="text-dark-400 text-sm mt-1">PNG, JPG, GIF, WebP · Max 5MB · 400x400px</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="full_name" className="label">Full Name</label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-500" />
            <input
              id="full_name"
              type="text"
              value={formData.full_name}
              onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
              className={`input pl-10 ${errors.full_name ? 'input-error' : ''}`}
              placeholder="Enter your full name"
              disabled={loading}
              required
            />
          </div>
          {errors.full_name && <p className="text-red-400 text-sm mt-1">{errors.full_name}</p>}
        </div>

        <div>
          <label htmlFor="phone" className="label">Phone Number</label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-500" />
            <input
              id="phone"
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
              className={`input pl-10 ${errors.phone ? 'input-error' : ''}`}
              placeholder="+1 (555) 000-0000"
              disabled={loading}
            />
          </div>
          {errors.phone && <p className="text-red-400 text-sm mt-1">{errors.phone}</p>}
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-dark-700">
        <button
          type="button"
          onClick={() => setFormData({ full_name: user?.full_name || '', phone: user?.phone || '' })}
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
              Saving...
            </>
          ) : (
            'Save Changes'
          )}
        </button>
      </div>
    </form>
  )
}