import { formaterValeur } from "@/lib/metier/compteurs/format";
import { TEXTES_COMPTEURS } from "@/lib/textes/compteurs";
import { TEXTES_DOCUMENTATION_COMPTEURS } from "@/lib/textes/documentation-compteurs";
import { EXEMPLES_COMPTEURS, type ExempleCompteur } from "@/lib/textes/exemples-compteurs";
import { BoutonCopier } from "./bouton-copier";

const textes = TEXTES_DOCUMENTATION_COMPTEURS.exemples;

function Exemple({ code, nom, unite, remise, algorithme, essais }: ExempleCompteur) {
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-lg border border-bordure p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-marine">{nom}</h3>
          <p className="break-words font-mono text-sm text-primaire">{code}</p>
        </div>
        <BoutonCopier texte={algorithme} nom={nom} />
      </div>
      <p className="text-sm text-texte-secondaire">
        {textes.unite} : {TEXTES_COMPTEURS.unitesCourtes[unite]} · {textes.remise} : {TEXTES_COMPTEURS.remises[remise]}
      </p>
      <pre className="flex-1 whitespace-pre-wrap break-words rounded-md bg-fond px-3 py-2 font-mono text-sm leading-6 text-texte ring-1 ring-inset ring-bordure">{algorithme}</pre>
      <ul className="flex flex-col gap-1 text-sm">
        {essais.map(({ cas, resultat }) => (
          <li key={cas} className="flex items-baseline justify-between gap-3">
            <span className="text-texte">{cas}</span>
            <span className="shrink-0 font-semibold tabular-nums text-marine">{formaterValeur(resultat, unite)}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** Compteurs prêts à copier, avec leurs réglages et des cas calculés. */
export function Exemples() {
  return (
    <ul className="grid gap-4 xl:grid-cols-2">
      {EXEMPLES_COMPTEURS.map((exemple) => (
        <Exemple key={exemple.code} {...exemple} />
      ))}
    </ul>
  );
}
