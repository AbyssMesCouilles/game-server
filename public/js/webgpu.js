// Module chargé à la demande. Version liée à three r170 par tools/build-client.js.
// Les objets du jeu restent utilisables en WebGL après chaque image WebGPU.
import {
  BufferGeometry, BufferAttribute, getViewPosition, getNormalFromDepth, getScreenPosition, Break, Loop, uv, rtt, Vector2, Vector3, HalfFloatType,
  PostProcessing, pass, saturation, If, ShadowNode, NodeMaterial, PMREMGenerator, WebGPURenderer, PerspectiveCamera, Scene, Color, RenderTarget,
  SpotLight, PointLight, HemisphereLight, DirectionalLight, AmbientLight,
  MeshBasicNodeMaterial, Fn, uniform, attribute, positionGeometry, positionWorld, positionLocal, modelWorldMatrix, modelWorldMatrixInverse, cameraPosition,
  cameraWorldMatrix, cameraViewMatrix, reference, materialEmissive, normalView,
  frontFacing, texture, float, vec2, vec3, vec4, sin, cos, mix, step, smoothstep, fract,
} from "three/webgpu";

import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { SkyMesh } from "three/addons/objects/SkyMesh.js";
import { redefini } from "./redefini.js";

// Les textures issues d'une cible WebGL ne sont pas lisibles par WebGPU.
// Recalculer le ciel et ses reflets une seule fois sur le bon périphérique.
function makeEnvironment(r, scene) {
  const sky = new SkyMesh(), sc = new Scene(), u = scene.userData.fx.sky.uniforms;
  for (const k of ["turbidity", "rayleigh", "mieCoefficient", "mieDirectionalG"]) sky[k].value = u[k].value;
  sky.sunPosition.value.copy(u.sunPosition.value);
  sky.scale.setScalar(50);
  sc.add(sky);
  const pmrem = new PMREMGenerator(r);
  try {
    const target = pmrem.fromScene(sc, 0.04);
    scene.environment.addEventListener("dispose", () => target.dispose());
    return target.texture;
  } finally {
    pmrem.dispose();
    sky.geometry.dispose();
    sky.material.dispose();
  }
}

// La passe fixe et la passe mobile utilisent la même projection et le même
// matériau de profondeur. La couleur ET la profondeur restent sur la carte.
class CachedSun extends ShadowNode {
  constructor(light) {
    super(light);
    this.depth = new NodeMaterial();
    this.depth.fragmentNode = vec4(0, 0, 0, 1);
    this.depth.isShadowNodeMaterial = true;
  }

  updateShadow({ renderer: r, camera, scene }) {
    const { shadow: s, shadowMap: target, light } = this;
    const oldTarget = r.getRenderTarget(), oldFilter = r.getRenderObjectFunction();
    const oldMat = scene.overrideMaterial, clear = r.autoClear;
    const { device } = r.backend;
    this._depthVersionCached = target.depthTexture.version;
    s.updateMatrices(light);
    s.camera.layers.mask = camera.layers.mask;
    const draw = fixed => {
      r.autoClear = fixed;
      r.setRenderObjectFunction((o, ...args) => {
        if (o.castShadow && (o.staticShadow === true) === fixed) r.renderObject(o, ...args);
      });
      r.render(scene, s.camera);
    };
    try {
      r.setRenderTarget(target);
      scene.overrideMaterial = this.depth;
      const dirty = !this.cache || s.staticDirty;
      if (dirty) draw(true);
      const encode = device.createCommandEncoder();
      const size = [target.width, target.height, 1];
      if (!this.cache) {
        this.cache = [target.texture, target.depthTexture].map(tex => {
          const live = r.backend.get(tex).texture;
          const fixed = device.createTexture({ size, format: live.format,
            usage: GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST });
          return { live: { texture: live }, fixed: { texture: fixed } };
        });
      }
      for (const { live, fixed } of this.cache)
        encode.copyTextureToTexture(dirty ? live : fixed, dirty ? fixed : live, size);
      device.queue.submit([encode.finish()]);
      s.staticDirty = false;
      draw(false);
    } finally {
      r.autoClear = clear;
      r.setRenderTarget(oldTarget);
      r.setRenderObjectFunction(oldFilter);
      scene.overrideMaterial = oldMat;
    }
  }

  dispose() {
    if (this.cache) for (const pair of this.cache) pair.fixed.texture.destroy();
    this.cache = null;
    this.depth.dispose();
    if (this.shadowMap) super.dispose();
  }
}

const lights = { SpotLight, PointLight, HemisphereLight, DirectionalLight, AmbientLight };

// La carte et le tunnel du train utilisent les mêmes bornes en RAM que WebGL.
function darkZones(bounds) {
  const lo = bounds.min.map(v => uniform(v, "vec4"));
  const hi = bounds.max.map(v => uniform(v, "vec4"));
  return Fn(() => {
    const dark = float(0).toVar();
    If(lo[0].w.greaterThan(0), () => {
      for (let i = 0; i < lo.length; i++) {
        const dist = positionWorld.sub(lo[i].xyz).min(hi[i].xyz.sub(positionWorld));
        const edge = dist.x.min(dist.y).min(dist.z);
        dark.assign(dark.max(edge.div(hi[i].w.max(0.001)).clamp().mul(lo[i].w)));
      }
    });
    return dark.oneMinus();
  });
}

// Les lots de particules sont dans le repère monde. Leur rotation et leur
// taille s'appliquent dans le plan de la caméra avant projection.
function spriteBatch(src) {
  const n = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: src.blending, fog: src.fog });
  const sr = attribute("iSR", "vec3"), p = positionGeometry.xy.mul(sr.xy);
  const c = cos(sr.z), s = sin(sr.z);
  const off = vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c)));
  n.positionNode = attribute("iPos", "vec3").add(cameraWorldMatrix.mul(vec4(off, 0, 0)).xyz);
  n.colorNode = texture(src.uniforms.map.value).mul(attribute("iCol", "vec4"));
  return n;
}

function liquid(n) {
  // Un même programme peut dessiner deux bouteilles à des hauteurs différentes.
  const field = (key, type) => reference("material.userData.liq." + key + ".value", type);
  const normal = field("uN", "vec3"), surf = vec3(field("uSurf", "color"));
  const base = vec3(reference("material.color", "color"));
  const time = field("uTime", "float");
  const h = positionWorld.sub(field("uFill", "vec3")).dot(normal);
  n.colorNode = Fn(() => {
    h.greaterThan(0).discard();
    return frontFacing.select(mix(base, surf, smoothstep(-0.006, 0, h).mul(0.75)), surf);
  })();
  n.normalNode = frontFacing.select(normalView, cameraViewMatrix.mul(vec4(normal, 0)).xyz.normalize().negate());
  const q = positionWorld.mul(150).sub(vec3(0, time.mul(5), 0));
  const noise = fract(sin(q.floor().dot(vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
  const bubbles = step(0.94, noise).mul(smoothstep(0.12, 0.24, fract(q).sub(0.5).length()).oneMinus())
    .mul(smoothstep(-0.01, 0, h).oneMinus());
  n.emissiveNode = materialEmissive.add(surf.mul(bubbles.mul(1.6).add(frontFacing.select(0, field("uGlow", "float").add(0.3).mul(0.35)))));
}

// Même champ de vent qu'en WebGL. positionLocal contient déjà la pose du
// squelette ou le placement de chaque feuille à ce stade de Three r170.
function breeze(n,fields) {
  const tree=!!fields.briseT;
  const u=tree?reference("material.breezeFields.briseT.value","float"):reference("material.breezeFields.brise.value","vec4");
  n.positionNode=Fn(()=>{
    const p=modelWorldMatrix.mul(vec4(positionLocal,1)).xyz.toVar();
    let shift;
    if (tree) {
      const delta=cameraPosition.xz.sub(p.xz);
      const exposure=smoothstep(625,4225,delta.dot(delta)).oneMinus().mul(smoothstep(.22,4.8,p.y));
      const phase=p.xz.dot(vec2(.115,.071));
      const front=sin(u.mul(1.18).sub(phase)).max(0);
      const air=front.mul(front).mul(.69).add(.31).mul(sin(u.mul(.56).add(phase.mul(.8))).mul(.14).add(.86));
      const flutter=sin(u.mul(3.55).add(p.dot(vec3(.86,1.2,.54))));
      shift=vec3(.127,.009,.046).add(vec3(.015,.014,.023).mul(flutter)).mul(air).mul(exposure);
    } else {
      const phase=p.dot(vec3(8.8,10.7,4.4));
      const weight=attribute("souplesse","float");
      const wave=sin(u.z.mul(6.1).sub(phase)).mul(.19).add(.84).add(sin(u.z.mul(11.8).add(phase.mul(1.72))).mul(.093));
      shift=vec3(u.x.mul(wave),u.w.mul(.007).mul(sin(u.z.mul(7.6).sub(phase))),u.y.mul(wave)).mul(weight);
    }
    return positionLocal.add(modelWorldMatrixInverse.mul(vec4(shift,0)).xyz);
  })();
}

function materials(r, bounds) {
  const darkness = darkZones(bounds);
  const from = r.library.fromMaterial.bind(r.library);
  r.library.fromMaterial = m => {
    if (m.userData.spriteBatch) return spriteBatch(m);
    const n = from(m);
    if (!n || n === m) return n;
    if (m.userData.liq) liquid(n);
    if (m.breezeFields) breeze(n,m.breezeFields);
    if (!m.transparent) {
      const output = n.setupOutput.bind(n);
      n.setupOutput = (builder, color) => output(builder, vec4(color.rgb.mul(darkness()), color.a));
    }
    return n;
  };
}

// Ombres de contact à résolution réglable. Le rayon suit la direction du soleil
// dans le repère de la caméra et s'arrête dès le premier obstacle proche.
function contact(depth, camera, sun, [steps, distance]) {
  const inverse = uniform(camera.projectionMatrixInverse), proj = uniform(camera.projectionMatrix);
  const px = uv();
  return Fn(() => {
    const pos = getViewPosition(px, depth.x, inverse).toVar();
    const normal = getNormalFromDepth(px, depth.value, inverse).toVar();
    const dist = pos.z.negate(), shadow = float(0).toVar();
    If(normal.dot(sun).greaterThan(0.05).and(dist.lessThan(40)), () => {
      const step = sun.mul(distance / steps);
      const point = pos.add(normal.mul(dist.mul(0.0015).add(0.01))).toVar();
      Loop(steps, ({ i }) => {
        point.addAssign(step);
        const p = getScreenPosition(point, proj).toVar();
        If(p.x.min(p.y).lessThan(0).or(p.x.max(p.y).greaterThan(1)), () => { Break(); });
        const diff = getViewPosition(p, depth.uv(p).x, inverse).z.sub(point.z);
        If(diff.greaterThan(dist.mul(0.002).add(0.015)).and(diff.lessThan(0.3)), () => {
          shadow.assign(smoothstep(25, 40, dist).oneMinus().mul(float(i).mul(0.4 / steps).oneMinus()));
          Break();
        });
      });
    });
    return vec4(vec3(shadow), 1);
  })();
}

function rays(depth, sunUV, intensity) {
  return Fn(() => {
    const d = uv().sub(sunUV).mul(0.9 / 32);
    const p = uv().toVar(), level = float(0).toVar(), weight = float(1).toVar();
    If(intensity.x.greaterThan(0), () => {
      Loop(32, () => {
        p.subAssign(d);
        level.addAssign(step(0.99999, depth.uv(p.clamp(0, 0.99999)).x).mul(weight));
        weight.mulAssign(0.962);
      });
    });
    return vec4(intensity.mul(level.div(32)), 1);
  })();
}

function flare(src, aspect, strength) {
  return Fn(() => {
    const p = uv().oneMinus(), delta = p.oneMinus().sub(0.5).mul(0.36);
    const dir = delta.add(0.00001).normalize();
    const sum = vec3(0).toVar();
    const chroma = (q, k) => vec3(src.uv(q.add(dir.mul(k))).r, src.uv(q).g, src.uv(q.sub(dir.mul(k))).b);
    const weight = q => q.sub(0.5).length().div(0.7071).oneMinus().max(0);
    for (let i = 1; i < 6; i++) {
      const q = p.add(delta.mul(i));
      const tint = sin(vec3(0, 2.1, 4.2).add(1.9 * i)).mul(0.45).add(0.55);
      sum.addAssign(chroma(q, 0.004 * i).mul(weight(q).pow(8)).mul(tint));
    }
    const h = p.add(dir.mul(vec2(1, aspect)).mul(0.45));
    sum.addAssign(chroma(h, 0.012).mul(weight(h).pow(6)).mul(0.5));
    const streak = vec3(0).toVar();
    for (let i = -6; i <= 6; i++) streak.addAssign(src.uv(uv().add(vec2(i * 0.024, 0))).rgb.mul(Math.exp(-Math.abs(i) * 0.4)));
    return vec4(sum.add(streak.mul(vec3(0.3, 0.5, 1)).mul(0.045)).mul(strength), 1);
  })();
}

function effects(r, scene, camera, fx) {
  const input = pass(scene, camera), color = input.getTextureNode(), depth = input.getTextureNode("depth");
  const sat = uniform(1), sun = uniform(new Vector3()), sunUV = uniform(new Vector2());
  const sunColor = uniform(new Color(0)), tint = uniform(0), aspect = uniform(1);
  const map = scene.userData.fx || {}, dir = new Vector3(), v = new Vector3();
  const targets = [];
  function reduced(node, scale) {
    const target = rtt(node, 1, 1, { type: HalfFloatType, depthBuffer: false });
    target.pixelRatio = 1;
    targets.push({ target, scale });
    return target;
  }
  let result = color.rgb, ambient, halo;
  if (fx.ao) {
    ambient = ao(depth, null, camera);
    ambient.SAMPLES.value = fx.ao[0];
    ambient.radius.value = fx.ao[1];
    result = result.mul(ambient.r);
  }
  if (fx.contact && map.sun) {
    const occlusion = reduced(contact(depth, camera, sun, fx.contact), 1 / fx.cfg.scale);
    result = result.mul(occlusion.r.mul(0.5).oneMinus());
  }
  if (fx.bloom || fx.cfg.flare) {
    halo = bloom(color, 1, 0.3, 1);
    result = result.add(halo.rgb.mul(fx.bloom?.[0] || 0));
    if (fx.cfg.flare) result = result.add(reduced(flare(halo.getTextureNode(), aspect, tint), 4).rgb);
  }
  if (fx.cfg.rays && map.rays && map.sun) result = result.add(reduced(rays(depth, sunUV, sunColor), 4).rgb);
  const chain = new PostProcessing(r);
  chain.outputNode = vec4(saturation(result, sat), 1);
  return {
    scene, key: fx.key,
    draw(fx) {
      const { width, height } = r.domElement;
      for (const {target, scale} of targets) {
        const w = Math.ceil(width / scale), h = Math.ceil(height / scale);
        if (target.width !== w || target.height !== h) target.setSize(w, h);
      }
      sat.value = fx.saturation;
      const f = scene.fog?.color;
      const day = f && f.r * 0.2126 + f.g * 0.7152 + f.b * 0.0722 > 0.2;
      if (halo) halo.threshold.value = (fx.bloom || [0, 0.9, 3])[day ? 2 : 1];
      aspect.value = width / height;
      tint.value = day ? 0.025 : 0.035;
      if (map.sun) {
        dir.copy(map.sun.position).sub(map.sun.target.position).normalize();
        sun.value.copy(dir).transformDirection(camera.matrixWorldInverse);
        const facing = dir.dot(camera.getWorldDirection(v));
        const k = Math.min(1, Math.max(0, (facing - 0.15) / 0.75));
        v.copy(camera.position).addScaledVector(dir, 1000).project(camera);
        sunUV.value.set(v.x * 0.5 + 0.5, 0.5 - v.y * 0.5);
        sunColor.value.copy(map.sun.color).multiplyScalar(0.55 * map.sun.intensity / 2.6 * k * k * (3 - 2 * k));
      }
      chain.render();
    },
    dispose() {
      input.dispose();
      ambient?.noiseNode.value.dispose();
      ambient?.dispose();
      halo?.dispose();
      for (const {target} of targets) target.renderTarget.dispose();
    },
  };
}

async function verify(r) {
  // La copie GPU → CPU de r170 impose des lignes alignées sur 256 octets.
  const target = new RenderTarget(64, 1), scene = new Scene();
  scene.background = new Color(0x00ff00);
  try {
    r.setRenderTarget(target);
    r.render(scene, new PerspectiveCamera());
    const px = await r.readRenderTargetPixelsAsync(target, 0, 0, 64, 1);
    if (!(px[1] > 200 && px[0] < 60 && px[2] < 60)) throw Error("Image de contrôle WebGPU incorrecte");
  } finally {
    r.setRenderTarget(null);
    target.dispose();
  }
}

// WebGPU exige des attributs alignés sur quatre octets. Conserver les
// poids d'origine dans le cache WebGL et ne convertir que les tenues vues.
// L'index est privé car Three élargit les index 16 bits en place.
const aligned=new WeakMap();
function gpuForm(source) {
  if(aligned.has(source)) return aligned.get(source);
  const g=new BufferGeometry();
  const a=source.attributes;
  for (const [key,v] of Object.entries(a)) {
    if(v.itemSize*v.array.BYTES_PER_ELEMENT%4===0) g.setAttribute(key,v);
    else if(v.itemSize===3 && v.normalized) {
      const data=new v.array.constructor(v.count*4), one=v.array instanceof Uint16Array?65535:127;
      for(let i=0;i<v.count;i++) {
        data[i*4]=v.array[i*3]; data[i*4+1]=v.array[i*3+1]; data[i*4+2]=v.array[i*3+2]; data[i*4+3]=one;
      }
      g.setAttribute(key,new BufferAttribute(data,4,true));
    } else if(v.itemSize===1) {
      const data=new Float32Array(v.count);
      for(let i=0;i<v.count;i++) data[i]=v.getX(i);
      g.setAttribute(key,new BufferAttribute(data,1));
    } else g.setAttribute(key,v);
  }
  g.index=source.index?.array instanceof Uint16Array ? new BufferAttribute(new Uint32Array(source.index.array),1) : source.index;
  g.groups=source.groups;g.drawRange=source.drawRange;
  g.boundingSphere=source.boundingSphere;g.boundingBox=source.boundingBox;
  source.addEventListener("dispose",()=>{g.dispose();aligned.delete(source);});
  aligned.set(source,g);
  return g;
}

export async function createEngine(gl, bounds, fail, smooth) {
  const canvas = document.createElement("canvas");
  canvas.id = "sceneWebGPU";
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none";
  const r = new WebGPURenderer({ canvas, antialias: !!smooth, powerPreference: "high-performance" });
  const camera = new PerspectiveCamera();
  const skies = new WeakMap(), shadows = new WeakMap(), active = [], forms=[], originals=[];
  let chain, device, disposed = false, reason;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    try { chain?.dispose(); r.dispose(); } finally { device?.destroy(); }
  };
  try {
    r.onDeviceLost = () => { if (!disposed) fail(Error("Périphérique perdu")); };
    await r.init();
    if (!r.backend.isWebGPUBackend) throw Error("Pilote WebGPU absent");
    device = r.backend.device;
    device.addEventListener("uncapturederror", e => { if (!disposed) fail(e.error); });
    await verify(r);
    r.toneMapping = gl.toneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = gl.shadowMap.type;
    materials(r, bounds);
  } catch (e) { dispose(); throw e; }

  function inspectMaterial(m) {
    if (!m || !m.visible || m.userData.spriteBatch || m.userData.liq) return;
    if (m.isShaderMaterial || (!m.breezeFields && !m.arrondis && (redefini(m, "onBeforeCompile") || m.userData.parFormat)) || !r.library.getMaterialNodeClass(m.type)) reason = "matériau spécifique";
  }

  function inspect(o) {
    if (reason) return;
    // WebGL arrondit la taille des palettes à la première image. Fixer cette
    // taille avant que WebGPU ne réserve son tampon d'os pour le même avatar.
    if (o.isSkinnedMesh) {
      if (!o.skeleton.boneTexture) o.skeleton.computeBoneTexture();
      if (o.geometry.attributes.souplesse || o.geometry.attributes.normal?.array instanceof Int8Array) forms.push(o);
    }
    if (o.isLight) {
      // Les deux bundles ont des constructeurs distincts pour une même lumière.
      if (!r.library.getLightNodeClass(o.constructor)) {
        const cls = lights[o.type] && r.library.getLightNodeClass(lights[o.type]);
        if (!cls) { reason = "éclairage spécifique"; return; }
        r.library.addLight(cls, o.constructor);
      }
      if (o.castShadow && o.shadow) active.push(o);
    }
    if (Array.isArray(o.material)) o.material.forEach(inspectMaterial);
    else if (o.material) inspectMaterial(o.material);
  }

  return {
    canvas, dispose,
    ready: () => device.queue.onSubmittedWorkDone(),
    unsupported(scene) {
      if (scene.userData.fx?.decharge) return "effets de Décharge";
      if (scene.userData.fx?.sky?.cycle) return "cycle jour et nuit";
      active.length = 0; forms.length=0;
      reason = "";
      scene.traverseVisible(inspect);
      return reason;
    },
    draw(gl, scene, source, fx) {
      if (canvas.width !== gl.domElement.width || canvas.height !== gl.domElement.height)
        r.setSize(gl.domElement.width, gl.domElement.height, false);
      r.toneMappingExposure = gl.toneMappingExposure;
      source.updateMatrixWorld();
      camera.copy(source, false);
      camera.coordinateSystem = r.coordinateSystem;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      // Les deux API utilisent des conventions de profondeur différentes. Aucun
      // changement de projection ni de cible d'ombre ne doit fuiter vers WebGL.
      const { background, environment, overrideMaterial: override } = scene;
      let swapped = 0;
      try {
        for (const o of forms) {
          originals.push(o.geometry);
          o.geometry=gpuForm(o.geometry);
        }
        if (environment && scene.userData.fx?.sky) {
          if (!skies.has(scene)) skies.set(scene, makeEnvironment(r, scene));
          scene.environment = skies.get(scene);
          if (background?.isCubeTexture) scene.background = scene.environment;
        }
        for (const light of active) {
          const origin = light.shadow;
          let item = shadows.get(light);
          if (!item) {
            item = { variants: new Map() };
            shadows.set(light, item);
            environment?.addEventListener("dispose", () => {
              for (const sun of item.variants.values()) {
                sun.shadow.shadowNode?.dispose();
                sun.dispose();
              }
            });
          }
          // En r170, redimensionner une cible d'ombre déjà liée laisse parfois
          // une référence GPU invalide. Chaque résolution garde sa propre cible.
          const key = origin.mapSize.x;
          let gpu = item.variants.get(key);
          if (!gpu) {
            gpu = light.clone(false);
            if (origin.cacheStatic) gpu.shadow.shadowNode = new CachedSun(gpu);
            item.variants.set(key, gpu);
          }
          gpu.position.copy(light.position);
          gpu.target = light.target;
          gpu.color.copy(light.color);
          gpu.intensity = light.intensity;
          const s = gpu.shadow;
          s.camera.copy(origin.camera, false);
          s.camera.coordinateSystem = r.coordinateSystem;
          s.camera.updateProjectionMatrix();
          s.bias = origin.bias; s.normalBias = origin.normalBias;
          s.autoUpdate = gl.shadowMap.autoUpdate;
          s.staticDirty = origin.staticDirty || item.current !== gpu || canvas.hidden;
          s.needsUpdate = !s.map || gl.shadowMap.needsUpdate || s.staticDirty;
          item.current = gpu;
          item.index = light.parent.children.indexOf(light);
          light.parent.children[item.index] = gpu;
          swapped++;
        }
        if (chain && (!fx.active || chain.key !== fx.key || chain.scene !== scene)) {
          chain.dispose();
          chain = null;
        }
        if (fx.active) {
          chain ||= effects(r, scene, camera, fx);
          chain.draw(fx);
        } else r.render(scene, camera);
        if (!canvas.hidden) {
          for (const o of active) if (o.shadow.cacheStatic) o.shadow.staticDirty = false;
          gl.shadowMap.needsUpdate = false;
        }
      } finally {
        for(let i=0;i<originals.length;i++) forms[i].geometry=originals[i];
        originals.length=0;
        scene.background = background;
        scene.environment = environment;
        scene.overrideMaterial = override;
        for (let i = 0; i < swapped; i++) {
          const o = active[i];
          o.parent.children[shadows.get(o).index] = o;
        }
      }
    },
  };
}
