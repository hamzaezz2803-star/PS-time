-- Compteurs comme dans les paramètres généraux de Gestor (demande du responsable du 03/12/2026) :
-- chaque compteur a un nom court, V01 pour la variation du jour et C01 pour son cumul ; familles
-- « Théorique » et « Débit / crédit » ; cinq compteurs standards ajoutés (n° 26 à 30 : Temps total,
-- Temps total année, Débit / crédit veille, Présence badgée et validée non majorées), insérés
-- désactivés comme les autres. Un code ou un libellé déjà pris n'est pas écrasé.
ALTER TABLE "compteurs" DROP CONSTRAINT "compteurs_famille_valide";--> statement-breakpoint
ALTER TABLE "compteurs" ADD CONSTRAINT "compteurs_famille_valide" CHECK ("compteurs"."famille" IS NULL OR "compteurs"."famille" IN ('theorique', 'presence', 'debit_credit', 'absences', 'heures_sup', 'conges', 'autres'));--> statement-breakpoint
ALTER TABLE "compteurs" ADD COLUMN "nom_court" integer;--> statement-breakpoint
INSERT INTO "compteurs" ("numero_pack", "famille", "code", "libelle", "formule", "remise_cumul", "unite", "description", "fonctionnement", "adaptation", "remise_a_zero", "est_a_adapter", "est_actif") VALUES
(26, 'presence', 'TEMPS_TOTAL', 'Temps total', 'COALESCE(MAX(DUREE_TRAVAILLEE_MIN - AVANCE_MIN - DEPASSEMENT_MIN, 0), 0) + DUREE_EVT_PRESENCE_MIN', 'MOIS', 'minutes',
 'Présence validée et absences créditrices.',
 'Temps total du jour (V04) et cumulé du cycle (C04) : présence validée plus absences qui comptent comme du temps de travail.',
 'Présence validée du jour (0 sans pointage) plus la durée des événements de présence.',
 'Chaque mois.', false, false),
(27, 'presence', 'TEMPS_TOTAL_ANNEE', 'Temps total année', 'COALESCE(MAX(DUREE_TRAVAILLEE_MIN - AVANCE_MIN - DEPASSEMENT_MIN, 0), 0) + DUREE_EVT_PRESENCE_MIN', 'ANNEE', 'minutes',
 'Temps total travaillé de l''année.',
 'Temps total année travaillé (V05) et son cumul annuel (C05).',
 'Même calcul que Temps total, cumulé du 1er janvier.',
 'Chaque année, au 1er janvier.', false, false),
(28, 'debit_credit', 'DEBIT_CREDIT_VEILLE', 'Débit / crédit veille', 'DEBIT_CREDIT_VEILLE_MIN', 'MOIS', 'minutes',
 'Débit ou crédit de la veille.',
 'Débit / crédit de la veille (V06) et son cumul (C06).',
 'Travaillé moins prévu de la veille.',
 'Chaque mois.', false, false),
(29, 'presence', 'PRESENCE_BADGEE_NON_MAJO', 'Présence badgée non majorée', 'MIN(DUREE_TRAVAILLEE_MIN, COALESCE(DUREE_PREVUE_MIN, 0))', 'MOIS', 'minutes',
 'Présence badgée dans la limite de l''horaire prévu.',
 'Présence badgée non majorée (V08) et son cumul (C08) : la part de la présence qui n''entre pas dans les heures supplémentaires.',
 'Temps travaillé, limité à la durée prévue du jour (0 un jour de repos).',
 'Chaque mois.', false, false),
(30, 'heures_sup', 'PRESENCE_VALIDEE_NON_MAJO', 'Présence validée non majorée', 'MIN(MAX(DUREE_TRAVAILLEE_MIN - AVANCE_MIN - DEPASSEMENT_MIN, 0), COALESCE(DUREE_PREVUE_MIN, 0))', 'MOIS', 'minutes',
 'Présence validée dans la limite de l''horaire prévu.',
 'Présence validée non majorée (V09) et son cumul (C09), base du calcul des heures supplémentaires.',
 'Présence validée, limitée à la durée prévue du jour (0 un jour de repos).',
 'Chaque mois.', false, false)
ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE "compteurs" SET "famille" = 'theorique' WHERE "numero_pack" = 1;--> statement-breakpoint
UPDATE "compteurs" SET "famille" = 'debit_credit' WHERE "numero_pack" = 6;--> statement-breakpoint
-- Noms courts de la liste Gestor (V01 à V09), puis les autres compteurs standards dans l'ordre du pack.
UPDATE "compteurs" c SET "nom_court" = n."nom_court"
FROM (VALUES (1, 1), (2, 2), (3, 3), (26, 4), (27, 5), (28, 6), (6, 7), (29, 8), (30, 9),
             (4, 10), (5, 11), (7, 12), (8, 13), (9, 14), (10, 15), (11, 16), (12, 17), (13, 18), (14, 19),
             (15, 20), (17, 21), (18, 22), (19, 23), (20, 24), (21, 25), (22, 26), (23, 27), (24, 28), (25, 29))
  AS n("numero_pack", "nom_court")
WHERE c."numero_pack" = n."numero_pack";--> statement-breakpoint
-- Compteurs créés par le client : à la suite, par libellé.
UPDATE "compteurs" c SET "nom_court" = s."rang" + 29
FROM (SELECT "id", row_number() OVER (ORDER BY "numero_pack" NULLS LAST, lower("libelle")) AS "rang" FROM "compteurs" WHERE "nom_court" IS NULL) s
WHERE c."id" = s."id";--> statement-breakpoint
ALTER TABLE "compteurs" ALTER COLUMN "nom_court" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "compteurs_nom_court_idx" ON "compteurs" USING btree ("nom_court");--> statement-breakpoint
ALTER TABLE "compteurs" ADD CONSTRAINT "compteurs_nom_court_valide" CHECK ("compteurs"."nom_court" BETWEEN 1 AND 999);--> statement-breakpoint
-- Première version des nouveaux compteurs standards (piste d'audit).
INSERT INTO "compteurs_versions" ("compteur_id", "version", "formule", "remise_cumul", "depart_droit", "unite")
SELECT c."id", c."version", c."formule", c."remise_cumul", c."depart_droit", c."unite"
FROM "compteurs" c
WHERE c."numero_pack" BETWEEN 26 AND 30
  AND NOT EXISTS (SELECT 1 FROM "compteurs_versions" v WHERE v."compteur_id" = c."id" AND v."version" = c."version");
