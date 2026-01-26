import { drizzle } from 'drizzle-orm/d1'
import { eq, and, count, or, ilike, sql } from 'drizzle-orm'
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

  // Location methods
  async getLocations() {
    return this.db.select().from(schema.locations).where(eq(schema.locations.userId, this.tenantId)).all()
  }

  async getLocation(id: string) {
    return this.db.select().from(schema.locations).where(and(eq(schema.locations.id, id), eq(schema.locations.userId, this.tenantId))).get()
  }

  async createLocation(data: { name: string; description?: string }) {
    return this.db.insert(schema.locations).values({ id: crypto.randomUUID(), userId: this.tenantId, ...data }).returning().get()
  }

  async updateLocation(id: string, data: { name?: string; description?: string }) {
    return this.db.update(schema.locations).set({ ...data, updatedAt: new Date() }).where(and(eq(schema.locations.id, id), eq(schema.locations.userId, this.tenantId))).returning().get()
  }

  async deleteLocation(id: string) {
    return this.db.delete(schema.locations).where(and(eq(schema.locations.id, id), eq(schema.locations.userId, this.tenantId))).returning().get()
  }

  async getLocationStats(id: string) {
    const result = await this.db.select({ count: count() }).from(schema.containers).where(and(eq(schema.containers.locationId, id), eq(schema.containers.userId, this.tenantId))).get()
    return result?.count || 0
  }

  // Container methods
  async getContainers() {
    return this.db.select().from(schema.containers).where(eq(schema.containers.userId, this.tenantId)).all()
  }

  async getContainersByLocation(locationId: string) {
    return this.db.select().from(schema.containers).where(and(eq(schema.containers.locationId, locationId), eq(schema.containers.userId, this.tenantId))).all()
  }

  async getContainer(id: string) {
    return this.db.select().from(schema.containers).where(and(eq(schema.containers.id, id), eq(schema.containers.userId, this.tenantId))).get()
  }

  async createContainer(data: { locationId: string; name: string; description?: string; photoKey?: string; colorLabel?: string }) {
    return this.db.insert(schema.containers).values({ id: crypto.randomUUID(), userId: this.tenantId, ...data }).returning().get()
  }

  async updateContainer(id: string, data: { name?: string; description?: string; photoKey?: string; colorLabel?: string }) {
    return this.db.update(schema.containers).set({ ...data, updatedAt: new Date() }).where(and(eq(schema.containers.id, id), eq(schema.containers.userId, this.tenantId))).returning().get()
  }

  async deleteContainer(id: string) {
    return this.db.delete(schema.containers).where(and(eq(schema.containers.id, id), eq(schema.containers.userId, this.tenantId))).returning().get()
  }

  async getContainerStats(id: string) {
    const result = await this.db.select({ count: count() }).from(schema.items).where(and(eq(schema.items.containerId, id), eq(schema.items.userId, this.tenantId))).get()
    return result?.count || 0
  }

  // Item methods
  async getItems() {
    return this.db.select().from(schema.items).where(eq(schema.items.userId, this.tenantId)).all()
  }

  async getItemsByContainer(containerId: string) {
    return this.db.select().from(schema.items).where(and(eq(schema.items.containerId, containerId), eq(schema.items.userId, this.tenantId))).all()
  }

  async getItem(id: string) {
    return this.db.select().from(schema.items).where(and(eq(schema.items.id, id), eq(schema.items.userId, this.tenantId))).get()
  }

  async createItem(data: { containerId: string; title: string; description?: string; tags?: string[] }) {
    return this.db.insert(schema.items).values({ id: crypto.randomUUID(), userId: this.tenantId, ...data }).returning().get()
  }

  async updateItem(id: string, data: { title?: string; description?: string; tags?: string[] }) {
    return this.db.update(schema.items).set({ ...data, updatedAt: new Date() }).where(and(eq(schema.items.id, id), eq(schema.items.userId, this.tenantId))).returning().get()
  }

  async deleteItem(id: string) {
    return this.db.delete(schema.items).where(and(eq(schema.items.id, id), eq(schema.items.userId, this.tenantId))).returning().get()
  }

  // ItemImages methods
  async getItemImages(itemId: string) {
    return this.db.select().from(schema.itemImages).where(and(eq(schema.itemImages.itemId, itemId), eq(schema.itemImages.userId, this.tenantId))).all()
  }

  async addItemImage(itemId: string, imageKey: string, order: number) {
    return this.db.insert(schema.itemImages).values({ id: crypto.randomUUID(), userId: this.tenantId, itemId, imageKey, order }).returning().get()
  }

  async removeItemImage(imageId: string) {
    return this.db.delete(schema.itemImages).where(and(eq(schema.itemImages.id, imageId), eq(schema.itemImages.userId, this.tenantId))).returning().get()
  }

  // Search methods
  async searchAll(params: { query?: string; locationId?: string; containerId?: string; tags?: string[] }) {
    const { query, locationId, containerId, tags } = params

    // Build base query with joins
    let queryBuilder = this.db
      .select({
        id: schema.items.id,
        title: schema.items.title,
        description: schema.items.description,
        tags: schema.items.tags,
        createdAt: schema.items.createdAt,
        containerId: schema.containers.id,
        containerName: schema.containers.name,
        containerColorLabel: schema.containers.colorLabel,
        locationId: schema.locations.id,
        locationName: schema.locations.name
      })
      .from(schema.items)
      .leftJoin(schema.containers, eq(schema.items.containerId, schema.containers.id))
      .leftJoin(schema.locations, eq(schema.containers.locationId, schema.locations.id))
      .where(eq(schema.items.userId, this.tenantId))

    // Build where conditions
    const conditions = [eq(schema.items.userId, this.tenantId)]

    // Text search across multiple fields
    if (query) {
      conditions.push(
        or(
          ilike(schema.items.title, `%${query}%`),
          ilike(schema.items.description, `%${query}%`),
          ilike(schema.containers.name, `%${query}%`),
          ilike(schema.locations.name, `%${query}%`)
        )!
      )
    }

    // Filter by locationId
    if (locationId) {
      conditions.push(eq(schema.containers.locationId, locationId))
    }

    // Filter by containerId
    if (containerId) {
      conditions.push(eq(schema.items.containerId, containerId))
    }

    // Filter by tags (OR logic - any tag matches)
    if (tags && tags.length > 0) {
      const tagConditions = tags.map(tag =>
        sql`EXISTS (SELECT 1 FROM json_each(${schema.items.tags}) WHERE json_each.value = ${tag})`
      )
      conditions.push(or(...tagConditions)!)
    }

    // Apply all conditions
    const results = await this.db
      .select({
        id: schema.items.id,
        title: schema.items.title,
        description: schema.items.description,
        tags: schema.items.tags,
        createdAt: schema.items.createdAt,
        containerId: schema.containers.id,
        containerName: schema.containers.name,
        containerColorLabel: schema.containers.colorLabel,
        locationId: schema.locations.id,
        locationName: schema.locations.name
      })
      .from(schema.items)
      .leftJoin(schema.containers, eq(schema.items.containerId, schema.containers.id))
      .leftJoin(schema.locations, eq(schema.containers.locationId, schema.locations.id))
      .where(and(...conditions))
      .orderBy(schema.items.createdAt)
      .limit(100)
      .all()

    return results
  }
}
