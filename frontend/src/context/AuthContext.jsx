import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    const isAuthEndpoint = originalRequest?.url?.includes('/auth/login') ||
                          originalRequest?.url?.includes('/auth/register') ||
                          originalRequest?.url?.includes('/auth/refresh')
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true
      try {
        const refreshToken = localStorage.getItem('refresh_token')
        if (refreshToken) {
          const response = await axios.post(`${API_URL}/auth/refresh`, {}, {
            headers: { Authorization: `Bearer ${refreshToken}` }
          })
          const { access_token } = response.data
          localStorage.setItem('access_token', access_token)
          originalRequest.headers.Authorization = `Bearer ${access_token}`
          return api(originalRequest)
        }
      } catch (refreshError) {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchUser = useCallback(async () => {
    const token = localStorage.getItem('access_token')
    if (!token) {
      setLoading(false)
      return
    }

    try {
      const response = await api.get('/auth/me')
      setUser(response.data.user)
      setError(null)
    } catch (err) {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      setUser(null)
      setError('Session expired. Please log in again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchUser()
  }, [fetchUser])

  const login = async (email, password, rememberMe = false) => {
    setError(null)
    try {
      const response = await api.post('/auth/login', { email, password, remember_me: rememberMe })
      const { user: userData, access_token, refresh_token } = response.data

      localStorage.setItem('access_token', access_token)
      localStorage.setItem('refresh_token', refresh_token)

      setUser(userData)
      return { success: true, user: userData }
    } catch (err) {
      const message = err.response?.data?.error || 'Login failed. Please try again.'
      setError(message)
      return { success: false, error: message }
    }
  }

  const register = async ({ full_name, organisation_name, email, password, confirm_password }) => {
    setError(null)
    try {
      const response = await api.post('/auth/register', {
        full_name,
        organisation_name,
        email,
        password,
        confirm_password
      })
      const { user: userData, access_token, refresh_token } = response.data
      localStorage.setItem('access_token', access_token)
      localStorage.setItem('refresh_token', refresh_token)
      setUser(userData)
      return { success: true, user: userData }
    } catch (err) {
      const message = err.response?.data?.error || 'Registration failed. Please try again.'
      setError(message)
      return { success: false, error: message }
    }
  }

  const logout = async () => {
    try {
      await api.post('/auth/logout')
    } catch (err) {
      console.error('Logout error:', err)
    } finally {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      setUser(null)
    }
  }

  const updateUser = (userData) => {
    setUser(prev => prev ? { ...prev, ...userData } : null)
  }

  const hasRole = (roles) => {
    if (!user || !user.roles) return false
    const roleArray = Array.isArray(roles) ? roles : [roles]
    return user.roles.some(role => roleArray.includes(role))
  }

  const isSuperAdmin = () => hasRole('super_admin')
  const isOrgAdmin = () => hasRole(['org_admin', 'super_admin'])
  const isSecurityAnalyst = () => hasRole(['security_analyst', 'org_admin', 'super_admin'])
  const isSocViewer = () => hasRole(['soc_viewer', 'security_analyst', 'org_admin', 'super_admin'])

  const value = {
    user,
    loading,
    error,
    login,
    register,
    logout,
    updateUser,
    fetchUser,
    hasRole,
    isSuperAdmin,
    isOrgAdmin,
    isSecurityAnalyst,
    isSocViewer,
    api
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export { api }
