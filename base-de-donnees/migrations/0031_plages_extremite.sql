-- Plage « Extrémité » (11/12/2026, demande du responsable) : un pointage fait dans cette plage est
-- validé à l'heure prévue (borne de la plage fixe voisine), comme l'ancienne plage « Variable ».
-- La plage « Variable » garde désormais l'heure réelle. Les plages variables existantes deviennent
-- des extrémités : les profils déjà saisis gardent exactement le même comportement.
ALTER TABLE "plages_profils" DROP CONSTRAINT "plages_profils_type_valide";--> statement-breakpoint
ALTER TABLE "plages_profils" ADD CONSTRAINT "plages_profils_type_valide" CHECK ("plages_profils"."type" IN ('interdite', 'neutralisee', 'variable', 'extremite', 'fixe', 'repas', 'retard_tolere'));--> statement-breakpoint
UPDATE "plages_profils" SET "type" = 'extremite' WHERE "type" = 'variable';
