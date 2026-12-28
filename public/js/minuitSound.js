// Bande-son de Minuit Bis, entièrement synthétisée : contrebasse, balais, piano électrique et vibraphone,
// avec un mouvement d'horlogerie calé sur la vraie pendule du casse. Rien n'est enregistré.
const hz=n=>440*2**((n-69)/12);
const BPM=92,BEAT=60/BPM,SWING=.64;
// Huit mesures en do mineur : basse, accord du piano, notes sûres pour le vibraphone.
const CHANGES=[
  [36,[58,63,67,74],[72,75,79,82]],[36,[58,62,67,75],[74,75,79,84]],
  [41,[56,60,63,67],[72,75,77,80]],[41,[56,60,65,70],[72,77,80,82]],
  [38,[56,60,65,72],[74,77,80,84]],[43,[53,59,63,68],[71,74,77,80]],
  [36,[58,63,67,74],[75,79,82,86]],[43,[53,59,65,68],[71,75,77,79]]
];

/** Rend { fx(nom), clock(secondes restantes, durée), mood(nom), dispose() }. Suit les volumes musique et effets du jeu. */
export function minuitSound(audio){
  const ctx=audio.ctx;
  if(!ctx||!audio.noiseBuf)return {fx(){},clock(){},mood(){},dispose(){}};
  const live=new Set();
  const bus=(to,v)=>{const g=ctx.createGain();g.gain.value=v;g.connect(to);return g};
  const score=bus(audio.music,0),effects=bus(audio.sfxVol,.9);
  const tone=ctx.createBiquadFilter();tone.type="lowpass";tone.frequency.value=1500;tone.connect(score);
  const echo=ctx.createDelay(1),back=bus(echo,.3),send=bus(echo,.22);
  echo.delayTime.value=BEAT*.75;echo.connect(back);echo.connect(tone);
  const strings=bus(score,0);
  const keep=(source,...nodes)=>{
    live.add(source);
    source.onended=()=>{live.delete(source);source.disconnect();for(const n of nodes)n.disconnect()};
  };
  const shape=(g,t,a,peak,dur)=>{
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,peak),t+a);
    g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  };
  const note=(to,t,f,dur,vol,{type="sine",end=f,a=.006}={})=>{
    const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;
    o.frequency.setValueAtTime(f,t);if(end!==f)o.frequency.exponentialRampToValueAtTime(end,t+dur);
    shape(g,t,a,vol,dur);o.connect(g).connect(to);o.start(t);o.stop(t+dur+.03);keep(o,g);
  };
  const air=(to,t,dur,vol,{type="bandpass",f=2000,end=f,q=1,a=.004}={})=>{
    const s=ctx.createBufferSource(),w=ctx.createBiquadFilter(),g=ctx.createGain();
    s.buffer=audio.noiseBuf;s.loop=true;w.type=type;w.Q.value=q;
    w.frequency.setValueAtTime(f,t);if(end!==f)w.frequency.exponentialRampToValueAtTime(end,t+dur);
    shape(g,t,a,vol,dur);s.connect(w).connect(g).connect(to);
    s.start(t,Math.random());s.stop(t+dur+.03);keep(s,w,g);
  };
  const bell=(to,t,f,dur,vol)=>{note(to,t,f,dur,vol);note(to,t,f*2.76,dur*.45,vol*.28);note(to,t,f*5.4,dur*.18,vol*.12)};
  const click=(t,high,vol)=>{
    air(effects,t,.028,vol*1.5,{f:high?4300:2900,q:7,a:.001});
    note(effects,t,high?1480:1040,.03,vol*.5,{type:"triangle",end:high?900:640,a:.001});
  };

  // ---------- Le trio ----------
  let step=0,next=ctx.currentTime+.12,tension=0,tune=0;
  const bar=(t,n)=>{
    const [root,chord,scale]=CHANGES[n%8],after=CHANGES[(n+1)%8][0];
    const walk=[root,root+(n%2?7:3),root+(n%2?10:7),after+(after>root?-1:1)];
    walk.forEach((m,i)=>{
      const at=t+i*BEAT;
      note(tone,at,hz(m),BEAT*.95,.34,{type:"triangle",a:.012});note(tone,at,hz(m+12),BEAT*.3,.05);
      air(tone,at,.022,.03,{f:900,q:1.4});
    });
    for(const [i,v] of [[0,.05],[1,.075],[1+SWING,.04],[2,.05],[3,.075],[3+SWING,.045]])air(tone,t+i*BEAT,.11,v,{type:"highpass",f:5200});
    air(tone,t+BEAT*.5,BEAT*1.6,.018,{f:2600,end:1500,q:.6,a:.3});
    for(const i of n%2?[SWING,2+SWING]:[1+SWING])for(const m of chord){
      note(tone,t+i*BEAT,hz(m),BEAT*1.3,.035,{a:.014});note(tone,t+i*BEAT,hz(m)*2.003,BEAT*.5,.008);
    }
    // une phrase de vibraphone une mesure sur deux environ, jamais deux fois la même
    if((n*7+(tune=(tune*5+3)%11))%5<3)for(let i=0;i<4;i++){
      if(Math.random()<.42)continue;
      const f=hz(scale[Math.floor(Math.random()*scale.length)]),at=t+(i+(Math.random()<.5?SWING:0))*BEAT;
      bell(tone,at,f,1.1,.045);bell(send,at,f,.9,.045);
    }
    if(tension>.5)for(let i=0;i<8;i++)for(const m of [chord[1]+12,chord[1]+13])note(strings,t+i*BEAT/2,hz(m),BEAT*.4,.03,{type:"sawtooth",a:.04});
  };
  const timer=setInterval(()=>{
    if(ctx.state!=="running")return;
    if(next<ctx.currentTime)next=ctx.currentTime+.06;
    while(next<ctx.currentTime+.4){bar(next,step++);next+=4*BEAT}
  },120);

  // ---------- Les effets ----------
  const now=()=>ctx.currentTime+.005;
  const FX={
    count(t){click(t,true,.32);bell(effects,t,hz(72),.5,.09)},
    go(t){for(const m of [60,67,72,79])bell(effects,t,hz(m),1.3,.075)},
    seal(t){[67,74,79,86].forEach((m,i)=>bell(effects,t+i*.055,hz(m),.9,.1));air(effects,t,.5,.1,{f:500,end:5200,a:.2})},
    rewind(t){
      air(effects,t,1.15,.26,{f:5200,end:260,q:2.2,a:.5});
      note(effects,t,hz(84),1.1,.06,{type:"triangle",end:hz(48),a:.25});
      for(let i=0,at=0;at<1.1;i++){click(t+at,i%2>0,.16+at*.12);at+=.17-.012*Math.min(i,10)}
      bell(effects,t+1.16,hz(60),1.6,.13);
    },
    open(t){
      for(const at of [0,.13,.24])air(effects,t+at,.07,.3,{f:1500-at*2400,q:4});
      note(effects,t+.3,96,.55,.4,{end:44});air(effects,t+.3,.7,.14,{f:420,end:1500,q:.8,a:.1});
      for(const m of [60,63,67,74])bell(effects,t+.42,hz(m),1.6,.07);
    },
    take(t){[79,83,86,91,95].forEach((m,i)=>bell(effects,t+i*.05,hz(m),1.1,.09))},
    drop(t){[79,74,67].forEach((m,i)=>bell(effects,t+i*.07,hz(m),.4,.08))},
    shard(t){bell(effects,t,hz(88),.7,.1);bell(effects,t+.07,hz(95),.9,.09)},
    alarm(t){
      for(let i=0;i<4;i++)note(effects,t+i*.14,i%2?622:831,.13,.085,{type:"square"});
      note(effects,t,150,.35,.3,{end:52});bell(effects,t,hz(54),1.1,.12);
    },
    shield(t){air(effects,t,.3,.2,{type:"highpass",f:3000,end:8000});bell(effects,t,hz(91),.6,.12)},
    portal(t){note(effects,t,280,.3,.13,{end:1150});note(effects,t+.1,1150,.35,.07,{end:420});air(effects,t,.4,.09,{f:900,end:3600,q:3})},
    dash(t){air(effects,t,.24,.24,{f:900,end:3300,q:.9,a:.03})},
    ward(t){FX.dash(t)},
    freeze(t){[96,91,86,79].forEach((m,i)=>bell(effects,t+i*.045,hz(m),1.3,.075));click(t,false,.4)},
    phase(t){note(effects,t,hz(55),1.5,.1,{end:hz(67),a:.3});air(effects,t,1.4,.05,{f:1800,q:5,a:.4})},
    mark(t){bell(effects,t,hz(84),.35,.1);bell(effects,t+.1,hz(84),.35,.1)},
    win(t){[60,67,72,75,79,84,87].forEach((m,i)=>bell(effects,t+i*.085,hz(m),1.9,.09));for(let i=0;i<3;i++)bell(effects,t+.75+i*.32,hz(48),1.8,.12)},
    lose(t){[67,63,60,55].forEach((m,i)=>bell(effects,t+i*.17,hz(m),1.1,.1));note(effects,t+.68,90,.9,.25,{end:40})}
  };
  const ease=(p,v,k=.4)=>{p.cancelScheduledValues(ctx.currentTime);p.setTargetAtTime(v,ctx.currentTime,k)};
  // menu : trio feutré, lointain. play : plus présent. hush : presque rien, pendant un rembobinage.
  const MOOD={menu:[1.35,1100],play:[1.75,2300],hush:[.35,420],end:[1.1,900]};
  let mood="",last=-1;
  const api={
    fx(name){if(ctx.state==="running")FX[name]?.(now())},
    /** À appeler à chaque nouvelle du serveur : bat la seconde, plus vite et plus fort sur la fin. */
    clock(left,total){
      const close=left<=5,beat=close?Math.ceil(left*2):Math.ceil(left);
      const level=left<=0?0:Math.max(0,Math.min(1,(8-left)/6));
      if(Math.abs(level-tension)>.04||(!level&&tension)){tension=level;if(mood==="play"){ease(tone.frequency,2300+level*3800);ease(strings.gain,level*.8)}}
      if(beat===last)return;
      const first=last<0;last=beat;if(first||left<=0||left>=total)return;
      if(ctx.state!=="running")return;
      click(now(),beat%2===0,close?.24+.05*(5-left):.1);
      if(close&&beat%2===0)note(effects,now(),68,.22,.26+.04*(5-left),{end:38});
    },
    mood(name){
      if(name===mood||!MOOD[name])return;mood=name;last=-1;tension=0;
      const [v,f]=MOOD[name];ease(score.gain,v);ease(tone.frequency,f);ease(strings.gain,0,.1);
    },
    dispose(){
      clearInterval(timer);
      const t=ctx.currentTime;
      for(const b of [score,effects]){b.gain.cancelScheduledValues(t);b.gain.setTargetAtTime(0,t,.05)}
      for(const s of live)try{s.stop(t+.3)}catch{}
      setTimeout(()=>{for(const n of [score,effects,tone,echo,back,send,strings])n.disconnect();live.clear()},420);
    }
  };
  api.mood("menu");
  return api;
}
