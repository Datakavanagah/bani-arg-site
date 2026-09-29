import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
};

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  titleEn: text("title_en").notNull().default(""),
  summary: text("summary").notNull(),
  category: text("category").notNull(),
  status: text("status").notNull(),
  statusLabel: text("status_label").notNull(),
  progress: integer("progress").notNull().default(0),
  tags: text("tags").notNull().default("[]"),
  featured: integer("featured").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  ...timestamps,
}, (table) => [index("idx_projects_category").on(table.category, table.sortOrder), index("idx_projects_status").on(table.status)]);

export const investmentLeads = sqliteTable("investment_leads", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  company: text("company").notNull().default(""),
  phone: text("phone").notNull(),
  interest: text("interest").notNull(),
  investmentRange: text("investment_range").notNull(),
  status: text("status").notNull().default("new"),
  notes: text("notes").notNull().default(""),
  ...timestamps,
}, (table) => [index("idx_leads_status").on(table.status, table.createdAt)]);

export const posts = sqliteTable("posts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  excerpt: text("excerpt").notNull(),
  category: text("category").notNull(),
  status: text("status").notNull().default("draft"),
  publishedAt: text("published_at"),
  ...timestamps,
}, (table) => [index("idx_posts_status").on(table.status, table.createdAt)]);

export const contactMessages = sqliteTable("contact_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  subject: text("subject").notNull().default(""),
  message: text("message").notNull(),
  status: text("status").notNull().default("new"),
  ...timestamps,
}, (table) => [index("idx_messages_status").on(table.status, table.createdAt)]);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
