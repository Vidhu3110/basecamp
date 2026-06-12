import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { AuthContext } from './AuthContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('dashboard_token')
    const username = localStorage.getItem('dashboard_user')

    if (!token || !username) {
      setLoading(false)
      return
    }

    api.me()
      .then((data) => {
        setUser({ username: data.username, token })
      })
      .catch(() => {
        localStorage.removeItem('dashboard_token')
        localStorage.removeItem('dashboard_user')
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = async (username, password) => {
    const res = await api.login({ username, password })
    localStorage.setItem('dashboard_token', res.token)
    localStorage.setItem('dashboard_user', res.username)
    setUser({ username: res.username, token: res.token })
    return res
  }

  const register = async (username, password) => {
    await api.register({ username, password })
    return login(username, password)
  }

  const logout = () => {
    localStorage.removeItem('dashboard_token')
    localStorage.removeItem('dashboard_user')
    localStorage.removeItem('dashboard_active_page')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
