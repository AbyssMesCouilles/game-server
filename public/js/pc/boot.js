import { installMenu } from "./library.js";
import { basicRender } from "../basicRender.js";

// Les modules installés sont prêts avant l'initialisation du rendu et du réseau.
async function run(){
  const info = await (await fetch("installation.json",{cache:"no-store"})).json();
  const packs = globalThis.prototypeContent = installMenu(info);
  packs.postfx = packs.absent("effects") ? basicRender : (await import("../postfx.js")).postfx;
  await Promise.all([
    ["decharge",()=>import("../dch.js")],
    ["escalade",()=>import("./escalade.js")],
    ["dance",()=>import("./dance.js")],
    ["temporary",()=>import("./temporary.js")],
    ["heist",()=>import("../heist.js")],
    ["minuit",()=>import("../minuit.js")]
  ].map(async ([key,get])=>{if (!packs.absent(key)) for (const [nom,v] of Object.entries(await get())) packs[nom] ??= v}));
  await import("../main.js");
}
run().catch(e=>{
  console.error(e);
  document.getElementById("splashStatus").textContent="Fichiers indisponibles. Retourne au lanceur pour les vérifier.";
  const b=document.getElementById("splashBtn");b.classList.remove("hidden");b.textContent="Retour au lanceur";
  b.onclick=()=>window.__TAURI__.core.invoke("return_launcher");
});
