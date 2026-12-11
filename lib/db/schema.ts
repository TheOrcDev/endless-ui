import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  date,
  doublePrecision,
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

/**
 * Shared component state: the value everyone sees for one control of one
 * specimen (a switch's `checked`, a select's `value`, ...). Last writer wins.
 * Read by every viewer through one unordered live query (Q3). Rows go with
 * their block (cascade) and housekeeping keeps them to the feed window.
 *
 * `el_key = '$script'` holds the AI's shared interaction script run for
 * the block (status, current step, reporters) — see lib/state/script-run.ts.
 */
export const blockState = pgTable(
  "block_state",
  {
    block_id: bigint("block_id", { mode: "number" })
      .notNull()
      .references(() => blocks.id, { onDelete: "cascade" }),
    el_key: text("el_key").notNull(),
    key: text("key").notNull(),
    value: jsonb("value").notNull(),
    /** Public id of the person who set it, or "ai". */
    set_by: text("set_by").notNull(),
  },
  (t) => [primaryKey({ columns: [t.block_id, t.el_key, t.key] })],
);

export const generator = pgTable("generator", {
  id: integer("id").primaryKey(),
  lease_until: timestamp("lease_until", { withTimezone: true }).notNull().default(sql`'epoch'`),
  lease_owner: text("lease_owner"),
  last_block_at: timestamp("last_block_at", { withTimezone: true }).notNull().default(sql`'epoch'`),
  paused: boolean("paused").notNull().default(false),
  day: date("day").notNull().default(sql`current_date`),
  tokens_today: integer("tokens_today").notNull().default(0),
  /** Model spend today in USD (see lib/ai/pricing.ts). Added at runtime too if missing (lib/generator/budget.ts). */
  cost_today_usd: doublePrecision("cost_today_usd").notNull().default(0),
});

export const heartbeats = pgTable("heartbeats", {
  viewer_id: text("viewer_id").primaryKey(),
  seen_at: timestamp("seen_at", { withTimezone: true }).notNull(),
});

export type Block = typeof blocks.$inferSelect;
export type BlockPatch = typeof blockPatches.$inferSelect;
export type GeneratorRow = typeof generator.$inferSelect;
export type BlockStateRow = typeof blockState.$inferSelect;
