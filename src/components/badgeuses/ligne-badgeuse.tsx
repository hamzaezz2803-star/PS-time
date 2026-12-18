import type { ReactNode } from "react";
import { Clock, KeyRound, Pencil, ShieldAlert, Trash2, TriangleAlert, Unplug, Wifi } from "lucide-react";
import { BoutonIcone } from "@/components/ui/bouton-icone";
import { Pastille } from "@/components/ui/pastille";
import { formaterDate, formaterHeure } from "@/lib/formats";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import { cn } from "@/lib/utils";
import type { BadgeuseConnue } from "@/types";

const { connues: textes, liste, statuts } = TEXTES_APPAREILS;
const CELLULE = "whitespace-nowrap px-2 py-2";

export const quand = (iso: string) => textes.quand(formaterDate(new Date(iso)), formaterHeure(new Date(iso)));

/** Une badgeuse reliée : identité, adresse, état, contenu et commandes en attente. */
export function LigneBadgeuse({
  badgeuse,
  caseACocher,
  estChoisie,
  onModifier,
  onSupprimer,
}: {
  badgeuse: BadgeuseConnue;
  caseACocher: (nom: string) => ReactNode;
  estChoisie: boolean;
  onModifier: () => void;
  onSupprimer: () => void;
}) {
  const modele = badgeuse.modele ?? liste.sansNom;
  const nom = badgeuse.libelle ?? modele;
  const nomComplet = `${nom} (${badgeuse.numeroSerie})`;
  return (
    <tr className={cn("transition-colors duration-150", estChoisie ? "bg-ciel" : "hover:bg-fond")}>
      <td className="ps-2">{caseACocher(nomComplet)}</td>
      <th scope="row" className={cn(CELLULE, "text-start font-semibold text-marine")}>
        <span className="flex items-center gap-2">
          {badgeuse.code && <span className="rounded bg-canevas px-1.5 py-0.5 font-mono text-sm">{badgeuse.code}</span>}
          {nom}
        </span>
        <span className="block font-mono text-sm font-normal tabular-nums text-texte">{badgeuse.numeroSerie}</span>
        <span className="block text-sm font-normal text-texte-secondaire">{TEXTES_APPAREILS.marques[badgeuse.marque]}</span>
        {(badgeuse.libelle || badgeuse.version) && (
          <span className="block text-sm font-normal text-texte-secondaire">{[badgeuse.libelle && modele, badgeuse.version].filter(Boolean).join(" · ")}</span>
        )}
      </th>
      <td className={cn(CELLULE, badgeuse.zone ? "text-texte" : "text-texte-secondaire")}>{badgeuse.zone ?? textes.fiche.aucuneZone}</td>
      <td className={CELLULE}>
        <span className="block font-mono tabular-nums text-texte">{badgeuse.adresse}</span>
        <ChangementAdresse changement={badgeuse.changementAdresse} />
      </td>
      <td className={CELLULE}>
        <span className="flex flex-col items-start gap-1">
          <EtatBadgeuse badgeuse={badgeuse} />
          <EtatIdentifiants etat={badgeuse.etatIdentifiants} />
        </span>
      </td>
      <Moment iso={badgeuse.dernierContactLe} />
      <Moment iso={badgeuse.dernierPassageLe} />
      <Nombre valeur={badgeuse.nombrePersonnes} />
      <Nombre valeur={badgeuse.nombreEmpreintes} />
      <Nombre valeur={badgeuse.nombreBadges} />
      <td className={CELLULE}>
        {badgeuse.commandesEnAttente > 0 ? (
          <Pastille ton="info" Icone={Clock}>
            {badgeuse.commandesEnAttente}
            <span className="sr-only">{textes.enAttente}</span>
          </Pastille>
        ) : (
          <span className="tabular-nums text-texte-secondaire">0</span>
        )}
      </td>
      {/* Toujours visible sur ordinateur, même si le tableau défile. */}
      <td className={cn(CELLULE, "md:sticky md:end-0 md:shadow-[-1px_0_0_var(--color-bordure)]", estChoisie ? "bg-ciel" : "bg-surface")}>
        <span className="flex justify-end gap-1">
          <BoutonIcone libelle={textes.fiche.modifier(nomComplet)} Icone={Pencil} onClick={onModifier} />
          <BoutonIcone libelle={textes.supprimerUne(nomComplet)} Icone={Trash2} onClick={onSupprimer} estDanger />
        </span>
      </td>
    </tr>
  );
}

export function EtatBadgeuse({ badgeuse }: { badgeuse: BadgeuseConnue }) {
  if (!badgeuse.estAutorisee) {
    return (
      <Pastille ton="attention" Icone={ShieldAlert}>
        {textes.aAutoriser}
      </Pastille>
    );
  }
  return (
    <Pastille ton={badgeuse.estEnLigne ? "succes" : "erreur"} Icone={badgeuse.estEnLigne ? Wifi : Unplug}>
      {badgeuse.estEnLigne ? statuts.en_ligne : textes.horsLigne}
    </Pastille>
  );
}

/** Une Hikvision ne se relève qu'avec ses identifiants : à saisir dans la fiche, ou refusés par l'appareil. */
function EtatIdentifiants({ etat }: { etat: BadgeuseConnue["etatIdentifiants"] }) {
  if (etat !== "a_saisir" && etat !== "refuses") return null;
  return (
    <Pastille ton={etat === "refuses" ? "erreur" : "attention"} Icone={KeyRound}>
      {etat === "refuses" ? textes.identifiantsRefuses : textes.identifiantsASaisir}
    </Pastille>
  );
}

function ChangementAdresse({ changement }: { changement: BadgeuseConnue["changementAdresse"] }) {
  if (!changement) return null;
  const estEchec = changement.statut === "echec";
  const Icone = estEchec ? TriangleAlert : Clock;
  return (
    <span className={cn("mt-0.5 flex items-center gap-1 text-sm tabular-nums", estEchec ? "text-erreur" : "text-texte-secondaire")}>
      <Icone className="size-3.5" aria-hidden="true" />
      {estEchec ? textes.adresse.echec(changement.adresse) : textes.adresse.enAttente(changement.adresse)}
    </span>
  );
}

/** Heure, et date dessous. */
function Moment({ iso }: { iso: string | null }) {
  if (!iso) return <td className={cn(CELLULE, "text-texte-secondaire")}>{textes.aucunPassage}</td>;
  return (
    <td className={cn(CELLULE, "tabular-nums")}>
      <span className="block font-medium text-texte">{formaterHeure(new Date(iso))}</span>
      <span className="block text-texte-secondaire">{formaterDate(new Date(iso))}</span>
    </td>
  );
}

/** Un nombre, ou « Non lu » tant que la badgeuse n'a pas répondu. */
function Nombre({ valeur }: { valeur: number | null }) {
  return <td className={cn(CELLULE, "text-end tabular-nums", valeur === null ? "text-texte-secondaire" : "font-medium text-texte")}>{valeur ?? liste.nonLu}</td>;
}
