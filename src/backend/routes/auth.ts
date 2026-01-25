import { Hono } from 'hono'
import { Google, generateCodeVerifier } from 'arctic'
import { setCookie, deleteCookie } from 'hono/cookie'
import { sign, verify } from 'hono/jwt'
import type { Bindings, Variables } from '@shared/types'
import { createSessionToken } from '../middleware/session'
import { TenantDB } from '../db/queries'

export const authRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()


// GET /auth/google - Start OAuth flow
authRoutes.get('/google', async (c) => {
  const origin = new URL(c.req.url).origin
  const codeVerifier = generateCodeVerifier()

  // Sign the OAuth state as JWT (includes code_verifier)
  const state = await sign(
    {
      v: codeVerifier, // code verifier
      o: origin, // origin for callback
      exp: Math.floor(Date.now() / 1000) + 600, // 10 min expiry
    },
    c.env.JWT_SECRET
  )

  const google = new Google(
    c.env.GOOGLE_CLIENT_ID,
    c.env.GOOGLE_CLIENT_SECRET,
    `${origin}/auth/callback`
  )
  const url = google.createAuthorizationURL(state, codeVerifier, ['openid', 'profile', 'email'])
  return c.redirect(url.toString())
})

// GET /auth/callback - Handle OAuth callback
authRoutes.get('/callback', async (c) => {
  const code = c.req.query('code')
  const state = c.req.query('state')

  if (!code || !state) {
    return c.text('Missing code or state', 400)
  }

  // Verify and decode the state JWT
  let oauthState: { v: string; o: string }
  try {
    oauthState = (await verify(state, c.env.JWT_SECRET, 'HS256')) as { v: string; o: string }
  } catch {
    return c.text('Invalid OAuth state', 400)
  }

  const codeVerifier = oauthState.v
  const origin = oauthState.o

  try {
    const google = new Google(
      c.env.GOOGLE_CLIENT_ID,
      c.env.GOOGLE_CLIENT_SECRET,
      `${origin}/auth/callback`
    )
    const tokens = await google.validateAuthorizationCode(code, codeVerifier)
    const accessToken = tokens.accessToken()

    // Fetch Google user info
    const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    const googleUser: { id: string; email: string; name?: string; picture?: string } =
      await res.json()

    // Find or create user
    const db = new TenantDB(c.env.DB, '') // No tenant for user lookup
    let user = await db.getUserByGoogleId(googleUser.id)
    if (!user) {
      user = await db.createUser({
        id: crypto.randomUUID(),
        googleId: googleUser.id,
        email: googleUser.email,
        name: googleUser.name,
        pictureUrl: googleUser.picture,
      })
    }

    // Create session token (JWT)
    const sessionToken = await createSessionToken(
      c.env.JWT_SECRET,
      user.id,
      user.email,
      user.name || '',
      user.pictureUrl || undefined
    )
    setCookie(c, 'session_id', sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      maxAge: 2592000, // 30 days
      path: '/',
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
  deleteCookie(c, 'session_id', { path: '/' })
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
      pictureUrl: session.pictureUrl,
    },
  })
})
