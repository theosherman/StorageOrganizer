import { Hono } from 'hono'
import type { Bindings, Variables } from '@shared/types'

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>()

app.get('/health', (c) => c.json({ status: 'ok' }))

export default app
