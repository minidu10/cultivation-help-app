import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { http, HttpResponse, server } from '../test/server'
import { renderWithApp } from '../test/render'
import Wso2SignIn from './Wso2SignIn'

// The SDK itself talks to a real Identity Server; what is tested here is this
// app's side: when the button shows, and the hand-off of the ID token.
const sdk = vi.hoisted(() => ({
  isSignedIn: false,
  signIn: null,
  getIdToken: null,
  clearSession: null,
}))

vi.mock('@asgardeo/react', () => ({
  AsgardeoProvider: ({ children }) => children,
  useAsgardeo: () => sdk,
}))

const WSO2_CONFIG = {
  googleClientId: '', googleEnabled: false,
  wso2BaseUrl: 'https://localhost:9443', wso2ClientId: 'client-1', wso2Enabled: true,
}

function renderLogin() {
  const onError = vi.fn()
  renderWithApp(
    <Routes>
      <Route path="/login" element={<Wso2SignIn onError={onError} />} />
      <Route path="/dashboard" element={<p>Dashboard</p>} />
    </Routes>,
    { route: '/login' },
  )
  return { onError }
}

describe('Sign in with WSO2', () => {
  beforeEach(() => {
    sdk.isSignedIn = false
    sdk.signIn = vi.fn(() => new Promise(() => {}))
    sdk.getIdToken = vi.fn(() => Promise.resolve('wso2-id-token'))
    sdk.clearSession = vi.fn()
  })

  it('stays hidden until the backend reports WSO2 configured', async () => {
    renderLogin()
    // The default handler reports nothing configured.
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByRole('button', { name: /wso2/i })).not.toBeInTheDocument()
  })

  it('sends the browser to Identity Server when clicked', async () => {
    server.use(http.get('/api/auth/config', () => HttpResponse.json(WSO2_CONFIG)))
    renderLogin()

    await userEvent.click(await screen.findByRole('button', { name: 'Sign in with WSO2' }))

    expect(sdk.signIn).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: /Signing in with WSO2/ })).toBeDisabled()
  })

  it('swaps the ID token for AgroMaster tokens and forgets the WSO2 session', async () => {
    sdk.isSignedIn = true
    let posted
    server.use(
      http.get('/api/auth/config', () => HttpResponse.json(WSO2_CONFIG)),
      http.post('/api/auth/wso2', async ({ request }) => {
        posted = await request.json()
        return HttpResponse.json({
          token: 'access-w', refreshToken: 'refresh-w', fullName: 'Nimal Perera',
          email: 'nimal@example.com', city: null, themePreference: 'LIGHT', desktopMode: false,
        })
      }),
    )

    renderLogin()

    expect(await screen.findByText('Dashboard')).toBeInTheDocument()
    expect(posted).toEqual({ idToken: 'wso2-id-token' })
    expect(localStorage.getItem('token')).toBe('access-w')
    expect(JSON.parse(localStorage.getItem('user')).email).toBe('nimal@example.com')
    await waitFor(() => expect(sdk.clearSession).toHaveBeenCalled())
  })

  it('shows the backend reason when the token is refused', async () => {
    sdk.isSignedIn = true
    server.use(
      http.get('/api/auth/config', () => HttpResponse.json(WSO2_CONFIG)),
      http.post('/api/auth/wso2', () => HttpResponse.json(
        { message: 'Your WSO2 account has no email' }, { status: 400 })),
    )

    const { onError } = renderLogin()

    await waitFor(() => expect(onError).toHaveBeenCalledWith('Your WSO2 account has no email'))
    expect(localStorage.getItem('token')).toBeNull()
    expect(sdk.clearSession).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Sign in with WSO2' })).toBeEnabled()
  })
})
