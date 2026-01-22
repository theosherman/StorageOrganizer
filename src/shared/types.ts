export type Bindings = {
  DB: D1Database
  KV_SESSIONS: KVNamespace
  R2_IMAGES: R2Bucket
  GOOGLE_CLIENT_ID: string
  GOOGLE_CLIENT_SECRET: string
  FRONTEND_URL?: string
}

export interface Session {
  userId: string
  email: string
  name: string
  pictureUrl?: string
  createdAt: number
  lastActivityAt: number
}

// TenantDB interface for type checking
// Implementation in @backend/db/queries.ts
export interface TenantDB {
  readonly raw: unknown
  readonly userId: string
  getUserByGoogleId(googleId: string): Promise<unknown>
  createUser(data: { id: string; googleId: string; email: string; name?: string; pictureUrl?: string }): Promise<unknown>
  getUser(userId: string): Promise<unknown>
}

export type Variables = {
  session?: Session
  userId?: string
  db?: TenantDB
}
