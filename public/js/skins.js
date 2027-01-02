// Skins : motif peint sur la tenue (texture générée à partir de l'originale, détails conservés), matière,
// visière et accessoires (chapeaux, casques, sac…). La silhouette de collision ne change jamais.
import { graine as rnd } from "../../shared/hasard.js";
import * as THREE from "three";
import {tailor,sleeve} from "./tailor.js";
import { isAtelier, fitSugar, sewSugar } from "./sugarBodies.js";
import { ATELIER_MODELS, ATELIER_SKINS } from "./sugarAtelierTenues.js";
import { COUTURE_MODELS, COUTURE_SKINS } from "./sugarCouture.js";
import { DEFILE_MODELS, DEFILE_SKINS } from "./sugarDefile.js";
import { PARADE_MODELS, PARADE_SKINS } from "./sugarParade.js";
import { V3_MODELS, V3_SKINS } from "./vague3/tenues.js";
import "./vague3/sacs.js";
import { SACS_IDEES } from "./idees/sacs.js";
import { IDEES_MODELS, IDEES_SKINS, teteDe } from "./idees/tenue.js";
export { teteDe };
import { poseTeinte, teinte } from "./body.js";
import { bonusModeles, BONUS_SKINS } from "./bonus/styles.js";
import { ATELIER_BAG_ICONS, atelierPack, isAtelierPack } from "./sugarAtelierSacs.js";
import {SUGAR_SKINS,SUGAR_MODELS,SKY_BAGS,dressSugar,makeSugarPack} from "./candySky.js";
import { SoftBox as RoundedBoxGeometry, cachedAccessory, cacheAccessory, compileOutfit, makeOutfit } from "./outfitBatch.js";
import { estCochon, fabriqueCochon } from "./cochons.js";
import STYLE_DATA from "../../shared/styles.js";

// rar : couleur de rareté (selon la difficulté de la quête qui le débloque)
const C = { base: "#8b95a3", easy: "#4fd18b", medium: "#46b6ff", hard: "#a26bff", epic: "#ffa040", super: "#ffe600" };
export const SKINS = [
  { id: "default", name: "Défaut", rar: C.base },
  { id: "recrue", name: "Recrue", rar: C.easy, pat: "camo", cols: ["#5b6b3a", "#3f4a2a", "#7a6a48", "#2e3322"], acc: ["cap"], accCol: "#4a5530" },
  { id: "infirmier", name: "Infirmier", rar: C.easy, pat: "cross", cols: ["#eef0f2", "#d43c3c"], acc: ["cap"], accCol: "#f4f4f4", visor: "#9fd8ff" },
  { id: "urban", name: "Urbain", rar: C.easy, pat: "digital", cols: ["#5d6670", "#8b949e", "#3a4048", "#b5bcc4"], acc: ["beanie"], accCol: "#2c3036" },
  { id: "artificier", name: "Artificier", rar: C.easy, pat: "hazard", cols: ["#f0a020", "#202020"], acc: ["helmet"], accCol: "#f2c230" },
  { id: "desert", name: "Désert", rar: C.easy, pat: "camo", cols: ["#c9ab7a", "#a88758", "#e0cfa8", "#8a6d45"], acc: ["bandana"], accCol: "#b0884f" },
  { id: "mecano", name: "Mécano", rar: C.easy, pat: "overalls", cols: ["#2f5f9a", "#1e3f6a", "#3a3a3a"], acc: ["capBack"], accCol: "#c8302a" },
  { id: "tireur", name: "Tireur", rar: C.easy, pat: "digital", cols: ["#4a5a4a", "#6b7b62", "#2e3a2e", "#8a957a"], acc: ["bandana"], accCol: "#2e3a2e" },
  { id: "commando", name: "Commando", rar: C.medium, pat: "camo", cols: ["#2f3f26", "#1e2618", "#4d5a33", "#141810"], acc: ["helmet", "backpack"], accCol: "#3a4a2a" },
  { id: "cowboy", name: "Cowboy", rar: C.medium, pat: "leather", cols: ["#8a5a32", "#6b4222", "#c08a52"], acc: ["cowboy"], accCol: "#5a3a1e" },
  { id: "soldat", name: "Soldat", rar: C.medium, pat: "digital", cols: ["#6b7046", "#4f5434", "#8a8f5e", "#363a22"], acc: ["helmet", "backpack"], accCol: "#4f5434" },
  { id: "brute", name: "Brute", rar: C.medium, pat: "stripes", cols: ["#2a2a2a", "#b42828"], acc: ["mohawk"], accCol: "#d82020" },
  { id: "fantome", name: "Fantôme", rar: C.medium, pat: "noise", cols: ["#8f969c", "#c4c9ce", "#5c6268"], acc: ["hood"], accCol: "#7a8086", visor: "#d8f0ff", glowVisor: true },
  { id: "pyro", name: "Pyro", rar: C.medium, pat: "flames", cols: ["#2a1a14", "#d8401c", "#f2a020"], acc: ["gasmask"], accCol: "#3a3a3a" },
  { id: "tigre", name: "Tigre", rar: C.medium, pat: "tiger", cols: ["#e8892a", "#161616", "#f6e0b8"], acc: ["ears"], accCol: "#e8892a" },
  { id: "acier", name: "Acier", rar: C.medium, pat: "plates", cols: ["#9aa3ab", "#6f777e"], metal: 0.75, rough: 0.35, acc: ["helmet"], accCol: "#8a939b", accMetal: 0.8 },
  { id: "arctic", name: "Arctique", rar: C.medium, pat: "camo", cols: ["#eef3f8", "#c9d3dc", "#a6b3bf", "#ffffff"], acc: ["furhat"], accCol: "#e8e4dc" },
  { id: "clown", name: "Clown", rar: C.medium, pat: "dots", cols: ["#f4e9d8", "#e23c3c", "#3c8ae2", "#f2c230", "#3cc26e"], acc: ["clownhat", "nose"], accCol: "#e23c3c" },
  { id: "chef", name: "Chef", rar: C.medium, pat: "checker", cols: ["#f4f4f4", "#2a2a2a"], acc: ["toque"], accCol: "#ffffff" },
  { id: "samourai", name: "Samouraï", rar: C.medium, pat: "lacquer", cols: ["#9a1c1c", "#1a1a1a", "#c9a040"], acc: ["kabuto"], accCol: "#1a1a1a" },
  { id: "elite", name: "Élite", rar: C.hard, pat: "carbon", cols: ["#1c1e22", "#2e3238", "#c9a040"], acc: ["visorBand"], accCol: "#ffb020", glow: "#ffb020" },
  { id: "dragon", name: "Dragon", rar: C.hard, pat: "scales", cols: ["#2e7a3a", "#1a4a22", "#8ad05a"], acc: ["horns"], accCol: "#e8dcc0" },
  { id: "lave", name: "Lave", rar: C.hard, pat: "lava", cols: ["#2a2220", "#151110", "#ff6a1a"], acc: ["horns"], accCol: "#2a2220", glow: "#ff5a10" },
  { id: "glace", name: "Glace", rar: C.hard, pat: "ice", cols: ["#bfe6ff", "#7ab8e8", "#f2fbff"], rough: 0.25, metal: 0.2, acc: ["icecrown"], accCol: "#cfeeff", visor: "#7fd0ff", glowVisor: true },
  { id: "toxique", name: "Toxique", rar: C.hard, pat: "slime", cols: ["#3a3f2a", "#7ce03a", "#2a2e1e"], acc: ["gasmask"], accCol: "#4a5030", glow: "#7cff3a" },
  { id: "galaxie", name: "Galaxie", rar: C.hard, pat: "stars", cols: ["#141a3a", "#3a1a5a", "#ffffff"], acc: ["halo"], accCol: "#ffe08a", glow: "#ffffff" },
  { id: "chevalier", name: "Chevalier", rar: C.hard, pat: "plates", cols: ["#c8ccd0", "#8a9096"], metal: 0.85, rough: 0.3, acc: ["knight", "pauldrons"], accCol: "#b8bcc0", accMetal: 0.9 },
  { id: "gold", name: "Doré", rar: C.hard, pat: "plates", cols: ["#e8b840", "#b8862a"], metal: 0.9, rough: 0.28, acc: ["crown"], accCol: "#ffcc44", accMetal: 0.9 },
  { id: "neon", name: "Néon", rar: C.hard, pat: "circuit", cols: ["#101820", "#1a2a38", "#3ff2ff"], acc: ["visorBand"], accCol: "#3ff2ff", glow: "#3ff2ff" },
  { id: "robot", name: "Robot", rar: C.epic, pat: "panels", cols: ["#b8bec4", "#7a8288", "#e84a3a"], metal: 0.7, rough: 0.4, acc: ["antenna", "visorBand"], accCol: "#e84a3a", glow: "#ff3a2a" },
  { id: "phenix", name: "Phénix", rar: C.epic, pat: "feathers", cols: ["#c0281a", "#f2801a", "#ffd24a"], acc: ["flamecrown"], accCol: "#ffb020", glow: "#ff8a20" },
  { id: "chrome", name: "Chrome", rar: C.epic, pat: "chrome", cols: ["#e8ecf0", "#9aa4ae"], metal: 1, rough: 0.12, acc: ["visorBand"], accCol: "#9fe8ff", glow: "#9fe8ff" },
  { id: "viking", name: "Viking", rar: C.epic, pat: "fur", cols: ["#6b4a2e", "#3e2a18", "#a07a50"], acc: ["viking"], accCol: "#8a9096", accMetal: 0.7 },
  { id: "pirate", name: "Pirate", rar: C.epic, pat: "stripes", cols: ["#f0ece0", "#b02a2a"], acc: ["tricorn", "eyepatch"], accCol: "#1e1e1e" },
];
export const SKIN_BY_ID = Object.fromEntries(SKINS.map(s => [s.id, s]));

// ---------- Motifs (dessinés sur un canvas, puis multipliés avec la texture d'origine en niveaux de gris) ----------
function drawPattern(g, S, sk, glow) {
  const R = rnd([...sk.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)), c = sk.cols, pick = () => c[Math.floor(R() * c.length)];
  g.fillStyle = c[0]; g.fillRect(0, 0, S, S);
  const blob = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2, rr = r * (0.6 + R() * 0.5); i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); };
  switch (sk.pat) {
    case "camo": for (let i = 0; i < 70; i++) blob(R() * S, R() * S, S * (0.04 + R() * 0.07), c[1 + Math.floor(R() * (c.length - 1))]); break;
    case "digital": { const p = S / 48; for (let i = 0; i < 900; i++) { g.fillStyle = pick(); const x = Math.floor(R() * 48) * p, y = Math.floor(R() * 48) * p; g.fillRect(x, y, p * (1 + Math.floor(R() * 3)), p * (1 + Math.floor(R() * 2))); } break; }
    case "cross": for (let y = 0; y < S; y += S / 6) for (let x = (y / (S / 6)) % 2 ? S / 12 : 0; x < S; x += S / 6) { g.fillStyle = c[1]; g.fillRect(x + S / 30, y + S / 60, S / 60, S / 20); g.fillRect(x + S / 60 + S / 120, y + S / 30 - S / 120, S / 20, S / 60); } break;
    case "hazard": g.fillStyle = c[1]; for (let i = -S; i < S * 2; i += S / 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S / 16, 0); g.lineTo(i + S / 16 - S, S); g.lineTo(i - S, S); g.fill(); } break;
    case "overalls": g.fillStyle = c[1]; for (let x = 0; x < S; x += S / 32) g.fillRect(x, 0, 1, S); for (let i = 0; i < 25; i++) { g.fillStyle = "rgba(20,20,20,0.35)"; g.beginPath(); g.arc(R() * S, R() * S, S * 0.015 * (1 + R() * 2), 0, 7); g.fill(); } break;
    case "leather": for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.12})`; g.fillRect(R() * S, R() * S, 2 + R() * 4, 1 + R() * 2); } g.strokeStyle = c[2]; g.lineWidth = S / 200; for (let y = S / 10; y < S; y += S / 5) { g.setLineDash([S / 60, S / 60]); g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); } g.setLineDash([]); break;
    case "stripes": g.fillStyle = c[1]; for (let y = 0; y < S; y += S / 10) g.fillRect(0, y, S, S / 20); break;
    case "noise": for (let i = 0; i < 4000; i++) { g.fillStyle = pick(); g.globalAlpha = 0.3; g.fillRect(R() * S, R() * S, S / 40 * R(), S / 40 * R()); } g.globalAlpha = 1; break;
    case "flames": { const gr = g.createLinearGradient(0, S, 0, 0); gr.addColorStop(0, c[2]); gr.addColorStop(0.45, c[1]); gr.addColorStop(1, c[0]); g.fillStyle = gr; g.fillRect(0, 0, S, S);
      g.fillStyle = c[0]; for (let x = 0; x < S; x += S / 14) { g.beginPath(); g.moveTo(x, S * 0.35); g.quadraticCurveTo(x + S / 28, S * (0.05 + R() * 0.2), x + S / 14, S * 0.35); g.lineTo(x + S / 14, 0); g.lineTo(x, 0); g.fill(); } break; }
    case "tiger": g.fillStyle = c[1]; for (let i = 0; i < 26; i++) { const y = R() * S, w = S * (0.25 + R() * 0.4), x = R() * S; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y + S * 0.04 * (R() - 0.5) * 4, x + w, y + S * 0.01); g.quadraticCurveTo(x + w / 2, y + S * 0.035, x, y + S * 0.012); g.fill(); } break;
    case "plates": case "panels": g.strokeStyle = c[1]; g.lineWidth = S / 160; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * S / 8, 0); g.lineTo(i * S / 8, S); g.stroke(); g.beginPath(); g.moveTo(0, i * S / 8); g.lineTo(S, i * S / 8); g.stroke(); }
      for (let i = 0; i < 200; i++) { g.fillStyle = c[1]; g.beginPath(); g.arc(Math.round(R() * 8) * S / 8 + S / 40, Math.round(R() * 8) * S / 8 + S / 40, S / 220, 0, 7); g.fill(); }
      if (sk.pat === "panels") { g.fillStyle = c[2]; for (let i = 0; i < 18; i++) g.fillRect(Math.floor(R() * 8) * S / 8 + S / 50, Math.floor(R() * 8) * S / 8 + S / 50, S / 30, S / 120); }
      break;
    case "dots": for (let i = 0; i < 160; i++) { g.fillStyle = c[1 + Math.floor(R() * (c.length - 1))]; g.beginPath(); g.arc(R() * S, R() * S, S * (0.015 + R() * 0.02), 0, 7); g.fill(); } break;
    case "checker": { const n = 16, p = S / n; g.fillStyle = c[1]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if ((x + y) % 2) g.fillRect(x * p, y * p, p, p); break; }
    case "lacquer": g.fillStyle = c[1]; for (let y = 0; y < S; y += S / 9) g.fillRect(0, y, S, S / 36); g.strokeStyle = c[2]; g.lineWidth = S / 300; for (let y = S / 18; y < S; y += S / 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); } break;
    case "carbon": { const p = S / 64; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { g.fillStyle = (x + Math.floor(y / 2)) % 2 ? c[1] : c[0]; g.fillRect(x * p, y * p, p, p); } g.fillStyle = c[2]; g.fillRect(0, S * 0.48, S, S / 80); break; }
    case "scales": { const p = S / 24; for (let y = 0; y < 26; y++) for (let x = 0; x < 26; x++) { g.fillStyle = R() < 0.5 ? c[0] : c[1]; g.beginPath(); g.arc(x * p + (y % 2) * p / 2, y * p * 0.8, p * 0.55, 0, Math.PI); g.fill(); g.strokeStyle = c[2]; g.lineWidth = 1; g.stroke(); } break; }
    case "lava": g.fillStyle = c[1]; for (let i = 0; i < 40; i++) blob(R() * S, R() * S, S * 0.06, c[1]);
      if (glow) { glow.strokeStyle = c[2]; glow.lineWidth = S / 120; glow.shadowColor = c[2]; glow.shadowBlur = S / 60; }
      for (let i = 0; i < 40; i++) { let x = R() * S, y = R() * S; const path = [[x, y]]; for (let k = 0; k < 6; k++) { x += (R() - 0.5) * S / 8; y += (R() - 0.5) * S / 8; path.push([x, y]); }
        for (const ctx of [g, glow].filter(Boolean)) { ctx.strokeStyle = c[2]; ctx.lineWidth = S / 150; ctx.beginPath(); path.forEach(([px, py], j) => j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.stroke(); } }
      break;
    case "ice": for (let i = 0; i < 90; i++) { g.fillStyle = pick(); g.globalAlpha = 0.6; g.beginPath(); const x = R() * S, y = R() * S, r = S * (0.02 + R() * 0.05); g.moveTo(x, y - r); g.lineTo(x + r * 0.6, y); g.lineTo(x, y + r); g.lineTo(x - r * 0.6, y); g.fill(); } g.globalAlpha = 1; break;
    case "slime": for (let i = 0; i < 45; i++) blob(R() * S, R() * S, S * (0.02 + R() * 0.05), c[1]);
      if (glow) for (let i = 0; i < 45; i++) { glow.fillStyle = c[1]; glow.beginPath(); glow.arc(R() * S, R() * S, S * 0.01, 0, 7); glow.fill(); }
      break;
    case "stars": { const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, c[0]); gr.addColorStop(0.5, c[1]); gr.addColorStop(1, c[0]); g.fillStyle = gr; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 400; i++) { const x = R() * S, y = R() * S, r = R() < 0.9 ? S / 500 : S / 180; for (const ctx of [g, glow].filter(Boolean)) { ctx.fillStyle = c[2]; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } } break; }
    case "circuit": g.strokeStyle = c[1]; for (let i = 0; i < 60; i++) { let x = Math.round(R() * 32) * S / 32, y = Math.round(R() * 32) * S / 32; const pts = [[x, y]]; for (let k = 0; k < 4; k++) { if (R() < 0.5) x += (R() < 0.5 ? -1 : 1) * S / 16; else y += (R() < 0.5 ? -1 : 1) * S / 16; pts.push([x, y]); }
        for (const ctx of [g, glow].filter(Boolean)) { ctx.strokeStyle = c[2]; ctx.lineWidth = S / 300; ctx.beginPath(); pts.forEach(([px, py], j) => j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.stroke(); ctx.fillStyle = c[2]; ctx.beginPath(); ctx.arc(x, y, S / 220, 0, 7); ctx.fill(); } }
      break;
    case "feathers": { const gr = g.createLinearGradient(0, S, 0, 0); gr.addColorStop(0, c[2]); gr.addColorStop(0.5, c[1]); gr.addColorStop(1, c[0]); g.fillStyle = gr; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 160; i++) { const x = R() * S, y = R() * S; g.strokeStyle = `rgba(80,10,0,0.35)`; g.lineWidth = S / 400; g.beginPath(); g.ellipse(x, y, S / 60, S / 25, R() * 0.5 - 0.25, 0, 7); g.stroke(); }
      if (glow) { glow.fillStyle = "rgba(255,140,40,0.35)"; glow.fillRect(0, S * 0.6, S, S * 0.4); } break; }
    case "chrome": { const gr = g.createLinearGradient(0, 0, 0, S); for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, i % 2 ? c[0] : c[1]); g.fillStyle = gr; g.fillRect(0, 0, S, S); break; }
    case "plaid": { const n = 8, p = S / n; for (let i = 0; i < n; i++) { g.globalAlpha = 0.55; g.fillStyle = c[1]; g.fillRect(i * p + p * 0.3, 0, p * 0.4, S); g.fillRect(0, i * p + p * 0.3, S, p * 0.4); g.globalAlpha = 0.8; g.fillStyle = c[2]; g.fillRect(i * p + p * 0.48, 0, p * 0.05, S); g.fillRect(0, i * p + p * 0.48, S, p * 0.05); } g.globalAlpha = 1; break; }
    case "zigzag": { g.strokeStyle = c[1]; g.lineWidth = S / 26; for (let y = -S / 10; y < S * 1.1; y += S / 7) { g.beginPath(); for (let x = 0; x <= S; x += S / 10) g.lineTo(x, y + ((x / (S / 10)) % 2 ? S / 22 : -S / 22)); g.stroke(); } break; }
    case "waves": { const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]); g.fillStyle = gr; g.fillRect(0, 0, S, S); g.strokeStyle = c[2]; g.lineWidth = S / 90; g.globalAlpha = 0.7;
      for (let y = 0; y < S; y += S / 14) { g.beginPath(); for (let x = 0; x <= S; x += S / 64) g.lineTo(x, y + Math.sin(x / S * Math.PI * 6 + y) * S / 60); g.stroke(); } g.globalAlpha = 1; break; }
    case "marble": for (let i = 0; i < 26; i++) { let x = R() * S, y = R() * S; g.strokeStyle = c[1 + (i % 2)]; g.globalAlpha = 0.35 + R() * 0.4; g.lineWidth = S / 300 + R() * S / 150; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (R() - 0.3) * S / 7; y += (R() - 0.5) * S / 10; g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 1; break;
    case "glitchpat": for (let i = 0; i < 120; i++) { const y = R() * S, h = S / 200 + R() * S / 40, x = R() * S, w = S * (0.1 + R() * 0.6); g.fillStyle = R() < 0.6 ? c[1] : c[2]; g.globalAlpha = R() < 0.6 ? 0.9 : 0.6; g.fillRect(x, y, w, h);
        if (glow && R() < 0.35) { glow.fillStyle = c[2]; glow.fillRect(x, y, w, h); } } g.globalAlpha = 1; break;
    case "lightning": for (let i = 0; i < 22; i++) { let x = R() * S, y = 0; const pts = [[x, y]]; while (y < S) { x += (R() - 0.5) * S / 10; y += S / 16 + R() * S / 20; pts.push([x, y]); }
        for (const ctx of [g, glow].filter(Boolean)) { ctx.strokeStyle = c[2]; ctx.lineWidth = S / 160; ctx.beginPath(); pts.forEach(([px, py], j) => j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.stroke(); } } break;
    case "leopard": for (let i = 0; i < 120; i++) { const x = R() * S, y = R() * S, r = S * (0.012 + R() * 0.016); g.fillStyle = c[2]; g.beginPath(); g.arc(x, y, r * 0.9, 0, 7); g.fill(); g.strokeStyle = c[1]; g.lineWidth = r * 0.5; g.beginPath(); g.arc(x, y, r * 1.25, R() * 2, R() * 2 + 4); g.stroke(); } break;
    case "denim": for (let i = 0; i < 5000; i++) { g.fillStyle = R() < 0.5 ? c[1] : c[2]; g.globalAlpha = 0.25; g.fillRect(R() * S, R() * S, S / 128, S / 40); } g.globalAlpha = 1; g.strokeStyle = "#d8a040"; g.lineWidth = S / 300; g.setLineDash([S / 80, S / 120]); for (const y of [S * 0.3, S * 0.7]) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); } g.setLineDash([]); break;
    case "rainbow": { const gr = g.createLinearGradient(0, 0, 0, S); c.forEach((col, i) => gr.addColorStop(i / (c.length - 1), col)); g.fillStyle = gr; g.fillRect(0, 0, S, S); break; }
    case "graffiti": for (let i = 0; i < 40; i++) { g.strokeStyle = c[1 + Math.floor(R() * (c.length - 1))]; g.lineWidth = S / 60 + R() * S / 40; g.lineCap = "round"; let x = R() * S, y = R() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R() - 0.5) * S / 4; y += (R() - 0.5) * S / 4; g.quadraticCurveTo(x + (R() - 0.5) * S / 8, y + (R() - 0.5) * S / 8, x, y); } g.stroke();
        if (R() < 0.3) { g.fillStyle = c[1 + Math.floor(R() * (c.length - 1))]; for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(x + (R() - 0.5) * S / 12, y + (R() - 0.5) * S / 12, S / 300, 0, 7); g.fill(); } } } break;
    case "flowers": for (let i = 0; i < 45; i++) { const x = R() * S, y = R() * S, r = S * (0.02 + R() * 0.025), col = c[1 + Math.floor(R() * (c.length - 1))]; g.fillStyle = col; for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.8, r * 0.45, a, 0, 7); g.fill(); } g.fillStyle = "#ffe03a"; g.beginPath(); g.arc(x, y, r * 0.4, 0, 7); g.fill(); } break;
    case "hearts": for (let i = 0; i < 70; i++) { const x = R() * S, y = R() * S, r = S * (0.012 + R() * 0.018); g.fillStyle = c[1 + Math.floor(R() * (c.length - 1))]; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 2, y - r * 0.5, x - r * 0.6, y - r * 1.8, x, y - r * 0.6); g.bezierCurveTo(x + r * 0.6, y - r * 1.8, x + r * 2, y - r * 0.5, x, y + r); g.fill(); } break;
    case "honeycomb": { const r = S / 22, h = r * Math.sqrt(3); g.strokeStyle = c[2]; g.lineWidth = S / 220; for (let row = 0; row < S / h + 2; row++) for (let col = 0; col < S / (r * 1.5) + 2; col++) { const x = col * r * 1.5, y = row * h + (col % 2 ? h / 2 : 0); g.fillStyle = R() < 0.25 ? c[1] : c[0]; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95); } g.closePath(); g.fill(); g.stroke(); } break; }
    case "holo": { const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, c[0]); gr.addColorStop(0.5, c[1]); gr.addColorStop(1, c[0]); g.fillStyle = gr; g.fillRect(0, 0, S, S);
      for (const ctx of [g, glow].filter(Boolean)) { ctx.lineWidth = S / 260; for (let i = 0; i < 18; i++) { ctx.strokeStyle = i % 2 ? c[2] : c[3]; ctx.beginPath(); const y = i * S / 18 + S / 36; ctx.moveTo(0, y); for (let x = 0; x <= S; x += S / 16) ctx.lineTo(x, y + ((x / (S / 16)) % 2 ? S / 70 : 0)); ctx.stroke(); }
        for (let i = 0; i < 30; i++) { ctx.fillStyle = i % 2 ? c[2] : c[3]; const x = R() * S, y = R() * S; ctx.fillRect(x, y, S / 60, S / 60); } } break; }
    case "fur": for (let i = 0; i < 6000; i++) { g.strokeStyle = pick(); g.globalAlpha = 0.5; g.lineWidth = 1; const x = R() * S, y = R() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 4, y + 6 + R() * 8); g.stroke(); } g.globalAlpha = 1; break;
  }
}

// Un seul couple de textures par motif et par résolution. Seuls les motifs
// sans porteur sont évincés, dans l'ordre de leur dernière utilisation.
const texCache = new Map();
let cachedBytes = 0, budget = 16 * 1024 * 1024;
function trimSkins() {
  if (cachedBytes <= budget) return;
  for (const [key, item] of texCache) {
    if (item.refs) continue;
    texCache.delete(key); cachedBytes -= item.bytes;
    item.map.dispose(); item.emissiveMap?.dispose();
    if (cachedBytes <= budget) break;
  }
}
export function setSkinBudget(size) {
  const ram = navigator.deviceMemory || 4;
  const mib = size <= 128 ? 3 : size <= 256 ? 6 : ram <= 2 ? 8 : ram >= 8 ? 32 : 16;
  budget = mib * 1024 * 1024;
  trimSkins();
}
export function releaseSkinTextures(item) {
  if (item && --item.refs === 0) trimSkins();
}
/** Textures d'un skin : couleur (motif × détails d'origine) et éventuellement émission (parties lumineuses). */
export function skinTextures(sk, original, size = 512) {
  const key = sk.id + "|" + size;
  const hit = texCache.get(key);
  if (hit) {
    texCache.delete(key); texCache.set(key, hit);
    hit.refs++; return hit;
  }
  const cv = document.createElement("canvas"); cv.width = cv.height = size; const g = cv.getContext("2d");
  let gv = null, glow = null;
  if (sk.glow) { gv = document.createElement("canvas"); gv.width = gv.height = size; glow = gv.getContext("2d"); glow.fillStyle = "#000"; glow.fillRect(0, 0, size, size); }
  drawPattern(g, size, sk, glow);
  if (original) { // détails de la tenue d'origine (coutures, poches, ombres) conservés
    g.globalCompositeOperation = "multiply"; g.filter = "grayscale(1) brightness(1.35) contrast(1.1)";
    g.drawImage(original, 0, 0, size, size); g.filter = "none"; g.globalCompositeOperation = "source-over";
  }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4;
  let emissiveMap = null;
  if (gv) { emissiveMap = new THREE.CanvasTexture(gv); emissiveMap.colorSpace = THREE.SRGBColorSpace; emissiveMap.flipY = false; }
  const bytes = Math.ceil(size * size * 4 * (gv ? 2 : 1) * 4 / 3);
  const out = { map, emissiveMap, bytes, refs: 1 };
  texCache.set(key, out); cachedBytes += bytes; trimSkins();
  return out;
}

/** Petite vignette du motif (pour la grille des skins du lobby). */
const swatchCache = new Map();
export function skinSwatch(sk) {
  if (swatchCache.has(sk.id)) return swatchCache.get(sk.id);
  let url = "";
  if (sk.pat) { const cv = document.createElement("canvas"); cv.width = cv.height = 96; drawPattern(cv.getContext("2d"), 96, sk, null); url = cv.toDataURL(); }
  if (sk.season===1 && sk.cols?.length) {
    const canvas=document.createElement("canvas");canvas.width=canvas.height=96;
    const ctx=canvas.getContext("2d"),gradient=ctx.createLinearGradient(0,0,96,96);
    sk.cols.forEach((c,i)=>gradient.addColorStop(i/(sk.cols.length-1),c));
    ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);url=canvas.toDataURL();
  }
  swatchCache.set(sk.id, url); return url;
}

// ---------- Accessoires (repère de la tête : origine à l'os Head, +Y haut, +Z avant) ----------
const accMats = new Map();
function am(color, opts = {}) { const k = color + JSON.stringify(opts); if (!accMats.has(k)) accMats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts })); return accMats.get(k); }
function mesh(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; return m; }
export function buildAccessory(name, sk) {
  const key=[name,sk.accCol,sk.accMetal,sk.glow].join("|"), hit=cachedAccessory(key);
  if (hit) return hit;
  const col = sk.accCol || "#444", M = am(col, { metalness: sk.accMetal || 0, roughness: sk.accMetal ? 0.3 : 0.7 }), g = new THREE.Group();
  const glowM = am(sk.glow || col, { emissive: sk.glow || col, emissiveIntensity: 1.4 });
  let at = "head";
  switch (name) {
    case "cap": g.add(mesh(new THREE.SphereGeometry(0.158, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M, 0, 0.13, 0), mesh(new THREE.BoxGeometry(0.22, 0.015, 0.13), M, 0, 0.14, 0.18, -0.12)); break;
    case "capBack": g.add(mesh(new THREE.SphereGeometry(0.158, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M, 0, 0.13, 0), mesh(new THREE.BoxGeometry(0.22, 0.015, 0.13), M, 0, 0.14, -0.18, 0.12)); break;
    case "beanie": g.add(mesh(new THREE.SphereGeometry(0.158, 16, 10, 0, Math.PI * 2, 0, Math.PI / 1.8), M, 0, 0.1, 0), mesh(new THREE.TorusGeometry(0.152, 0.025, 6, 20), M, 0, 0.11, 0, Math.PI / 2)); break;
    case "helmet": g.add(mesh(new THREE.SphereGeometry(0.178, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M, 0, 0.1, 0), mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 20), M, 0, 0.1, 0)); break;
    case "bandana": g.add(mesh(new THREE.CylinderGeometry(0.125, 0.12, 0.09, 16, 1, true), am(col, { side: THREE.DoubleSide }), 0, 0.0, 0.03)); break;
    case "cowboy": g.add(mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 24), M, 0, 0.16, 0), mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.13, 16), M, 0, 0.23, 0), mesh(new THREE.TorusGeometry(0.125, 0.012, 6, 18), am("#2a1a0a"), 0, 0.18, 0, Math.PI / 2)); break;
    case "mohawk": for (let i = 0; i < 6; i++) g.add(mesh(new THREE.ConeGeometry(0.03, 0.13, 6), M, 0, 0.2 + Math.sin(i / 5 * Math.PI) * 0.03, 0.1 - i * 0.045, -0.2 + i * 0.08)); break;
    case "hood": { // drap de fantôme fermé (avant : un cône que le visage traversait), avec deux yeux noirs
      g.add(mesh(new THREE.CylinderGeometry(0.1, 0.31, 0.52, 20, 1, true), am(col, { side: THREE.DoubleSide, roughness: 0.9 }), 0, 0.13, 0.03), mesh(new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), am(col, { roughness: 0.9 }), 0, 0.39, 0.03));
      for (const x of [-0.055, 0.055]) g.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), am("#0a0a0a", { roughness: 0.4 }), x, 0.13, 0.26)); break; }
    case "gasmask": g.add(mesh(new THREE.BoxGeometry(0.16, 0.1, 0.06), M, 0, 0.0, 0.13), mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.06, 12), am("#555"), 0, -0.03, 0.18, Math.PI / 2), mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10), am("#555"), 0.08, -0.02, 0.15, Math.PI / 2, 0, 0.6), mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10), am("#555"), -0.08, -0.02, 0.15, Math.PI / 2, 0, -0.6)); break;
    case "ears": for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.045, 0.1, 4), M, s * 0.08, 0.21, 0.02, 0, 0, -s * 0.3)); break;
    case "furhat": { const fur = am(col, { roughness: 1 }), top = mesh(new THREE.SphereGeometry(0.165, 18, 12), fur, 0, 0.17, 0); top.scale.y = 0.62; g.add(top, mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 22), fur, 0, 0.12, 0, Math.PI / 2)); break; } // toque en fourrure arrondie (avant : un cylindre qui faisait « cube »)
    case "clownhat": g.add(mesh(new THREE.ConeGeometry(0.09, 0.24, 12), M, 0, 0.3, 0), mesh(new THREE.SphereGeometry(0.03, 8, 6), am("#f2c230"), 0, 0.43, 0)); break;
    case "nose": g.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), am("#e02020", { roughness: 0.3 }), 0, 0.03, 0.16)); break;
    case "toque": g.add(mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.16, 16), am("#ffffff", { roughness: 0.9 }), 0, 0.23, 0), mesh(new THREE.SphereGeometry(0.125, 14, 8), am("#ffffff", { roughness: 0.9 }), 0, 0.33, 0)); break;
    case "kabuto": g.add(mesh(new THREE.SphereGeometry(0.18, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M, 0, 0.09, 0), mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.05, 18, 1, true), am("#1a1a1a", { side: THREE.DoubleSide }), 0, 0.07, -0.02));
      for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.02, 0.18, 0.04), am("#c9a040", { metalness: 0.8, roughness: 0.3 }), s * 0.07, 0.3, 0.12, 0, 0, -s * 0.5)); break;
    case "visorBand": g.add(mesh(new THREE.BoxGeometry(0.27, 0.045, 0.03), glowM, 0, 0.07, 0.175)); break;
    case "horns": for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.035, 0.18, 8), M, s * 0.1, 0.22, 0.02, 0.2, 0, -s * 0.55)); break;
    case "icecrown": for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; g.add(mesh(new THREE.ConeGeometry(0.025, 0.1 + (i % 2) * 0.06, 5), am(col, { roughness: 0.15, metalness: 0.3, emissive: "#3a8ac0", emissiveIntensity: 0.4 }), Math.cos(a) * 0.11, 0.24, Math.sin(a) * 0.11)); } break;
    case "halo": g.add(mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 32), glowM, 0, 0.36, 0, Math.PI / 2)); break;
    case "knight": g.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 18), M, 0, 0.08, 0), mesh(new THREE.BoxGeometry(0.2, 0.02, 0.02), am("#111"), 0, 0.07, 0.16), mesh(new THREE.ConeGeometry(0.03, 0.12, 6), am("#c22", { roughness: 0.8 }), 0, 0.29, 0)); break;
    case "crown": g.add(mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.06, 16, 1, true), am(col, { metalness: 0.9, roughness: 0.25, side: THREE.DoubleSide }), 0, 0.2, 0));
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(mesh(new THREE.ConeGeometry(0.022, 0.07, 6), am(col, { metalness: 0.9, roughness: 0.25 }), Math.cos(a) * 0.125, 0.26, Math.sin(a) * 0.125)); g.add(mesh(new THREE.SphereGeometry(0.014, 6, 5), am("#e0283c", { roughness: 0.2 }), Math.cos(a) * 0.13, 0.21, Math.sin(a) * 0.13)); }
      break;
    case "antenna": g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), am("#444", { metalness: 0.8 }), 0.06, 0.3, -0.02), mesh(new THREE.SphereGeometry(0.025, 8, 6), glowM, 0.06, 0.41, -0.02)); break;
    case "flamecrown": for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(mesh(new THREE.ConeGeometry(0.03, 0.12 + (i % 2) * 0.05, 6), glowM, Math.cos(a) * 0.1, 0.25, Math.sin(a) * 0.1)); } break;
    case "viking": g.add(mesh(new THREE.SphereGeometry(0.18, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M, 0, 0.09, 0), mesh(new THREE.BoxGeometry(0.025, 0.09, 0.03), M, 0, 0.06, 0.16));
      for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.035, 0.2, 8), am("#efe6d0"), s * 0.17, 0.2, 0, 0, 0, -s * 1.0)); break;
    case "tricorn": g.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.025, 3), M, 0, 0.17, 0, 0, Math.PI), mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.1, 14), M, 0, 0.21, 0), mesh(new THREE.BoxGeometry(0.06, 0.04, 0.005), am("#eee"), 0, 0.22, 0.135)); break;
    case "eyepatch": g.add(mesh(new THREE.BoxGeometry(0.05, 0.04, 0.015), am("#111"), -0.045, 0.06, 0.145), mesh(new THREE.TorusGeometry(0.13, 0.004, 4, 24), am("#111"), 0, 0.06, 0, Math.PI / 2, 0, 0.15)); break;
    // ---- Saison 0 ----
    case "strawhat": { const st = am("#d8b860", { roughness: 0.95 }); g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.015, 24), st, 0, 0.15, 0), mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 16), st, 0, 0.21, 0), mesh(new THREE.TorusGeometry(0.135, 0.012, 6, 18), am("#8a2a1a"), 0, 0.17, 0, Math.PI / 2)); break; }
    case "safari": g.add(mesh(new THREE.SphereGeometry(0.17, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M, 0, 0.11, 0), mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.012, 24), M, 0, 0.12, 0), mesh(new THREE.TorusGeometry(0.168, 0.01, 6, 22), am("#6a4a2a"), 0, 0.13, 0, Math.PI / 2)); break;
    case "partyhat": { const ph = mesh(new THREE.ConeGeometry(0.08, 0.24, 14), M, 0.03, 0.3, 0, 0, 0, -0.15); g.add(ph, mesh(new THREE.SphereGeometry(0.03, 8, 6), am("#ffffff"), 0.05, 0.43, 0)); for (let i = 0; i < 3; i++) g.add(mesh(new THREE.TorusGeometry(0.06 - i * 0.015, 0.008, 4, 14), am("#ffffff"), 0.03 + i * 0.006, 0.24 + i * 0.05, 0, Math.PI / 2)); break; }
    case "antennae": for (const s of [-1, 1]) { g.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), M, s * 0.05, 0.27, 0.02, 0, 0, -s * 0.35), mesh(new THREE.SphereGeometry(0.025, 8, 6), M, s * 0.085, 0.36, 0.02)); } break;
    case "hockeymask": { const mm = am("#f4f4f0", { roughness: 0.4 }), mk = mesh(new THREE.SphereGeometry(0.15, 16, 12, -Math.PI / 2, Math.PI, 0.4, 1.6), mm, 0, 0.03, 0.02); mk.scale.set(1, 1.15, 1.05); g.add(mk);
      for (const [x, y] of [[-0.05, 0.07], [0.05, 0.07], [0, -0.02], [-0.04, -0.06], [0.04, -0.06], [0, 0.12]]) g.add(mesh(new THREE.CircleGeometry(0.012, 8), am("#1a1a1a"), x, y, 0.172)); g.add(mesh(new THREE.BoxGeometry(0.04, 0.008, 0.01), am("#c8202a"), -0.06, 0.1, 0.165, 0, 0, 0.5), mesh(new THREE.BoxGeometry(0.04, 0.008, 0.01), am("#c8202a"), 0.06, 0.1, 0.165, 0, 0, -0.5)); break; }
    case "aviator": g.add(mesh(new THREE.SphereGeometry(0.165, 16, 10, 0, Math.PI * 2, 0, Math.PI / 1.7), M, 0, 0.09, -0.01)); for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.05, 0.1, 0.12), M, s * 0.15, 0.0, 0.0), mesh(new THREE.TorusGeometry(0.032, 0.01, 6, 14), am("#8a6a3a", { metalness: 0.7 }), s * 0.05, 0.17, 0.13), mesh(new THREE.CircleGeometry(0.03, 12), am("#7ab8d8", { roughness: 0.05, metalness: 0.5 }), s * 0.05, 0.17, 0.138)); break;
    case "goggles": g.add(mesh(new THREE.TorusGeometry(0.152, 0.012, 6, 24), am("#1a1a1a"), 0, 0.07, 0, Math.PI / 2)); for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 14), M, s * 0.048, 0.07, 0.15, Math.PI / 2), mesh(new THREE.CircleGeometry(0.03, 14), am("#9fdcff", { roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.75 }), s * 0.048, 0.07, 0.166)); break;
    case "elfhat": { const e = mesh(new THREE.ConeGeometry(0.15, 0.36, 14), M, 0, 0.3, -0.04, -0.5); g.add(e, mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 20), am("#f4f4f0", { roughness: 1 }), 0, 0.13, 0, Math.PI / 2), mesh(new THREE.SphereGeometry(0.035, 10, 8), am("#f4f4f0", { roughness: 1 }), 0, 0.42, -0.22)); break; }
    case "headband": g.add(mesh(new THREE.TorusGeometry(0.148, 0.02, 6, 24), M, 0, 0.12, 0, Math.PI / 2 - 0.12), mesh(new THREE.BoxGeometry(0.03, 0.09, 0.02), M, -0.03, 0.08, -0.16, 0.3, 0, 0.3)); break;
    case "tophat": g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.015, 24), M, 0, 0.15, 0), mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 18), M, 0, 0.27, 0), mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.04, 18), am("#8a1a2a"), 0, 0.18, 0)); break;
    case "laurel": for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 1.6 + Math.PI * 1.2, lf = mesh(new THREE.SphereGeometry(0.03, 6, 4), am(sk.accCol || "#c8a040", { metalness: sk.accMetal || 0, roughness: 0.35 }), Math.cos(a) * 0.15, 0.12 + (i % 2) * 0.012, Math.sin(a) * 0.15); lf.scale.set(1, 0.35, 0.55); lf.rotation.y = -a; g.add(lf); } break;
    case "headphones": { const hp = am(sk.accCol || "#1a1a1a", { roughness: 0.4, metalness: 0.3 }); g.add(mesh(new THREE.TorusGeometry(0.165, 0.015, 6, 24, Math.PI), hp, 0, 0.06, 0, 0, Math.PI / 2)); for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 16), hp, s * 0.16, 0.04, 0.01, 0, 0, Math.PI / 2), mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.045, 16), sk.glow ? glowM : am("#333"), s * 0.165, 0.04, 0.01, 0, 0, Math.PI / 2)); break; }
    case "glasses": for (const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 16), am("#111"), s * 0.045, 0.06, 0.15), mesh(new THREE.CircleGeometry(0.03, 14), am("#bfe8ff", { transparent: true, opacity: 0.3, roughness: 0.05 }), s * 0.045, 0.06, 0.152)); g.add(mesh(new THREE.BoxGeometry(0.03, 0.005, 0.005), am("#111"), 0, 0.065, 0.152)); break;
    case "sunglasses": { const lens = am("#0a0a0c", { roughness: 0.06, metalness: 0.7 }); for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.058, 0.03, 0.008), lens, s * 0.042, 0.065, 0.152)); g.add(mesh(new THREE.BoxGeometry(0.03, 0.008, 0.008), am("#111"), 0, 0.07, 0.152)); for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.006, 0.008, 0.13), am("#111"), s * 0.074, 0.07, 0.09)); break; }
    case "bunny": for (const s of [-1, 1]) { const ear = mesh(new THREE.CapsuleGeometry(0.035, 0.18, 4, 10), M, s * 0.06, 0.3, -0.02, 0, 0, -s * 0.18); ear.scale.z = 0.5; g.add(ear, mesh(new THREE.CapsuleGeometry(0.018, 0.14, 4, 8), am("#f08ab0"), s * 0.06, 0.3, 0.0, 0, 0, -s * 0.18)); } break;
    case "witch": { const wm = am("#1a1020", { roughness: 0.9 }), cone = mesh(new THREE.ConeGeometry(0.15, 0.4, 16), wm, 0, 0.34, -0.02, -0.18); g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.012, 24), wm, 0, 0.15, 0), cone, mesh(new THREE.TorusGeometry(0.148, 0.015, 6, 20), am("#8a3ad8"), 0, 0.17, 0, Math.PI / 2)); break; }
    case "santa": { const sm = am("#c8202a", { roughness: 0.9 }), wm = am("#f4f4f0", { roughness: 1 }); g.add(mesh(new THREE.ConeGeometry(0.16, 0.3, 16), sm, 0, 0.28, -0.05, -0.55), mesh(new THREE.TorusGeometry(0.155, 0.035, 8, 22), wm, 0, 0.13, 0, Math.PI / 2), mesh(new THREE.SphereGeometry(0.045, 10, 8), wm, 0, 0.34, -0.2)); break; }
    case "beard": { const bm = am("#f4f4f0", { roughness: 1 }), b = mesh(new THREE.SphereGeometry(0.12, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), bm, 0, 0.0, 0.07); b.scale.set(1, 1.3, 0.9); g.add(b, mesh(new THREE.TorusGeometry(0.04, 0.018, 6, 12, Math.PI), bm, 0, 0.02, 0.15, 0, 0, Math.PI)); break; }
    case "antlers": for (const s of [-1, 1]) { const am2 = am(sk.accCol || "#c8a878"); g.add(mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.2, 6), am2, s * 0.09, 0.26, 0, 0, 0, -s * 0.4)); for (const [y, l] of [[0.3, 0.08], [0.24, 0.06]]) g.add(mesh(new THREE.CylinderGeometry(0.008, 0.01, l, 5), am2, s * (0.13 + (0.3 - y)), y + 0.03, 0.02, 0, 0, -s * 1.1)); } break;
    case "catears": for (const s of [-1, 1]) { g.add(mesh(new THREE.ConeGeometry(0.055, 0.1, 4), M, s * 0.09, 0.2, 0.02, 0, Math.PI / 4, -s * 0.25), mesh(new THREE.ConeGeometry(0.03, 0.06, 4), am("#f0a0b0"), s * 0.09, 0.195, 0.035, 0, Math.PI / 4, -s * 0.25)); } break;
    case "pompadour": { const h = mesh(new THREE.SphereGeometry(0.13, 14, 10), am("#1a1410", { roughness: 0.3 }), 0, 0.17, 0.06); h.scale.set(1, 0.55, 1.1); g.add(h); break; }
    case "propeller": g.add(mesh(new THREE.SphereGeometry(0.158, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), am("#3a8aff"), 0, 0.13, 0), mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), am("#888"), 0, 0.3, 0), mesh(new THREE.BoxGeometry(0.28, 0.006, 0.04), M, 0, 0.33, 0)); break;
    case "beret": { const bt = mesh(new THREE.SphereGeometry(0.17, 16, 10), M, 0.03, 0.15, -0.01); bt.scale.set(1, 0.32, 1); g.add(bt, mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 6), M, 0.03, 0.21, -0.01)); break; }
    case "crest": for (let i = 0; i < 5; i++) g.add(mesh(new THREE.BoxGeometry(0.02, 0.08 + (2 - Math.abs(i - 2)) * 0.035, 0.05), glowM, 0, 0.2 + (2 - Math.abs(i - 2)) * 0.015, 0.1 - i * 0.055)); break;
    case "backpack": at = "back"; g.add(mesh(new THREE.BoxGeometry(0.3, 0.36, 0.14), M, 0, 0, 0), mesh(new THREE.BoxGeometry(0.24, 0.12, 0.05), M, 0, -0.08, -0.09)); break;
    case "pauldrons": at = "chest"; for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.11, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M, s * 0.2, 0.08, 0, 0, 0, -s * 0.4)); break;
  }
  g.userData.at = at;
  return cacheAccessory(key,g);
}

// ---------- Modèles de personnage entièrement différents (formes fixées sur le squelette : mêmes animations, même hitbox) ----------
// Pour chaque modèle : forme de chaque segment du corps (box / cyl / sphere / ico), couleurs, extras.
const SEGS = [
  ["Hips", "Spine", "pelvis"], ["Spine", "Spine1", "belly"], ["Spine1", "Spine2", "belly"], ["Spine2", "Neck", "chest"], ["Neck", "Head", "neck"],
  ["LeftShoulder", "LeftArm", "shoulder"], ["RightShoulder", "RightArm", "shoulder"],
  ["LeftArm", "LeftForeArm", "upperArm"], ["RightArm", "RightForeArm", "upperArm"], ["LeftForeArm", "LeftHand", "foreArm"], ["RightForeArm", "RightHand", "foreArm"],
  ["LeftUpLeg", "LeftLeg", "thigh"], ["RightUpLeg", "RightLeg", "thigh"], ["LeftLeg", "LeftFoot", "shin"], ["RightLeg", "RightFoot", "shin"],
  ["LeftFoot", "LeftToeBase", "foot"], ["RightFoot", "RightToeBase", "foot"],
];
const J = (shape, a, b, col, extra = {}) => ({ shape, a, b, col, ...extra }); // a = largeur / rayon, b = profondeur / rayon de fin
export const MODELS = {
  mannequin: { pelvis: J("box", 0.32, 0.2, "#b9bcc0"), belly: J("cyl", 0.15, 0.14, "#b9bcc0"), chest: J("box", 0.38, 0.22, "#c4c7cb"), neck: J("cyl", 0.05, 0.05, "#a8abb0"),
    shoulder: J("sphere", 0.07, 0, "#a8abb0"), upperArm: J("cyl", 0.055, 0.05, "#b9bcc0"), foreArm: J("cyl", 0.048, 0.042, "#b9bcc0"), thigh: J("cyl", 0.08, 0.065, "#b9bcc0"), shin: J("cyl", 0.06, 0.05, "#b9bcc0"), foot: J("box", 0.1, 0.08, "#a8abb0"),
    head: J("sphere", 0.12, 0, "#c4c7cb", { oy: 0.1, sy: 1.15 }), hand: J("sphere", 0.05, 0, "#a8abb0"), joint: "#9a9da2", face: { skin: "#c4c7cb", eyes: "#3a3d42", brow: "#9a9da2", mouth: "#9a9da2" } },
  automate: { pelvis: J("box", 0.34, 0.22, "#6f7a84"), belly: J("box", 0.28, 0.2, "#4a535c"), chest: J("box", 0.44, 0.28, "#8a96a0"), neck: J("cyl", 0.04, 0.04, "#30363c"),
    shoulder: J("box", 0.12, 0.12, "#c84a2a"), upperArm: J("box", 0.1, 0.1, "#8a96a0"), foreArm: J("box", 0.09, 0.09, "#6f7a84"), thigh: J("box", 0.13, 0.13, "#8a96a0"), shin: J("box", 0.11, 0.11, "#6f7a84"), foot: J("box", 0.13, 0.1, "#30363c"),
    head: J("box", 0.24, 0.24, "#8a96a0", { oy: 0.12, h: 0.24 }), hand: J("box", 0.09, 0.06, "#30363c"), eyes: "#ff5a2a", metal: 0.6 },
  golem: { pelvis: J("ico", 0.2, 0, "#7a6e60"), belly: J("ico", 0.2, 0, "#857868"), chest: J("ico", 0.27, 0, "#8f8270"), neck: J("ico", 0.08, 0, "#6e6356"),
    shoulder: J("ico", 0.13, 0, "#6e6356"), upperArm: J("ico", 0.1, 0, "#7a6e60"), foreArm: J("ico", 0.1, 0, "#857868"), thigh: J("ico", 0.12, 0, "#7a6e60"), shin: J("ico", 0.1, 0, "#857868"), foot: J("ico", 0.09, 0, "#6e6356"),
    head: J("ico", 0.15, 0, "#8f8270", { oy: 0.1 }), hand: J("ico", 0.08, 0, "#6e6356"), eyes: "#8aff6a" },
  astronaute: { pelvis: J("box", 0.36, 0.25, "#eceeef"), belly: J("cyl", 0.17, 0.16, "#eceeef"), chest: J("box", 0.44, 0.28, "#f4f5f6"), neck: J("cyl", 0.08, 0.08, "#c8ccd0"),
    shoulder: J("sphere", 0.09, 0, "#eceeef"), upperArm: J("cyl", 0.075, 0.07, "#eceeef"), foreArm: J("cyl", 0.07, 0.065, "#eceeef"), thigh: J("cyl", 0.1, 0.085, "#eceeef"), shin: J("cyl", 0.085, 0.08, "#eceeef"), foot: J("box", 0.13, 0.11, "#8a9096"),
    head: J("sphere", 0.17, 0, "#f4f5f6", { oy: 0.1 }), hand: J("sphere", 0.065, 0, "#c8ccd0"), visor: "#e8b84a", pack: "#dcdfe2" },
  epouvantail: { pelvis: J("box", 0.32, 0.2, "#5a4a8a"), belly: J("box", 0.32, 0.2, "#8a6a3a"), chest: J("box", 0.4, 0.22, "#8a6a3a"), neck: J("cyl", 0.04, 0.04, "#c9a648"),
    shoulder: J("sphere", 0.06, 0, "#8a6a3a"), upperArm: J("cyl", 0.05, 0.06, "#8a6a3a"), foreArm: J("cyl", 0.05, 0.06, "#8a6a3a"), thigh: J("cyl", 0.07, 0.07, "#5a4a8a"), shin: J("cyl", 0.06, 0.07, "#5a4a8a"), foot: J("box", 0.1, 0.08, "#3a2a1a"),
    head: J("sphere", 0.16, 0, "#e8892a", { oy: 0.1, sy: 0.85 }), hand: J("sphere", 0.05, 0, "#c9a648"), pumpkin: true },
  pixel: { pelvis: J("box", 0.32, 0.2, "#2a6ad8"), belly: J("box", 0.32, 0.2, "#3ad87a"), chest: J("box", 0.4, 0.24, "#3ad87a"), neck: J("box", 0.1, 0.1, "#f0c8a0"),
    shoulder: J("box", 0.1, 0.1, "#3ad87a"), upperArm: J("box", 0.1, 0.1, "#3ad87a"), foreArm: J("box", 0.09, 0.09, "#f0c8a0"), thigh: J("box", 0.13, 0.13, "#2a6ad8"), shin: J("box", 0.12, 0.12, "#2a6ad8"), foot: J("box", 0.13, 0.1, "#5a3a22"),
    head: J("box", 0.26, 0.26, "#f0c8a0", { oy: 0.13, h: 0.26 }), hand: J("box", 0.09, 0.09, "#f0c8a0"), hair: "#5a3a22", face: { skin: "#f0c8a0", brow: "#5a3a22", ears: false } },
  scaphandrier: { pelvis: J("box", 0.36, 0.24, "#6b5434"), belly: J("cyl", 0.17, 0.17, "#6b5434"), chest: J("box", 0.44, 0.28, "#7a6040"), neck: J("cyl", 0.1, 0.1, "#b8862a"),
    shoulder: J("sphere", 0.09, 0, "#7a6040"), upperArm: J("cyl", 0.08, 0.075, "#6b5434"), foreArm: J("cyl", 0.075, 0.07, "#6b5434"), thigh: J("cyl", 0.1, 0.09, "#6b5434"), shin: J("cyl", 0.09, 0.09, "#6b5434"), foot: J("box", 0.14, 0.12, "#3a3a3a"),
    head: J("sphere", 0.19, 0, "#c9973a", { oy: 0.1 }), hand: J("sphere", 0.065, 0, "#3a3a3a"), portholes: true, metal: 0.7 },
  nounours: { pelvis: J("sphere", 0.2, 0, "#8a5a32"), belly: J("sphere", 0.21, 0, "#c99a6a"), chest: J("sphere", 0.23, 0, "#8a5a32"), neck: J("sphere", 0.08, 0, "#8a5a32"),
    shoulder: J("sphere", 0.08, 0, "#8a5a32"), upperArm: J("cyl", 0.075, 0.07, "#8a5a32"), foreArm: J("cyl", 0.07, 0.07, "#8a5a32"), thigh: J("cyl", 0.1, 0.09, "#8a5a32"), shin: J("cyl", 0.09, 0.09, "#8a5a32"), foot: J("sphere", 0.08, 0, "#c99a6a"),
    head: J("sphere", 0.17, 0, "#8a5a32", { oy: 0.1 }), hand: J("sphere", 0.07, 0, "#c99a6a"), ears: "#8a5a32", rough: 1, face: { skin: "#8a5a32", eyes: "#111111", brow: "#5a3a20", mouth: "#3a2010", ears: false } },
  bonhomme: { pelvis: J("sphere", 0.24, 0, "#f4f8fc"), belly: J("sphere", 0.2, 0, "#f4f8fc"), chest: J("sphere", 0.2, 0, "#f4f8fc"), neck: J("sphere", 0.08, 0, "#d83a3a"),
    shoulder: J("sphere", 0.05, 0, "#f4f8fc"), upperArm: J("cyl", 0.03, 0.025, "#6b4426"), foreArm: J("cyl", 0.025, 0.02, "#6b4426"), thigh: J("cyl", 0.1, 0.09, "#f4f8fc"), shin: J("cyl", 0.09, 0.09, "#f4f8fc"), foot: J("sphere", 0.07, 0, "#e8eef4"),
    head: J("sphere", 0.15, 0, "#f4f8fc", { oy: 0.1 }), hand: J("sphere", 0.035, 0, "#6b4426"), carrot: true },
  alien: { pelvis: J("box", 0.26, 0.18, "#5ab85a"), belly: J("cyl", 0.11, 0.1, "#5ab85a"), chest: J("box", 0.32, 0.2, "#62c462"), neck: J("cyl", 0.04, 0.035, "#5ab85a"),
    shoulder: J("sphere", 0.05, 0, "#5ab85a"), upperArm: J("cyl", 0.045, 0.04, "#5ab85a"), foreArm: J("cyl", 0.04, 0.035, "#5ab85a"), thigh: J("cyl", 0.065, 0.055, "#5ab85a"), shin: J("cyl", 0.05, 0.045, "#5ab85a"), foot: J("box", 0.09, 0.07, "#3a8a3a"),
    head: J("sphere", 0.16, 0, "#6ad06a", { oy: 0.14, sy: 1.35 }), hand: J("sphere", 0.045, 0, "#5ab85a"), bigEyes: true },
  ninja: { pelvis: J("box", 0.32, 0.2, "#22283a"), belly: J("box", 0.3, 0.2, "#22283a"), chest: J("box", 0.4, 0.23, "#2a3248"), neck: J("cyl", 0.05, 0.05, "#22283a"),
    shoulder: J("sphere", 0.065, 0, "#2a3248"), upperArm: J("cyl", 0.055, 0.05, "#2a3248"), foreArm: J("cyl", 0.05, 0.045, "#22283a"), thigh: J("cyl", 0.08, 0.065, "#2a3248"), shin: J("cyl", 0.06, 0.055, "#22283a"), foot: J("box", 0.1, 0.08, "#1a1e2a"),
    head: J("sphere", 0.12, 0, "#2a3248", { oy: 0.1, sy: 1.1 }), hand: J("sphere", 0.05, 0, "#1a1e2a"), face:{eyes:"#464359",brow:"#0c111e",ears:false}, band: "#c82a2a" },
  tele: { pelvis: J("box", 0.32, 0.2, "#2a2d31"), belly: J("box", 0.28, 0.2, "#3a3d42"), chest: J("box", 0.4, 0.24, "#c8c4b8"), neck: J("cyl", 0.04, 0.04, "#2a2d31"),
    shoulder: J("box", 0.09, 0.09, "#2a2d31"), upperArm: J("cyl", 0.045, 0.04, "#c8c4b8"), foreArm: J("cyl", 0.04, 0.035, "#c8c4b8"), thigh: J("cyl", 0.07, 0.06, "#2a2d31"), shin: J("cyl", 0.055, 0.05, "#2a2d31"), foot: J("box", 0.1, 0.08, "#111111"),
    head: J("box", 0.34, 0.26, "#8a6a48", { oy: 0.12, h: 0.26 }), hand: J("box", 0.07, 0.05, "#2a2d31"), screen: "#5ae0ff", antenna: true },
  chevalier: { pelvis: J("box", 0.34, 0.22, "#8a9098"), belly: J("cyl", 0.16, 0.15, "#9aa1a8"), chest: J("box", 0.44, 0.27, "#b0b6bc"), neck: J("cyl", 0.07, 0.07, "#6a7078"),
    shoulder: J("sphere", 0.1, 0, "#b0b6bc"), upperArm: J("cyl", 0.065, 0.06, "#9aa1a8"), foreArm: J("cyl", 0.06, 0.055, "#9aa1a8"), thigh: J("cyl", 0.09, 0.075, "#9aa1a8"), shin: J("cyl", 0.075, 0.065, "#b0b6bc"), foot: J("box", 0.12, 0.1, "#6a7078"),
    head: J("cyl", 0.15, 0.14, "#b0b6bc", { oy: 0.1, h: 0.3 }), hand: J("box", 0.08, 0.07, "#6a7078"), slit: true, plume: "#c82a2a", metal: 0.85 },
  momie: { pelvis: J("cyl", 0.15, 0.14, "#d8ccb0"), belly: J("cyl", 0.14, 0.13, "#cfc2a4"), chest: J("cyl", 0.18, 0.15, "#d8ccb0"), neck: J("cyl", 0.05, 0.05, "#cfc2a4"),
    shoulder: J("sphere", 0.06, 0, "#d8ccb0"), upperArm: J("cyl", 0.05, 0.045, "#cfc2a4"), foreArm: J("cyl", 0.045, 0.04, "#d8ccb0"), thigh: J("cyl", 0.075, 0.06, "#cfc2a4"), shin: J("cyl", 0.055, 0.05, "#d8ccb0"), foot: J("box", 0.09, 0.07, "#b8ac90"),
    head: J("sphere", 0.13, 0, "#d8ccb0", { oy: 0.1, sy: 1.1 }), hand: J("sphere", 0.045, 0, "#cfc2a4"), wraps: "#b8ac90", rough: 1, face: { skin: "#d8ccb0", eyes: "#ffd040", brow: "#b8ac90", ears: false } },
  squelette: { pelvis: J("box", 0.26, 0.1, "#ece6d6"), belly: J("cyl", 0.03, 0.03, "#ece6d6"), chest: J("box", 0.3, 0.2, "#ece6d6"), neck: J("cyl", 0.025, 0.025, "#ece6d6"),
    shoulder: J("sphere", 0.045, 0, "#ece6d6"), upperArm: J("cyl", 0.022, 0.02, "#ece6d6"), foreArm: J("cyl", 0.02, 0.018, "#ece6d6"), thigh: J("cyl", 0.03, 0.025, "#ece6d6"), shin: J("cyl", 0.025, 0.022, "#ece6d6"), foot: J("box", 0.08, 0.04, "#ece6d6"),
    head: J("sphere", 0.12, 0, "#f4eedc", { oy: 0.1, sy: 1.1 }), hand: J("sphere", 0.035, 0, "#ece6d6"), sockets: true, joint: "#ece6d6", ribs: true },
  pompier: { pelvis: J("box", 0.34, 0.22, "#c8322a"), belly: J("cyl", 0.16, 0.15, "#d8d040"), chest: J("box", 0.42, 0.26, "#c8322a"), neck: J("cyl", 0.06, 0.06, "#e0b090"),
    shoulder: J("sphere", 0.08, 0, "#c8322a"), upperArm: J("cyl", 0.065, 0.06, "#c8322a"), foreArm: J("cyl", 0.06, 0.055, "#d8d040"), thigh: J("cyl", 0.085, 0.075, "#c8322a"), shin: J("cyl", 0.07, 0.065, "#d8d040"), foot: J("box", 0.12, 0.1, "#1a1a1a"),
    head: J("sphere", 0.12, 0, "#e0b090", { oy: 0.1 }), hand: J("box", 0.08, 0.07, "#1a1a1a"), helmet: "#e8c020", face: { skin: "#e0b090", brow: "#4a3020", mouth: "#8a3a2a" } },
  pingouin: { pelvis: J("sphere", 0.22, 0, "#16181c"), belly: J("sphere", 0.21, 0, "#f4f4f0"), chest: J("sphere", 0.22, 0, "#16181c"), neck: J("sphere", 0.1, 0, "#16181c"),
    shoulder: J("sphere", 0.06, 0, "#16181c"), upperArm: J("box", 0.04, 0.12, "#16181c"), foreArm: J("box", 0.035, 0.1, "#16181c"), thigh: J("cyl", 0.08, 0.07, "#16181c"), shin: J("cyl", 0.06, 0.05, "#16181c"), foot: J("box", 0.13, 0.05, "#f08a1a"),
    head: J("sphere", 0.14, 0, "#16181c", { oy: 0.1 }), hand: J("box", 0.04, 0.09, "#16181c"), beak: "#f08a1a", face: "#f4f4f0" },
  diable: { pelvis: J("box", 0.3, 0.2, "#8a1a1a"), belly: J("cyl", 0.14, 0.13, "#b82a22"), chest: J("box", 0.4, 0.24, "#b82a22"), neck: J("cyl", 0.05, 0.05, "#b82a22"),
    shoulder: J("sphere", 0.07, 0, "#b82a22"), upperArm: J("cyl", 0.055, 0.05, "#b82a22"), foreArm: J("cyl", 0.05, 0.045, "#b82a22"), thigh: J("cyl", 0.08, 0.065, "#8a1a1a"), shin: J("cyl", 0.06, 0.05, "#8a1a1a"), foot: J("box", 0.1, 0.08, "#1a0a0a"),
    head: J("sphere", 0.13, 0, "#c8322a", { oy: 0.1, sy: 1.05 }), hand: J("sphere", 0.05, 0, "#8a1a1a"), horns: "#1a1010", tail: true, face: { skin: "#c8322a", eyes: "#ffd040", brow: "#1a0a0a", angry: 0.45, ears: false } },
  zombie: { pelvis: J("box", 0.32, 0.2, "#3a4a6a"), belly: J("box", 0.3, 0.2, "#6a8a5a"), chest: J("box", 0.4, 0.23, "#7a5a4a"), neck: J("cyl", 0.05, 0.05, "#7aa06a"),
    shoulder: J("sphere", 0.065, 0, "#7a5a4a"), upperArm: J("cyl", 0.055, 0.05, "#7aa06a"), foreArm: J("cyl", 0.05, 0.045, "#7aa06a"), thigh: J("cyl", 0.08, 0.065, "#3a4a6a"), shin: J("cyl", 0.06, 0.055, "#7aa06a"), foot: J("box", 0.1, 0.08, "#2a2a2a"),
    head: J("sphere", 0.125, 0, "#7aa06a", { oy: 0.1, sy: 1.1 }), hand: J("sphere", 0.05, 0, "#7aa06a"), rough: 1, face: { skin: "#7aa06a", eyes: "#c8d070", brow: "#2a3a2a", mouth: "#3a1a1a", hair: "#3a3a2a" } },
  // Revenant (récompense du niveau 5 de la Décharge) : mort-vivant décharné, haillons sombres, os apparents, yeux verts
  revenant: { pelvis: J("box", 0.31, 0.2, "#24201a"), belly: J("box", 0.26, 0.17, "#6a7a5a"), chest: J("box", 0.39, 0.22, "#2e2820"), neck: J("cyl", 0.042, 0.042, "#8a9a78"),
    shoulder: J("sphere", 0.065, 0, "#d8d0b8"), upperArm: J("cyl", 0.048, 0.043, "#3a3228"), foreArm: J("cyl", 0.042, 0.036, "#d8d0b8"), thigh: J("cyl", 0.072, 0.058, "#24201a"), shin: J("cyl", 0.05, 0.042, "#8a9a78"), foot: J("box", 0.1, 0.08, "#141210"),
    head: J("sphere", 0.12, 0, "#a3ab8e", { oy: 0.1, sy: 1.12 }), hand: J("sphere", 0.048, 0, "#d8d0b8"), joint: "#c8c0a8", rough: 1, eyes: "#7aff3a",
    face: { skin: "#a3ab8e", eyes: "#7aff3a", brow: "#141410", mouth: "#2a0806", hair: "#1a1814", angry: 0.4 } },
  ogre: { pelvis: J("box", 0.42, 0.28, "#5a3a22"), belly: J("sphere", 0.27, 0, "#7a8aa0"), chest: J("box", 0.5, 0.3, "#6a4a2a"), neck: J("cyl", 0.09, 0.09, "#7a8aa0"),
    shoulder: J("sphere", 0.1, 0, "#7a8aa0"), upperArm: J("cyl", 0.085, 0.08, "#e8dcc0"), foreArm: J("cyl", 0.08, 0.075, "#7a8aa0"), thigh: J("cyl", 0.1, 0.09, "#5a3a22"), shin: J("cyl", 0.085, 0.08, "#5a3a22"), foot: J("box", 0.13, 0.1, "#3a2a1a"),
    head: J("sphere", 0.15, 0, "#7a8aa0", { oy: 0.1, sy: 1.05 }), hand: J("sphere", 0.075, 0, "#7a8aa0"), tusks: "#f0ead8", face: { skin: "#7a8aa0", eyes: "#3a2a10", brow: "#3a4a1a", mouth: "#4a2a1a", ears: false } },
  plombier: { pelvis: J("box", 0.34, 0.22, "#5a4632"), belly: J("box", 0.32, 0.22, "#5a4632"), chest: J("box", 0.42, 0.26, "#2e9a3a"), neck: J("cyl", 0.055, 0.055, "#f0c8a0"),
    shoulder: J("sphere", 0.075, 0, "#2e9a3a"), upperArm: J("cyl", 0.06, 0.055, "#2e9a3a"), foreArm: J("cyl", 0.055, 0.05, "#2e9a3a"), thigh: J("cyl", 0.085, 0.07, "#5a4632"), shin: J("cyl", 0.07, 0.06, "#5a4632"), foot: J("box", 0.12, 0.1, "#5a3a22"),
    head: J("sphere", 0.13, 0, "#f0c8a0", { oy: 0.1 }), hand: J("sphere", 0.06, 0, "#f0c8a0"), cap: "#2e9a3a", stubble: "#3a2010", capPlain: true, straps: "#5a4632", face: { skin: "#f0c8a0", eyes: "#2a4a8a", brow: "#3a2010", mouth: "#8a3a2a" } },
  streameur: { pelvis: J("box", 0.32, 0.2, "#2a3040"), belly: J("box", 0.3, 0.2, "#1a1a1c"), chest: J("box", 0.4, 0.24, "#1a1a1c"), neck: J("cyl", 0.055, 0.055, "#c89870"),
    shoulder: J("sphere", 0.07, 0, "#1a1a1c"), upperArm: J("cyl", 0.055, 0.05, "#c89870"), foreArm: J("cyl", 0.05, 0.045, "#c89870"), thigh: J("cyl", 0.08, 0.065, "#2a3040"), shin: J("cyl", 0.065, 0.055, "#2a3040"), foot: J("box", 0.11, 0.08, "#e8e8e8"),
    head: J("sphere", 0.125, 0, "#c89870", { oy: 0.1, sy: 1.08 }), hand: J("sphere", 0.05, 0, "#c89870"), headset: "#202024", chain: "#d8d8dc", stubble: "#3a2a20", face: { skin: "#c89870", eyes: "#3a2210", brow: "#1a1210", mouth: "#7a4a3a", hair: "#1a1210" } },
  // Louis (avec son accord) : cinq tenues. Cheveux châtains en mèche, lunettes fines, petite barbe.
  cyborg: { pelvis: J("box", 0.33, 0.21, "#3a3e46"), belly: J("cyl", 0.15, 0.14, "#8a96a0"), chest: J("box", 0.43, 0.26, "#c8ccd2"), neck: J("cyl", 0.05, 0.05, "#3a3e46"),
    shoulder: J("sphere", 0.085, 0, "#8a96a0"), upperArm: J("cyl", 0.058, 0.052, "#c8ccd2"), foreArm: J("cyl", 0.06, 0.055, "#3a3e46"), thigh: J("cyl", 0.085, 0.07, "#c8ccd2"), shin: J("cyl", 0.07, 0.06, "#3a3e46"), foot: J("box", 0.12, 0.09, "#1a1c20"),
    head: J("sphere", 0.125, 0, "#d8b898", { oy: 0.1, sy: 1.05 }), hand: J("sphere", 0.052, 0, "#8a96a0"), joint: "#2a2d33", cyberEye: "#ff2a2a", metal: 0.6, face: { skin: "#d8b898", eyes: "#2a4a6a", brow: "#2a2a2a", mouth: "#7a4a3a", hair: "#1a1a1a" } },
  viking: { pelvis: J("box", 0.36, 0.23, "#5a3a22"), belly: J("cyl", 0.17, 0.16, "#7a5a3a"), chest: J("box", 0.46, 0.28, "#8a8a80"), neck: J("cyl", 0.07, 0.07, "#e8c2a4"),
    shoulder: J("sphere", 0.1, 0, "#6a4a2a"), upperArm: J("cyl", 0.07, 0.065, "#e8c2a4"), foreArm: J("cyl", 0.065, 0.06, "#7a5a3a"), thigh: J("cyl", 0.095, 0.08, "#5a3a22"), shin: J("cyl", 0.08, 0.07, "#7a5a3a"), foot: J("box", 0.13, 0.1, "#3a2a1a"),
    head: J("sphere", 0.13, 0, "#e8c2a4", { oy: 0.1 }), hand: J("sphere", 0.06, 0, "#e8c2a4"), helmet: "#9aa1a8", horns: "#f0e8d8", beard: "#c87a2a", face: { skin: "#e8c2a4", eyes: "#3a6a9a", brow: "#c87a2a", mouth: "#8a3a2a", ears: false } },
  gentleman: { pelvis: J("box", 0.32, 0.21, "#1a1a20"), belly: J("box", 0.31, 0.21, "#e8e8e8"), chest: J("box", 0.42, 0.25, "#1a1a20"), neck: J("cyl", 0.05, 0.05, "#f0f0f0"),
    shoulder: J("sphere", 0.075, 0, "#1a1a20"), upperArm: J("cyl", 0.058, 0.053, "#1a1a20"), foreArm: J("cyl", 0.053, 0.048, "#1a1a20"), thigh: J("cyl", 0.08, 0.068, "#1a1a20"), shin: J("cyl", 0.066, 0.058, "#1a1a20"), foot: J("box", 0.11, 0.075, "#0a0a0a"),
    head: J("sphere", 0.122, 0, "#f0d0b0", { oy: 0.1, sy: 1.05 }), hand: J("sphere", 0.05, 0, "#f4f4f4"), tophat: "#141414", monocle: "#d8b040", mustache: "#4a3020", face: { skin: "#f0d0b0", eyes: "#3a3a3a", brow: "#4a3020", mouth: "#9a5a4a" } },
  pharaon: { pelvis: J("box", 0.33, 0.22, "#f0e8c8"), belly: J("cyl", 0.15, 0.14, "#c89a5a"), chest: J("box", 0.42, 0.25, "#c89a5a"), neck: J("cyl", 0.06, 0.06, "#e8b020"),
    shoulder: J("sphere", 0.08, 0, "#2a5aa8"), upperArm: J("cyl", 0.055, 0.05, "#c89a5a"), foreArm: J("cyl", 0.05, 0.045, "#e8b020"), thigh: J("cyl", 0.08, 0.068, "#f0e8c8"), shin: J("cyl", 0.065, 0.055, "#c89a5a"), foot: J("box", 0.11, 0.07, "#e8b020"),
    head: J("sphere", 0.125, 0, "#c89a5a", { oy: 0.1, sy: 1.05 }), hand: J("sphere", 0.05, 0, "#c89a5a"), nemes: ["#e8b020", "#2a5aa8"], metal: 0.3, face: { skin: "#c89a5a", eyes: "#141414", brow: "#141414", mouth: "#6a3a2a", ears: false } },
  hotdog: { pelvis: J("sphere", 0.22, 0, "#d8a050"), belly: J("sphere", 0.23, 0, "#c8402a"), chest: J("sphere", 0.24, 0, "#c8402a"), neck: J("sphere", 0.12, 0, "#c8402a"),
    shoulder: J("sphere", 0.07, 0, "#d8a050"), upperArm: J("cyl", 0.06, 0.055, "#f0d0b0"), foreArm: J("cyl", 0.055, 0.05, "#f0d0b0"), thigh: J("cyl", 0.08, 0.07, "#2a3a6a"), shin: J("cyl", 0.065, 0.06, "#2a3a6a"), foot: J("box", 0.11, 0.08, "#e8e8e8"),
    head: J("sphere", 0.14, 0, "#c8402a", { oy: 0.12, sy: 1.5 }), hand: J("sphere", 0.05, 0, "#f0d0b0"), bun: "#d8a050", mustard: "#f0d020", face: { skin: "#f0d0b0", eyes: "#141414", brow: "#5a2a1a", mouth: "#5a1a10", ears: false } },
  louis: { pelvis: J("box", 0.33, 0.21, "#2a3346"), belly: J("box", 0.32, 0.21, "#141414"), chest: J("box", 0.42, 0.25, "#141414"), neck: J("cyl", 0.055, 0.055, "#e8c2a4"),
    shoulder: J("sphere", 0.075, 0, "#141414"), upperArm: J("cyl", 0.06, 0.055, "#141414"), foreArm: J("cyl", 0.055, 0.05, "#141414"), thigh: J("cyl", 0.085, 0.07, "#2a3346"), shin: J("cyl", 0.07, 0.06, "#2a3346"), foot: J("box", 0.11, 0.08, "#e8e8e8"),
    head: J("sphere", 0.125, 0, "#e8c2a4", { oy: 0.1, sy: 1.06 }), hand: J("sphere", 0.05, 0, "#e8c2a4"), glasses: "#2a2a2a", fringe: "#5a3a22", zip: "#e8e8e8", fanny: ["#141414", "#e8d020"], stubble: "#5a3a22",
    face: { skin: "#e8c2a4", eyes: "#4a6a8a", brow: "#4a2e1a", mouth: "#9a5a4a", hair: "#5a3a22" } },
  louis_pull: { pelvis: J("box", 0.33, 0.21, "#335675"), belly: J("box", 0.32, 0.21, "#c82032"), chest: J("box", 0.42, 0.25, "#c82032"), neck: J("cyl", 0.055, 0.055, "#e8c2a4"),
    shoulder: J("sphere", 0.075, 0, "#c82032"), upperArm: J("cyl", 0.06, 0.055, "#c82032"), foreArm: J("cyl", 0.055, 0.05, "#c82032"), thigh: J("cyl", 0.085, 0.07, "#335675"), shin: J("cyl", 0.07, 0.06, "#335675"), foot: J("box", 0.11, 0.08, "#e8e8e8"),
    head: J("sphere", 0.125, 0, "#e8c2a4", { oy: 0.1, sy: 1.06 }), hand: J("sphere", 0.05, 0, "#e8c2a4"), glasses: "#2a2a2a", fringe: "#5a3a22", xmasKnit: true, stubble: "#5a3a22",
    face: { skin: "#e8c2a4", eyes: "#4a6a8a", brow: "#4a2e1a", mouth: "#9a5a4a", hair: "#5a3a22" } },
  louis_chantier: { pelvis: J("box", 0.34, 0.22, "#2a3040"), belly: J("box", 0.33, 0.22, "#ffd21a"), chest: J("box", 0.43, 0.26, "#ffd21a"), neck: J("cyl", 0.055, 0.055, "#e8c2a4"),
    shoulder: J("sphere", 0.075, 0, "#3a3e46"), upperArm: J("cyl", 0.06, 0.055, "#3a3e46"), foreArm: J("cyl", 0.055, 0.05, "#3a3e46"), thigh: J("cyl", 0.095, 0.08, "#2a3040"), shin: J("cyl", 0.08, 0.07, "#2a3040"), foot: J("box", 0.13, 0.1, "#6a4a2a"),
    head: J("sphere", 0.125, 0, "#e8c2a4", { oy: 0.1, sy: 1.06 }), hand: J("sphere", 0.055, 0, "#d8a040"), glasses: "#2a2a2a", helmet: "#f4f4f0", hivis: "#c8ccd0", toolbelt: "#5a3a1a", kneepads: "#1a1a1a", stubble: "#5a3a22",
    face: { skin: "#e8c2a4", eyes: "#4a6a8a", brow: "#4a2e1a", mouth: "#9a5a4a" } },
  louis_pixlow: { pelvis: J("box", 0.33, 0.21, "#2a3346"), belly: J("box", 0.32, 0.21, "#2ec4b0"), chest: J("box", 0.42, 0.25, "#2ec4b0"), neck: J("cyl", 0.055, 0.055, "#e8c2a4"),
    shoulder: J("sphere", 0.075, 0, "#2ec4b0"), upperArm: J("cyl", 0.06, 0.055, "#2ec4b0"), foreArm: J("cyl", 0.052, 0.048, "#e8c2a4"), thigh: J("cyl", 0.085, 0.07, "#2a3346"), shin: J("cyl", 0.07, 0.06, "#2a3346"), foot: J("box", 0.11, 0.08, "#1a1a1a"),
    head: J("sphere", 0.125, 0, "#e8c2a4", { oy: 0.1, sy: 1.06 }), hand: J("sphere", 0.05, 0, "#e8c2a4"), glasses: "#7a5a8a", headset: "#141414", headsetAccent: "#d82a2a", fringe: "#5a3a22",
    face: { skin: "#e8c2a4", eyes: "#4a6a8a", brow: "#4a2e1a", mouth: "#9a5a4a", hair: "#5a3a22" } },
  louis_noel: { pelvis: J("box", 0.34, 0.22, "#b81c26"), belly: J("box", 0.34, 0.23, "#c8202a"), chest: J("box", 0.44, 0.27, "#c8202a"), neck: J("cyl", 0.055, 0.055, "#e8c2a4"),
    shoulder: J("sphere", 0.08, 0, "#c8202a"), upperArm: J("cyl", 0.068, 0.062, "#c8202a"), foreArm: J("cyl", 0.062, 0.058, "#c8202a"), thigh: J("cyl", 0.09, 0.078, "#b81c26"), shin: J("cyl", 0.075, 0.07, "#1c1c1e"), foot: J("box", 0.12, 0.1, "#1c1c1e"),
    head: J("sphere", 0.125, 0, "#e8c2a4", { oy: 0.1, sy: 1.06 }), hand: J("sphere", 0.052, 0, "#f4f4f0"), glasses: "#2a2a2a", fringe: "#5a3a22", stubble: "#5a3a22", noel: "#f6f4ee",
    face: { skin: "#e8c2a4", eyes: "#4a6a8a", brow: "#4a2e1a", mouth: "#9a5a4a", hair: "#5a3a22" } },
  louis_burger: { pelvis: J("box", 0.33, 0.21, "#4a6a9a"), belly: J("box", 0.34, 0.22, "#3a2a1e"), chest: J("box", 0.45, 0.27, "#3a2a1e"), neck: J("cyl", 0.055, 0.055, "#e8c2a4"),
    shoulder: J("sphere", 0.08, 0, "#e8e4d4"), upperArm: J("cyl", 0.068, 0.062, "#e8e4d4"), foreArm: J("cyl", 0.062, 0.058, "#e8e4d4"), thigh: J("cyl", 0.088, 0.075, "#4a6a9a"), shin: J("cyl", 0.072, 0.065, "#4a6a9a"), foot: J("box", 0.11, 0.08, "#d8d8d8"),
    head: J("sphere", 0.125, 0, "#e8c2a4", { oy: 0.1, sy: 1.06 }), hand: J("sphere", 0.05, 0, "#e8c2a4"), glasses: "#2a2a2a", fringe: "#5a3a22", stubble: "#5a3a22", varsity: ["#e8e4d4", "#1a1a1a"], patches: ["#e8c020", "#2e8a3a", "#c82a2a", "#9a6a3a"],
    face: { skin: "#e8c2a4", eyes: "#4a6a8a", brow: "#4a2e1a", mouth: "#9a5a4a", hair: "#5a3a22" } },
};
// skins à modèle (le premier, Mannequin, est gratuit)
SKINS.push(
  { id: "mannequin", name: "Mannequin", rar: C.base, model: "mannequin", free: true },
  { id: "automate", name: "Automate", rar: C.medium, model: "automate" },
  { id: "golem", name: "Golem", rar: C.hard, model: "golem" },
  { id: "astronaute", name: "Astronaute", rar: C.medium, model: "astronaute" },
  { id: "epouvantail", name: "Épouvantail", rar: C.easy, model: "epouvantail" },
  { id: "pixel", name: "Pixel", rar: C.easy, model: "pixel" },
  { id: "scaphandrier", name: "Scaphandrier", rar: C.hard, model: "scaphandrier" },
  { id: "nounours", name: "Nounours", rar: C.medium, model: "nounours" },
  { id: "bonhomme", name: "Bonhomme de neige", rar: C.medium, model: "bonhomme" },
  { id: "alien", name: "Alien", rar: C.hard, model: "alien" },
  { id: "ninja", name: "Ninja", rar: C.epic, model: "ninja" },
  { id: "tele", name: "Télé", rar: C.easy, model: "tele" },
  { id: "chevalier", name: "Chevalier", rar: C.hard, model: "chevalier" },
  { id: "momie", name: "Momie", rar: C.medium, model: "momie" },
  { id: "squelette", name: "Squelette", rar: C.hard, model: "squelette" },
  { id: "pompier", name: "Pompier", rar: C.easy, model: "pompier" },
  { id: "pingouin", name: "Pingouin", rar: C.medium, model: "pingouin" },
  { id: "diable", name: "Diable", rar: C.epic, model: "diable" },
  { id: "zombie", name: "Zombie", rar: C.medium, model: "zombie" },
  { id: "revenant", name: "Revenant", rar: C.epic, model: "revenant", dch: true },
  { id: "ogre", name: "Ogre des marais", rar: C.hard, model: "ogre" },
  { id: "plombier", name: "Plombier vert", rar: C.medium, model: "plombier" },
  { id: "streameur", name: "Streameur", rar: C.easy, model: "streameur" },
  { id: "cyborg", name: "Cyborg", rar: C.epic, model: "cyborg", shop: true },
  { id: "viking", name: "Viking", rar: C.hard, model: "viking", shop: true },
  { id: "gentleman", name: "Gentleman", rar: C.hard, model: "gentleman", shop: true },
  { id: "pharaon", name: "Pharaon", rar: C.epic, model: "pharaon", shop: true },
  { id: "hotdog", name: "Hot-dog", rar: C.medium, model: "hotdog", shop: true },
  { id: "louis", name: "Louis", rar: C.epic, model: "louis", free: true },
  { id: "louis_chantier", name: "Louis - Chantier", rar: C.epic, model: "louis_chantier", variantOf: "louis", free: true },
  { id: "louis_pixlow", name: "Louis - Pixlow", rar: C.epic, model: "louis_pixlow", variantOf: "louis", free: true },
  { id: "louis_burger", name: "Louis - Burger", rar: C.epic, model: "louis_burger", variantOf: "louis", free: true },
  { id: "louis_pull", name: "Louis - Pull moche de Noël", rar: C.epic, model: "louis_pull", variantOf: "louis", free: true },
  { id: "louis_noel", name: "Louis - Père Noël", rar: C.epic, model: "louis_noel", variantOf: "louis", free: true, accUp: 0.111 },
);
// Saison 0 : skins de quêtes, de boutique et du passe de combat
SKINS.push(
  { id: "fermier", name: "Fermier", rar: C.easy, pat: "plaid", cols: ["#b02a2a", "#2a1a1a", "#e0c070"], acc: ["strawhat"], accCol: "#d8b860" },
  { id: "explorateur", name: "Explorateur", rar: C.easy, pat: "camo", cols: ["#b8a070", "#8a7650", "#d8c8a0", "#6a5a3a"], acc: ["safari"], accCol: "#d8c8a0" },
  { id: "bonbon", name: "Sucre d'orge", rar: C.easy, pat: "zigzag", cols: ["#f4f0ec", "#e0283c"], acc: ["partyhat"], accCol: "#e0283c" },
  { id: "abeille", name: "Abeille", rar: C.easy, pat: "stripes", cols: ["#f2c230", "#1a1a1a"], acc: ["antennae"], accCol: "#1a1a1a" },
  { id: "hockey", name: "Gardien", rar: C.medium, pat: "digital", cols: ["#c8d0d8", "#2a4a8a", "#e8e8e8", "#8a1a1a"], acc: ["hockeymask"], accCol: "#f4f4f0" },
  { id: "pilote", name: "Pilote", rar: C.medium, pat: "leather", cols: ["#6a4a2a", "#4a3018", "#a07a4a"], acc: ["aviator"], accCol: "#5a3a1e" },
  { id: "plongeur", name: "Plongeur", rar: C.medium, pat: "waves", cols: ["#0a3a6a", "#1a6ab8", "#7ad0ff"], acc: ["goggles"], accCol: "#ffcc30" },
  { id: "lutin", name: "Lutin", rar: C.medium, pat: "stripes", cols: ["#2a8a3a", "#c8202a"], acc: ["elfhat", "ears"], accCol: "#2a8a3a" },
  { id: "boxeur", name: "Boxeur", rar: C.medium, pat: "stripes", cols: ["#c82a2a", "#f4f4f4"], acc: ["headband"], accCol: "#c82a2a" },
  { id: "magicien", name: "Magicien", rar: C.hard, pat: "stars", cols: ["#1a1040", "#3a1a7a", "#ffe08a"], acc: ["tophat"], accCol: "#141414", glow: "#ffe08a" },
  { id: "marbre", name: "Statue", rar: C.hard, pat: "marble", cols: ["#ece8e0", "#b8b4ac", "#8a8680"], rough: 0.35, metal: 0.05, acc: ["laurel"], accCol: "#c8a040", accMetal: 0.8 },
  { id: "hacker", name: "Hacker", rar: C.hard, pat: "glitchpat", cols: ["#06080a", "#0a1a0a", "#3aff6a"], acc: ["headphones", "glasses"], accCol: "#1a1a1a", glow: "#3aff6a" },
  { id: "electrique", name: "Électrique", rar: C.epic, pat: "lightning", cols: ["#141828", "#2a3050", "#fff23a"], acc: ["mohawk"], accCol: "#fff23a", glow: "#fff23a" },
  { id: "glitch", name: "Glitch", rar: C.epic, pat: "glitchpat", cols: ["#0a0a14", "#1a0a2a", "#ff3ab8"], acc: ["visorBand"], accCol: "#3affea", glow: "#ff3ab8" },
  { id: "lapin", name: "Lapin rose", rar: C.medium, pat: "dots", cols: ["#f8c8d8", "#ffffff", "#f08ab0"], acc: ["bunny"], accCol: "#f8c8d8", shop: true },
  { id: "djneon", name: "DJ Néon", rar: C.hard, pat: "circuit", cols: ["#0a0a14", "#1a1a30", "#ff3ab8"], acc: ["headphones", "sunglasses"], accCol: "#ff3ab8", glow: "#ff3ab8", shop: true },
  { id: "sorciere", name: "Sorcière", rar: C.hard, pat: "noise", cols: ["#2a1a3a", "#4a2a6a", "#1a0a2a"], acc: ["witch"], accCol: "#1a1020", shop: true },
  { id: "perenoel", name: "Père Noël", rar: C.epic, pat: "fur", cols: ["#c8202a", "#a01820", "#e04040"], acc: ["santa", "beard"], accCol: "#c8202a", shop: true },
  { id: "renne", name: "Renne", rar: C.medium, pat: "fur", cols: ["#7a5232", "#5a3a20", "#9a7048"], acc: ["antlers", "nose"], accCol: "#c8a878", shop: true },
  { id: "leopard", name: "Léopard", rar: C.medium, pat: "leopard", cols: ["#e0b060", "#2a1a0a", "#8a5a20"], acc: ["catears"], accCol: "#e0b060", shop: true },
  { id: "rockabilly", name: "Rockabilly", rar: C.medium, pat: "denim", cols: ["#2a4a7a", "#1a3050", "#6a8ab0"], acc: ["sunglasses", "pompadour"], accCol: "#1a1a1a", shop: true },
  { id: "arcenciel", name: "Arc-en-ciel", rar: C.hard, pat: "rainbow", cols: ["#ff3a3a", "#ffb43a", "#fff03a", "#3aff6a", "#3ab4ff", "#a23aff"], acc: ["propeller"], accCol: "#ffe03a", shop: true },
  { id: "graffeur", name: "Graffeur", rar: C.medium, pat: "graffiti", cols: ["#2a2a2e", "#ff3a8a", "#3affea", "#ffe03a", "#8aff3a"], acc: ["beanie"], accCol: "#ff3a8a", shop: true },
  { id: "vacancier", name: "Vacancier", rar: C.easy, pat: "flowers", cols: ["#2ab8c8", "#ff6a3a", "#ffe03a", "#ffffff"], acc: ["strawhat", "sunglasses"], accCol: "#e8d090", shop: true },
  { id: "highlander", name: "Highlander", rar: C.medium, pat: "plaid", cols: ["#2a4a2a", "#1a2a5a", "#c8302a"], acc: ["beret"], accCol: "#1a2a5a", shop: true },
  { id: "romantique", name: "Romantique", rar: C.hard, pat: "hearts", cols: ["#f4d8e0", "#e0283c", "#ff8ab0"], acc: ["beret"], accCol: "#c8203a", shop: true },
  { id: "apiculteur", name: "Apiculteur", rar: C.easy, pat: "honeycomb", cols: ["#f0e8c8", "#e0b030", "#c88a10"], acc: ["safari"], accCol: "#f4f0e0", shop: true },
  { id: "reveur", name: "Rêveur", rar: C.easy, pat: "waves", cols: ["#c8e0ff", "#a0c8f8", "#ffffff"], acc: ["halo"], accCol: "#fff4c0", glow: "#fff4c0", shop: true },
  { id: "sentinelle", name: "Sentinelle", rar: C.super, pat: "holo", cols: ["#0a0f2a", "#1a2a6a", "#7af0ff", "#ff6ad5"], metal: 0.55, rough: 0.25, acc: ["visorBand", "pauldrons", "crest"], accCol: "#7af0ff", accMetal: 0.6, glow: "#7af0ff", pass: true },
);
Object.assign(MODELS,SUGAR_MODELS,ATELIER_MODELS,COUTURE_MODELS,DEFILE_MODELS,PARADE_MODELS,V3_MODELS,IDEES_MODELS,bonusModeles(SUGAR_MODELS));
SKINS.push(...SUGAR_SKINS,...ATELIER_SKINS,...COUTURE_SKINS,...DEFILE_SKINS,...PARADE_SKINS,...V3_SKINS,...IDEES_SKINS,...BONUS_SKINS);
for (const s of SKINS) SKIN_BY_ID[s.id] = s;
/** Styles disponibles pour chaque skin (id "skin~style"), débloqués en faisant des éliminations avec ce skin. */
export const SKIN_STYLES = STYLE_DATA.STYLES;
/** Nom affiché : « Louis - Père Noël », « Viking - Or », « Louis - Père Noël · Or ». */
export function skinFullName(id) {
  const s = SKIN_BY_ID[baseSkinId(id)] || SKINS[0], st = STYLE_DATA.BY_ID[skinStyleOf(id)];
  return st ? s.name + (s.variantOf ? " · " : " - ") + st.name : s.name;
}
export const baseSkinId = id => String(id || "default").split("~")[0];
export const skinStyleOf = id => String(id || "").split("~")[1] || null;

/** Construit le modèle sur les os du personnage. Renvoie les meshes ajoutés et leurs matières (propres au personnage, pour le flash). */
const MODEL_GEOS = new Map(); // modèle + squelette → géométries partagées
// Une tenue essayée pèse 1 à 4 Mo : au-delà de 48 gardées, celles que plus personne ne porte depuis le plus longtemps sont rendues.
const GARDES = 48; let horloge = 0;
const porte = (patron, bones) => { const m = makeOutfit(patron, bones); patron.portees = (patron.portees || 0) + 1; patron.vu = ++horloge; m.patron = patron; return m; };
export function rendModele(model) {
  const P = model?.patron; if (!P) return; model.patron = null; P.portees--; P.vu = ++horloge;
  while (MODEL_GEOS.size > GARDES) { let cle = null, vieux = Infinity; for (const [k, x] of MODEL_GEOS) if (!(x.portees > 0) && x.vu < vieux) { vieux = x.vu; cle = k; } if (!cle) return; for (const g of MODEL_GEOS.get(cle).groups) { g.geometry.dispose(); g.material.dispose(); } MODEL_GEOS.delete(cle); }
}
/** Diagnostic (essais) : tenues gardées en mémoire. */
export const tenuesGardees = () => MODEL_GEOS.size;
// os dont l'échelle et la longueur servent à construire les formes d'un modèle (clé du partage des géométries)
const SIG_SCALE = [...new Set([...SEGS.map(x => x[0]), "Head", "LeftHand", "RightHand", "Spine1", "Spine2", "Hips", "LeftLeg", "RightLeg", "LeftArm", "RightArm", "LeftForeArm", "RightForeArm"])];
const SIG_LEN = SEGS.map(x => x[1]);
export function buildModel(name, bones) {
  const t = MODELS[name]?.teinte; if (!t) return fabriqueModele(name, bones);
  poseTeinte(t); try { return fabriqueModele(name, bones); } finally { poseTeinte(null); }
}
function fabriqueModele(name, bones) {
  const M = MODELS[name]; if (!M) return null;
  const soft = isAtelier(name); if (soft) { fitSugar(name, bones); bones.Hips.updateMatrixWorld(true); }
  const old = soft && !M.sugar; // cheveux, cornes, bandages et tenue refaits dans oldBodies.js
  const mats = new Map(), meshes = [], nodes = []; let face = null;
  const mat = brut => { const col = teinte(brut); if (!mats.has(col)) mats.set(col, new THREE.MeshStandardMaterial({ color: col, roughness: M.rough ?? 0.6, metalness: old && M.face ? 0.05 : M.metal || 0.05 })); return mats.get(col); };
  const sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  // Géométries partagées par tous les personnages qui portent ce modèle (avant : chacun refaisait et renvoyait à la
  // carte graphique 90 à 165 tampons à son apparition, 2 à 18 ms). La clé reprend tout ce qui sert à les construire
  // (échelle et longueur de chaque os) : deux personnages ne partagent que des formes qui seraient identiques.
  // (seules les valeurs réellement utilisées : pas la position des hanches, qui bouge avec l'animation)
  const sig = [name];
  for (const k of SIG_SCALE) { const bn = bones[k]; if (bn) { bn.getWorldScale(sc); sig.push(Math.round(sc.x * 1e4)); } else sig.push("-"); }
  for (const k of SIG_LEN) { const bn = bones[k]; sig.push(bn ? Math.round(bn.position.length() * 1e4) : "-"); }
  const key=sig.join("|"), saved=MODEL_GEOS.get(key);
  if(saved)return porte(saved,bones);
  const addTo = (bone, geo, col, opts = {}) => {
    const g=typeof geo==="function" ? geo() : geo;
    const m = new THREE.Mesh(g, opts.material || mat(col)); m.castShadow = true;
    if (opts.pos) m.position.copy(opts.pos); if (opts.quat) m.quaternion.copy(opts.quat);
    bone.add(m); meshes.push(m); return m;
  };
  // formes lissées : boîtes aux arêtes arrondies, membres en gélules (bouts ronds), sphères plus fines
  const shapeGeo = (j, len, s, limb = false) => {
    const a = j.a / s, b = (j.b || j.a) / s;
    switch (j.shape) {
      case "box": { const h = j.h ? j.h / s : len; return new RoundedBoxGeometry(a, h, b, 3, Math.min(a, h, b) * 0.28); }
      case "cyl": if (limb) { const r = (a + b) / 2; return new THREE.CapsuleGeometry(r, Math.max(0.001, len - r * 1.2), 6, 16); } return new THREE.CylinderGeometry(b, a, len, 20);
      case "sphere": return new THREE.SphereGeometry(a, 22, 16);
      default: return new THREE.IcosahedronGeometry(a, 1);
    }
  };
  const fitted=M.chest?.shape==="box" && M.upperArm?.shape==="cyl" && M.belly.a>.05 && M.belly.shape!=="sphere";
  for (const [A, B, part] of soft ? [] : SEGS) {
    const a = bones[A], b = bones[B], j = M[part]; if (!a || !b || !j) continue;
    a.getWorldScale(sc); const s = sc.x || 1, v = b.position.clone(), len = v.length(); if (len < 1e-6) continue;
    const torso = part === "pelvis" || part === "belly" || part === "chest";
    if(fitted&&(torso||part==="foot"||part==="shoulder"))continue;
    const geo = () => fitted && j.shape==="cyl" && part!=="neck" ? sleeve(part,j,len,s) : shapeGeo(j, len * (torso ? 1.7 : 1.2), s, !torso && part !== "neck"); // segments qui se chevauchent : silhouette continue
    q.setFromUnitVectors(up, v.clone().normalize());
    addTo(a, geo, j.col, { pos: v.clone().multiplyScalar(0.5), quat: q });
    // articulations (coudes, genoux) : plus de trous entre les segments
    if (part === "upperArm" || part === "thigh") { const jr = j.shape === "box" ? Math.min(j.a, j.b || j.a) * 0.5 : Math.min(j.a, j.b || j.a); addTo(b, () => new THREE.SphereGeometry(Math.min(0.08, jr) / s * 1.02, 14, 10), M.joint || j.col); }
  }
  const head = bones.Head; if (head && M.head) {
    head.getWorldScale(sc); const s = sc.x || 1, j = M.head, g = () => shapeGeo(j, (j.h || j.a * 2) / s, s); // hauteur à l'échelle de l'os (sinon tête cylindrique = disque invisible)
    const h = addTo(head, g, j.col, { pos: new THREE.Vector3(0, (j.oy || 0.1) / s, 0) }); if (j.sy) h.scale.y = j.sy;
    const at = (x, y, z) => new THREE.Vector3(x / s, (j.oy + y) / s, z / s);
    const glow = brut => { const c = teinte(brut); return new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.5 }); };
    // ---- visage : petits os (yeux, sourcils, bouche) que les expressions font bouger (voir faces.js) ----
    const v = (x, y, z) => new THREE.Vector3(x / s, y / s, z / s);
    const bone = (parent, pos) => { const b = new THREE.Bone(); b.name = "visage"; b.position.copy(pos); parent.add(b); nodes.push(b); return b; };
    const flat = m => { m.castShadow = false; return m; }; // détail collé au visage : son ombre portée ne se voit pas (un dessin de moins)
    const rig = { s, eyes: [], pupils: [], brows: [], mouth: null };
    const eyeBone = pos => { const e = bone(head, pos); rig.eyes.push(e); return e; }; // l'œil se ferme en s'écrasant
    // bouche en trois morceaux (milieu + deux coins sur leurs os) : sourire, moue, bouche ouverte, en O, dents
    const mouthOn = (pos, col, material, w = 0.045, h = 0.01) => {
      const p = bone(head, pos), r = Math.min(0.004, h * 0.4) / s;
      const mid=bone(p,v(0,0,0));
      flat(addTo(mid, () => new RoundedBoxGeometry(w * 0.52 / s, h / s, 0.012 / s, 2, r), col, { material }));
      const corners = [-1, 1].map(side => { const c = bone(p, v(side * w * 0.24, 0, 0)); flat(addTo(c, () => new RoundedBoxGeometry(w * 0.28 / s, h * 0.9 / s, 0.012 / s, 2, r), col, { pos: v(side * w * 0.12, 0, 0), material })); return c; });
      const teeth=bone(p,v(0,0,.0065));
      flat(addTo(teeth, () => new RoundedBoxGeometry(w*.5/s,h*.55/s,.004/s,1,.001/s),"#f2efe6"));
      rig.mouth = { p, mid, corners, teeth, y0: p.position.y, h };
    };
    const azur=M.sugar==="s1_azur",front=azur?.168:j.shape==="box"?(j.b||j.a)*.5:j.a*.95;
    if (M.eyes && !M.face) for (const x of [-0.05, 0.05]) flat(addTo(eyeBone(at(x, azur?-.003:.02, front)), () => new RoundedBoxGeometry((azur?.026:.05)/s,(azur?.044:.025)/s,.015/s,2,.007/s),M.eyes,{material:glow(M.eyes)}));
    if (M.eyes && !M.face && !M.mute) mouthOn(at(0,-.054,azur?.167:front),M.eyes,glow(M.eyes),azur?.057:.07,azur?.008:.012); // robots, golem : bouche lumineuse
    if (M.visor) addTo(head, () => new THREE.SphereGeometry(j.a * 1.01 / s, 16, 10, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.3, Math.PI * 0.35), M.visor, { pos: at(0, 0, 0.012), material: new THREE.MeshStandardMaterial({ color: M.visor, metalness: 0.9, roughness: 0.15 }) });
    if (M.pumpkin) { addTo(head, () => new THREE.CylinderGeometry(0.02 / s, 0.025 / s, 0.06 / s, 6), "#3a6a2a", { pos: at(0, j.a * 0.85, 0) }); for (const x of [-0.05, 0.05]) flat(addTo(eyeBone(at(x, 0.03, j.a * 0.92)), () => new THREE.ConeGeometry(0.025 / s, 0.03 / s, 3), "#201008", { quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)) }));
      mouthOn(at(0, -0.035, j.a * 0.94), "#201008", null, 0.09, 0.016); }
    if (M.hair && !old) { // tête carrée : bloc de cheveux ; tête ronde : calotte qui épouse le crâne (avant : un gros cube posé dessus)
      if (j.shape === "box") addTo(head, () => new THREE.BoxGeometry((j.a + 0.02) / s, 0.06 / s, ((j.b || j.a) + 0.02) / s), M.hair, { pos: at(0, (j.h || j.a) / 2, -0.005) });
      else if (!M.face?.hair) addTo(head, () => new THREE.SphereGeometry(j.a * 1.05 / s, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), M.hair, { pos: at(0, 0.01, -0.012) }); }
    if (M.portholes) for (const [x, z, ry] of [[0, j.a * 0.92, 0], [j.a * 0.92, 0, Math.PI / 2], [-j.a * 0.92, 0, -Math.PI / 2]]) addTo(head, () => new THREE.CylinderGeometry(0.06 / s, 0.06 / s, 0.03 / s, 14), "#1a2a3a", { pos: at(x, 0, z), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, ry, 0, "YXZ")), material: new THREE.MeshStandardMaterial({ color: "#1a2a3a", metalness: 0.8, roughness: 0.1 }) });
    if (M.ears) for (const x of [-0.11, 0.11]) addTo(head, () => new THREE.SphereGeometry(0.055 / s, 10, 8), M.ears, { pos: at(x, 0.13, 0) });
    if (M.carrot) { addTo(head, () => new THREE.ConeGeometry(0.025 / s, 0.14 / s, 8), "#f07a1a", { pos: at(0, 0, j.a + 0.06), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)) }); for (const x of [-0.05, 0.05]) flat(addTo(eyeBone(at(x, 0.05, j.a * 0.92)), () => new THREE.SphereGeometry(0.018 / s, 6, 5), "#111111")); mouthOn(at(0, -0.035, j.a * 0.95), "#151515", null, 0.06, 0.012); addTo(head, () => new THREE.CylinderGeometry(0.1 / s, 0.11 / s, 0.12 / s, 14), "#151515", { pos: at(0, j.a + 0.04, 0) }); }
    if (M.bigEyes) { for (const x of [-0.06, 0.06]) flat(addTo(eyeBone(at(x, 0.04, j.a * 0.85)), () => new THREE.SphereGeometry(0.045 / s, 10, 8), "#0a0a0a", { material: new THREE.MeshStandardMaterial({ color: "#050505", roughness: 0.05, metalness: 0.6 }) })).scale.set(1, 1.4, 0.5);
      mouthOn(at(0, -0.075, j.a * 0.9), "#1c3a1c", null, 0.035, 0.008); }
    if (M.screen) { addTo(head, () => new THREE.BoxGeometry(0.24 / s, 0.17 / s, 0.02 / s), M.screen, { pos: at(-0.02, 0.0, j.b * 0.5 + 0.005), material: glow(M.screen) }); }
    if (M.antenna) for (const x of [-0.05, 0.05]) addTo(head, () => new THREE.CylinderGeometry(0.006 / s, 0.006 / s, 0.18 / s, 4), "#222222", { pos: at(x, 0.2, 0), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, x * 8)) });
    if (M.slit) addTo(head, () => new THREE.BoxGeometry(0.2 / s, 0.025 / s, 0.02 / s), "#050505", { pos: at(0, 0.03, j.a * 0.98), material: new THREE.MeshBasicMaterial({ color: "#050505" }) });
    if (M.plume && !old) addTo(head, () => new THREE.BoxGeometry(0.03 / s, 0.16 / s, 0.22 / s), M.plume, { pos: at(0, 0.24, -0.03) });
    if (M.wraps && !old) for (let k = 0; k < 5; k++) { const y = -0.075 + k * 0.038, rr = Math.sqrt(Math.max(0.0004, j.a * j.a - (y / (j.sy || 1)) ** 2)) * 1.03; // bandes qui épousent la tête (avant : anneaux qui flottaient au-dessus)
      addTo(head, () => new THREE.TorusGeometry(rr / s, 0.011 / s, 4, 20), M.wraps, { pos: at(0, y, 0), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + (k % 2 ? 0.12 : -0.1), 0, 0)) }); }
    if (M.sockets) { const dark = new THREE.MeshBasicMaterial({ color: "#0a0a0a" }); for (const x of [-0.045, 0.045]) flat(addTo(eyeBone(at(x, 0.02, j.a * 0.85)), () => new THREE.SphereGeometry(0.03 / s, 8, 6), "#0a0a0a", { material: dark })); mouthOn(at(0, -0.07, j.a * 0.85), "#0a0a0a", dark, 0.08, 0.03); }
    if (M.helmet) { addTo(head, () => new THREE.SphereGeometry(j.a * 1.15 / s, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.helmet, { pos: at(0, 0.03, -0.01) }); addTo(head, () => new THREE.CylinderGeometry(j.a * 1.45 / s, j.a * 1.45 / s, 0.015 / s, 16), M.helmet, { pos: at(0, 0.03, -0.03) }); }
    if (M.beak) { addTo(head, () => new THREE.ConeGeometry(0.035 / s, 0.1 / s, 8), M.beak, { pos: at(0, -0.01, j.a + 0.03), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)) }); for (const x of [-0.05, 0.05]) flat(addTo(eyeBone(at(x, 0.04, j.a * 0.85)), () => new THREE.SphereGeometry(0.03 / s, 8, 6), M.face)); }
    if (M.horns && !old) for (const x of [-0.07, 0.07]) addTo(head, () => new THREE.ConeGeometry(0.025 / s, 0.1 / s, 8), M.horns, { pos: at(x, 0.13, 0.02), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -x * 4)) });
    // F.k : visage agrandi (grosses têtes) ; F.ex, F.ey, F.ez : yeux déplacés (grenouille).
    const j0=j,v0=v;
    if (M.face && typeof M.face==="object") {
      const F=M.face,K=F.k||1,j=K===1?j0:{...j0,a:j0.a/K,oy:j0.oy/K},v=(x,y,z)=>v0(x*K,y*K,z*K),at=(x,y,z)=>v(x,j.oy+y,z);
      const sz=(x,y)=>j.shape==="box" ? (j.b||j.a)/2 : Math.sqrt(Math.max(1e-6,j.a*j.a-x*x-(y/(j.sy||1))**2));
      const oval=(bone,x,y,z,rx,ry,rz,color,sides=10)=>{
        const m=flat(addTo(bone,()=>new THREE.SphereGeometry(1/s,sides,Math.max(4,Math.ceil(sides*.6))),color,{pos:v(x,y,z)}));
        m.scale.set(rx*K,ry*K,rz*K);return m;
      };
      const iris=F.eyes||"#3a2d22", browTint=F.brow||"#3a2a1a";
      for (const side of [-1,1]) {
        const x=side*(F.ex||.044), y=F.ey??.019;
        const eye=eyeBone(at(x,y,(F.ez??sz(x,y))+.002));
        const sx=M.studio?.031:M.glasses?.023:.026,sy=M.studio?.029:M.glasses?.018:.022;
        if(M.studio){
          oval(eye,0,.003,-.002,sx+.003,sy+.004,.011,"#3e1933",14).rotation.y=side*.27;
          oval(eye,.029*side,.021,-.004,.015,.003,.004,"#421d36",8).rotation.z=side*.47;
        }
        // Le blanc et l'iris suivent la courbure de la tempe. Le point
        // de lumière reste attaché au regard, même pendant le clignement.
        oval(eye,0,0,-.002,sx,sy,.012,"#fffaf0",14).rotation.y=side*.27;
        const pup=bone(eye,v(-side*.002,0,.0095));pup.userData.base=pup.position.clone();rig.pupils.push(pup);
        oval(pup,0,0,0,M.studio?.020:.014,M.studio?.023:.016,.0055,iris,12).rotation.y=side*.18;
        oval(pup,0,.001,.004,.0096,.011,.003,"#181322",10);
        oval(pup,-.005,.007,.0065,M.studio?.0064:.0046,M.studio?.006:.0045,.002,"#ffffff",8);
        if(M.studio)oval(pup,.005,-.012,.005,.006,.004,.002,M.street?"#faaba0":"#ffb1eb",8);
        oval(pup,.004,-.006,.006,.0023,.0023,.0016,"#c0f6ff",6);
        const brow=bone(head,at(x,y+.034,(F.ez??sz(x,.053))+.003));
        brow.userData.y0=brow.position.y;rig.brows.push(brow);
        const stroke=oval(brow,0,0,0,.026,.006,.0055,browTint,10);
        stroke.rotation.set(0,.39*side,-side*(F.angry||.12));
        oval(brow,.021*side,-.004,-.008,.011,.004,.004,browTint,7).rotation.z=-side*.47;
        if(F.ears!==false) {
          addTo(head,()=>new THREE.SphereGeometry(.028/s,9,6),F.skin||j.col,{pos:at(side*j.a,0,0)}).scale.set(.55,1,.75);
          oval(head,side*(j.a+.005),j.oy,.014,.006,.014,.005,new THREE.Color(F.skin||j.col).multiplyScalar(.67),7);
        }
      }
      if(!M.band&&M.sugar!=="s1_sorbet"&&F.nose!==false){
        oval(head,0,j.oy-.008,sz(0,-.008)+.002,.014,.013,.014,F.skin||j.col);
        oval(head,-.003,j.oy-.004,sz(0,-.008)+.015,.005,.002,.002,new THREE.Color(F.skin||j.col).lerp(new THREE.Color("#fff2dc"),.2),6);
      }
      if (!M.band && !rig.mouth) mouthOn(at(0,-.052,sz(0,-.052)+.002),"#"+new THREE.Color(F.mouth||"#3a0d11").multiplyScalar(.46).getHexString(),null,.059*K,.0095*K);
      if (F.hair && F.calotte !== false && !old) addTo(head, () => new THREE.SphereGeometry(j.a * 1.04 / s, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), F.hair, { pos: at(0, 0.012, -0.012) });
    }
    const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
    if (M.beard && !old) { addTo(head, () => new THREE.SphereGeometry(j.a * 0.85 / s, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), M.beard, { pos: at(0, -0.04, 0.03) }); for (const x of [-0.04, 0.04]) addTo(head, () => new THREE.ConeGeometry(0.025 / s, 0.12 / s, 6), M.beard, { pos: at(x, -0.15, j.a * 0.6), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)) }); }
    if (M.tophat) { addTo(head, () => new THREE.CylinderGeometry(0.17 / s, 0.17 / s, 0.012 / s, 22), M.tophat, { pos: at(0, j.a * 0.85, 0) }); addTo(head, () => new THREE.CylinderGeometry(0.1 / s, 0.105 / s, 0.2 / s, 22), M.tophat, { pos: at(0, j.a * 0.85 + 0.1, 0) }); addTo(head, () => new THREE.CylinderGeometry(0.106 / s, 0.106 / s, 0.025 / s, 22), "#8a1a1a", { pos: at(0, j.a * 0.85 + 0.03, 0) }); }
    if (M.monocle) { addTo(head, () => new THREE.TorusGeometry(0.03 / s, 0.004 / s, 6, 18), M.monocle, { pos: at(0.043, 0.025, j.a * 0.98), material: new THREE.MeshStandardMaterial({ color: M.monocle, metalness: 0.9, roughness: 0.2 }) }); addTo(head, () => new THREE.CylinderGeometry(0.002 / s, 0.002 / s, 0.16 / s, 4), M.monocle, { pos: at(0.07, -0.05, j.a * 0.9) }); }
    if (M.cyberEye) { addTo(head, () => new THREE.CircleGeometry(0.03 / s, 14), M.cyberEye, { pos: at(-0.043, 0.025, j.a * 0.99), material: new THREE.MeshStandardMaterial({ color: M.cyberEye, emissive: M.cyberEye, emissiveIntensity: 2 }) }); addTo(head, () => new THREE.SphereGeometry(j.a * 1.01 / s, 12, 8, Math.PI * 0.05, Math.PI * 0.42, Math.PI * 0.22, Math.PI * 0.45), "#b8c0c8", { pos: at(0, 0, 0), material: new THREE.MeshStandardMaterial({ color: "#b8c0c8", metalness: 0.55, roughness: 0.35 }) }); }
    if (M.nemes && !old) { for (let k = 0; k < 6; k++) addTo(head, () => new THREE.CylinderGeometry(j.a * (1.06 + k * 0.07) / s, j.a * (1.1 + k * 0.07) / s, 0.03 / s, 20, 1, true, Math.PI * 0.29, Math.PI * 1.42), M.nemes[k % 2], { pos: at(0, 0.09 - k * 0.028, -0.005), material: new THREE.MeshStandardMaterial({ color: M.nemes[k % 2], metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide }) });
      for (const x of [-1, 1]) addTo(head, () => new THREE.BoxGeometry(0.06 / s, 0.24 / s, 0.03 / s), M.nemes[0], { pos: at(x * 0.11, -0.13, 0.02) }); addTo(head, () => new THREE.ConeGeometry(0.025 / s, 0.06 / s, 6), M.nemes[0], { pos: at(0, 0.1, j.a * 0.95), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, 0, 0)) }); }
    if (M.glasses) { const gm = new THREE.MeshStandardMaterial({ color: M.glasses, metalness: 0.6, roughness: 0.3 }), lens = new THREE.MeshStandardMaterial({ color: "#cfe6ff", transparent: true, opacity: 0.25, roughness: 0.05 });
      for (const x of [-0.043, 0.043]) { addTo(head, () => new THREE.TorusGeometry(0.028 / s, 0.0035 / s, 6, 20), M.glasses, { pos: at(x,.019,j.a+.014), material: gm }).scale.set(1.15, 0.85, 1); addTo(head, () => new THREE.CircleGeometry(0.027 / s, 16), "#fff", { pos: at(x,.019,j.a+.013), material: lens }); }
      addTo(head, () => new THREE.BoxGeometry(0.03 / s, 0.004 / s, 0.004 / s), M.glasses, { pos: at(0,.024,j.a+.016), material: gm });
      for (const x of [-1, 1]) addTo(head, () => new THREE.BoxGeometry(0.004 / s, 0.004 / s, 0.1 / s), M.glasses, { pos: at(x*.073,.022,j.a*.68), material: gm }); }
    if (M.fringe && !old) addTo(head, () => new THREE.SphereGeometry(j.a * 1.075 / s, 20, 8, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.26, Math.PI * 0.2), M.fringe, { pos: at(0, 0.012, -0.012), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.18, -0.06)) }); // mèche : bande devant sur le front (épouse le crâne)
    if (M.headsetAccent) for (const x of [-1, 1]) addTo(head, () => new THREE.TorusGeometry(0.046 / s, 0.006 / s, 6, 18), M.headsetAccent, { pos: at(x * (j.a + 0.03), 0.0, 0), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)) });
    if (M.tubeEars) for (const x of [-1, 1]) addTo(head, () => new THREE.CylinderGeometry(0.018 / s, 0.032 / s, 0.09 / s, 10), M.tubeEars, { pos: at(x * (j.a + 0.03), 0.04, 0), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -x * 1.3)) }); // oreilles en trompette
    if (M.cap) { addTo(head, () => new THREE.SphereGeometry(j.a * 1.06 / s, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), M.cap, { pos: at(0, 0.03, -0.005) }); addTo(head, () => new THREE.CylinderGeometry(0.075 / s, 0.075 / s, 0.012 / s, 18, 1, false, -Math.PI / 2, Math.PI), M.cap, { pos: at(0, 0.035, j.a * 0.75) }); if (!M.capPlain) addTo(head, () => new THREE.CircleGeometry(0.035 / s, 16), "#f4f4f4", { pos: at(0, 0.09, j.a * 0.97), material: mat("#f4f4f4") }); }
    if (M.tusks) for (const x of [-0.045, 0.045]) addTo(head, () => new THREE.ConeGeometry(0.014 / s, 0.06 / s, 8), M.tusks, { pos: at(x, -0.06, j.a * 0.85), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2, 0, -x * 4)) }); // défenses
    if (M.mustache && !old) addTo(head, () => new THREE.CapsuleGeometry(0.014 / s, 0.06 / s, 4, 8), M.mustache, { pos: at(0, -0.03, j.a * 0.92), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)) });
    if (M.headset) { addTo(head, () => new THREE.TorusGeometry(j.a * 1.05 / s, 0.012 / s, 6, 24, Math.PI), M.headset, { pos: at(0, 0.0, -0.005) }); for (const x of [-1, 1]) addTo(head, () => new THREE.CylinderGeometry(0.045 / s, 0.045 / s, 0.035 / s, 18), M.headset, { pos: at(x * (j.a + 0.01), 0.0, 0), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)) }); addTo(head, () => new THREE.CylinderGeometry(0.006 / s, 0.006 / s, 0.13 / s, 6), M.headset, { pos: at(-(j.a - 0.01), -0.05, 0.06), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2, 0, 0.3)) }); addTo(head, () => new THREE.SphereGeometry(0.014 / s, 8, 6), "#333", { pos: at(-0.06, -0.075, j.a * 0.85) }); }
    if (M.stubble && !old) addTo(head, () => new THREE.SphereGeometry(j.a * 0.99 / s, 18, 10, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.58, Math.PI * 0.26), M.stubble, { pos: at(0, 0, 0.004), material: new THREE.MeshStandardMaterial({ color: M.stubble, transparent: true, opacity: 0.45, roughness: 1 }) });
    if (rig.eyes.length || rig.mouth) face = rig;
    if(M.band) {
      addTo(head,()=>new THREE.SphereGeometry(j.a*1.028/s,16,8,0,Math.PI*2,Math.PI*.517,Math.PI*.47),j.col,{pos:at(0,0,.002)}).scale.y=j.sy;
      for(const x of [-1,1])addTo(head,()=>new RoundedBoxGeometry(.041/s,.23/s,.014/s,1,.005/s),M.band,{pos:at(.126+x*.02,.038*x,-.19),quat:new THREE.Quaternion().setFromEuler(new THREE.Euler(.63,.26,.43))});
    }
    if (M.band) addTo(head, () => new THREE.CylinderGeometry(j.a * 1.02 / s, j.a * 1.02 / s, 0.035 / s, 16, 1, true), M.band, { pos: at(0, 0.072, 0), material: new THREE.MeshStandardMaterial({ color: M.band, side: THREE.DoubleSide }) });
  }
  for (const side of ["Left", "Right"]) { const hb = bones[side + "Hand"]; if (hb && M.hand && !soft) { hb.getWorldScale(sc); const s = sc.x || 1;
    addTo(hb, () => shapeGeo(M.hand, M.hand.a * 2, s), M.hand.col, { pos: new THREE.Vector3(0, 0.05 / s, 0) });
    if(!M.articulated)addTo(hb, () => new THREE.CapsuleGeometry(M.hand.a * 0.32 / s, M.hand.a * 0.7 / s, 4, 8), M.hand.col, { pos: new THREE.Vector3((side === "Left" ? 1 : -1) * M.hand.a * 0.8 / s, 0.045 / s, M.hand.a * 0.35 / s), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, (side === "Left" ? -1 : 1) * 0.6)) }); } }
  if (M.ribs && !old && bones.Spine2) { bones.Spine2.getWorldScale(sc); const s = sc.x || 1; for (let k = 0; k < 4; k++) addTo(bones.Spine2, () => new THREE.TorusGeometry(0.13 / s, 0.012 / s, 4, 14, Math.PI * 1.6), "#ece6d6", { pos: new THREE.Vector3(0, (-0.06 + k * 0.05) / s, 0.01 / s), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, Math.PI * 1.3)) }); }
  if (M.chain && !old && bones.Spine2) { bones.Spine2.getWorldScale(sc); const s = sc.x || 1; addTo(bones.Spine2, () => new THREE.TorusGeometry(0.09 / s, 0.006 / s, 6, 28), M.chain, { pos: new THREE.Vector3(0, 0.17 / s, 0.06 / s), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(1.25, 0, 0)), material: new THREE.MeshStandardMaterial({ color: M.chain, metalness: 0.9, roughness: 0.25 }) }); }
  if (M.straps && !old && bones.Spine2) { bones.Spine2.getWorldScale(sc); const s = sc.x || 1; for (const x of [-0.09, 0.09]) addTo(bones.Spine2, () => new THREE.BoxGeometry(0.045 / s, 0.3 / s, 0.27 / s), M.straps, { pos: new THREE.Vector3(x / s, -0.02 / s, 0) }); for (const x of [-0.08, 0.08]) addTo(bones.Spine2, () => new THREE.SphereGeometry(0.018 / s, 10, 8), "#e8c83a", { pos: new THREE.Vector3(x / s, 0.06 / s, 0.14 / s), material: new THREE.MeshStandardMaterial({ color: "#e8c83a", metalness: 0.7, roughness: 0.3 }) }); }
  const onBone = (bone, geo, col, x, y, z, rx = 0, ry = 0, rz = 0, material) => { if (!bone || old && bone !== head) return null; bone.getWorldScale(sc); const s = sc.x || 1; return addTo(bone, () => geo(s), col, { pos: new THREE.Vector3(x / s, y / s, z / s), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), material }); };
  if(fitted&&!soft)tailor(M,bones,onBone);
  // corps continu : seules les pièces de la tête viennent d'ici, le reste est cousu par sugarBodies.js
  if (M.sugar && !M.own) dressSugar(M,bones,soft ? (bone,...a)=>bone===head ? onBone(bone,...a) : null : onBone);
  if (M.xmasKnit) {
    // Motifs en relief, fusionnés avec la tenue sur les mêmes os.
    const white="#fff2db", pine="#133431", red="#eb3646", chest=bones.Spine2;
    const stitch=(x,y,w,h,c,angle=0,z=.135)=>onBone(chest,s=>new THREE.BoxGeometry(w/s,h/s,.006/s),c,x,y,z,0,0,angle);
    for (const x of [-.14,0,.14]) {
      for(const [y,r] of [[.025,.035],[.072,.025]]) onBone(chest,s=>new THREE.SphereGeometry(r/s,8,6),white,x,y,.13);
      stitch(x,.053,.058,.009,pine,0,.16);
      stitch(x,.095,.05,.012,pine,0,.146);
      for(const dx of [-.009,.009])stitch(x+dx,.077,.006,.006,pine,0,.155);
    }
    stitch(0,-.054,.39,.066,pine);
    for(let i=-3;i<=3;i++) for(let j=0;j<3;j++)stitch(i*.055,-.054,.005,.045,white,j*Math.PI/3,.14);
    for(let i=-4;i<=4;i++)stitch(i*.042,.12,.049,.009,white,i%2 ? .43:-.43);
    const waist=bones.Spine1 || chest;
    onBone(waist,s=>new THREE.BoxGeometry(.33/s,.067/s,.225/s),pine,0,-.06,0);
    for(let i=-2;i<=2;i++){
      onBone(waist,s=>new THREE.BoxGeometry(.014/s,.076/s,.01/s),white,.066*i,.025,.116,0,0,-.4);
      onBone(waist,s=>new THREE.TorusGeometry(.013/s,.007/s,5,8,Math.PI),white,.066*i+.002,.058,.116,0,0,-.4);
      onBone(waist,s=>new THREE.BoxGeometry(.03/s,.03/s,.01/s),red,.066*i,-.06,.118,0,0,.785);
    }
    for(const side of [-1,1])onBone(bones.Head,s=>new THREE.CylinderGeometry(.064/s,.064/s,.04/s,12),pine,.127*side,.09,0,0,0,Math.PI/2);
    onBone(bones.Head,s=>new THREE.TorusGeometry(.141/s,.014/s,6,20,Math.PI),pine,0,.1,0);
    onBone(bones.LeftHand,s=>new THREE.CapsuleGeometry(.019/s,.09/s,4,8),"#e8c2a4",-.026,.102,.012,0,0,.2);
  }
  if (M.zip) onBone(bones.Spine2, s => new THREE.BoxGeometry(0.012 / s, 0.42 / s, 0.01 / s), M.zip, 0, -0.08, 0.145);
  if (M.zip) for (const x of [-0.05, 0.05]) onBone(bones.Spine2, s => new THREE.CylinderGeometry(0.004 / s, 0.004 / s, 0.14 / s, 5), "#e8e8e8", x, 0.04, 0.15); // cordons de capuche
  if (M.zip) onBone(bones.Spine2, s => new THREE.TorusGeometry(0.14 / s, 0.04 / s, 8, 18, Math.PI * 1.2), "#141414", 0, 0.2, -0.05, -0.6, 0, -Math.PI * 0.1); // capuche dans le dos
  if (M.fanny) { // banane portée en bandoulière
    onBone(bones.Spine2, s => new THREE.BoxGeometry(0.035 / s, 0.5 / s, 0.012 / s), M.fanny[0], 0, -0.02, 0.155, 0, 0, 0.75);
    onBone(bones.Spine1 || bones.Spine2, s => new RoundedBoxGeometry(0.26 / s, 0.1 / s, 0.08 / s, 3, 0.03 / s), M.fanny[0], 0.05, -0.02, 0.17, 0, 0, 0.5);
    onBone(bones.Spine1 || bones.Spine2, s => new THREE.BoxGeometry(0.2 / s, 0.035 / s, 0.005 / s), M.fanny[1], 0.05, -0.02, 0.212, 0, 0, 0.5); }
  if (M.hivis) { for (const y of [-0.05, -0.17]) onBone(bones.Spine2, s => new THREE.TorusGeometry(0.2 / s, 0.012 / s, 4, 24), M.hivis, 0, y, 0, Math.PI / 2, 0, 0, new THREE.MeshStandardMaterial({ color: M.hivis, metalness: 0.7, roughness: 0.2, emissive: "#555555" })); }
  if (M.toolbelt) { onBone(bones.Hips, s => new THREE.TorusGeometry(0.19 / s, 0.025 / s, 6, 24), M.toolbelt, 0, 0.06, 0, Math.PI / 2);
    for (const [x, c] of [[-0.17, "#d82a2a"], [0.17, "#f0c020"], [0.1, "#3a3d42"]]) { onBone(bones.Hips, s => new RoundedBoxGeometry(0.07 / s, 0.12 / s, 0.06 / s, 2, 0.01 / s), M.toolbelt, x, -0.02, 0.06); onBone(bones.Hips, s => new THREE.CylinderGeometry(0.008 / s, 0.008 / s, 0.12 / s, 6), c, x, 0.06, 0.07); } }
  if (M.kneepads) for (const side of ["Left", "Right"]) onBone(bones[side + "Leg"], s => new RoundedBoxGeometry(0.1 / s, 0.1 / s, 0.05 / s, 2, 0.015 / s), M.kneepads, 0, 0.02, -0.07);
  if (M.varsity) { // veste "varsity" : bords côtelés rayés, écussons sur la poitrine et les manches
    onBone(bones.Spine2, s => new THREE.TorusGeometry(0.09 / s, 0.018 / s, 6, 20), M.varsity[0], 0, 0.2, 0.03, 1.3);
    const P = M.patches;
    onBone(bones.Spine2, s => new THREE.BoxGeometry(0.11 / s, 0.1 / s, 0.008 / s), P[0], 0.1, 0.04, 0.15); onBone(bones.Spine2, s => new THREE.BoxGeometry(0.06 / s, 0.05 / s, 0.008 / s), P[1], -0.1, -0.14, 0.15);
    for (const [side, c] of [["Left", P[3]], ["Right", P[2]]]) { onBone(bones[side + "Arm"], s => new THREE.CircleGeometry(0.035 / s, 12), c, 0, 0.12, 0.065); onBone(bones[side + "ForeArm"], s => new THREE.BoxGeometry(0.05 / s, 0.05 / s, 0.008 / s), P[1], 0, 0.1, 0.06); }
    for (const side of ["Left", "Right"]) onBone(bones[side + "Hand"], s => new THREE.TorusGeometry(0.05 / s, 0.012 / s, 4, 16), M.varsity[1], 0, -0.01, 0, Math.PI / 2); }
  if (M.noel) { // habit de fête : fourrure blanche au col, au bas de la veste, aux poignets et aux bottes, ceinture à boucle dorée
    onBone(bones.Spine2, s => new THREE.TorusGeometry(0.095 / s, 0.035 / s, 8, 22), M.noel, 0, 0.19, 0.02, Math.PI / 2 - 0.15);
    onBone(bones.Spine2, s => new RoundedBoxGeometry(0.05 / s, 0.44 / s, 0.03 / s, 2, 0.012 / s), M.noel, 0, -0.05, 0.135);
    onBone(bones.Hips, s => new RoundedBoxGeometry(0.4 / s, 0.07 / s, 0.29 / s, 3, 0.03 / s), M.noel, 0, -0.03, 0);
    onBone(bones.Spine, s => new RoundedBoxGeometry(0.365 / s, 0.06 / s, 0.255 / s, 2, 0.012 / s), "#17171a", 0, 0.03, 0);
    onBone(bones.Spine, s => new RoundedBoxGeometry(0.085 / s, 0.075 / s, 0.02 / s, 2, 0.008 / s), "#e8b83a", 0, 0.03, 0.13, 0, 0, 0, new THREE.MeshStandardMaterial({ color: "#e8b83a", metalness: 0.85, roughness: 0.3 }));
    for (const side of ["Left", "Right"]) { onBone(bones[side + "Hand"], s => new THREE.TorusGeometry(0.052 / s, 0.022 / s, 8, 18), M.noel, 0, -0.01, 0, Math.PI / 2); onBone(bones[side + "Leg"], s => new THREE.TorusGeometry(0.078 / s, 0.026 / s, 8, 20), M.noel, 0, 0.07, 0, Math.PI / 2); } }
  if (M.bun && !old) { onBone(bones.Spine1 || bones.Spine2, s => new THREE.CapsuleGeometry(0.15 / s, 0.5 / s, 6, 14), M.bun, 0.19, 0.05, 0); onBone(bones.Spine1 || bones.Spine2, s => new THREE.CapsuleGeometry(0.15 / s, 0.5 / s, 6, 14), M.bun, -0.19, 0.05, 0);
    onBone(bones.Spine2, s => new THREE.TorusGeometry(0.1 / s, 0.012 / s, 4, 16, Math.PI * 4), M.mustard, 0, 0.12, 0.2, 0, 0, 0); }
  if (M.tail && !old && bones.Hips) { bones.Hips.getWorldScale(sc); const s = sc.x || 1; addTo(bones.Hips, () => new THREE.CylinderGeometry(0.012 / s, 0.02 / s, 0.45 / s, 6), "#8a1a1a", { pos: new THREE.Vector3(0, -0.05 / s, -0.2 / s), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.0, 0, 0)) }); addTo(bones.Hips, () => new THREE.ConeGeometry(0.04 / s, 0.07 / s, 3), "#1a0a0a", { pos: new THREE.Vector3(0, -0.22 / s, -0.38 / s), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.0, 0, 0)) }); }
  if (M.pack && !old && bones.Spine2) { bones.Spine2.getWorldScale(sc); const s = sc.x || 1; addTo(bones.Spine2, () => new THREE.BoxGeometry(0.34 / s, 0.42 / s, 0.18 / s), M.pack, { pos: new THREE.Vector3(0, 0.02 / s, -0.2 / s) }); }
  const sewn = soft ? sewSugar(name,M,bones).sew(meshes,nodes) : null;
  const pattern=compileOutfit(sewn ? [] : meshes,nodes,face,bones);
  if (sewn) Object.assign(pattern, sewn);
  pattern.tailoredFeet = (fitted || soft) && !!M.foot;
  MODEL_GEOS.set(key,pattern);
  return porte(pattern,bones);
}

// ---------- Styles évolutifs : armure en trois paliers, posée sur n'importe quel skin ----------
// Chaque palier reprend toutes les pièces du précédent. Les pièces sont fixées sur les os puis regroupées en une seule
// forme par matière (2 appels de dessin au plus) ; formes et matières sont partagées par tous les personnages.
const EVO_GEOS = new Map(), EVO_METAL = ["", "#a8b1bc", "#74808f", "#46505f"];
/** Couleur vive du skin pour les liserés et les parties lumineuses. */
function evoAccent(sk) {
  const hsl = {}, all = [sk.glow, sk.accCol, ...(sk.cols || []), ...(sk.model ? Object.values(MODELS[sk.model] || {}).map(p => p?.col) : [])];
  for (const c of all) if (typeof c === "string") { new THREE.Color(c).getHSL(hsl); if (hsl.s > 0.35 && hsl.l > 0.12 && hsl.l < 0.85) return "#" + new THREE.Color().setHSL(hsl.h, Math.max(0.75, hsl.s), 0.52).getHexString(); }
  return "#ffb43a";
}
export function buildEvo(level, sk, bones) {
  const root = bones.Hips?.parent; if (!(level > 0) || !root || !bones.Spine2) return null;
  const model = sk.model ? MODELS[sk.model] : null, sc = new THREE.Vector3(), meshes = [];
  const sig = ["evo", level, sk.model || "corps"];
  for (const k of SIG_SCALE) { const bn = bones[k]; if (bn) { bn.getWorldScale(sc); sig.push(Math.round(sc.x * 1e4)); } else sig.push("-"); }
  for (const k of SIG_LEN) { const bn = bones[k]; sig.push(bn ? Math.round(bn.position.length() * 1e4) : "-"); }
  const key = sig.join("|"); const cache = EVO_GEOS.get(key); if (cache) return makeOutfit(cache, bones).meshes;
  const accent = evoAccent(sk), metal = am(EVO_METAL[level], { metalness: 0.45, roughness: 0.4 }), trim = level > 2 ? am(accent, { emissive: accent, emissiveIntensity: 0.9 }) : am(accent, { metalness: 0.45, roughness: 0.4 });
  const put = (bone, mat, geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const b = bones[bone]; if (!b) return; b.getWorldScale(sc); const s = 1 / (sc.x || 1);
    const m = new THREE.Mesh(geo, mat); m.position.set(x * s, y * s, z * s); m.rotation.set(rx, ry, rz); m.scale.set(sx * s, sy * s, sz * s); m.castShadow = mat === metal; b.add(m); meshes.push(m);
  };
  const box = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), cup = (r, k = 0.5) => new THREE.SphereGeometry(r, 18, 9, 0, Math.PI * 2, 0, Math.PI * k);
  const slim = isAtelier(sk.model); // corps continus : plus fins que les anciennes boîtes
  const w = slim ? 0.31 : Math.min(0.62, model?.chest?.a ? (model.chest.shape === "box" ? model.chest.a : model.chest.a * 1.8) : 0.4), d = slim ? 0.225 : Math.min(0.5, model?.chest?.b ? (model.chest.shape === "box" ? model.chest.b : model.chest.a * 1.8) : model?.chest ? model.chest.a * 1.9 : 0.27);
  const arm = slim ? 0.05 : Math.max(0.06, model?.upperArm ? (model.upperArm.shape === "box" ? model.upperArm.a * 0.62 : model.upperArm.a) : 0.062), leg = slim ? 0.064 : Math.max(0.065, model?.shin ? (model.shin.shape === "box" ? model.shin.a * 0.6 : model.shin.a) : 0.066);
  for (const [side, o] of [["Left", 1], ["Right", -1]]) {
    // palier 1 : épaulières et genouillères
    const R = arm + 0.052;
    put(side + "Arm", metal, cup(R, 0.52), 0, 0.015, 0, Math.PI, 0, 0, 1, 0.92, 1.08);
    put(side + "Arm", trim, new THREE.TorusGeometry(R * 0.985, 0.009, 6, 26), 0, 0.015, 0, Math.PI / 2, 0, 0, 1, 1.08, 1);
    put(side + "Leg", metal, box(leg * 1.75, 0.13, 0.055, 0.024), 0, 0.0, -leg * 0.86 - 0.012);
    put(side + "Leg", trim, box(leg * 1.1, 0.018, 0.012, 0.005), 0, 0.0, -leg * 0.86 - 0.043);
    if (level > 1) { // palier 2 : brassards et jambières
      put(side + "ForeArm", metal, new THREE.CylinderGeometry(arm + 0.012, arm + 0.02, 0.15, 16), 0, 0.13, 0);
      put(side + "ForeArm", trim, new THREE.TorusGeometry(arm + 0.019, 0.007, 6, 22), 0, 0.06, 0, Math.PI / 2);
      put(side + "Leg", metal, box(leg * 1.6, 0.23, 0.04, 0.018), 0, 0.2, -leg * 0.86 - 0.006);
      put(side + "Arm", metal, cup(R * 0.9, 0.46), 0, 0.075, 0, Math.PI, 0, 0, 1, 0.8, 1.05);
    }
    if (level > 2) { // palier 3 : ailettes d'épaule et liserés lumineux
      for (let k = 0; k < 3; k++) put(side + "Arm", k === 1 ? trim : metal, new THREE.ConeGeometry(0.02, 0.17 - k * 0.03, 4), 0, -0.05 + k * 0.045, 0, 0, 0, o * (Math.PI / 2 - 0.5), 1, 1, 0.45);
      put(side + "Leg", trim, box(0.014, 0.19, 0.012, 0.005), 0, 0.2, -leg * 0.86 - 0.029);
      put(side + "ForeArm", trim, new THREE.TorusGeometry(arm + 0.014, 0.007, 6, 22), 0, 0.2, 0, Math.PI / 2);
    }
  }
  if (level > 1) { // palier 2 : plastron, dos et plaques du ventre
    for (const o of [-1, 1]) { put("Spine2", metal, box(w * 0.47, 0.17, 0.055, 0.026), o * w * 0.205, 0.085, d / 2 + 0.006, -0.1, o * 0.3, o * 0.1); put("Spine2", trim, box(w * 0.36, 0.012, 0.012, 0.005), o * w * 0.2, -0.003, d / 2 + 0.036, 0, o * 0.3, o * 0.22); }
    put("Spine2", metal, box(w * 0.5, 0.075, 0.05, 0.022), 0, -0.045, d / 2 + 0.008);
    put("Spine2", metal, box(w * 0.8, 0.26, 0.05, 0.024), 0, 0.04, -d / 2 - 0.012);
    put("Spine1", metal, box(w * 0.44, 0.07, 0.045, 0.02), 0, 0.045, d / 2);
    put("Spine", metal, box(w * 0.38, 0.065, 0.045, 0.02), 0, 0.045, d / 2 - 0.008);
  }
  if (level > 2) { // palier 3 : noyau lumineux, chevrons, col relevé
    put("Spine2", trim, new THREE.CylinderGeometry(0.036, 0.036, 0.03, 6), 0, 0.09, d / 2 + 0.042, Math.PI / 2);
    for (const o of [-1, 1]) put("Spine2", trim, box(w * 0.27, 0.013, 0.012, 0.005), o * w * 0.24, 0.115, d / 2 + 0.026, 0, o * 0.3, o * 0.3);
    put("Spine2", metal, new THREE.LatheGeometry([[0.12, 0], [0.18, 0.13], [0.166, 0.134], [0.106, 0.004], [0.12, 0]].map(p => new THREE.Vector2(...p)), 24, Math.PI - 1.2, 2.4), 0, 0.17, -0.01);
    put("Spine2", trim, new THREE.TorusGeometry(0.173, 0.008, 6, 26, 2.4), 0, 0.303, -0.01, Math.PI / 2, 0, Math.PI * 1.5 - 1.2);
  }
  const pattern = compileOutfit(meshes, [], null, bones); EVO_GEOS.set(key, pattern);
  return makeOutfit(pattern, bones).meshes;
}

// ---------- Sacs à dos (cosmétiques, portés dans le dos) ----------
import BAGS_DATA from "../../shared/backpacks.json";
export const BAGS = BAGS_DATA;
const BAG_ICONS = { violon: "🎻", lanterne: "🏮", bouee: "🦆", skate: "🛹", fourreau: "⚔️", carquois: "🏹", valise: "🧳", drone: "🛸", cible: "🎯", coeur: "❤️", oeuf: "🥚", champignon: "🍄", glace: "🍦", aileron: "🦈", cadeau: "🎁", s0_reacteur: "🔷", none: "∅", militaire: "🎒", ecolier: "🎒", rando: "🏕️", carapace: "🐢", ourson: "🧸", fusee: "🚀", ailes: "🪽", guitare: "🎸", frigo: "🧊", crane: "💀", cristal: "💎", pyramide: "🔺", chaton: "🐱", tonneau: "🛢️", pizza: "🍕", aquarium: "🐠", bouclier: "🛡️", pique: "🧺", coquillage: "🐚", radio: "📻", sapin: "🎄", parachute: "🪂", poubelle: "🗑️", panda: "🐼", ruche: "🐝", cactus: "🌵", glaciere: "🧊" };
export const bagIcon = id => estCochon(id) ? "🐷" : SKY_BAGS[id] || ATELIER_BAG_ICONS[id] || BAG_ICONS[id] || "🎒";
/** Modèle 3D d'un sac (repère : dos du buste, +z = vers l'arrière… ici -z = derrière le perso). */
export function buildBackpack(id) {
  if (!id || id === "none") return null;
  if (estCochon(id)) return fabriqueCochon(id);
  if (Object.hasOwn(SACS_IDEES, id)) return SACS_IDEES[id]();
  if (isAtelierPack(id)) return atelierPack(id);
  const key="bag|"+id,hit=cachedAccessory(key);
  if (hit) return hit;
  const g = new THREE.Group(); g.userData.at = "back";
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0, ...o });
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
  const box = (w, h, d, mat, x, y, z) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const round = (w, h, d, mat, x, y, z) => { const m = add(new THREE.SphereGeometry(0.5, 16, 12), mat, x, y, z); m.scale.set(w, h, d); return m; };
  const strap = M("#1c1d1f");
  const straps = () => { for (const x of [-0.1, 0.1]) box(0.04, 0.4, 0.02, strap, x, 0.0, 0.09); };
  if(SKY_BAGS[id]){makeSugarPack(id,g);return cacheAccessory(key,g)}
  switch (id) {
    case "militaire": { const c = M("#4a5236"); box(0.32, 0.42, 0.16, c, 0, -0.08, -0.08); box(0.26, 0.14, 0.08, M("#3e4530"), 0, -0.2, -0.19); box(0.08, 0.2, 0.06, M("#3e4530"), 0.19, -0.1, -0.08); box(0.08, 0.2, 0.06, M("#3e4530"), -0.19, -0.1, -0.08); round(0.3, 0.1, 0.1, M("#2f3326"), 0, 0.17, -0.1); straps(); break; }
    case "ecolier": { const c = M("#2a6ad8"); box(0.3, 0.36, 0.12, c, 0, -0.08, -0.07); box(0.24, 0.16, 0.05, M("#e8c83a"), 0, -0.16, -0.15); box(0.26, 0.03, 0.13, M("#e8e8e8"), 0, 0.1, -0.07); straps(); break; }
    case "rando": { const c = M("#c8502a"); box(0.3, 0.55, 0.18, c, 0, 0.0, -0.09); round(0.34, 0.12, 0.2, M("#2a3a5a"), 0, 0.3, -0.1); add(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 12), M("#3a8a4a"), 0, -0.32, -0.1, 0, 0, Math.PI / 2); box(0.22, 0.18, 0.05, M("#a8401f"), 0, -0.1, -0.2); straps(); break; }
    case "carapace": { const s = round(0.46, 0.52, 0.26, M("#3a7a3a", { roughness: 0.5 }), 0, -0.05, -0.1); s.scale.z = 0.24;
      for (const [x, y] of [[0, 0.05], [-0.11, -0.08], [0.11, -0.08], [0, -0.2], [-0.12, 0.12], [0.12, 0.12]]) { add(new THREE.CylinderGeometry(0.06, 0.07, 0.03, 6), M("#2a5a2a"), x, y - 0.05, -0.215, Math.PI / 2); } add(new THREE.TorusGeometry(0.23, 0.02, 6, 24), M("#c8a050"), 0, -0.05, -0.1, 0, 0, 0).scale.set(1, 1.15, 1); break; }
    case "ourson": { const f = M("#8a5a32", { roughness: 1 }), l = M("#c99a6a", { roughness: 1 }); round(0.28, 0.3, 0.2, f, 0, -0.14, -0.1); round(0.22, 0.2, 0.18, f, 0, 0.1, -0.1); for (const x of [-0.08, 0.08]) round(0.08, 0.08, 0.06, f, x, 0.2, -0.1); round(0.09, 0.07, 0.06, l, 0, 0.07, -0.19); for (const x of [-0.05, 0.05]) round(0.025, 0.025, 0.02, M("#111"), x, 0.13, -0.18); for (const x of [-0.12, 0.12]) round(0.08, 0.14, 0.08, f, x, -0.12, -0.16); straps(); break; }
    case "fusee": { const w = M("#e8e8e8", { metalness: 0.4, roughness: 0.35 }), r = M("#d83a2a"); add(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 18), w, 0, -0.05, -0.12); add(new THREE.ConeGeometry(0.1, 0.18, 18), r, 0, 0.29, -0.12); for (const a of [0, 2.1, 4.2]) { const fin = box(0.02, 0.16, 0.12, r, Math.sin(a) * 0.1, -0.24, -0.12 + Math.cos(a) * 0.1); fin.rotation.y = a; } add(new THREE.CylinderGeometry(0.05, 0.07, 0.06, 12), M("#333"), 0, -0.33, -0.12); add(new THREE.CircleGeometry(0.035, 16), M("#5ab0ff", { emissive: "#2a70c0", emissiveIntensity: 0.8 }), 0, 0.05, -0.221, 0, Math.PI); straps(); break; }
    case "ailes": { const wm = M("#f4f4f0", { roughness: 0.9, side: THREE.DoubleSide }); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { add(new THREE.CapsuleGeometry(0.05, 0.42 - k * 0.07, 4, 8), wm, s * (0.18 + k * 0.05), 0.05 - k * 0.08, -0.12 - k * 0.01, 0, 0, s * (1.0 + k * 0.18)); } round(0.12, 0.12, 0.06, M("#e8d890"), 0, 0.02, -0.1); add(new THREE.TorusGeometry(0.1, 0.012, 6, 24), M("#ffd84a", { emissive: "#ffb020", emissiveIntensity: 1.2 }), 0, 0.42, -0.02, Math.PI / 2); break; }
    case "guitare": { const c = M("#1a1a1a", { roughness: 0.5 }); round(0.34, 0.42, 0.12, c, 0.02, -0.22, -0.1); box(0.1, 0.5, 0.08, c, 0.02, 0.22, -0.1); box(0.12, 0.12, 0.09, c, 0.02, 0.5, -0.1); for (let i = 0; i < 3; i++) box(0.05, 0.02, 0.1, M("#c8c8c8", { metalness: 0.8 }), -0.12, -0.3 + i * 0.12, -0.1); g.rotation.z = -0.35; break; }
    case "frigo": { const c = M("#e8ecef", { roughness: 0.4 }); box(0.32, 0.46, 0.22, c, 0, -0.06, -0.12); box(0.3, 0.02, 0.005, M("#b8c0c8"), 0, 0.02, -0.235); box(0.02, 0.1, 0.03, M("#8a9298", { metalness: 0.7 }), 0.12, 0.08, -0.245); box(0.02, 0.18, 0.03, M("#8a9298", { metalness: 0.7 }), 0.12, -0.17, -0.245); add(new THREE.CircleGeometry(0.03, 12), M("#4fb6ff", { emissive: "#2a8aff", emissiveIntensity: 1 }), -0.1, 0.12, -0.232, 0, Math.PI); straps(); break; }
    case "crane": { const c = M("#2a2a2e"); box(0.3, 0.4, 0.16, c, 0, -0.08, -0.08); const b = M("#e8e4d8"); round(0.16, 0.15, 0.06, b, 0, -0.04, -0.17); box(0.1, 0.05, 0.03, b, 0, -0.12, -0.17); for (const x of [-0.04, 0.04]) round(0.04, 0.04, 0.02, M("#111"), x, -0.03, -0.2); for (const x of [-0.12, 0.12]) box(0.04, 0.04, 0.17, M("#b8b8b8", { metalness: 0.8 }), x, 0.1, -0.08); straps(); break; }
    case "cristal": { box(0.26, 0.3, 0.12, M("#3a3348"), 0, -0.1, -0.07); for (const [x, y, h, c] of [[0, 0.15, 0.36, "#8a5aff"], [-0.09, 0.08, 0.24, "#5ad0ff"], [0.1, 0.06, 0.26, "#ff5ad0"]]) { const k = add(new THREE.OctahedronGeometry(0.07), M(c, { emissive: c, emissiveIntensity: 1.1, roughness: 0.2 }), x, y, -0.09); k.scale.set(0.8, h / 0.14, 0.8); } straps(); break; }
    case "pyramide": { // petite pyramide dorée qui brille, sur un sac en cuir
      box(0.26, 0.3, 0.1, M("#5a3a22"), 0, -0.12, -0.06);
      add(new THREE.ConeGeometry(0.17, 0.26, 4), M("#e8b830", { metalness: 0.85, roughness: 0.25, emissive: "#7a5a10", emissiveIntensity: 0.4 }), 0, 0.12, -0.11, 0, Math.PI / 4);
      add(new THREE.TorusGeometry(0.2, 0.008, 6, 32), M("#ffe080", { emissive: "#ffc030", emissiveIntensity: 1 }), 0, 0.02, -0.11, Math.PI / 2); straps(); break; }
    case "chaton": { // sac tête de chat : rose pâle, moustaches, nœud violet au milieu
      const f = M("#f4d4dc", { roughness: 0.95 }); round(0.36, 0.3, 0.16, f, 0, -0.05, -0.1);
      for (const x of [-0.11, 0.11]) { const e = add(new THREE.ConeGeometry(0.06, 0.1, 4), f, x, 0.13, -0.1); e.rotation.z = -x * 2; }
      for (const x of [-0.06, 0.06]) round(0.035, 0.045, 0.02, M("#2a1a2a"), x, -0.03, -0.18);
      round(0.03, 0.022, 0.02, M("#e87a9a"), 0, -0.07, -0.185); box(0.04, 0.008, 0.01, M("#5a3a4a"), 0, -0.1, -0.18);
      for (const s2 of [-1, 1]) for (const dy of [-0.08, -0.06]) box(0.1, 0.004, 0.004, M("#5a3a4a"), s2 * 0.12, dy, -0.18);
      for (const x of [-0.035, 0.035]) round(0.06, 0.05, 0.03, M("#8a4ad8"), x, 0.15, -0.12); round(0.03, 0.03, 0.03, M("#6a2ab8"), 0, 0.15, -0.13); straps(); break; }
    case "tonneau": { add(new THREE.CylinderGeometry(0.15, 0.15, 0.45, 16), M("#8a5a32"), 0, -0.08, -0.13); add(new THREE.SphereGeometry(0.155, 16, 8), M("#8a5a32"), 0, -0.08, -0.13).scale.set(1, 1.6, 1); for (const y of [-0.25, 0.09]) add(new THREE.TorusGeometry(0.16, 0.012, 6, 20), M("#3a3a3a", { metalness: 0.7 }), 0, y, -0.13, Math.PI / 2); straps(); break; }
    case "pizza": { box(0.36, 0.36, 0.05, M("#d8b880"), 0, -0.06, -0.1); box(0.2, 0.06, 0.005, M("#c82a2a"), 0, 0.02, -0.128); round(0.04, 0.04, 0.01, M("#c82a2a"), -0.08, -0.12, -0.128); straps(); break; }
    case "aquarium": { add(new THREE.BoxGeometry(0.32, 0.36, 0.2), M("#a8d8ff", { transparent: true, opacity: 0.35, roughness: 0.05 }), 0, -0.06, -0.12); box(0.3, 0.2, 0.18, M("#2a7ad8", { transparent: true, opacity: 0.5 }), 0, -0.14, -0.12);
      for (const [x, y, c] of [[-0.06, -0.12, "#ff8a2a"], [0.07, -0.06, "#ffd040"]]) { round(0.07, 0.04, 0.02, M(c), x, y, -0.12); } box(0.34, 0.03, 0.22, M("#2a2a2a"), 0, 0.12, -0.12); straps(); break; }
    case "bouclier": { add(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 24), M("#a8402a"), 0, -0.05, -0.13, Math.PI / 2); add(new THREE.SphereGeometry(0.06, 12, 8), M("#c8ccd0", { metalness: 0.9, roughness: 0.3 }), 0, -0.05, -0.16); add(new THREE.TorusGeometry(0.26, 0.015, 6, 28), M("#7a7a7a", { metalness: 0.8 }), 0, -0.05, -0.13); for (let k = 0; k < 4; k++) box(0.03, 0.5, 0.01, M("#e8d8a8"), 0, -0.05, -0.152).rotation.z = k * Math.PI / 4; break; }
    case "pique": { box(0.34, 0.24, 0.2, M("#b8864a"), 0, -0.12, -0.12); box(0.36, 0.04, 0.22, M("#c82a2a"), 0, 0.01, -0.12); add(new THREE.TorusGeometry(0.12, 0.012, 6, 16, Math.PI), M("#8a5a2a"), 0, 0.02, -0.12); straps(); break; }
    case "coquillage": { for (let k = 0; k < 7; k++) { const r = add(new THREE.ConeGeometry(0.06, 0.42, 6), M(k % 2 ? "#f0c8c0" : "#e8a8a0"), (k - 3) * 0.045, -0.08, -0.11, 0, 0, (k - 3) * 0.16); r.scale.z = 0.5; } round(0.2, 0.08, 0.08, M("#e8b0a8"), 0, -0.28, -0.1); straps(); break; }
    case "radio": { box(0.4, 0.24, 0.12, M("#2a2d33"), 0, -0.05, -0.1); for (const x of [-0.12, 0.12]) add(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 18), M("#9aa1a8", { metalness: 0.7 }), x, -0.06, -0.165, Math.PI / 2); box(0.12, 0.05, 0.01, M("#3ad8ff", { emissive: "#3ad8ff", emissiveIntensity: 0.8 }), 0, 0.03, -0.165); add(new THREE.TorusGeometry(0.14, 0.012, 6, 16, Math.PI), M("#9aa1a8", { metalness: 0.7 }), 0, 0.08, -0.1); straps(); break; }
    case "sapin": { for (let k = 0; k < 3; k++) add(new THREE.ConeGeometry(0.2 - k * 0.05, 0.22, 10), M("#2e6b3a"), 0, -0.15 + k * 0.14, -0.14); add(new THREE.OctahedronGeometry(0.035), M("#ffd040", { emissive: "#ffb020", emissiveIntensity: 1 }), 0, 0.22, -0.14); for (const [x, y, c] of [[-0.1, -0.15, "#c82a2a"], [0.08, -0.05, "#2a6ad8"], [-0.04, 0.03, "#e8c020"]]) round(0.04, 0.04, 0.04, M(c, { metalness: 0.5 }), x, y, -0.22); straps(); break; }
    case "parachute": { box(0.32, 0.4, 0.14, M("#5a6a3a"), 0, -0.08, -0.09); round(0.3, 0.12, 0.12, M("#4a5a2a"), 0, 0.14, -0.1); add(new THREE.TorusGeometry(0.03, 0.01, 6, 12), M("#c82a2a"), 0.12, -0.08, -0.17); straps(); break; }
    case "poubelle": { round(0.36, 0.46, 0.22, M("#1a1a1c", { roughness: 0.35 }), 0, -0.08, -0.12); add(new THREE.ConeGeometry(0.06, 0.12, 6), M("#1a1a1c"), 0, 0.2, -0.12); straps(); break; }
    case "panda": { const w = M("#f4f4f0", { roughness: 1 }), k = M("#1a1a1a", { roughness: 1 }); round(0.28, 0.3, 0.2, w, 0, -0.12, -0.1); round(0.24, 0.22, 0.18, w, 0, 0.12, -0.1); for (const x of [-0.09, 0.09]) { round(0.08, 0.08, 0.06, k, x, 0.22, -0.1); round(0.06, 0.07, 0.03, k, x * 0.6, 0.13, -0.18); round(0.09, 0.15, 0.08, k, x * 1.5, -0.12, -0.16); } round(0.04, 0.03, 0.02, k, 0, 0.08, -0.195); straps(); break; }
    case "ruche": { for (let k = 0; k < 4; k++) add(new THREE.TorusGeometry(0.15 - Math.abs(k - 1.5) * 0.02, 0.05, 8, 18), M("#e0a830"), 0, -0.22 + k * 0.1, -0.12, Math.PI / 2); round(0.05, 0.05, 0.02, M("#3a2a1a"), 0, -0.12, -0.22); for (const [x, y] of [[0.2, 0.1], [-0.18, -0.05]]) { round(0.04, 0.03, 0.03, M("#f0c020"), x, y, -0.2); } straps(); break; }
    case "cactus": { add(new THREE.CylinderGeometry(0.13, 0.1, 0.16, 12), M("#c8643a"), 0, -0.26, -0.12); add(new THREE.CapsuleGeometry(0.07, 0.3, 6, 10), M("#3a8a3a"), 0, 0.0, -0.12); for (const x of [-1, 1]) { const a = add(new THREE.CapsuleGeometry(0.04, 0.1, 6, 8), M("#3a8a3a"), x * 0.1, 0.02, -0.12); a.rotation.z = -x * 0.9; } round(0.04, 0.03, 0.04, M("#f070a0"), 0, 0.22, -0.12); straps(); break; }
    case "violon": { const c = M("#3a2418", { roughness: 0.5 }); round(0.26, 0.5, 0.12, c, 0, -0.08, -0.1); box(0.07, 0.3, 0.07, c, 0, 0.3, -0.1); for (const y of [-0.08, 0.1]) add(new THREE.TorusGeometry(0.06, 0.01, 6, 14), M("#c8a040", { metalness: 0.8 }), 0.09, y, -0.17, Math.PI / 2); straps(); break; }
    case "lanterne": { const fr = M("#2a2a2a", { metalness: 0.6, roughness: 0.4 }); box(0.2, 0.02, 0.2, fr, 0, 0.12, -0.14); box(0.22, 0.02, 0.22, fr, 0, -0.18, -0.14); add(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 12), M("#ffcf6a", { emissive: "#ff9a20", emissiveIntensity: 1.4, transparent: true, opacity: 0.85 }), 0, -0.03, -0.14);
      for (const [x, z] of [[-0.09, -0.05], [0.09, -0.05], [-0.09, -0.23], [0.09, -0.23]]) box(0.015, 0.3, 0.015, fr, x, -0.03, z); add(new THREE.TorusGeometry(0.05, 0.008, 6, 12, Math.PI), fr, 0, 0.13, -0.14); straps(); break; }
    case "bouee": { add(new THREE.TorusGeometry(0.2, 0.08, 12, 26), M("#ffd23a", { roughness: 0.3 }), 0, -0.05, -0.12); round(0.14, 0.13, 0.13, M("#ffd23a", { roughness: 0.3 }), 0, 0.2, -0.12); round(0.07, 0.03, 0.06, M("#ff8a1a"), 0, 0.19, -0.2); for (const x of [-0.035, 0.035]) round(0.02, 0.02, 0.01, M("#111"), x, 0.23, -0.18); straps(); break; }
    case "skate": { box(0.2, 0.62, 0.025, M("#2a2a2e"), 0, -0.05, -0.1); box(0.16, 0.5, 0.004, M("#ff3a8a"), 0, -0.05, -0.115); for (const y of [-0.28, 0.18]) for (const x of [-0.07, 0.07]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), M("#f4f4f0"), x, y, -0.135, 0, 0, Math.PI / 2); straps(); break; }
    case "fourreau": { add(new THREE.CylinderGeometry(0.03, 0.025, 0.85, 10), M("#1a1414", { roughness: 0.4 }), 0, 0.0, -0.1, 0, 0, 0.6); add(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 8), M("#8a1a1a"), -0.3, 0.42, -0.1, 0, 0, 0.6); add(new THREE.BoxGeometry(0.1, 0.012, 0.06), M("#c8a040", { metalness: 0.8 }), -0.23, 0.32, -0.1, 0, 0, 0.6); straps(); break; }
    case "carquois": { add(new THREE.CylinderGeometry(0.08, 0.07, 0.5, 14), M("#6a4426"), 0.04, -0.05, -0.12, 0, 0, 0.2); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; add(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 4), M("#c8a070"), -0.01 + Math.cos(a) * 0.03, 0.3, -0.12 + Math.sin(a) * 0.03, 0, 0, 0.2); add(new THREE.ConeGeometry(0.02, 0.05, 4), M(i % 2 ? "#c82a2a" : "#f4f4f0"), -0.04 + Math.cos(a) * 0.03, 0.46, -0.12 + Math.sin(a) * 0.03, 0, 0, 0.2); } straps(); break; }
    case "valise": { box(0.38, 0.48, 0.18, M("#2a5a8a", { roughness: 0.4 }), 0, -0.08, -0.11); for (const x of [-0.12, 0, 0.12]) box(0.02, 0.48, 0.19, M("#1a3a5a"), x, -0.08, -0.11); add(new THREE.TorusGeometry(0.05, 0.01, 6, 12, Math.PI), M("#222"), 0, 0.17, -0.11); for (const [x, y, c] of [[-0.08, 0, "#ffd23a"], [0.08, -0.15, "#ff6a8a"]]) box(0.1, 0.07, 0.005, M(c), x, y, -0.205); straps(); break; }
    case "drone": { box(0.12, 0.05, 0.12, M("#e8ecef", { metalness: 0.4, roughness: 0.3 }), 0, 0.22, -0.22); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { box(0.16, 0.012, 0.016, M("#2a2a2e"), x * 0.07, 0.23, -0.22 + z * 0.07).rotation.y = x * z * 0.785; add(new THREE.CylinderGeometry(0.05, 0.05, 0.004, 14), M("#9fdcff", { transparent: true, opacity: 0.4 }), x * 0.12, 0.25, -0.22 + z * 0.12); }
      add(new THREE.SphereGeometry(0.014, 8, 6), M("#3aff6a", { emissive: "#3aff6a", emissiveIntensity: 2 }), 0, 0.22, -0.155); box(0.2, 0.22, 0.08, M("#2a2a2e"), 0, -0.08, -0.06); straps(); break; }
    case "cible": { for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(0.25 - i * 0.05, 0.25 - i * 0.05, 0.03 + i * 0.004, 24), M(i % 2 ? "#f4f4f0" : "#c8202a"), 0, -0.04, -0.12 - i * 0.002, Math.PI / 2); add(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 5), M("#6a4426"), 0.02, -0.02, -0.22, Math.PI / 2 - 0.3, 0.3); straps(); break; }
    case "coeur": { const hm = M("#e0283c", { emissive: "#600010", emissiveIntensity: 0.6, roughness: 0.35 }); for (const x of [-0.08, 0.08]) round(0.2, 0.2, 0.14, hm, x, 0.02, -0.12); add(new THREE.ConeGeometry(0.19, 0.26, 4), hm, 0, -0.16, -0.12, 0, Math.PI / 4, Math.PI).scale.z = 0.55; straps(); g.userData.beat = true; break; }
    case "oeuf": { round(0.3, 0.42, 0.26, M("#3a8a5a", { roughness: 0.35, metalness: 0.2 }), 0, -0.04, -0.14); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; round(0.05, 0.05, 0.03, M("#8aff6a", { emissive: "#3aff6a", emissiveIntensity: 0.8 }), Math.cos(a) * 0.12, -0.04 + Math.sin(a) * 0.16, -0.24); } straps(); break; }
    case "champignon": { add(new THREE.CylinderGeometry(0.07, 0.09, 0.26, 12), M("#f4ecd8"), 0, -0.16, -0.12); round(0.38, 0.2, 0.3, M("#d8202a", { roughness: 0.5 }), 0, 0.04, -0.12); for (const [x, y] of [[-0.1, 0.1], [0.08, 0.12], [0, 0.07], [0.13, 0.04], [-0.14, 0.03]]) round(0.05, 0.03, 0.03, M("#ffffff"), x, y, -0.24); straps(); break; }
    case "glace": { add(new THREE.ConeGeometry(0.12, 0.38, 14), M("#d8a058"), 0, -0.14, -0.12, Math.PI); for (const [y, c] of [[0.1, "#ff9ac8"], [0.24, "#fff0d0"], [0.37, "#7a4a2a"]]) round(0.24, 0.17, 0.22, M(c, { roughness: 0.6 }), 0, y, -0.12); add(new THREE.SphereGeometry(0.03, 8, 6), M("#d8202a"), 0, 0.47, -0.12); straps(); break; }
    case "aileron": { const fin = add(new THREE.ConeGeometry(0.16, 0.5, 4), M("#5a6a7a", { roughness: 0.45 }), 0, 0.12, -0.12, 0, 0, 0); fin.scale.set(0.25, 1, 1.4); box(0.3, 0.3, 0.12, M("#4a5a6a"), 0, -0.14, -0.08); straps(); break; }
    case "cadeau": { box(0.36, 0.36, 0.22, M("#3a8aff"), 0, -0.08, -0.12); box(0.05, 0.37, 0.23, M("#ffd23a"), 0, -0.08, -0.12); box(0.37, 0.05, 0.23, M("#ffd23a"), 0, -0.08, -0.12); for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.06, 0.018, 6, 14), M("#ffd23a"), s * 0.06, 0.14, -0.12, 0, 0, s * 0.6); straps(); break; }
    case "s0_reacteur": { const sh = M("#1a2a6a", { metalness: 0.7, roughness: 0.3 }), glw = M("#7af0ff", { emissive: "#7af0ff", emissiveIntensity: 2.2 }); box(0.3, 0.38, 0.14, sh, 0, -0.06, -0.09);
      for (const x of [-0.1, 0.1]) { add(new THREE.CylinderGeometry(0.06, 0.07, 0.36, 14), sh, x, -0.08, -0.2); add(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 14), glw, x, -0.27, -0.2); add(new THREE.TorusGeometry(0.062, 0.008, 6, 16), M("#ff6ad5", { emissive: "#ff6ad5", emissiveIntensity: 1.6 }), x, 0.02, -0.2, Math.PI / 2); }
      box(0.06, 0.2, 0.01, glw, 0, 0.0, -0.165); straps(); g.userData.glow = true; break; }
    case "glaciere": { box(0.38, 0.28, 0.2, M("#2a6ad8"), 0, -0.08, -0.11); box(0.4, 0.06, 0.22, M("#f4f4f0"), 0, 0.09, -0.11); box(0.2, 0.03, 0.04, M("#f4f4f0"), 0, 0.14, -0.11); straps(); break; }
    default: return null;
  }
  return cacheAccessory(key,g);
}
