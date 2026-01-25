import { verify, sign } from 'hono/jwt'
import type { Session } from '@shared/types'

const SESSION_EXPIRY_SECONDS = 30 * 24 * 60 * 60 // 30 days

export async function validateSessionToken(
  token: string,
  secret: string
): Promise<Session | null> {
  try {
    const payload = await verify(token, secret, 'HS256')
    return {
      userId: payload.sub as string,
      email: payload.email as string,
      name: payload.name as string,
      pictureUrl: payload.picture as string | undefined,
    }
  } catch {
    return null
  }
}

export async function createSessionToken(
  secret: string,
  userId: string,
  email: string,
  name: string,
  pictureUrl?: string
): Promise<string> {
  return sign(
    {
      sub: userId,
      email,
      name,
      picture: pictureUrl,
      exp: Math.floor(Date.now() / 1000) + SESSION_EXPIRY_SECONDS,
    },
    secret
  )
}
