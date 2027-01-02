#!/usr/bin/env node
// =====================================================================================================
//  PROTOTYPE : héberger un serveur de jeu sur son PC. Gratuit, sans carte, sans compte, sans rien ouvrir sur la box,
//  ouvert à tous (chaque nouveau serveur reçoit automatiquement son code d'hébergement).
//
//  - le jeu tourne en arrière-plan sur ce PC (aucune fenêtre) et n'écoute que sur 127.0.0.1 ;
//  - il démarre tout seul avec Windows et empêche la mise en veille du PC tant qu'il tourne (l'écran s'éteint normalement) ;
//  - un tunnel Cloudflare gratuit (« quick tunnel », sans compte) lui donne une adresse publique HTTPS/WSS ; le lanceur
//    mesure la latence comme un joueur et rouvre le tunnel si Cloudflare passe par une entrée lointaine ;
//  - il s'annonce (annonce signée) auprès des serveurs du jeu : il apparaît dans Paramètres > Serveur avec son ping ;
//  - il suit la version du serveur principal (mise à jour quand personne n'est en partie), lanceur compris ;
//  - s'il s'arrête, les joueurs reviennent tout seuls sur le serveur principal.
//
//  « Serveur maison » (public/heberger-prototype.cmd) lance ce script sans option : il démarre le serveur en arrière-plan
//  s'il ne tourne pas, puis affiche son état avec un petit menu (arrêter, journal, veille du PC).
//    --background [--quiet]  démarre en arrière-plan et rend la main (--quiet : rien à l'écran, démarrage de Windows)
//    --stop                  arrête le serveur et son démarrage automatique
//    --status                affiche l'état du serveur
//    --foreground            fait tourner le serveur dans cette fenêtre (dépannage)
//    --setup [--code X]      refait les réglages (nom, pays, démarrage automatique) · --code : utiliser ce code
//    --invite [nom]          créateur du jeu : crée un code d'hébergement à donner
//    --local · --port N      test sans tunnel (accepté seulement par un serveur de développement) · port local (2580)
//  Réglages et journal (jamais publiés) : %LOCALAPPDATA%\PROTOTYPE (Windows) ou ~/.prototype
// =====================================================================================================
const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto"), readline = require("readline");
const { spawn, fork, spawnSync } = require("child_process");

const REPO = "AbyssMesCouilles/game-server", MAIN_HUB = "wss://game-server-jxzl.onrender.com";
const WIN = process.platform === "win32";
const ARGS = process.argv.slice(2), has = f => ARGS.includes(f), arg = f => { const i = ARGS.indexOf(f); return i >= 0 && ARGS[i + 1] && !ARGS[i + 1].startsWith("--") ? ARGS[i + 1] : ""; };
const HOME = process.env.PROTO_HOME ? path.resolve(process.env.PROTO_HOME) : WIN ? path.join(process.env.LOCALAPPDATA || os.homedir(), "PROTOTYPE") : path.join(os.homedir(), ".prototype");
// Lancé depuis le dépôt (tools/host.js) : on utilise ce code tel quel. Lancé seul (%LOCALAPPDATA%\PROTOTYPE\host.js) :
// le jeu est téléchargé dans HOME/app et suit la version du serveur principal.
const IN_REPO = fs.existsSync(path.join(__dirname, "..", "src", "index.js"));
const ROOT = IN_REPO ? path.join(__dirname, "..") : path.join(HOME, "app");
const F = n => path.join(HOME, n);
const CFG_FILE = F("host.json"), PID_FILE = F("serveur.pid"), STATUS_FILE = F("status.json"), STOP_FILE = F("stop.flag"), LOG_FILE = F("serveur.log");
const DAEMON = has("--daemon"), SERVING = DAEMON || has("--foreground"), LOCAL = has("--local");
const PASS = [...(LOCAL ? ["--local"] : []), ...(arg("--port") ? ["--port", arg("--port")] : [])]; // options gardées par le serveur en arrière-plan
const TTY = !!process.stdout.isTTY;
const C = Object.fromEntries(Object.entries({ dim: "\x1b[2m", cyan: "\x1b[36m", green: "\x1b[32m", yellow: "\x1b[33m", red: "\x1b[31m", bold: "\x1b[1m", off: "\x1b[0m" }).map(([k, v]) => [k, TTY ? v : ""]));
const log = (...a) => console.log(`${C.dim}${TTY ? new Date().toLocaleTimeString("fr-CH") : new Date().toLocaleString("fr-CH")}${C.off}`, ...a);
const warn = m => log(`${C.yellow}⚠ ${m}${C.off}`);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hmac = (key, data) => crypto.createHmac("sha256", key).update(data).digest("base64url");
const httpOf = u => u.replace(/^ws/, "http").replace(/[/]+$/, "");
let stopping = false;
function fail(msg) { console.log(`\n${C.red}✗ ${msg}${C.off}\n`); writeStatus({ state: "error", error: msg }); stopping = true; process.exit(1); }

fs.mkdirSync(HOME, { recursive: true });
if (!IN_REPO) process.chdir(HOME); // le dossier du jeu peut être remplacé pendant une mise à jour : on n'y reste pas

// Pays proposés (drapeaux dessinés par le jeu : les drapeaux emoji ne s'affichent pas sous Windows)
const COUNTRIES = [["CH", "Suisse"], ["FR", "France"], ["IT", "Italie"], ["DE", "Allemagne"], ["AT", "Autriche"], ["LI", "Liechtenstein"], ["BE", "Belgique"], ["LU", "Luxembourg"], ["NL", "Pays-Bas"], ["ES", "Espagne"], ["PT", "Portugal"], ["PL", "Pologne"], ["IE", "Irlande"], ["HU", "Hongrie"], ["RO", "Roumanie"], ["UA", "Ukraine"], ["DK", "Danemark"], ["SE", "Suède"], ["NO", "Norvège"], ["FI", "Finlande"], ["", "Autre"]];
const GUEST_KEY = /^([a-z0-9]{4,24})\.([A-Za-z0-9_-]{30,100})$/;

// ---------------------------------------------------------------------------------------------- réglages
let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(CFG_FILE, "utf8")); } catch {}
const saveCfg = () => fs.writeFileSync(CFG_FILE, JSON.stringify(cfg, null, 2) + "\n");
const cfgComplete = () => !!(cfg.secret || cfg.key) && !!cfg.name && cfg.country !== undefined && (!WIN || cfg.autostart !== undefined);
async function ask(q) {
  if (!process.stdin.isTTY) fail(`Réglages incomplets (${CFG_FILE}) : lance « Serveur maison » une fois pour les remplir.`);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const a = await new Promise(r => rl.question(q, r)); rl.close(); return a.trim();
}
/** Code d'hébergement personnel, donné automatiquement par le serveur principal (hébergement ouvert à tous). */
async function register() {
  for (const hub of hubs()) {
    try {
      const r = await fetch(`${httpOf(hub)}/host/register`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: cfg.name }), signal: AbortSignal.timeout(70e3) });
      if (r.status === 429) fail("Trop de serveurs créés depuis cette connexion aujourd'hui : réessaie dans une heure.");
      const j = await r.json().catch(() => ({})); if (r.ok && GUEST_KEY.test(j.code || "")) { cfg.key = j.code; return; }
    } catch {}
  }
  fail("Impossible d'obtenir un code d'hébergement : le serveur principal ne répond pas. Réessaie dans une minute.");
}
async function setup() {
  console.log(`\n${C.bold}Réglages du serveur maison${C.off} ${C.dim}(une seule fois, à refaire avec --setup)${C.off}\n`);
  const code = arg("--code");
  if (code) { if (GUEST_KEY.test(code)) { cfg.key = code; delete cfg.secret; } else if (/^[A-Za-z0-9._~+/=-]{16,200}$/.test(code)) { cfg.secret = code; delete cfg.key; } else fail("Ce code n'a pas le bon format."); }
  if (!cfg.name || has("--setup")) cfg.name = (await ask("Nom du serveur, affiché dans le jeu (ex. Genève, Lausanne, Lyon) : ")).replace(/[<>]/g, "").slice(0, 24) || "Serveur maison";
  if (cfg.country === undefined || has("--setup")) {
    for (let i = 0; i < COUNTRIES.length; i += 3) console.log(COUNTRIES.slice(i, i + 3).map(([, n], j) => `  ${String(i + j + 1).padStart(2)}) ${n.padEnd(14)}`).join(""));
    const i = Number(await ask("Pays du serveur (numéro) : ")) - 1;
    cfg.country = (COUNTRIES[i] || COUNTRIES[COUNTRIES.length - 1])[0];
  }
  if (WIN && (cfg.autostart === undefined || has("--setup"))) cfg.autostart = !/^n/i.test(await ask("Démarrer le serveur tout seul avec Windows, en arrière-plan ? (O/n) : "));
  if (!cfg.secret && !cfg.key) { log("🔑 Création de ton code d'hébergement…"); await register(); }
  saveCfg(); console.log(`${C.green}✓ Réglages enregistrés.${C.off}\n`);
}

// ---------------------------------------------------------------------------------------------- invitation (créateur du jeu)
async function invite() {
  if (!cfg.secret) fail("Seul le créateur du jeu (réglage « secret » = SAVE_SECRET) peut créer des codes d'hébergement.");
  const label = (arg("--invite") || await ask("Pour qui est ce code ? (pseudo de l'ami) : ")).slice(0, 40) || "ami";
  const id = Array.from(crypto.randomBytes(8), b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
  const code = `${id}.${hmac(cfg.secret, "host:" + id)}`;
  const file = F("invites.json"); let list = []; try { list = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  list.push({ id, label, date: new Date().toISOString().slice(0, 10) }); fs.writeFileSync(file, JSON.stringify(list, null, 2) + "\n");
  console.log(`\n${C.bold}Code d'hébergement pour ${label}${C.off}\n\n  ${C.cyan}${code}${C.off}\n\n  (L'hébergement est ouvert à tous : un code n'est utile que pour reprendre un serveur précis, avec --setup --code.)\n  ${C.dim}Pour retirer un code : ajoute son identifiant (« ${id} ») à REVOKED_HOSTS dans Render. Tous tes codes : ${file}${C.off}\n`);
}

// ---------------------------------------------------------------------------------------------- code du jeu (version du serveur principal)
const tarExe = () => { const sys = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe"); return WIN && fs.existsSync(sys) ? sys : "tar"; };
const lockHash = dir => { try { return crypto.createHash("sha256").update(fs.readFileSync(path.join(dir, "package-lock.json"))).digest("hex"); } catch { return ""; } };
const commitOf = dir => { try { return fs.readFileSync(path.join(dir, ".commit"), "utf8").trim(); } catch { return ""; } };
function npm(args, cwd) {
  const cli = path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
  const r = fs.existsSync(cli) ? spawnSync(process.execPath, [cli, ...args], { cwd, stdio: "inherit", windowsHide: true }) : spawnSync(WIN ? "npm.cmd" : "npm", args, { cwd, stdio: "inherit", shell: WIN, windowsHide: true });
  if (r.status !== 0) throw new Error("installation des dépendances impossible (npm)");
}
function hubs() {
  if (process.env.PROTO_HUBS) return process.env.PROTO_HUBS.split(",").map(s => s.trim()).filter(Boolean);
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, "shared", "servers.json"), "utf8")).list.map(s => s.url); } catch { return [MAIN_HUB]; }
}
async function targetCommit() {
  for (const hub of hubs()) { // la version que fait tourner le serveur principal (celle des joueurs)
    try { const j = await (await fetch(`${httpOf(hub)}/version`, { cache: "no-store", signal: AbortSignal.timeout(70e3) })).json(); if (/^[0-9a-f]{40}$/.test(j.commit || "")) return j.commit; } catch {}
  }
  try { const t = (await (await fetch(`https://api.github.com/repos/${REPO}/commits/main`, { headers: { accept: "application/vnd.github.sha" }, signal: AbortSignal.timeout(15e3) })).text()).trim(); if (/^[0-9a-f]{40}$/.test(t)) return t; } catch {}
  return "";
}
/** Ce qu'un serveur maison ne sert jamais : bande-annonce, launcher, modèles d'origine, tests (environ 75 Mo). */
const INUTILE = ["public/video", "desktop", "test", "docs", "release"];
/** Télécharge une version du jeu dans HOME/app-next, prête à remplacer HOME/app. */
async function prepare(commit) {
  const next = F("app-next"), tgz = F("app.tgz");
  fs.rmSync(next, { recursive: true, force: true }); fs.mkdirSync(next);
  const r = await fetch(`https://codeload.github.com/${REPO}/tar.gz/${commit}`, { signal: AbortSignal.timeout(180e3) });
  if (!r.ok) throw new Error(`téléchargement du jeu impossible (${r.status})`);
  fs.writeFileSync(tgz, Buffer.from(await r.arrayBuffer()));
  const x = spawnSync(tarExe(), ["-xzf", tgz, "-C", next, "--strip-components=1", ...INUTILE.map(p => "--exclude=*/" + p)], { stdio: "inherit", windowsHide: true }); fs.rmSync(tgz, { force: true });
  if (x.status !== 0 || !fs.existsSync(path.join(next, "src", "index.js"))) throw new Error("archive du jeu invalide");
  if (!(lockHash(next) === lockHash(ROOT) && fs.existsSync(path.join(ROOT, "node_modules", "colyseus")))) npm(["ci", "--omit=dev", "--no-audit", "--no-fund", "--loglevel=error"], next);
  fs.writeFileSync(path.join(next, ".commit"), commit);
}
/** Remplace HOME/app par HOME/app-next (le serveur de jeu doit être arrêté). */
function swapApp() {
  const next = F("app-next"), old = F("app-old");
  if (!fs.existsSync(path.join(next, "node_modules")) && fs.existsSync(path.join(ROOT, "node_modules"))) fs.renameSync(path.join(ROOT, "node_modules"), path.join(next, "node_modules"));
  fs.rmSync(old, { recursive: true, force: true });
  if (fs.existsSync(ROOT)) fs.renameSync(ROOT, old);
  fs.renameSync(next, ROOT);
  fs.rmSync(old, { recursive: true, force: true, maxRetries: 5 });
}
// le lanceur lui-même suit aussi la version du jeu
const hostChanged = () => { if (IN_REPO) return false; try { return fs.readFileSync(path.join(ROOT, "tools", "host.js"), "utf8") !== fs.readFileSync(__filename, "utf8"); } catch { return false; } };
function installNewHost() { fs.copyFileSync(path.join(ROOT, "tools", "host.js"), __filename + ".new"); fs.renameSync(__filename + ".new", __filename); }

// ---------------------------------------------------------------------------------------------- tunnel Cloudflare
async function cloudflared() {
  const exe = F(WIN ? "cloudflared.exe" : "cloudflared");
  if (fs.existsSync(exe) && fs.statSync(exe).size > 1e6) return exe;
  const name = WIN ? "cloudflared-windows-amd64.exe" : process.platform === "linux" ? `cloudflared-linux-${process.arch === "arm64" ? "arm64" : "amd64"}` : "";
  if (!name) fail("Système non pris en charge pour le tunnel (Windows ou Linux).");
  log("⬇️  Téléchargement du tunnel Cloudflare (cloudflared, officiel, une seule fois)…");
  const r = await fetch(`https://github.com/cloudflare/cloudflared/releases/latest/download/${name}`, { signal: AbortSignal.timeout(300e3) });
  if (!r.ok) throw new Error(`téléchargement de cloudflared impossible (${r.status})`);
  fs.writeFileSync(exe + ".part", Buffer.from(await r.arrayBuffer()));
  fs.renameSync(exe + ".part", exe); if (!WIN) fs.chmodSync(exe, 0o755);
  return exe;
}
function startTunnel(exe, port, metrics) {
  return new Promise((resolve, reject) => {
    const p = spawn(exe, ["tunnel", "--no-autoupdate", "--metrics", `127.0.0.1:${metrics}`, "--url", `http://127.0.0.1:${port}`], { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    let found = false, tail = "";
    const t = setTimeout(() => { if (!found) { p.kill(); reject(new Error("le tunnel n'a pas donné d'adresse")); } }, 60e3);
    const onData = d => {
      const s = String(d); tail = (tail + s).slice(-2000);
      const m = !found && s.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
      if (m) { found = true; clearTimeout(t); resolve({ proc: p, url: m[0] }); }
    };
    p.stdout.on("data", onData); p.stderr.on("data", onData);
    p.on("exit", code => { clearTimeout(t); if (!found) reject(new Error(`cloudflared s'est arrêté (code ${code}) : ${tail.slice(-200)}`)); });
  });
}
// Entrée du réseau Cloudflare utilisée par le tunnel (lue dans les métriques de cloudflared) : son nom pour l'affichage
const EDGES = { zrh: "Zurich", gva: "Genève", mxp: "Milan", mil: "Milan", fra: "Francfort", muc: "Munich", str: "Stuttgart", dus: "Düsseldorf", ham: "Hambourg", ber: "Berlin", vie: "Vienne", cdg: "Paris", par: "Paris", lys: "Lyon", mrs: "Marseille", ams: "Amsterdam", bru: "Bruxelles", lux: "Luxembourg", lhr: "Londres", man: "Manchester", mad: "Madrid", bcn: "Barcelone", lis: "Lisbonne", fco: "Rome", prg: "Prague", waw: "Varsovie", cph: "Copenhague", arn: "Stockholm", osl: "Oslo", hel: "Helsinki", dub: "Dublin", bud: "Budapest", otp: "Bucarest", kbp: "Kyiv" };
async function edgeOf(metrics) {
  for (let i = 0; i < 15; i++) {
    try { const m = (await (await fetch(`http://127.0.0.1:${metrics}/metrics`, { signal: AbortSignal.timeout(2000) })).text()).match(/edge_location="([a-z]+)\d*"\} 1/); if (m) return EDGES[m[1]] || m[1].toUpperCase(); } catch {}
    await sleep(1000);
  }
  return "";
}
/** Aller-retour d'un message WebSocket par l'adresse publique, comme un joueur (meilleur de 6) : null si impossible. */
function selfRtt(wss) {
  if (typeof WebSocket !== "function") return Promise.resolve(null); // Node trop ancien : pas de mesure
  return new Promise(res => {
    let ws = null, t0 = 0, n = 0, best = Infinity, fin = false;
    const done = v => { if (fin) return; fin = true; clearTimeout(timer); try { ws?.close(); } catch {} res(v); };
    const timer = setTimeout(() => done(best < Infinity ? Math.round(best) : null), 12000);
    try { ws = new WebSocket(`${wss}/__ping`); } catch { return done(null); }
    const send = () => { t0 = performance.now(); ws.send("p" + n); };
    ws.onopen = send;
    ws.onmessage = e => { if (e.data !== "p" + n) return done(null); best = Math.min(best, performance.now() - t0); if (++n < 6) setTimeout(send, 100); else done(Math.round(best)); };
    ws.onerror = () => done(null);
  });
}
/** Attend que l'adresse du tunnel existe dans le DNS public (vérifié par DNS-over-HTTPS) : si ce PC la demandait trop tôt,
 *  Windows garderait « introuvable » en cache plusieurs minutes, et ton propre jeu n'arriverait pas à s'y connecter. */
async function waitDns(host, secondes = 90) {
  for (const fin = Date.now() + secondes * 1000; Date.now() < fin && !stopping;) {
    try {
      const j = await (await fetch(`https://cloudflare-dns.com/dns-query?name=${host}&type=A`, { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(4000) })).json();
      if (j.Status === 0 && (j.Answer || []).some(a => a.type === 1)) return true;
    } catch {}
    await sleep(2000);
  }
  return false;
}
/** Cloudflare refuse (« 429 ») quand on lui demande trop d'adresses : insister prolonge le blocage. On attend de plus en plus longtemps. */
const trop = e => /\b429\b|too many requests|rate.?limit/i.test(String(e?.message || e));
const ATTENTES = [6, 12, 25, 45, 60]; let refus = 0;
/** Ouvre le tunnel. Un seul nouvel essai pour une entrée plus proche, et seulement si la latence est vraiment mauvaise (plus de 90 ms). */
async function openBestTunnel(exe) {
  const metrics = i => 20300 + (PORT % 1000) * 3 + i;
  let best = null;
  for (let i = 1; i <= 2; i++) {
    let t;
    try { log(i === 1 ? "🌐 Ouverture du tunnel…" : "🌐 Nouvel essai pour une entrée plus proche…"); t = await startTunnel(exe, PORT, metrics(i)); }
    catch (e) {
      if (trop(e)) { if (best) return best; refus++; throw e; }
      warn(e.message); if (best) return best; await sleep(8000); continue;
    }
    refus = 0; t.edge = await edgeOf(metrics(i));
    // Panne vue le 29/12 pendant neuf heures : le tunnel s'ouvre, mais Cloudflare ne crée jamais son adresse. On garde ce tunnel huit
    // minutes au lieu d'en redemander un autre sans arrêt (trop de demandes, et Cloudflare finit par tout refuser).
    if (!(await waitDns(new URL(t.url).hostname, best ? 60 : 480))) { t.proc.kill(); if (best) return best; throw Object.assign(new Error("Cloudflare n'a pas créé l'adresse du tunnel."), { panne: true }); }
    await waitHealth(t.url, 20, 1500);
    t.rtt = await selfRtt(t.url.replace(/^https/, "wss"));
    log(`   entrée Cloudflare : ${t.edge || "?"} · ${t.rtt != null ? `${t.rtt} ms aller-retour` : "latence non mesurée"}`);
    if (!best || (t.rtt ?? 999) < (best.rtt ?? 999)) { best?.proc.kill(); best = t; } else t.proc.kill();
    if (best.rtt != null && best.rtt <= 90) break;
  }
  return best;
}
/** Cloudflare donne une entrée au hasard : Genève (20 ms) ou Amsterdam (50 ms) pour le même PC. Quand la nôtre est loin et que PERSONNE n'est
 *  connecté, on en demande une autre, et on ne change que si elle est nettement meilleure. Six essais par jour au plus : au-delà, Cloudflare bloque. */
const BON = 35; let essais = [], cherche = false;
async function rapproche(exe) {
  if (cherche || stopping || !tunnelProc || tunnelRtt == null || tunnelRtt <= BON) return; const t = Date.now(); essais = essais.filter(x => t - x < 24 * 3600e3);
  if (essais.length >= 6 || essais.length && t - essais.at(-1) < (essais.length < 3 ? 60e3 : 3600e3)) return; if ((await stats())?.online !== 0) return;
  cherche = true; essais.push(t); let n = null;
  try {
    const port = 20300 + (PORT % 1000) * 3 + 10 + essais.length; n = await startTunnel(exe, PORT, port); n.edge = await edgeOf(port);
    if (!(await waitDns(new URL(n.url).hostname, 60)) || !(await waitHealth(n.url, 12, 1500))) throw new Error("adresse pas prête");
    n.rtt = await selfRtt(n.url.replace(/^https/, "wss")); log(`   autre entrée essayée : ${n.edge || "?"} · ${n.rtt ?? "?"} ms (actuelle : ${tunnelRtt} ms)`);
    if (stopping || n.rtt == null || n.rtt > tunnelRtt - 10 || (await stats())?.online !== 0) return;
    const vieux = tunnelProc; adopte(exe, n); n = null; tellSelf(); online(); await announce(); setTimeout(() => { try { vieux.kill(); } catch {} }, 5000);
  } catch (e) { if (trop(e)) essais.push(t, t, t, t, t, t); } finally { try { n?.proc.kill(); } catch {} cherche = false; }
}
let tunnelInfo = "", tunnelRtt = null;
/** Ce tunnel devient celui du serveur ; s'il se ferme tout seul, on en rouvre un. */
function adopte(exe, t) {
  const me = tunnelProc = t.proc; wsUrl = t.url.replace(/^https/, "wss"); tunnelRtt = t.rtt ?? null; tunnelInfo = [t.edge && `entrée ${t.edge}`, t.rtt != null && `${t.rtt} ms`].filter(Boolean).join(" · ");
  me.on("exit", code => {
    if (stopping || me !== tunnelProc) return;
    warn(`Le tunnel s'est fermé (code ${code}) : réouverture…`); writeStatus({ state: "starting" });
    useTunnel(exe).then(() => { tellSelf(); online(); announce(); });
  });
}
/** Tunnel ouvert et surveillé : s'il se ferme, il est rouvert (nouvelle adresse, annoncée tout de suite). */
async function useTunnel(exe) {
  for (;;) {
    let bloque = false, panne = false;
    const best = await openBestTunnel(exe).catch(e => { bloque = trop(e); panne = !!e?.panne; if (!bloque && !panne) warn(e.message); return null; });
    if (best) {
      adopte(exe, best); return;
    }
    if (!DAEMON) fail("Impossible d'ouvrir le tunnel Cloudflare. Réessaie dans quelques minutes.");
    const min = bloque ? ATTENTES[Math.min(refus, ATTENTES.length) - 1] || 6 : 2, reprise = Date.now() + min * 60e3;
    warn(bloque ? `Cloudflare limite les nouvelles adresses en ce moment : nouvel essai à ${new Date(reprise).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}. Ton serveur reviendra tout seul.` : panne ? `Panne chez Cloudflare : ils ouvrent le tunnel sans créer son adresse. Nouvel essai à ${new Date(reprise).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}. Ton serveur reviendra tout seul.` : `Tunnel impossible pour l'instant (connexion internet ?) : nouvel essai dans ${min} minutes.`);
    writeStatus({ state: "starting", retry: reprise, limited: bloque });
    while (Date.now() < reprise && !stopping) await sleep(5000);
    await checkUpdate(); // une correction du lanceur doit arriver même sans tunnel
    writeStatus({ retry: 0, limited: false });
  }
}

// ---------------------------------------------------------------------------------------------- serveur de jeu
let game = null, tunnelProc = null, awakeProc = null, PORT = 2580, INFO = null, wsUrl = "";
function startGame() {
  const env = { ...process.env, NODE_ENV: "production", PORT: String(PORT), HOST: "127.0.0.1", SERVER_ID: INFO.id, ACCOUNTS_FILE: F("accounts.json"), PROTO_HUBS: hubs().join(",") };
  for (const k of ["DEV_TOOLS", "RENDER", "DATABASE_URL", "RENDER_SERVICE_ID", "SAVE_SECRET", "SAVE_SECRETS", "HOST_KEY", "REVOKED_HOSTS", "GAME_SERVERS"]) delete env[k];
  if (cfg.secret) { env.SAVE_SECRET = cfg.secret; if (cfg.old) env.SAVE_SECRETS = cfg.old; } else env.HOST_KEY = cfg.key;
  if (cfg.direct === false) env.DIRECT = "0"; // « "direct": false » dans host.json : tout le monde passe par le tunnel
  const me = game = fork(path.join(ROOT, "src", "index.js"), [], { cwd: ROOT, env, stdio: ["ignore", "pipe", "pipe", "ipc"], windowsHide: true });
  tellSelf();
  const out = d => String(d).split(/\r?\n/).forEach(l => { if (/[A-Za-zÀ-ÿ]{3}/.test(l) && !/colyseus|sponsor|star on GitHub|Multiplayer Framework/i.test(l)) log(`${C.dim}[jeu]${C.off} ${l.trim()}`); });
  me.stdout.on("data", out); me.stderr.on("data", out);
  me.on("exit", code => { if (game === me) game = null; if (!stopping && !me.replaced) { warn(`Le serveur de jeu s'est arrêté (code ${code}) : redémarrage…`); setTimeout(() => !stopping && !game && startGame(), 2000); } });
}
function stopGame(proc = game) {
  return new Promise(res => {
    if (!proc || proc.exitCode !== null) return res();
    proc.once("exit", () => res());
    try { proc.send("shutdown"); } catch { proc.kill(); } // arrêt propre : les comptes sont écrits avant de quitter
    setTimeout(() => { try { proc.kill(); } catch {} }, 8000);
  });
}
async function waitHealth(url, tries, delay) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(`${url}/health`, { signal: AbortSignal.timeout(5000), cache: "no-store" }); if (r.ok && (await r.text()).trim() === "ok") return true; } catch {}
    await sleep(delay);
  }
  return false;
}
const stats = async () => { try { return await (await fetch(`http://127.0.0.1:${PORT}/stats`, { signal: AbortSignal.timeout(3000) })).json(); } catch { return null; } };

// ---------------------------------------------------------------------------------------------- annonce auprès des serveurs du jeu
const said = new Set(); const once = (k, f) => { if (!said.has(k)) { said.add(k); f(); } };
/** Le serveur de jeu affiche sa propre adresse publique dans sa liste (/servers). */
function tellSelf() { if (wsUrl) try { game?.send({ self: { ...INFO, url: wsUrl } }); } catch {} }
async function announce(bye = false) {
  if (!bye) tellSelf();
  const payload = JSON.stringify({ ...INFO, url: wsUrl, ts: Date.now(), bye });
  const body = cfg.secret ? { payload, sig: hmac(cfg.secret, payload) } : { payload, sig: hmac(cfg.key.split(".")[1], payload), h: INFO.id };
  await Promise.all(hubs().map(async hub => {
    const short = hub.replace(/^wss?:[/][/]/, "");
    try {
      const r = await fetch(`${httpOf(hub)}/servers/announce`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(bye ? 3000 : 70e3) });
      if (r.status === 403) return once("403" + hub, () => log(`${C.red}✗ ${short} refuse ce serveur : code d'hébergement retiré ou invalide (relance avec --setup).${C.off}`));
      if (r.status === 404) return once("404" + hub, () => warn(`${short} ne connaît pas encore les serveurs maison (mise à jour en cours ?).`));
      if (r.status === 400) return once("400" + hub, () => warn(`${short} refuse l'adresse de ce serveur.`));
      if (r.ok && !bye) once("ok" + hub + wsUrl, () => log(`${C.green}📣 Visible dans le jeu (annoncé à ${short}).${C.off}`));
    } catch { /* serveur principal en veille : il se réveille, on réessaie à la prochaine annonce */ }
  }));
}
function online() {
  const where = COUNTRIES.find(c => c[0] === INFO.country)?.[1] || "";
  log(`${C.green}${C.bold}✅ Serveur en ligne : ${INFO.name}${where && where !== INFO.name ? ` (${where})` : ""}${C.off}${tunnelInfo ? ` ${C.dim}· ${tunnelInfo}${C.off}` : ""}`);
  log(`${C.dim}   ${wsUrl}${C.off}`);
  writeStatus({ state: "online", url: wsUrl, tunnel: tunnelInfo, onlineSince: Date.now(), error: "" });
}

// ---------------------------------------------------------------------------------------------- état, arrêt, démarrage automatique, veille
let status = {};
function writeStatus(o) { if (!SERVING) return; status = { ...status, ...o, pid: process.pid, beat: Date.now() }; try { fs.writeFileSync(STATUS_FILE, JSON.stringify(status)); } catch {} }
const readStatus = () => { try { return JSON.parse(fs.readFileSync(STATUS_FILE, "utf8")); } catch { return null; } };
const readPid = () => { try { return Number(fs.readFileSync(PID_FILE, "utf8")) || 0; } catch { return 0; } };
const alive = pid => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
/** Numéro du serveur maison qui tourne (0 si aucun). Un numéro repris par un autre programme est ignoré (état périmé). */
function runningPid() {
  const pid = readPid(); if (!alive(pid)) return 0;
  const st = readStatus(); return st && st.pid === pid && Date.now() - (st.beat || 0) > 3 * 60e3 ? 0 : pid;
}
function killTree(pid) { if (!alive(pid)) return; if (WIN) spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore", windowsHide: true }); else try { process.kill(pid, "SIGKILL"); } catch {} }
const RUN_KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run", RUN_NAME = "PROTOTYPE serveur maison";
function setAutostart(on) {
  if (!WIN) return;
  if (on) spawnSync("reg", ["add", RUN_KEY, "/v", RUN_NAME, "/t", "REG_SZ", "/d", `"${process.execPath}" "${__filename}" --background --quiet${PASS.length ? " " + PASS.join(" ") : ""}`, "/f"], { windowsHide: true, stdio: "ignore" });
  else spawnSync("reg", ["delete", RUN_KEY, "/v", RUN_NAME, "/f"], { windowsHide: true, stdio: "ignore" });
}
const autostartOn = () => WIN && spawnSync("reg", ["query", RUN_KEY, "/v", RUN_NAME], { windowsHide: true, stdio: "ignore" }).status === 0;
/** Empêche la mise en veille du PC tant que le serveur tourne (comme un lecteur vidéo ; l'écran s'éteint normalement). */
function keepAwake(on) {
  if (!WIN) return;
  if (!on) { try { awakeProc?.kill(); } catch {} awakeProc = null; return; }
  if (awakeProc && awakeProc.exitCode === null) return;
  const ps = `$t = Add-Type -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);' -Name Veille -Namespace Proto -PassThru; [void]$t::SetThreadExecutionState([uint32]2147483649); Wait-Process -Id ${process.pid}`;
  awakeProc = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", ps], { windowsHide: true, stdio: "ignore" });
}
/** Demandes venues du menu : arrêt (fichier stop.flag) et réglage de la veille (host.json). */
function watchControl() {
  setInterval(() => {
    if (fs.existsSync(STOP_FILE)) { try { fs.unlinkSync(STOP_FILE); } catch {} log("Arrêt demandé."); shutdown(0); return; }
    try {
      const c = JSON.parse(fs.readFileSync(CFG_FILE, "utf8"));
      if ((c.keepAwake !== false) !== (cfg.keepAwake !== false)) { cfg.keepAwake = c.keepAwake; keepAwake(cfg.keepAwake !== false); log(cfg.keepAwake === false ? "Mise en veille du PC autorisée." : "Mise en veille du PC bloquée tant que le serveur tourne."); writeStatus({ keepAwake: cfg.keepAwake !== false }); }
    } catch {}
  }, 1500);
}
function rotateLog() { try { if (fs.statSync(LOG_FILE).size > 1.5e6) fs.renameSync(LOG_FILE, LOG_FILE + ".1"); } catch {} }
/** Lance le serveur en arrière-plan (processus détaché, sans fenêtre, journal dans serveur.log). */
function spawnDaemon(extra = []) {
  rotateLog(); const fd = fs.openSync(LOG_FILE, "a");
  const child = spawn(process.execPath, [__filename, "--daemon", ...PASS, ...extra], { detached: true, stdio: ["ignore", fd, fd], windowsHide: true, cwd: HOME, env: process.env });
  child.unref(); fs.closeSync(fd); return child.pid;
}

// ---------------------------------------------------------------------------------------------- mise à jour pendant l'hébergement
let busySince = 0, prepared = "";
async function checkUpdate() {
  if (IN_REPO || stopping) return;
  try {
    const want = await targetCommit(); if (!want || want === commitOf(ROOT)) return;
    if (prepared !== want) { log("🔄 Nouvelle version du jeu : téléchargement…"); await prepare(want); prepared = want; }
    const busy = (await stats())?.inPlayground || 0;
    if (busy > 0) { busySince ||= Date.now(); if (Date.now() - busySince < 45 * 60e3) return; } // on attend la fin des parties (45 min max)
    busySince = 0;
    const old = game; if (old) old.replaced = true;
    await stopGame(old); swapApp(); prepared = "";
    if (hostChanged()) {
      installNewHost();
      if (DAEMON) { log("🔄 Nouveau lanceur : redémarrage du serveur…"); spawnDaemon(["--after", String(process.pid)]); return shutdown(0); }
    }
    startGame();
    if (await waitHealth(`http://127.0.0.1:${PORT}`, 40, 1000)) log(`${C.green}✓ Jeu mis à jour (${want.slice(0, 7)}).${C.off}`);
  } catch (e) { warn(`Mise à jour impossible pour l'instant : ${String(e.message || e).split("\n")[0]}`); }
}

// ---------------------------------------------------------------------------------------------- le serveur (arrière-plan ou fenêtre)
async function serve() {
  const after = Number(arg("--after")) || 0; // redémarrage après une mise à jour du lanceur : on attend la fin de l'ancien
  if (after) { for (let i = 0; i < 120 && alive(after); i++) await sleep(500); killTree(after); }
  const other = runningPid();
  if (other && other !== process.pid) { console.log("Le serveur maison tourne déjà."); process.exit(0); }
  if (!cfgComplete()) { if (DAEMON) fail(`Réglages incomplets (${CFG_FILE}) : lance « Serveur maison » une fois pour les remplir.`); await setup(); }
  fs.writeFileSync(PID_FILE, String(process.pid));
  try { fs.unlinkSync(STOP_FILE); } catch {}
  process.title = DAEMON ? "PROTOTYPE - Serveur maison (arriere-plan)" : "PROTOTYPE - Serveur maison";
  for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => shutdown(0));
  PORT = Number(arg("--port")) || Number(cfg.port) || 2580;
  const id = cfg.key ? cfg.key.split(".")[0] : /^[a-z0-9_-]{1,24}$/.test(cfg.id || "") ? cfg.id : "maison";
  INFO = { id, name: cfg.name, city: cfg.city || "Serveur maison", flag: "🏠", country: cfg.country || "" };
  status = {}; writeStatus({ state: "starting", name: INFO.name, country: INFO.country, since: Date.now(), keepAwake: cfg.keepAwake !== false });
  setInterval(() => writeStatus({}), 30e3);
  watchControl(); keepAwake(cfg.keepAwake !== false);
  if (DAEMON) log(`${C.bold}— Démarrage du serveur maison « ${INFO.name} » —${C.off}`);

  // code du jeu : même version que le serveur principal (le lanceur aussi)
  if (!IN_REPO) {
    for (;;) {
      log("🔎 Version du jeu…");
      const want = await targetCommit();
      if (want && want !== commitOf(ROOT)) { try { log(`⬇️  Téléchargement du jeu (${want.slice(0, 7)})…`); await prepare(want); swapApp(); } catch (e) { warn(e.message); } }
      if (fs.existsSync(path.join(ROOT, "src", "index.js"))) break;
      if (!DAEMON) fail("Impossible de télécharger le jeu (connexion internet ?).");
      warn("Jeu pas encore téléchargé (connexion internet ?) : nouvel essai dans 1 minute."); await sleep(60e3);
    }
    if (hostChanged()) {
      installNewHost();
      if (DAEMON) { log("🔄 Nouveau lanceur : redémarrage…"); spawnDaemon(["--after", String(process.pid)]); return shutdown(0); }
    }
  }
  if (!fs.existsSync(path.join(ROOT, "node_modules", "colyseus"))) { try { npm(["ci", "--omit=dev", "--no-audit", "--no-fund", "--loglevel=error"], ROOT); } catch (e) { fail(e.message); } }

  log("🎮 Démarrage du serveur de jeu…");
  let exe = null;
  startGame();
  if (!(await waitHealth(`http://127.0.0.1:${PORT}`, 60, 1000))) fail("Le serveur de jeu ne démarre pas (voir les lignes [jeu]).");
  if (LOCAL) wsUrl = `ws://127.0.0.1:${PORT}`;
  else {
    if (fs.existsSync(path.join(os.homedir(), ".cloudflared", "config.yaml"))) warn("~/.cloudflared/config.yaml existe : il peut empêcher le tunnel gratuit.");
    for (;;) {
      try { exe = await cloudflared(); break; }
      catch (e) { if (!DAEMON) fail(e.message); warn(`${e.message} : nouvel essai dans 1 minute.`); await sleep(60e3); }
    }
    await useTunnel(exe);
  }
  tellSelf(); online();
  await announce();
  setInterval(() => !stopping && announce(), 15e3); // le serveur principal oublie la liste à chaque redémarrage : on y revient en quelques secondes
  if (exe) setInterval(() => rapproche(exe).catch(() => {}), 60e3);
  setInterval(checkUpdate, 3 * 60e3);
  let last = "";
  setInterval(async () => {
    const s = await stats(); if (!s) return;
    writeStatus({ players: s.online, inGame: s.inPlayground });
    const line = `👥 ${s.online} joueur(s) connecté(s) · ${s.inPlayground} en partie`;
    if (line !== last) { last = line; log(line); }
  }, 30e3);
}
async function shutdown(code = 0) {
  if (stopping) return; stopping = true;
  log("Arrêt du serveur…");
  if (wsUrl && INFO) await Promise.race([announce(true), sleep(3000)]);
  await stopGame();
  try { tunnelProc?.kill(); } catch {}
  keepAwake(false);
  writeStatus({ state: "stopped" });
  process.exit(code);
}
process.on("exit", () => {
  for (const p of [game, tunnelProc, awakeProc]) try { p?.kill(); } catch {}
  if (SERVING) try { if (readPid() === process.pid) fs.unlinkSync(PID_FILE); } catch {}
});

// ---------------------------------------------------------------------------------------------- fenêtre « Serveur maison » : démarrer, état, menu
/** Démarre le serveur en arrière-plan ; sans --quiet, affiche la progression jusqu'à « en ligne ». */
async function startBackground(quiet) {
  if (runningPid()) return true;
  if (!cfgComplete()) { if (quiet) return false; await setup(); }
  setAutostart(!!cfg.autostart);
  for (const f of [STOP_FILE, STATUS_FILE]) try { fs.unlinkSync(f); } catch {}
  let pos = 0; try { pos = fs.statSync(LOG_FILE).size; } catch {}
  const first = spawnDaemon();
  if (quiet) return true;
  console.log(`${C.dim}Démarrage du serveur en arrière-plan (la première fois : téléchargements, une à deux minutes)…${C.off}\n`);
  let gone = 0;
  for (let i = 0; i < 300; i++) {
    await sleep(1000);
    try { const size = fs.statSync(LOG_FILE).size; if (size < pos) pos = 0; if (size > pos) { const fd = fs.openSync(LOG_FILE, "r"), buf = Buffer.alloc(size - pos); fs.readSync(fd, buf, 0, buf.length, pos); fs.closeSync(fd); pos = size; buf.toString("utf8").split(/\r?\n/).filter(l => l.trim()).forEach(l => console.log(`  ${C.dim}${l.replace(/^\S+,? \S+ /, "")}${C.off}`)); } } catch {}
    const pid = readPid() || first, st = readStatus();
    if (st && st.pid === pid && st.state === "online") return true;
    if (st && st.state === "error") { console.log(`\n${C.red}✗ ${st.error}${C.off}`); return false; }
    gone = alive(pid) ? 0 : gone + 1;
    if (gone > 8) { console.log(`\n${C.red}✗ Le serveur s'est arrêté. Journal : ${LOG_FILE}${C.off}`); return false; }
  }
  console.log("Le serveur démarre encore : il apparaîtra dans le jeu dans un instant.");
  return true;
}
async function stopServer() {
  setAutostart(false);
  const pid = runningPid(); if (!pid) return false;
  fs.writeFileSync(STOP_FILE, "1");
  for (let i = 0; i < 40 && alive(pid); i++) await sleep(500);
  killTree(pid);
  try { fs.unlinkSync(STOP_FILE); } catch {}
  return true;
}
const hhmm = t => t ? new Date(t).toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" }) : "?";
function showStatus() {
  const pid = runningPid(), st = readStatus() || {}, where = COUNTRIES.find(c => c[0] === (st.country ?? cfg.country))?.[1] || "";
  const name = `${st.name || cfg.name || "Serveur maison"}${where && where !== (st.name || cfg.name) ? ` (${where})` : ""}`;
  console.log(`\n${C.bold}${C.cyan}  PROTOTYPE · Serveur maison${C.off}  ${C.dim}${name}${C.off}\n`);
  if (!pid) console.log(`  ⏹  ${C.bold}Arrêté${C.off}${st.state === "error" && st.error ? `  ${C.red}(${st.error})${C.off}` : ""}`);
  else if (st.state === "online") {
    console.log(`  ✅ ${C.green}${C.bold}En ligne${C.off}, visible dans le jeu depuis ${hhmm(st.onlineSince)}${st.tunnel ? `  ${C.dim}(${st.tunnel})${C.off}` : ""}`);
    console.log(`  👥 ${st.players ?? 0} joueur(s) connecté(s) · ${st.inGame ?? 0} en partie`);
  } else console.log(`  ⏳ ${C.yellow}Démarrage en cours…${C.off}`);
  console.log(`  🖥️  Démarre avec Windows : ${autostartOn() ? "oui" : "non"} · Mise en veille du PC : ${cfg.keepAwake === false ? "autorisée" : "bloquée tant qu'il tourne"}`);
  console.log(`  ${C.dim}Il tourne en arrière-plan : tu peux fermer cette fenêtre.${C.off}`);
}
function keyPress(timeout) {
  return new Promise(res => {
    if (!process.stdin.isTTY) return res("");
    let t = 0;
    const on = d => { const s = String(d); if (s === "\u0003") process.exit(0); done(s[0] === "\r" || s[0] === "\n" ? "" : s.toLowerCase()[0]); };
    const done = v => { clearTimeout(t); process.stdin.removeListener("data", on); try { process.stdin.setRawMode(false); } catch {} process.stdin.pause(); res(v); };
    if (timeout) t = setTimeout(() => done(null), timeout);
    process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.on("data", on);
  });
}
async function followLog() {
  console.log(`\n${C.dim}— Journal en direct (une touche pour revenir) —${C.off}`);
  let pos = 0;
  try { const all = fs.readFileSync(LOG_FILE, "utf8"); console.log(all.split(/\r?\n/).slice(-25).join("\n")); pos = Buffer.byteLength(all); } catch {}
  let quit = false; keyPress(0).then(() => { quit = true; });
  while (!quit) {
    await sleep(700);
    try { const size = fs.statSync(LOG_FILE).size; if (size < pos) pos = 0; if (size > pos) { const fd = fs.openSync(LOG_FILE, "r"), buf = Buffer.alloc(size - pos); fs.readSync(fd, buf, 0, buf.length, pos); fs.closeSync(fd); pos = size; process.stdout.write(buf.toString("utf8")); } } catch {}
  }
}
async function menu() {
  if (!runningPid() && !(await startBackground(false))) { console.log(`\n${C.dim}Journal complet : ${LOG_FILE}${C.off}`); process.exitCode = 1; return; }
  for (let n = 0; ; n++) {
    if (n && TTY) console.clear();
    showStatus();
    console.log(`\n  ${C.bold}[A]${C.off} Arrêter le serveur   ${C.bold}[J]${C.off} Journal en direct   ${C.bold}[V]${C.off} ${cfg.keepAwake === false ? "Bloquer" : "Autoriser"} la mise en veille du PC\n  ${C.bold}[Entrée]${C.off} Fermer cette fenêtre ${C.dim}(le serveur continue)${C.off}`);
    const k = await keyPress(20e3);
    if (k === null) continue; // rafraîchit l'état
    if (k === "a") { console.log("\nArrêt…"); await stopServer(); console.log(`${C.green}✓ Serveur arrêté. Il ne redémarrera plus avec Windows : relance « Serveur maison » pour le remettre.${C.off}`); await sleep(3000); return; }
    if (k === "j") { await followLog(); continue; }
    if (k === "v") { cfg.keepAwake = cfg.keepAwake === false; saveCfg(); continue; }
    return;
  }
}

// ---------------------------------------------------------------------------------------------- point d'entrée
(async () => {
  if (SERVING) return serve();
  process.title = "PROTOTYPE - Serveur maison";
  if (has("--invite")) { await invite(); return; }
  if (has("--stop")) { const was = await stopServer(); console.log(was ? `${C.green}✓ Serveur maison arrêté (et retiré du démarrage de Windows).${C.off}` : "Le serveur maison n'était pas lancé."); return; }
  if (has("--status")) { showStatus(); return; }
  if (has("--setup")) { await setup(); if (runningPid()) { console.log("Redémarrage avec les nouveaux réglages…"); await stopServer(); } }
  if (has("--background") || !process.stdin.isTTY) { const ok = await startBackground(has("--quiet")); if (!has("--quiet") && ok) showStatus(); process.exitCode = ok ? 0 : 1; return; }
  await menu();
})().then(() => { if (!SERVING) process.exit(process.exitCode || 0); }).catch(e => fail(String(e?.stack || e)));
