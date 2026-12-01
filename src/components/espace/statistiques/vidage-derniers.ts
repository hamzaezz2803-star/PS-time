/** « Vider » les derniers pointages : instant gardé par ce navigateur (0 : rien de masqué). */
const CLE = "ps-time:derniers-pointages-vides";
const EVENEMENT = "ps-time:derniers-pointages";

// Stockage refusé (navigation privée) : la liste reste vidée jusqu'au rechargement.
let memoire = 0;

export function lireVidage(): number {
  try {
    return Number(localStorage.getItem(CLE)) || 0;
  } catch {
    return memoire;
  }
}

export function noterVidage(instant: number): void {
  memoire = instant;
  try {
    localStorage.setItem(CLE, String(instant));
  } catch {
    // Rien à faire : la valeur en mémoire suffit.
  }
  window.dispatchEvent(new Event(EVENEMENT));
}

export function suivreVidage(surChangement: () => void): () => void {
  window.addEventListener(EVENEMENT, surChangement);
  window.addEventListener("storage", surChangement);
  return () => {
    window.removeEventListener(EVENEMENT, surChangement);
    window.removeEventListener("storage", surChangement);
  };
}
