import { pgTable, serial, text, timestamp, jsonb, boolean, integer } from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

export const systems = pgTable('systems', {
  id: serial('id').primaryKey(),
  hostname: text('hostname').notNull(), // Removed unique constraint
  username: text('username').notNull(),
  platform: text('platform').notNull(),
  osType: text('os_type').notNull(),
  osRelease: text('os_release').notNull(),
  osVersion: text('os_version').notNull(),
  arch: text('arch').notNull(),
  ipAddress: text('ip_address'),
  macAddress: text('mac_address').notNull().unique(), // Only MAC address should be unique
  cpuModel: text('cpu_model').notNull(),
  cpuCores: integer('cpu_cores').notNull(),
  cpuSpeed: text('cpu_speed').notNull(),
  totalMemory: text('total_memory').notNull(),
  isActive: boolean('is_active').default(true),
  lastSeen: timestamp('last_seen').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
})

export const systemSnapshots = pgTable('system_snapshots', {
  id: serial('id').primaryKey(),
  systemId: integer('system_id')
    .notNull()
    .references(() => systems.id, { onDelete: 'cascade' }),
  freeMemory: text('free_memory').notNull(),
  usedMemory: text('used_memory').notNull(),
  memoryUsagePercent: text('memory_usage_percent').notNull(),
  cpuLoad: text('cpu_load').notNull(),
  uptime: text('uptime').notNull(),
  diskInfo: jsonb('disk_info').notNull(),
  screenshots: jsonb('screenshots').default([]), // Array of screenshot URLs
  createdAt: timestamp('created_at').defaultNow(),
})

// Define relations
export const systemsRelations = relations(systems, ({ many }) => ({
  snapshots: many(systemSnapshots),
}))

export const systemSnapshotsRelations = relations(systemSnapshots, ({ one }) => ({
  system: one(systems, {
    fields: [systemSnapshots.systemId],
    references: [systems.id],
  }),
}))

export type System = typeof systems.$inferSelect
export type NewSystem = typeof systems.$inferInsert
export type SystemSnapshot = typeof systemSnapshots.$inferSelect
export type NewSystemSnapshot = typeof systemSnapshots.$inferInsert