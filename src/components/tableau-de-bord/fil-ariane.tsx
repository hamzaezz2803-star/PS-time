"use client";

import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { CHEMIN_ESPACE } from "@/lib/constantes";
import { ecranPrecedent } from "@/lib/metier/parcours";
import { TEXTES_NAVIGATION } from "@/lib/textes/navigation";
import { cheminVersFilAriane } from "./navigation";
import { lireParcours } from "./suivi-parcours";

/**
 * Bouton Retour : écran d'où l'on vient, avec ses choix (ex. du Détail jour au Planning du même
 * employé, même après un changement de date), sinon le tableau de bord.
 */
function BoutonRetour() {
  const routeur = useRouter();
  const revenir = () => routeur.push(ecranPrecedent(lireParcours()) ?? CHEMIN_ESPACE);
  return (
    <button
      type="button"
      onClick={revenir}
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-bordure bg-surface px-2.5 text-sm font-medium text-texte hover:bg-ciel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire md:min-h-8"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {TEXTES_NAVIGATION.retour}
    </button>
  );
}

/** Où suis-je : section puis page, déduits du menu (aucun texte en double), précédés du bouton Retour (sauf sur le tableau de bord). */
export function FilAriane() {
  const chemin = usePathname();
  const etapes = cheminVersFilAriane(chemin);
  // Pas de retour depuis le tableau de bord ; sur une page hors du menu (Mon profil...), le bouton seul.
  const aRetour = chemin !== CHEMIN_ESPACE;
  if (!aRetour && etapes.length === 0) return null;

  return (
    <div className="flex min-w-0 items-center gap-3">
      {aRetour && <BoutonRetour />}
      {etapes.length > 0 && (
        <nav aria-label={TEXTES_NAVIGATION.filAriane} className="min-w-0">
          <ol className="flex items-center gap-1.5 text-sm">
            {etapes.map((etape, index) => {
              const estDerniere = index === etapes.length - 1;
              return (
                <li key={etape} className="flex min-w-0 items-center gap-1.5">
                  {index > 0 && (
                    <ChevronRight
                      className="size-3.5 shrink-0 text-texte-secondaire"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    aria-current={estDerniere ? "page" : undefined}
                    className={
                      estDerniere
                        ? "truncate font-medium text-texte"
                        : "hidden truncate text-texte-secondaire sm:inline"
                    }
                  >
                    {etape}
                  </span>
                </li>
              );
            })}
          </ol>
        </nav>
      )}
    </div>
  );
}
