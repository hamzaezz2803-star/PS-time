CREATE TABLE "etapes_demandes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"demande_id" uuid NOT NULL,
	"ordre" integer NOT NULL,
	"signataire" varchar(10) NOT NULL,
	"compte_id" uuid,
	"est_obligatoire" boolean DEFAULT true NOT NULL,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "etapes_demandes_ordre_valide" CHECK ("etapes_demandes"."ordre" BETWEEN 1 AND 6),
	CONSTRAINT "etapes_demandes_signataire_valide" CHECK ("etapes_demandes"."signataire" IN ('n1', 'n2', 'rh', 'compte')),
	CONSTRAINT "etapes_demandes_compte_coherent" CHECK ("etapes_demandes"."signataire" = 'compte' OR "etapes_demandes"."compte_id" IS NULL)
);
--> statement-breakpoint
CREATE TABLE "remplacements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulaire_id" uuid NOT NULL,
	"remplacant_id" uuid NOT NULL,
	"date_debut" date NOT NULL,
	"date_fin" date NOT NULL,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "remplacements_dates_coherentes" CHECK ("remplacements"."date_fin" >= "remplacements"."date_debut"),
	CONSTRAINT "remplacements_comptes_differents" CHECK ("remplacements"."titulaire_id" <> "remplacements"."remplacant_id")
);
--> statement-breakpoint
ALTER TABLE "autorisations_pages" DROP CONSTRAINT "autorisations_pages_page_valide";--> statement-breakpoint
ALTER TABLE "demandes_conges" DROP CONSTRAINT "demandes_conges_niveau_valide";--> statement-breakpoint
ALTER TABLE "validations_demandes" DROP CONSTRAINT "validations_demandes_niveau_valide";--> statement-breakpoint
ALTER TABLE "validations_demandes" ADD COLUMN "pour_nom" varchar(100);--> statement-breakpoint
ALTER TABLE "etapes_demandes" ADD CONSTRAINT "etapes_demandes_demande_id_demandes_conges_id_fk" FOREIGN KEY ("demande_id") REFERENCES "public"."demandes_conges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "etapes_demandes" ADD CONSTRAINT "etapes_demandes_compte_id_utilisateurs_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."utilisateurs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remplacements" ADD CONSTRAINT "remplacements_titulaire_id_utilisateurs_id_fk" FOREIGN KEY ("titulaire_id") REFERENCES "public"."utilisateurs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remplacements" ADD CONSTRAINT "remplacements_remplacant_id_utilisateurs_id_fk" FOREIGN KEY ("remplacant_id") REFERENCES "public"."utilisateurs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "etapes_demandes_ordre_idx" ON "etapes_demandes" USING btree ("demande_id","ordre");--> statement-breakpoint
CREATE INDEX "etapes_demandes_compte_idx" ON "etapes_demandes" USING btree ("compte_id");--> statement-breakpoint
CREATE INDEX "remplacements_titulaire_idx" ON "remplacements" USING btree ("titulaire_id","date_debut");--> statement-breakpoint
CREATE INDEX "remplacements_remplacant_idx" ON "remplacements" USING btree ("remplacant_id","date_fin");--> statement-breakpoint
-- Droits : « Validation niveau 3 » devient « Validation RH ». Les niveaux 1 et 2 disparaissent : N+1 et N+2 sont les responsables des unités.
UPDATE "autorisations_pages" SET "page" = 'validation_rh' WHERE "page" = 'validation_niveau_3';--> statement-breakpoint
DELETE FROM "autorisations_pages" WHERE "page" IN ('validation_niveau_1', 'validation_niveau_2');--> statement-breakpoint
ALTER TABLE "autorisations_pages" ADD CONSTRAINT "autorisations_pages_page_valide" CHECK ("autorisations_pages"."page" IN ('sites', 'departements', 'postes', 'personnes', 'planning', 'consultation_evenements', 'profils_horaires', 'rotations', 'horaire_dynamique', 'groupes', 'affectations', 'pointages_manuels', 'evenements', 'absences', 'demandes_conges', 'validation_rh', 'circuits_validation', 'droits_conges', 'compteurs', 'detail_jour', 'etat_presences', 'etat_evenements', 'etat_conges', 'etat_pointages', 'rapport_presences'));--> statement-breakpoint
ALTER TABLE "demandes_conges" ADD CONSTRAINT "demandes_conges_niveau_valide" CHECK ("demandes_conges"."niveau" BETWEEN 1 AND 6);--> statement-breakpoint
ALTER TABLE "validations_demandes" ADD CONSTRAINT "validations_demandes_niveau_valide" CHECK ("validations_demandes"."niveau" BETWEEN 1 AND 6);--> statement-breakpoint
-- Différables, comme les autres clés étrangères (import d'une sauvegarde).
ALTER TABLE "etapes_demandes" ALTER CONSTRAINT "etapes_demandes_demande_id_demandes_conges_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "etapes_demandes" ALTER CONSTRAINT "etapes_demandes_compte_id_utilisateurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "remplacements" ALTER CONSTRAINT "remplacements_titulaire_id_utilisateurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "remplacements" ALTER CONSTRAINT "remplacements_remplacant_id_utilisateurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE TRIGGER etapes_demandes_modifie_le BEFORE UPDATE ON "etapes_demandes" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();--> statement-breakpoint
CREATE TRIGGER remplacements_modifie_le BEFORE UPDATE ON "remplacements" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();--> statement-breakpoint
-- Demandes déjà déposées : niveau 1 = N+1, niveau 2 = N+2, niveau 3 = RH. Leur niveau et leurs décisions ne changent pas.
INSERT INTO "etapes_demandes" ("demande_id", "ordre", "signataire")
SELECT "demandes_conges"."id", e."ordre", e."signataire" FROM "demandes_conges", (VALUES (1, 'n1'), (2, 'n2'), (3, 'rh')) AS e("ordre", "signataire");
