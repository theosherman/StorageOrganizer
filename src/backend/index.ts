import { Hono } from 'hono'
import { cors } from 'hono/cors'
import type { Bindings, Variables } from '@shared/types'
import { authRoutes } from './routes/auth'
import { sessionMiddleware, tenantMiddleware } from './middleware/tenant'
import { locationsRouter } from './routes/locations'
import { containersRouter } from './routes/containers'
import { itemsRouter } from './routes/items'
import { photosRouter } from './routes/photos'
import { search } from './routes/search'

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

// API routes
app.route('/api/locations', locationsRouter)
app.route('/api/containers', containersRouter)
app.route('/api/items', itemsRouter)
app.route('/api/photos', photosRouter)
app.route('/api/search', search)

export default app
