import type { Signataires } from "@/lib/metier/hierarchie";
import { TEXTES_PERSONNES } from "@/lib/textes/personnes";

const { signataires: textes } = TEXTES_PERSONNES;

/** N+1 et N+2 de l'unité choisie dans le formulaire, en lecture seule (noms des comptes). */
export function SignatairesEmploye({ signataires }: { signataires?: Signataires }) {
  const lignes = [
    { libelle: textes.n1, nom: signataires?.n1 },
    { libelle: textes.n2, nom: signataires?.n2 },
  ];
  return (
    <dl aria-live="polite" className="grid grid-cols-2 gap-x-4">
      {lignes.map(({ libelle, nom }) => (
        <div key={libelle} className="flex min-w-0 flex-col gap-2">
          <dt className="text-sm font-medium text-texte">{libelle}</dt>
          <dd className={nom ? "break-words text-base text-texte" : "text-base text-texte-secondaire"}>{nom ?? textes.aucun}</dd>
        </div>
      ))}
    </dl>
  );
}
