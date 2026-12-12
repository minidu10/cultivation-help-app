import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AsgardeoProvider, useAsgardeo } from '@asgardeo/react'
import { useAuth } from '../context/AuthContext'
import { wso2SignIn } from '../api/auth'
import { apiError } from '../utils/password'
import { KeyIcon } from './Icons'

/**
 * The WSO2 button and the hand-off to the backend.
 *
 * 1. Clicking sends the browser to WSO2 Identity Server.
 * 2. IS sends it back to /login with an authorization code, which the SDK
 *    exchanges for tokens (PKCE, no client secret).
 * 3. The ID token goes to POST /api/auth/wso2, which checks it and answers
 *    with normal AgroMaster tokens. From there on the app works exactly as
 *    after a password login.
 */
export default function Wso2SignInButton({ baseUrl, clientId, onError, spaced }) {
  return (
    <AsgardeoProvider
      baseUrl={baseUrl}
      clientId={clientId}
      afterSignInUrl={`${window.location.origin}/login`}
      scopes={['openid', 'profile', 'email']}
      // Only the ID token is needed. Without this the SDK also calls IS's
      // SCIM and organization APIs after sign-in, which this app never uses.
      preferences={{ user: { fetchUserProfile: false, fetchOrganizations: false } }}
    >
      <HandOff onError={onError} spaced={spaced} />
    </AsgardeoProvider>
  )
}

function HandOff({ onError, spaced }) {
  const { isSignedIn, signIn, getIdToken, clearSession } = useAsgardeo()
  const { login } = useAuth()
  const navigate = useNavigate()
  const [clicked, setClicked] = useState(false)
  const [failed, setFailed] = useState(false)
  const handedOff = useRef(false)

  // Keep the latest callbacks without re-running the hand-off when they change.
  const handlers = useRef({ onError, login, navigate, clearSession })
  useEffect(() => {
    handlers.current = { onError, login, navigate, clearSession }
  })

  // IS reports a cancelled or refused sign-in back on the redirect URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('error') && params.get('state')) {
      handlers.current.onError?.(params.get('error_description') || 'WSO2 sign-in was cancelled.')
    }
  }, [])

  useEffect(() => {
    if (!isSignedIn || handedOff.current) return
    handedOff.current = true
    const { onError: onErr, login: doLogin, navigate: go, clearSession: clear } = handlers.current

    getIdToken()
      .then((idToken) => wso2SignIn(idToken))
      .then(({ data: auth }) => {
        doLogin({
          fullName: auth.fullName, email: auth.email, city: auth.city,
          themePreference: auth.themePreference, desktopMode: auth.desktopMode,
        }, auth.token, auth.refreshToken)
        go('/dashboard')
      })
      .catch((err) => {
        setFailed(true)
        onErr?.(apiError(err, 'WSO2 sign-in failed. Please try again.'))
      })
      // The SDK keeps its own WSO2 session in sessionStorage. Left there, it
      // would sign the farmer straight back in the next time /login opens,
      // so logging out of AgroMaster would not stick.
      .finally(() => clear?.())
  }, [isSignedIn, getIdToken])

  const handleClick = () => {
    setClicked(true)
    setFailed(false)
    // Redirects to IS, so on success this promise never settles here.
    signIn().catch(() => {
      setClicked(false)
      onError?.('Could not reach WSO2 Identity Server. Please try again.')
    })
  }

  const busy = clicked || (isSignedIn && !failed)

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
        width: '100%', maxWidth: '400px', minHeight: '44px', margin: spaced ? '12px auto 0' : '0 auto',
        padding: '10px 18px', borderRadius: '999px',
        border: '1px solid var(--border-hover)', background: 'var(--bg-card)',
        color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: '14px',
        cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.7 : 1,
      }}
    >
      <KeyIcon size={18} />
      {busy ? 'Signing in with WSO2…' : 'Sign in with WSO2'}
    </button>
  )
}
