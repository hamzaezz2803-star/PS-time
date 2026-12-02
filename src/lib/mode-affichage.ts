/**
 * Mode d'affichage clair ou sombre, choisi par chaque utilisateur et gardé dans son navigateur
 * (simple préférence d'affichage, jamais une donnée personnelle ni un jeton).
 */
export const CLE_MODE_AFFICHAGE = "ps-time-mode";

/**
 * Script lancé avant le premier affichage (app/layout.tsx) : pose data-mode="sombre" sur <html>
 * si l'utilisateur l'a choisi, pour éviter un éclair blanc. Texte fixe, sans donnée extérieure.
 */
export const SCRIPT_MODE_AFFICHAGE = `try{if(localStorage.getItem("${CLE_MODE_AFFICHAGE}")==="sombre")document.documentElement.dataset.mode="sombre"}catch(e){}`;
