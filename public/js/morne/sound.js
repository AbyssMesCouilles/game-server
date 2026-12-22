import {dice,TAU,sin,cos,exp,clamp} from "./craft.js";

export const lines={
  hello:"Coucou toi, t’en fais pas, je te veux pas de mal.",
  here:"Au manoir de Morne. Tu dormais sur le perron. J’ai failli te marcher dessus !",
  who:"Moi ? Je m’appelle Lulu. Tu peux même demander aux corbeaux !",
  teeth:"Mes dents ? Oh ! C’est pour croquer les pommes. Tu veux voir ?",
  clock:"Minuit. Ici, il est toujours minuit. C’est pratique, hein ?",
  door:"Derrière la porte ? Personne. Enfin… personne de vivant.",
  head:"Tu es tombé du ciel. Le manoir t’a rattrapé. Mal.",
  bye:"Oh là là ! Tu poses beaucoup trop de questions !",
  follow:"Si tu veux des réponses… viens me trouver !"
};
export const choices=[
  [["Je suis où, là ?","here"],["T’es qui, toi ?","who"],["C’est quoi, ces dents ?","teeth"]],
  [["Il est quelle heure ?","clock"],["Qui habite ici ?","door"],["Pourquoi j’ai aussi mal au crâne ?","head"]],
  [["Attends, qui m’a fait venir ? Pourquoi moi ?","bye"],["T’es morte ici ? Quand ? Comment ?","bye"],["Et si je rentre ? Je risque quoi ?","bye"]]
];
export const chapterLines={
  knight:"Doucement… Je suis le chevalier Christophe.",
  wound:"Arnold m’a laissé pour mort. Je ne peux plus lever mon épée.",
  gift:"Prends mon amulette. Elle te parlera… si elle te choisit.",
  pulse:"Enfin… Un cœur qui bat. Tu m’entends ?",
  vow:"Je suis l’âme de cet écrin. Choisis ta voie.",
  guard:"Chevalier. Que ton bouclier ne cède jamais.",
  mage:"Sorcier. Que les étoiles répondent à ton appel.",
  medic:"Médic. Que tes mains redonnent la vie.",
  arnold:"Va. Affronte Arnold. Libère le manoir de Morne."
};
export function sound(audio,signal,scene){
  const ctx=audio.ctx,voices={};
  if(!ctx)return {say:()=>null,level:()=>0,move(){},update(){},dispose(){}};
  const rand=dice(1983),bus=ctx.createGain(),score=ctx.createGain(),pan=ctx.createStereoPanner(),nodes=new Set();
  bus.connect(audio.sfx);score.connect(audio.music);pan.connect(bus);
  const impulse=ctx.createBuffer(2,ctx.sampleRate*1.9,ctx.sampleRate);
  for(let j=0;j<2;j++){
    const p=impulse.getChannelData(j);for(let i=0;i<p.length;i++)p[i]=(2*rand()-1)*exp(-6*i/p.length);
  }
  const verb=ctx.createConvolver(),wet=ctx.createGain();verb.buffer=impulse;wet.gain.value=.21;
  pan.connect(verb).connect(wet).connect(bus);
  const noise=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=rand()*2-1;
  const crow=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.51),ctx.sampleRate);
  let phase=0;
  for(let i=0;i<crow.length;i++){
    const t=i/ctx.sampleRate,u=t/.51;
    phase+=TAU*(410+158*sin(u*3.67)+sin(81*t)*8+rand()*14)/ctx.sampleRate;
    crow.getChannelData(0)[i]=(.32*sin(phase)+.31*sin(phase*2)+.18*sin(phase*3.03)+.1*sin(phase*4)+data[i]*.21)*(.74+.26*cos(185*t))*sin(u*Math.PI)**.8;
  }
  function play(n,at,duration){ nodes.add(n);n.onended=()=>nodes.delete(n);n.start(at);if(duration)n.stop(at+duration); }
  function tone(f,to,vol,len,attack=.01,busOut=score,type="sine"){
    const at=ctx.currentTime,o=ctx.createOscillator(),a=ctx.createGain();
    o.type=type;o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(to,at+len);
    a.gain.setValueAtTime(.0001,at);a.gain.linearRampToValueAtTime(vol,at+attack);a.gain.exponentialRampToValueAtTime(.0001,at+len);
    o.connect(a).connect(busOut);play(o,at,len+.03);
  }
  function air(f,to,q,vol,len,attack=.02){
    const at=ctx.currentTime,n=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    n.buffer=noise;n.loop=true;filter.type="bandpass";filter.Q.value=q;
    filter.frequency.setValueAtTime(f,at);filter.frequency.exponentialRampToValueAtTime(to,at+len);
    gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(vol,at+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,at+len);n.connect(filter).connect(gain).connect(bus);play(n,at,len+.05);
  }
  function call(rate,p){
    const n=ctx.createBufferSource(),a=ctx.createGain(),s=ctx.createStereoPanner();
    n.buffer=crow;n.playbackRate.value=rate;a.gain.value=.16;s.pan.value=p;n.connect(a).connect(s);s.connect(bus);s.connect(verb);
    play(n,ctx.currentTime);
  }
  function chime(f){
    for(const [k,vol] of [[1,.052],[2.012,.018],[3.98,.006],[1.003,.021]])tone(f*k,f*k*.997,vol,3.6,.008);
  }
  const cues=[
    [.8,()=>call(.94,-.35)],[1.44,()=>call(.86,-.23)],[2.48,()=>call(1.06,.41)],
    [3.68,()=>{air(508,59,.64,.87,4.7);tone(96,28,.38,4,.013, bus);air(1350,41,1,.51,1.29);}],
    [4.12,()=>air(121,59,.59,.94,4.8,.38)],[6.89,()=>air(2100,243,.55,.28,1.74,.33)],
    [8.14,()=>tone(88,41,.17,.45,.018,bus)],[8.4,()=>tone(77,37,.13,.39,.01,bus)],
    [10.59,()=>air(670,1560,2,.084,1.5,.32)],[11.58,()=>air(2090,382,1.2,.17,.91)],
    [12.44,()=>air(620,94,.96,.23,.41)],[14.78,()=>air(1900,227,.95,.24,1.25)],
    [15.69,()=>{air(703,92,.85,.35,.45);tone(115,43,.105,.47,.016,bus);}],
    [16.46,()=>air(2441,433,.7,.13,1.23,.41)],[18.5,()=>chime(1318.5)]
  ];
  let i=scene==="prologue"?0:cues.length,wind=0,note=0,beat=0,voice=null,begin=0;
  const notes=[293.66,440,587.33,659.25,698.46,0,554.37,440,349.23,440,523.25,0,329.63,293.66,0,0];
  function update(t,x){
    while(i<cues.length&&t>=cues[i][0])cues[i++][1]();
    if(t>=wind){air(273,159,1.6,.122,10,3.7);air(1170,363,3,.052,8,2.72);wind=t+4.2;}
    if(t>=note){
      const f=notes[beat%16];
      if(beat%4===0)for(const ratio of [1,1.502,2.003])tone((beat%16<8?73.42:58.27)*ratio,(beat%16<8?73.3:58.38)*ratio,.033,7,1.51);
      if(f)chime(f);beat++;note=t+(beat%4===0?1.84:beat%2===0?1.13:.66);
    }
    pan.pan.setTargetAtTime(Math.max(-.45,Math.min(.45,x*.34)),ctx.currentTime,.052);
  }
  // Le premier dialogue arrive après le réveil. Le chargement ne doit jamais
  // retenir le premier plan, même si une réplique manque sur le serveur.
  if(scene!=="map")for(const id of Object.keys(scene==="prologue"?lines:chapterLines))loadVoice(id);
  async function loadVoice(id){
    try{
      const r=await fetch("audio/morne/"+id+".webm",{signal});
      if(!r.ok)throw Error(String(r.status));
      const buf=await ctx.decodeAudioData(await r.arrayBuffer()),a=buf.getChannelData(0);
      const env=new Float32Array(Math.ceil(buf.duration*40));
      for(let i=0;i<a.length;i+=6)env[Math.floor(i*40/buf.sampleRate)]+=a[i]*a[i];
      for(let i=0;i<env.length;i++)env[i]=clamp(Math.sqrt(env[i])*.62);
      voices[id]={buf,env};
    }catch(e){if(!signal.aborted)console.warn("Réplique indisponible",id,e);}
  }
  function say(id){
    voice=voices[id]; if(!voice)return null;
    const n=ctx.createBufferSource();n.buffer=voice.buf;
    begin=ctx.currentTime;n.connect(pan);play(n,begin);return voice.buf.duration;
  }
  function level(){
    if(!voice)return 0;
    const k=(ctx.currentTime-begin)*40,i=Math.floor(k);
    return (voice.env[i]||0)*(1-k+i)+(voice.env[i+1]||0)*(k-i);
  }
  function move(kind){
    if(kind==="jump"){air(720,3100,1.2,.32,.43,.07);tone(106,46,.17,.27,.01,bus);}
    else if(kind==="step"){air(731,180,.76,.3,.28);tone(102,47,.17,.29,.01,bus);}
    else if(kind==="gem"){[523,784,1046,1568].forEach(chime);air(340,2745,.7,.32,2.2,.62);}
    else if(kind==="pop"){tone(302,855,.088,.26,.013,bus);tone(111,357,.06,.38,.01,bus);}
    else if(kind==="node"){chime(880);chime(1318.5);}
    else if(kind==="door"){air(280,45,.73,.75,2.2);tone(196,47,.04,1.3,.28,bus,"triangle");}
    else if(kind==="slam"){air(309,82,.6,1.17,1.8);tone(112,33,.31,1.88,.005,bus);}
    else {air(382,2454,.92,.144,.68,.19);tone(715,1263,.035,.71,.139,pan);}
  }
  return {say,level,move,update,dispose(){
    for(const n of nodes)n.stop();nodes.clear();bus.disconnect();score.disconnect();verb.disconnect();
  }};
}
