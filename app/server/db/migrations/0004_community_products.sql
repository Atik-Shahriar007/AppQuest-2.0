CREATE TABLE "community_products" (
	"id" serial PRIMARY KEY NOT NULL,
	"contribution_id" integer NOT NULL,
	"barcode" text NOT NULL,
	"name" text NOT NULL,
	"brand" text,
	"data" jsonb NOT NULL,
	"approved_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "community_products_barcode_uq" ON "community_products" USING btree ("barcode");--> statement-breakpoint
CREATE UNIQUE INDEX "community_products_contribution_uq" ON "community_products" USING btree ("contribution_id");--> statement-breakpoint
-- Same rule as 0001: only the API role reads this table.
ALTER TABLE "community_products" ENABLE ROW LEVEL SECURITY;
