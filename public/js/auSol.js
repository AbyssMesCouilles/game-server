// Pose sur le sol qu'on VOIT ce que les emotes et les effets mettent par terre : cercles, tapis, glace, meubles, bonbons tombés.
// Même principe que solVisible.js, qui donne les hauteurs : là où rien ne recouvre le vrai sol, tout vaut 0 et rien ne change.
import * as THREE from "three";
import { cale, flaque, pied, relief, solSous } from "./solVisible.js";
const { abs, ceil, floor, max, min, sqrt, PI } = Math;

/** Le sol visible sous une zone du repère d'un personnage. Presque toujours plat : `h` suffit et `bosse` est faux. À cheval sur un bord, `bosse` est vrai :
 *  y(x, z) passe au-dessus de ce qui dépasse, sous(x, z, r) pose un petit objet raide. Une petite zone est relevée d'un coup ; une grande, point par point et
 *  seulement là où on la lit. */
export function zone(c, x0, x1, z0, z1, pas = .15) {
  const nx = max(2, ceil((x1 - x0) / pas)), nz = max(2, ceil((z1 - z0) / pas)), Z = { h: 0, bosse: false, y: () => Z.h, sous: () => Z.h };
  if (nx * nz <= 500) { const R = relief(c, x0, x1, z0, z1, nx, nz); Z.h = R.h; if (R.bosse) { Z.bosse = true; Z.y = R.dessus; Z.sous = (x, z, r) => pied(c, x, z, r); } return Z; }
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, h = Z.h = solSous(c, mx, mz, 0, mx - x0, mz - z0); if (!h) return Z;
  for (let i = 0; i < 25 && !Z.bosse; i++) Z.bosse = solSous(c, x0 + (x1 - x0) * (i % 5) / 4, z0 + (z1 - z0) * floor(i / 5) / 4, 0) < h - 1e-6;
  if (!Z.bosse) return Z;
  const G = new Float32Array((nx + 1) * (nz + 1)).fill(-1), lis = (i, j) => { const k = j * (nx + 1) + i; return G[k] < 0 ? G[k] = solSous(c, x0 + i * pas, z0 + j * pas, pas * .71 + .02) : G[k]; };
  Z.y = (x, z) => { const u = min(nx, max(0, (x - x0) / pas)), v = min(nz, max(0, (z - z0) / pas)), i = min(nx - 1, floor(u)), j = min(nz - 1, floor(v)), a = u - i, b = v - j; return (lis(i, j) * (1 - a) + lis(i + 1, j) * a) * (1 - b) + (lis(i, j + 1) * (1 - a) + lis(i + 1, j + 1) * a) * b; };
  Z.sous = (x, z, r) => pied(c, x, z, r); return Z;
}
/** Un point du monde, vu comme les pieds d'un personnage : pour une tache ou une flaque qui n'appartient à personne. */
export const lieu = (scene, position) => ({ root: { position, rotation: { y: 0 }, parent: scene } });
/** Hauteur d'un meuble raide posé sur un rectangle de demi-côtés dx et dz. */
export function socle(c, x, z, dx, dz) {
  const h = solSous(c, x, z, 0, dx, dz); if (!h) return 0; let bas = h; for (const i of [-1, 1]) for (const j of [-1, 1]) bas = min(bas, solSous(c, x + i * dx, z + j * dz, 0)); return cale(h, bas);
}

/** Une flaque de lumière s'ajoute à tout ce qui est dessous : une toile à cheval, dessous d'un côté et dessus de l'autre, serait coupée en deux tons. Une fois la toile
 *  dessinée, on la repasse sans couleur, juste assez près de l'œil pour passer devant une flaque haute de h, à la même place à l'écran : la flaque ne la touche plus. */
export function abrite(toile, h) {
  const m = new THREE.Mesh(toile.geometry, toile.material.clone()); m.material.colorWrite = false; m.receiveShadow = true; m.renderOrder = 9; toile.add(m);
  m.onBeforeRender = (r, s, cam) => {
    const e = m.matrixWorld.copy(toile.matrixWorld).elements, o = cam.matrixWorld.elements, x = o[12] - e[12], y = o[13] - e[13], z = o[14] - e[14], d = h - .007 + .004 * sqrt(x * x + y * y + z * z), k = 1 - d / max(y, 3 * d);
    for (let i = 0; i < 12; i++) if (i % 4 < 3) e[i] *= k; for (let i = 0; i < 3; i++) e[12 + i] = o[12 + i] + (e[12 + i] - o[12 + i]) * k;
  }; return m;
}

/** Une forme mince posée par terre (cercle, tapis, glace). pose(Z) la met à la hauteur d'une zone ; à cheval sur un bord, elle prend sa version fine, dont chaque
 *  point suit la marche : fine() la donne à plat, déjà tournée vers le haut. suit(s) la dessine agrandie s fois. lisse : elle reçoit la lumière, ses pentes aussi.
 *  lieu : la zone est centrée sur la forme elle-même. lampe : [personnage, x0, x1, z0, z1, dessus] d'une toile opaque, à garder d'un seul ton sous un lampadaire. À la fin, jette() rend la version de trop. */
export function nappe(m, fine, { lisse = false, lampe = null, lieu = false } = {}) {
  const plat = m.geometry, y0 = m.position.y, tour = m.rotation.x; let G = null, B = null, Z = null, vu = -1, abri = null;
  return {
    pose(zone) {
      Z = zone; vu = -1; if (abri) { abri.removeFromParent(); abri.material.dispose(); abri = null; }
      if (Z.bosse && !G) { G = fine(); B = G.attributes.position.array.slice(); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9); }
      m.geometry = Z.bosse ? G : plat; m.rotation.x = Z.bosse ? 0 : tour; m.position.y = Z.bosse ? y0 : y0 + Z.h;
      const f = Z.bosse && lampe ? flaque(...lampe.slice(0, 5), Z.h + lampe[5]) : 0; if (f) abri = abrite(m, f);
    },
    suit(s = 1) {
      if (!Z?.bosse) return; m.scale.set(s, 1, s); if (s === vu || s !== 1 && abs(s - vu) < .008) return; vu = s;
      const P = G.attributes.position, N = lisse ? G.attributes.normal : null, X = lieu ? 0 : m.position.x, W = lieu ? 0 : m.position.z;
      for (let k = 0; k < P.count; k++) {
        const x = X + B[k * 3] * s, z = W + B[k * 3 + 2] * s; P.setY(k, B[k * 3 + 1] + Z.y(x, z)); if (!N || s !== 1 || N.getY(k) < .3) continue;
        const a = (Z.y(x - .16, z) - Z.y(x + .16, z)) / .32, b = (Z.y(x, z - .16) - Z.y(x, z + .16)) / .32, l = sqrt(a * a + b * b + 1); N.setXYZ(k, a / l, 1 / l, b / l);
      }
      P.needsUpdate = true; if (N && s === 1) N.needsUpdate = true;
    },
    jette() { if (G) (m.geometry === G ? plat : G).dispose(); },
  };
}
/** Disque ou anneau fin, à plat. */
export const anneau = (r0, r1, n = 96, k = 1) => new THREE.RingGeometry(r0, r1, n, k).rotateX(-PI / 2);
