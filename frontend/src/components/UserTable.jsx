import { Mail, Phone, Calendar, Edit, Trash2, UserX, UserCheck, Lock } from 'lucide-react'
import { ProfileAvatar } from './ProfileAvatar'
import { RoleBadge } from './RoleBadge'

const statusConfig = {
  active: { label: 'Active', className: 'badge-success' },
  suspended: { label: 'Suspended', className: 'badge-warning' },
  pending: { label: 'Pending', className: 'badge-gray' }
}

export function UserTable({
  users,
  onEdit,
  onStatusChange,
  onResetPassword,
  onDelete,
  currentUserId,
  loading = false
}) {
  const columns = [
    { key: 'avatar', label: '', width: 'w-12' },
    { key: 'name', label: 'Operator', width: 'flex-1' },
    { key: 'email', label: 'Email', width: 'flex-1' },
    { key: 'role', label: 'Role', width: 'w-40' },
    { key: 'status', label: 'Status', width: 'w-32' },
    { key: 'created', label: 'Created', width: 'w-36' },
    { key: 'actions', label: 'Actions', width: 'w-36' }
  ]

  if (loading) {
    return (
      <div className="cyber-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-dark-800 border-b border-dark-700">
              <tr>
                {columns.map(col => (
                  <th key={col.key} className={`px-4 py-3 text-left font-mono text-[10px] font-medium text-dark-400 uppercase tracking-wider ${col.width}`}>
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-700">
              {[1, 2, 3].map(i => (
                <tr key={i} className="animate-pulse">
                  {columns.map(col => (
                    <td key={col.key} className={`px-4 py-3 ${col.width}`}>
                      <div className="h-4 bg-dark-700 rounded-sm w-3/4" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  if (!users.length) {
    return (
      <div className="cyber-card p-12 text-center">
        <Mail className="w-10 h-10 text-dark-600 mx-auto mb-3" />
        <p className="font-mono text-xs uppercase text-dark-400">No users found</p>
      </div>
    )
  }

  return (
    <div className="cyber-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-dark-800 border-b border-dark-700">
            <tr>
              {columns.map(col => (
                <th key={col.key} className={`px-4 py-3 text-left font-mono text-[10px] font-medium text-dark-400 uppercase tracking-wider ${col.width}`}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-dark-700">
            {users.map(user => {
              const config = statusConfig[user.status] || statusConfig.pending
              const isCurrentUser = user.id === currentUserId
              const canManage = !isCurrentUser && onEdit

              return (
                <tr key={user.id} className="hover:bg-dark-800/50 transition-colors">
                  <td className="px-4 py-3">
                    <ProfileAvatar
                      src={user.profile_image_url}
                      alt={user.full_name}
                      size="md"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-white">{user.full_name}</div>
                    {user.phone && (
                      <div className="flex items-center gap-1 font-mono text-xs text-dark-500 mt-0.5">
                        <Phone className="w-3 h-3" />
                        <span>{user.phone}</span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <a href={`mailto:${user.email}`} className="font-mono text-xs text-dark-300 hover:text-primary-400 transition-colors flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-primary-400" />
                      {user.email}
                    </a>
                  </td>
                  <td className="px-4 py-3">
                    <RoleBadge role={user.roles?.[0] || 'soc_viewer'} size="sm" />
                  </td>
                  <td className="px-4 py-3">
                    <span className={config.className}>{config.label}</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-dark-400">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {user.created_at ? new Date(user.created_at).toLocaleDateString() : '-'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {canManage && (
                      <div className="flex items-center gap-1">
                        {onEdit && (
                          <button onClick={() => onEdit(user)} className="btn-ghost p-1.5" title="Edit user">
                            <Edit className="w-4 h-4" />
                          </button>
                        )}
                        {onStatusChange && (
                          <button
                            onClick={() => onStatusChange(user, user.status === 'active' ? 'suspended' : 'active')}
                            className="btn-ghost p-1.5"
                            title={user.status === 'active' ? 'Suspend' : 'Activate'}
                          >
                            {user.status === 'active' ? <UserX className="w-4 h-4 text-amber-400" /> : <UserCheck className="w-4 h-4 text-emerald-400" />}
                          </button>
                        )}
                        {onResetPassword && (
                          <button onClick={() => onResetPassword(user)} className="btn-ghost p-1.5" title="Reset password">
                            <Lock className="w-4 h-4" />
                          </button>
                        )}
                        {onDelete && (
                          <button onClick={() => onDelete(user)} className="btn-ghost p-1.5 text-primary-400 hover:text-primary-300" title="Delete user">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
