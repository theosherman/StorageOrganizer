import { Hono } from 'hono'
import { Google, generateState, generateCodeVerifier } from 'arctic'
import { setCookie, getCookie, deleteCookie } from 'hono/cookie'
import type { Bindings, Variables } from '@shared/types'
import { createSession, destroySession } from '../middleware/session'
import { TenantDB } from '../db/queries'

export const authRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// GET /auth/google - Start OAuth flow
authRoutes.get('/google', async (c) => {
  const origin = new URL(c.req.url).origin
  const google = new Google(
    c.env.GOOGLE_CLIENT_ID,
    c.env.GOOGLE_CLIENT_SECRET,
    `${origin}/auth/callback`
  )
  const state = generateState()
  const codeVerifier = generateCodeVerifier()

  // Store in httpOnly cookies (10 min expiry)
  setCookie(c, 'oauth_state', state, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    maxAge: 600,
    path: '/'
  })
  setCookie(c, 'oauth_code_verifier', codeVerifier, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    maxAge: 600,
    path: '/'
  })

  const url = google.createAuthorizationURL(state, codeVerifier, ['openid', 'profile', 'email'])
  return c.redirect(url.toString())
})

// GET /auth/callback - Handle OAuth callback
authRoutes.get('/callback', async (c) => {
  const code = c.req.query('code')
  const state = c.req.query('state')
  const storedState = getCookie(c, 'oauth_state')
  const codeVerifier = getCookie(c, 'oauth_code_verifier')

  // CSRF validation
  if (!code || !state || !storedState || state !== storedState || !codeVerifier) {
    return c.text('Invalid OAuth state', 400)
  }

  // Clear OAuth cookies
  deleteCookie(c, 'oauth_state', { path: '/' })
  deleteCookie(c, 'oauth_code_verifier', { path: '/' })

  try {
    const origin = new URL(c.req.url).origin
    const google = new Google(
      c.env.GOOGLE_CLIENT_ID,
      c.env.GOOGLE_CLIENT_SECRET,
      `${origin}/auth/callback`
    )
    const tokens = await google.validateAuthorizationCode(code, codeVerifier)
    const accessToken = tokens.accessToken()

    // Fetch Google user info
    const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` }
    })
    const googleUser: { id: string; email: string; name?: string; picture?: string } = await res.json()

    // Find or create user
    const db = new TenantDB(c.env.DB, '') // No tenant for user lookup
    let user = await db.getUserByGoogleId(googleUser.id)
    if (!user) {
      user = await db.createUser({
        id: crypto.randomUUID(),
        googleId: googleUser.id,
        email: googleUser.email,
        name: googleUser.name,
        pictureUrl: googleUser.picture
      })
    }

    // Create session
    const sessionId = await createSession(
      c.env.KV_SESSIONS,
      user.id,
      user.email,
      user.name || '',
      user.pictureUrl || undefined
    )
    setCookie(c, 'session_id', sessionId, {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      maxAge: 2592000, // 30 days
      path: '/'
    })

    const frontendUrl = c.env.FRONTEND_URL || origin
    return c.redirect(frontendUrl)
  } catch (e) {
    console.error('OAuth error:', e)
    return c.text('Authentication failed', 500)
  }
})

// POST /auth/signout - Destroy session
authRoutes.post('/signout', async (c) => {
  const sessionId = getCookie(c, 'session_id')
  if (sessionId) {
    await destroySession(c.env.KV_SESSIONS, sessionId)
    deleteCookie(c, 'session_id', { path: '/' })
  }
  return c.json({ success: true })
})

// GET /auth/me - Get current user
authRoutes.get('/me', async (c) => {
  const session = c.get('session')
  if (!session) return c.json({ user: null })
  return c.json({
    user: {
      email: session.email,
      name: session.name,
      pictureUrl: session.pictureUrl
    }
  })
})
