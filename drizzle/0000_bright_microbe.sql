CREATE TABLE "block_patches" (
	"block_id" bigint NOT NULL,
	"seq" integer NOT NULL,
	"line" text NOT NULL,
	CONSTRAINT "block_patches_block_id_seq_pk" PRIMARY KEY("block_id","seq")
);
--> statement-breakpoint
CREATE TABLE "blocks" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"component" text NOT NULL,
	"style" text NOT NULL,
	"style_label" text,
	"spec" jsonb,
	"prompt" text NOT NULL,
	"model" text NOT NULL,
	"tokens_in" integer,
	"tokens_out" integer,
	"build_ms" integer,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generator" (
	"id" integer PRIMARY KEY NOT NULL,
	"lease_until" timestamp with time zone DEFAULT 'epoch' NOT NULL,
	"lease_owner" text,
	"last_block_at" timestamp with time zone DEFAULT 'epoch' NOT NULL,
	"paused" boolean DEFAULT false NOT NULL,
	"day" date DEFAULT current_date NOT NULL,
	"tokens_today" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "heartbeats" (
	"viewer_id" text PRIMARY KEY NOT NULL,
	"seen_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "block_patches" ADD CONSTRAINT "block_patches_block_id_blocks_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."blocks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "blocks_status_id_idx" ON "blocks" USING btree ("status","id" DESC NULLS LAST);