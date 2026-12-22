#!/usr/bin/env node
// =====================================================================================================
//  PROTOTYPE : héberger un serveur de jeu sur son PC. Gratuit, sans carte, sans compte, sans ouvrir de port sur la box.
//
//  - le jeu tourne sur ce PC et n'écoute que sur 127.0.0.1 : rien n'est exposé sur le réseau local ;
//  - un tunnel Cloudflare gratuit (« quick tunnel », sans compte) lui donne une adresse publique HTTPS/WSS ;
//  - il s'annonce (annonce signée) auprès des serveurs du jeu : il apparaît dans Paramètres > Serveur avec son ping,
//    et le mode Automatique le choisit s'il est le plus rapide ;
//  - il suit la version du serveur principal (mise à jour automatique quand personne n'est en partie) ;
//  - en fermant la fenêtre, il disparaît de la liste et les joueurs reviennent sur le serveur principal.
//
//  Qui peut héberger ? Le créateur du jeu (réglage « secret » = SAVE_SECRET) et les amis qu'il invite avec un code
//  d'hébergement personnel (node tools/host.js --invite). Chaque code peut être retiré sans toucher aux autres.
//
//  Lancement : « Héberger PROTOTYPE » (public/heberger-prototype.cmd) ou node tools/host.js
//    --invite [nom]  crée un code d'hébergement pour un ami (créateur du jeu seulement)
//    --setup         refait la configuration (nom, pays, code)
//    --local         test sans tunnel (adresse ws://127.0.0.1, acceptée seulement par un serveur de développement)
//    --port N        port local (2580 par défaut)
//  Réglages (jamais publiés) : %LOCALAPPDATA%\PROTOTYPE\host.json (Windows) ou ~/.prototype/host.json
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
const CFG_FILE = path.join(HOME, "host.json");
const C = { dim: "\x1b[2m", cyan: "\x1b[36m", green: "\x1b[32m", yellow: "\x1b[33m", red: "\x1b[31m", bold: "\x1b[1m", off: "\x1b[0m" };
const log = (...a) => console.log(`${C.dim}${new Date().toLocaleTimeString("fr-CH")}${C.off}`, ...a);
const warn = m => log(`${C.yellow}⚠ ${m}${C.off}`);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hmac = (key, data) => crypto.createHmac("sha256", key).update(data).digest("base64url");
const httpOf = u => u.replace(/^ws/, "http").replace(/[/]+$/, "");
let stopping = false;
function fail(msg) { console.log(`\n${C.red}✗ ${msg}${C.off}\n`); stopping = true; process.exit(1); }

fs.mkdirSync(HOME, { recursive: true });
if (!IN_REPO) process.chdir(HOME); // le dossier du jeu peut être remplacé pendant une mise à jour : on n'y reste pas

// Pays proposés (drapeaux dessinés par le jeu : les drapeaux emoji ne s'affichent pas sous Windows)
const COUNTRIES = [["CH", "Suisse"], ["FR", "France"], ["IT", "Italie"], ["DE", "Allemagne"], ["AT", "Autriche"], ["LI", "Liechtenstein"], ["BE", "Belgique"], ["LU", "Luxembourg"], ["NL", "Pays-Bas"], ["ES", "Espagne"], ["", "Autre"]];
const GUEST_KEY = /^([a-z0-9]{4,24})\.([A-Za-z0-9_-]{30,100})$/;

// ---------------------------------------------------------------------------------------------- réglages
let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(CFG_FILE, "utf8")); } catch {}
const saveCfg = () => fs.writeFileSync(CFG_FILE, JSON.stringify(cfg, null, 2) + "\n");
async function ask(q) {
  if (!process.stdin.isTTY) fail(`Configuration incomplète (${CFG_FILE}) et aucune fenêtre pour la demander.`);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const a = await new Promise(r => rl.question(q, r)); rl.close(); return a.trim();
}
async function setup() {
  console.log(`\n${C.bold}Configuration du serveur maison${C.off} ${C.dim}(une seule fois, modifiable avec --setup)${C.off}\n`);
  if ((!cfg.secret && !cfg.key) || has("--setup")) {
    for (;;) {
      const code = await ask("Code d'hébergement (donné par le créateur du jeu) : ");
      if (GUEST_KEY.test(code)) { cfg.key = code; delete cfg.secret; break; }
      if (/^[A-Za-z0-9._~+/=-]{16,200}$/.test(code)) { cfg.secret = code; delete cfg.key; break; } // créateur du jeu : SAVE_SECRET
      console.log(`${C.red}Ce code n'a pas le bon format.${C.off}`);
    }
  }
  if (!cfg.name || has("--setup")) cfg.name = (await ask("Nom du serveur, affiché dans le jeu (ex. Genève, Lausanne, Lyon) : ")).replace(/[<>]/g, "").slice(0, 24) || "Serveur maison";
  if (cfg.country === undefined || has("--setup")) {
    console.log(COUNTRIES.map(([, n], i) => `  ${i + 1}) ${n}`).join("\n"));
    const i = Number(await ask("Pays du serveur (numéro) : ")) - 1;
    cfg.country = (COUNTRIES[i] || COUNTRIES[COUNTRIES.length - 1])[0];
  }
  saveCfg(); console.log(`${C.green}✓ Réglages enregistrés.${C.off}\n`);
}

// ---------------------------------------------------------------------------------------------- invitation d'un hébergeur
async function invite() {
  if (!cfg.secret) fail("Seul le créateur du jeu (réglage « secret » = SAVE_SECRET) peut créer des codes d'hébergement.");
  const label = (arg("--invite") || await ask("Pour qui est ce code ? (pseudo de l'ami) : ")).slice(0, 40) || "ami";
  const id = Array.from(crypto.randomBytes(8), b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
  const code = `${id}.${hmac(cfg.secret, "host:" + id)}`;
  const file = path.join(HOME, "invites.json"); let list = []; try { list = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  list.push({ id, label, date: new Date().toISOString().slice(0, 10) }); fs.writeFileSync(file, JSON.stringify(list, null, 2) + "\n");
  let copied = false; if (WIN && process.stdout.isTTY) try { copied = spawnSync("clip", { input: code }).status === 0; } catch {}
  console.log(`\n${C.bold}Code d'hébergement pour ${label}${C.off}${copied ? `  ${C.green}(copié dans le presse-papiers)${C.off}` : ""}\n\n  ${C.cyan}${code}${C.off}\n
  À envoyer à ${label} en privé, avec ces étapes :
   1. Télécharger « Héberger PROTOTYPE » : ${httpOf(MAIN_HUB)}/heberger-prototype.cmd
   2. Le lancer (double-clic), coller ce code, puis choisir le nom et le pays du serveur.
  Son serveur apparaîtra dans le jeu dès qu'il le lance.

  ${C.dim}Pour retirer ce code plus tard : ajoute « ${id} » à REVOKED_HOSTS dans Render (Environment),
  ou à « revoked » dans shared/servers.json. Tous tes codes : ${file}${C.off}\n`);
}

// ---------------------------------------------------------------------------------------------- code du jeu (version du serveur principal)
const tarExe = () => { const sys = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe"); return WIN && fs.existsSync(sys) ? sys : "tar"; };
const lockHash = dir => { try { return crypto.createHash("sha256").update(fs.readFileSync(path.join(dir, "package-lock.json"))).digest("hex"); } catch { return ""; } };
const commitOf = dir => { try { return fs.readFileSync(path.join(dir, ".commit"), "utf8").trim(); } catch { return ""; } };
function npm(args, cwd) {
  const cli = path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
  const r = fs.existsSync(cli) ? spawnSync(process.execPath, [cli, ...args], { cwd, stdio: "inherit" }) : spawnSync(WIN ? "npm.cmd" : "npm", args, { cwd, stdio: "inherit", shell: WIN });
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
/** Télécharge une version du jeu dans HOME/app-next, prête à remplacer HOME/app. */
async function prepare(commit) {
  const next = path.join(HOME, "app-next"), tgz = path.join(HOME, "app.tgz");
  fs.rmSync(next, { recursive: true, force: true }); fs.mkdirSync(next);
  const r = await fetch(`https://codeload.github.com/${REPO}/tar.gz/${commit}`, { signal: AbortSignal.timeout(180e3) });
  if (!r.ok) throw new Error(`téléchargement du jeu impossible (${r.status})`);
  fs.writeFileSync(tgz, Buffer.from(await r.arrayBuffer()));
  const x = spawnSync(tarExe(), ["-xzf", tgz, "-C", next, "--strip-components=1"], { stdio: "inherit" }); fs.rmSync(tgz, { force: true });
  if (x.status !== 0 || !fs.existsSync(path.join(next, "src", "index.js"))) throw new Error("archive du jeu invalide");
  if (!(lockHash(next) === lockHash(ROOT) && fs.existsSync(path.join(ROOT, "node_modules", "colyseus")))) npm(["ci", "--omit=dev", "--no-audit", "--no-fund", "--loglevel=error"], next);
  fs.writeFileSync(path.join(next, ".commit"), commit);
}
/** Remplace HOME/app par HOME/app-next (le serveur de jeu doit être arrêté). */
function swapApp() {
  const next = path.join(HOME, "app-next"), old = path.join(HOME, "app-old");
  if (!fs.existsSync(path.join(next, "node_modules")) && fs.existsSync(path.join(ROOT, "node_modules"))) fs.renameSync(path.join(ROOT, "node_modules"), path.join(next, "node_modules"));
  fs.rmSync(old, { recursive: true, force: true });
  if (fs.existsSync(ROOT)) fs.renameSync(ROOT, old);
  fs.renameSync(next, ROOT);
  fs.rmSync(old, { recursive: true, force: true, maxRetries: 5 });
}

// ---------------------------------------------------------------------------------------------- tunnel Cloudflare
async function cloudflared() {
  const exe = path.join(HOME, WIN ? "cloudflared.exe" : "cloudflared");
  if (fs.existsSync(exe) && fs.statSync(exe).size > 1e6) return exe;
  const name = WIN ? "cloudflared-windows-amd64.exe" : process.platform === "linux" ? `cloudflared-linux-${process.arch === "arm64" ? "arm64" : "amd64"}` : "";
  if (!name) fail("Système non pris en charge pour le tunnel (Windows ou Linux).");
  log("⬇️  Téléchargement du tunnel Cloudflare (cloudflared, officiel, une seule fois)…");
  const r = await fetch(`https://github.com/cloudflare/cloudflared/releases/latest/download/${name}`, { signal: AbortSignal.timeout(300e3) });
  if (!r.ok) fail(`Téléchargement de cloudflared impossible (${r.status}).`);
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
const EDGES = { zrh: "Zurich", gva: "Genève", mxp: "Milan", mil: "Milan", fra: "Francfort", muc: "Munich", str: "Stuttgart", dus: "Düsseldorf", ham: "Hambourg", ber: "Berlin", vie: "Vienne", cdg: "Paris", par: "Paris", lys: "Lyon", mrs: "Marseille", ams: "Amsterdam", bru: "Bruxelles", lux: "Luxembourg", lhr: "Londres", man: "Manchester", mad: "Madrid", bcn: "Barcelone", fco: "Rome", prg: "Prague", waw: "Varsovie", cph: "Copenhague", arn: "Stockholm" };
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
async function waitDns(host) {
  for (let i = 0; i < 45; i++) {
    try {
      const j = await (await fetch(`https://cloudflare-dns.com/dns-query?name=${host}&type=A`, { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(4000) })).json();
      if (j.Status === 0 && (j.Answer || []).some(a => a.type === 1)) return true;
    } catch {}
    await sleep(2000);
  }
  return false;
}

// ---------------------------------------------------------------------------------------------- serveur de jeu
let game = null, tunnelProc = null, PORT = 2580, INFO = null, wsUrl = "";
process.on("exit", () => { for (const p of [game, tunnelProc]) try { p?.kill(); } catch {} });
function startGame() {
  const env = { ...process.env, NODE_ENV: "production", PORT: String(PORT), HOST: "127.0.0.1", SERVER_ID: INFO.id, ACCOUNTS_FILE: path.join(HOME, "accounts.json"), PROTO_HUBS: hubs().join(",") };
  for (const k of ["DEV_TOOLS", "RENDER", "DATABASE_URL", "RENDER_SERVICE_ID", "SAVE_SECRET", "SAVE_SECRETS", "HOST_KEY", "REVOKED_HOSTS", "GAME_SERVERS"]) delete env[k];
  if (cfg.secret) { env.SAVE_SECRET = cfg.secret; if (cfg.old) env.SAVE_SECRETS = cfg.old; } else env.HOST_KEY = cfg.key;
  const me = game = fork(path.join(ROOT, "src", "index.js"), [], { cwd: ROOT, env, stdio: ["ignore", "pipe", "pipe", "ipc"] });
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
      if (r.status === 403) return once("403" + hub, () => log(`${C.red}✗ ${short} refuse ce serveur : code d'hébergement invalide ou retiré (relance avec --setup).${C.off}`));
      if (r.status === 404) return once("404" + hub, () => warn(`${short} ne connaît pas encore les serveurs maison (mise à jour en cours ?).`));
      if (r.status === 400) return once("400" + hub, () => warn(`${short} refuse l'adresse de ce serveur.`));
      if (r.ok && !bye) once("ok" + hub, () => log(`${C.green}📣 Visible dans le jeu (annoncé à ${short}).${C.off}`));
    } catch { /* serveur principal en veille : il se réveille, on réessaie à la prochaine annonce */ }
  }));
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
    await stopGame(old); swapApp(); prepared = ""; startGame();
    if (await waitHealth(`http://127.0.0.1:${PORT}`, 40, 1000)) log(`${C.green}✓ Jeu mis à jour (${want.slice(0, 7)}).${C.off}`);
  } catch (e) { warn(`Mise à jour impossible pour l'instant : ${String(e.message || e).split("\n")[0]}`); }
}

// ---------------------------------------------------------------------------------------------- démarrage
(async () => {
  process.title = "PROTOTYPE - Serveur maison";
  console.log(`\n${C.bold}${C.cyan}  PROTOTYPE · Serveur maison${C.off}  ${C.dim}(ferme cette fenêtre pour l'arrêter)${C.off}\n`);
  if (has("--invite")) { await invite(); process.exit(0); }
  if (has("--setup") || (!cfg.secret && !cfg.key) || !cfg.name || cfg.country === undefined) await setup();
  if (cfg.key && !GUEST_KEY.test(cfg.key)) fail("Code d'hébergement invalide : relance avec --setup.");
  PORT = Number(arg("--port")) || Number(cfg.port) || 2580;
  const id = cfg.key ? cfg.key.split(".")[0] : /^[a-z0-9_-]{1,24}$/.test(cfg.id || "") ? cfg.id : "maison";
  INFO = { id, name: cfg.name, city: cfg.city || "Serveur maison", flag: "🏠", country: cfg.country || "" };

  // code du jeu : même version que le serveur principal
  if (!IN_REPO) {
    log("🔎 Version du jeu…");
    const want = await targetCommit();
    if (want && want !== commitOf(ROOT)) {
      try { log(`⬇️  Téléchargement du jeu (${want.slice(0, 7)})…`); await prepare(want); swapApp(); }
      catch (e) { if (!fs.existsSync(path.join(ROOT, "src", "index.js"))) fail(`Impossible de télécharger le jeu : ${e.message}`); warn(`${e.message} : on garde la version déjà installée.`); }
    }
    if (!fs.existsSync(path.join(ROOT, "src", "index.js"))) fail("Impossible de télécharger le jeu (connexion internet ?).");
  }
  if (!fs.existsSync(path.join(ROOT, "node_modules", "colyseus"))) { try { npm(["ci", "--omit=dev", "--no-audit", "--no-fund", "--loglevel=error"], ROOT); } catch (e) { fail(e.message); } }

  log("🎮 Démarrage du serveur de jeu…");
  startGame();
  if (!(await waitHealth(`http://127.0.0.1:${PORT}`, 60, 1000))) fail("Le serveur de jeu ne démarre pas (voir les lignes [jeu] ci-dessus).");

  // adresse publique : tunnel Cloudflare (ou adresse locale en test). Cloudflare choisit son entrée tout seul et elle est
  // parfois loin (ex. Amsterdam) : on mesure la latence comme un joueur et on rouvre le tunnel (3 essais), puis on garde le meilleur.
  let publicUrl, rttInfo = "";
  if (has("--local")) publicUrl = `http://127.0.0.1:${PORT}`;
  else {
    if (fs.existsSync(path.join(os.homedir(), ".cloudflared", "config.yaml"))) warn("~/.cloudflared/config.yaml existe : il peut empêcher le tunnel gratuit.");
    const exe = await cloudflared();
    let best = null;
    for (let i = 1; i <= 3; i++) {
      let t;
      try { log(i === 1 ? "🌐 Ouverture du tunnel…" : "🌐 Nouvel essai pour une entrée plus proche…"); t = await startTunnel(exe, PORT, 20300 + (PORT % 1000) * 3 + i); }
      catch (e) { warn(e.message); await sleep(3000); continue; }
      t.edge = await edgeOf(20300 + (PORT % 1000) * 3 + i);
      if (!(await waitDns(new URL(t.url).hostname))) { warn("Adresse du tunnel introuvable dans le DNS."); t.proc.kill(); continue; }
      await waitHealth(t.url, 20, 1500);
      t.rtt = await selfRtt(t.url.replace(/^https/, "wss"));
      log(`   entrée Cloudflare : ${t.edge || "?"} · ${t.rtt != null ? `${t.rtt} ms aller-retour` : "latence non mesurée"}`);
      if (!best || (t.rtt ?? 999) < (best.rtt ?? 999)) { best?.proc.kill(); best = t; } else t.proc.kill();
      if (best.rtt != null && best.rtt <= 35) break;
    }
    if (!best) fail("Impossible d'ouvrir le tunnel Cloudflare. Réessaie dans quelques minutes.");
    publicUrl = best.url; tunnelProc = best.proc;
    rttInfo = `${best.edge ? `entrée ${best.edge}` : ""}${best.rtt != null ? ` · ${best.rtt} ms` : ""}`;
    tunnelProc.on("exit", code => { if (!stopping) { log(`${C.red}✗ Le tunnel s'est fermé (code ${code}). Relance « Héberger PROTOTYPE ».${C.off}`); shutdown(1); } });
  }
  wsUrl = publicUrl.replace(/^http/, "ws"); tellSelf();
  const where = COUNTRIES.find(c => c[0] === INFO.country)?.[1] || "";
  console.log(`\n${C.green}${C.bold}  ✅ Serveur en ligne : ${INFO.name}${where && where !== INFO.name ? ` (${where})` : ""}${C.off}${rttInfo ? `  ${C.dim}${rttInfo}${C.off}` : ""}\n  ${C.dim}${wsUrl}${C.off}\n  Laisse cette fenêtre ouverte et le PC allumé pendant que vous jouez.\n`);

  await announce();
  setInterval(() => !stopping && announce(), 60e3);
  setInterval(checkUpdate, 3 * 60e3);
  let last = "";
  setInterval(async () => {
    const s = await stats(); if (!s) return;
    const line = `👥 ${s.online} joueur(s) connecté(s) · ${s.inPlayground} en partie`;
    if (line !== last) { last = line; log(line); }
  }, 30e3);
})().catch(e => fail(String(e?.stack || e)));

async function shutdown(code = 0) {
  if (stopping) return; stopping = true;
  console.log(`\n${C.dim}Arrêt du serveur…${C.off}`);
  if (wsUrl) await Promise.race([announce(true), sleep(3000)]);
  await stopGame();
  try { tunnelProc?.kill(); } catch {}
  process.exit(code);
}
process.on("SIGINT", () => shutdown());
process.on("SIGTERM", () => shutdown());
process.on("SIGHUP", () => shutdown()); // Windows : fenêtre fermée
