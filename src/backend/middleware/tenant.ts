import { createMiddleware } from 'hono/factory'
import { getCookie } from 'hono/cookie'
import type { Bindings, Variables } from '@shared/types'
import { validateSession } from './session'
import { TenantDB } from '../db/queries'

// Session middleware - validates session and populates context
export const sessionMiddleware = createMiddleware<{ Bindings: Bindings; Variables: Variables }>(
  async (c, next) => {
    const sessionId = getCookie(c, 'session_id')
    if (sessionId) {
      const session = await validateSession(c.env.KV_SESSIONS, sessionId)
      if (session) {
        c.set('session', session)
        c.set('userId', session.userId)
      }
    }
    await next()
  }
)

// Auth guard middleware - requires valid session
export const requireAuth = createMiddleware<{ Bindings: Bindings; Variables: Variables }>(
  async (c, next) => {
    if (!c.get('session')) {
      return c.json({ error: 'Unauthorized' }, 401)
    }
    await next()
  }
)

// Tenant middleware - injects TenantDB scoped to current user
export const tenantMiddleware = createMiddleware<{ Bindings: Bindings; Variables: Variables }>(
  async (c, next) => {
    const userId = c.get('userId')
    if (userId) {
      const db = new TenantDB(c.env.DB, userId)
      c.set('db', db)
    }
    await next()
  }
)
