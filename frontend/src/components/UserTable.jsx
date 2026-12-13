import { Mail, Phone, Calendar, MoreVertical, Edit, Trash2, UserX, UserCheck, Shield, Lock } from 'lucide-react'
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
  permittedRoles,
  loading = false
}) {
  const columns = [
    { key: 'avatar', label: '', width: 'w-12' },
    { key: 'name', label: 'Name', width: 'flex-1' },
    { key: 'email', label: 'Email', width: 'flex-1' },
    { key: 'role', label: 'Role', width: 'w-40' },
    { key: 'status', label: 'Status', width: 'w-32' },
    { key: 'created', label: 'Created', width: 'w-36' },
    { key: 'actions', label: '', width: 'w-24' }
  ]

  if (loading) {
    return (
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-dark-800 border-b border-dark-700">
              <tr>
                {columns.map(col => (
                  <th key={col.key} className={`px-4 py-3 text-left text-xs font-medium text-dark-400 uppercase tracking-wider ${col.width}`}>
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
                      <div className="h-4 bg-dark-700 rounded w-3/4" />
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
      <div className="card p-12 text-center">
        <Mail className="w-12 h-12 text-dark-600 mx-auto mb-4" />
        <p className="text-dark-400">No users found</p>
      </div>
    )
  }

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-dark-800 border-b border-dark-700">
            <tr>
              {columns.map(col => (
                <th key={col.key} className={`px-4 py-3 text-left text-xs font-medium text-dark-400 uppercase tracking-wider ${col.width}`}>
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
                    <div className="font-medium text-dark-100">{user.full_name}</div>
                    {user.phone && (
                      <div className="flex items-center gap-1 text-xs text-dark-500 mt-0.5">
                        <Phone className="w-3 h-3" />
                        <span>{user.phone}</span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <a href={`mailto:${user.email}`} className="text-dark-300 hover:text-primary-400 transition-colors flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      {user.email}
                    </a>
                  </td>
                  <td className="px-4 py-3">
                    <RoleBadge role={user.roles?.[0] || 'soc_viewer'} size="sm" />
                  </td>
                  <td className="px-4 py-3">
                    <span className={config.className}>{config.label}</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-dark-400">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {user.created_at ? new Date(user.created_at).toLocaleDateString() : '-'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {canManage && (
                      <div className="flex items-center justify-end">
                        <div className="relative">
                          <button className="btn-ghost p-2">
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          <div className="absolute right-0 top-full mt-1 w-40 card py-1 shadow-lg border-dark-600 z-10">
                            {onEdit && (
                              <button
                                onClick={() => onEdit(user)}
                                className="w-full px-3 py-2 text-left text-sm text-dark-300 hover:bg-dark-800 flex items-center gap-2"
                              >
                                <Edit className="w-4 h-4" />
                                Edit
                              </button>
                            )}
                            {onStatusChange && (
                              <button
                                onClick={() => onStatusChange(user, user.status === 'active' ? 'suspended' : 'active')}
                                className="w-full px-3 py-2 text-left text-sm text-dark-300 hover:bg-dark-800 flex items-center gap-2"
                              >
                                {user.status === 'active' ? (
                                  <>
                                    <UserX className="w-4 h-4" />
                                    Suspend
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-4 h-4" />
                                    Activate
                                  </>
                                )}
                              </button>
                            )}
                            {onResetPassword && (
                              <button
                                onClick={() => onResetPassword(user)}
                                className="w-full px-3 py-2 text-left text-sm text-dark-300 hover:bg-dark-800 flex items-center gap-2"
                              >
                                <Lock className="w-4 h-4" />
                                Reset Password
                              </button>
                            )}
                            {onDelete && (
                              <button
                                onClick={() => onDelete(user)}
                                className="w-full px-3 py-2 text-left text-sm text-red-400 hover:bg-red-900/20 flex items-center gap-2"
                              >
                                <Trash2 className="w-4 h-4" />
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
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