import { formaterValeur } from "@/lib/metier/compteurs/format";
import type { Etape } from "@/lib/metier/formules/formule";
import { TEXTES_COMPTEURS } from "@/lib/textes/compteurs";

const textes = TEXTES_COMPTEURS.test;

const resultatEtape = (etape: Etape): string => {
  if (etape.type === "stop") return textes.arret;
  if (etape.type === "si") return etape.estVrai === null ? textes.inconnu : etape.estVrai ? textes.vrai : textes.faux;
  return etape.valeur === null ? textes.inconnu : formaterValeur(etape.valeur, "nombre");
};

/** Numéro et texte de la ligne de l'algorithme où se trouve l'instruction. */
function ligneDe(formule: string, position: number): { numero: number; texte: string } {
  const numero = formule.slice(0, position).split("\n").length;
  return { numero, texte: formule.slice(position).split("\n")[0].trim() };
}

/** Calcul pas à pas : chaque instruction exécutée, dans l'ordre, avec ce qu'elle a donné. */
export function EtapesCalcul({ formule, etapes }: { formule: string; etapes: readonly Etape[] }) {
  if (etapes.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <h4 className="text-sm font-medium text-texte">{textes.etapes}</h4>
      <ol className="flex flex-col divide-y divide-bordure rounded-md border border-bordure">
        {etapes.map((etape, rang) => {
          const { numero, texte } = ligneDe(formule, etape.position);
          return (
            <li key={rang} className="flex items-baseline gap-3 px-3 py-1.5 text-sm">
              <span className="w-14 shrink-0 text-texte-secondaire">{textes.ligne(numero)}</span>
              <code className="min-w-0 flex-1 break-words font-mono text-texte">{texte}</code>
              <span className="shrink-0 font-medium tabular-nums text-marine">{resultatEtape(etape)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
