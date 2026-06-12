import { createContext, useContext } from 'react'
import { api } from '../utils/api'

export const AuthContext = createContext(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    const token = localStorage.getItem('dashboard_token')
    const username = localStorage.getItem('dashboard_user')
    const fallbackUser = token && username ? { username, token } : null

    const login = async (u, p) => {
      const res = await api.login({ username: u, password: p })
      localStorage.setItem('dashboard_token', res.token)
      localStorage.setItem('dashboard_user', res.username)
      window.location.reload()
      return res
    }

    return {
      user: fallbackUser,
      loading: false,
      login,
      register: async (u, p) => {
        await api.register({ username: u, password: p })
        return login(u, p)
      },
      logout: () => {
        localStorage.removeItem('dashboard_token')
        localStorage.removeItem('dashboard_user')
        localStorage.removeItem('dashboard_active_page')
        window.location.reload()
      }
    }
  }
  return context
}
