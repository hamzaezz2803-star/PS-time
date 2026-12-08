CREATE TABLE "envois_badgeuses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numero" integer NOT NULL,
	"badgeuse_id" uuid NOT NULL,
	"employe_id" uuid NOT NULL,
	"code_fiche" integer,
	"code_permission" integer,
	"tentatives" integer DEFAULT 0 NOT NULL,
	"envoye_le" timestamp (3) with time zone,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "envois_badgeuses_numero_positif" CHECK ("envois_badgeuses"."numero" > 0),
	CONSTRAINT "envois_badgeuses_tentatives" CHECK ("envois_badgeuses"."tentatives" BETWEEN 0 AND 100)
);
--> statement-breakpoint
ALTER TABLE "envois_badgeuses" ADD CONSTRAINT "envois_badgeuses_badgeuse_id_badgeuses_id_fk" FOREIGN KEY ("badgeuse_id") REFERENCES "public"."badgeuses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "envois_badgeuses" ADD CONSTRAINT "envois_badgeuses_employe_id_employes_id_fk" FOREIGN KEY ("employe_id") REFERENCES "public"."employes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "envois_badgeuses_badgeuse_numero_idx" ON "envois_badgeuses" USING btree ("badgeuse_id","numero");--> statement-breakpoint
CREATE UNIQUE INDEX "envois_badgeuses_badgeuse_employe_idx" ON "envois_badgeuses" USING btree ("badgeuse_id","employe_id");--> statement-breakpoint
CREATE INDEX "envois_badgeuses_employe_idx" ON "envois_badgeuses" USING btree ("employe_id");--> statement-breakpoint
-- Ajouts à la main (Drizzle ne les écrit pas) : clés différables et déclencheur de date de modification.
ALTER TABLE "envois_badgeuses" ALTER CONSTRAINT "envois_badgeuses_badgeuse_id_badgeuses_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "envois_badgeuses" ALTER CONSTRAINT "envois_badgeuses_employe_id_employes_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE TRIGGER envois_badgeuses_modifie_le BEFORE UPDATE ON "envois_badgeuses" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();
