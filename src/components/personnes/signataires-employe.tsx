import { niveauxTrouves, type Signataires } from "@/lib/metier/hierarchie";
import { TEXTES_PERSONNES } from "@/lib/textes/personnes";

const { signataires: textes } = TEXTES_PERSONNES;

/** Signataires (N+1, N+2...) de l'unité choisie dans le formulaire, en lecture seule (noms des comptes). */
export function SignatairesEmploye({ signataires }: { signataires?: Signataires }) {
  return (
    <dl aria-live="polite" className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
      {niveauxTrouves(signataires).map(({ niveau, valeur }) => (
        <div key={niveau} className="flex min-w-0 flex-col gap-2">
          <dt className="text-sm font-medium text-texte">{textes.niveau(niveau)}</dt>
          <dd className={valeur ? "break-words text-base text-texte" : "text-base text-texte-secondaire"}>{valeur ?? textes.aucun}</dd>
        </div>
      ))}
    </dl>
  );
}
