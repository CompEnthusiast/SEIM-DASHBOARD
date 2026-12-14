import { BRAND_ATTRIBUTION } from '../utils/branding'

export function BrandLogo({ size = 'md', showSubtext = false, subtext = 'CYBER DEFENSE' }) {
  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-8 h-8',
    lg: 'w-10 h-10',
  }

  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-xl',
  }

  return (
    <div
      className="inline-flex items-center gap-3 select-none"
      title={`${BRAND_ATTRIBUTION.product} — Engineered by ${BRAND_ATTRIBUTION.author}`}
    >
      {/* Sharp Quantra-style rotated faceted crimson prism mark */}
      <svg
        viewBox="0 0 36 36"
        className={`${iconSizes[size]} flex-shrink-0`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <polygon points="18,2 34,18 18,34 2,18" fill="#991b1b" />
        <polygon points="18,2 34,18 18,18" fill="#ef4444" />
        <polygon points="18,2 2,18 18,18" fill="#dc2626" />
        <polygon points="18,18 34,18 18,34" fill="#b91c1c" />
        <polygon points="18,11 25,18 18,25 11,18" fill="#060607" />
        <polygon points="18,14 22,18 18,22 14,18" fill="#ef4444" />
      </svg>

      <div className="text-left leading-none">
        <span className={`font-display font-bold tracking-[0.14em] uppercase text-white block ${textSizes[size]}`}>
          AI-SIEM
        </span>
        {showSubtext && (
          <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-primary-400 block mt-1">
            {subtext}
          </span>
        )}
      </div>
    </div>
  )
}

