"use client";

import { useActionState, useMemo, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { modifierCouleursPlanning } from "@/app/(connecte)/administration/apparence/actions";
import { Bouton } from "@/components/ui/bouton";
import { MessageErreur } from "@/components/ui/message-erreur";
import { MessageSucces } from "@/components/ui/message-succes";
import { ListeOnglets, PanneauOnglet } from "@/components/ui/onglets";
import { CATEGORIES_COULEUR_PLANNING, NUANCIER_PLANNING, type CategorieCouleurPlanning } from "@/lib/constantes";
import { cleChoixCouleur, estLisible, TEINTES_DES_CATEGORIES, TEINTES_PAR_DEFAUT, type CodeAColorer, type CodesAColorer } from "@/lib/metier/couleurs-planning";
import { TEXTES_APPARENCE } from "@/lib/textes/apparence";
import type { EtatFormulaire } from "@/types";
import { ChoixCouleur } from "./choix-couleur";
import { ListeCouleurs, type Couleurs, type LigneCouleur } from "./liste-couleurs";

const textes = TEXTES_APPARENCE.couleursPlanning;
const ETAT_INITIAL: EtatFormulaire = {};
const BASE_ONGLETS = "couleurs-planning";
const cleDefaut = (categorie: CategorieCouleurPlanning) => cleChoixCouleur("defaut", categorie);

/** Couleurs au départ : celles enregistrées pour chaque code et chaque catégorie. */
const couleursDepart = ({ evenements, profils, defauts }: CodesAColorer): Couleurs =>
  Object.fromEntries([
    ...evenements.map(({ id, fond, texte }) => [cleChoixCouleur("evenement", id), { fond, texte }]),
    ...profils.map(({ id, fond, texte }) => [cleChoixCouleur("profil", id), { fond, texte }]),
    ...CATEGORIES_COULEUR_PLANNING.map((categorie) => [cleDefaut(categorie), defauts[categorie]]),
  ]);

const ligneDefaut = (categorie: CategorieCouleurPlanning): LigneCouleur => ({
  cle: cleDefaut(categorie),
  code: textes.types[categorie],
  nom: textes.categories[categorie],
  detail: "",
  teinteOrigine: TEINTES_DES_CATEGORIES[categorie],
  cleDefaut: null,
});

function ligneEvenement(code: CodeAColorer): LigneCouleur {
  const type = code.type === "presence" ? "presence" : "absence";
  return { cle: cleChoixCouleur("evenement", code.id), code: code.code, nom: code.nom, detail: textes.types[type], teinteOrigine: TEINTES_PAR_DEFAUT[type], cleDefaut: cleDefaut(type) };
}

// Comme dans le planning, un profil horaire prend la couleur par défaut « Travail ».
const ligneProfil = (code: CodeAColorer): LigneCouleur => ({
  cle: cleChoixCouleur("profil", code.id),
  code: code.code,
  nom: code.nom,
  detail: textes.types[code.type] ?? code.type,
  teinteOrigine: "travail",
  cleDefaut: cleDefaut("travail"),
});

/**
 * Couleurs du planning, sur le modèle de « Couleur des codes par défaut » de Gestor : un onglet
 * par sorte de code, une couleur choisie dans le nuancier, appliquée d'un clic sur la case Fond
 * ou Texte d'un code ou d'une catégorie, puis « Appliquer » enregistre le tout.
 */
export function CouleursPlanning({ codes }: { codes: CodesAColorer }) {
  const [etat, action, enCours] = useActionState(modifierCouleursPlanning, ETAT_INITIAL);
  // Relu après « Appliquer » (la page est rafraîchie) : ce qui est enregistré devient le point de départ.
  const depart = useMemo(() => couleursDepart(codes), [codes]);
  const [couleurs, setCouleurs] = useState(depart);
  const [choisie, setChoisie] = useState<string | null>(NUANCIER_PLANNING[2]);
  const [onglet, setOnglet] = useState("evenements");

  const appliquer = (cle: string, partie: "fond" | "texte") => setCouleurs((actuelles) => ({ ...actuelles, [cle]: { ...actuelles[cle], [partie]: choisie } }));
  const nombreIllisibles = Object.values(couleurs).filter(({ fond, texte }) => fond && texte && !estLisible(fond, texte)).length;
  const aChange = JSON.stringify(couleurs) !== JSON.stringify(depart);
  const onglets = [
    { id: "evenements", libelle: textes.evenements },
    { id: "profils", libelle: textes.profils },
  ];

  return (
    <form action={action} className="flex flex-col gap-4 border-t border-bordure pt-8" aria-labelledby="titre-couleurs-planning">
      <h2 id="titre-couleurs-planning" className="text-lg font-semibold text-marine">{textes.titre}</h2>
      <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <ChoixCouleur couleur={choisie} onChanger={setChoisie} />
        <div className="min-w-0">
          <ListeOnglets base={BASE_ONGLETS} onglets={onglets} actif={onglet} onChanger={setOnglet} libelle={textes.libelleOnglets} />
          <PanneauOnglet base={BASE_ONGLETS} id="evenements" actif={onglet}>
            <div className="flex flex-col gap-6">
              <ListeCouleurs titre={textes.parDefaut} lignes={[ligneDefaut("absence"), ligneDefaut("presence")]} couleurs={couleurs} onAppliquer={appliquer} />
              <ListeCouleurs titre={textes.codes} lignes={codes.evenements.map(ligneEvenement)} vide={textes.aucunEvenement} couleurs={couleurs} onAppliquer={appliquer} />
            </div>
          </PanneauOnglet>
          <PanneauOnglet base={BASE_ONGLETS} id="profils" actif={onglet}>
            <div className="flex flex-col gap-6">
              <ListeCouleurs titre={textes.parDefaut} lignes={[ligneDefaut("travail"), ligneDefaut("repos")]} couleurs={couleurs} onAppliquer={appliquer} />
              <ListeCouleurs titre={textes.codes} lignes={codes.profils.map(ligneProfil)} vide={textes.aucunProfil} couleurs={couleurs} onAppliquer={appliquer} />
            </div>
          </PanneauOnglet>
        </div>
      </div>

      {Object.entries(couleurs).flatMap(([cle, { fond, texte }]) => [
        <input key={`${cle}:fond`} type="hidden" name={`${cle}:fond`} value={fond ?? ""} />,
        <input key={`${cle}:texte`} type="hidden" name={`${cle}:texte`} value={texte ?? ""} />,
      ])}

      <div role="alert" aria-live="polite" className="flex flex-col gap-2">
        {nombreIllisibles > 0 && <MessageErreur message={textes.aDesIllisibles} className="rounded-lg border border-erreur/30 bg-erreur/5 p-3" />}
        <MessageErreur message={etat.message} className="rounded-lg border border-erreur/30 bg-erreur/5 p-3" />
        {!aChange && <MessageSucces message={etat.succes?.message} />}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Bouton type="submit" variante="contour" disabled={enCours || nombreIllisibles > 0 || !aChange} className="w-full sm:w-fit">
          {enCours && <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {enCours ? TEXTES_APPARENCE.enregistrementEnCours : textes.enregistrer}
        </Bouton>
        <Bouton variante="fantome" onClick={() => setCouleurs(depart)} disabled={enCours || !aChange} className="w-full sm:w-fit">
          {textes.annuler}
        </Bouton>
      </div>
    </form>
  );
}
