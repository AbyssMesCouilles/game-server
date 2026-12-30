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
register(["emote:heartbreaker","emote:gambling","emote:mosh","emote:ss"],make(1,"Bande-son"));
register(["skin:revenant", "banner:dch_charnier", "tag:dch_survivant", "emote:dch_rise", "loading:dch_ecran"], make(0,"Décharge"));
register(["skin:s1_alizee","pose:s1_salute","bag:s1_ballon","emote:s1_avion","banner:s1_meeting","tag:s1_navigant"],make(1,"Vol de sucre"));
register(["skin:s1_cirrus","bag:s1_aureole","pose:s1_crown","coat:s1_rosedore","loading:s1_ecran3"],make(1,"Cour impériale"));
register(["skin:s1_azur","bag:s1_bocal","coat:s1_lagon","pose:s1_breeze"],make(1,"Lagon de poche"));
register(["bag:s1_butin","bag:s1_astrolabe","bag:s1_sablier","coat:s1_coffre","coat:s1_laque","banner:s1_salle_tresor","banner:s1_couronne","tag:s1_monteenlair","tag:s1_sanstrace","tag:s1_couchetard","tag:s1_totale","loading:s1_ecran_casse"],make(1,"Casse de l’éclipse"));
register(["bag:s1_zeppelin","bag:s1_facteur","coat:s1_courrier","banner:s1_dirigeables","tag:s1_commandant"],make(1,"Aéropostale"));
register(["bag:s1_raie","bag:s1_lanterne","banner:s1_raies_etoiles","banner:s1_bal_meduses","coat:s1_voielactee","coat:s1_orage"],make(1,"Nuit d’étoiles"));
register(["bag:s1_theiere","bag:s1_cupcake","coat:s1_porcelaine","tag:s1_fragile","tag:s1_cerisegateau","tag:s1_gourmand"],make(1,"Goûter de cinq heures"));
register(["skin:s1_zephyr","skin:s1_turbulence","skin:s1_nuagine"],make(1,"Grand large céleste"));
register(["skin:s1_guimaudrak","skin:s1_nougat","skin:s1_umbra"],make(1,"Contes de sucre"));
register(["skin:s1_globille","skin:s1_fizz","skin:s1_arlequin"],make(1,"Foire des nuages"));
register(["skin:s1_triboule"],make(1,"Goûter de cinq heures"));
register(["skin:s1_medusine","skin:s1_rainette"],make(1,"Lagon de poche"));
register(["skin:s1_opaline","skin:s1_kaolin","skin:s1_griotte","skin:s1_rosalie","skin:s1_ambroise","skin:s1_bergamote","skin:s1_kumo","skin:s1_eglantin"],make(1,"Maison Nimbus"));
register(["skin:s1_comtesse","skin:s1_albatre","skin:s1_vesper","skin:s1_dolores","skin:s1_paloma","skin:s1_isidore","skin:s1_cassis","skin:s1_jules"],make(1,"Défilé des nuages"));
register(["skin:s1_alveole","skin:s1_seraphin","skin:s1_paon","skin:s1_facette","skin:s1_ramure","skin:s1_koi","skin:s1_sprint","skin:s1_ozone"],make(1,"Grande parade"));
register(["bag:s1_borne","bag:s1_billes","bag:s1_musique","coat:s1_billesgomme","banner:s1_salle_arcade","banner:s1_distributeur"],make(1,"Foire des nuages"));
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
