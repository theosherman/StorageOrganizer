import { drizzle } from 'drizzle-orm/d1'
import { eq } from 'drizzle-orm'
import * as schema from './schema'

export class TenantDB {
  private db: ReturnType<typeof drizzle>
  private tenantId: string

  constructor(d1: D1Database, tenantId: string) {
    this.db = drizzle(d1)
    this.tenantId = tenantId
  }

  get raw() {
    return this.db
  }

  get userId() {
    return this.tenantId
  }

  // User methods (admin only - no tenant filter needed for user lookup)
  async getUserByGoogleId(googleId: string) {
    return this.db.select().from(schema.users).where(eq(schema.users.googleId, googleId)).get()
  }

  async createUser(data: { id: string; googleId: string; email: string; name?: string; pictureUrl?: string }) {
    return this.db.insert(schema.users).values(data).returning().get()
  }

  async getUser(userId: string) {
    return this.db.select().from(schema.users).where(eq(schema.users.id, userId)).get()
  }
}
