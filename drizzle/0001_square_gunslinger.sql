CREATE TABLE "block_state" (
	"block_id" bigint NOT NULL,
	"el_key" text NOT NULL,
	"key" text NOT NULL,
	"value" jsonb NOT NULL,
	"set_by" text NOT NULL,
	CONSTRAINT "block_state_block_id_el_key_key_pk" PRIMARY KEY("block_id","el_key","key")
);
--> statement-breakpoint
ALTER TABLE "block_state" ADD CONSTRAINT "block_state_block_id_blocks_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."blocks"("id") ON DELETE cascade ON UPDATE no action;