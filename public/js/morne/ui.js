export const classes=[
  {id:"guard",name:"Chevalier",color:"#ffbc6b",motto:"Tiens la ligne et protège tes alliés.",
    symbol:'<path d="M48 9Q33 19 14 21C14 57 20 70 48 87Q83 69 82 21Q64 19 48 9Z"/><path d="M48 20V75M28 36H68M21 29Q25 63 39 68M75 29Q71 63 57 68"/><path class="solid" d="M48 27L55 38L48 51L41 38Z"/>'},
  {id:"mage",name:"Sorcier",color:"#c7a8ff",motto:"Invoque les étoiles et déchaîne les arcanes.",
    symbol:'<path d="M31 12Q5 36 27 57T83 47Q76 82 41 81T31 12Z"/><path class="solid" d="M54 6L60 28L79 34L60 40L54 61L48 40L29 34L48 28Z"/><path d="M78 10V22M72 16H84M9 67V77M4 72H14"/>'},
  {id:"medic",name:"Médic",color:"#79efd0",motto:"Referme les blessures et veille sur les tiens.",
    symbol:'<path d="M48 81C28 61 11 49 11 31C11 12 34 9 48 26C62 9 85 12 85 31C85 49 68 61 48 81Z"/><path class="solid" d="M41 31H55V42H66V55H55V66H41V55H30V42H41Z"/><path d="M10 55L22 70L34 75M86 55L74 70L62 75"/>'}
];
export function icon(c){
  return '<svg viewBox="0 0 96 96" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">'+c.symbol+'</svg>';
}
export const style=`
.morne-film .story-panel{position:absolute;inset:0;pointer-events:none;color:#fff6dc;font-family:Georgia,serif;font-weight:400}
.morne-film .story-panel button{pointer-events:auto;justify-content:center;white-space:nowrap;text-align:center;gap:.57cqw;padding:.54cqw 1.04cqw;min-height:0;line-height:1.2;font-size:1.18cqw;border:1px solid #ffdc9b80;background:#102935eb;animation:story-in .44s both;box-shadow:0 .35cqw .8cqw #06111c36;border-radius:2cqw}
.morne-film .story-panel button:is(:hover,:focus-visible){transform:translateY(-.22cqw);color:white;background:#1e4551;border-color:#fff0bd;outline:.14cqw solid #ffe8ab77;outline-offset:.21cqw}
.story-panel svg .solid{fill:currentColor;stroke:none}
.story-panel .kicker{font:700 .86cqw/1.35 system-ui,sans-serif;letter-spacing:.21em;text-transform:uppercase;color:#ffd98d}
.story-panel .map-titles{position:absolute;top:5.4%;left:3.45%;text-shadow:0 .14cqw .5cqw #0f243c;animation:story-in .6s both}
.story-panel .map-title{font-size:2.77cqw;letter-spacing:-.04em;margin:.18cqw 0 .35cqw}
.story-panel .map-job{display:flex;align-items:center;gap:.47cqw;font-size:1.29cqw}
.story-panel .map-job svg{width:1.74cqw;color:var(--tone)}
.story-panel .corner{position:absolute;right:3.2%;top:6%}
.story-panel .replay{position:absolute;bottom:5%;left:3.2%}
.story-panel .map-shade{position:absolute;inset:0;background:radial-gradient(ellipse at 0% 0%,#071a31a8,transparent 45%),linear-gradient(transparent 73%,#06213666)}
.story-panel .pin{position:absolute;translate:-50% 0;display:grid;justify-items:center;gap:.52cqw}
.story-panel .pin::before{content:"";width:.65cqw;height:.65cqw;rotate:45deg;background:#ffe297;box-shadow:0 0 .53cqw #ffbb28;animation:story-pulse 1.35s infinite alternate}
.morne-film .story-panel .launch{font-size:1.44cqw;background:linear-gradient(#ffe7a5,#f6b953);color:#372411;font-weight:bold;padding:.8cqw 1.63cqw;border:1px solid #fff6c9;box-shadow:inset 0 -.22cqw #b87330,0 .36cqw .8cqw #06111c70}
.morne-film .story-panel .launch:is(:hover,:focus-visible){background:#fff3bd;color:#472214}
.story-panel .pin .minor{font:600 .94cqw/1.15 system-ui;letter-spacing:.05em;color:#ffe7aa;text-shadow:0 .1cqw .26cqw #131625}
.story-panel .waiting{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:1.5cqw;background:radial-gradient(ellipse,#25243c,#060812);font-size:2.7cqw;animation:story-in .5s both}
.story-panel .spinner{border:.15cqw solid #ffc97662;width:2.8cqw;height:2.8cqw;rotate:45deg;display:grid;place-content:center;animation:story-turn 2s infinite}
.story-panel .spinner::after{content:"";width:1.33cqw;height:1.33cqw;background:#ffdb8c;box-shadow:0 0 1.4cqw #ffcd6b}
.story-panel .speaker{position:absolute;bottom:13%;width:100%;text-align:center;text-shadow:0 0 .6cqw black}
.story-panel .vocation{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(#050a1e40,transparent 40%,#0e082b70)}
.story-panel .choose-title{font-size:3.46cqw;letter-spacing:-.04em;margin:.38cqw 0 1.85cqw;text-shadow:0 .2cqw .63cqw #0d0b2c}
.story-panel .cards{display:flex;gap:2.1cqw}
.morne-film .story-panel .role{position:relative;display:flex;flex-direction:column;gap:1.23cqw;width:19.8cqw;height:25.8cqw;border:1px solid var(--tone);border-radius:10cqw 10cqw .7cqw .7cqw;background:radial-gradient(circle at 50% 33%,var(--mist),transparent 52%),linear-gradient(#171733e6,#0e1024f5);padding:2.35cqw 2.2cqw 1.53cqw;white-space:normal;animation:story-in .52s both;animation-delay:var(--delay);transition:transform .25s,box-shadow .35s}
.morne-film .story-panel .role::before{position:absolute;content:"";inset:.46cqw;border-radius:inherit;border:1px solid var(--mist)}
.morne-film .story-panel .role:is(:hover,:focus-visible){background:radial-gradient(circle at 50% 32%,var(--mist),transparent 80%),#14132e;box-shadow:0 0 3cqw var(--mist);transform:translateY(-.67cqw);outline-color:var(--tone)}
.story-panel .role svg{width:7.5cqw;height:7.5cqw;color:var(--tone);filter:drop-shadow(0 0 1cqw var(--tone));animation:story-float 2s ease-in-out infinite alternate}
.story-panel .role strong{font:normal 2.25cqw Georgia,serif;color:var(--tone)}
.story-panel .role small{font:normal 1.18cqw/1.33 Georgia,serif;min-height:3.36cqw;color:#fff4df}
.story-panel .role em{font:700 .87cqw system-ui;letter-spacing:.19em;color:var(--tone)}
@keyframes story-in{from{opacity:0;transform:translateY(.85cqw)}to{opacity:1}}
@keyframes story-turn{50%{rotate:225deg}to{rotate:405deg}}
@keyframes story-float{to{transform:translateY(-.51cqw) rotate(4deg)}}
@keyframes story-pulse{to{translate:0 .3cqw}}
`;
