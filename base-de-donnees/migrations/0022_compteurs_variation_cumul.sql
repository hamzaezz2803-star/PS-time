ALTER TABLE "compteurs" ADD COLUMN "remise_cumul" varchar(8) DEFAULT 'MOIS' NOT NULL;--> statement-breakpoint
ALTER TABLE "compteurs" ADD COLUMN "depart_droit" varchar(3);--> statement-breakpoint
ALTER TABLE "compteurs_versions" ADD COLUMN "remise_cumul" varchar(8) DEFAULT 'MOIS' NOT NULL;--> statement-breakpoint
ALTER TABLE "compteurs_versions" ADD COLUMN "depart_droit" varchar(3);--> statement-breakpoint
ALTER TABLE "compteurs" ADD CONSTRAINT "compteurs_remise_cumul_valide" CHECK ("compteurs"."remise_cumul" IN ('SEMAINE', 'MOIS', 'ANNEE'));--> statement-breakpoint
ALTER TABLE "compteurs" ADD CONSTRAINT "compteurs_depart_droit_valide" CHECK ("compteurs"."depart_droit" IS NULL OR "compteurs"."depart_droit" ~ '^[A-Z0-9]{1,3}$');--> statement-breakpoint
-- Compteurs en variation (V, formule du jour) et cumul (C = cumul de la veille + V), demande du
-- responsable du 03/12/2026. La remise à zéro du cumul reprend la plus longue périodicité cochée.
UPDATE "compteurs" SET "remise_cumul" = CASE WHEN "mensuel" THEN 'MOIS' WHEN "hebdomadaire" THEN 'SEMAINE' ELSE 'MOIS' END;--> statement-breakpoint
UPDATE "compteurs_versions" SET "remise_cumul" = CASE WHEN "mensuel" THEN 'MOIS' WHEN "hebdomadaire" THEN 'SEMAINE' ELSE 'MOIS' END;--> statement-breakpoint
-- Compteurs standards dont la formule lisait un cumul : nouvelle formule du jour (nouvelle version).
-- Congés : V = jours pris le jour (JOURS_<code>), le solde part du droit aux congés (départ).
-- Seuils de la semaine : V = part du seuil franchie ce jour-là (TRAVAILLE_SEMAINE_AVANT_MIN = travaillé du lundi à la veille).
CREATE TEMPORARY TABLE "pack_cumul" ("numero_pack" integer PRIMARY KEY, "formule" varchar(2000) NOT NULL, "remise_cumul" varchar(8) NOT NULL, "depart_droit" varchar(3), "adaptation" varchar(1000) NOT NULL);--> statement-breakpoint
INSERT INTO "pack_cumul" VALUES
(12, 'JOURS_CP', 'ANNEE', NULL, 'Jours où l''événement CP est retenu en journée entière, cumulés sur l''année. Changez le code si votre congé payé en a un autre.'),
(13, '-JOURS_CP', 'ANNEE', 'CP', 'Le cumul part du droit aux congés CP de l''employé (reliquat, droit, suppléments, report) et diminue d''un jour par jour de congé retenu, sur la période du droit.'),
(14, 'JOURS_RTT', 'ANNEE', NULL, 'Jours où l''événement RTT est retenu en journée entière, cumulés sur l''année.'),
(15, '-JOURS_RTT', 'ANNEE', 'RTT', 'Le cumul part du droit aux congés RTT de l''employé et diminue d''un jour par jour de RTT retenu, sur la période du droit.'),
(17, '(MAX(TRAVAILLE_SEMAINE_AVANT_MIN + DUREE_TRAVAILLEE_MIN - 2520, 0) - MAX(TRAVAILLE_SEMAINE_AVANT_MIN - 2520, 0)) * 0.5', 'SEMAINE', NULL, 'La moitié du temps travaillé au-delà de 42 h dans la semaine : chaque jour ajoute la part franchie ce jour-là ; le cumul de la semaine donne le repos compensateur.'),
(24, 'MIN(MAX(TRAVAILLE_SEMAINE_AVANT_MIN + DUREE_TRAVAILLEE_MIN - 2640, 0), 480) - MIN(MAX(TRAVAILLE_SEMAINE_AVANT_MIN - 2640, 0), 480)', 'SEMAINE', NULL, 'Temps travaillé entre 44 h et 52 h dans la semaine : chaque jour ajoute la part franchie ce jour-là ; le cumul de la semaine donne les heures à 125 %.'),
(25, 'MAX(TRAVAILLE_SEMAINE_AVANT_MIN + DUREE_TRAVAILLEE_MIN - 3120, 0) - MAX(TRAVAILLE_SEMAINE_AVANT_MIN - 3120, 0)', 'SEMAINE', NULL, 'Temps travaillé au-delà de 52 h dans la semaine : chaque jour ajoute la part franchie ce jour-là ; le cumul de la semaine donne les heures à 150 %.');--> statement-breakpoint
UPDATE "compteurs" c
SET "formule" = p."formule", "remise_cumul" = p."remise_cumul", "depart_droit" = p."depart_droit", "adaptation" = p."adaptation", "est_a_adapter" = false, "version" = c."version" + 1
FROM "pack_cumul" p
WHERE c."numero_pack" = p."numero_pack";--> statement-breakpoint
INSERT INTO "compteurs_versions" ("compteur_id", "version", "formule", "remise_cumul", "depart_droit", "journalier", "hebdomadaire", "mensuel", "unite")
SELECT c."id", c."version", c."formule", c."remise_cumul", c."depart_droit", true, false, false, c."unite"
FROM "compteurs" c
JOIN "pack_cumul" p ON p."numero_pack" = c."numero_pack";--> statement-breakpoint
DROP TABLE "pack_cumul";
