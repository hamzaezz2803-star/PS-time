"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Layers } from "lucide-react";
import { deplacerNiveau, enregistrerNiveau, supprimerNiveau } from "@/app/(connecte)/administration/niveaux/types-actions";
import { GestionListe, type ColonneListe, type ProprietesFormulaireListe } from "@/components/liste/gestion-liste";
import { caseSaisie, useFormulaireListe, valeurSaisie } from "@/components/liste/utiliser-formulaire-liste";
import { BoutonIcone } from "@/components/ui/bouton-icone";
import { CaseACocher } from "@/components/ui/case-a-cocher";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { MessageErreur } from "@/components/ui/message-erreur";
import { Pastille } from "@/components/ui/pastille";
import { PiedFormulaire } from "@/components/ui/pied-formulaire";
import { LONGUEUR_MAX_LIBELLE_NIVEAU } from "@/lib/constantes";
import { TEXTES_NIVEAUX as textes } from "@/lib/textes/niveaux";
import type { Niveau } from "@/types";

/** Flèches monter et descendre d'un niveau ; l'erreur éventuelle est affichée par l'appelant. */
function FlechesNiveau({ niveau, niveaux, onErreur }: { niveau: Niveau; niveaux: Niveau[]; onErreur: (message: string | null) => void }) {
  const [enCours, demarrer] = useTransition();
  const rang = niveaux.findIndex(({ id }) => id === niveau.id);
  const deplacer = (sens: "monter" | "descendre") => demarrer(async () => onErreur(await deplacerNiveau({ id: niveau.id, sens })));
  return (
    <span className="flex items-center">
      <span className="w-6 tabular-nums">{rang + 1}</span>
      <BoutonIcone libelle={textes.monter(niveau.nom)} Icone={ArrowUp} disabled={enCours || rang <= 0} onClick={() => deplacer("monter")} />
      <BoutonIcone libelle={textes.descendre(niveau.nom)} Icone={ArrowDown} disabled={enCours || rang === niveaux.length - 1} onClick={() => deplacer("descendre")} />
    </span>
  );
}

/** Types de niveaux, du plus haut au plus bas ; les flèches changent l'ordre. */
export function GestionNiveaux({ niveaux }: { niveaux: Niveau[] }) {
  const [erreur, setErreur] = useState<string | null>(null);

  const colonnes: ColonneListe<Niveau>[] = [
    { titre: textes.colonnes.libelle, rendu: (niveau) => niveau.nom },
    { titre: textes.colonnes.ordre, estSecondaire: true, rendu: (niveau) => <FlechesNiveau niveau={niveau} niveaux={niveaux} onErreur={setErreur} /> },
    { titre: textes.colonnes.unites, estSecondaire: true, rendu: (niveau) => <span className="tabular-nums text-texte-secondaire">{textes.unites(niveau.nombreUnites)}</span> },
    { titre: textes.colonnes.etat, estSecondaire: true, rendu: (niveau) => <Pastille ton={niveau.estActif ? "succes" : "neutre"}>{niveau.estActif ? textes.actif : textes.inactif}</Pastille> },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div role="alert" aria-live="polite">
        <MessageErreur message={erreur ?? undefined} className="rounded-lg border border-erreur/30 bg-erreur/5 p-3" />
      </div>
      <GestionListe elements={niveaux} colonnes={colonnes} textes={textes} icone={Layers} rendreFormulaire={(proprietes) => <FormulaireNiveau {...proprietes} niveaux={niveaux} />} actionSupprimer={supprimerNiveau} />
    </div>
  );
}

/** Création (sans `element`) ou modification d'un type de niveau. */
function FormulaireNiveau({ element, niveaux, onTermine, onAnnuler }: ProprietesFormulaireListe<Niveau> & { niveaux: Niveau[] }) {
  const [erreurOrdre, setErreurOrdre] = useState<string | null>(null);
  const [etat, action, enCours] = useFormulaireListe(enregistrerNiveau, onTermine);
  return (
    <form action={action} noValidate className="flex min-h-0 flex-1 flex-col">
      {element && <input type="hidden" name="id" value={element.id} />}
      <div key={etat.numeroReponse} className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5 sm:px-6">
        <ChampFormulaire
          nom="libelle"
          libelle={textes.libelle}
          defaultValue={valeurSaisie(etat, "libelle", element?.nom ?? "")}
          maxLength={LONGUEUR_MAX_LIBELLE_NIVEAU}
          autoComplete="off"
          required
          erreur={etat.erreursChamps?.libelle}
          data-focus-initial
        />
        <CaseACocher nom="estActif" libelle={textes.actif} defaultChecked={caseSaisie(etat, "estActif", element?.estActif ?? true)} />
      </div>
      {/* Petit écran : la colonne Ordre est masquée dans la liste, les flèches sont ici. */}
      {element && (
        <div className="flex items-center gap-3 px-5 pb-4 sm:px-6 md:hidden">
          <span className="text-sm font-medium">{textes.colonnes.ordre}</span>
          <FlechesNiveau niveau={element} niveaux={niveaux} onErreur={setErreurOrdre} />
        </div>
      )}
      <PiedFormulaire message={etat.message ?? erreurOrdre ?? undefined} enCours={enCours} libelle={textes.enregistrer} libelleEnCours={textes.enregistrementEnCours} libelleAnnuler={textes.annuler} onAnnuler={onAnnuler} />
    </form>
  );
}
