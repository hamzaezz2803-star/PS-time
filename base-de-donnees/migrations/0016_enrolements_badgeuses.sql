CREATE TABLE "enrolements_badgeuses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numero" integer NOT NULL,
	"badgeuse_id" uuid NOT NULL,
	"employe_id" uuid NOT NULL,
	"doigt" integer NOT NULL,
	"code" integer,
	"demande_le" timestamp (3) with time zone NOT NULL,
	"envoye_le" timestamp (3) with time zone,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "enrolements_badgeuses_doigt_valide" CHECK ("enrolements_badgeuses"."doigt" BETWEEN 0 AND 9),
	CONSTRAINT "enrolements_badgeuses_numero_positif" CHECK ("enrolements_badgeuses"."numero" > 0)
);
--> statement-breakpoint
ALTER TABLE "enrolements_badgeuses" ADD CONSTRAINT "enrolements_badgeuses_badgeuse_id_badgeuses_id_fk" FOREIGN KEY ("badgeuse_id") REFERENCES "public"."badgeuses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrolements_badgeuses" ADD CONSTRAINT "enrolements_badgeuses_employe_id_employes_id_fk" FOREIGN KEY ("employe_id") REFERENCES "public"."employes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "enrolements_badgeuses_badgeuse_numero_idx" ON "enrolements_badgeuses" USING btree ("badgeuse_id","numero");--> statement-breakpoint
CREATE UNIQUE INDEX "enrolements_badgeuses_doigt_idx" ON "enrolements_badgeuses" USING btree ("badgeuse_id","employe_id","doigt");--> statement-breakpoint
CREATE INDEX "enrolements_badgeuses_employe_idx" ON "enrolements_badgeuses" USING btree ("employe_id");--> statement-breakpoint
-- Ajouts à la main (Drizzle ne les écrit pas) : clés différables et déclencheur de date de modification.
ALTER TABLE "enrolements_badgeuses" ALTER CONSTRAINT "enrolements_badgeuses_badgeuse_id_badgeuses_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "enrolements_badgeuses" ALTER CONSTRAINT "enrolements_badgeuses_employe_id_employes_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE TRIGGER enrolements_badgeuses_modifie_le BEFORE UPDATE ON "enrolements_badgeuses" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();
