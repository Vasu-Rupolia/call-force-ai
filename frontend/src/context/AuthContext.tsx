import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import api from '../lib/api'

export interface User {
  id: number
  name: string
  email: string
  role: 'super_admin' | 'finance' | 'support'
}

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const logout = useCallback(async () => {
    try {
      await api.post('/logout')
    } catch {
      // Clear local authentication even if the API request fails.
    } finally {
      localStorage.removeItem('call_force_token')
      setUser(null)
    }
  }, [])

  useEffect(() => {
    const token = localStorage.getItem('call_force_token')

    if (!token) {
      setLoading(false)
      return
    }

    api.get('/me')
      .then((response) => setUser(response.data.user))
      .catch(() => {
        localStorage.removeItem('call_force_token')
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = async (email: string, password: string) => {
    const response = await api.post('/login', { email, password })

    localStorage.setItem('call_force_token', response.data.token)
    setUser(response.data.user)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return context
}