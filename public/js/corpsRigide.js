// Entre deux poses (240 à 300 par seconde), le squelette ne change pas : seul le corps entier avance ou tourne. Ses os, sa
// table d'os et leur envoi à la carte graphique sont donc gardés ; la même transformation est appliquée à la peau et aux
// pièces portées. L'arme en main et les accessoires restent, eux, recalculés à chaque image (culasse, chargeur, lueurs…).
import * as THREE from "three";

const INV = new THREE.Matrix4(), UMW = THREE.Object3D.prototype.updateMatrixWorld;
/** Un os quelque part sous cet objet ? */
const porteOs = o => { for (const c of o.children) if (c.isBone || porteOs(c)) return true; return false; };

export function corpsRigide(char) {
  const root = char.root, os = [], peaux = [], porteurs = [], groupes = [], relP = [], relO = [];
  let enfants = 0, garde = false;
  const lis = o => {
    for (const c of o.children) {
      if (c.isSkinnedMesh) { peaux.push(c); if (c.skeleton.poseOwner !== root) char.cacheRig(); continue; }
      if (c.isBone) { os.push(c); for (const x of c.children) if (!x.isBone) { porteurs.push(c); break; } lis(c); continue; }
      if (!o.isBone && porteOs(c)) { groupes.push(c); lis(c); }
    }
  };
  // change si une pièce est ajoutée, retirée ou passée d'un os à un autre (arme rangée dans le dos)
  const compte = () => { let n = 0; for (let i = 0; i < os.length; i++) n = (n * 31 + os[i].children.length) | 0; return n; };
  /** Juste après une vraie pose : où sont la peau et les os porteurs par rapport à la racine. */
  const note = () => {
    os.length = peaux.length = porteurs.length = groupes.length = 0; lis(root); enfants = compte(); INV.copy(root.matrixWorld).invert();
    for (let i = 0; i < peaux.length; i++) (relP[i] ||= new THREE.Matrix4()).multiplyMatrices(INV, peaux[i].matrixWorld);
    for (let i = 0; i < porteurs.length; i++) (relO[i] ||= new THREE.Matrix4()).multiplyMatrices(INV, porteurs[i].matrixWorld);
  };
  /** Pièces ordinaires d'un groupe : recalculées comme d'habitude, sans entrer dans le squelette. */
  const pieces = o => {
    const l = o.children; for (let i = 0; i < l.length; i++) { const c = l[i]; if (!c.isBone && !c.isSkinnedMesh && !groupes.includes(c)) c.updateMatrixWorld(true); }
  };
  // numéro de la pose : ne repart jamais de zéro (un habitant remis en réserve revient avec ses tables d'os numérotées)
  root.poseN ??= 0;
  /** Une peau masquée au moment de la pose redevient visible : sa table d'os date d'avant.
   *  Tout le corps est remis à jour au même instant, avec les autres tables déjà calculées pour cette pose. */
  root.rattrape = () => {
    UMW.call(root, true);
    for (let i = 0; i < peaux.length; i++) { const s = peaux[i].skeleton; if (s.poseN === root.poseN) s.refait(); }
  };
  root.updateMatrixWorld = function (force) {
    // masqué ou au repos complet (gelé par game.js) : ses matrices ne sont pas recalculées
    if (!force && (!this.visible || this.reusePose)) return;
    if (force || char.posee !== false || !garde || char.ragdoll || !this.parent?.isScene || compte() !== enfants) {
      this.rigide = false; this.poseN++; UMW.call(this, force); garde = !force && !char.ragdoll && !!this.parent?.isScene; if (!garde) return;
      note(); char.posee = false;
      // Tables d'os calculées ici, au même instant que le reste : three.js saute leur mise à jour dans l'image qui suit une image d'ombres.
      // (Habitant en lot, pivot masqué : habitantsLot.js ne demande que la table dont il a besoin.)
      if (char.pivot.visible) for (let i = 0; i < peaux.length; i++) { const s = peaux[i].skeleton; if (peaux[i].visible && s.poseN !== this.poseN) s.refait(); }
      return;
    }
    this.updateMatrix(); this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; const M = this.matrixWorld;
    pieces(this);
    for (let i = 0; i < groupes.length; i++) { const g = groupes[i]; if (g.matrixAutoUpdate) g.updateMatrix(); g.matrixWorld.multiplyMatrices(g.parent.matrixWorld, g.matrix); g.matrixWorldNeedsUpdate = false; pieces(g); }
    for (let i = 0; i < peaux.length; i++) peaux[i].matrixWorld.multiplyMatrices(M, relP[i]);
    for (let i = 0; i < porteurs.length; i++) { porteurs[i].matrixWorld.multiplyMatrices(M, relO[i]); pieces(porteurs[i]); }
    this.rigide = true;
  };
}
