CREATE TABLE "profils_jours" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employe_id" uuid NOT NULL,
	"profil_id" uuid NOT NULL,
	"jour" date NOT NULL,
	"saisi_par" uuid,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profils_jours" ADD CONSTRAINT "profils_jours_employe_id_employes_id_fk" FOREIGN KEY ("employe_id") REFERENCES "public"."employes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profils_jours" ADD CONSTRAINT "profils_jours_profil_id_profils_horaires_id_fk" FOREIGN KEY ("profil_id") REFERENCES "public"."profils_horaires"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profils_jours" ADD CONSTRAINT "profils_jours_saisi_par_utilisateurs_id_fk" FOREIGN KEY ("saisi_par") REFERENCES "public"."utilisateurs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "profils_jours_employe_jour_idx" ON "profils_jours" USING btree ("employe_id","jour");--> statement-breakpoint
CREATE INDEX "profils_jours_profil_idx" ON "profils_jours" USING btree ("profil_id");--> statement-breakpoint
CREATE INDEX "profils_jours_saisi_par_idx" ON "profils_jours" USING btree ("saisi_par");--> statement-breakpoint
-- Clés étrangères différables (comme la migration 0002 : import d'une sauvegarde) et date de modification.
ALTER TABLE "profils_jours" ALTER CONSTRAINT "profils_jours_employe_id_employes_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "profils_jours" ALTER CONSTRAINT "profils_jours_profil_id_profils_horaires_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "profils_jours" ALTER CONSTRAINT "profils_jours_saisi_par_utilisateurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE TRIGGER profils_jours_modifie_le BEFORE UPDATE ON "profils_jours" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();
