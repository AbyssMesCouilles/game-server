import {choices} from "./sound.js";

const style=`
dialog.morne-film{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;background:#03030a;padding:0;border:0;color:#fef3df;margin:0;overflow:hidden;outline:none;cursor:default}
.morne-film::backdrop{background:black}
.morne-film .cinema{position:absolute;top:50%;left:50%;width:min(100vw,214vh);aspect-ratio:2.14;transform:translate(-50%,-50%);isolation:isolate;overflow:hidden;container-type:inline-size}
.morne-film canvas,.morne-film .veil{width:100%;height:100%;display:block;position:absolute;inset:0;pointer-events:none}
.morne-film .veil{background:#02030a;z-index:3}
.morne-film .speech{position:absolute;bottom:5.2%;left:8%;width:84%;text-align:center;font:italic 500 clamp(16px,2.03cqw,45px)/1.35 Georgia,serif;letter-spacing:.01em;color:white;text-wrap:balance;text-shadow:0 1px 4px black,0 2px 15px #000,0 0 30px #060617;transition:opacity .23s}
.morne-film .speech:not(:empty)::before{content:"";position:absolute;z-index:-1;inset:-140% -12% -110%;background:linear-gradient(transparent,#060418c4)}
.morne-film .speech.player{color:#ffe4ad}
.morne-film .answers{position:absolute;bottom:6.7%;right:5.9%;width:38%;display:grid;gap:.55cqw}
.morne-film .answers:not(:empty)::before{content:"";position:absolute;inset:-90% -20% -45% -30%;z-index:-1;background:radial-gradient(ellipse at 80% 100%,#080817ee,transparent 72%);pointer-events:none}
.morne-film button{font:normal 500 clamp(13px,1.51cqw,34px)/1.2 Georgia,serif;display:flex;align-items:center;gap:1.24cqw;background:linear-gradient(99deg,#100f25d9,#161531c9 75%,#110e2c36);text-align:left;cursor:pointer;color:#fff5ec;border:0;border-top:1px solid #ad9fd033;border-bottom:1px solid #ad9fd05c;min-height:4.37cqw;padding:.54cqw 1.51cqw;transition:transform .21s,background .21s;animation:appear .33s both}
.morne-film button:nth-child(2){animation-delay:.07s}.morne-film button:nth-child(3){animation-delay:.14s}
.morne-film button b{border:1px solid #dfc395;display:grid;place-items:center;flex-shrink:0;width:1.41em;height:1.41em;transform:rotate(45deg);color:#f2d5a5;font:normal 400 .79em Georgia}
.morne-film button span{transform:rotate(-45deg)}
.morne-film button:hover,.morne-film button:focus-visible{outline:none;transform:translateX(-.62cqw);color:#ffe7ae;border-color:#efdaaf;background:linear-gradient(92deg,#4b3350ed,#24233ae8)}
.morne-film button:hover b,.morne-film button:focus-visible b{background:#ffdfad;color:#221929}
@keyframes appear{from{opacity:0;translate:1.5cqw 0}to{opacity:1;translate:0 0}}
@media(max-aspect-ratio: 4/3){.morne-film .answers{width:49%}.morne-film button{min-height:5.4cqw;font-size:1.97cqw}.morne-film .speech{font-size:2.56cqw}}
`;
export function screen(answer,exit){
  const root=document.createElement("dialog");
  root.className="morne-film";root.setAttribute("aria-label","Morne Story");
  root.innerHTML='<style>'+style+'</style><div class="cinema"><canvas></canvas><div class="speech" aria-live="polite"></div><div class="answers"></div><div class="veil"></div></div>';
  document.body.appendChild(root);root.showModal();
  const panel=document.createElement("div");panel.className="story-panel";
  root.querySelector(".cinema").append(panel);
  const el=k=>root.querySelector(k),list=el(".answers"),caption=el(".speech");
  root.oncancel=e=>{e.preventDefault();exit();};
  root.addEventListener("click",e=>{e.stopPropagation();const b=e.target.closest("button");if(b?.hasAttribute("data-index"))answer(+b.dataset.index);});
  function key(e){
    e.stopImmediatePropagation();
    if(e.type!=="keydown"||e.repeat)return;
    if(e.code==="Escape"){e.preventDefault();exit();return;}
    const m=/^(?:Digit|Numpad)([1-3])$/.exec(e.code);
    if(m){e.preventDefault();answer(+m[1]-1);return;}
    if(panel.childElementCount){
      const buttons=[...panel.querySelectorAll("button[data-pick]:enabled")];
      if(buttons.length&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.code)){
        const dir=["ArrowLeft","ArrowUp"].includes(e.code)?-1:1;
        e.preventDefault();
        const idx=buttons.indexOf(document.activeElement);
        buttons[idx<0?0:(idx+dir+buttons.length)%buttons.length].focus();
      }
      if(e.code==="Enter"&&document.activeElement?.tagName!=="BUTTON"){
        e.preventDefault();buttons[0]?.click();
      }
    }
    if(list.children.length&&["ArrowUp","ArrowDown"].includes(e.code)){
      e.preventDefault();const i=[...list.children].indexOf(document.activeElement);
      list.children[i<0?0:(i+(e.code==="ArrowDown"?1:2))%3].focus();
    }
  }
  for(const name of ["keydown","keyup"])window.addEventListener(name,key,true);
  return {
    panel,canvas:el("canvas"),
    fade(value){el(".veil").style.opacity=value;},
    say(str,player=false){caption.classList.toggle("player",player);caption.textContent=str;},
    options(i){
      list.replaceChildren();
      if(i==null)return;
      choices[i].forEach(([text],j)=>{
        const b=document.createElement("button");b.dataset.index=j;
        b.innerHTML="<b><span>"+(j+1)+"</span></b>";b.append(text);list.append(b);
      });
    },
    dispose(){
      for(const name of ["keydown","keyup"])window.removeEventListener(name,key,true);
      root.close();root.remove();
    }
  };
}
