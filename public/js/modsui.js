// Écran "Mods d'armes" (menu Échap, sous Quitter) : aperçu 3D qui tourne, mods débloqués / verrouillés,
// conditions et progression, effets, incompatibilités, statistiques réelles. Un mod par emplacement.
import * as THREE from "three";
import S from "../../shared/stats.js";
import { makeItem, itemIcon } from "./items.js";
import { SCULPTEES, chargeArme, prete } from "./armes3d.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { net } from "./net.js";
import { audio } from "./audio.js";
import { comparison, rarColor, rarName } from "./weaponui.js";
import { toast } from "./ui.js";

const $ = id => document.getElementById(id);
const SLOT_ORDER = ["muzzle", "barrel", "optic", "under", "mag", "trigger", "stock", "zoom"];
const MODDABLE = Object.keys(S.W).filter(k => S.W[k].modClass);

/** Libellé lisible d'une condition de déblocage. */
function condLabel(c) {
  if (!c) return "";
  const [root, sub] = c.stat.split(".");
  const what = {
    kills: "éliminations", headshots: "tirs à la tête", headshotKills: "éliminations à la tête", damage: "dégâts infligés", games: "parties jouées",
    heals: "soins utilisés", slides: "glissades", climbs: "escalades", emotes: "emotes", barrels: "bidons explosés", deaths: "morts",
    mapsCount: "cartes différentes jouées", modsCount: "mods différents essayés", bestStreak: "éliminations d'affilée (record)",
  }[root];
  if (root === "killsCat") return `${c.n} éliminations — ${(S.DATA.categories[sub] || sub).toLowerCase()}`;
  if (root === "killsW") return `${c.n} éliminations avec ${S.def(sub)?.name || sub}`;
  return `${c.n} ${what || root}`;
}
export const statValue = path => S.getStat(net.me?.stats, path);

let view = null; // { kind, rar, renderer, scene, cam, item, raf }
export const modsOpen = () => !$("modsScreen").classList.contains("hidden");

export function openMods(kind) {
  const el = $("modsScreen"); el.classList.remove("hidden");
  view ??= { kind: kind || "ar", rar: 0 };
  if (kind) view.kind = kind;
  startPreview(); render(); audio.play("open");
  net.onMe = () => { if (modsOpen()) render(); };
}
export function closeMods(silent) {
  if (!modsOpen()) return;
  $("modsScreen").classList.add("hidden"); stopPreview(); if (!silent) audio.play("close");
}

function equipped(kind) { return (net.me?.mods || {})[kind] || {}; }
function unlockedList() { return net.me?.unlocked?.mods || []; }

function render() {
  const kind = view.kind, D = S.def(kind);
  // liste des armes
  const cats = {};
  for (const k of MODDABLE) (cats[S.W[k].cat] ||= []).push(k);
  $("modsList").innerHTML = Object.entries(cats).map(([cat, list]) => `<div class="ml-cat">${S.DATA.categories[cat]}</div>` + list.map(k => {
    const n = S.activeMods(k, net.me?.mods, unlockedList()).length;
    return `<button class="ml-item ${k === kind ? "on" : ""}" data-k="${k}"><span class="ml-ico">${itemIcon(k)}</span><span class="ml-name">${S.W[k].name}</span>${n ? `<span class="ml-n">${n}</span>` : ""}</button>`;
  }).join("")).join("");
  // emplacements
  const slots = S.slotsFor(kind), eq = equipped(kind), unl = unlockedList();
  const active = S.activeMods(kind, net.me?.mods, unl);
  let html = "";
  for (const slot of SLOT_ORDER) {
    const builtin = D.builtin?.[slot];
    // tous les mods de cet emplacement qui concernent cette famille d'armes (y compris incompatibles, pour les montrer)
    const all = Object.keys(S.MODS).filter(id => S.MODS[id].slot === slot && S.MODS[id].classes.includes(D.modClass) && (!S.MODS[id].unlockBy || S.MODS[id].unlockBy[kind] || slot !== "zoom"));
    if (!all.length && !builtin) continue;
    const cur = eq[slot] && (slots[slot] || []).includes(eq[slot]) && S.isUnlocked(unl, eq[slot], kind) ? S.MODS[eq[slot]].name : "";
    html += `<div class="ms-slot"><div class="ms-slot-head"><span>${S.DATA.modSlots[slot]}</span><span class="ms-eq">${cur ? "✔ " + cur : ""}</span></div>`;
    if (builtin) { html += `<div class="mod-card builtin"><div class="mc-name">${S.MODS[builtin]?.name || builtin} intégré</div><div class="mc-desc">Arme silencieuse d'origine : ses statistiques propres sont conservées. Cet emplacement ne peut pas recevoir d'autre mod.</div></div></div>`; continue; }
    for (const id of all) {
      const m = S.MODS[id], ok = (slots[slot] || []).includes(id), isUnl = S.isUnlocked(unl, id, kind), on = eq[slot] === id && ok && isUnl;
      const cond = S.unlockCond(id, kind);
      let state;
      if (!ok) state = `<div class="mc-state bad">Incompatible avec ${D.name}${m.exclude?.includes(kind) ? (kind === "revolver" ? " (barillet)" : "") : ""}</div>`;
      else if (!isUnl && m.pass) state = `<div class="mc-state">🔒 Exclusif : passe de la Saison 0 (terminée)</div>`;
      else if (!isUnl) {
        const have = Math.min(cond.n, statValue(cond.stat)), pct = Math.round(have / cond.n * 100);
        state = `<div class="mc-state">🔒 ${condLabel(cond)}</div><div class="mc-bar"><div style="width:${pct}%"></div></div><div class="mc-prog">${Math.floor(have)} / ${cond.n}</div>`;
      } else state = `<div class="mc-state ok">${on ? "✔ ÉQUIPÉ — clique pour retirer" : "Débloqué — clique pour équiper"}</div>`;
      html += `<button class="mod-card ${on ? "on" : ""} ${!ok ? "incompat" : !isUnl ? "locked" : ""}" data-slot="${slot}" data-mod="${id}" ${ok && isUnl ? "" : "disabled"}>
        <div class="mc-name">${m.name}</div><div class="mc-desc">${m.desc || ""}</div>${state}</button>`;
    }
    html += `</div>`;
  }
  $("modsSlots").innerHTML = html || `<div class="muted">Aucun emplacement de mod pour cette arme.</div>`;
  // statistiques réelles (choix de la rareté pour comparer)
  const same = MODDABLE.filter(k => k !== kind && S.W[k].cat === D.cat);
  $("modsTitle").innerHTML = `<div class="mt-name">${D.name}</div><div class="mt-sub">${S.DATA.categories[D.cat]}${active.length ? " · " + active.map(a => S.MODS[a].name).join(", ") : ""}</div>` +
    (same.length ? `<button class="btn small mods-all" data-all="1" title="Copie les mods de cette arme sur les ${same.length} autres armes de la catégorie (là où ils sont compatibles et débloqués)">Appliquer à tous les ${S.DATA.categories[D.cat].toLowerCase()}</button>` : "");
  $("modsRar").innerHTML = S.R.map((r, i) => r.exclusive ? "" : `<button class="rar-chip ${i === view.rar ? "on" : ""}" data-rar="${i}" style="--rar:${r.color}">${r.name}</button>`).join("");
  $("modsStats").innerHTML = `<table class="wc-stats">${comparison(kind,view.rar,active)}</table>` +
    `<div class="muted small-note">▲ Avantage et ▼ inconvénient par rapport à l’arme ${rarName(view.rar).toLowerCase()} sans mods. Tes mods restent équipés quand tu lâches l’arme.</div>`;
  $("modsStats").style.setProperty("--rar", rarColor(view.rar));
  updatePreviewItem();
}

function onClick(e) {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.k) { view.kind = b.dataset.k; audio.play("click"); render(); return; }
  if (b.dataset.rar) { view.rar = +b.dataset.rar; audio.play("click"); render(); return; }
  if (b.dataset.all) { // mêmes mods sur toute la catégorie (emplacement par emplacement, seulement si compatible et débloqué)
    const src = equipped(view.kind), cat = S.W[view.kind].cat, unl = unlockedList(); let n = 0;
    for (const k of MODDABLE) {
      if (k === view.kind || S.W[k].cat !== cat) continue;
      const slots = S.slotsFor(k);
      for (const slot of Object.keys(slots)) {
        const want = src[slot] && slots[slot].includes(src[slot]) && S.isUnlocked(unl, src[slot], k) ? src[slot] : null, cur = equipped(k)[slot] || null;
        if (want === cur || (!want && !src[slot] && !cur)) continue;
        if (!want && src[slot]) continue; // mod source incompatible ici : on garde ce qui est équipé
        net.social?.send("mod:equip", { weapon: k, slot, mod: want });
        net.me.mods ||= {}; net.me.mods[k] ||= {}; if (want) net.me.mods[k][slot] = want; else delete net.me.mods[k][slot]; n++;
      }
    }
    audio.play(n ? "equip" : "back"); toast(n ? `Mods appliqués à toute la catégorie (${n} changement${n > 1 ? "s" : ""})` : "Rien à changer : déjà identique ou incompatible", n ? "ok" : "info"); render(); return;
  }
  if (b.dataset.mod && !b.disabled) {
    const slot = b.dataset.slot, cur = equipped(view.kind)[slot];
    net.social?.send("mod:equip", { weapon: view.kind, slot, mod: cur === b.dataset.mod ? null : b.dataset.mod });
    // affichage immédiat (le serveur confirme)
    net.me.mods ||= {}; net.me.mods[view.kind] ||= {};
    if (cur === b.dataset.mod) delete net.me.mods[view.kind][slot]; else net.me.mods[view.kind][slot] = b.dataset.mod;
    audio.play(cur === b.dataset.mod ? "back" : "equip"); render();
  }
  if (b.id === "modsClose") closeMods();
}

// ---------- Aperçu 3D (petit rendu séparé, seulement quand l'écran est ouvert) ----------
function startPreview() {
  if (view.renderer) return;
  // nouveau canvas à chaque ouverture (le précédent contexte WebGL a été libéré)
  const canvas = document.createElement("canvas"); canvas.id = "modsCanvas";
  $("modsPreview").querySelector("canvas")?.remove(); $("modsPreview").prepend(canvas);
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2622, 1.4));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(1.5, 2, 2); scene.add(key);
  const rim = new THREE.DirectionalLight(0xf2b33d, 1.2); rim.position.set(-2, 1, -1.5); scene.add(rim);
  const pm = new THREE.PMREMGenerator(r), salle = new RoomEnvironment(); scene.environment = pm.fromScene(salle, 0.03).texture; scene.environmentIntensity = 0.75; salle.dispose?.(); pm.dispose(); // reflets : sans eux, l'acier est noir
  const pivot = new THREE.Group(); scene.add(pivot);
  Object.assign(view, { renderer: r, scene, cam, pivot, t: 0, last: performance.now() });
  const loop = now => {
    if (!view?.renderer) return;
    view.raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - view.last) / 1000); view.last = now;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w && h && (canvas.width !== Math.round(w * r.getPixelRatio()) || canvas.height !== Math.round(h * r.getPixelRatio()))) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); cadre(); }
    if (!view.drag) { view.t += dt; view.pivot.rotation.y = (view.base ?? Math.PI) + Math.sin(view.t * 0.55) * 0.5; } // elle se balance de profil : toujours lisible
    r.render(scene, cam);
  };
  view.raf = requestAnimationFrame(loop);
  // rotation à la souris
  canvas.onpointerdown = e => { view.drag = { x: e.clientX, ry: view.pivot.rotation.y }; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (view.drag) view.pivot.rotation.y = view.drag.ry + (e.clientX - view.drag.x) * 0.012; };
  canvas.onpointerup = () => { if (!view.drag) return; view.drag = null; view.base = view.pivot.rotation.y; view.t = 0; };
}
function updatePreviewItem() {
  if (!view.renderer) return;
  const mods = S.activeMods(view.kind, net.me?.mods, unlockedList()), key = view.kind + mods.join(",") + (prete(view.kind) ? "|3d" : ""), quoi = view.kind;
  if (SCULPTEES.has(quoi) && !prete(quoi)) chargeArme(quoi).then(L => { if (L && view?.renderer && view.kind === quoi) updatePreviewItem(); });
  if (view.itemKey === key) return;
  view.itemKey = key;
  if (view.item) view.pivot.remove(view.item);
  const it = makeItem(view.kind, mods); it.visible = true;
  const box = new THREE.Box3().setFromObject(it), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  it.position.sub(c); view.item = it; view.pivot.add(it);
  view.taille = [Math.hypot(size.x, size.z) || 0.5, size.y]; view.base = Math.PI; cadre();
}
/** L'arme remplit le cadre : sa longueur sur la largeur, sa hauteur sur la hauteur, quelle que soit la fenêtre. */
function cadre() {
  if (!view?.taille) return; const t = Math.tan(THREE.MathUtils.degToRad(view.cam.fov / 2)), [l, h] = view.taille, d = Math.max(l * 0.56 / (t * view.cam.aspect), h * 0.75 / t) + l * 0.1;
  view.cam.position.set(1, 0.2, 0.28).normalize().multiplyScalar(d); view.cam.lookAt(0, 0, 0);
}
function stopPreview() {
  if (!view?.renderer) return;
  cancelAnimationFrame(view.raf);
  view.scene.environment?.dispose(); view.renderer.dispose(); view.renderer.forceContextLoss?.();
  view.renderer = null; view.item = null; view.itemKey = null;
}

export function initModsUI() { $("modsScreen").addEventListener("click", onClick); }
