export type Bindings = {
  DB: D1Database
  KV_SESSIONS: KVNamespace
  R2_IMAGES: R2Bucket
  GOOGLE_CLIENT_ID: string
  GOOGLE_CLIENT_SECRET: string
  FRONTEND_URL?: string
  // R2 presigned URL credentials
  R2_ACCESS_KEY_ID: string
  R2_SECRET_ACCESS_KEY: string
  R2_ACCOUNT_ID: string
  R2_BUCKET_NAME: string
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
  // Locations
  getLocations(): Promise<any>
  getLocation(id: string): Promise<any>
  createLocation(data: { name: string; description?: string }): Promise<any>
  updateLocation(id: string, data: { name?: string; description?: string }): Promise<any>
  deleteLocation(id: string): Promise<any>
  getLocationStats(id: string): Promise<number>
  // Containers
  getContainers(): Promise<any>
  getContainersByLocation(locationId: string): Promise<any>
  getContainer(id: string): Promise<any>
  createContainer(data: { locationId: string; name: string; description?: string; photoKey?: string; colorLabel?: string }): Promise<any>
  updateContainer(id: string, data: { name?: string; description?: string; photoKey?: string; colorLabel?: string }): Promise<any>
  deleteContainer(id: string): Promise<any>
  getContainerStats(id: string): Promise<number>
  // Items
  getItems(): Promise<any>
  getItemsByContainer(containerId: string): Promise<any>
  getItem(id: string): Promise<any>
  createItem(data: { containerId: string; title: string; description?: string; tags?: string[] }): Promise<any>
  updateItem(id: string, data: { title?: string; description?: string; tags?: string[] }): Promise<any>
  deleteItem(id: string): Promise<any>
  // ItemImages
  getItemImages(itemId: string): Promise<any>
  addItemImage(itemId: string, imageKey: string, order: number): Promise<any>
  removeItemImage(imageId: string): Promise<any>
}

export type Variables = {
  session?: Session
  userId?: string
  db?: TenantDB
}

export interface PresignedUrlRequest {
  itemId: string
  mimeType: string
}

export interface PresignedUrlResponse {
  uploadUrl: string
  r2Key: string
}
