"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { supprimerPointage } from "@/app/(connecte)/exceptions/pointages-manuels/actions";
import { SuppressionElement } from "@/components/arbre/suppression-element";
import { BoutonIcone } from "@/components/ui/bouton-icone";
import { FenetreModale } from "@/components/ui/fenetre-modale";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";

const t = TEXTES_DETAIL_JOUR.pointages;

/** Suppression d'un pointage saisi à la main (ceux de la badgeuse ne se suppriment pas). */
export function SuppressionPointageJour({ id, heure }: { id: string; heure: string }) {
  const [estOuverte, setEstOuverte] = useState(false);
  const textes = { confirmerSuppression: t.confirmerSuppression, explicationSuppression: t.explicationSuppression, oui: t.oui, annuler: t.annuler };
  return (
    <>
      <BoutonIcone libelle={t.supprimer(heure)} Icone={Trash2} onClick={() => setEstOuverte(true)} estDanger />
      <FenetreModale ouverte={estOuverte} onFermer={() => setEstOuverte(false)} titre={t.titreSuppression} libelleFermer={t.fermer}>
        {estOuverte && <SuppressionElement id={id} nom={heure} action={supprimerPointage} textes={textes} onTermine={() => setEstOuverte(false)} onAnnuler={() => setEstOuverte(false)} />}
      </FenetreModale>
    </>
  );
}
