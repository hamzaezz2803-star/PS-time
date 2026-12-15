import Link from "next/link";
import { CalendarDays, Fingerprint, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Notifications } from "@/components/tableau-de-bord/notifications";
import { CHEMIN_MES_DEMANDES, CHEMIN_POINTAGE_EMPLOYE } from "@/lib/constantes";
import { TEXTES_ESPACE } from "@/lib/textes/espace";
import { cn } from "@/lib/utils";
import { EnTeteEspace } from "./en-tete-espace";

type PageEmploye = "pointage" | "demandes";

const PAGES: { page: PageEmploye; chemin: string; Icone: LucideIcon }[] = [
  { page: "pointage", chemin: CHEMIN_POINTAGE_EMPLOYE, Icone: Fingerprint },
  { page: "demandes", chemin: CHEMIN_MES_DEMANDES, Icone: CalendarDays },
];

/** Cadre des pages de l'employé : logo, cloche, déconnexion, puis ses deux pages. */
export function CadreEmploye({ actif, children }: { actif: PageEmploye; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-fond">
      <EnTeteEspace cloche={<Notifications />} />
      <nav aria-label={TEXTES_ESPACE.employe.menu} className="border-b border-bordure bg-surface">
        <ul className="mx-auto flex max-w-5xl gap-1 px-2 sm:px-4">
          {PAGES.map(({ page, chemin, Icone }) => (
            <li key={page} className="flex-1 sm:flex-none">
              <Link
                href={chemin}
                aria-current={page === actif ? "page" : undefined}
                className={cn(
                  "flex min-h-12 items-center justify-center gap-2 border-b-2 px-3 text-base focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primaire",
                  page === actif ? "border-primaire font-semibold text-primaire" : "border-transparent font-medium text-texte-secondaire hover:text-texte",
                )}
              >
                <Icone className="size-5" aria-hidden="true" />
                {TEXTES_ESPACE.employe.pages[page]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-6 sm:py-8 lg:gap-6">{children}</main>
    </div>
  );
}
