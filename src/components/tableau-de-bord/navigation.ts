import {
  Briefcase,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarHeart,
  CalendarCheck2,
  Send,
  CalendarPlus,
  Eye,
  CalendarRange,
  CalendarSearch,
  Clock,
  CalendarX2,
  ClipboardClock,
  ClipboardList,
  FileBarChart,
  ClockAlert,
  ClockArrowUp,
  DatabaseBackup,
  Factory,
  FileClock,
  Fingerprint,
  History,
  Landmark,
  LayoutDashboard,
  ListChecks,
  Network,
  Palette,
  Repeat,
  Route,
  ScanLine,
  ShieldCheck,
  UserCheck,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import {
  CHEMIN_ABSENCES,
  CHEMIN_AFFECTATIONS,
  CHEMIN_CONSULTATION_EVENEMENTS,
  CHEMIN_APPAREILS,
  CHEMIN_APPARENCE,
  CHEMIN_AUTORISATIONS_BADGEUSES,
  CHEMIN_ENTREPRISE,
  CHEMIN_JOURS_FERIES,
  CHEMIN_SAUVEGARDE,
  CHEMIN_CIRCUITS,
  CHEMIN_COMPTEURS,
  CHEMIN_DEPARTEMENTS,
  CHEMIN_DETAIL_JOUR,
  CHEMIN_DEMANDES_CONGES,
  CHEMIN_DROITS_CONGES,
  CHEMIN_VALIDATION_DEMANDES,
  CHEMIN_ESPACE,
  CHEMIN_ETAT,
  CHEMIN_EVENEMENTS,
  CHEMIN_GROUPES,
  CHEMIN_HISTORIQUE,
  CHEMIN_HORAIRE_DYNAMIQUE,
  CHEMIN_PERSONNES,
  CHEMIN_PLANNING_VUE,
  CHEMIN_POINTAGES_MANUELS,
  CHEMIN_POSTES,
  CHEMIN_PROFILS_HORAIRES,
  CHEMIN_RAPPORT_PRESENCES,
  CHEMIN_ROTATIONS,
  CHEMIN_SITES,
  CHEMIN_UTILISATEURS,
} from "@/lib/constantes";
import { peutAcceder, type Droits, type Page } from "@/lib/metier/droits";
import { TEXTES_NAVIGATION as T } from "@/lib/textes/navigation";

/** Une page du menu. Visible si sa `page` est accordée, ou réservée au super administrateur. */
export type LienNavigation = {
  libelle: string;
  icone: LucideIcon;
  href: string;
  page?: Page;
  /** Visible pour les comptes qui peuvent avoir des demandes à signer (Validation des demandes). */
  reserveSignataires?: boolean;
  reserveSuperAdmin?: boolean;
};

/** Bloc d'un menu déroulant, avec un intertitre facultatif (ex. « Compteurs »). */
export type SectionNavigation = { titre?: string; liens: LienNavigation[] };

/** Entrée de la barre : lien direct (`href`) ou menu déroulant (`sections`). */
export type MenuNavigation = {
  libelle: string;
  icone: LucideIcon;
  href?: string;
  sections?: SectionNavigation[];
};

export const MENUS_NAVIGATION: MenuNavigation[] = [
  { libelle: T.tableauDeBord, icone: LayoutDashboard, href: CHEMIN_ESPACE },
  {
    libelle: T.administration,
    icone: ShieldCheck,
    sections: [
      {
        // Motifs d'absence et de présence (08/12/2026, demande du responsable : sortis du menu Présence).
        titre: T.parametrage,
        liens: [
          { libelle: T.niveaux, icone: Network, href: CHEMIN_DEPARTEMENTS, page: "departements" },
          { libelle: T.circuits, icone: Route, href: CHEMIN_CIRCUITS, page: "circuits_validation" },
          { libelle: T.evenements, icone: CalendarX2, href: CHEMIN_EVENEMENTS, page: "evenements" },
        ],
      },
      {
        // Chaque page garde son propre droit : un administrateur ne voit que celles qui lui sont accordées.
        titre: T.congesEtCompteurs,
        liens: [
          { libelle: T.droitsConges, icone: CalendarCheck, href: CHEMIN_DROITS_CONGES, page: "droits_conges" },
          { libelle: T.gestionCompteurs, icone: ListChecks, href: CHEMIN_COMPTEURS, page: "compteurs" },
        ],
      },
      {
        titre: T.systeme,
        liens: [
          { libelle: T.utilisateurs, icone: ShieldCheck, href: CHEMIN_UTILISATEURS, reserveSuperAdmin: true },
          { libelle: T.historique, icone: History, href: CHEMIN_HISTORIQUE, reserveSuperAdmin: true },
          { libelle: T.apparence, icone: Palette, href: CHEMIN_APPARENCE, reserveSuperAdmin: true },
          { libelle: T.entreprise, icone: Landmark, href: CHEMIN_ENTREPRISE, reserveSuperAdmin: true },
          { libelle: T.joursFeries, icone: CalendarHeart, href: CHEMIN_JOURS_FERIES, reserveSuperAdmin: true },
          { libelle: T.sauvegarde, icone: DatabaseBackup, href: CHEMIN_SAUVEGARDE, reserveSuperAdmin: true },
        ],
      },
    ],
  },
  {
    libelle: T.personnel,
    icone: Users,
    sections: [
      {
        // Les unités (anciens départements) sont dans Administration > Niveaux / Organisation.
        liens: [
          { libelle: T.sites, icone: Factory, href: CHEMIN_SITES, page: "sites" },
          { libelle: T.postes, icone: Briefcase, href: CHEMIN_POSTES, page: "postes" },
          { libelle: T.personnes, icone: UserRound, href: CHEMIN_PERSONNES, page: "personnes" },
        ],
      },
    ],
  },
  {
    // Sur le modèle de Gestor : Consultation > Planning.
    libelle: T.consultation,
    icone: Eye,
    sections: [
      {
        titre: T.planning,
        liens: [
          { libelle: T.planningHebdomadaire, icone: CalendarClock, href: CHEMIN_PLANNING_VUE("hebdomadaire"), page: "planning" },
          { libelle: T.planningMensuel, icone: CalendarDays, href: CHEMIN_PLANNING_VUE("mensuel"), page: "planning" },
          { libelle: T.planningAnnuel, icone: CalendarRange, href: CHEMIN_PLANNING_VUE("annuel"), page: "planning" },
        ],
      },
      {
        titre: T.evenements,
        liens: [{ libelle: T.consultationEvenements, icone: CalendarSearch, href: CHEMIN_CONSULTATION_EVENEMENTS, page: "consultation_evenements" }],
      },
    ],
  },
  {
    // Paramétrage des horaires, dans l'ordre de mise en place (adresses /programme/... inchangées).
    libelle: T.horaire,
    icone: Clock,
    sections: [
      {
        liens: [
          { libelle: T.profilsHoraires, icone: CalendarClock, href: CHEMIN_PROFILS_HORAIRES, page: "profils_horaires" },
          { libelle: T.rotations, icone: Repeat, href: CHEMIN_ROTATIONS, page: "rotations" },
          { libelle: T.horaireDynamique, icone: ClockArrowUp, href: CHEMIN_HORAIRE_DYNAMIQUE, page: "horaire_dynamique" },
          { libelle: T.groupes, icone: UsersRound, href: CHEMIN_GROUPES, page: "groupes" },
          { libelle: T.affectations, icone: CalendarRange, href: CHEMIN_AFFECTATIONS, page: "affectations" },
        ],
      },
    ],
  },
  {
    libelle: T.presence,
    icone: ClockAlert,
    sections: [
      {
        titre: T.gestionExceptions,
        liens: [
          { libelle: T.pointagesManuels, icone: ClipboardClock, href: CHEMIN_POINTAGES_MANUELS, page: "pointages_manuels" },
          { libelle: T.saisieEvenements, icone: CalendarPlus, href: CHEMIN_ABSENCES, page: "absences" },
          { libelle: T.demandesConges, icone: Send, href: CHEMIN_DEMANDES_CONGES, page: "demandes_conges" },
          { libelle: T.validationDemandes, icone: CalendarCheck2, href: CHEMIN_VALIDATION_DEMANDES, reserveSignataires: true },
        ],
      },
      {
        titre: T.compteurs,
        liens: [{ libelle: T.detailJour, icone: CalendarSearch, href: CHEMIN_DETAIL_JOUR, page: "detail_jour" }],
      },
    ],
  },
  {
    libelle: T.etats,
    icone: FileBarChart,
    sections: [
      {
        liens: [
          { libelle: T.etatPresences, icone: ClockAlert, href: CHEMIN_ETAT("presences"), page: "etat_presences" },
          { libelle: T.etatEvenements, icone: CalendarX2, href: CHEMIN_ETAT("evenements"), page: "etat_evenements" },
          { libelle: T.etatConges, icone: CalendarCheck, href: CHEMIN_ETAT("conges"), page: "etat_conges" },
          { libelle: T.etatPointages, icone: ClipboardList, href: CHEMIN_ETAT("pointages-manuels"), page: "etat_pointages" },
          { libelle: T.rapportPresences, icone: FileClock, href: CHEMIN_RAPPORT_PRESENCES, page: "rapport_presences" },
        ],
      },
    ],
  },
  {
    libelle: T.appareils,
    icone: Fingerprint,
    sections: [
      {
        liens: [
          { libelle: T.badgeuses, icone: ScanLine, href: CHEMIN_APPAREILS, reserveSuperAdmin: true },
          { libelle: T.autorisationsBadgeuses, icone: UserCheck, href: CHEMIN_AUTORISATIONS_BADGEUSES, reserveSuperAdmin: true },
        ],
      },
    ],
  },
];

/** Droits du compte, et s'il peut avoir des demandes à signer. */
export type DroitsMenu = Droits & { signeDesDemandes: boolean };

function lienVisible(lien: LienNavigation, droits: DroitsMenu): boolean {
  if (lien.reserveSuperAdmin) return droits.estSuperAdmin;
  if (lien.reserveSignataires) return droits.signeDesDemandes;
  return lien.page ? peutAcceder(droits, lien.page) : true;
}

/** Menus que ce compte peut voir, sans les pages non accordées (la vraie vérification reste faite par chaque page). */
export function menusVisibles(droits: DroitsMenu): MenuNavigation[] {
  return MENUS_NAVIGATION.flatMap((menu) => {
    if (!menu.sections) return [menu];
    const sections = menu.sections
      .map((section) => ({ ...section, liens: section.liens.filter((lien) => lienVisible(lien, droits)) }))
      .filter((section) => section.liens.length > 0);
    return sections.length > 0 ? [{ ...menu, sections }] : [];
  });
}

const CHEMINS_DU_MENU = new Set(MENUS_NAVIGATION.flatMap((menu) => menu.sections ?? []).flatMap((section) => section.liens.map((lien) => lien.href)));

/** Vrai si le chemin affiché est cette page, ou une de ses sous-pages qui n'a pas sa propre entrée de menu. */
export const estLienActif = (href: string, chemin: string) => chemin === href || (chemin.startsWith(`${href}/`) && !CHEMINS_DU_MENU.has(chemin));

/** Libellés du fil d'Ariane pour un chemin : menu, intertitre éventuel, puis page (ex. Présence, Compteurs, Détail jour). */
export function cheminVersFilAriane(chemin: string): string[] {
  for (const menu of MENUS_NAVIGATION) {
    if (menu.href && chemin === menu.href) return [menu.libelle];
    for (const section of menu.sections ?? []) {
      const lien = section.liens.find((candidat) => estLienActif(candidat.href, chemin));
      if (lien) return [menu.libelle, ...(section.titre ? [section.titre] : []), lien.libelle];
    }
  }
  return [];
}

/*
 * Largeur d'écran où les menus tiennent dans la barre (mesurée, compte au nom long compris) :
 * 1280 px avec le texte normal, 1440 px avec le texte grand, 1536 px avec le texte très grand ;
 * tiroir en dessous. « ! » : ces règles doivent l'emporter sur « xl: ». « taille^=tres » : un
 * « _ » serait lu comme une espace par Tailwind.
 */
export const MENUS_VISIBLES = "hidden xl:block in-data-[taille=grande]:max-[1440px]:hidden! in-data-[taille^=tres]:max-2xl:hidden!";
export const TIROIR_VISIBLE = "xl:hidden in-data-[taille=grande]:max-[1440px]:block! in-data-[taille^=tres]:max-2xl:block!";
export const BOUTON_TIROIR_VISIBLE = "xl:hidden in-data-[taille=grande]:max-[1440px]:flex! in-data-[taille^=tres]:max-2xl:flex!";
/** Icônes des menus, date de l'horloge : seulement à partir de 1800 px avec le texte normal. */
export const DETAIL_GRAND_ECRAN = "hidden min-[1800px]:in-data-[taille=normale]:inline-block!";
/** Sous-titre du logo : sur mobile et tablette, puis à partir de 1536 px avec le texte normal. */
export const SOUS_TITRE_LOGO = "hidden sm:block xl:hidden 2xl:in-data-[taille=normale]:block!";
