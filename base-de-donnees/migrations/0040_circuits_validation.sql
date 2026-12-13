CREATE TABLE "circuits_validation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"departement_id" uuid,
	"evenement_id" uuid,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "etapes_circuits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"circuit_id" uuid NOT NULL,
	"ordre" integer NOT NULL,
	"signataire" varchar(10) NOT NULL,
	"compte_id" uuid,
	"est_obligatoire" boolean DEFAULT true NOT NULL,
	"cree_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "etapes_circuits_ordre_valide" CHECK ("etapes_circuits"."ordre" BETWEEN 1 AND 6),
	CONSTRAINT "etapes_circuits_signataire_valide" CHECK ("etapes_circuits"."signataire" IN ('n1', 'n2', 'rh', 'compte')),
	CONSTRAINT "etapes_circuits_compte_coherent" CHECK ("etapes_circuits"."signataire" = 'compte' OR "etapes_circuits"."compte_id" IS NULL)
);
--> statement-breakpoint
ALTER TABLE "autorisations_pages" DROP CONSTRAINT "autorisations_pages_page_valide";--> statement-breakpoint
ALTER TABLE "circuits_validation" ADD CONSTRAINT "circuits_validation_departement_id_departements_id_fk" FOREIGN KEY ("departement_id") REFERENCES "public"."departements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "circuits_validation" ADD CONSTRAINT "circuits_validation_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "public"."evenements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "etapes_circuits" ADD CONSTRAINT "etapes_circuits_circuit_id_circuits_validation_id_fk" FOREIGN KEY ("circuit_id") REFERENCES "public"."circuits_validation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "etapes_circuits" ADD CONSTRAINT "etapes_circuits_compte_id_utilisateurs_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."utilisateurs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "circuits_validation_cible_idx" ON "circuits_validation" USING btree (coalesce("departement_id", '00000000-0000-0000-0000-000000000000'::uuid),coalesce("evenement_id", '00000000-0000-0000-0000-000000000000'::uuid));--> statement-breakpoint
CREATE INDEX "circuits_validation_departement_idx" ON "circuits_validation" USING btree ("departement_id");--> statement-breakpoint
CREATE INDEX "circuits_validation_evenement_idx" ON "circuits_validation" USING btree ("evenement_id");--> statement-breakpoint
CREATE UNIQUE INDEX "etapes_circuits_ordre_idx" ON "etapes_circuits" USING btree ("circuit_id","ordre");--> statement-breakpoint
CREATE INDEX "etapes_circuits_compte_idx" ON "etapes_circuits" USING btree ("compte_id");--> statement-breakpoint
ALTER TABLE "autorisations_pages" ADD CONSTRAINT "autorisations_pages_page_valide" CHECK ("autorisations_pages"."page" IN ('sites', 'departements', 'postes', 'personnes', 'planning', 'consultation_evenements', 'profils_horaires', 'rotations', 'horaire_dynamique', 'groupes', 'affectations', 'pointages_manuels', 'evenements', 'absences', 'demandes_conges', 'validation_niveau_1', 'validation_niveau_2', 'validation_niveau_3', 'circuits_validation', 'droits_conges', 'compteurs', 'detail_jour', 'etat_presences', 'etat_evenements', 'etat_conges', 'etat_pointages', 'rapport_presences'));--> statement-breakpoint
-- Différables, comme les autres clés étrangères (import d'une sauvegarde).
ALTER TABLE "circuits_validation" ALTER CONSTRAINT "circuits_validation_departement_id_departements_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "circuits_validation" ALTER CONSTRAINT "circuits_validation_evenement_id_evenements_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "etapes_circuits" ALTER CONSTRAINT "etapes_circuits_circuit_id_circuits_validation_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "etapes_circuits" ALTER CONSTRAINT "etapes_circuits_compte_id_utilisateurs_id_fk" DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE TRIGGER circuits_validation_modifie_le BEFORE UPDATE ON "circuits_validation" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();--> statement-breakpoint
CREATE TRIGGER etapes_circuits_modifie_le BEFORE UPDATE ON "etapes_circuits" FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();--> statement-breakpoint
-- Circuit par défaut (toutes les unités, toutes les demandes) : N+1, puis N+2, puis RH.
WITH "defaut" AS (INSERT INTO "circuits_validation" DEFAULT VALUES RETURNING "id")
INSERT INTO "etapes_circuits" ("circuit_id", "ordre", "signataire")
SELECT "defaut"."id", e."ordre", e."signataire" FROM "defaut", (VALUES (1, 'n1'), (2, 'n2'), (3, 'rh')) AS e("ordre", "signataire");
