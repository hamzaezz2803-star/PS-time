import { ClockAlert, LogOut, UserX, type LucideIcon } from "lucide-react";
import type { Anomalie } from "@/lib/metier/planning-consultation";

/** Icône et ton de chaque sorte d'anomalie, partagés par le résumé et la liste. */
export const ICONES_ANOMALIES: Record<Anomalie, LucideIcon> = { absence: UserX, retard: ClockAlert, sortie_manquante: LogOut };
export const TONS_ANOMALIES = { absence: "erreur", retard: "attention", sortie_manquante: "attention" } as const satisfies Record<Anomalie, string>;
