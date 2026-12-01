CREATE TABLE "identifiants_badgeuses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"badgeuse_id" uuid NOT NULL,
	"employe_id" uuid NOT NULL,
	"element" varchar(5) NOT NULL,
	"vu_le" timestamp (3) with time zone NOT NULL,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "identifiants_badgeuses_element_valide" CHECK ("identifiants_badgeuses"."element" ~ '^(badge|[0-9])$')
);
--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "lecture_envoyee_le" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "lecture_terminee_le" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "identifiants_badgeuses" ADD CONSTRAINT "identifiants_badgeuses_badgeuse_id_badgeuses_id_fk" FOREIGN KEY ("badgeuse_id") REFERENCES "public"."badgeuses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identifiants_badgeuses" ADD CONSTRAINT "identifiants_badgeuses_employe_id_employes_id_fk" FOREIGN KEY ("employe_id") REFERENCES "public"."employes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "identifiants_badgeuses_element_idx" ON "identifiants_badgeuses" USING btree ("badgeuse_id","employe_id","element");--> statement-breakpoint
CREATE INDEX "identifiants_badgeuses_employe_idx" ON "identifiants_badgeuses" USING btree ("employe_id");--> statement-breakpoint
-- Ajouts à la main (Drizzle ne les écrit pas) : clés différables et déclencheur de date de modification.
ALTER TABLE "identifiants_badgeuses" ALTER CONSTRAINT "identifiants_badgeuses_badgeuse_id_badgeuses_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "identifiants_badgeuses" ALTER CONSTRAINT "identifiants_badgeuses_employe_id_employes_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE TRIGGER identifiants_badgeuses_modifie_le BEFORE UPDATE ON "identifiants_badgeuses" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();
