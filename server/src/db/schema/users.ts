import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  pgEnum,
} from "drizzle-orm/pg-core";

export const accountTypeEnum = pgEnum("account_type", [
  "guest",
  "registered",
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),

  name: varchar("name", { length: 100 }),

  email: varchar("email", { length: 255 }).unique(),

  /** scrypt hash of a Registered Host's password. Null for Guests. */
  passwordHash: varchar("password_hash", { length: 255 }),

  /** A small, client-resized image as a `data:image/...;base64,` URL. */
  avatarUrl: text("avatar_url"),

  accountType: accountTypeEnum("account_type")
    .notNull()
    .default("guest"),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});