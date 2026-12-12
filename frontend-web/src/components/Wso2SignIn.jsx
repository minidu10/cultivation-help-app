import { Component, Suspense, lazy, useEffect, useState } from 'react'
import { getAuthConfig } from '../api/auth'

// WSO2's SDK is large (about 140 KB gzipped), so it lives in its own chunk.
// It is downloaded only when the backend reports WSO2 configured, and the
// login page renders without waiting for it.
const Wso2SignInButton = lazy(() => import('./Wso2SignInButton'))

/** A failed chunk download (offline, new deploy) hides the button instead of breaking the page. */
class HideOnError extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

/**
 * "Sign in with WSO2", shown only when GET /api/auth/config says WSO2 is set
 * up, exactly like the Google button. Until then nothing renders, which keeps
 * the live site unchanged before the WSO2_* settings exist.
 */
export default function Wso2SignIn({ onError }) {
  const [config, setConfig] = useState(null)

  useEffect(() => {
    let cancelled = false
    getAuthConfig()
      .then(({ data }) => {
        if (!cancelled && data.wso2Enabled) setConfig(data)
      })
      .catch(() => {
        // Email and password still work, so this stays silent.
      })
    return () => { cancelled = true }
  }, [])

  if (!config) return null

  return (
    <div>
      {/* The Google button brings its own "or" line; without it, this needs one. */}
      {!config.googleEnabled && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '20px 0' }}>
          <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          <span style={{
            fontFamily: 'var(--font-body)', fontSize: '11px', fontWeight: 600,
            color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.5px',
          }}>or</span>
          <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
        </div>
      )}
      <HideOnError>
        <Suspense fallback={<div style={{ minHeight: '44px', marginTop: config.googleEnabled ? '12px' : 0 }} />}>
          <Wso2SignInButton
            baseUrl={config.wso2BaseUrl}
            clientId={config.wso2ClientId}
            onError={onError}
            spaced={config.googleEnabled}
          />
        </Suspense>
      </HideOnError>
    </div>
  )
}
