import {Vector3, Quaternion, Euler} from "three";

// Entrée uniquement. Le serveur pivote le personnage à 29 cm devant le
// mât. Le squelette détaché est déjà dans ce repère, même pendant le saut.
const down = new Vector3(0,-1,0), origin = new Vector3(), dir = new Vector3();
const bend = new Vector3(), mid = new Vector3(), end = new Vector3();
const parentInv = new Quaternion(), upperQ = new Quaternion(), lowerQ = new Quaternion();
const inverse = new Quaternion(), tipQ = new Quaternion(), rot = new Euler();
const ease = x => (x = Math.max(0,Math.min(1,x)), x*x*(3-2*x));

// Deux segments de taille fixe. Projette la direction de flexion des coudes
// ou des genoux sur le plan normal au vecteur épaule-main (hanche-pied).
function plant(upper, lower, tip, weight) {
  if (weight <= 0 || upper.scale.x < .01) return;
  origin.copy(upper.position).applyMatrix4(upper.parent.matrixWorld);
  dir.subVectors(end,origin);
  const a = -lower.position.y, b = -tip.position.y;
  const d = Math.max(Math.abs(a-b)+.001, Math.min(a+b-.001,dir.length()));
  const f = (a*a - b*b + d*d)/(2*d);
  dir.normalize();
  bend.addScaledVector(dir,-bend.dot(dir)).setLength(Math.sqrt(Math.max(0,a*a-f*f)));
  mid.copy(dir).multiplyScalar(f).add(bend);
  upperQ.setFromUnitVectors(down,mid.normalize());
  lowerQ.setFromUnitVectors(down,dir.multiplyScalar(d).addScaledVector(mid,-a).normalize());
  parentInv.setFromRotationMatrix(upper.parent.matrixWorld).invert();
  tip.quaternion.slerp(tipQ.premultiply(inverse.copy(lowerQ).invert()),weight);
  lower.quaternion.slerp(lowerQ.premultiply(inverse.copy(upperQ).invert()),weight);
  upper.quaternion.slerp(upperQ.premultiply(parentInv),weight);
}

export function lockToPole(m, age, peek, coil) {
  const B = m.bones, s = m.kit.P.s;
  B.chest.updateWorldMatrix(true,false);
  // Les prises sont liées à la hauteur réelle et non au nombre d'images.
  // Une main se replante avant que l'autre ne lâche.
  const lift = 1-ease((age-1.36)/.23), release = ease((age-2.95)/.09);
  const step = m.root.position.y/(s*.61);
  for (let side=-1;side<=1;side+=2) {
    const left = side===1;
    const n = step + (left ? .5 : 0), frac = n-Math.floor(n);
    const swing = ease((frac-.51)/.49);
    const slide = (.245+swing-frac)*lift, arc = 4*swing*(1-swing)*lift;
    const grip = (left ? 1 : 1-peek)*(1-release);
    const height = B.hips.position.y + (.66 + .61*slide - .03*side + .06*peek)*s;
    // En tournant vers sa proie il garde le poignet gauche du même côté.
    end.set(-side*(.178+.053*arc-.125*peek),height,-.224+.11*peek);
    bend.set(-side,-.52,.41);
    tipQ.setFromEuler(rot.set(.61*(1-peek),side*(1.52+1.35*peek),side*.35));
    plant(left?B.armL:B.armR,left?B.foreL:B.foreR,left?B.handL:B.handR,grip);
    const fingers = left?B.knucklesL:B.knucklesR;
    fingers.rotation.x += (-1.22+.59*arc-fingers.rotation.x)*grip;
    end.set(-side*.174,B.hips.position.y+(-.49-.48*slide+.11*side+.18*coil)*s,-.187+.045*arc);
    bend.set(-side,.38,.48);
    tipQ.setFromEuler(rot.set(.98,side*2.4,.17*side));
    plant(left?B.thighL:B.thighR,left?B.shinL:B.shinR,left?B.footL:B.footR,1-release);
  }
}

// Même solveur pour les accessoires qui exigent un point de contact. La
// baguette vise le tambour dans le repère de la colonne, indépendamment du
// balancement du torse et de la taille du personnage.
const offset = new Vector3();
export function playDrum(m, time) {
  const B=m.bones, s=m.kit.P.s;
  B.chest.updateWorldMatrix(true,false);
  for(let i=-1;i<=1;i+=2) {
    const up = (.5-.5*i*Math.sin(time*9.3))**.73;
    const left=i>0;
    tipQ.setFromRotationMatrix(B.spine.matrixWorld)
      .multiply(inverse.setFromEuler(rot.set(.36-.83*up,-i*.54,-i*.14)));
    offset.set(0,-.048*s,.323*s).applyQuaternion(tipQ);
    end.set(i*.093*s,(.317+.36*up)*s,(.373-.031*up)*s)
      .applyMatrix4(B.spine.matrixWorld).sub(offset);
    bend.set(i,-1,-.14);
    plant(left?B.armL:B.armR,left?B.foreL:B.foreR,left?B.handL:B.handR,1);
  }
}

export function raiseHorn(m, weight) {
  const B=m.bones, s=m.kit.P.s;
  B.head.updateWorldMatrix(true,false);
  tipQ.setFromEuler(rot.set(-.071,.017,-.081));
  offset.set(0,.122*s,-.064*s).applyQuaternion(tipQ);
  end.set(0,.041*s,.197*s).applyMatrix4(B.head.matrixWorld).sub(offset);
  bend.set(-.32,-1,-.4);
  plant(B.armR,B.foreR,B.handR,weight);
}
