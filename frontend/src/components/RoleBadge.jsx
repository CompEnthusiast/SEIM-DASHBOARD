import { Shield, Users, Search, Eye, Crown } from 'lucide-react'

const roleConfig = {
  super_admin: {
    label: 'Super Admin',
    icon: Crown,
    className: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
    description: 'Platform-wide administrator'
  },
  org_admin: {
    label: 'Org Admin',
    icon: Users,
    className: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
    description: 'Organisation administrator'
  },
  security_analyst: {
    label: 'Security Analyst',
    icon: Search,
    className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
    description: 'Security operations analyst'
  },
  soc_viewer: {
    label: 'SOC Viewer',
    icon: Eye,
    className: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
    description: 'Read-only dashboard access'
  }
}

export function RoleBadge({ role, size = 'md', showTooltip = false }) {
  const config = roleConfig[role] || roleConfig.soc_viewer
  const Icon = config.icon

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs gap-1',
    md: 'px-2.5 py-1 text-sm gap-1.5',
    lg: 'px-3 py-1.5 text-base gap-2'
  }

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium ${config.className} ${sizeClasses[size]}`}
      title={showTooltip ? config.description : undefined}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  )
}

export function RoleSelector({ value, onChange, permittedRoles, disabled = false }) {
  const options = permittedRoles.map(role => roleConfig[role]).filter(Boolean)

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className="input"
      aria-label="Select role"
    >
      {options.map(config => (
        <option key={config.label} value={Object.keys(roleConfig).find(k => roleConfig[k] === config)}>
          {config.label}
        </option>
      ))}
    </select>
  )
}

export function getRoleHierarchy() {
  return ['super_admin', 'org_admin', 'security_analyst', 'soc_viewer']
}

export function canAssignRole(currentUserRoles, targetRole) {
  const hierarchy = getRoleHierarchy()
  const currentHighest = currentUserRoles
    .map(r => hierarchy.indexOf(r))
    .filter(i => i !== -1)
    .sort((a, b) => a - b)[0]

  const targetIndex = hierarchy.indexOf(targetRole)

  return currentHighest !== undefined && targetIndex !== undefined && targetIndex >= currentHighest
}