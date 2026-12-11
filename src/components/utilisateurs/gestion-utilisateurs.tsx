"use client";

import { UserCog } from "lucide-react";
import { supprimerCompte } from "@/app/(connecte)/administration/utilisateurs/actions";
import { GestionListe, type ColonneListe } from "@/components/liste/gestion-liste";
import { Pastille } from "@/components/ui/pastille";
import { MODULES } from "@/lib/constantes";
import { pagesProposees } from "@/lib/metier/droits";
import { formaterDate } from "@/lib/formats";
import { TEXTES_UTILISATEURS as textes } from "@/lib/textes/utilisateurs";
import { cn } from "@/lib/utils";
import type { UtilisateurListe } from "@/types";
import { ActiviteUtilisateur } from "./activite-utilisateur";
import { FormulaireUtilisateur } from "./formulaire-utilisateur";
import { EtatCompte, RoleCompte } from "./pastilles-compte";

/** Point vert (en ligne) ou rouge (hors ligne), toujours doublé d'un texte pour les lecteurs d'écran et au survol. */
function PointEnLigne({ estEnLigne }: { estEnLigne: boolean }) {
  const libelle = estEnLigne ? textes.activite.enLigne : textes.activite.horsLigne;
  return (
    <span title={libelle} className="inline-flex shrink-0 items-center">
      <span className={cn("size-2.5 rounded-full ring-2 ring-surface", estEnLigne ? "bg-succes" : "bg-erreur")} aria-hidden="true" />
      <span className="sr-only">{libelle}</span>
    </span>
  );
}

function Compte({ utilisateur, estVous }: { utilisateur: UtilisateurListe; estVous: boolean }) {
  return (
    <span className="flex flex-col">
      <span className="flex items-center gap-1.5 font-medium text-texte">
        <PointEnLigne estEnLigne={utilisateur.estEnLigne} />
        {utilisateur.nomComplet}
        {estVous && <span className="ms-1.5 text-sm font-normal text-texte-secondaire">({textes.vous})</span>}
      </span>
      <span className="font-mono text-sm text-texte-secondaire">{utilisateur.identifiant}</span>
    </span>
  );
}

/** Résumé des pages accordées, module par module (« Personnel : tout », « Planning : 2 sur 6 »). */
function Autorisations({ utilisateur }: { utilisateur: UtilisateurListe }) {
  if (utilisateur.estSuperAdmin) return <Pastille ton="neutre">{textes.toutesLesPages}</Pastille>;
  const resumes = MODULES.flatMap((module) => {
    const pages = pagesProposees(module);
    const accordees = pages.filter((page) => utilisateur.pages.includes(page)).length;
    return accordees > 0 ? [{ module, texte: textes.resumeModule(textes.modules[module], accordees, pages.length) }] : [];
  });
  if (resumes.length === 0) return <Pastille ton="neutre">{textes.aucunePage}</Pastille>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {resumes.map(({ module, texte }) => (
        <Pastille key={module} ton="neutre">{texte}</Pastille>
      ))}
    </span>
  );
}

/** Comptes de l'installation : création d'administrateurs, pages autorisées, état et suppression. */
export function GestionUtilisateurs({ utilisateurs, idConnecte }: { utilisateurs: UtilisateurListe[]; idConnecte: string }) {
  const colonnes: ColonneListe<UtilisateurListe>[] = [
    { titre: textes.colonnes.compte, rendu: (u) => <Compte utilisateur={u} estVous={u.id === idConnecte} /> },
    { titre: textes.colonnes.role, rendu: (u) => <RoleCompte compte={u} /> },
    { titre: textes.colonnes.pages, rendu: (u) => <Autorisations utilisateur={u} /> },
    { titre: textes.colonnes.etat, rendu: (u) => <EtatCompte compte={u} /> },
    { titre: textes.colonnes.activite, rendu: (u) => <ActiviteUtilisateur utilisateur={u} /> },
    {
      titre: textes.colonnes.modifie,
      estSecondaire: true,
      rendu: (u) => <span className="text-sm tabular-nums text-texte-secondaire">{formaterDate(u.modifieLe)}</span>,
    },
  ];
  return (
    <GestionListe
      elements={utilisateurs}
      colonnes={colonnes}
      textes={textes}
      icone={UserCog}
      rendreFormulaire={(proprietes) => <FormulaireUtilisateur {...proprietes} />}
      actionSupprimer={supprimerCompte}
    />
  );
}
