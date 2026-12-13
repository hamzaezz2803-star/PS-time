"use client";

import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { formaterValeur, type UniteCompteur } from "@/lib/metier/compteurs/format";
import { variablesPour } from "@/lib/metier/compteurs/variables";
import { calculerFormule, compilerFormule, type Etape } from "@/lib/metier/formules/formule";
import type { JourneeLue } from "@/lib/metier/formules/plages";
import { genererPlages } from "@/lib/metier/profil-horaire";
import { TEXTES_COMPTEURS } from "@/lib/textes/compteurs";
import { messageErreurFormule } from "@/lib/textes/formules";
import { TEXTES_VARIABLES } from "@/lib/textes/variables-compteurs";
import { cn } from "@/lib/utils";
import { useCodesEvenements } from "./contexte-codes";
import { EtapesCalcul } from "./etapes-calcul";

const textes = TEXTES_COMPTEURS.test;

/** Champ vide ou illisible = donnée manquante (null), jamais 0. « 08:30 » est compté en minutes. */
const lireNombre = (saisie: string | undefined): number | null => {
  if (saisie === undefined || saisie.trim() === "") return null;
  const heure = /^(\d{1,2}):([0-5]\d)$/.exec(saisie.trim());
  if (heure) return Number(heure[1]) * 60 + Number(heure[2]);
  const nombre = Number(saisie.replace(",", "."));
  return Number.isFinite(nombre) ? nombre : null;
};

/** Champs d'essai de PRES et ABSENCE : une présence et, si l'algorithme lit les plages, l'horaire prévu. */
const CHAMPS_PRESENCE = [
  { nom: "arrivee", libelle: textes.arrivee },
  { nom: "depart", libelle: textes.depart },
];
const CHAMPS_HORAIRE = [
  { nom: "debutPrevu", libelle: textes.debutPrevu },
  { nom: "finPrevue", libelle: textes.finPrevue },
  { nom: "debutRepas", libelle: textes.debutRepas },
  { nom: "finRepas", libelle: textes.finRepas },
];
const CHAMPS_JOURNEE = new Set([...CHAMPS_PRESENCE, ...CHAMPS_HORAIRE].map(({ nom }) => nom));
// Comme le remplissage rapide d'un profil : une heure d'extrémité avant et après.
const MARGE_ESSAI_MINUTES = 60;

/** Journée d'essai ; sans arrivée ni départ, l'employé est absent toute la journée. */
function journeeEssai(saisies: Record<string, string>): JourneeLue {
  const lire = (nom: string) => lireNombre(saisies[nom]);
  const [debut, fin] = [lire("arrivee"), lire("depart")];
  const [debutRepas, finRepas] = [lire("debutRepas"), lire("finRepas")];
  const presences = debut !== null && fin !== null ? [{ debut, fin }] : null;
  const repas = debutRepas === null && finRepas === null ? null : { debut: debutRepas, fin: finRepas };
  const plages = genererPlages({ debut: lire("debutPrevu"), fin: lire("finPrevue"), repas, marge: MARGE_ESSAI_MINUTES });
  // Un horaire incomplet ne donne aucun résultat, plutôt qu'un 0 trompeur.
  const presencesFinales = plages === null ? null : debut === null && fin === null ? [] : presences;
  return { presences, presencesFinales, plages: plages ?? [] };
}

/** Essai du calcul avec des valeurs saisies, calculé directement dans le navigateur. */
export function TestFormule({ formule, unite }: { formule: string; unite: UniteCompteur }) {
  const [saisies, setSaisies] = useState<Record<string, string>>({});
  const { codes } = useCodesEvenements();

  const compilation = compilerFormule(formule, variablesPour(codes));
  const champs = compilation.ok
    ? [
        ...(compilation.formule.litJournee ? CHAMPS_PRESENCE : []),
        ...(compilation.formule.litPlages ? CHAMPS_HORAIRE : []),
        ...compilation.formule.variables.map((nom) => ({ nom, libelle: TEXTES_VARIABLES[nom as keyof typeof TEXTES_VARIABLES]?.libelle })),
      ]
    : [];
  const etapes: Etape[] = [];
  const resultat = compilation.ok
    ? calculerFormule(
        compilation.formule,
        Object.fromEntries(compilation.formule.variables.map((nom) => [nom, lireNombre(saisies[nom])])),
        journeeEssai(saisies),
        etapes,
      )
    : null;

  return (
    <details className="group rounded-lg border border-bordure bg-surface">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3.5 text-base font-medium text-marine focus-visible:outline-2 focus-visible:outline-primaire">
        <FlaskConical className="size-4 text-primaire" aria-hidden="true" />
        {textes.titre}
      </summary>
      <div className="flex flex-col gap-3 border-t border-bordure p-3.5">
        {!compilation.ok ? (
          <p className="text-sm text-texte-secondaire">{textes.formuleInvalide}</p>
        ) : champs.length === 0 ? (
          <p className="text-sm text-texte-secondaire">{textes.aucuneVariable}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {champs.map(({ nom, libelle }) => (
              <label key={nom} className="flex flex-col gap-1 text-sm">
                {CHAMPS_JOURNEE.has(nom) ? null : <span className="font-mono text-primaire">{nom}</span>}
                <span className="text-texte-secondaire">{libelle}</span>
                <input
                  type="text"
                  value={saisies[nom] ?? ""}
                  onChange={(evenement) => setSaisies((actuelles) => ({ ...actuelles, [nom]: evenement.target.value }))}
                  className="h-11 rounded-lg border border-bordure-champ bg-surface px-3 text-base tabular-nums focus-visible:border-primaire focus-visible:outline-2 focus-visible:outline-primaire lg:h-10"
                />
              </label>
            ))}
          </div>
        )}
        {resultat && (
          <p aria-live="polite" className={cn("rounded-md px-3 py-2 text-base", resultat.ok ? "bg-ciel text-marine" : "bg-erreur/5 text-erreur")}>
            <span className="font-medium">{textes.resultat} : </span>
            <span className="tabular-nums">{resultat.ok ? formaterValeur(resultat.valeur, unite) : messageErreurFormule(resultat.erreur)}</span>
          </p>
        )}
        {resultat && <EtapesCalcul formule={formule} etapes={etapes} />}
      </div>
    </details>
  );
}
