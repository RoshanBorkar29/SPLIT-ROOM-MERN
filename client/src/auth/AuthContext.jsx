import { useCallback, useEffect, useMemo, useState } from 'react'
import { getApiErrorMessage } from '../api/client.js'
import { getCurrentAccount, loginAccount, registerAccount } from '../api/auth.js'
import { AuthContext } from './authContext.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [restoreError, setRestoreError] = useState('')
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem('split-room-token')),
  )

  useEffect(() => {
    localStorage.removeItem('split-room-demo-user')
    localStorage.removeItem('split-room-demo-rooms')
    localStorage.removeItem('split-room-demo-expenses')
    localStorage.removeItem('split-room-demo-settlements')

    const token = localStorage.getItem('split-room-token')
    if (!token) {
      return
    }

    getCurrentAccount()
      .then(setUser)
      .catch((error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('split-room-token')
          return
        }
        setRestoreError(getApiErrorMessage(error))
      })
      .finally(() => setLoading(false))
  }, [])

  const authenticate = useCallback(async (request) => {
    const { token, user: authenticatedUser } = await request
    localStorage.setItem('split-room-token', token)
    setRestoreError('')
    setUser(authenticatedUser)
    return authenticatedUser
  }, [])

  const login = useCallback(
    (details) => authenticate(loginAccount(details)),
    [authenticate],
  )
  const register = useCallback(
    (details) => authenticate(registerAccount(details)),
    [authenticate],
  )
  const logout = useCallback(() => {
    localStorage.removeItem('split-room-token')
    setUser(null)
  }, [])

  const authValue = useMemo(
    () => ({
      user,
      loading,
      restoreError,
      login,
      register,
      logout,
    }),
    [user, loading, restoreError, login, register, logout],
  )

  return <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
}
