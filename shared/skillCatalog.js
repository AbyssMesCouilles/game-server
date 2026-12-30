// Une ligne décrit un talent : effet, nom, icône, variation par rang, explication.
// Les spécialisations proposent deux parcours qui se rejoignent au dernier palier.
const sections = [
  ["rot","Voltige","🪂","#4de2cf","Accroche, élan, vol et trajectoires des objets de rotation.",[
    ["hookRange","Longue corde","🪢",.025,"Portée du grappin et de la liane"],
    ["glideTime","Envergure","🪂",.035,"Durée du vol de l’aile de poche"],
    ["swingSteer","Balancier","🌙",.035,"Poussée latérale pendant le balancement"],
    ["glideTurn","Gouvernail","🪶",.04,"Réactivité du planeur en virage"],
    ["winch","Treuil précis","⚙️",.03,"Accélération du grappin, sans relever sa vitesse limite"],
    ["glideDrag","Profil fin","🪽",-.04,"Perte de vitesse naturelle du planeur"],
    ["wallTime","Magnétisme","🧲",.04,"Durée de course sur les murs"],
    ["dashTurn","Tuyères","🔥",.04,"Contrôle directionnel du propulseur latéral"],
    ["wallKick","Ricochet","👟",.025,"Impulsion horizontale en quittant un mur"],
    ["poundExit","Contrepoids","⚓",.03,"Vitesse de sortie du pilon à inertie"],
    ["surfTime","Batterie","🔋",.04,"Autonomie de la planche à réaction"],
    ["surfTurn","Carving","🏄",.04,"Réactivité de la planche en virage"],
    ["rotCd","Acrobate","🌀",-.06,"Délai entre deux utilisations d’objets de rotation"]
  ]],
  ["inst","Passerelles","🌉","#53cafa","Construis des raccourcis dont toute l’équipe peut profiter.",[
    ["foamRange","Buse longue","🫧",.03,"Portée du lance-mousse"],
    ["railRange","Bobine","🧵",.03,"Longueur maximale du filin express"],
    ["foamTime","Polymère","🧊",.045,"Durée de tes plateformes de mousse"],
    ["railTime","Ancrage","⚓",.04,"Durée de tes filins express"],
    ["padRange","Placement","📐",.04,"Distance de pose des tremplins et des turbines"],
    ["railSpeed","Roulements","⚙️",.025,"Vitesse des passagers sur tes filins"],
    ["padTime","Ressort durable","🔩",.04,"Durée de tes tremplins"],
    ["airTime","Piles de secours","🔋",.04,"Durée de tes colonnes d’air"],
    ["padWidth","Zone d’appel","⭕",.035,"Rayon d’activation de tes tremplins"],
    ["airWidth","Diffuseur","💨",.035,"Rayon de tes colonnes d’air"],
    ["padReach","Rampe","📈",.02,"Poussée horizontale de tes tremplins"],
    ["airHeight","Ascendance","☁️",.04,"Hauteur utile de tes colonnes d’air"],
    ["buildTime","Chef de chantier","🏗️",.045,"Durée de toutes tes installations de rotation"]
  ]],
  ["park","Parcours","🏃","#b4dc56","Économise ton souffle et enchaîne les obstacles.",[
    ["climbCost","Prise sûre","🧤",-.035,"Endurance consommée à l’escalade"],
    ["stamDelay","Respiration","🌬️",-.04,"Délai avant la récupération d’endurance"],
    ["vaultCost","Passe-muraille","🪟",-.04,"Endurance consommée en franchissant une fenêtre"],
    ["recover","Second départ","🫁",-.04,"Seuil d’endurance pour sortir de l’épuisement"],
    ["vaultTime","Appui bref","🤸",-.03,"Durée de franchissement d’un obstacle bas"],
    ["stamRate","Cardio","💗",.02,"Régénération d’endurance au repos"],
    ["mantleTime","Traction","🧗",-.03,"Durée du rétablissement sur un rebord"],
    ["ladder","Barreaux","🪜",.04,"Vitesse sur les échelles"],
    ["slideTime","Longue glisse","⛸️",.04,"Durée maximale d’une glissade"],
    ["slideCd","Reprise","↪️",-.04,"Délai avant une nouvelle glissade"],
    ["exitTime","Relance","🏁",.05,"Durée de reprise du sprint après glissade"],
    ["airSteer","Ajustement","🪶",.035,"Accélération directionnelle en plein saut"],
    ["landSlide","Réception","🎿",.075,"Bonus de glissade à la réception d’une chute"]
  ]],
  ["atelier","Armurerie","🛠️","#e6ac71","Spécialise le maniement de chaque famille d’armes.",[
    ["pistolReload","Étui rapide","🔫",-.02,"Temps de rechargement des pistolets"],
    ["smgKick","Microfrein","🔧",-.02,"Recul vertical des pistolets-mitrailleurs"],
    ["shotgunShell","Cartouchière","🧰",-.025,"Temps de rechargement des fusils à pompe"],
    ["arKick","Compensateur","⚙️",-.02,"Recul latéral des fusils d’assaut"],
    ["sniperReload","Culasse","🔭",-.02,"Temps de rechargement des snipers"],
    ["lmgKick","Bipied","🦿",-.025,"Recul vertical des mitrailleuses"],
    ["launcherReload","Tube libre","🚀",-.025,"Temps de rechargement des lanceurs"],
    ["pistolKick","Poignée","✊",-.025,"Recul vertical des pistolets"],
    ["smgReload","Poche double","🎒",-.02,"Temps de rechargement des pistolets-mitrailleurs"],
    ["shotgunKick","Épaulement","🛡️",-.03,"Recul vertical des fusils à pompe"],
    ["lmgReload","Bande guidée","🧲",-.025,"Temps de rechargement des mitrailleuses"],
    ["sniperKick","Amortisseur","🔩",-.03,"Recul vertical des snipers"],
    ["arReload","Drill","🏅",-.045,"Temps de rechargement des fusils d’assaut"]
  ]],
  ["focus","Précision","🎯","#ef9cc8","Adapte ton tir à ta posture et au rythme du combat.",[
    ["hipSpread","Instinct","👁️",-.018,"Dispersion au jugé"],
    ["aimSpread","Mire","📍",-.018,"Dispersion en visant"],
    ["airSpread","Tir aérien","🎈",-.025,"Dispersion supplémentaire en l’air"],
    ["moveSpread","Pas feutrés","👣",-.02,"Dispersion supplémentaire en marchant"],
    ["runSpread","Tir de fuite","💨",-.025,"Dispersion supplémentaire en sprint"],
    ["swaySkill","Apnée","🫧",-.03,"Oscillation de la lunette"],
    ["sideKick","Alignement","↔️",-.02,"Recul horizontal"],
    ["vertKick","Contre-appui","↕️",-.02,"Recul vertical"],
    ["pistolHip","Franc-tireur","🤠",-.025,"Dispersion au jugé des pistolets"],
    ["sniperAim","Réticule","🎯",-.025,"Dispersion en visée des snipers"],
    ["smgMove","Poursuite","👟",-.03,"Dispersion en mouvement des pistolets-mitrailleurs"],
    ["arAim","Tir tendu","📏",-.025,"Dispersion en visée des fusils d’assaut"],
    ["bloomSkill","Métronome","⏱️",-.06,"Dispersion ajoutée par chaque tir en rafale"]
  ]]
];

// Prolongements des cinq branches historiques. Leurs identifiants de sauvegarde
// restent stables, y compris ceux des trois ultimes conservés.
const extensions = {
  gun: [
    ["chargeKick","Condensateur","⚡",-.025,"Recul vertical des armes à charge"],
    ["shellStart","Chambre","🔩",-.025,"Temps d’insertion des cartouches une par une"],
    ["heavyCarry","Harnais","🪝",-.08,"Pénalité de déplacement des armes lourdes"],
    ["steadyAds","Sangle","🔭",-.05,"Pénalité de déplacement en visée avec une crosse lourde"]
  ],
  mel: [
    ["throwSpeed","Fronde","🥏",.025,"Vitesse des armes de contact lancées"],
    ["meleeCone","Balayage","🪭",.02,"Angle d’attaque au corps-à-corps"],
    ["fistRange","Boxeur","🥊",.02,"Portée des coups de poing"],
    ["fistTempo","Direct","👊",-.025,"Délai entre les coups de poing"]
  ],
  sur: [
    ["regenDelay","Repos","🛏️",-.045,"Attente avant la récupération passive"],
    ["slowHeal","Perfusion","💧",.03,"Vitesse des soins progressifs, à quantité constante"],
    ["bandageHeal","Pansement","🩹",.04,"Soin des bandages"],
    ["mixedHeal","Équilibre","⚖️",.025,"Efficacité des soins mixtes"],
    ["regenLimit","Convalescence","🌿",.08,"Seuil maximal de récupération passive (50 à 54 % des PV)"]
  ],
  mob: [
    ["skateStart","Poussée","🛹",.05,"Accélération du skate"],
    ["skateCoast","Roues libres","🛞",-.05,"Perte de vitesse du skate sans poussée"],
    ["skateTrick","Figure","🌀",.04,"Durée de l’élan après un kickflip"],
    ["jetTurn","Vectorisation","🛩️",.025,"Poussée horizontale continue du jetpack"]
  ],
  tac: [
    ["throwReach","Lancer franc","💣",.025,"Vitesse de lancer des grenades"],
    ["drinkTime","Thermos","☕",.035,"Durée des boissons qui accélèrent la course"],
    ["sodaTime","Pétillant","🥤",.04,"Durée des boissons qui améliorent le saut"],
    ["crawl","Rampant","🦎",.035,"Déplacement en position allongée"],
    ["crouchWalk","Infiltration","🐈",.05,"Vitesse de marche accroupie"]
  ]
};
const details = {};
function extend(branches, nodes, make) {
  function append(branch, list, start, seeds) {
    const last = seeds.slice();
    list.forEach(([key,name,icon,value,label], i) => {
      const tier = start + Math.floor(i/2), id = branch+"_"+key, ultimate = tier===7;
      const max = ultimate ? 1 : tier<=3 ? 3 : 2;
      const req = last[i%2] ? [last[i%2],1] : null;
      const rate = (Math.abs(value)*100).toFixed(2).replace(/\.?0+$/,"").replace(".",",");
      const desc = label+" "+(value>0?"+" : "−")+rate+" %"+(ultimate?".":" par rang.");
      nodes.push(make(id,branch,tier,name,icon,max,{ [key]:value },desc,{req,ultimate,cost:ultimate?3:1}));
      last[i%2]=id;
      details[key]={icon,label,lower:value<0};
    });
  }
  for(const [branch, list] of Object.entries(extensions)) {
    const seeds=nodes.filter(n=>n.branch===branch && n.tier===4).map(n=>n.id);
    const cap=nodes.find(n=>n.id===branch+"_cap");
    append(branch,list,5,seeds);
    if(cap) { cap.tier=7; cap.req=[branch+"_"+list[2][0],1]; }
  }
  for (const [id,name,icon,color,desc,list] of sections) {
    branches.push({id,name,icon,color,desc}); append(id,list,1,[]);
  }
}
module.exports={extend,details};
