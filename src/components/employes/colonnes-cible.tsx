import { Building2, UserRound, UsersRound } from "lucide-react";
import type { ColonneListe } from "@/components/liste/gestion-liste";
import { Pastille } from "@/components/ui/pastille";
import { formaterJour } from "@/lib/formats";
import type { TypeCible } from "@/lib/metier/ciblage";
import { TEXTES_CIBLES as textes } from "@/lib/textes/cibles";

const ICONES = { employe: UserRound, groupe: UsersRound, departement: Building2 } as const;
type Ligne = { typeCible: TypeCible; cible: string; dateDebut: string; dateFin: string | null };

/** Colonnes « Pour » (nom et sorte de cible) et « Période » d'une liste de règles ciblées. */
export const COLONNE_CIBLE: ColonneListe<Ligne> = {
  titre: textes.colonnes.cible,
  rendu: (ligne) => (
    <span className="inline-flex flex-wrap items-center gap-2">
      {ligne.cible}
      <Pastille Icone={ICONES[ligne.typeCible]} ton="neutre">{textes.types[ligne.typeCible]}</Pastille>
    </span>
  ),
};

export const COLONNE_PERIODE: ColonneListe<Ligne> = {
  titre: textes.colonnes.periode,
  estSecondaire: true,
  rendu: (ligne) => <span className="whitespace-nowrap tabular-nums">{textes.periode(formaterJour(ligne.dateDebut), ligne.dateFin && formaterJour(ligne.dateFin))}</span>,
};
