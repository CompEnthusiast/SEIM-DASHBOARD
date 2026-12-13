import { User, Camera, X } from 'lucide-react'

export function ProfileAvatar({
  src,
  alt,
  size = 'md',
  onClick,
  editable = false,
  onRemove
}) {
  const sizeClasses = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 text-base',
    lg: 'w-14 h-14 text-lg',
    xl: 'w-20 h-20 text-xl',
    '2xl': 'w-28 h-28 text-2xl'
  }

  const getInitials = (name) => {
    if (!name) return '?'
    return name
      .split(' ')
      .map(part => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  const hasImage = src && src !== '/default-avatar.png'

  return (
    <div className="relative inline-block" onClick={onClick}>
      {hasImage ? (
        <img
          src={src}
          alt={alt}
          className={`${sizeClasses[size]} rounded-full object-cover ring-2 ring-dark-700`}
        />
      ) : (
        <div className={`${sizeClasses[size]} rounded-full bg-primary-600/20 flex items-center justify-center ring-2 ring-dark-700 font-medium text-primary-400`}>
          {getInitials(alt)}
        </div>
      )}

      {editable && (
        <div className="absolute inset-0 rounded-full bg-black/50 opacity-0 hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
          <Camera className="w-5 h-5 text-white" />
        </div>
      )}

      {editable && onRemove && hasImage && (
        <button
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center hover:bg-red-700 transition-colors"
          aria-label="Remove avatar"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  )
}