// Rendu commun, y compris quand les shaders avancés ne sont pas installés.
import {Vector2} from "three";
import {drawWebGPU} from "./renderPath.js";
import {aa} from "./aa.js";
const _size=new Vector2();
export const basicRender={
  active:false, key:"", cfg:null, saturation:1,
  keyOf(){return ""},
  target(){return null},
  configure(renderer,s,mode,scale=1){aa.configure(renderer,mode,scale,false)},
  draw(renderer, scene, camera) {
    if (drawWebGPU(renderer, scene, camera, this)) return;
    if (aa.on && !renderer.getRenderTarget()) { // anticrénelage par passe : scène à part, puis copie à l'écran
      const info = renderer.info, reset = info.autoReset; info.reset(); info.autoReset = false;
      renderer.getDrawingBufferSize(_size); const out = aa.target(_size.x, _size.y);
      renderer.pointScale = aa.scale;
      try {
        if (this.active) this.render(scene, camera, renderer, out);
        else { renderer.setRenderTarget(out); renderer.render(scene, camera); }
        renderer.pointScale = 1; aa.finish();
      } finally { renderer.pointScale = 1; renderer.setRenderTarget(null); info.autoReset = reset; }
      return;
    }
    if (this.active) this.render(scene, camera);
    else renderer.render(scene, camera);
  },
  compileAsync(renderer, scene, camera, targetScene) {
    if (!renderer.compileAsync) { renderer.compile(scene, camera, targetScene); return Promise.resolve(); }
    const old = renderer.getRenderTarget(); let job;
    try { renderer.setRenderTarget(this.target()); job = renderer.compileAsync(scene, camera, targetScene); } finally { renderer.setRenderTarget(old); }
    return job.catch(() => {});
  },
};
