"use client";

import { Trash2, TriangleAlert } from "lucide-react";
import { BoutonIcone } from "@/components/ui/bouton-icone";
import { ChampFormulaire } from "@/components/ui/champ-formulaire";
import { ChampSelection, type OptionSelection } from "@/components/ui/champ-selection";
import { MessageErreur } from "@/components/ui/message-erreur";
import type { CouleurRegle } from "@/lib/constantes";
import { TEXTES_HORAIRE_DYNAMIQUE as textes } from "@/lib/textes/horaire-dynamique";
import { ChoixJours } from "./choix-jours";
import { ChoixCouleurRegle } from "./couleur-regle";

/** Plage en cours de saisie : `cle` nomme ses champs (`debut-<clé>`...), choisie dans le navigateur. */
export type PlageFormulaire = { cle: string; debut: string; fin: string; profilId: string; jours: number[]; couleur: CouleurRegle };

/** Une plage du formulaire d'une règle : fenêtre du premier pointage, profil, jours et couleur. */
export function PlageRegle({
  plage,
  numero,
  profils,
  erreurs,
  conflit,
  onChanger,
  onRetirer,
}: {
  plage: PlageFormulaire;
  numero: number;
  profils: OptionSelection[];
  erreurs?: Partial<Record<string, string>>;
  /** Numéro de la plage plus haut qui croise celle-ci, ou null. */
  conflit: number | null;
  onChanger: (modification: Partial<PlageFormulaire>) => void;
  /** Absent : la plage est la seule et ne se retire pas. */
  onRetirer?: () => void;
}) {
  const { cle } = plage;
  const erreur = (champ: string) => erreurs?.[`${champ}-${cle}`];
  // Libellé d'option « CODE · Nom » : sert seulement à l'aperçu de la pastille.
  const [codeApercu, ...nomApercu] = (profils.find((profil) => profil.valeur === plage.profilId)?.libelle ?? textes.profil).split(" · ");

  return (
    <fieldset className="flex flex-col gap-4 rounded-lg border border-bordure bg-fond/50 p-4">
      <input type="hidden" name="plage" value={cle} />
      <div className="flex items-center justify-between gap-2">
        <legend className="text-sm font-semibold text-marine">{textes.plageNumero(numero)}</legend>
        {onRetirer && <BoutonIcone libelle={textes.retirerPlage(numero)} Icone={Trash2} onClick={onRetirer} estDanger />}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <ChampFormulaire nom={`debut-${cle}`} libelle={textes.heureDebut} type="time" value={plage.debut} onChange={(e) => onChanger({ debut: e.target.value })} required erreur={erreur("debut")} />
        <ChampFormulaire nom={`fin-${cle}`} libelle={textes.heureFin} type="time" value={plage.fin} onChange={(e) => onChanger({ fin: e.target.value })} required erreur={erreur("fin")} />
        <ChampSelection
          nom={`profilId-${cle}`}
          libelle={textes.profil}
          options={profils}
          optionVide={textes.choisirProfil}
          value={plage.profilId}
          onChange={(e) => onChanger({ profilId: e.target.value })}
          erreur={erreur("profilId")}
        />
      </div>
      <ChoixJours legende={textes.jours} nom={`jours-${cle}`} jours={plage.jours} onChanger={(jours) => onChanger({ jours })} />
      <ChoixCouleurRegle
        nom={`couleur-${cle}`}
        valeur={plage.couleur}
        onChange={(couleur) => onChanger({ couleur })}
        apercu={{ code: nomApercu.length > 0 ? codeApercu : "", nom: nomApercu.length > 0 ? nomApercu.join(" · ") : codeApercu }}
      />
      <MessageErreur message={erreur("couleur")} />
      {conflit !== null && (
        <p role="status" className="flex items-start gap-2.5 rounded-lg border border-attention/40 bg-attention/5 p-3 text-sm text-texte">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-attention" aria-hidden="true" />
          {textes.conflitClient(conflit)}
        </p>
      )}
    </fieldset>
  );
}
