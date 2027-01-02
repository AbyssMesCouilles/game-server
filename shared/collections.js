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
    const name = season.id === 1 && r.lvl > 30 ? (r.bonus ? PASS.CHAPITRES_BONUS[Math.floor((r.lvl-101)/10)] : chapters[Math.min(6, Math.floor((r.lvl-31)/10))]) : season.title;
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
register(["skin:s1_ombelle","skin:s1_cachet","skin:s1_gaspard","skin:s1_mistral","emote:s1_tapisrose","emote:s1_atterrissage","bag:s1_secours","bag:s1_boitelettres","bag:s1_buste","coat:s1_toile","coat:s1_cire","pose:s1_critique","pose:s1_sousvoile","pose:s1_retourne","killfx:s1_retour","killfx:s1_largage","trail:s1_enretard","banner:s1_voiles","banner:s1_coupe","tag:s1_hautecouture","tag:s1_chutelibre","loading:s1_ecran_defile"],make(1,"Haute Altitude"));
register(["skin:s1_pelote","skin:s1_gus","skin:s1_come","skin:s1_ninon","bag:s1_tricot","bag:s1_laverie","coat:s1_granny","coat:s1_jacquard","pose:s1_mailles","trail:s1_laine","trail:s1_chaussettes","banner:s1_rangs","tag:s1_mamiegang"],make(1,"Club Maille"));
register(["skin:s1_violoncelle","skin:s1_helicon","skin:s1_musette","skin:s1_potard","emote:s1_fanfare","emote:s1_pads","emote:s1_contreut","bag:s1_gramophone","bag:s1_metronome","coat:s1_seizepas","coat:s1_lutherie","pose:s1_mesures","killfx:s1_badamtss","trail:s1_fausses","banner:s1_session","banner:s1_fosse","tag:s1_oreille","tag:s1_beatmaker","loading:s1_ecran_orchestre"],make(1,"Grand Orchestre"));
register(["skin:s1_lumignon","skin:s1_barberose","skin:s1_tess","skin:s1_vermillon","emote:s1_aupied","emote:s1_allumage","bag:s1_hotte","bag:s1_turbine","coat:s1_couchant","coat:s1_chapiteau","pose:s1_echelle","killfx:s1_etoiledeplus","trail:s1_reverberes","banner:s1_heureallumeur","banner:s1_passec","tag:s1_allume","loading:s1_ecran_releve"],make(1,"Les Petits Métiers du ciel"));
register(["skin:s1_altesse","skin:s1_toutou","skin:s1_carton","skin:s1_languette","emote:s1_feve","emote:s1_sculpteur","bag:s1_bonbonne","bag:s1_remontoir","coat:s1_bouquetfinal","coat:s1_papierbulle","coat:s1_baudruche","coat:s1_cartonplein","pose:s1_bolide","killfx:s1_pfuit","trail:s1_gommettes","banner:s1_menagerie","tag:s1_roifeve","tag:s1_gonfleabloc"],make(1,"Fête surprise"));
register(["emote:s1_photobande","emote:s1_juges","emote:s1_soleil123","bag:s1_sacasac","pose:s1_attente","killfx:s1_dixsurdix","banner:s1_bordnuage","banner:s1_souvenirs","tag:s1_pasmoi","tag:s1_promis","loading:s1_ecran_bande"],make(1,"La bande au complet"));
register(require("./shop.json").items.filter(i => i.idee).map(i => i.type + ":" + i.id), Object.freeze({ season: 0, name: "Hors-série", label: "Hors-série" }));
register(["banner:s1_occultation","bag:s1_ailesclipse","coat:s1_ornoir","skin:s1_glutmother_eclipse"],make(1,"Éclipse"));
register(["pose:none"],sky);
register(require("./cochons").REWARDS.filter(r => r.type !== "coins").map(r => r.type + ":" + r.id), Object.freeze({ season: 1, name: "Passe cochons", label: "Exclusif · janvier 2027" }));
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
