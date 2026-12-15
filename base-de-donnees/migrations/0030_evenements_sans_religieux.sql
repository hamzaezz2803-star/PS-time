-- Fin des événements religieux (11/12/2026, demande du responsable) : les fêtes religieuses se
-- saisissent dans Administration > Jours fériés (repos pour tous). Les exemples de la migration
-- 0028 sont retirés s'ils n'ont jamais servi (aucune saisie, aucun droit, aucun compteur qui les
-- cite) ; sinon ils restent comme des événements ordinaires.
DELETE FROM "evenements" AS e
WHERE e."est_religieux"
	AND e."code" IN ('AIF', 'AIA', 'MOH', 'MAW')
	AND NOT EXISTS (SELECT 1 FROM "evenements_employes" AS s WHERE s."evenement_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "droits_conges" AS d WHERE d."evenement_id" = e."id")
	AND NOT EXISTS (
		SELECT 1 FROM "compteurs" AS c
		WHERE c."depart_droit" = e."code" OR upper(c."formule") ~ ('_' || e."code" || '([^A-Z0-9_]|$)')
	)
	AND NOT EXISTS (SELECT 1 FROM "compteurs_versions" AS v WHERE v."depart_droit" = e."code");--> statement-breakpoint
ALTER TABLE "evenements" DROP COLUMN "est_religieux";
