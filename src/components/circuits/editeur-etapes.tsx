"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus, X } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";
import { BoutonIcone } from "@/components/ui/bouton-icone";
import { MessageErreur } from "@/components/ui/message-erreur";
import { ETAPES_CIRCUIT_MAX } from "@/lib/constantes";
import { deplacerElement, type EtapeCircuit } from "@/lib/metier/circuits";
import { TEXTES_CIRCUITS as textes } from "@/lib/textes/circuits";
import { cn } from "@/lib/utils";
import type { ResponsablePossible } from "@/types";
import { nomSignataire } from "./suite-signatures";

/** `cle` : identité de la ligne à l'écran, gardée pendant un déplacement. */
export type EtapeSaisie = EtapeCircuit & { cle: string };
type Choix = Pick<EtapeCircuit, "signataire" | "compteId">;

const CHOIX_FIXES: Choix[] = [
  { signataire: "n1", compteId: null },
  { signataire: "n2", compteId: null },
  { signataire: "rh", compteId: null },
];
/** Valeur d'un choix dans la liste déroulante : « n1 », « rh », ou l'identifiant du compte (vide : supprimé). */
const valeurDe = ({ signataire, compteId }: Choix) => (signataire === "compte" ? (compteId ?? "") : signataire);

/** Étapes d'un circuit : signataire, obligatoire ou non, ordre par glisser-déposer ou par flèches. */
export function EditeurEtapes({ etapes, onChanger, comptes, erreur }: {
  etapes: EtapeSaisie[];
  onChanger: (etapes: EtapeSaisie[]) => void;
  comptes: ResponsablePossible[];
  erreur?: string;
}) {
  // Rang de l'étape glissée. Rien ne bouge avant le lâcher : déplacer la ligne pendant le geste l'interrompt.
  const glissee = useRef<number | null>(null);
  const [rangVise, setRangVise] = useState<number | null>(null);
  const choisis = new Set(etapes.map(valeurDe));
  // Un compte désactivé n'est proposé que s'il est déjà dans le circuit.
  const choix: Choix[] = [...CHOIX_FIXES, ...comptes.filter(({ id, estActif }) => estActif || choisis.has(id)).map(({ id }): Choix => ({ signataire: "compte", compteId: id }))];
  const libres = choix.filter((element) => !choisis.has(valeurDe(element)));

  const changer = (cle: string, changement: Partial<EtapeCircuit>) => onChanger(etapes.map((etape) => (etape.cle === cle ? { ...etape, ...changement } : etape)));
  const terminerGlisser = () => {
    glissee.current = null;
    setRangVise(null);
  };

  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={erreur ? "erreur-etapes" : undefined}>
      <legend className="mb-3 text-base font-semibold text-marine">{textes.etapes}</legend>
      <ol className="flex flex-col gap-2">
        {etapes.map((etape, rang) => {
          const valeur = valeurDe(etape);
          return (
            <li
              key={etape.cle}
              onDragOver={(survol) => {
                if (glissee.current === null) return;
                survol.preventDefault();
                setRangVise(rang);
              }}
              onDrop={(depot) => {
                depot.preventDefault();
                if (glissee.current !== null) onChanger(deplacerElement(etapes, glissee.current, rang));
                terminerGlisser();
              }}
              className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border p-2", rang === rangVise ? "border-primaire bg-ciel" : "border-bordure bg-surface")}
            >
              <span
                draggable
                title={textes.deplacer(rang + 1)}
                onDragStart={(glisse) => {
                  glissee.current = rang;
                  glisse.dataTransfer.effectAllowed = "move";
                  glisse.dataTransfer.setData("text/plain", String(rang + 1));
                }}
                onDragEnd={terminerGlisser}
                className="hidden cursor-grab p-1 text-texte-secondaire active:cursor-grabbing lg:block"
              >
                <GripVertical className="size-5" aria-hidden="true" />
              </span>
              <span className="w-5 text-center text-base font-semibold tabular-nums text-marine" aria-hidden="true">{rang + 1}</span>
              <select
                aria-label={textes.signataireEtape(rang + 1)}
                value={valeur}
                onChange={(evenement) => changer(etape.cle, choix.find((element) => valeurDe(element) === evenement.target.value) ?? {})}
                className="h-11 min-w-0 flex-1 rounded-lg border border-bordure-champ bg-surface px-3 text-base text-texte focus-visible:border-primaire focus-visible:outline-2 focus-visible:outline-primaire lg:h-10"
              >
                {valeur === "" && <option value="">{textes.signataires.compte}</option>}
                {choix.map((element) => (
                  <option key={valeurDe(element)} value={valeurDe(element)} disabled={valeurDe(element) !== valeur && choisis.has(valeurDe(element))}>
                    {nomSignataire(element, comptes)}
                  </option>
                ))}
              </select>
              <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-texte">
                  <input type="checkbox" checked={etape.estObligatoire} onChange={(evenement) => changer(etape.cle, { estObligatoire: evenement.target.checked })} className="size-5 shrink-0 cursor-pointer accent-primaire focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire" />
                  {textes.obligatoire}
                </label>
                <span className="flex">
                  <BoutonIcone libelle={textes.monter(rang + 1)} Icone={ArrowUp} disabled={rang === 0} onClick={() => onChanger(deplacerElement(etapes, rang, rang - 1))} />
                  <BoutonIcone libelle={textes.descendre(rang + 1)} Icone={ArrowDown} disabled={rang === etapes.length - 1} onClick={() => onChanger(deplacerElement(etapes, rang, rang + 1))} />
                  <BoutonIcone libelle={textes.retirer(rang + 1)} Icone={X} estDanger disabled={etapes.length === 1} onClick={() => onChanger(etapes.filter(({ cle }) => cle !== etape.cle))} />
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      <MessageErreur id="erreur-etapes" message={erreur} />
      {etapes.length < ETAPES_CIRCUIT_MAX && libres.length > 0 && (
        <Bouton variante="contour" className="w-full sm:w-fit" onClick={() => onChanger([...etapes, { ...libres[0], estObligatoire: true, cle: crypto.randomUUID() }])}>
          <Plus className="size-5" aria-hidden="true" />
          {textes.ajouterEtape}
        </Bouton>
      )}
    </fieldset>
  );
}
