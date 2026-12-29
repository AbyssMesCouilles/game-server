// La date d'obtention dépend du compte. La collection d'origine, elle, reste
// celle de la première publication, même en cas de retour en boutique.
const PASS = require("./pass");
const chapters = ["Cœur de fraise", "Thé aux perles", "Arcade féline", "Jardin suspendu",
  "Doux songes", "Récif céleste", "Grenat", "Éclipse"];
const groups = new Map();
const make = (season,name) => Object.freeze({ season, name, label: "Saison " + season });
const origins = make(0, "Origines"), sky = make(1, "Ciel de sucre");
const maps = [make(0, "Tour du monde"), make(1, "Cartes du ciel")];
const vintage = new Set(["map_aeropostale", "map_cascades", "map_roseraie"]);
const category = { skins:"skin", bags:"bag", emotes:"emote", poses:"pose", coats:"coat", loadings:"loading", trails:"trail", banners:"banner", tags:"tag" };
function register(items, set) {
  for(const item of items) groups.set(item, set);
}
for(const season of PASS.SEASONS) {
  for(const r of season.rewards) {
    if(r.type==="coins" || r.type==="emotepick")continue;
    const name = season.id === 1 && r.lvl > 30 ? chapters[Math.min(7, Math.floor((r.lvl-31)/10))] : season.title;
    groups.set(r.type+":"+r.id,make(season.id,name));
  }
}
for(const b of require("./shop.json").bundles) register(b.items,make(b.season || 0,b.name.replace(/^Lot (des )?/,"")));
register(["skin:revenant", "banner:dch_charnier", "tag:dch_survivant", "emote:dch_rise", "loading:dch_ecran"], make(0,"Décharge"));
register(["skin:s1_alizee","pose:s1_salute","bag:s1_ballon","emote:s1_avion","banner:s1_meeting","tag:s1_navigant"],make(1,"Vol de sucre"));
register(["skin:s1_cirrus","bag:s1_aureole","pose:s1_crown","coat:s1_rosedore","loading:s1_ecran3"],make(1,"Cour impériale"));
register(["skin:s1_azur","bag:s1_bocal","coat:s1_lagon","pose:s1_breeze"],make(1,"Lagon de poche"));
register(["pose:none"],sky);
const louis=make(0,"Louis");
function collection(type, raw) {
  let id=String(raw||"").split("~",1)[0];
  if(type==="profile"){type=id.startsWith("b:")?"banner":"tag";id=id.slice(2);}
  type=category[type]||type;
  if(type==="banner"&&id.startsWith("map_"))return maps[+vintage.has(id)];
  if(type==="skin"&&(id==="louis"||id.startsWith("louis_")))return louis;
  return groups.get(type+":"+id) || (id==="s1" || id.startsWith("s1_") ? sky : origins);
}
module.exports={collection, chapters};
