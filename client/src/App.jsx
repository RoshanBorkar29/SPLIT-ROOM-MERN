import { Link, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom'
import { AuthPage } from './auth/AuthPage.jsx'
import { ProtectedRoute } from './auth/ProtectedRoute.jsx'
import { useAuth } from './auth/useAuth.js'
import { RoomWorkspace } from './rooms/RoomWorkspace.jsx'
import { RoomsPage } from './rooms/RoomsPage.jsx'
import './App.css'

function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/rooms" aria-label="SplitRoom home">
          <img className="brand-mark" src="/splitroom-mark.png" alt="" />
          <span>SplitRoom</span>
        </Link>
        <div className="account-menu">
          <span className="account-name">{user.name}</span>
          <button className="button button-quiet" onClick={handleLogout} type="button">
            Log out
          </button>
        </div>
      </header>
      <main className="page-content">
        <Outlet />
      </main>
    </div>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/rooms" element={<RoomsPage />} />
        <Route path="/rooms/:roomId" element={<RoomWorkspace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
