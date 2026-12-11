CREATE TABLE "demandes_conges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employe_id" uuid NOT NULL,
	"evenement_id" uuid NOT NULL,
	"date_debut" date NOT NULL,
	"date_fin" date NOT NULL,
	"remarque" varchar(255),
	"statut" varchar(20) DEFAULT 'en_attente' NOT NULL,
	"niveau" integer DEFAULT 1 NOT NULL,
	"absence_id" uuid,
	"cree_par" uuid,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "demandes_conges_dates_coherentes" CHECK ("demandes_conges"."date_fin" >= "demandes_conges"."date_debut"),
	CONSTRAINT "demandes_conges_statut_valide" CHECK ("demandes_conges"."statut" IN ('en_attente', 'validee', 'refusee')),
	CONSTRAINT "demandes_conges_niveau_valide" CHECK ("demandes_conges"."niveau" BETWEEN 1 AND 3)
);
--> statement-breakpoint
CREATE TABLE "validations_demandes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"demande_id" uuid NOT NULL,
	"niveau" integer NOT NULL,
	"decision" varchar(20) NOT NULL,
	"motif" varchar(255),
	"valide_par" uuid,
	"valide_par_nom" varchar(100) NOT NULL,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "validations_demandes_niveau_valide" CHECK ("validations_demandes"."niveau" BETWEEN 1 AND 3),
	CONSTRAINT "validations_demandes_decision_valide" CHECK ("validations_demandes"."decision" IN ('validee', 'refusee')),
	CONSTRAINT "validations_demandes_motif_refus" CHECK ("validations_demandes"."decision" <> 'refusee' OR "validations_demandes"."motif" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "autorisations_pages" DROP CONSTRAINT "autorisations_pages_page_valide";--> statement-breakpoint
ALTER TABLE "demandes_conges" ADD CONSTRAINT "demandes_conges_employe_id_employes_id_fk" FOREIGN KEY ("employe_id") REFERENCES "public"."employes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demandes_conges" ADD CONSTRAINT "demandes_conges_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "public"."evenements"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demandes_conges" ADD CONSTRAINT "demandes_conges_absence_id_evenements_employes_id_fk" FOREIGN KEY ("absence_id") REFERENCES "public"."evenements_employes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demandes_conges" ADD CONSTRAINT "demandes_conges_cree_par_utilisateurs_id_fk" FOREIGN KEY ("cree_par") REFERENCES "public"."utilisateurs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "validations_demandes" ADD CONSTRAINT "validations_demandes_demande_id_demandes_conges_id_fk" FOREIGN KEY ("demande_id") REFERENCES "public"."demandes_conges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "validations_demandes" ADD CONSTRAINT "validations_demandes_valide_par_utilisateurs_id_fk" FOREIGN KEY ("valide_par") REFERENCES "public"."utilisateurs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "demandes_conges_employe_idx" ON "demandes_conges" USING btree ("employe_id","date_debut");--> statement-breakpoint
CREATE INDEX "demandes_conges_statut_idx" ON "demandes_conges" USING btree ("statut","niveau");--> statement-breakpoint
CREATE INDEX "demandes_conges_evenement_idx" ON "demandes_conges" USING btree ("evenement_id");--> statement-breakpoint
CREATE INDEX "demandes_conges_absence_idx" ON "demandes_conges" USING btree ("absence_id");--> statement-breakpoint
CREATE INDEX "demandes_conges_cree_par_idx" ON "demandes_conges" USING btree ("cree_par");--> statement-breakpoint
CREATE UNIQUE INDEX "validations_demandes_niveau_idx" ON "validations_demandes" USING btree ("demande_id","niveau");--> statement-breakpoint
CREATE INDEX "validations_demandes_valide_par_idx" ON "validations_demandes" USING btree ("valide_par");--> statement-breakpoint
ALTER TABLE "autorisations_pages" ADD CONSTRAINT "autorisations_pages_page_valide" CHECK ("autorisations_pages"."page" IN ('sites', 'departements', 'postes', 'personnes', 'planning', 'consultation_evenements', 'profils_horaires', 'rotations', 'horaire_dynamique', 'groupes', 'affectations', 'pointages_manuels', 'evenements', 'absences', 'demandes_conges', 'validation_niveau_1', 'validation_niveau_2', 'validation_niveau_3', 'droits_conges', 'compteurs', 'detail_jour', 'etat_presences', 'etat_evenements', 'etat_conges', 'etat_pointages', 'rapport_presences'));--> statement-breakpoint
ALTER TABLE "demandes_conges" ALTER CONSTRAINT "demandes_conges_employe_id_employes_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "demandes_conges" ALTER CONSTRAINT "demandes_conges_evenement_id_evenements_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "demandes_conges" ALTER CONSTRAINT "demandes_conges_absence_id_evenements_employes_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "demandes_conges" ALTER CONSTRAINT "demandes_conges_cree_par_utilisateurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "validations_demandes" ALTER CONSTRAINT "validations_demandes_demande_id_demandes_conges_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "validations_demandes" ALTER CONSTRAINT "validations_demandes_valide_par_utilisateurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE TRIGGER demandes_conges_modifie_le BEFORE UPDATE ON "demandes_conges" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();--> statement-breakpoint
CREATE TRIGGER validations_demandes_modifie_le BEFORE UPDATE ON "validations_demandes" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();
