ALTER TABLE "autorisations_pages" DROP CONSTRAINT "autorisations_pages_page_valide";--> statement-breakpoint
ALTER TABLE "demandes_conges" DROP CONSTRAINT "demandes_conges_niveau_valide";--> statement-breakpoint
ALTER TABLE "etapes_circuits" DROP CONSTRAINT "etapes_circuits_ordre_valide";--> statement-breakpoint
ALTER TABLE "etapes_circuits" DROP CONSTRAINT "etapes_circuits_signataire_valide";--> statement-breakpoint
ALTER TABLE "etapes_demandes" DROP CONSTRAINT "etapes_demandes_ordre_valide";--> statement-breakpoint
ALTER TABLE "etapes_demandes" DROP CONSTRAINT "etapes_demandes_signataire_valide";--> statement-breakpoint
ALTER TABLE "validations_demandes" DROP CONSTRAINT "validations_demandes_niveau_valide";--> statement-breakpoint
ALTER TABLE "utilisateurs" ADD COLUMN "niveaux_signature" varchar(30) DEFAULT '' NOT NULL;--> statement-breakpoint
-- 16/12/2026 : la RH disparaît des circuits ; niveaux de signature N+1 à N+10 cochés sur les comptes.
-- Chaque responsable d'unité reçoit N+1 et N+2 : les demandes suivent les mêmes signataires qu'avant.
UPDATE "utilisateurs" SET "niveaux_signature" = '1,2'
  WHERE "employe_id" IS NULL AND "id" IN (SELECT "responsable_id" FROM "departements" WHERE "responsable_id" IS NOT NULL);--> statement-breakpoint
-- Le droit Validation RH n'existe plus : les étapes sans titulaire reviennent aux super administrateurs.
DELETE FROM "autorisations_pages" WHERE "page" = 'validation_rh';--> statement-breakpoint
-- Étapes RH des circuits retirées, puis étapes renumérotées sans trou (en deux temps : index unique par circuit et ordre).
DELETE FROM "etapes_circuits" WHERE "signataire" = 'rh';--> statement-breakpoint
UPDATE "etapes_circuits" SET "ordre" = "ordre" + 100;--> statement-breakpoint
UPDATE "etapes_circuits" AS e SET "ordre" = r."rang"
  FROM (SELECT "id", row_number() OVER (PARTITION BY "circuit_id" ORDER BY "ordre") AS "rang" FROM "etapes_circuits") AS r
  WHERE e."id" = r."id";--> statement-breakpoint
-- Un circuit qui n'avait que la RH reçoit le N+1 (sans titulaire : un super administrateur signe).
INSERT INTO "etapes_circuits" ("circuit_id", "ordre", "signataire", "est_obligatoire")
  SELECT c."id", 1, 'n1', true FROM "circuits_validation" AS c
  WHERE NOT EXISTS (SELECT 1 FROM "etapes_circuits" AS e WHERE e."circuit_id" = c."id");--> statement-breakpoint
-- Demandes déjà déposées : l'étape RH devient le compte qui l'a signée, sinon un compte vide (super administrateur).
UPDATE "etapes_demandes" AS e SET "signataire" = 'compte', "compte_id" = (
    SELECT v."valide_par" FROM "validations_demandes" AS v WHERE v."demande_id" = e."demande_id" AND v."niveau" = e."ordre"
  )
  WHERE e."signataire" = 'rh';--> statement-breakpoint
ALTER TABLE "autorisations_pages" ADD CONSTRAINT "autorisations_pages_page_valide" CHECK ("autorisations_pages"."page" IN ('sites', 'departements', 'postes', 'personnes', 'planning', 'consultation_evenements', 'profils_horaires', 'rotations', 'horaire_dynamique', 'groupes', 'affectations', 'pointages_manuels', 'evenements', 'absences', 'demandes_conges', 'circuits_validation', 'droits_conges', 'compteurs', 'detail_jour', 'etat_presences', 'etat_evenements', 'etat_conges', 'etat_pointages', 'rapport_presences'));--> statement-breakpoint
ALTER TABLE "demandes_conges" ADD CONSTRAINT "demandes_conges_niveau_valide" CHECK ("demandes_conges"."niveau" BETWEEN 1 AND 10);--> statement-breakpoint
ALTER TABLE "etapes_circuits" ADD CONSTRAINT "etapes_circuits_ordre_valide" CHECK ("etapes_circuits"."ordre" BETWEEN 1 AND 10);--> statement-breakpoint
ALTER TABLE "etapes_circuits" ADD CONSTRAINT "etapes_circuits_signataire_valide" CHECK ("etapes_circuits"."signataire" IN ('n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9', 'n10', 'compte'));--> statement-breakpoint
ALTER TABLE "etapes_demandes" ADD CONSTRAINT "etapes_demandes_ordre_valide" CHECK ("etapes_demandes"."ordre" BETWEEN 1 AND 10);--> statement-breakpoint
ALTER TABLE "etapes_demandes" ADD CONSTRAINT "etapes_demandes_signataire_valide" CHECK ("etapes_demandes"."signataire" IN ('n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9', 'n10', 'compte'));--> statement-breakpoint
ALTER TABLE "utilisateurs" ADD CONSTRAINT "utilisateurs_niveaux_signature" CHECK ("utilisateurs"."niveaux_signature" ~ '^((10|[1-9])(,(10|[1-9]))*)?$' AND ("utilisateurs"."employe_id" IS NULL OR "utilisateurs"."niveaux_signature" = ''));--> statement-breakpoint
ALTER TABLE "validations_demandes" ADD CONSTRAINT "validations_demandes_niveau_valide" CHECK ("validations_demandes"."niveau" BETWEEN 1 AND 10);