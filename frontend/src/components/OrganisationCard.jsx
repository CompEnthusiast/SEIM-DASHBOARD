import { Building2, Users, Activity, Edit, Trash2, PauseCircle, PlayCircle } from 'lucide-react'

export function OrganisationCard({ organisation, stats, onEdit, onStatusChange, onDelete, showActions = true }) {
  const statusConfig = {
    active: { label: 'Active', className: 'badge-success', icon: Activity },
    suspended: { label: 'Suspended', className: 'badge-warning', icon: PauseCircle },
    pending: { label: 'Pending', className: 'badge-gray', icon: Building2 }
  }

  const config = statusConfig[organisation.status] || statusConfig.pending
  const StatusIcon = config.icon

  return (
    <div className="cyber-card p-5 hover:border-primary-500/60 transition-colors flex flex-col justify-between gap-4 overflow-hidden">
      <div className="flex items-start gap-3.5 min-w-0">
        <div className="w-11 h-11 rounded-sm bg-primary-600/20 border border-primary-500/40 flex items-center justify-center flex-shrink-0">
          {organisation.logo_url ? (
            <img src={organisation.logo_url} alt="" className="w-7 h-7 rounded-sm object-cover" />
          ) : (
            <Building2 className="w-5 h-5 text-primary-400" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base font-bold uppercase text-white truncate" title={organisation.name}>
            {organisation.name}
          </h3>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            <span className={config.className}>
              <StatusIcon className="w-3 h-3 mr-1" />
              {config.label}
            </span>
            <span className="font-mono text-[11px] text-dark-400">
              {new Date(organisation.created_at).toLocaleDateString()}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-dark-700 flex items-center justify-between gap-2">
        {stats ? (
          <div className="flex items-center gap-4 font-mono text-xs text-dark-300">
            <div className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-dark-400" />
              <span>{stats.total_users} users</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              <span>{stats.active_users} active</span>
            </div>
          </div>
        ) : (
          <div />
        )}

        {showActions && (
          <div className="flex items-center gap-1 flex-shrink-0">
            {onEdit && (
              <button
                onClick={onEdit}
                className="btn-ghost p-1.5"
                title="Edit organisation"
                aria-label="Edit organisation"
              >
                <Edit className="w-4 h-4" />
              </button>
            )}

            {onStatusChange && (
              <button
                onClick={() => onStatusChange(
                  organisation.id,
                  organisation.status === 'active' ? 'suspended' : 'active'
                )}
                className="btn-ghost p-1.5"
                title={organisation.status === 'active' ? 'Suspend organisation' : 'Activate organisation'}
                aria-label={organisation.status === 'active' ? 'Suspend organisation' : 'Activate organisation'}
              >
                {organisation.status === 'active' ? (
                  <PauseCircle className="w-4 h-4 text-amber-400" />
                ) : (
                  <PlayCircle className="w-4 h-4 text-emerald-400" />
                )}
              </button>
            )}

            {onDelete && (
              <button
                onClick={onDelete}
                className="btn-ghost p-1.5 text-primary-400 hover:text-primary-300"
                title="Delete organisation"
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
      <div className="cyber-card p-12 text-center">
        <Building2 className="w-12 h-12 text-dark-600 mx-auto mb-4" />
        <p className="font-mono text-xs uppercase text-dark-400">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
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
