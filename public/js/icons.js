// Icônes des menus, dessinées en SVG : nettes à toutes les tailles, de la couleur du texte (les emojis changent d'un PC à l'autre).
const P = {
  shirt: '<path d="M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3a4 4 0 0 1-8 0z"/>',
  bag: '<path d="M8 7V5a4 4 0 0 1 8 0v2"/><rect x="5" y="7" width="14" height="14" rx="4"/><path d="M8.5 14h7v7h-7z"/>',
  dance: '<circle cx="13" cy="4" r="2"/><path d="m5 9 5-1 4 3 5-3M10 8l-1 6 4 3-1 5M9 14l-4 5"/>',
  brush: '<path d="m14 4 6 6-8 7-5-5zM7 12c-3 1-2 5-5 7 4 2 9 1 10-2"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.5-2 5.5-2 6 0M14.5 10H18M14.5 14H18"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9" r="1.7"/><path d="m4 18 5-5 3.5 3.500L16 12l5 5"/>',
  burst: '<path d="m12 2 2 6 6-2-3 5.5 5 3.5-6 1 .5 6L12 18l-4.5 4 .5-6-6-1 5-3.500L4 6l6 2z"/>',
  rocket: '<path d="M12 2c4 3 5 7 4 12H8C7 9 8 5 12 2z"/><circle cx="12" cy="9" r="1.7"/><path d="m8 11-3 4 3 1M16 11l3 4-3 1M10 17l2 5 2-5"/>',
  pose: '<circle cx="12" cy="4.5" r="2.3"/><path d="M12 8v7M12 10 7 7.500M12 10l5 3-3 2M12 15l-3 7M12 15l3 7"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="2.5"/><path d="M4 10h16M8 3v4M16 3v4m-7.5 8 2.5 2.5 4.5-4.5"/>',
  scroll: '<path d="M7 3h11v14a4 4 0 0 1-4 4H5a3 3 0 0 0 2-3zM10 8h5M10 12h5"/>',
  medal: '<circle cx="12" cy="15" r="6"/><path d="M9 9 6 3M15 9l3-6M12 12.500l.8 1.7 1.8.2-1.3 1.3.3 1.8-1.6-.8-1.6.8.3-1.8-1.3-1.3 1.8-.2z"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14c2 3.5 6 3.5 8 0M8.5 9v.5M15.5 9v.5"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 8.500v.1M15.5 15.500v.1M12 12v.1M15.5 8.500v.1M8.5 15.500v.1"/>',
  gift: '<rect x="4" y="11" width="16" height="10" rx="1.5"/><path d="M3 7.500h18V11H3zM12 7.500V21M12 7.500C7 7.5 7 2.5 9.5 3S12 7.5 12 7.500s0-4 2.5-4.500S17 7.5 12 7.5"/>',
  star: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.200l-5.6 3.1 1.2-6.300L3 9.600l6.3-.8z"/>',
  cloud: '<path d="M7 19a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 9.5 4.8 4.8 0 0 1 17.5 19z"/>',
};
export const icon = (name, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.star}</svg>`;
/** Remplit les <i data-ico="nom"> de la page. */
export function paintIcons(root = document) { for (const el of root.querySelectorAll("[data-ico]")) el.outerHTML = icon(el.dataset.ico, el.className); }
