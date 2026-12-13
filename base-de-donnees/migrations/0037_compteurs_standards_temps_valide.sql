-- Compteurs standards : présence validée par plages (arrivées et départs validés, pause déduite)
-- et débit / crédit sur le temps validé, absence non justifiée comprise. Une nouvelle version est
-- gardée pour chaque formule changée.
CREATE TABLE "pack_temps_valide" ("numero_pack" integer PRIMARY KEY, "formule" varchar(2000) NOT NULL, "adaptation" varchar(1000) NOT NULL);--> statement-breakpoint
INSERT INTO "pack_temps_valide" ("numero_pack", "formule", "adaptation") VALUES
(2, 'DUREE_TRAVAILLEE_MIN', 'Temps entre chaque arrivée et le départ qui suit, aux heures réellement pointées. Une pause non pointée est déduite d''après le profil horaire.'),
(3, 'DUREE_VALIDEE_MIN', 'Même calcul que la présence badgée, aux heures validées : une arrivée en avance compte à partir de l''heure prévue, un départ tardif jusqu''à l''heure prévue. Les plages variables gardent l''heure réelle.'),
(26, 'DUREE_TOTALE_MIN', 'Présence validée du jour plus les événements de présence (formation, mission). Une journée complète d''événement de présence vaut la durée prévue.'),
(27, 'DUREE_TOTALE_MIN', 'Même calcul que Temps total, cumulé sur l''année.'),
(28, 'DEBIT_CREDIT_VEILLE_MIN', 'Débit / crédit de la veille, sur le temps validé.'),
(6, 'DEBIT_CREDIT_MIN', 'Temps validé, plus les événements, moins la durée prévue : positif = crédit, négatif = débit. Une absence justifiée ne crée pas de débit ; une absence non justifiée compte toute la durée prévue en débit.'),
(30, 'MIN(DUREE_VALIDEE_MIN, COALESCE(DUREE_PREVUE_MIN, 0))', 'Présence validée, limitée à la durée prévue du jour (0 un jour de repos).'),
(8, 'DUREE_TRAVAILLEE_MIN', 'Temps travaillé, pauses déduites, cumulé sur la semaine.'),
(9, 'DUREE_NUIT_MIN', 'Présence comprise entre 21 h et 6 h (Code du travail, art. 172). Un service de nuit compte pour le jour où il commence.');--> statement-breakpoint
UPDATE "compteurs" c
SET "version" = c."version" + CASE WHEN c."formule" <> p."formule" THEN 1 ELSE 0 END, "formule" = p."formule", "adaptation" = p."adaptation"
FROM "pack_temps_valide" p
WHERE c."numero_pack" = p."numero_pack";--> statement-breakpoint
INSERT INTO "compteurs_versions" ("compteur_id", "version", "formule", "remise_cumul", "depart_droit", "unite")
SELECT c."id", c."version", c."formule", c."remise_cumul", c."depart_droit", c."unite"
FROM "compteurs" c
JOIN "pack_temps_valide" p ON p."numero_pack" = c."numero_pack"
ON CONFLICT ("compteur_id", "version") DO NOTHING;--> statement-breakpoint
DROP TABLE "pack_temps_valide";
