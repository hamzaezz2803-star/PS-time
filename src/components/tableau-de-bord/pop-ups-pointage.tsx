"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fingerprint, X } from "lucide-react";
import { BoutonIcone } from "@/components/ui/bouton-icone";
import { DUREE_POP_UP_POINTAGE_MS, POP_UPS_POINTAGE_MAX } from "@/lib/constantes";
import { formaterHeure } from "@/lib/formats";
import { nouveauxPointages } from "@/lib/metier/notifications";
import { TEXTES_NOTIFICATIONS as textes } from "@/lib/textes/notifications";
import type { Notification } from "@/types";

const sansAbonnement = () => () => {};

/** Pop-up de chaque pointage qui vient d'arriver, avec un lien vers le Détail jour de l'employé. */
export function PopUpsPointage({ notifications }: { notifications: readonly Notification[] | null }) {
  // Faux sur le serveur et à l'hydratation, puis vrai : le portail n'existe que dans le navigateur.
  const estMonte = useSyncExternalStore(sansAbonnement, () => true, () => false);
  const routeur = useRouter();
  const [affichees, setAffichees] = useState<Notification[]>([]);
  // Celles déjà là à l'ouverture de la page ne s'affichent pas : seulement les suivantes.
  const connues = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!notifications) return;
    const nouvelles = nouveauxPointages(notifications, connues.current);
    connues.current = new Set(notifications.map((notification) => notification.id));
    if (nouvelles.length === 0) return;
    setAffichees((actuelles) => [...nouvelles, ...actuelles].slice(0, POP_UPS_POINTAGE_MAX));
    // La page ouverte (tableau de bord, Détail jour) montre aussitôt le nouveau pointage.
    routeur.refresh();
  }, [notifications, routeur]);

  const fermer = (id: string) => setAffichees((actuelles) => actuelles.filter((notification) => notification.id !== id));

  if (!estMonte) return null;
  return createPortal(
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-3 sm:start-auto sm:w-96">
      {affichees.map((notification) => (
        <PopUp key={notification.id} notification={notification} onFermer={() => fermer(notification.id)} />
      ))}
    </div>,
    document.body,
  );
}

function PopUp({ notification, onFermer }: { notification: Notification; onFermer: () => void }) {
  const [enPause, setEnPause] = useState(false);
  const fermer = useRef(onFermer);
  useEffect(() => {
    fermer.current = onFermer;
  });
  useEffect(() => {
    if (enPause) return;
    const minuterie = setTimeout(() => fermer.current(), DUREE_POP_UP_POINTAGE_MS);
    return () => clearTimeout(minuterie);
  }, [enPause]);

  return (
    <div
      onMouseEnter={() => setEnPause(true)}
      onMouseLeave={() => setEnPause(false)}
      onFocus={() => setEnPause(true)}
      onBlur={() => setEnPause(false)}
      className="pointer-events-auto flex w-full animate-apparition items-start gap-3 rounded-lg bg-surface p-4 shadow-flottant ring-1 ring-bordure motion-reduce:animate-none"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-ciel text-primaire">
        <Fingerprint className="size-5" aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="truncate text-base font-semibold text-marine">{notification.auteurNom}</p>
        <p className="text-sm text-texte">{notification.libelle ?? textes.phrase(notification, notification.auteurNom)}</p>
        <p className="text-sm text-texte-secondaire">{textes.popUp.recu(formaterHeure(notification.creeLe))}</p>
        {notification.lien && (
          <Link
            href={notification.lien}
            onClick={onFermer}
            className="inline-flex min-h-11 items-center self-start rounded-md text-sm font-semibold text-primaire hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaire lg:min-h-9"
          >
            {textes.popUp.voir}
          </Link>
        )}
      </div>
      <BoutonIcone Icone={X} libelle={textes.popUp.fermer} onClick={onFermer} />
    </div>
  );
}
