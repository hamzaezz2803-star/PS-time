-- Premier jour du mois comptable de l'entreprise (demande du responsable du 03/12/2026) : les cumuls
-- des compteurs remis à zéro chaque mois ou chaque année repartent ce jour-là (1 = mois civil, valeur
-- de toutes les installations existantes ; 28 au plus pour exister chaque mois).
ALTER TABLE "entreprise" ADD COLUMN "premier_jour_mois" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "entreprise" ADD CONSTRAINT "entreprise_premier_jour_mois" CHECK ("entreprise"."premier_jour_mois" BETWEEN 1 AND 28);