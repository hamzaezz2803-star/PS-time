-- Audit des performances (docs/audit-performances-base.md) : liste et comptage des pointages manuels
-- par un index partiel ; index de l'auteur réduit aux pointages qui en ont un (les badgeuses n'en ont pas).
-- Construction de quelques secondes au plus : les écritures sur pointages attendent pendant ce temps.
DROP INDEX "pointages_saisi_par_idx";--> statement-breakpoint
CREATE INDEX "pointages_manuels_idx" ON "pointages" USING btree ("horodatage","cree_le") WHERE "pointages"."source" = 'manuel';--> statement-breakpoint
CREATE INDEX "pointages_saisi_par_idx" ON "pointages" USING btree ("saisi_par") WHERE "pointages"."saisi_par" IS NOT NULL;