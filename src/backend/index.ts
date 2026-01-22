import { Hono } from 'hono'
import { cors } from 'hono/cors'
import type { Bindings, Variables } from '@shared/types'
import { authRoutes } from './routes/auth'
import { sessionMiddleware, tenantMiddleware } from './middleware/tenant'

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// CORS for local dev
app.use('*', cors({
  origin: ['http://localhost:5173'],
  credentials: true
}))

// Session middleware on all routes (populates session if exists)
app.use('*', sessionMiddleware)

// Auth routes (some protected, some public)
app.route('/auth', authRoutes)

// Health check
app.get('/health', (c) => c.json({ status: 'ok' }))

// Protected API routes will use tenantMiddleware
app.use('/api/*', tenantMiddleware)

export default app
