// Texte d'un joueur affiché dans une page : les caractères spéciaux du HTML sont neutralisés.
const SIGNES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => SIGNES[c]);
