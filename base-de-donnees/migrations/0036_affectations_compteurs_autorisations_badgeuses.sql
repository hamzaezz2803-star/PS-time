CREATE TABLE "affectations_compteurs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"compteur_id" uuid NOT NULL,
	"jours_application" varchar(7) DEFAULT '1234567' NOT NULL,
	"employe_id" uuid,
	"groupe_id" uuid,
	"departement_id" uuid,
	"date_debut" date NOT NULL,
	"date_fin" date,
	"saisi_par" uuid,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "affectations_compteurs_une_cible" CHECK (num_nonnulls("affectations_compteurs"."employe_id", "affectations_compteurs"."groupe_id", "affectations_compteurs"."departement_id") = 1),
	CONSTRAINT "affectations_compteurs_dates_coherentes" CHECK ("affectations_compteurs"."date_fin" IS NULL OR "affectations_compteurs"."date_fin" >= "affectations_compteurs"."date_debut"),
	CONSTRAINT "affectations_compteurs_jours_valides" CHECK ("affectations_compteurs"."jours_application" ~ '^1?2?3?4?5?6?7?$' AND "affectations_compteurs"."jours_application" <> '')
);
--> statement-breakpoint
CREATE TABLE "autorisations_badgeuses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"badgeuse_id" uuid NOT NULL,
	"employe_id" uuid,
	"groupe_id" uuid,
	"departement_id" uuid,
	"date_debut" date NOT NULL,
	"date_fin" date,
	"saisi_par" uuid,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "autorisations_badgeuses_une_cible" CHECK (num_nonnulls("autorisations_badgeuses"."employe_id", "autorisations_badgeuses"."groupe_id", "autorisations_badgeuses"."departement_id") = 1),
	CONSTRAINT "autorisations_badgeuses_dates_coherentes" CHECK ("autorisations_badgeuses"."date_fin" IS NULL OR "autorisations_badgeuses"."date_fin" >= "autorisations_badgeuses"."date_debut")
);
--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "code" varchar(10);--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "libelle" varchar(60);--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "departement_id" uuid;--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "refus_employe_id" uuid;--> statement-breakpoint
ALTER TABLE "badgeuses" ADD COLUMN "refus_le" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "affectations_compteurs" ADD CONSTRAINT "affectations_compteurs_compteur_id_compteurs_id_fk" FOREIGN KEY ("compteur_id") REFERENCES "public"."compteurs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "affectations_compteurs" ADD CONSTRAINT "affectations_compteurs_employe_id_employes_id_fk" FOREIGN KEY ("employe_id") REFERENCES "public"."employes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "affectations_compteurs" ADD CONSTRAINT "affectations_compteurs_groupe_id_groupes_id_fk" FOREIGN KEY ("groupe_id") REFERENCES "public"."groupes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "affectations_compteurs" ADD CONSTRAINT "affectations_compteurs_departement_id_departements_id_fk" FOREIGN KEY ("departement_id") REFERENCES "public"."departements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "affectations_compteurs" ADD CONSTRAINT "affectations_compteurs_saisi_par_utilisateurs_id_fk" FOREIGN KEY ("saisi_par") REFERENCES "public"."utilisateurs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autorisations_badgeuses" ADD CONSTRAINT "autorisations_badgeuses_badgeuse_id_badgeuses_id_fk" FOREIGN KEY ("badgeuse_id") REFERENCES "public"."badgeuses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autorisations_badgeuses" ADD CONSTRAINT "autorisations_badgeuses_employe_id_employes_id_fk" FOREIGN KEY ("employe_id") REFERENCES "public"."employes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autorisations_badgeuses" ADD CONSTRAINT "autorisations_badgeuses_groupe_id_groupes_id_fk" FOREIGN KEY ("groupe_id") REFERENCES "public"."groupes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autorisations_badgeuses" ADD CONSTRAINT "autorisations_badgeuses_departement_id_departements_id_fk" FOREIGN KEY ("departement_id") REFERENCES "public"."departements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autorisations_badgeuses" ADD CONSTRAINT "autorisations_badgeuses_saisi_par_utilisateurs_id_fk" FOREIGN KEY ("saisi_par") REFERENCES "public"."utilisateurs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "affectations_compteurs_compteur_idx" ON "affectations_compteurs" USING btree ("compteur_id");--> statement-breakpoint
CREATE INDEX "affectations_compteurs_employe_idx" ON "affectations_compteurs" USING btree ("employe_id");--> statement-breakpoint
CREATE INDEX "affectations_compteurs_groupe_idx" ON "affectations_compteurs" USING btree ("groupe_id");--> statement-breakpoint
CREATE INDEX "affectations_compteurs_departement_idx" ON "affectations_compteurs" USING btree ("departement_id");--> statement-breakpoint
CREATE INDEX "affectations_compteurs_saisi_par_idx" ON "affectations_compteurs" USING btree ("saisi_par");--> statement-breakpoint
CREATE INDEX "autorisations_badgeuses_badgeuse_idx" ON "autorisations_badgeuses" USING btree ("badgeuse_id");--> statement-breakpoint
CREATE INDEX "autorisations_badgeuses_employe_idx" ON "autorisations_badgeuses" USING btree ("employe_id");--> statement-breakpoint
CREATE INDEX "autorisations_badgeuses_groupe_idx" ON "autorisations_badgeuses" USING btree ("groupe_id");--> statement-breakpoint
CREATE INDEX "autorisations_badgeuses_departement_idx" ON "autorisations_badgeuses" USING btree ("departement_id");--> statement-breakpoint
CREATE INDEX "autorisations_badgeuses_saisi_par_idx" ON "autorisations_badgeuses" USING btree ("saisi_par");--> statement-breakpoint
ALTER TABLE "badgeuses" ADD CONSTRAINT "badgeuses_departement_id_departements_id_fk" FOREIGN KEY ("departement_id") REFERENCES "public"."departements"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "badgeuses" ADD CONSTRAINT "badgeuses_refus_employe_id_employes_id_fk" FOREIGN KEY ("refus_employe_id") REFERENCES "public"."employes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "badgeuses_code_idx" ON "badgeuses" USING btree ("code");--> statement-breakpoint
CREATE INDEX "badgeuses_departement_idx" ON "badgeuses" USING btree ("departement_id");--> statement-breakpoint
CREATE INDEX "badgeuses_refus_employe_idx" ON "badgeuses" USING btree ("refus_employe_id");--> statement-breakpoint
ALTER TABLE "badgeuses" ADD CONSTRAINT "badgeuses_code_format" CHECK ("badgeuses"."code" ~ '^[A-Z0-9][A-Z0-9_-]{0,9}$');--> statement-breakpoint
ALTER TABLE "badgeuses" ADD CONSTRAINT "badgeuses_libelle_non_vide" CHECK (char_length(trim("badgeuses"."libelle")) > 0);--> statement-breakpoint
ALTER TABLE "affectations_compteurs" ALTER CONSTRAINT "affectations_compteurs_compteur_id_compteurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "affectations_compteurs" ALTER CONSTRAINT "affectations_compteurs_employe_id_employes_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "affectations_compteurs" ALTER CONSTRAINT "affectations_compteurs_groupe_id_groupes_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "affectations_compteurs" ALTER CONSTRAINT "affectations_compteurs_departement_id_departements_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "affectations_compteurs" ALTER CONSTRAINT "affectations_compteurs_saisi_par_utilisateurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "autorisations_badgeuses" ALTER CONSTRAINT "autorisations_badgeuses_badgeuse_id_badgeuses_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "autorisations_badgeuses" ALTER CONSTRAINT "autorisations_badgeuses_employe_id_employes_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "autorisations_badgeuses" ALTER CONSTRAINT "autorisations_badgeuses_groupe_id_groupes_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "autorisations_badgeuses" ALTER CONSTRAINT "autorisations_badgeuses_departement_id_departements_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "autorisations_badgeuses" ALTER CONSTRAINT "autorisations_badgeuses_saisi_par_utilisateurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "badgeuses" ALTER CONSTRAINT "badgeuses_departement_id_departements_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "badgeuses" ALTER CONSTRAINT "badgeuses_refus_employe_id_employes_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE TRIGGER affectations_compteurs_modifie_le BEFORE UPDATE ON "affectations_compteurs" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();--> statement-breakpoint
CREATE TRIGGER autorisations_badgeuses_modifie_le BEFORE UPDATE ON "autorisations_badgeuses" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();
