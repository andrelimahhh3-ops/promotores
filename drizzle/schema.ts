import {
  boolean,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/** Built-in starter table is retained for compatibility; OrbitCheck uses its own account model. */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const ocUsers = mysqlTable("oc_users", {
  id: int("id").autoincrement().primaryKey(),
  username: varchar("username", { length: 48 }).notNull().unique(),
  displayName: varchar("display_name", { length: 120 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: mysqlEnum("role", ["administrator", "supervisor", "operational"]).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("last_signed_in"),
});

export const ocSessions = mysqlTable("oc_sessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const ocSectors = mysqlTable("oc_sectors", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const ocChecklists = mysqlTable("oc_checklists", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description"),
  sectorId: int("sector_id"),
  itemsJson: text("items_json").notNull(),
  active: boolean("active").default(true).notNull(),
  createdBy: int("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const ocRuns = mysqlTable("oc_runs", {
  id: int("id").autoincrement().primaryKey(),
  checklistId: int("checklist_id").notNull(),
  userId: int("user_id").notNull(),
  sectorId: int("sector_id"),
  runType: mysqlEnum("run_type", ["opening", "closing", "ad_hoc"]).notNull(),
  status: mysqlEnum("status", ["in_progress", "completed"]).default("in_progress").notNull(),
  snapshotJson: text("snapshot_json").notNull(),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

export const ocAnswers = mysqlTable("oc_answers", {
  id: int("id").autoincrement().primaryKey(),
  runId: int("run_id").notNull(),
  itemId: varchar("item_id", { length: 80 }).notNull(),
  label: varchar("label", { length: 240 }).notNull(),
  answerType: varchar("answer_type", { length: 32 }).notNull(),
  state: mysqlEnum("state", ["conform", "nonconform", "not_applicable", "no_answer"]).default("no_answer").notNull(),
  value: text("value"),
  observation: text("observation"),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const ocFindings = mysqlTable("oc_findings", {
  id: int("id").autoincrement().primaryKey(),
  kind: mysqlEnum("kind", ["inspection", "nonconformity"]).notNull(),
  userId: int("user_id").notNull(),
  sectorId: int("sector_id"),
  title: varchar("title", { length: 180 }).notNull(),
  description: text("description").notNull(),
  location: varchar("location", { length: 180 }),
  severity: mysqlEnum("severity", ["low", "medium", "high", "critical"]).default("medium").notNull(),
  status: mysqlEnum("status", ["open", "in_progress", "resolved"]).default("open").notNull(),
  observation: text("observation"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const ocTasks = mysqlTable("oc_tasks", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 180 }).notNull(),
  description: text("description"),
  creatorId: int("creator_id").notNull(),
  assignedToId: int("assigned_to_id").notNull(),
  sectorId: int("sector_id"),
  dueDate: timestamp("due_date"),
  priority: mysqlEnum("priority", ["low", "normal", "high", "urgent"]).default("normal").notNull(),
  status: mysqlEnum("status", ["pending", "done", "inconclusive"]).default("pending").notNull(),
  score: int("score").default(0).notNull(),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const ocTaskComments = mysqlTable("oc_task_comments", {
  id: int("id").autoincrement().primaryKey(),
  taskId: int("task_id").notNull(),
  userId: int("user_id").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const ocEvidence = mysqlTable("oc_evidence", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("owner_id").notNull(),
  targetKind: mysqlEnum("target_kind", ["finding", "answer"]).notNull(),
  targetId: int("target_id").notNull(),
  storageKey: varchar("storage_key", { length: 500 }).notNull(),
  fileName: varchar("file_name", { length: 180 }).notNull(),
  mimeType: varchar("mime_type", { length: 80 }).notNull(),
  caption: varchar("caption", { length: 500 }),
  markJson: text("mark_json"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const ocSettings = mysqlTable("oc_settings", {
  key: varchar("key", { length: 80 }).primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const ocQualityRatings = mysqlTable("oc_quality_ratings", {
  id: int("id").autoincrement().primaryKey(),
  runId: int("run_id").notNull(),
  evaluatorId: int("evaluator_id").notNull(),
  rating: int("rating").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type OrbitUser = typeof ocUsers.$inferSelect;
export type UserRole = OrbitUser["role"];
