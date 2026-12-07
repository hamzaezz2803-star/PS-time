import { Activity, CalendarCheck, LogIn, MonitorSmartphone, type LucideIcon } from "lucide-react";
import type { SuiviCompte } from "@/lib/donnees/suivi-utilisateurs";
import { formaterDate, formaterHeure } from "@/lib/formats";
import { TEXTES_UTILISATEURS } from "@/lib/textes/utilisateurs";

const textes = TEXTES_UTILISATEURS.suivi;

function Chiffre({ Icone, titre, valeur, detail }: { Icone: LucideIcon; titre: string; valeur: string; detail: string }) {
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-bordure bg-surface p-4 shadow-carte">
      <span className="flex items-center gap-2 text-sm font-medium text-texte-secondaire">
        <Icone className="size-4 text-primaire" aria-hidden="true" />
        {titre}
      </span>
      <span className="text-2xl font-bold tabular-nums text-marine">{valeur}</span>
      <span className="text-sm tabular-nums text-texte-secondaire">{detail}</span>
    </li>
  );
}

const quand = (date: Date | null) => (date ? textes.le(formaterDate(date), formaterHeure(date)) : textes.aucune);

/** Quatre chiffres clés du compte : dernière connexion, actions et jours d'activité de la période, sessions ouvertes. */
export function ChiffresSuivi({ suivi, jours }: { suivi: SuiviCompte; jours: number }) {
  const { activite } = suivi;
  return (
    <section aria-label={textes.chiffres}>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Chiffre
          Icone={LogIn}
          titre={textes.derniereConnexion}
          valeur={activite.derniereConnexion ? formaterHeure(activite.derniereConnexion) : textes.aucune}
          detail={activite.derniereConnexion ? formaterDate(activite.derniereConnexion) : TEXTES_UTILISATEURS.activite.jamaisConnecte}
        />
        <Chiffre Icone={Activity} titre={textes.actionsPeriode} valeur={String(activite.actionsPeriode)} detail={`${textes.derniereAction} : ${quand(activite.derniereAction)}`} />
        <Chiffre Icone={CalendarCheck} titre={textes.joursActifs} valeur={String(suivi.joursActifs)} detail={textes.surJours(jours)} />
        <Chiffre Icone={MonitorSmartphone} titre={textes.sessions} valeur={String(suivi.sessionsOuvertes)} detail={textes.sessionsDetail(suivi.sessionsOuvertes)} />
      </ul>
    </section>
  );
}
