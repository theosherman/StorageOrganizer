import type { Session } from '@shared/types'

const SESSION_TTL = 2592000 // 30 days in seconds

export async function createSession(
  kv: KVNamespace,
  userId: string,
  email: string,
  name: string,
  pictureUrl?: string
): Promise<string> {
  const sessionId = crypto.randomUUID()
  const session: Session = {
    userId,
    email,
    name,
    pictureUrl,
    createdAt: Date.now(),
    lastActivityAt: Date.now()
  }
  await kv.put(`session:${sessionId}`, JSON.stringify(session), { expirationTtl: SESSION_TTL })
  return sessionId
}

export async function validateSession(kv: KVNamespace, sessionId: string): Promise<Session | null> {
  const data = await kv.get(`session:${sessionId}`)
  if (!data) return null
  const session: Session = JSON.parse(data)
  // Renew TTL on activity
  session.lastActivityAt = Date.now()
  await kv.put(`session:${sessionId}`, JSON.stringify(session), { expirationTtl: SESSION_TTL })
  return session
}

export async function destroySession(kv: KVNamespace, sessionId: string): Promise<void> {
  await kv.delete(`session:${sessionId}`)
}
