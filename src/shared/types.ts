export type Bindings = {
  DB: D1Database
  KV_SESSIONS: KVNamespace
  R2_IMAGES: R2Bucket
  GOOGLE_CLIENT_ID: string
  GOOGLE_CLIENT_SECRET: string
}

export type Variables = {
  session?: Session
  userId?: string
  db?: TenantDB
}

export interface Session {
  userId: string
  email: string
  name: string
  pictureUrl?: string
  createdAt: number
  lastActivityAt: number
}

export interface TenantDB {
  // Placeholder for tenant-aware database wrapper
  // Will be implemented in auth phase
}
