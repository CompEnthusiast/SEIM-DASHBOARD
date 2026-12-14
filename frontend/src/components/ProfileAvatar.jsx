import { Camera, X } from 'lucide-react'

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
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-base',
    xl: 'w-20 h-20 text-lg',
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
          className={`${sizeClasses[size]} rounded-sm object-cover ring-1 ring-primary-500/40`}
        />
      ) : (
        <div className={`${sizeClasses[size]} rounded-sm bg-primary-600/20 border border-primary-500/40 flex items-center justify-center font-mono font-bold text-primary-400`}>
          {getInitials(alt)}
        </div>
      )}

      {editable && (
        <div className="absolute inset-0 rounded-sm bg-black/60 opacity-0 hover:opacity-100 transition-opacity duration-200 flex items-center justify-center cursor-pointer">
          <Camera className="w-5 h-5 text-white" />
        </div>
      )}

      {editable && onRemove && hasImage && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-sm bg-primary-600 text-white flex items-center justify-center hover:bg-primary-500 transition-colors"
          aria-label="Remove avatar"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  )
}
