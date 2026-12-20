import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getApiErrorMessage } from '../api/client.js'
import { useAuth } from './useAuth.js'

export function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { login, register, restoreError } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (isRegister && password !== confirmPassword) {
      setError('Your passwords do not match. Please try again.')
      return
    }

    setSubmitting(true)
    try {
      const accountDetails = isRegister
        ? { name: name.trim(), email: email.trim(), password }
        : { email: email.trim(), password }
      if (isRegister) {
        await register(accountDetails)
      } else {
        await login(accountDetails)
      }
      navigate(location.state?.from?.pathname || '/rooms', { replace: true })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-intro">
        <Link className="brand" to="/" aria-label="SplitRoom home">
          <img className="brand-mark" src="/splitroom-mark.png" alt="" />
          <span>SplitRoom</span>
        </Link>
        <span className="eyebrow">GOOD PLANS, SHARED FAIRLY</span>
        <h1>Less settling. More living.</h1>
        <p>
          One place for the shared costs that come with trips, homes, and
          everything in between.
        </p>
        <div className="auth-note">
          <span className="auth-note-mark" aria-hidden="true">✓</span>
          <span>Keep the group in sync without keeping score.</span>
        </div>
      </section>

      <section className="auth-panel" aria-labelledby="auth-heading">
        <span className="eyebrow">{isRegister ? 'GET STARTED' : 'WELCOME BACK'}</span>
        <h2 id="auth-heading">{isRegister ? 'Create your account' : 'Log in to Split-Room'}</h2>
        <p className="auth-subtitle">
          {isRegister
            ? 'A few details and you’re ready to share.'
            : 'Pick up right where your group left off.'}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegister && (
            <label className="form-field" htmlFor="name">
              <span>Your name</span>
              <input
                autoComplete="name"
                id="name"
                onChange={(event) => setName(event.target.value)}
                placeholder="Jordan Lee"
                required
                value={name}
              />
            </label>
          )}
          <label className="form-field" htmlFor="email">
            <span>Email address</span>
            <input
              autoComplete="email"
              id="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              type="email"
              value={email}
            />
          </label>
          <label className="form-field" htmlFor="password">
            <span>Password</span>
            <input
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              id="password"
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              required
              type="password"
              value={password}
            />
          </label>
          {isRegister && (
            <label className="form-field" htmlFor="confirm-password">
              <span>Confirm password</span>
              <input
                autoComplete="new-password"
                id="confirm-password"
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Type your password again"
                required
                type="password"
                value={confirmPassword}
              />
            </label>
          )}
          {(error || restoreError) && (
            <p className="form-error" role="alert">{error || restoreError}</p>
          )}
          <button className="button button-primary button-wide auth-submit" disabled={submitting} type="submit">
            {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
            <span aria-hidden="true">→</span>
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? 'Already have an account?' : 'New to Split-Room?'}{' '}
          <Link to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Log in' : 'Create an account'}
          </Link>
        </p>
      </section>
    </main>
  )
}
