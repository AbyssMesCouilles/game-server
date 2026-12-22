import * as T from "three";
const vertexShader=`varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const film=`
varying vec2 uv0;
uniform sampler2D colorTex,depthTex,blurTex;
uniform vec2 pix;
uniform float time,focus,aperture,exposure,blur,eyes,flash;
float hash(vec2 co){vec3 p=fract(vec3(co.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
void main(){
 vec2 q=uv0-.5,uv=uv0+q*dot(q,q)*.009;
 float depth=texture2D(depthTex,uv).r;
 float dist=.035*210./(210.-depth*(210.-.035));
 float coc=clamp(abs(1.-focus/dist)*aperture+blur,0.,14.);
 vec3 rgb=texture2D(colorTex,uv).rgb;
 vec2 dir=vec2(.83,.55);
 if(coc>.38){
   for(int i=0;i<15;i++){
     dir=mat2(-.737,.675,-.675,-.737)*dir;
     rgb+=texture2D(colorTex,uv+dir*sqrt((float(i)+1.)/15.)*coc*pix).rgb;
   }
   rgb*=.0625;
 }
 vec3 glow=vec3(0.);
 for(int i=0;i<9;i++){
   dir=mat2(-.737,.675,-.675,-.737)*dir;
   glow+=texture2D(blurTex,uv+dir*pix*(float(i)*3.1+1.)).rgb;
 }
 rgb+=glow*.038;
 rgb=rgb*exposure+flash*vec3(.27,.32,.48);
 rgb*=1.-.88*dot(q,q);
 rgb=clamp((rgb*(2.51*rgb+.03))/(rgb*(2.43*rgb+.59)+.14),0.,1.);
 rgb=pow(rgb,vec3(.49,.47,.46));
 rgb+=vec3(.009,.016,.036)*(1.-rgb);
 rgb+=(hash(gl_FragCoord.xy+floor(time*24.))-.5)*.028;
 float lid=smoothstep(-.04,.04,eyes*(.91-q.x*q.x*.87)-.043-abs(q.y+.013*sin(time*3.)));
 gl_FragColor=vec4(rgb*lid,1.);
}`;
const threshold=`
varying vec2 uv0;uniform sampler2D colorTex;uniform vec2 pix;
void main(){
 vec3 f=vec3(0.);
 for(int i=0;i<4;i++)for(int j=0;j<4;j++)
   f+=max(texture2D(colorTex,uv0+pix*(vec2(float(i),float(j))-1.5)*2.).rgb-vec3(.58),0.);
 gl_FragColor=vec4(f*.0625,1.);
}`;
export function lens(canvas){
  const r=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance"});
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
  const type=r.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType;
  const target=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1)});
  const bloom=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
  const camera=new T.PerspectiveCamera(42,2.14,.035,210);
  const uniforms={pix:{value:new T.Vector2()},colorTex:{value:target.texture},depthTex:{value:target.depthTexture},blurTex:{value:bloom.texture}};
  for(const prop of ["time","focus","aperture","exposure","blur","eyes","flash"])uniforms[prop]={value:0};
  const shader=fragmentShader=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false});
  const finish=shader(film),prefilter=shader(threshold);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),finish),flat=new T.Camera();quad.frustumCulled=false;
  function resize(){
    const w=Math.max(2,Math.min(2200,Math.round(canvas.clientWidth*devicePixelRatio))),h=Math.max(2,Math.round(w*canvas.clientHeight/Math.max(1,canvas.clientWidth)));
    camera.aspect=w/h;camera.updateProjectionMatrix();
    r.setSize(w,h,false);target.setSize(w,h);bloom.setSize(Math.ceil(w/6),Math.ceil(h/6));
    uniforms.pix.value.set(1/w,1/h);
  }
  resize();
  function render(scene,time,{focus,aperture=3,blur=0,eyes=1,exposure=1,flash=0}){
    const u=uniforms;u.time.value=time;u.focus.value=focus;u.aperture.value=aperture;
    u.blur.value=blur;u.eyes.value=eyes;u.exposure.value=exposure;u.flash.value=flash;
    r.setRenderTarget(target);r.render(scene,camera);
    r.setRenderTarget(bloom);quad.material=prefilter;r.render(quad,flat);
    r.setRenderTarget(null);quad.material=finish;r.render(quad,flat);
  }
  function map(scene,cam){
    r.setRenderTarget(null);
    r.render(scene,cam);
  }
  return {camera,resize,render,map,dispose(){
    quad.geometry.dispose();prefilter.dispose();finish.dispose();target.dispose();bloom.dispose();r.dispose();r.forceContextLoss();
  }};
}
