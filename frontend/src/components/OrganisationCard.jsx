import { Building2, Users, Shield, Activity, MoreVertical, Edit, Trash2, PauseCircle, PlayCircle } from 'lucide-react'
import { RoleBadge } from './RoleBadge'

export function OrganisationCard({ organisation, stats, onEdit, onStatusChange, onDelete, showActions = true }) {
  const statusConfig = {
    active: { label: 'Active', className: 'badge-success', icon: Activity },
    suspended: { label: 'Suspended', className: 'badge-warning', icon: PauseCircle },
    pending: { label: 'Pending', className: 'badge-gray', icon: Shield }
  }

  const config = statusConfig[organisation.status] || statusConfig.pending
  const StatusIcon = config.icon

  return (
    <div className="card p-6 hover:border-primary-500/50 transition-colors">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-primary-600/20 flex items-center justify-center flex-shrink-0">
            {organisation.logo_url ? (
              <img src={organisation.logo_url} alt="" className="w-8 h-8 rounded-lg object-cover" />
            ) : (
              <Building2 className="w-6 h-6 text-primary-400" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-dark-100 truncate">{organisation.name}</h3>
            <div className="flex items-center gap-2 mt-1">
              <span className={config.className}>
                <StatusIcon className="w-3 h-3 mr-1" />
                {config.label}
              </span>
              <span className="text-xs text-dark-500">Created {new Date(organisation.created_at).toLocaleDateString()}</span>
            </div>
          </div>
        </div>

        {stats && (
          <div className="flex items-center gap-6 text-sm text-dark-400 hidden md:flex flex-shrink-0">
            <div className="flex items-center gap-1">
              <Users className="w-4 h-4" />
              <span>{stats.total_users} users</span>
            </div>
            <div className="flex items-center gap-1">
              <Activity className="w-4 h-4 text-green-500" />
              <span>{stats.active_users} active</span>
            </div>
          </div>
        )}

        {showActions && (
          <div className="flex items-center gap-2 flex-shrink-0">
            {onEdit && (
              <button
                onClick={onEdit}
                className="btn-ghost p-2"
                aria-label="Edit organisation"
              >
                <Edit className="w-4 h-4" />
              </button>
            )}

            {onStatusChange && (
              <button
                onClick={() => onStatusChange(
                  organisation.status === 'active' ? 'suspended' : 'active'
                )}
                className="btn-ghost p-2"
                aria-label={organisation.status === 'active' ? 'Suspend organisation' : 'Activate organisation'}
              >
                {organisation.status === 'active' ? (
                  <PauseCircle className="w-4 h-4" />
                ) : (
                  <PlayCircle className="w-4 h-4" />
                )}
              </button>
            )}

            {onDelete && (
              <button
                onClick={onDelete}
                className="btn-ghost p-2 text-red-400 hover:text-red-300"
                aria-label="Delete organisation"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function OrganisationList({ organisations, statsMap, onEdit, onStatusChange, onDelete, emptyMessage = 'No organisations found' }) {
  if (!organisations.length) {
    return (
      <div className="card p-12 text-center">
        <Building2 className="w-12 h-12 text-dark-600 mx-auto mb-4" />
        <p className="text-dark-400">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {organisations.map(org => (
        <OrganisationCard
          key={org.id}
          organisation={org}
          stats={statsMap?.[org.id]}
          onEdit={() => onEdit?.(org)}
          onStatusChange={onStatusChange}
          onDelete={() => onDelete?.(org)}
        />
      ))}
    </div>
  )
}