-- Exemples d'événements religieux (08/12/2026, demande du responsable) : fêtes religieuses du
-- Maroc, chômées et payées, saisies pour tous les employés en poste (Présence > Saisie des
-- événements). Leurs dates dépendent de la lune : elles se saisissent chaque année.
-- Un code ou un libellé déjà pris chez le client n'est pas écrasé (ON CONFLICT DO NOTHING).
INSERT INTO "evenements" ("code", "nom", "type", "effet", "unite_saisie", "priorite", "est_religieux")
VALUES
	('AIF', 'Aïd al-Fitr', 'absence', 'absence_justifiee', 'journee', 100, true),
	('AIA', 'Aïd al-Adha', 'absence', 'absence_justifiee', 'journee', 100, true),
	('MOH', '1er Moharram (Nouvel An de l''Hégire)', 'absence', 'absence_justifiee', 'journee', 100, true),
	('MAW', 'Aïd al-Mawlid', 'absence', 'absence_justifiee', 'journee', 100, true)
ON CONFLICT DO NOTHING;
