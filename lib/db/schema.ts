import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/*
 * Column keys are snake_case on purpose: the Neon Realtime Drizzle adapter
 * requires every selected key to match its column name.
 */

export type BlockStatus = "building" | "done" | "failed";

export const blocks = pgTable(
  "blocks",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    status: text("status").$type<BlockStatus>().notNull(),
    component: text("component").notNull(),
    style: text("style").notNull(),
    style_label: text("style_label"),
    spec: jsonb("spec"),
    prompt: text("prompt").notNull(),
    model: text("model").notNull(),
    tokens_in: integer("tokens_in"),
    tokens_out: integer("tokens_out"),
    build_ms: integer("build_ms"),
    error: text("error"),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("blocks_status_id_idx").on(t.status, t.id.desc())],
);

export const blockPatches = pgTable(
  "block_patches",
  {
    block_id: bigint("block_id", { mode: "number" })
      .notNull()
      .references(() => blocks.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    line: text("line").notNull(),
  },
  (t) => [primaryKey({ columns: [t.block_id, t.seq] })],
);

export const generator = pgTable("generator", {
  id: integer("id").primaryKey(),
  lease_until: timestamp("lease_until", { withTimezone: true }).notNull().default(sql`'epoch'`),
  lease_owner: text("lease_owner"),
  last_block_at: timestamp("last_block_at", { withTimezone: true }).notNull().default(sql`'epoch'`),
  paused: boolean("paused").notNull().default(false),
  day: date("day").notNull().default(sql`current_date`),
  tokens_today: integer("tokens_today").notNull().default(0),
});

export const heartbeats = pgTable("heartbeats", {
  viewer_id: text("viewer_id").primaryKey(),
  seen_at: timestamp("seen_at", { withTimezone: true }).notNull(),
});

export type Block = typeof blocks.$inferSelect;
export type BlockPatch = typeof blockPatches.$inferSelect;
export type GeneratorRow = typeof generator.$inferSelect;
