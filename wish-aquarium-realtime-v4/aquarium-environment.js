(function(root){
'use strict';
// ---- View: landscape, portrait, or a rotated projector ----
// ?rotate=90 or ?rotate=-90 turns the whole aquarium for a projector mounted on its
// side while the computer still outputs landscape. A portrait display needs nothing.
const view=(()=>{
 let rotation=0;
 let capsule=false,ratio=16/9,scale=.95,bleed=true,shiftX=0,shiftY=0,calibrating=false;
 const CAL_KEY='wish-capsule-calibration';
 try{
  const params=new URLSearchParams(location.search),r=Number(params.get('rotate') ?? '270');
  capsule=(params.get('shape') ?? 'capsule')==='capsule';
  const requested=Number(params.get('capsuleRatio'));
  if(Number.isFinite(requested)&&requested>=1.2&&requested<=6)ratio=requested;
  // capsuleScale: size of the capsule on screen (default .95; the soft edge takes a little more).
  const size=Number(params.get('capsuleScale'));
  if(params.has('capsuleScale')&&Number.isFinite(size)&&size>=.4&&size<=1.15)scale=size;
  // edge=sharp keeps the clean cut; by default the edge bleeds like water into the dark.
  bleed=params.get('edge')!=='sharp';
  // Saved on-site calibration (C key) for this computer; URL values win over it.
  try{const saved=JSON.parse(root.localStorage&&root.localStorage.getItem(CAL_KEY)||'null');
   if(saved&&Number.isFinite(saved.scale)&&saved.scale>=.4&&saved.scale<=1.15)scale=saved.scale;
   if(saved&&Number.isFinite(saved.x)&&Math.abs(saved.x)<=.3)shiftX=saved.x;
   if(saved&&Number.isFinite(saved.y)&&Math.abs(saved.y)<=.3)shiftY=saved.y;}catch(_){}
  if(params.has('capsuleScale')&&Number.isFinite(size)&&size>=.4&&size<=1.15)scale=size;
  const sx=Number(params.get('capsuleX')),sy=Number(params.get('capsuleY'));
  if(params.has('capsuleX')&&Number.isFinite(sx)&&Math.abs(sx)<=30)shiftX=sx/100;
  if(params.has('capsuleY')&&Number.isFinite(sy)&&Math.abs(sy)<=30)shiftY=sy/100;
  // Rotate the live content independently of the horizontal projection mask.
  rotation=r===90?90:(r===-90||r===270)?-90:0;
 }catch(_){}
 const outputW=()=>capsule?Math.floor(Math.min(innerWidth*.96,innerHeight*.9*ratio)*scale):innerWidth;
 const outputH=()=>capsule?Math.max(1,Math.round(outputW()/ratio)):innerHeight;
 const width=()=>rotation?outputH():outputW();
 const height=()=>rotation?outputW():outputH();
 const left=()=>capsule?Math.round((innerWidth-outputW())/2+shiftX*innerWidth):0;
 const top=()=>capsule?Math.round((innerHeight-outputH())/2+shiftY*innerHeight):0;
 const density=()=>Math.min(root.devicePixelRatio||1,capsule?2:1.75);
 function apply(){
  const stage=document.querySelector('#aquarium-stage');if(!stage)return;
  if(capsule){
   document.documentElement.dataset.projection='capsule';
   const mask=document.querySelector('#projection-mask');
   Object.assign(mask.style,{left:left()+'px',top:top()+'px',width:outputW()+'px',height:outputH()+'px'});
   if(bleed){document.documentElement.dataset.edge='bleed';startBleed();}
   Object.assign(stage.style,{inset:'auto',left:'0',top:'0',width:width()+'px',height:height()+'px',transformOrigin:'0 0',
    transform:rotation===90?'translate('+outputW()+'px,0) rotate(90deg)':rotation===-90?'translate(0,'+outputH()+'px) rotate(-90deg)':'none'});
   return;
  }
  if(!rotation)return;
  Object.assign(stage.style,{inset:'auto',left:'0',top:'0',width:innerHeight+'px',height:innerWidth+'px',transformOrigin:'0 0',
   transform:rotation===90?'translate('+innerWidth+'px,0) rotate(90deg)':'translate(0,'+innerHeight+'px) rotate(-90deg)'});
 }
 // Screen coordinates (pointer events) to aquarium coordinates.
 function toStage(x,y){x-=left();y-=top();return rotation===90?{x:y,y:outputW()-x}:rotation===-90?{x:outputH()-y,y:x}:{x,y};}
 // ---- Water-bleed edge: the capsule does not end in a clean line. Its rim breathes,
 // seeps outward in slow lobes and dissolves into the dark, like water soaking into paper.
 // Drawn at quarter resolution over the projection and scaled up (the scaling is the softness).
 let bleedCanvas=null,bleedCtx=null,lastBleed=0;
 const lobes=[];for(let i=0;i<5;i++)lobes.push({u:Math.random(),speed:(Math.random()-.5)*.012,phase:Math.random()*6.28,width:.04+Math.random()*.05});
 function rim(u,t,R,L){
  // Point on the stadium perimeter (u 0..1) and its outward normal.
  const per=4*L+2*Math.PI*R;let d=u*per;
  if(d<L*2){return {x:-L+d,y:-R,nx:0,ny:-1};}d-=2*L;
  if(d<Math.PI*R){const a=-Math.PI/2+d/R;return {x:L+Math.cos(a)*R,y:Math.sin(a)*R,nx:Math.cos(a),ny:Math.sin(a)};}d-=Math.PI*R;
  if(d<L*2){return {x:L-d,y:R,nx:0,ny:1};}d-=2*L;
  const a=Math.PI/2+d/R;return {x:-L+Math.cos(a)*R,y:Math.sin(a)*R,nx:Math.cos(a),ny:Math.sin(a)};
 }
 function offset(u,t){
  let o=Math.sin(u*6.283*3+t*.21)*.35+Math.sin(u*6.283*7-t*.33)*.22+Math.sin(u*6.283*13+t*.5)*.1;
  for(const l of lobes){let du=Math.abs(u-((l.u+l.speed*t)%1+1)%1);du=Math.min(du,1-du);
   o+=Math.exp(-du*du/(l.width*l.width))*(.5+.5*Math.sin(t*.17+l.phase));}
  return Math.max(-1.2,Math.min(1.2,o));
 }
 function bleedPath(ctx,cx,cy,R,L,t,grow,amp){
  ctx.beginPath();
  for(let i=0;i<=180;i++){const u=i/180,p=rim(u,t,R,L),o=grow+offset(u,t)*amp;
   const x=cx+p.x+p.nx*o,y=cy+p.y+p.ny*o;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}
  ctx.closePath();
 }
 function drawBleed(now){
  requestAnimationFrame(drawBleed);
  if(now-lastBleed<50)return;lastBleed=now;            // about 20 updates a second is plenty
  const k=.25,W=Math.ceil(innerWidth*k),H=Math.ceil(innerHeight*k);
  if(bleedCanvas.width!==W||bleedCanvas.height!==H){bleedCanvas.width=W;bleedCanvas.height=H;}
  const ctx=bleedCtx,t=now/1000,w=outputW()*k,h=outputH()*k,R=h/2,L=Math.max(0,w/2-R);
  const cx=(left()+outputW()/2)*k,cy=(top()+outputH()/2)*k,amp=h*.018;
  ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='source-over';ctx.filter='none';
  ctx.clearRect(0,0,W,H);ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
  // The water, seen through a soft, irregular opening a little inside the capsule.
  ctx.globalCompositeOperation='destination-out';ctx.filter='blur('+Math.max(2,h*.028).toFixed(1)+'px)';
  bleedPath(ctx,cx,cy,R,L,t,-h*.035,amp);ctx.fillStyle='#fff';ctx.fill();
  // A faint wet halo seeping out past the rim.
  ctx.globalCompositeOperation='lighter';ctx.filter='blur('+Math.max(3,h*.06).toFixed(1)+'px)';
  bleedPath(ctx,cx,cy,R,L,t*.8,-h*.005,amp*1.4);ctx.lineWidth=h*.05;ctx.strokeStyle='rgba(20,110,190,.22)';ctx.stroke();
  bleedPath(ctx,cx,cy,R,L,t*.6+40,h*.03,amp*2.2);ctx.lineWidth=h*.035;ctx.strokeStyle='rgba(30,140,210,.08)';ctx.stroke();
  ctx.filter='none';ctx.globalCompositeOperation='source-over';
  if(calibrating){ctx.beginPath();for(let i=0;i<=120;i++){const p=rim(i/120,0,R,L);const x=cx+p.x,y=cy+p.y;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}
   ctx.closePath();ctx.lineWidth=1;ctx.strokeStyle='rgba(255,255,255,.9)';ctx.stroke();}
 }
 // On-site fitting to the acrylic: C toggles; arrows move (Shift = faster), + / - resize, 0 resets.
 // The values are kept in this browser, so the exhibition computer remembers them.
 let calLabel=null;
 function showCal(){
  if(!calLabel){calLabel=document.createElement('div');calLabel.id='capsule-calibration';document.body.appendChild(calLabel);}
  calLabel.hidden=!calibrating;
  calLabel.textContent='맞춤 모드 · 방향키 이동 · +/- 크기 · 0 초기화 · C 닫기   크기 '+Math.round(scale*1000)/10+'%  가로 '+Math.round(shiftX*1000)/10+'%  세로 '+Math.round(shiftY*1000)/10+'%';
 }
 function saveCal(){try{root.localStorage&&root.localStorage.setItem(CAL_KEY,JSON.stringify({scale,x:shiftX,y:shiftY}));}catch(_){}}
 if(capsule&&typeof addEventListener==='function')addEventListener('keydown',e=>{
  if(e.key==='c'||e.key==='C'){calibrating=!calibrating;showCal();return;}
  if(!calibrating)return;
  const step=e.shiftKey?.01:.0025;let used=true;
  if(e.key==='ArrowLeft')shiftX-=step;else if(e.key==='ArrowRight')shiftX+=step;
  else if(e.key==='ArrowUp')shiftY-=step;else if(e.key==='ArrowDown')shiftY+=step;
  else if(e.key==='+'||e.key==='=')scale=Math.min(1.15,scale+step);else if(e.key==='-'||e.key==='_')scale=Math.max(.4,scale-step);
  else if(e.key==='0'){scale=.95;shiftX=0;shiftY=0;}else used=false;
  if(!used)return;e.preventDefault();
  shiftX=Math.max(-.3,Math.min(.3,shiftX));shiftY=Math.max(-.3,Math.min(.3,shiftY));
  saveCal();apply();showCal();if(typeof root.dispatchEvent==='function')root.dispatchEvent(new Event('resize'));
 });
 function startBleed(){
  if(bleedCanvas||typeof document.createElement!=='function'||!root.requestAnimationFrame)return;
  bleedCanvas=document.createElement('canvas');bleedCanvas.id='projection-bleed';bleedCanvas.setAttribute('aria-hidden','true');
  bleedCtx=bleedCanvas.getContext('2d');if(!bleedCtx){bleedCanvas=null;return;}
  document.body.appendChild(bleedCanvas);requestAnimationFrame(drawBleed);
 }
 return {get rotation(){return rotation;},capsule,bleed,scale,width,height,density,apply,toStage,portrait:()=>height()>width()*1.05};
})();
root.AquariumView=view;
if(typeof document!=='undefined'&&document.readyState!=='loading')view.apply();
else if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('DOMContentLoaded',view.apply);
if(typeof addEventListener==='function')addEventListener('resize',view.apply);
// Real-time participating water volume. No photographic textures or remote assets.
const tinted=new WeakMap();
let canvas,gl,program,uniforms,failed=false,lost=false,frames=0,lastTime=0,quality=view.capsule?1:.6;
const pointer={x:0,y:0};
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const vertex=`
attribute vec2 position;
varying vec2 uv;
void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}
`;
const fragment=`
precision highp float;
varying vec2 uv;
uniform vec2 resolution;
uniform vec2 pointer;
uniform float time;
uniform vec3 presence; // x, y in uv (y up), strength
uniform vec4 drops[6];  // ripple rings: x, y in uv, start time, strength
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float surface(vec2 p){
 return .55*noise(p*1.8+vec2(time*.21,time*.09))
       +.28*noise(p*4.2-vec2(time*.17,time*.12))
       +.17*noise(p*9.1+vec2(time*.08,-time*.14));
}
void main(){
 vec2 q=uv;float aspect=resolution.x/resolution.y;
 vec3 origin=vec3(pointer.x*.10,pointer.y*.055,-4.5);
 vec3 ray=normalize(vec3((q.x-.5)*aspect,(q.y-.5)*.94,1.48));
 // Blue water is luminous through scattering, not an opaque dark vignette.
 vec3 extinction=vec3(.24,.077,.038);
 vec3 ambient=vec3(.018,.255,.59);
 vec3 color=vec3(0.);vec3 transmittance=vec3(1.);
 float jitter=hash(gl_FragCoord.xy)*.32;
 for(int i=0;i<28;i++){
  float distance=(float(i)+jitter)*.66;
  vec3 p=origin+ray*distance;
  float depth=max(0.,3.4-p.y);
  // Refracted surface illumination projected down a 3D water volume.
  vec2 entry=vec2(p.x+.13*depth,p.z+.04*depth);
  float wave=surface(entry*.44);
  float caustic=pow(clamp(1.-abs(wave-.51)*7.,0.,1.),3.);
  // Shafts sway with the surface above; their strength flickers as waves pass.
  float beamCenter=-.16+.10*p.z+sin(p.z*.35+time*.22)*.12+sin(time*.47+p.y*.6)*.035;
  float mainBeam=exp(-pow((p.x-beamCenter)/(.28+depth*.055),2.));
  float broadBeam=exp(-pow((p.x-beamCenter)/(.72+depth*.10),2.));
  float sideBeam=exp(-pow((p.x+2.4+.08*p.z)/.36,2.))*.19;
  float visibility=exp(-depth*.13);
  float flicker=.82+.18*sin(time*1.1+p.z*1.7+wave*6.);
  float shafts=(mainBeam*(.64+caustic*.78)+broadBeam*.11+sideBeam)*visibility*flicker;
  vec3 scatter=ambient*(.90+wave*.12)+vec3(.0,.65,.60)*shafts;
  // Sparse suspended water density, low-frequency variation only.
  float density=.095+noise(p.xz*.24+time*.005)*.018;
  vec3 stepTrans=exp(-extinction*density*6.2*.66);
  color+=transmittance*(1.-stepTrans)*scatter;
  transmittance*=stepTrans;
 }
 vec3 distant=vec3(.025,.34,.72);
 color+=transmittance*distant;
 // A broad cyan opening above the central shaft; no hard surface or seabed.
 float opening=exp(-pow((q.x-.47)/.13,2.))*pow(q.y,4.);
 color+=vec3(.0,.30,.20)*opening;
 // Light dancing on the underside of the surface.
 // Two ripple layers drifting in different directions make the light under the
 // surface weave and shimmer; brightest at the top, reaching a third of the way down.
 // Slow, soft light threads: wide gentle lines, low contrast, a long slow breath.
 float ripple=surface(vec2(q.x*4.4+time*.05,q.y*1.3+time*.08));
 float ripple2=surface(vec2(q.x*2.9-time*.035,q.y*1.9-time*.055)+ripple*.45);
 float lineA=pow(clamp(1.-abs(ripple-.5)*3.2,0.,1.),1.7);
 float lineB=pow(clamp(1.-abs(ripple2-.5)*3.6,0.,1.),1.7);
 float reach=smoothstep(.66,1.,q.y);
 float pulse=.9+.1*sin(time*.32+q.x*3.);
 color+=vec3(.025,.19,.21)*lineA*reach*pulse+vec3(.02,.12,.15)*lineB*reach
       +vec3(.0,.06,.08)*smoothstep(.8,1.,q.y);
 // The central column: wider and brighter, its edges rippling like light through
 // a moving surface, with a white core where the bubble curtain rises.
 float columnX=.475+sin(time*.21+q.y*3.)*.009+sin(q.y*9.+time*.55)*.011+sin(q.y*23.-time*.85)*.004;
 float columnWidth=.034+(1.-q.y)*.07;
 float veil=exp(-pow((q.x-columnX)/columnWidth,2.));
 float filament=.62+.38*surface(vec2(q.x*75.,q.y*.8-time*.04));
 color+=vec3(.0,.26,.21)*veil*filament*(.5+.5*q.y);
 color+=vec3(.12,.34,.33)*pow(veil,3.)*filament*(.35+.65*q.y);
 // Fine vertical light streaks drifting through the whole water.
 float streak=pow(surface(vec2(q.x*20.+sin(time*.07)*1.5,q.y*.35+time*.02)),4.);
 color+=vec3(.0,.04,.05)*streak*(.3+.7*q.y);
 // A lit floor below the column, shimmering with caustics, like the sand in a tank.
 float floorBand=smoothstep(.14,.0,q.y);
 float floorLight=exp(-pow((q.x-.475)/.26,2.))*.85+.15;
 float sand=.55+.45*pow(clamp(1.-abs(surface(vec2(q.x*16.+time*.08,q.y*6.-time*.05))-.5)*4.,0.,1.),2.);
 color+=vec3(.05,.30,.32)*floorBand*floorLight*sand;
 // Where a visitor touches the water, the light in it stirs: woven caustics brighten
 // and slowly spread in soft rings, then settle again. No shape follows the hand.
 if(presence.z>.002){
  vec2 d=(q-presence.xy)*vec2(aspect,1.);
  float r=length(d);
  float fall=exp(-r*r/(2.*.2*.2));
  float rings=.65+.35*sin(r*30.-time*1.3);
  vec2 sp=q*vec2(aspect,1.);
  float c1=surface(sp*3.0+vec2(time*.14,-time*.10)+d*1.1);
  float c2=surface(sp*4.6-vec2(time*.12,time*.08)-d*.8);
  float weave=pow(clamp(1.-abs(c1-c2)*2.3,0.,1.),2.);
  float core=pow(clamp(1.-abs(c1-c2)*3.4,0.,1.),2.5);
  color+=(vec3(.06,.46,.48)*weave*rings+vec3(.12,.5,.5)*core*rings*.3+vec3(.02,.14,.16))*fall*presence.z;
 }
 // Each touch sends a ring of light outward through the water, carried by the
 // caustics, widening and fading over about four seconds.
 for(int i=0;i<6;i++){
  vec4 dr=drops[i];
  float age=time-dr.z;
  if(dr.w<=0.||age<0.||age>4.2)continue;
  vec2 d=(q-dr.xy)*vec2(aspect,1.);
  float r=length(d),R=.03+age*.11;
  float band=exp(-pow((r-R)/(.018+age*.012),2.));
  float fade=pow(1.-age/4.2,1.6)*dr.w;
  float lace=.55+.45*surface(q*vec2(aspect,1.)*7.+vec2(time*.2,-time*.15));
  color+=vec3(.07,.42,.45)*band*lace*fade+vec3(.02,.10,.11)*exp(-r*r/(2.*R*R+.002))*fade*.5;
 }
 color*=vec3(1.0,1.19,1.065);
 color+=vec3(.004,.018,.018)*(1.-q.y);
 color*=.97+.025*noise(vec2(q.x*6.,q.y*3.)+time*.009);
 gl_FragColor=vec4(clamp(color,0.,1.),1.);
}
`;
function shader(type,source){
 const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(message);}
 return s;
}
function init(){
 canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
 document.querySelector('#water-volume').appendChild(canvas);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;canvas.style.visibility='hidden';});
 canvas.addEventListener('webglcontextrestored',()=>{lost=false;failed=false;build();canvas.style.visibility='';});
 try{build();}catch(error){failed=true;canvas.style.visibility='hidden';console.warn('Water volume uses Canvas fallback:',error.message);}
 document.querySelector('#aquarium-stage').addEventListener('pointermove',event=>{
  const at=view.toStage(event.clientX,event.clientY);
  pointer.x=at.x/view.width()-.5;pointer.y=.5-at.y/view.height();
 },{passive:true});
 document.querySelector('#aquarium-stage').addEventListener('pointerleave',()=>{pointer.x=pointer.y=0;},{passive:true});
}
function build(){
 gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
 if(!gl)throw Error('WebGL unavailable');
 const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT);
 const fs=precision&&precision.precision?fragment:fragment.replace('precision highp float','precision mediump float');
 const vs=shader(gl.VERTEX_SHADER,vertex),ps=shader(gl.FRAGMENT_SHADER,fs);
 program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,ps);gl.linkProgram(program);
 gl.deleteShader(vs);gl.deleteShader(ps);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
 const location=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
 uniforms={};for(const name of ['resolution','time','pointer','presence','drops'])uniforms[name]=gl.getUniformLocation(program,name);
}
function fallback(ctx,w,h,t){
 const fill=ctx.createLinearGradient(0,0,w,h);fill.addColorStop(0,'#087cd0');fill.addColorStop(.52,'#096ab6');fill.addColorStop(1,'#095aa3');
 ctx.fillStyle=fill;ctx.fillRect(0,0,w,h);
 ctx.save();ctx.globalCompositeOperation='screen';
 for(let n=0;n<7;n++){
  const x=w*(.45+n*.012+Math.sin(t*.07+n)*.008),r=w*(.02+n*.008);
  const g=ctx.createLinearGradient(x-r,0,x+r,h);g.addColorStop(0,'rgba(0,210,225,0)');g.addColorStop(.48,'rgba(0,210,225,.075)');g.addColorStop(1,'rgba(0,210,225,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x-r*.45,0);ctx.lineTo(x+r*.45,0);ctx.lineTo(x+r*2.8,h);ctx.lineTo(x-r*1.8,h);ctx.fill();
 }ctx.restore();
}
function background(ctx,w,h,seconds){
 if(!canvas)init();
 const t=motion.matches?0:seconds;
 ctx.clearRect(0,0,w,h);
 if(failed||lost){fallback(ctx,w,h,t);}else{
  // A bounded offscreen resolution keeps ray marching practical on iPad GPUs.
  const scale=Math.min(quality,Math.sqrt((view.capsule?2073600:850000)/(w*h)));
  const rw=Math.max(1,Math.round(w*scale)),rh=Math.max(1,Math.round(h*scale));
  if(canvas.width!==rw||canvas.height!==rh){canvas.width=rw;canvas.height=rh;gl.viewport(0,0,rw,rh);}
  gl.useProgram(program);gl.uniform2f(uniforms.resolution,rw,rh);gl.uniform1f(uniforms.time,t);gl.uniform2f(uniforms.pointer,pointer.x,pointer.y);
  gl.uniform3f(uniforms.presence,presence.x/Math.max(1,w),1-presence.y/Math.max(1,h),motion.matches?0:presence.energy);
  for(let i=0;i<6;i++){const d=drops[i];dropData[i*4]=d?d.x/Math.max(1,w):0;dropData[i*4+1]=d?1-d.y/Math.max(1,h):0;dropData[i*4+2]=d?d.t:0;dropData[i*4+3]=d&&!motion.matches?d.s:0;}
  if(uniforms.drops)gl.uniform4fv(uniforms.drops,dropData);
  gl.drawArrays(gl.TRIANGLES,0,6);
  if(seconds>lastTime&&lastTime){const dt=seconds-lastTime;if(++frames>90&&dt>.045&&quality>.38){quality=Math.max(.38,quality-.05);frames=0;}}
  lastTime=seconds;
 }
 // Quiet drifting particulate in layered perspective, never a bubble overlay.
 ctx.save();
 for(let n=0;n<90;n++){
  const z=.25+(n%13)/13,phase=n*2.39996;
  const x=((Math.sin(n*127.1)*43758.5453)%1+1)%1;
  const y=((Math.sin(n*311.7)*17341.731)%1+1)%1;
  const px=((x*w+Math.sin(t*.032+phase)*w*.012+pointer.x*8*z)%w+w)%w;
  const py=((y*h-t*(.6+z*.8))%h+h)%h;
  ctx.fillStyle='rgba(145,223,236,'+(.025+z*.055)+')';
  ctx.beginPath();ctx.arc(px,py,.3+z*.65,0,Math.PI*2);ctx.fill();
 }ctx.restore();
}
function texture(image){
 const previous=tinted.get(image);if(previous)return previous;
 const copy=document.createElement('canvas');copy.width=image.width;copy.height=image.height;
 const ctx=copy.getContext('2d'),data=ctx.createImageData(image.width,image.height);data.data.set(image.pixels);
 for(let p=0;p<data.data.length;p+=4){
  data.data[p]=image.pixels[p]*.54;
  data.data[p+1]=image.pixels[p+1]*.91;
  data.data[p+2]=Math.min(255,image.pixels[p+2]*1.02+12);
 }
 ctx.putImageData(data,0,0);tinted.set(image,copy);return copy;
}
// ---- Foreground: bubbles as light ----
// Bubbles are not drawn as objects but as light the water carries upward: they
// are almost invisible in shadow, glow where the surface light reaches them,
// shimmer as they turn, and leave a faint luminous wake that dissolves.
// Additive light on its own canvas above the creatures. No images.
let front=null,frontCtx=null,frontScale=1,lastFront=0,nextBreath=0;
const bubbles=[],motes=[],glows=new Map(),dust=[],curtain=[],births=[],sparks=[];
// The curtain breathes in surges: every few seconds the floor lets go a rush of light.
let surge=0,surgeTarget=0,nextSurge=4;
// Side plumes: smaller columns that open somewhere on the floor, roar for a while and close.
const plumes=[];let nextPlume=6;
// A visitor's presence (touch, pointer, later a depth camera) gathers light.
// Everything follows it slowly; nothing jumps to the hand.
const presence={x:0,y:0,tx:0,ty:0,energy:0,target:0,last:-9,seen:false,trail:[],moved:0,sinceDrop:0};
// Light rings sent out by touches (newest replaces oldest).
const drops=[],dropData=new Float32Array(24);
let sceneH=1;
function drop(x,y,s){drops.push({x,y,t:lastFront,s});if(drops.length>6)drops.shift();}
// feel(x, y, strength 0–1, pressed): presence input in aquarium CSS pixels.
function feel(x,y,strength,pressed){
 if(!Number.isFinite(x)||!Number.isFinite(y))return;
 if(!presence.seen){presence.x=x;presence.y=y;presence.seen=true;}
 const step=Math.hypot(x-presence.tx,y-presence.ty);
 presence.moved+=step;presence.sinceDrop+=step;
 const s=Math.min(1,Math.max(0,strength===undefined?1:strength));
 // A ring of light when the hand first meets the water, and now and then as it travels.
 if(pressed||presence.energy<.12&&s>.3||presence.sinceDrop>220){drop(x,y,pressed?1:.7*s);presence.sinceDrop=0;}
 // A touch lets a little cloud of bubbles go from the hand.
 if(pressed&&!motion.matches)for(let i=0;i<12;i++)spawnBubble(x+(rand()-.5)*40,y+(rand()-.5)*24,.1+rand()*.5,{speed:.9+rand()*.8,drift:(rand()-.5)*50});
 presence.tx=x;presence.ty=y;presence.target=s;presence.last=lastFront;
}
// Light plankton: faint glints spread through the water that drift toward a
// visitor's hand, slowly circle it while it stays, and return when it leaves.
const plankton=[];
let seedValue=7331;
function rand(){seedValue=(seedValue*1664525+1013904223)>>>0;return seedValue/4294967296;}
function ensureFront(w,h){
 if(!front){
  front=document.createElement('canvas');front.setAttribute('aria-hidden','true');front.className='water-foreground';
  Object.assign(front.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'});
  document.querySelector('#canvas-host').appendChild(front);frontCtx=front.getContext('2d');
  for(let i=0;i<18;i++)motes.push({x:rand(),y:rand(),z:rand(),phase:rand()*6.28});
  for(let i=0;i<90;i++)plankton.push({hx:rand(),hy:.12+rand()*.86,x:0,y:0,pull:0,orbit:30+rand()*130,ang:rand()*6.28,spin:(.15+rand()*.35)*(rand()<.5?-1:1),phase:rand()*6.28,r:.8+rand()*1.4,placed:false});
  const stage=document.querySelector('#aquarium-stage');
  if(stage){
   const onPointer=e=>{if(root.AQUARIUM_SENSOR_TEST)return;const at=view.toStage(e.clientX,e.clientY);feel(at.x,at.y,e.pointerType==='mouse'&&!e.buttons?.6:1,e.type==='pointerdown');};
   stage.addEventListener('pointerdown',onPointer,{passive:true});
   stage.addEventListener('pointermove',onPointer,{passive:true});
  }
 }
 frontScale=Math.min(window.devicePixelRatio||1,1.5);
 const cw=Math.round(w*frontScale),ch=Math.round(h*frontScale);
 if(front.width!==cw||front.height!==ch){front.width=cw;front.height=ch;}
}
// Cached soft glow: a light core fading into the water, no edge.
function glowSprite(radius){
 const key=Math.max(2,Math.round(radius));
 if(glows.has(key))return glows.get(key);
 const size=key*2+2,c=document.createElement('canvas');c.width=c.height=size;
 const g=c.getContext('2d'),m=size/2,grad=g.createRadialGradient(m,m,0,m,m,key);
 grad.addColorStop(0,'rgba(225,252,255,1)');grad.addColorStop(.18,'rgba(160,240,250,.55)');
 grad.addColorStop(.5,'rgba(70,200,225,.16)');grad.addColorStop(1,'rgba(40,170,210,0)');
 g.fillStyle=grad;g.fillRect(0,0,size,size);glows.set(key,c);return c;
}
// A warmer, iridescent glint for the brightest moments of a turning bubble.
const irises=new Map();
function irisSprite(radius){
 const key=Math.max(2,Math.round(radius));
 if(irises.has(key))return irises.get(key);
 const size=key*2+2,c=document.createElement('canvas');c.width=c.height=size;
 const g=c.getContext('2d'),m=size/2,grad=g.createRadialGradient(m,m,0,m,m,key);
 grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.2,'rgba(210,235,255,.6)');
 grad.addColorStop(.5,'rgba(185,170,255,.16)');grad.addColorStop(1,'rgba(120,200,255,0)');
 g.fillStyle=grad;g.fillRect(0,0,size,size);irises.set(key,c);return c;
}
// How much surface light reaches a point: strongest in the central shaft and near the top.
function lightAt(x,y,w,h,t){
 const cx=.475+Math.sin(t*.21+y/h*3)*.012;
 const shaft=Math.exp(-Math.pow((x/w-cx)/.13,2));
 const wide=Math.exp(-Math.pow((x/w-cx)/.38,2))*.35;
 const near=presence.energy?Math.exp(-(Math.pow(x-presence.x,2)+Math.pow(y-presence.y,2))/(2*Math.pow(150,2)))*presence.energy*1.3:0;
 return Math.min(1,(shaft+wide)*(.45+.55*(1-y/h))+.12+near);
}
// The visitor's presence is felt in the water, not drawn: this only eases its
// position and strength. The water shader and creature shader read it.
function updatePresence(seconds,dt){
 const p=presence;
 if(seconds-p.last>1.6)p.target=0;
 // Rises over about a second, settles over three.
 p.energy+=(p.target-p.energy)*Math.min(1,dt*(p.target>p.energy?1:.33));
 const follow=Math.min(1,dt*1.1);
 p.x+=(p.tx-p.x)*follow;p.y+=(p.ty-p.y)*follow;p.moved=0;
}
// The bubble curtain: a dense, swaying plume of tiny bright bubbles rising up the
// central light column from the floor, as in a large aquarium tank.
function curtainX(y,w,h,t){
 const v=y/h;
 return w*(.475+Math.sin(t*.21+(1-v)*3)*.009+Math.sin((1-v)*9+t*.55)*.011+Math.sin(v*6+t*.5)*.018*(1-v));
}
function drawCurtain(ctx,w,h,seconds,dt){
 // Surges: rise over ~1.5 s, hold, and ebb away over ~4 s.
 if(seconds>=nextSurge){surgeTarget=1;nextSurge=seconds+5+rand()*7;}
 if(surgeTarget&&surge>.97)surgeTarget=0;
 surge+=(surgeTarget-surge)*Math.min(1,dt*(surgeTarget?.9:.28));
 const rate=Math.min(300,(w*h)/4200)*(1+surge*1.8);
 const spawn=rate*dt;
 for(let i=0;i<spawn&&curtain.length<440;i++){
  if(rand()>spawn-i)break;
  const g=(rand()+rand()+rand()-1.5)/1.5*(1+surge*.6);   // roughly gaussian; widens in a surge
  curtain.push({off:g,y:h+4+rand()*20,vy:(80+rand()*130)*(1+surge*.7),r:.5+rand()*rand()*(2.3+surge*1.4),ph:rand()*6.28,wob:3+rand()*9,age:0,
   spin:6+rand()*10});
 }
 drawColumn(ctx,curtain,w,h,seconds,dt,y=>curtainX(y,w,h,seconds),v=>w*(.03+v*.035),1);
 // Side plumes open, rush and close.
 if(seconds>=nextPlume&&plumes.length<2){
  plumes.push({x:.12+rand()*.76,born:seconds,life:6+rand()*8,phase:rand()*6.28,parts:[]});
  nextPlume=seconds+7+rand()*9;
 }
 for(let k=plumes.length-1;k>=0;k--){
  const P=plumes[k],age=seconds-P.born;
  const open=Math.min(1,age/1.2)*Math.min(1,Math.max(0,(P.life-age)/2));
  if(age>P.life&&!P.parts.length){plumes.splice(k,1);continue;}
  if(Math.abs(P.x-.475)<.1)P.x+=P.x<.475?-.12:.12;
  const n=Math.min(110,(w*h)/13000)*open*dt*(1+surge);
  for(let i=0;i<n&&P.parts.length<120;i++){
   if(rand()>n-i)break;
   P.parts.push({off:(rand()+rand()-1)*1.2,y:h+4+rand()*14,vy:90+rand()*140,r:.5+rand()*rand()*1.9,ph:rand()*6.28,wob:3+rand()*8,age:0,spin:6+rand()*10});
  }
  drawColumn(ctx,P.parts,w,h,seconds,dt,y=>w*P.x+Math.sin((1-y/h)*7+seconds*.8+P.phase)*w*.014,v=>w*(.012+v*.02),.75);
 }
 // Sparks: where risen bubbles meet the surface they scatter into brief points of light.
 for(let i=sparks.length-1;i>=0;i--){
  const k=sparks[i];k.age+=dt;if(k.age>k.life){sparks.splice(i,1);continue;}
  k.x+=k.vx*dt;k.y+=k.vy*dt;k.vx*=Math.pow(.25,dt);k.vy*=Math.pow(.25,dt);
  const a=(1-k.age/k.life);const g=irisSprite(k.r*(3+a*3));
  ctx.globalAlpha=Math.min(1,a*a*.9);ctx.drawImage(g,k.x-g.width/2,k.y-g.height/2);
 }
 ctx.globalAlpha=1;
}
function spark(x,y,n,force){
 for(let i=0;i<n&&sparks.length<140;i++){const a=rand()*6.28,v=(20+rand()*80)*(force||1);
  sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v*.5-10,r:.6+rand()*1.3,age:0,life:.5+rand()*.9});}
}
// One rising column of tiny bubbles: they accelerate as they rise, spiral, flash as they turn.
function drawColumn(ctx,list,w,h,seconds,dt,centerX,spread,strength){
 for(let i=list.length-1;i>=0;i--){
  const b=list[i];b.age+=dt;
  const speed=b.vy*Math.min(1.6,.45+b.age*.9);           // buoyancy: faster as it rises
  b.y-=speed*dt;
  if(b.y<h*.03){if(rand()<.08)spark(b.x||centerX(b.y),b.y,2,.6);list.splice(i,1);continue;}
  const v=b.y/h,width=spread(v);
  const coil=Math.sin(b.age*b.spin*.6+b.ph);
  const x=centerX(b.y)+b.off*width+coil*b.wob*(.5+(1-v)*.9);b.x=x;
  const turn=Math.pow(.5+.5*Math.sin(b.age*b.spin+b.ph),4);
  const fade=Math.min(1,b.age*3)*Math.min(1,b.y/(h*.1));
  const core=Math.exp(-b.off*b.off*1.6);
  const g=glowSprite(b.r*(3.4+core*2.2+surge*1.2));
  ctx.globalAlpha=Math.min(1,(.38+.62*core)*(.45+.75*turn)*fade*strength*(1+surge*.35));
  ctx.drawImage(g,x-g.width/2,b.y-g.height/2);
  if(turn>.75&&b.r>1.4){
   const f=irisSprite(b.r*2.2);ctx.globalAlpha=Math.min(1,(turn-.7)*2.4*fade*strength);
   ctx.drawImage(f,x-f.width/2-b.r*.3,b.y-f.height/2-b.r*.35);
  }
 }
}
// Birth of a released creature as a slow particle sculpture (about fifteen seconds):
// thousands of fine points stream around the spot as three intertwining ribbons,
// slowly condense into the creature's form (denser where the original image is
// brighter), taking on the creature's own colours, breathe there with a soft aura
// and twinkling glints, then loosen into a slow rising vortex as the creature itself
// appears inside them. Timings match shared-aquarium.js (BIRTH_*).
const B_END=15;
const BIRTH_CYAN=[150,235,255];
// anchor (optional): () => {x, y, angle, scale} so the forming body follows a moving creature.
function birth(points,x,y,anchor){
 if(motion.matches||!Array.isArray(points)||!Number.isFinite(x)||!Number.isFinite(y))return;
 drop(x,y,.25);
 const n=Math.min(points.length,4500),parts=new Array(n);
 const span=Math.max(200,Math.min(480,Math.sqrt(n)*7.5));
 let ar=0,ag=0,ab=0;
 for(let i=0;i<n;i++){
  const p=points[i];
  // The creature's colour, lifted toward light so it glows in the water.
  const cr=Number.isFinite(p.r)?p.r:150,cg=Number.isFinite(p.g)?p.g:235,cb=Number.isFinite(p.b)?p.b:255;
  // keep the hue: brighten dark tones gently, never wash pale ones to white
  const m=Math.max(cr,cg,cb,1),lift=Math.min(1.6,200/m);
  const col=[Math.min(255,cr*lift+18),Math.min(255,cg*lift+22),Math.min(255,cb*lift+30)];
  ar+=col[0];ag+=col[1];ab+=col[2];
  // Pre-built colour strings: 4 stages from cyan to the creature's colour × 4 alpha levels.
  const styles=[];
  for(let c=0;c<4;c++){const f=c/3,r=Math.round(BIRTH_CYAN[0]+(col[0]-BIRTH_CYAN[0])*f),g=Math.round(BIRTH_CYAN[1]+(col[1]-BIRTH_CYAN[1])*f),bl=Math.round(BIRTH_CYAN[2]+(col[2]-BIRTH_CYAN[2])*f);
   for(let k=0;k<4;k++)styles.push('rgba('+r+','+g+','+bl+','+((k+.8)/4).toFixed(2)+')');}
  parts[i]={tx:p.dx,ty:p.dy,u:rand(),lane:(rand()+rand()+rand()-1.5)*27,strand:i%3,sx:(rand()-.5)*2,sy:(rand()-.5)*2,delay:rand()*3+rand()*1.5,
   ph:rand()*6.28,size:rand()<.15?2:1.3,leave:(rand()-.5)*2,styles,glint:rand()<.09,orbit:.6+rand()*.8};
 }
 const aura='rgba('+Math.round(ar/n)+','+Math.round(ag/n)+','+Math.round(ab/n)+',';
 births.push({x,y,start:lastFront,parts,span,aura,anchor:typeof anchor==='function'?anchor:null});
}
// Three sweeping S-shaped ribbons around the birth point, each slowly swaying and
// turning on its own, so they cross and wind around one another.
function ribbon(B,u,t,lane,strand){
 const off=strand*2.1;
 const s=(u+t*(.028+strand*.006))%1,k=s*2-1;
 const A=B.span*(.62-strand*.1),H=B.span*(1.05-strand*.12);
 let x=A*Math.sin(Math.PI*k+t*.15+off),y=H*k*.9+Math.sin(t*.2+k*2+off)*B.span*.07;
 const turn=Math.sin(t*.07+off)*.35+(strand-1)*.55,ct=Math.cos(turn),st=Math.sin(turn);
 const dx=A*Math.PI*Math.cos(Math.PI*k+t*.15+off),dy=H*.9,len=Math.hypot(dx,dy)||1;
 const thick=lane*(.7+.6*Math.sin(Math.PI*s));
 x+=-dy/len*thick;y+=dx/len*thick;
 return [x*ct-y*st,x*st+y*ct];
}
// A soft coloured aura, cached per colour.
const auraSprites=new Map();
function auraSprite(rgba,radius){
 const key=rgba+'|'+Math.round(radius);
 if(auraSprites.has(key))return auraSprites.get(key);
 const size=Math.round(radius)*2+2,c=document.createElement('canvas');c.width=c.height=size;
 const g=c.getContext('2d'),m=size/2,grad=g.createRadialGradient(m,m,0,m,m,radius);
 grad.addColorStop(0,rgba+'0.55)');grad.addColorStop(.45,rgba+'0.18)');grad.addColorStop(1,rgba+'0)');
 g.fillStyle=grad;g.fillRect(0,0,size,size);
 if(auraSprites.size>24)auraSprites.delete(auraSprites.keys().next().value);
 auraSprites.set(key,c);return c;
}
function drawBirths(ctx,w,h,seconds,dt){
 for(let i=births.length-1;i>=0;i--){
  const B=births[i],t=seconds-B.start;
  // follow the creature as it drifts, sways and breathes while forming
  let A=null;try{A=B.anchor&&B.anchor();}catch(_){A=null;}
  const ax=A&&Number.isFinite(A.x)?A.x:B.x,ay=A&&Number.isFinite(A.y)?A.y:B.y;
  const aa=A&&Number.isFinite(A.angle)?A.angle:0,as=A&&Number.isFinite(A.scale)?A.scale:1,ca=Math.cos(aa)*as,sa=Math.sin(aa)*as;
  if(t>B_END){births.splice(i,1);continue;}
  const fadeIn=Math.min(1,t/2.5),release=Math.min(1,Math.max(0,(t-9)/5));
  // Aura in the creature's own colour, swelling as the form gathers.
  const auraA=Math.min(1,Math.max(0,(t-3.5)/4))*(1-release*.85)*(.85+.15*Math.sin(t*.9));
  if(auraA>.01){const g=auraSprite(B.aura,Math.min(300,B.span*.75));ctx.globalAlpha=auraA*.55;ctx.drawImage(g,ax-g.width/2,ay-g.height/2);ctx.globalAlpha=1;}
  let last='';
  for(const p of B.parts){
   const u=Math.min(1,Math.max(0,(t-1.5-p.delay)/5.5)),e=u*u*(3-2*u);
   let [rx,ry]=ribbon(B,p.u,t,p.lane,p.strand);
   // a loose cloud around each ribbon, so it reads as drifting mist, not a line
   const cloud=B.span*.07*(1-e);rx+=p.sx*cloud+Math.sin(t*.4+p.ph)*cloud*.3;ry+=p.sy*cloud*.8+Math.cos(t*.35+p.ph)*cloud*.3;
   const fl=6+(1-e)*10;
   const fx=Math.sin(p.ty*.045+t*.7+p.ph)*fl+Math.sin(t*.31+p.ph*2)*fl*.5;
   const fy=Math.cos(p.tx*.04+t*.6+p.ph)*fl*.6;
   const tx=p.tx*ca-p.ty*sa,ty=p.tx*sa+p.ty*ca;
   let px=ax+rx*(1-e)+tx*e+fx*(1-e*.75),py=ay+ry*(1-e)+ty*e+fy*(1-e*.75);
   if(release>0){
    // Released points rise in a slow vortex around the new creature.
    const r=release*release,ang=r*p.orbit*2.4+p.ph,rad=r*(60+p.orbit*80);
    px+=Math.cos(ang)*rad+p.leave*30*r;py+=Math.sin(ang)*rad*.5-(50+p.ph*14)*r;
   }
   // dimmer as points pack into the form, so its inner structure stays legible
   const a=fadeIn*(.85-.42*e)*(1-release*.9)*(.75+.25*Math.sin(t*1.3+p.ph*3));
   if(a<.03)continue;
   const style=p.styles[Math.min(3,Math.floor(e*3.99))*4+Math.min(3,Math.floor(a*4))];
   if(style!==last){ctx.fillStyle=style;last=style;}
   ctx.fillRect(px-p.size/2,py-p.size/2,p.size,p.size);
   if(p.glint){
    const tw=Math.pow(.5+.5*Math.sin(t*2.3+p.ph*5),6);
    if(tw>.05){const g=glowSprite(4+tw*7);ctx.globalAlpha=a*tw*.9;ctx.drawImage(g,px-g.width/2,py-g.height/2);ctx.globalAlpha=1;}
   }
  }
 }
}
// depth z: 0 near the glass, 1 far away.
function spawnBubble(x,y,z,options){
 if(bubbles.length>120)return;
 options=options||{};
 const r=options.r||(.7+rand()*rand()*2.4)*(1.35-z*.75);
 bubbles.push({x,y,y0:y,z,r,age:0,
  speed:(options.speed||1)*(9+r*5)*(1.15-z*.5),
  sway:4+rand()*12,swayFreq:.9+rand()*1.6,phase:rand()*6.28,
  spin:1.5+rand()*2.5,drift:options.drift||0,trail:[]});
}
// A release breathes out a slow, rising veil of light around the creature.
function burst(x,y){
 if(motion.matches||!Number.isFinite(x)||!Number.isFinite(y))return;
 for(let i=0;i<34;i++)spawnBubble(x+(rand()-.5)*90,y+(rand()-.5)*50,.1+rand()*.55,{speed:.8+rand()*.9,drift:(rand()-.5)*60});
 spark(x,y,40,1.4);
}
// A breath: a few bubbles let go one after another from one place, slowly.
function breath(w,h){
 const nearLight=rand()<.6;
 const x=nearLight?w*(.475+(rand()-.5)*.36):w*(.05+rand()*.9);
 const z=.15+rand()*.7,n=3+Math.floor(rand()*7),gap=.25+rand()*.4;
 for(let i=0;i<n;i++)spawnBubble(x+(rand()-.5)*8,h+10+i*gap*(9+rand()*6),z+(rand()-.5)*.06);
}
function foreground(w,h,seconds){
 if(!document.querySelector('#canvas-host'))return;
 ensureFront(w,h);sceneH=h;
 const ctx=frontCtx;ctx.setTransform(frontScale,0,0,frontScale,0,0);ctx.clearRect(0,0,w,h);
 if(motion.matches){lastFront=seconds;return;}
 const dt=lastFront?Math.min(.1,Math.max(0,seconds-lastFront)):0;lastFront=seconds;
 if(!nextBreath)nextBreath=seconds+1+rand()*2;
 if(seconds>=nextBreath){breath(w,h);if(surge>.5)breath(w,h);nextBreath=seconds+.6+rand()*rand()*2.6;}
 // Rarely a single large bubble passes close to the glass: a slow, soft bokeh.
 if(rand()<dt*.05)spawnBubble(w*(.1+rand()*.8),h+60,0,{r:8+rand()*12,speed:.7+rand()*.5});
 ctx.globalCompositeOperation='lighter';
 updatePresence(seconds,dt);
 drawCurtain(ctx,w,h,seconds,dt);
 drawBirths(ctx,w,h,seconds,dt);
 bubbles.sort((a,b)=>a.z-b.z);
 for(let i=bubbles.length-1;i>=0;i--){
  const b=bubbles[i];
  b.age+=dt;
  b.y-=b.speed*Math.min(1.8,.35+b.age*.45)*dt;
  b.drift*=Math.pow(.4,dt);b.x+=b.drift*dt;

  const risen=Math.min(1,Math.max(0,(b.y0-b.y)/h));
  const x=b.x+Math.sin(b.age*b.swayFreq+b.phase)*b.sway*(.3+risen);
  if(b.y<h*.04&&b.r<6){spark(x,b.y,3+Math.round(b.r*2),.8);bubbles.splice(i,1);continue;}
  if(b.y<-40){bubbles.splice(i,1);continue;}
  const light=lightAt(x,b.y,w,h,seconds);
  // A turning bubble catches the light in brief glints.
  const glint=Math.pow(.5+.5*Math.sin(b.age*b.spin+b.phase),6);
  const fade=Math.min(1,b.age*1.2)*Math.min(1,Math.max(0,b.y/(h*.25)));
  const depthFade=1-b.z*.55;
  // Luminous wake: a short thread of light that dissolves behind it.
  b.trail.push(x,b.y);if(b.trail.length>36)b.trail.splice(0,2);
  if(b.r<6&&b.trail.length>4){
   // One stroke per wake keeps many bubbles cheap to draw.
   ctx.lineCap='round';ctx.lineWidth=Math.max(.5,b.r*.45);
   ctx.strokeStyle='rgba(120,225,240,'+(.09*light*fade*depthFade).toFixed(3)+')';
   const n=b.trail.length;ctx.beginPath();ctx.moveTo(b.trail[Math.floor(n*.4)&~1],b.trail[(Math.floor(n*.4)&~1)+1]);
   for(let k=(Math.floor(n*.4)&~1)+4;k<n;k+=4)ctx.lineTo(b.trail[k],b.trail[k+1]);
   ctx.lineTo(b.trail[n-2],b.trail[n-1]);ctx.stroke();
  }
  if(b.r>=6){
   // Out-of-focus bokeh: an even disc of light with a slightly brighter edge.
   const g=ctx.createRadialGradient(x,b.y,0,x,b.y,b.r);
   const a=.05+.07*light;
   g.addColorStop(0,'rgba(120,220,235,'+(a*.6*fade).toFixed(3)+')');
   g.addColorStop(.82,'rgba(150,235,245,'+(a*fade).toFixed(3)+')');
   g.addColorStop(1,'rgba(150,235,245,0)');
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,b.y,b.r,0,Math.PI*2);ctx.fill();
  } else {
   const intensity=(.18+.82*light)*(.55+.45*glint)*fade*depthFade;
   const halo=glowSprite(b.r*(4+light*4));
   ctx.globalAlpha=intensity*.7;
   ctx.drawImage(halo,x-halo.width/2,b.y-halo.height/2);
   // The bright point where light meets the bubble's upper surface.
   const core=glowSprite(b.r*1.6);
   ctx.globalAlpha=Math.min(1,intensity*1.1);
   ctx.drawImage(core,x-core.width/2-b.r*.25,b.y-core.height/2-b.r*.3);
   if(glint>.55){const f=irisSprite(b.r*3.2);ctx.globalAlpha=Math.min(1,(glint-.55)*2*fade*depthFade*(.5+light));
    ctx.drawImage(f,x-f.width/2-b.r*.3,b.y-f.height/2-b.r*.4);}
   ctx.globalAlpha=1;
  }
 }
 // Light plankton gathering to the visitor's hand.
 const P=presence;
 for(const k of plankton){
  if(!k.placed){k.x=k.hx*w;k.y=k.hy*h;k.placed=true;}
  const homeX=k.hx*w+Math.sin(seconds*.07+k.phase)*24,homeY=k.hy*h+Math.cos(seconds*.05+k.phase)*18;
  const reach=P.energy*Math.exp(-(Math.pow(homeX-P.x,2)+Math.pow(homeY-P.y,2))/(2*420*420));
  k.pull+=(reach-k.pull)*Math.min(1,dt*(reach>k.pull?.7:.3));
  k.ang+=k.spin*dt*(1+k.pull);
  const breathe=1+.18*Math.sin(seconds*.8+k.phase);
  const ox=P.x+Math.cos(k.ang)*k.orbit*breathe,oy=P.y+Math.sin(k.ang)*k.orbit*.7*breathe;
  const tx=homeX+(ox-homeX)*k.pull,ty=homeY+(oy-homeY)*k.pull;
  const ease=Math.min(1,dt*1.4);k.x+=(tx-k.x)*ease;k.y+=(ty-k.y)*ease;
  const glint=.6+.4*Math.pow(.5+.5*Math.sin(seconds*2.2+k.phase*3),4);
  const a=(.07+.07*lightAt(k.x,k.y,w,h,seconds)+k.pull*.75)*glint;
  if(a<.02)continue;
  const g=glowSprite(k.r*(5+k.pull*4));
  ctx.globalAlpha=Math.min(1,a);ctx.drawImage(g,k.x-g.width/2,k.y-g.height/2);
 }
 ctx.globalAlpha=1;
 // Suspended particles near the lens, lit only where light passes.
 for(const m of motes){
  m.y-=dt*(.003+m.z*.004);m.x+=Math.sin(seconds*.15+m.phase)*dt*.002;
  if(m.y<-.05){m.y=1.05;m.x=rand();}
  const px=(m.x%1+1)%1*w,py=m.y*h,l=lightAt(px,py,w,h,seconds);
  const halo=glowSprite(3+m.z*7);
  ctx.globalAlpha=(.05+m.z*.08)*(.4+l);
  ctx.drawImage(halo,px-halo.width/2,py-halo.height/2);
 }
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
}
// feel(x, y, strength 0–1): presence input in CSS pixels. Touch and pointer use it now;
// a depth-camera bridge can call it with tracked hand positions later.
// How strongly the visitor's light falls on a point (0 – ~1), for lighting creatures.
function presenceLight(x,y){
 if(presence.energy<.01)return 0;
 const d2=Math.pow(x-presence.x,2)+Math.pow(y-presence.y,2);
 return Math.exp(-d2/(2*240*240))*presence.energy;
}
// How strongly any expanding light ring is passing a point right now (0 – ~1).
function ringLight(x,y){
 let v=0;
 for(const d of drops){
  const age=lastFront-d.t;if(age<0||age>4.2)continue;
  const R=sceneH*(.03+age*.11),r=Math.hypot(x-d.x,y-d.y);
  v+=Math.exp(-Math.pow((r-R)/90,2))*(1-age/4.2)*d.s;
 }
 return Math.min(1,v);
}
function presenceState(){return {x:presence.x,y:presence.y,energy:presence.energy};}
root.AquariumEnvironment={background,texture,foreground,burst,birth,feel,presenceLight,ringLight,presenceState,surgeLevel:()=>surge,composite:()=> 'source-over'};
})(window);

// Original catalog scenery: these are not visitor releases and never enter server statistics.
window.AQUARIUM_RESIDENTS=[
  {
    "id": "resident:WC-b0eb62ef59cc",
    "imageUrl": "assets/catalog/WC-b0eb62ef59cc.png",
    "seed": 113,
    "exhibitionResident": true,
    "depth": 0.03,
    "screenX": -0.015,
    "screenY": 0.12
  },
  {
    "id": "resident:WC-e0d8adf90b05",
    "imageUrl": "assets/catalog/WC-e0d8adf90b05.png",
    "seed": 832,
    "exhibitionResident": true,
    "depth": 0.03,
    "screenX": 1.01,
    "screenY": 0.21
  },
  {
    "id": "resident:WC-d82741de5da6",
    "imageUrl": "assets/catalog/WC-d82741de5da6.png",
    "seed": 1551,
    "exhibitionResident": true,
    "depth": 0.7665348284391803,
    "screenX": 0.2933365106675774,
    "screenY": 0.7355719649293435
  },
  {
    "id": "resident:WC-76a9279338c3",
    "imageUrl": "assets/catalog/WC-76a9279338c3.png",
    "seed": 2270,
    "exhibitionResident": true,
    "depth": 0.6320281807514403,
    "screenX": 0.19263492787373251,
    "screenY": 0.8493489091585151
  },
  {
    "id": "resident:WC-bfef1a5b8fd2",
    "imageUrl": "assets/catalog/WC-bfef1a5b8fd2.png",
    "seed": 2989,
    "exhibitionResident": true,
    "depth": 0.6426565348117492,
    "screenX": 0.40755058415117673,
    "screenY": 0.8747469247499438
  },
  {
    "id": "resident:WC-3b5c8408eaa7",
    "imageUrl": "assets/catalog/WC-3b5c8408eaa7.png",
    "seed": 3708,
    "exhibitionResident": true,
    "depth": 0.6417596007638349,
    "screenX": 0.16358554367325268,
    "screenY": 0.8290783404790789
  },
  {
    "id": "resident:WC-768f22ce3001",
    "imageUrl": "assets/catalog/WC-768f22ce3001.png",
    "seed": 4427,
    "exhibitionResident": true,
    "depth": 0.3707433526239765,
    "screenX": 0.20275469902233453,
    "screenY": 0.8264234881314019
  },
  {
    "id": "resident:WC-3f0b376d2ca1",
    "imageUrl": "assets/catalog/WC-3f0b376d2ca1.png",
    "seed": 5146,
    "exhibitionResident": true,
    "depth": 0.6798634121002396,
    "screenX": 0.11414665662799961,
    "screenY": 0.5893343258347832
  },
  {
    "id": "resident:WC-a8381280741d",
    "imageUrl": "assets/catalog/WC-a8381280741d.png",
    "seed": 5865,
    "exhibitionResident": true,
    "depth": 0.6900035745010246,
    "screenX": 0.4739097997639328,
    "screenY": 0.7690467909058065
  },
  {
    "id": "resident:WC-4a00f71c355c",
    "imageUrl": "assets/catalog/WC-4a00f71c355c.png",
    "seed": 6584,
    "exhibitionResident": true,
    "depth": 0.576714293857949,
    "screenX": 0.34079154002247375,
    "screenY": 0.8153416499781394
  },
  {
    "id": "resident:WC-c0f0b5e519c9",
    "imageUrl": "assets/catalog/WC-c0f0b5e519c9.png",
    "seed": 7303,
    "exhibitionResident": true,
    "depth": 0.8184944071700738,
    "screenX": 0.4154666889645159,
    "screenY": 0.6227756376325324
  },
  {
    "id": "resident:WC-52c07e6c5b68",
    "imageUrl": "assets/catalog/WC-52c07e6c5b68.png",
    "seed": 8022,
    "exhibitionResident": true,
    "depth": 0.5440337366324093,
    "screenX": 0.4089405521121807,
    "screenY": 0.6828753372745484
  },
  {
    "id": "resident:WC-a24e50a2dece",
    "imageUrl": "assets/catalog/WC-a24e50a2dece.png",
    "school": true,
    "seed": 8741,
    "exhibitionResident": true,
    "depth": 0.5880990364001264,
    "screenX": 0.02085885969281662,
    "screenY": 0.9227046611915106
  },
  {
    "id": "resident:WC-0a8e5898ed13",
    "imageUrl": "assets/catalog/WC-0a8e5898ed13.png",
    "seed": 9460,
    "exhibitionResident": true,
    "depth": 0.4884149887064996,
    "screenX": 0.30146932097924034,
    "screenY": 0.8280270285207556
  },
  {
    "id": "resident:WC-e08c82e302be",
    "imageUrl": "assets/catalog/WC-e08c82e302be.png",
    "seed": 10179,
    "exhibitionResident": true,
    "depth": 0.8931485247344244,
    "screenX": 0.44809104957443197,
    "screenY": 0.8427171812558512
  },
  {
    "id": "resident:WC-33016b3642cf",
    "imageUrl": "assets/catalog/WC-33016b3642cf.png",
    "seed": 10898,
    "exhibitionResident": true,
    "depth": 0.7433904825252831,
    "screenX": 0.10951286242576315,
    "screenY": 0.897164658564209
  },
  {
    "id": "resident:WC-22dd2c6a9991",
    "imageUrl": "assets/catalog/WC-22dd2c6a9991.png",
    "seed": 11617,
    "exhibitionResident": true,
    "depth": 0.8274000250850804,
    "screenX": 0.36760885040857827,
    "screenY": 0.7249285264324226
  },
  {
    "id": "resident:WC-6977345c93a5",
    "imageUrl": "assets/catalog/WC-6977345c93a5.png",
    "seed": 12336,
    "exhibitionResident": true,
    "depth": 0.8200581211262034,
    "screenX": 0.07431998437503352,
    "screenY": 0.896355555019736
  },
  {
    "id": "resident:WC-2b7291476d6c",
    "imageUrl": "assets/catalog/WC-2b7291476d6c.png",
    "seed": 13055,
    "exhibitionResident": true,
    "depth": 0.3834662171544187,
    "screenX": 0.24883270101281596,
    "screenY": 0.7691670077351375
  },
  {
    "id": "resident:WC-7775e769947e",
    "imageUrl": "assets/catalog/WC-7775e769947e.png",
    "seed": 13774,
    "exhibitionResident": true,
    "depth": 0.6991529861016454,
    "screenX": 0.2621562275198812,
    "screenY": 0.680788707249202
  },
  {
    "id": "resident:WC-b0617c0220d6",
    "imageUrl": "assets/catalog/WC-b0617c0220d6.png",
    "seed": 14493,
    "exhibitionResident": true,
    "depth": 0.8641024307712359,
    "screenX": 0.7822295588048291,
    "screenY": 0.8178566250064772
  },
  {
    "id": "resident:WC-58c40db6b36d",
    "imageUrl": "assets/catalog/WC-58c40db6b36d.png",
    "seed": 15212,
    "exhibitionResident": true,
    "depth": 0.48320197022898354,
    "screenX": 0.8539931290652021,
    "screenY": 0.48778707352473805
  },
  {
    "id": "resident:WC-6b3c0a90c02d",
    "imageUrl": "assets/catalog/WC-6b3c0a90c02d.png",
    "seed": 15931,
    "exhibitionResident": true,
    "depth": 0.7735599567096506,
    "screenX": 0.6398349696901278,
    "screenY": 0.7244042148783981
  },
  {
    "id": "resident:WC-45f4fe833c4e",
    "imageUrl": "assets/catalog/WC-45f4fe833c4e.png",
    "seed": 16650,
    "exhibitionResident": true,
    "depth": 0.44360998242191274,
    "screenX": 0.0799622470367467,
    "screenY": 0.9082201763754314
  },
  {
    "id": "resident:WC-6eb82eb0b20c",
    "imageUrl": "assets/catalog/WC-6eb82eb0b20c.png",
    "seed": 17369,
    "exhibitionResident": true,
    "depth": 0.8524245530918415,
    "screenX": 0.4980347344026086,
    "screenY": 0.6358875696018923
  },
  {
    "id": "resident:WC-a0917ace55ae",
    "imageUrl": "assets/catalog/WC-a0917ace55ae.png",
    "seed": 18088,
    "exhibitionResident": true,
    "depth": 0.4561166862158279,
    "screenX": 0.8086803083187988,
    "screenY": 0.9160841440357732
  },
  {
    "id": "resident:WC-f2a43c9f0ee5",
    "imageUrl": "assets/catalog/WC-f2a43c9f0ee5.png",
    "seed": 18807,
    "exhibitionResident": true,
    "depth": 0.5456005100876428,
    "screenX": 0.7384147691391263,
    "screenY": 0.8383849467680773
  },
  {
    "id": "resident:WC-477cabb93843",
    "imageUrl": "assets/catalog/WC-477cabb93843.png",
    "seed": 19526,
    "exhibitionResident": true,
    "depth": 0.6643880218940104,
    "screenX": 0.08851991223127698,
    "screenY": 0.8729882588793703
  },
  {
    "id": "resident:WC-183ed8462175",
    "imageUrl": "assets/catalog/WC-183ed8462175.png",
    "seed": 20245,
    "exhibitionResident": true,
    "depth": 0.5585859568577871,
    "screenX": 0.4332030597652192,
    "screenY": 0.5282419458517916
  },
  {
    "id": "resident:WC-300440aeeac7",
    "imageUrl": "assets/catalog/WC-300440aeeac7.png",
    "seed": 20964,
    "exhibitionResident": true,
    "depth": 0.5783336100776796,
    "screenX": 0.9852170459271292,
    "screenY": 0.8466650016242745
  },
  {
    "id": "resident:WC-62899b063378",
    "imageUrl": "assets/catalog/WC-62899b063378.png",
    "seed": 21683,
    "exhibitionResident": true,
    "depth": 0.6678829477824911,
    "screenX": 0.9076928155991482,
    "screenY": 0.9242795233842733
  },
  {
    "id": "resident:WC-d5389e7eb813",
    "imageUrl": "assets/catalog/WC-d5389e7eb813.png",
    "seed": 22402,
    "exhibitionResident": true,
    "depth": 0.42187128740231855,
    "screenX": 0.4814994036387361,
    "screenY": 0.8135088289408829
  },
  {
    "id": "resident:WC-cde4c71f54ab",
    "imageUrl": "assets/catalog/WC-cde4c71f54ab.png",
    "seed": 23121,
    "exhibitionResident": true,
    "depth": 0.7053990152803453,
    "screenX": 0.3511956416605244,
    "screenY": 0.8008702204344025
  },
  {
    "id": "resident:WC-666101bd5137",
    "imageUrl": "assets/catalog/WC-666101bd5137.png",
    "seed": 23840,
    "exhibitionResident": true,
    "depth": 0.8787553111793386,
    "screenX": 0.4910256567045508,
    "screenY": 0.8329718003418773
  },
  {
    "id": "resident:WC-00c7c0a836ff",
    "imageUrl": "assets/catalog/WC-00c7c0a836ff.png",
    "seed": 24559,
    "exhibitionResident": true,
    "depth": 0.4943696585469206,
    "screenX": 0.076608488761849,
    "screenY": 0.8285215139209168
  },
  {
    "id": "resident:WC-e543075ac3fb",
    "imageUrl": "assets/catalog/WC-e543075ac3fb.png",
    "seed": 25278,
    "exhibitionResident": true,
    "depth": 0.5015643628607358,
    "screenX": 0.9104137054091552,
    "screenY": 0.9301877732018426
  },
  {
    "id": "resident:WC-0ebb815d5710",
    "imageUrl": "assets/catalog/WC-0ebb815d5710.png",
    "seed": 25997,
    "exhibitionResident": true,
    "depth": 0.7824039617546077,
    "screenX": 0.2937468927484588,
    "screenY": 0.9174162069754448
  },
  {
    "id": "resident:WC-4d045538cb9b",
    "imageUrl": "assets/catalog/WC-4d045538cb9b.png",
    "seed": 26716,
    "exhibitionResident": true,
    "depth": 0.8211562896952092,
    "screenX": 0.34113794618315296,
    "screenY": 0.473196822525095
  },
  {
    "id": "resident:WC-979b35e1c2a7",
    "imageUrl": "assets/catalog/WC-979b35e1c2a7.png",
    "seed": 27435,
    "exhibitionResident": true,
    "school": true,
    "depth": 0.42,
    "screenX": 0.3,
    "screenY": 0.46
  },
  {
    "id": "resident:WC-e5f58f89958c",
    "imageUrl": "assets/catalog/WC-e5f58f89958c.png",
    "seed": 28154,
    "exhibitionResident": true,
    "school": true,
    "depth": 0.58,
    "screenX": 0.72,
    "screenY": 0.62
  }
];
