// Petits objets immobiles du Braquage (butin posé, objets à lancer) : un seul maillage, donc un seul dessin.
// Chaque objet est écrit à sa place définitive dans une géométrie commune. Rien à calculer par image ;
// en prendre ou en poser un ne réécrit que sa partie.
import * as THREE from "three";

const PARTS = [["position", 3], ["normal", 3], ["color", 3], ["uv", 2]], N = new THREE.Matrix3();

export class PropLot extends THREE.Mesh {
  /** places : nombre de sommets réservés (la réserve grandit toute seule). */
  constructor(places, mat) {
    super(new THREE.BufferGeometry(), mat);
    this.frustumCulled = this.matrixAutoUpdate = false; this.used = 0; this.slots = new Map(); this.libres = [];
    this.reserver(places);
  }
  reserver(places) {
    const old = this.geometry, geo = this.geometry = new THREE.BufferGeometry(); this.places = places;
    for (const [k, n] of PARTS) { const a = new Float32Array(places * n); if (old.attributes[k]) a.set(old.attributes[k].array.subarray(0, this.used * n)); geo.setAttribute(k, new THREE.BufferAttribute(a, n)); }
    geo.boundingSphere = new THREE.Sphere(); geo.setDrawRange(0, this.used); old.dispose();
  }
  envoyer(k, a, n) { const at = this.geometry.attributes[k]; at.addUpdateRange(a, n); at.needsUpdate = true; }
  /** Pose l'objet « cle », ou le déplace. geo : géométrie sans index ; m : place dans le monde. */
  poser(cle, geo, m) {
    let s = this.slots.get(cle), neuf = !s; if (s && s.geo !== geo) { this.retirer(cle); neuf = true; }
    const src = geo.attributes, n = src.position.count;
    if (neuf) {
      const i = this.libres.findIndex(q => q.geo === geo);
      if (i >= 0) s = this.libres.splice(i, 1)[0];
      else { if (this.used + n > this.places) this.reserver(this.used + n + 20000); s = { geo, a: this.used, n }; this.used += n; this.geometry.setDrawRange(0, this.used); }
      this.slots.set(cle, s);
    } else if (s.m.equals(m)) return;
    s.m = m.clone();
    const G = this.geometry.attributes, e = m.elements, q = N.getNormalMatrix(m).elements, P = G.position.array, Z = G.normal.array, p = src.position.array, z = src.normal.array;
    for (let i = 0, j = s.a * 3; i < n * 3; i += 3, j += 3) {
      const x = p[i], y = p[i + 1], w = p[i + 2], a = z[i], b = z[i + 1], c = z[i + 2];
      P[j] = e[0] * x + e[4] * y + e[8] * w + e[12]; P[j + 1] = e[1] * x + e[5] * y + e[9] * w + e[13]; P[j + 2] = e[2] * x + e[6] * y + e[10] * w + e[14];
      const u = q[0] * a + q[3] * b + q[6] * c, v = q[1] * a + q[4] * b + q[7] * c, t = q[2] * a + q[5] * b + q[8] * c, l = 1 / (Math.sqrt(u * u + v * v + t * t) || 1);
      Z[j] = u * l; Z[j + 1] = v * l; Z[j + 2] = t * l;
    }
    this.envoyer("position", s.a * 3, n * 3); this.envoyer("normal", s.a * 3, n * 3);
    if (neuf) for (const [k, d] of PARTS.slice(2)) { G[k].array.set(src[k].array, s.a * d); this.envoyer(k, s.a * d, n * d); }
  }
  /** Fait disparaître l'objet : ses triangles sont réduits à un point, sa place resservira à un objet de la même sorte. */
  retirer(cle) {
    const s = this.slots.get(cle); if (!s) return; this.slots.delete(cle); this.libres.push(s);
    this.geometry.attributes.position.array.fill(0, s.a * 3, (s.a + s.n) * 3); this.envoyer("position", s.a * 3, s.n * 3);
  }
  dispose() { this.geometry.dispose(); this.slots.clear(); this.libres.length = 0; }
}
