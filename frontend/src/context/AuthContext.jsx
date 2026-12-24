import { createContext, useContext, useState, useEffect } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/auth/me')
      .then((r) => setUser(r.data))
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  const login = async (identifier, password) => {
    const r = await api.post('/auth/login', { username: identifier, password })
    setUser(r.data)
    return r.data
  }

  const register = async (username, email, password) => {
    const r = await api.post('/auth/register', { username, email, password })
    setUser(r.data)
    return r.data
  }

  const logout = async () => {
    await api.post('/auth/logout')
    setUser(null)
  }

  const updateTheme = async (theme) => {
    await api.patch('/auth/me', { theme })
    setUser((u) => ({ ...u, theme }))
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateTheme }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
