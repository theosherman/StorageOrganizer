import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core'

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  googleId: text('google_id').unique().notNull(),
  email: text('email').unique().notNull(),
  name: text('name'),
  pictureUrl: text('picture_url'),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
})

export const locations = sqliteTable('locations', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  name: text('name').notNull(),
  description: text('description'),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
}, (table) => ({
  userIdx: index('locations_user_idx').on(table.userId)
}))

export const containers = sqliteTable('containers', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  locationId: text('location_id').notNull().references(() => locations.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  photoKey: text('photo_key'),
  colorLabel: text('color_label'),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
}, (table) => ({
  userIdx: index('containers_user_idx').on(table.userId),
  locationIdx: index('containers_location_idx').on(table.locationId)
}))

export const items = sqliteTable('items', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  containerId: text('container_id').notNull().references(() => containers.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  tags: text('tags', { mode: 'json' }).$type<string[]>().default([]),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
}, (table) => ({
  userIdx: index('items_user_idx').on(table.userId),
  containerIdx: index('items_container_idx').on(table.containerId)
}))

export const itemImages = sqliteTable('item_images', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  itemId: text('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  imageKey: text('image_key').notNull(),
  order: integer('order').default(0).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date())
}, (table) => ({
  userIdx: index('item_images_user_idx').on(table.userId),
  itemIdx: index('item_images_item_idx').on(table.itemId)
}))
