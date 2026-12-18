
"use strict";
const GAME=(window.DELTA_GAME||{}).index||0,GAME_ID=(window.DELTA_GAME||{}).id||"game";
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

/* ---------- renderer ---------- */
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
$('stage').prepend(renderer.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x8fd8ff);scene.fog=new THREE.Fog(0x8fd8ff,45,95);
const camera=new THREE.PerspectiveCamera(55,1,.5,200);
const hemi=new THREE.HemisphereLight(0xffffff,0x6a8fb0,.75);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff2d6,.65);
sun.castShadow=true;sun.shadow.bias=-.0008;sun.shadow.normalBias=.03;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:60});
scene.add(sun,sun.target);
const stageEl=$('stage');
function resize(){const w=stageEl.clientWidth,h=stageEl.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
new ResizeObserver(resize).observe(stageEl);

/* ---------- shared geometry & materials ---------- */
const keep=g=>(g.userData.keep=true,g);
const BOX=keep(new THREE.BoxGeometry(1,1,1)),BALL=keep(new THREE.SphereGeometry(.5,20,14)),CYL=keep(new THREE.CylinderGeometry(.5,.5,1,20)),
  HEX=keep(new THREE.CylinderGeometry(.5,.5,1,6)),CONE=keep(new THREE.ConeGeometry(.5,1,20)),ROCK=keep(new THREE.DodecahedronGeometry(.5,0)),
  RING=keep(new THREE.TorusGeometry(.5,.09,8,20));
/* box with rounded edges, built to size so the corners never stretch */
function roundedGeo(w,h,d,r,n=4){
  r=Math.min(r,w/2,h/2,d/2);
  const g=new THREE.BoxGeometry(w,h,d,n,n,n),p=g.attributes.position,nr=g.attributes.normal;
  const half=[w/2,h/2,d/2],v=new THREE.Vector3(),c=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
    const a=[p.getX(i),p.getY(i),p.getZ(i)];
    /* pull the inner grid lines out to where the rounding starts */
    for(let k=0;k<3;k++){const t=a[k]/half[k];if(Math.abs(t)<.99&&t!==0)a[k]=Math.sign(t)*(half[k]-r)}
    v.set(...a);c.set(clamp(a[0],r-half[0],half[0]-r),clamp(a[1],r-half[1],half[1]-r),clamp(a[2],r-half[2],half[2]-r));
    v.sub(c).normalize();nr.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(c);p.setXYZ(i,v.x,v.y,v.z);
  }
  return g;
}
const rcache={};
function rbox(color,w,h,d,x,y,z,parent,r=.12){
  const key=[w,h,d,r].map(n=>n.toFixed(2)).join();
  return mesh(rcache[key]||(rcache[key]=keep(roundedGeo(w,h,d,r))),color,1,1,1,x,y,z,parent);
}
const mats={};
const mat=c=>mats[c]||(mats[c]=new THREE.MeshPhongMaterial({color:c,shininess:40,specular:0x2a2a2a}));
function mesh(geo,color,sx,sy,sz,x=0,y=0,z=0,parent){
  const m=new THREE.Mesh(geo,mat(color));m.scale.set(sx,sy,sz);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;
  if(parent)parent.add(m);return m;
}
/* merge coloured rounded parts into one mesh so a big herd stays fast */
function merged(parts){
  const pos=[],nor=[],col=[],c=new THREE.Color();
  for(const [color,w,h,d,x,y,z,r=.06,rx=0] of parts){
    const g=roundedGeo(w,h,d,r,3).toNonIndexed();g.rotateX(rx);g.translate(x,y,z);c.set(color);
    pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array);
    for(let i=0;i<g.attributes.position.count;i++)col.push(c.r,c.g,c.b);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  return keep(g);
}
/* a dark shell drawn inside-out gives the cartoon outline */
function shell(g,t){
  const o=g.clone(),p=o.attributes.position,n=o.attributes.normal;
  for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+n.getX(i)*t,p.getY(i)+n.getY(i)*t,p.getZ(i)+n.getZ(i)*t);
  return keep(o);
}
const INK=new THREE.MeshBasicMaterial({color:0x2a1636,side:THREE.BackSide});
/* ---------- shop catalog ---------- */
const PRICES=[0,500,1200,2500,5000,8000];
const SKINS=[
 [ /* capybara: body, head, snout, ears+legs, hat or band */
  {n:'Classic',c:[0xb9804a,0xc48d55,0x8a5a33,0x7a4e2c]},
  {n:'Panda',c:[0xf5f5f5,0xffffff,0xd9d9d9,0x222228]},
  {n:'Bubblegum',c:[0xff8fc7,0xffaad6,0xe0609f,0xc94d8c],hat:0x7ee8fa},
  {n:'Ninja',c:[0x2b2d42,0x3a3d5c,0x22243a,0x15161f],hat:0xff3b4e},
  {n:'Golden',c:[0xffc31f,0xffd84d,0xe09a00,0xb87b00],hat:0xff3b4e,glow:0x4a3200}],
 [ /* knife: blade, guard, grip */
  {n:'Classic',c:[0xe8eef5,0xffd23f,0xd7263d]},
  {n:'Ice',c:[0xaef4ff,0x2e86ff,0x1b4a8f],glow:0x10424c},
  {n:'Candy',c:[0xff8fc7,0xffffff,0x7ee8fa]},
  {n:'Lava',c:[0xff6a00,0x2b2d42,0x8f1500],glow:0x6a2200},
  {n:'Golden',c:[0xffd23f,0xffffff,0x7b2cbf],glow:0x4a3200}],
 [ /* blaster weapons: body, accent, dark, highlight */
  {n:'Pistol',c:[0x8d99ae,0x2b2d42,0x333c57,0xff9f1c]},
  {n:'Shotgun',c:[0xa8683a,0x6d7486,0x333c57,0xff4757]},
  {n:'Assault rifle',c:[0x6f8f4a,0x3a4a2a,0x22242c,0xffd23f]},
  {n:'Rocket launcher',c:[0x4f7a3a,0xff4757,0x2b2d33,0xffd23f]},
  {n:'Laser gun',c:[0xf4f6ff,0x9b5de5,0x3a2a66,0x35f0ff],glow:0x14142a},
  {n:'Minigun',c:[0xffc31f,0x555c70,0x22242c,0xff4757],glow:0x2a1c00}],
 [ /* snake: body colours, repeating from the head */
  {n:'Garden',c:[0x4ccc3c,0x4ccc3c,0x2f9e2f]},
  {n:'Coral',c:[0xff3b4e,0xfff3d0,0x24242c,0xfff3d0]},
  {n:'Ocean',c:[0x2e9bff,0x2e9bff,0x7ee8fa]},
  {n:'Robot',c:[0xc7cfdd,0x7d879c],glow:0x10141c},
  {n:'Golden',c:[0xffc31f,0xffd84d,0xe09a00],glow:0x4a3200},
  {n:'Rainbow',c:[0xff4757,0xff9f1c,0xffd23f,0x3ddc5c,0x2e86ff,0x9b5de5]}]];
/* sky top, horizon, sea, sea pattern */
const BGS=[
 {n:'Sunny day',top:'#4fb8ff',low:'#c4ecff',sea:'#2fa8e0',ink:'#8fdcff',pat:'waves',deco:'clouds'},
 {n:'Sunset',top:'#5b2a86',low:'#ffa45c',sea:'#c8507a',ink:'#ffb38a',pat:'stripes',deco:'sun'},
 {n:'Candy',top:'#ff9ed2',low:'#ffe3f4',sea:'#8ee6d8',ink:'#ff77bc',pat:'dots',deco:'clouds'},
 {n:'Starry night',top:'#060a2a',low:'#2a3a7c',sea:'#0d1b4c',ink:'#6f8cff',pat:'sparkle',deco:'stars'},
 {n:'Lava world',top:'#1c0508',low:'#8c2a12',sea:'#ff5a0a',ink:'#3a0d08',pat:'cracks',deco:'embers'}];
const GAMES=['Herd Run','Blade Flip','Recoil Blast','Snake'];

function capyParts(k){
  const [body,head,snout,dark]=k.c,eye=0x1b1210,p=[
  [body,.6,.52,.9,0,.45,-.1,.24],
  [head,.48,.44,.5,0,.78,.34,.18],
  [snout,.4,.3,.26,0,.71,.62,.12],
  [eye,.17,.05,.04,0,.69,.755,.02],
  [eye,.05,.06,.03,-.1,.78,.752,.015],[eye,.05,.06,.03,.1,.78,.752,.015],
  [dark,.12,.15,.08,-.17,1.03,.24,.05],[dark,.12,.15,.08,.17,1.03,.24,.05],
  [0xff9a9a,.06,.08,.02,-.17,1.03,.285,.01],[0xff9a9a,.06,.08,.02,.17,1.03,.285,.01],
  [eye,.06,.11,.11,-.235,.87,.44,.03],[eye,.06,.11,.11,.235,.87,.44,.03],
  [0xffffff,.03,.035,.035,-.262,.9,.465,.012],[0xffffff,.03,.035,.035,.262,.9,.465,.012],
  [0xff9a9a,.03,.06,.1,-.237,.77,.5,.015],[0xff9a9a,.03,.06,.1,.237,.77,.5,.015],
  [dark,.18,.26,.2,-.18,.13,.2,.08],[dark,.18,.26,.2,.18,.13,.2,.08],
  [dark,.18,.26,.2,-.18,.13,-.38,.08],[dark,.18,.26,.2,.18,.13,-.38,.08],
  [dark,.14,.14,.12,0,.55,-.55,.06]];
  /* classic wears a tiny orange; the others have a cap */
  if(k.hat)p.push([k.hat,.5,.11,.5,0,1.0,.34,.05],[k.hat,.34,.16,.34,0,1.08,.32,.08],[k.hat,.3,.04,.2,0,.98,.66,.015]);
  else p.push([0xff9f1c,.24,.22,.24,0,1.1,.36,.11],[0x4caf50,.14,.04,.08,.05,1.23,.36,.02]);
  return p;
}
const capyLooks=SKINS[0].map(k=>{const geo=merged(capyParts(k));return{geo,line:shell(geo,.022),mat:new THREE.MeshLambertMaterial({vertexColors:true,emissive:k.glow||0})}});
function makeCapy(){const l=capyLooks[shownSkin(0)],m=new THREE.Mesh(l.geo,l.mat);m.castShadow=true;m.scale.setScalar(1.15);m.add(new THREE.Mesh(l.line,INK));return m}
/* a skin or background being previewed in the shop, before it is bought */
let preview=null;
const shownSkin=g=>preview&&preview.tab==='skin'&&stage===g?preview.i:save.skin[g];
const shownBg=()=>preview&&preview.tab==='bg'?preview.i:save.bg[stage];
function glowing(group,glow){if(glow)group.traverse(o=>{if(o.isMesh&&o.material.emissive){o.material=o.material.clone();o.material.emissive.set(glow)}})}

function textSprite(text,w,h,bg){
  const cv=document.createElement('canvas');cv.width=256;cv.height=Math.round(256*h/w);
  const g=cv.getContext('2d');
  if(bg){g.fillStyle=bg;g.fillRect(0,0,cv.width,cv.height)}
  g.font='900 '+Math.round(cv.height*.6)+'px system-ui';g.textAlign='center';g.textBaseline='middle';
  g.lineWidth=10;g.strokeStyle='#1d3557';g.strokeText(text,128,cv.height/2);g.fillStyle='#fff';g.fillText(text,128,cv.height/2);
  const t=new THREE.CanvasTexture(cv);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide}));
  return m;
}

/* ---------- sound ---------- */
let ac=null,muted=false;
function beep(f,d=.08,type='square',v=.05,slide=0){
  if(muted||!ac)return;
  const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;
  o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+d);
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);
  o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d);
}
const buzz=ms=>{try{navigator.vibrate&&!muted&&navigator.vibrate(ms)}catch(e){}};

/* ---------- save ---------- */
const fresh=()=>({best:3,coins:[0,0,0,0],levels:[1,1,1,1],skin:[0,0,0,0],bg:[0,0,0,0],skins:[[0],[0],[0],[0]],bgs:[[0],[0],[0],[0]]});
let save=fresh();
function loadSave(d){
  if(!d||typeof d!=='object')return;
  /* carry over progress from the first version, which had one shared level */
  if(d.level&&!d.levels)d={coins:d.coins,levels:[d.level,d.level,d.level]};
  Object.assign(save,d);
  /* older saves had one shared balance: split it, and keep bought backgrounds in every game */
  if(typeof save.coins==='number'){const n=save.coins,a=Math.floor(n/3);save.coins=[n-2*a,a,a]}
  if(!Array.isArray(save.bgs[0]))save.bgs=[0,1,2].map(()=>[...save.bgs]);
  /* saves made before Snake have three entries */
  for(const [key,v] of Object.entries(fresh()))if(Array.isArray(v))while(save[key].length<v.length)save[key].push(v[save[key].length]);
}
const KEY='delta.'+GAME_ID;
try{loadSave(JSON.parse(localStorage.getItem(KEY)||localStorage.getItem('fliprush')||'{}'))}catch(e){}
const hot=window.claude&&window.claude.hot;
if(hot){loadSave(hot.data);hot.snapshot&&hot.snapshot(()=>save)}
/* the site's game list reads this short line to show progress on the game's tile */
const summary=()=>(GAME===3?'Best '+save.best:'Level '+save.levels[GAME])+' · ● '+save.coins[GAME];
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(save));localStorage.setItem(KEY+'.summary',summary())}catch(e){}};

/* ---------- sky & sea ---------- */
let bgId=-1,skyTex=null,seaTex=null;
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return new THREE.CanvasTexture(c)}
function setBackground(id){
  if(id===bgId)return;bgId=id;const b=BGS[id];let q=7;const r=()=>(q=(q*16807)%2147483647)/2147483647;
  if(skyTex)skyTex.dispose();
  skyTex=canvasTex(512,1024,(g,w,h)=>{
    const gr=g.createLinearGradient(0,0,0,h*.42);gr.addColorStop(0,b.top);gr.addColorStop(1,b.low);g.fillStyle=gr;g.fillRect(0,0,w,h);
    const dot=(x,y,rx,c,ry=rx)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill()};
    if(b.deco==='clouds')for(let i=0;i<7;i++){const x=r()*w,y=50+r()*220;for(let k=-1;k<2;k++)dot(x+k*30,y-(k?0:12),34,'#ffffffcc',20)}
    if(b.deco==='sun'){dot(w*.72,170,85,'#ffd36b55');dot(w*.72,170,56,'#ffe28a')}
    if(b.deco==='stars'){for(let i=0;i<130;i++)dot(r()*w,r()*380,r()*2.4+.6,'#fff');dot(w*.25,140,42,'#fff6c9');dot(w*.25+18,128,36,b.top)}
    if(b.deco==='embers')for(let i=0;i<90;i++)dot(r()*w,r()*420,r()*3+1,r()<.5?'#ffb02e':'#ff5a0a');
  });
  if(seaTex)seaTex.dispose();
  seaTex=canvasTex(256,256,(g,w,h)=>{
    g.fillStyle=b.sea;g.fillRect(0,0,w,h);g.strokeStyle=g.fillStyle=b.ink;g.lineCap='round';g.lineWidth=7;
    if(b.pat==='waves')for(let y=32;y<256;y+=64){g.beginPath();for(let x=0;x<=256;x+=4)g.lineTo(x,y+Math.sin(x/256*Math.PI*4)*9);g.stroke()}
    if(b.pat==='stripes')for(let y=0;y<256;y+=64)g.fillRect(0,y,256,18);
    if(b.pat==='dots')for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.beginPath();g.arc(x*64+(y&1?48:16),y*64+32,14,0,7);g.fill()}
    if(b.pat==='sparkle')for(let i=0;i<26;i++){const x=12+r()*232,y=12+r()*232,k=3+r()*7;g.lineWidth=2.5;g.beginPath();g.moveTo(x-k,y);g.lineTo(x+k,y);g.moveTo(x,y-k);g.lineTo(x,y+k);g.stroke()}
    if(b.pat==='cracks'){g.lineWidth=12;for(let i=0;i<9;i++){const x=40+r()*176,y=40+r()*176;g.beginPath();g.moveTo(x,y);g.lineTo(x+r()*60-30,y+r()*60-30);g.lineTo(x+r()*70-35,y+r()*70-35);g.stroke()}}
  });
  seaTex.wrapS=seaTex.wrapT=THREE.RepeatWrapping;
  scene.background=skyTex;scene.fog.color.set(b.low);
  if(seaMat){seaMat.map=seaTex;seaMat.needsUpdate=true}
}
let seaMat=null;

/* ---------- game state ---------- */
let world,stage=0,mode='menu',L,earned=0,T=0,rng;
let debris=[];
function seeded(s){return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=(t+Math.imul(t^t>>>7,61|t))^t;return((t^t>>>14)>>>0)/4294967296}}
const rand=(a,b)=>a+rng()*(b-a);

function clearWorld(){
  if(world){scene.remove(world);world.traverse(o=>{if(o.geometry&&!o.geometry.userData.keep)o.geometry.dispose();if(o.material&&o.material.map&&o.material!==seaMat){o.material.map.dispose();o.material.dispose()}})}
  world=new THREE.Group();scene.add(world);debris=[];
}
function burst(x,y,z,color,n=8,s=.22){
  for(let i=0;i<n;i++){const m=mesh(BOX,color,s,s,s,x,y,z,world);
    debris.push({m,vx:(Math.random()-.5)*7,vy:Math.random()*7+1,vz:(Math.random()-.5)*7,life:.8})}
}
function gain(n){earned+=n;showCoins()}
function showCoins(){for(const e of document.querySelectorAll('.coins'))e.textContent='● '+(save.coins[stage]+(mode==='play'||mode==='pause'?earned:0))}
function say(t,d=1){$('big').textContent=t;say.t=d}

function water(len){
  if(!seaMat)seaMat=new THREE.MeshBasicMaterial({map:seaTex});
  seaTex.repeat.set(90/8,(len+100)/8);
  const w=new THREE.Mesh(new THREE.PlaneGeometry(90,len+100),seaMat);
  w.rotation.x=-Math.PI/2;w.position.set(0,-7,len/2);world.add(w);
  for(let z=-10;z<len+30;z+=6){const s=rng()<.5?-1:1;island(s*rand(9,19),z,rand(2.5,5.5),bgId)}
}
/* themed scenery: palms, lollipops, pines or lava spires to match the background */
function island(x,z,h,theme){
  const base=-7,t=new THREE.Group();t.position.set(x,base,z);world.add(t);
  mesh(CYL,[0xffe2a0,0xf0b98a,0xfff0f6,0x3b4a78,0x2b1512][theme],4.4,.5,4.4,0,.15,0,t);
  for(let i=0;i<3;i++)mesh(ROCK,theme===4?0x4a2a24:0xb9b2c9,rand(.6,1.3),rand(.5,.9),rand(.6,1.3),rand(-1.5,1.5),.55,rand(-1.5,1.5),t);
  if(theme<2){ /* palm */
    for(let i=0;i<6;i++)mesh(CYL,i%2?0x9c6b43:0x8a5a34,.6-i*.04,h/6+.05,.6-i*.04,i*i*.035,.4+h*(i+.5)/6,0,t);
    for(let i=0;i<7;i++){const a=i*.9,l=mesh(BALL,i%2?0x2fbf5f:0x45d16f,.7,.22,2.4,1.26+Math.sin(a)*1,h+.3,Math.cos(a)*1,t);l.rotation.y=a;l.rotation.x=.28}
    mesh(BALL,0x7a4a2a,.55,.55,.55,1.3,h,.25,t);
  }else if(theme===2){ /* lollipop */
    mesh(CYL,0xffffff,.28,h,.28,0,h/2+.4,0,t);const c=[0xff5fa8,0x7ee8fa,0xffd23f][Math.floor(rng()*3)];
    const d=mesh(CYL,c,2.6,.6,2.6,0,h+1.2,0,t);d.rotation.z=Math.PI/2;
    for(const [r,col] of[[1.7,0xffffff],[.8,c]]){const q=mesh(CYL,col,r,.64+(2-r)*.03,r,0,h+1.2,0,t);q.rotation.z=Math.PI/2}
  }else if(theme===3){ /* snowy pine */
    mesh(CYL,0x6b4a3a,.5,1.2,.5,0,.9,0,t);
    for(let i=0;i<3;i++){const r=2.8-i*.7,y=1.9+i*h*.26;mesh(CONE,0x2f7f77,r,1.6,r,0,y,0,t);mesh(CONE,0xeaf6ff,r*.45,.72,r*.45,0,y+.47,0,t)}
  }else{ /* lava spire */
    mesh(CONE,0x3a1c18,2.6,h+1.5,2.6,0,(h+1.5)/2+.3,0,t);mesh(CONE,0xff7a1a,.75,(h+1.5)*.29,.75,0,(h+1.5)*.87+.3,0,t).material=mat(0xff7a1a);
    mesh(CONE,0x4a2620,1.4,h*.7,1.4,1.2,h*.35+.3,.6,t);
  }
}

/* ================= STAGE 1: HERD ================= */
function buildHerd(){
  const n=save.levels[0],S={px:0,tx:0,z:0,speed:Math.min(8+n*.25,11),herd:[],gates:[],pick:[],hazards:[],pads:[],segs:[],end:0};
  const floor=(z0,z1,x=0,w=7)=>{S.segs.push({z0,z1,x,w});const len=z1-z0,mid=(z0+z1)/2;
    mesh(BOX,0xffdf9e,w,.5,len,x,-.25,mid,world);
    for(let q=z0+1;q<z1;q+=2)mesh(BOX,0xffecc2,w-.5,.02,Math.min(1,z1-q),x,0,q+Math.min(1,z1-q)/2,world).castShadow=false;
    mesh(BOX,0xc9793f,w-.3,.7,len,x,-.85,mid,world);
    for(const s of[-1,1]){const e=x+s*(w/2-.12);
      mesh(BOX,0xff6f61,.28,.26,len,e,.1,mid,world);
      for(let q=z0+.4;q<z1;q+=3){mesh(CYL,0xffffff,.3,.55,.3,e,.3,q,world);mesh(BALL,0xffd23f,.36,.36,.36,e,.65,q,world)}}
    for(let q=z0+2;q<z1;q+=8)mesh(CYL,0x8a5a34,.9,6,.9,x,-4.2,q,world);
  };
  const orange=(x,y,z)=>{const m=mesh(BALL,0xff9f1c,.55,.52,.55,x,y,z,world);mesh(CYL,0x6b4a2a,.12,.2,.12,0,.56,0,m);mesh(BALL,0x45c15a,.55,.14,.3,.24,.58,0,m);return m};
  const collect=(z,x,count)=>{for(let i=0;i<count;i++){const m=makeCapy();m.position.set(x,0,z+i*1.3);m.rotation.y=Math.PI;world.add(m);S.pick.push({m,type:'capy'})}};
  const fruit=(z,x)=>{for(let i=0;i<5;i++){const m=orange(x,.6,z+i*1.2);S.pick.push({m,type:'fruit'})}};
  let z=16;floor(-8,z);collect(7,0,3);
  const gate=()=>{
    const good=rng()<.5?['×',2]:['+',Math.floor(rand(5,11))],bad=rng()<.5?['−',Math.floor(rand(3,7))]:['+',Math.floor(rand(1,4))];
    const flip=rng()<.5;
    [good,bad].forEach(([op,v],i)=>{const side=(i===0)!==flip?-1:1,g=new THREE.Group();g.position.set(side*1.75,0,z+6);
      const p=textSprite(op+v,3.3,2.2,op==='−'?'rgba(255,71,87,.75)':'rgba(46,134,255,.75)');p.position.y=1.3;p.rotation.y=Math.PI;g.add(p);
      mesh(BOX,0xffffff,.15,2.6,.15,-1.65,1.3,0,g);mesh(BOX,0xffffff,.15,2.6,.15,1.65,1.3,0,g);world.add(g);
      S.gates.push({g,p,x:side*1.75,z:z+6,op,v,used:false,pair:z})});
  };
  const chunks={
    gate(){floor(z,z+12);gate();z+=12},
    blocks(){floor(z,z+16);for(let i=0;i<2;i++){const x=rng()<.5?-2.2:2.2;
        const m=new THREE.Group();m.position.set(x,.6,z+4+i*8);world.add(m);
        rbox(0xff4757,2.4,1.1,1,0,0,0,m,.2);for(const q of[-.7,0,.7]){mesh(BOX,0xffffff,.22,1.12,1.02,q,0,0,m).rotation.z=.0;mesh(CONE,0xd9dfe8,.38,.42,.38,q,.74,0,m)}S.hazards.push({m,w:2.4,d:1,type:'block'});fruit(z+2+i*8,-x*.7)}z+=16},
    movers(){floor(z,z+14);for(let i=0;i<2;i++){const m=new THREE.Group();m.position.set(0,.75,z+4+i*6);world.add(m);
        mesh(CYL,0x9b5de5,1.2,1.4,1.2,0,0,0,m);for(const q of[-.5,.5])mesh(CYL,0xffd23f,1.32,.18,1.32,0,q,0,m);
        for(let a=0;a<8;a++){const p=mesh(CONE,0xd9dfe8,.26,.4,.26,Math.cos(a*.785)*.72,0,Math.sin(a*.785)*.72,m);p.rotation.set(Math.sin(a*.785)*1.57,0,-Math.cos(a*.785)*1.57)}
        S.hazards.push({m,w:1.3,d:1.1,type:'move',phase:rand(0,6),sp:rand(1.6,2.6)})}collect(z+7,rand(-2,2),2);z+=14},
    bridge(){const x=rng()<.5?-1.6:1.6;floor(z,z+3);floor(z+3,z+12,x,3.4);floor(z+12,z+15);fruit(z+4,x);z+=15},
    jump(){floor(z,z+5);mesh(BOX,0x3ddc5c,7,.18,1.4,0,.08,z+4.2,world);S.pads.push({z0:z+3.5,z1:z+10.5,h:2.6});
        for(let i=0;i<3;i++){const m=orange(0,2.6,z+6+i*1.2);S.pick.push({m,type:'fruit'})}
        floor(z+9.5,z+14);z+=14},
    herd(){floor(z,z+10);collect(z+2,rand(-2.4,2.4),4);z+=10}
  };
  const order=['gate','blocks','herd','jump','movers','gate','bridge'];
  const extra=Math.min(n-1,4);
  for(let i=0;i<extra;i++)order.push(['blocks','movers','bridge','jump','gate'][Math.floor(rng()*5)]);
  for(const k of order)chunks[k]();
  floor(z,z+14);S.end=z+6;
  for(let i=0;i<14;i++)mesh(BOX,i%2?0x222222:0xffffff,.5,.05,1,-3.25+i*.5,.04,S.end,world);
  water(z+14);
  const lead=makeCapy();world.add(lead);S.herd.push({m:lead,x:0,z:0,fall:0});
  return S;
}
function addMembers(S,n){
  for(let i=0;i<n&&S.herd.length<60;i++){const m=makeCapy();world.add(m);const h={m,x:S.px,z:S.z-1,fall:0};m.position.set(h.x,0,h.z);S.herd.push(h)}
}
function removeMember(S,i){const h=S.herd.splice(i,1)[0];burst(h.m.position.x,h.m.position.y+.5,h.m.position.z,0xb9804a,6);world.remove(h.m);beep(160,.12,'sawtooth',.05,-90);buzz(20)}
function onFloor(S,x,z){return S.segs.some(s=>z>=s.z0&&z<=s.z1&&Math.abs(x-s.x)<=s.w/2+.05)}
function airY(S,z){for(const p of S.pads)if(z>p.z0&&z<p.z1){const t=(z-p.z0)/(p.z1-p.z0);return 4*p.h*t*(1-t)}return 0}
function stepHerd(S,dt){
  S.z+=S.speed*dt;S.px+=(S.tx-S.px)*Math.min(1,dt*12);
  for(const h of S.hazards)if(h.type==='move')h.m.position.x=Math.sin(T*h.sp+h.phase)*2.7;
  for(let i=S.herd.length-1;i>=0;i--){
    const h=S.herd[i],r=.42*Math.sqrt(i),a=i*2.39996;
    if(!h.fall){
      h.x+=(clamp(S.px+Math.cos(a)*r*.8,-3.2,3.2)-h.x)*Math.min(1,dt*9);
      h.z+=(S.z+Math.sin(a)*r-r*.6-h.z)*Math.min(1,dt*14);
    }else h.z+=S.speed*dt*.4;
    let y=airY(S,h.z);
    if(!h.fall&&y<.3&&!onFloor(S,h.x,h.z))h.fall=.001;
    if(h.fall){h.fall+=dt;y=-9*h.fall*h.fall*2;if(h.fall>.55){removeMember(S,i);continue}}
    h.m.position.set(h.x,y+(y===0?Math.abs(Math.sin(T*14+i))*.12:0),h.z);
    h.m.rotation.x=h.fall?h.fall*4:0;
    for(const o of S.hazards)if(!h.fall&&y<1.1&&Math.abs(h.x-o.m.position.x)<o.w/2+.22&&Math.abs(h.z-o.m.position.z)<o.d/2+.25){removeMember(S,i);break}
  }
  for(let i=S.pick.length-1;i>=0;i--){
    const p=S.pick[i],q=p.m.position;if(p.type==='fruit')p.m.rotation.y+=dt*3;
    if(q.z<S.z-8||q.z>S.z+3)continue;
    if(S.herd.some(h=>Math.abs(h.m.position.x-q.x)<.6&&Math.abs(h.m.position.z-q.z)<.6&&Math.abs(h.m.position.y+.5-Math.max(q.y,.5))<1.1)){
      world.remove(p.m);S.pick.splice(i,1);
      if(p.type==='capy'){addMembers(S,1);beep(520,.09,'triangle',.08,300)}else{gain(2);beep(900,.06,'sine',.06,300)}
    }
  }
  for(const g of S.gates){
    if(g.used||S.z<g.z)continue;g.used=true;
    if(Math.abs(S.px-g.x)<=1.76&&!S.gates.some(o=>o!==g&&o.pair===g.pair&&o.hit)){
      g.hit=true;const n=S.herd.length;
      if(g.op==='×')addMembers(S,n*(g.v-1));else if(g.op==='+')addMembers(S,g.v);
      else for(let k=0;k<g.v&&S.herd.length;k++)removeMember(S,S.herd.length-1);
      say(g.op+g.v);beep(g.op==='−'?200:700,.2,'square',.05,g.op==='−'?-100:500);g.p.visible=false;
    }
  }
  $('hint').textContent=S.z<14?'Drag to steer your herd':'Herd: '+S.herd.length;
  if(!S.herd.length)return fail('The whole herd got bonked.');
  if(S.z>=S.end){const n=S.herd.length;gain(n*10);win(1,n+' capybaras made it.')}
}

/* ================= STAGES 2 & 3 shared ================= */
function platform(S,z0,z1,top,color){
  S.plats.push({z0,z1,top});const len=z1-z0,mid=(z0+z1)/2;
  rbox(color,3.2,1.1,len,0,top-.65,mid,world,.18);
  rbox(0xfff6e8,3.34,.2,len+.08,0,top-.1,mid,world,.08);
  for(let q=z0+.55;q<z1-.3;q+=.9)for(const x of[-1.62,1.62])mesh(BALL,0xfff6e8,.09,.22,.22,x,top-.85,q,world);
  const h=top-1.2+7,r=Math.min(1.7,len*.5);
  mesh(CYL,0x8d7bb0,r,h,r,0,(top-1.2-7)/2,mid,world);
  for(const q of[top-1.35,top-3.2])mesh(CYL,0xb9a9d9,r+.35,.3,r+.35,0,q,mid,world);
}
const platAt=(S,z,y)=>S.plats.find(p=>z>=p.z0&&z<=p.z1&&y<=p.top&&y>p.top-1.3);

/* vertical multiplier wall: the higher you hit, the more you win */
function finishWall(S,z){
  S.wall=[1,2,3,4,5,8,10];
  S.wall.forEach((m,i)=>{
    const y=S.base+i*1.4;
    rbox([0x2e86ff,0x3ddc5c,0xa8e10c,0xffd23f,0xff9f1c,0xff4757,0x9b5de5][i],3.4,1.36,1,0,y+.7,z+.5,world,.16);
    const t=textSprite('×'+m,2.6,1.2);t.position.set(-1.75,y+.7,z+.5);t.rotation.y=-Math.PI/2;world.add(t);
  });
  mesh(CYL,0x8d7bb0,.9,S.base+7,.9,0,(S.base-7)/2,z+.5,world);
}
const wallIndex=(S,y)=>clamp(Math.floor((y-S.base)/1.4),0,S.wall.length-1);

/* ================= STAGE 2: BLADE ================= */
/* add outlines to the rounded and simple parts of a hero model */
function outline(group,t){
  const list=[];group.traverse(o=>{if(o.isMesh)list.push(o)});
  for(const m of list){
    m.geometry.computeBoundingBox();const b=m.geometry.boundingBox.getSize(new THREE.Vector3()),c=m.geometry.boundingBox.getCenter(new THREE.Vector3());
    const line=new THREE.Mesh(m.geometry,INK),f=[b.x,b.y,b.z].map((d,i)=>1+2*t/Math.max(.02,d*Math.abs(m.scale.getComponent(i))));
    line.scale.set(...f);line.position.set(c.x*(1-f[0]),c.y*(1-f[1]),c.z*(1-f[2]));m.add(line);
  }
}
/* flat profile (z,y) given thickness along x */
function slab(color,pts,thick,parent){
  const sh=new THREE.Shape();sh.moveTo(pts[0][0],pts[0][1]);
  for(const p of pts.slice(1))p.length===4?sh.quadraticCurveTo(...p):sh.lineTo(...p);
  const g=new THREE.ExtrudeGeometry(sh,{depth:thick,bevelThickness:.025,bevelSize:.025,bevelSegments:2,curveSegments:14});
  g.translate(0,0,-thick/2);g.rotateY(-Math.PI/2);
  return mesh(g,color,1,1,1,0,0,0,parent);
}
function makeKnife(){
  const g=new THREE.Group(),k=SKINS[1][shownSkin(1)],[blade,guard,grip]=k.c;
  slab(blade,[[-.2,.06],[.22,.06],[.22,-.62],[.2,-.98,0,-1.17],[-.22,-.86,-.2,-.5],[-.2,.06]],.08,g);
  mesh(BOX,0xffffff,.13,.86,.035,0,-.4,.09,g);   /* shine */
  mesh(BOX,0x9aa9bd,.125,.7,.05,0,-.34,-.06,g);  /* groove */
  rbox(guard,.3,.17,.72,0,.13,0,g,.07);
  rbox(grip,.25,.86,.34,0,.66,0,g,.11);
  for(const y of[.42,.66,.9])mesh(BALL,guard,.29,.1,.1,0,y,0,g);
  mesh(BALL,guard,.36,.32,.4,0,1.14,0,g);
  mesh(ROCK,0x35e0ff,.34,.14,.14,0,.13,0,g);
  outline(g,.028);glowing(g,k.glow);g.scale.setScalar(1.1);world.add(g);return g;
}
function buildBlade(){
  const S={plats:[],items:[],z:1.5,y:1.25,vz:0,vy:0,a:0,w:0,stuck:true,air:0,end:0};
  platform(S,-3,4,0,0x4ecdc4);
  let z=4,top=0;const colors=[0xff6b6b,0x4ecdc4,0xffa94d,0x9b5de5];
  const count=5+Math.min(save.levels[1],4);
  for(let i=0;i<count;i++){
    z+=rand(1.8,3);top=clamp(top+rand(-1,1.2),-1,3);const len=rand(5,7.5);
    platform(S,z,z+len,top,colors[i%4]);
    const kind=Math.floor(rng()*3),iz=z+len*rand(.45,.7);
    if(kind===0)for(let k=0;k<4;k++)item(S,iz,top+.25+k*.5,1.15-k*.08,.48,'cake',[0xff8fc7,0x8b5a3c,0xfff0b3,0xb388ff][k]);
    else if(kind===1)for(let k=0;k<3;k++)item(S,iz-1.1+k*1.1,top+.75,.55,1.5,'pencil',[0xffc93d,0x3ddc5c,0x4da3ff][k]);
    else{item(S,iz,top+.6,1.2,1.2,'melon',0x2f9e4f);item(S,iz,top+1.65,.9,.9,'jelly',0xff9f1c)}
    z+=len;
  }
  z+=3;S.end=z;S.base=top-2.5;S.cap=S.base+10.5;
  finishWall(S,z);water(z+14);
  S.knife=makeKnife();S.check=0;
  return S;
}
function item(S,z,y,d,h,type,color){
  const m=new THREE.Group();m.position.set(0,y,z);world.add(m);
  if(type==='cake'){rbox(color,1.5,h-.03,d,0,0,0,m,.14);mesh(BOX,0xffffff,1.52,.09,d+.02,0,h/2-.08,0,m);
    for(let i=0;i<4;i++)mesh(BALL,0xff3b5c,.14,.14,.14,-.77,0,-d/2+.18+i*(d-.36)/3,m)}
  else if(type==='pencil'){mesh(HEX,color,d,h*.62,d,0,-h*.07,0,m);mesh(HEX,0xd9dfe8,d*1.04,.14,d*1.04,0,-h*.36,0,m);mesh(HEX,0xff8fa8,d,h*.12,d,0,-h*.44,0,m);
    mesh(CONE,0xf0c08a,d,h*.26,d,0,h*.37,0,m);mesh(CONE,0x333040,d*.33,h*.09,d*.33,0,h*.46,0,m)}
  else if(type==='melon'){mesh(BALL,color,1.45,h,d,0,0,0,m);
    for(let i=0;i<5;i++){const q=mesh(RING,0x17652f,1,1,.5,0,0,0,m);q.scale.set(d*.985,h*.985,.5);q.rotation.y=i*Math.PI/5}
    mesh(CYL,0x6b4a2a,.12,.22,.12,0,h/2+.05,0,m)}
  else{rbox(color,1.4,h-.02,d,0,0,0,m,.32);mesh(BALL,0xffffff,.1,.26,.16,-.72,.15,-.16,m);
    for(const q of[-.16,.16])mesh(BALL,0x2a1636,.08,.13,.1,-.71,-.05,q,m)}
  S.items.push({m,z,y,d,h,color,type});
}
function slice(it){
  world.remove(it.m);
  const inner={cake:0xfff3d6,pencil:0xf0c08a,melon:0xff4d6d,jelly:0xffd08a}[it.type];
  for(const s of[-1,1]){
    const m=new THREE.Group();m.position.set(s*.4,it.y,it.z);world.add(m);
    rbox(it.color,.7,it.h,it.d,0,0,0,m,it.type==='melon'?.45:.14);
    rbox(inner,.06,it.h*.86,it.d*.86,-s*.36,0,0,m,.03);
    if(it.type==='melon')for(let i=0;i<5;i++)mesh(BALL,0x2a1636,.05,.11,.08,-s*.4,Math.sin(i*2.4)*it.h*.22,Math.cos(i*2.4)*it.d*.24,m);
    debris.push({m,vx:s*(2.5+Math.random()*2),vy:3+Math.random()*2,vz:1,rz:-s*5,life:1.3});
  }
  burst(0,it.y,it.z,inner,7,.13);gain(10);beep(1200,.09,'sawtooth',.04,-800);buzz(10);
}
function tapBlade(S){
  S.stuck=false;S.vy=9.5;S.vz=4.2;S.w=7.6;S.air=0;beep(300,.1,'triangle',.07,260);
}
function stepBlade(S,dt){
  if(!S.stuck){
    S.air+=dt;S.vy-=22*dt;S.z+=S.vz*dt;S.y+=S.vy*dt;
    /* ease the spin as the tip comes round to point down, so landings feel fair */
    const rel=Math.atan2(Math.sin(S.a),Math.cos(S.a));
    const slow=S.vy<0&&Math.abs(rel)<1?.55:1;
    S.a+=S.w*slow*dt;
    const dz=-Math.sin(S.a),dy=-Math.cos(S.a);
    for(let i=S.items.length-1;i>=0;i--){const it=S.items[i];
      for(const k of[1.2,.8,.4,0,-.5]){const z=S.z+dz*k,y=S.y+dy*k;
        if(Math.abs(z-it.z)<it.d/2+.12&&Math.abs(y-it.y)<it.h/2+.12){slice(it);S.items.splice(i,1);break}}}
    if(S.y>S.cap){S.y=S.cap;S.vy=Math.min(S.vy,0)}
    /* any part of the knife touching the wall finishes the level */
    for(const k of[1.25,.5,-.5,-1.2]){
      const z=S.z+dz*k,y=S.y+dy*k;
      if(z<S.end||y<S.base)continue;
      S.stuck=true;S.vy=S.vz=S.w=0;S.a=-Math.PI/2;S.z=S.end-1.15;S.y=clamp(y,S.base+.3,S.cap);
      S.knife.position.set(0,S.y,S.z);S.knife.rotation.x=S.a;burst(0,S.y,S.end-.1,0xffffff,10,.14);buzz(25);
      return win(S.wall[wallIndex(S,y)],'Stuck in the wall.');
    }
    if(S.z>S.end-.3){S.z=S.end-.3;S.vz=-2}
    if(S.air>.1){
      const tz=S.z+dz*1.25,ty=S.y+dy*1.25,tp=platAt(S,tz,ty);
      if(tp&&dy<-.55&&ty>tp.top-.75&&S.vy<0){
        S.stuck=true;S.vy=S.vz=S.w=0;S.z=tz-dz*1.1;S.y=tp.top-dy*1.1;
        burst(0,tp.top,tz,0xffffff,4,.1);beep(140,.08,'square',.08);buzz(15);
      }else{
        for(const k of[1.25,.5,-.5,-1.2]){const z=S.z+dz*k,y=S.y+dy*k,p=platAt(S,z,y);
          if(!p)continue;
          if(y>p.top-.5){S.y+=p.top-y+.02;S.vy=5.5;S.vz=k<0?-1.6:1.2;S.air=0}
          else{S.z-=.15;S.vz=-2.5}
          beep(220,.05,'square',.04);break;}
      }
    }
    if(S.y<-6)return fail('The blade took a swim.');
  }
  S.knife.position.set(0,S.y,S.z);S.knife.rotation.x=S.a;
  $('hint').textContent=S.z<8?'Tap to flip. Stick the tip into the platforms.':'';
}

/* ================= STAGE 3: BLASTER ================= */
function makeGun(){
  const g=new THREE.Group(),id=shownSkin(2),k=SKINS[2][id],[body,acc,dark,hi]=k.c;
  const box=(c,w,h,d,y,z,r=.08,rx=0,x=0)=>{const m=rbox(c,w,h,d,x,y,z,g,r);m.rotation.x=rx;return m};
  const tube=(c,d,len,z,y=.1,x=0)=>{const m=mesh(CYL,c,d,len,d,x,y,z,g);m.rotation.x=Math.PI/2;return m};
  const trigger=z=>{mesh(RING,dark,.42,.36,.7,0,-.22,z,g).rotation.y=Math.PI/2;box(hi,.07,.2,.08,-.18,z-.04,.03)};
  if(id===0){ /* pistol */
    box(body,.36,.3,1.4,.2,.25,.09);box(acc,.32,.22,1.15,-.04,.12,.07);tube(dark,.2,.14,1.0,.2);
    box(dark,.32,.82,.42,-.46,-.28,.13,.3);box(hi,.36,.1,.46,-.86,-.41,.04,.3);
    box(dark,.08,.12,.1,.4,.86,.03);box(dark,.2,.12,.14,.4,-.34,.03);
    for(const z of[-.3,-.2,-.1])box(dark,.38,.24,.04,.2,z,.01);trigger(.1);
  }else if(id===1){ /* shotgun */
    tube(acc,.24,1.6,.65,.24);tube(dark,.2,1.3,.5,.0);tube(dark,.28,.1,1.45,.24);
    box(body,.36,.28,.55,.0,.7,.12);for(const z of[.54,.7,.86])box(dark,.39,.3,.05,.0,z,.01);
    box(acc,.36,.46,.6,.12,-.2,.1);box(body,.32,.36,.8,-.14,-.82,.14,-.3);box(dark,.35,.42,.1,-.28,-1.2,.03,-.3);
    box(hi,.06,.1,.1,.42,1.38,.02);trigger(-.2);
  }else if(id===2){ /* assault rifle */
    box(body,.34,.42,1.05,.08,0,.09);tube(dark,.2,.75,.86);tube(dark,.3,.16,1.3);box(acc,.36,.32,.5,.08,.68,.08);
    box(dark,.26,.7,.3,-.44,.22,.09,-.35);box(dark,.28,.55,.3,-.34,-.36,.11,.35);
    box(acc,.3,.3,.65,.0,-.82,.09);box(dark,.34,.44,.14,-.02,-1.16,.04);
    box(dark,.14,.14,.7,.38,.05,.04);tube(dark,.24,.45,.05,.53);tube(hi,.18,.02,.29,.53);
    for(const z of[.52,.68,.84])box(dark,.38,.06,.07,.14,z,.02);trigger(-.08);
  }else if(id===3){ /* rocket launcher */
    tube(body,.62,1.9,0,.18);for(const z of[-.95,.95])tube(dark,.76,.18,z,.18);for(const z of[-.45,.45])tube(acc,.66,.14,z,.18);
    const tip=mesh(CONE,acc,.52,.5,.52,0,.18,1.3,g);tip.rotation.x=Math.PI/2;tube(hi,.5,.16,1.04,.18);
    const rear=mesh(CONE,dark,.74,.35,.74,0,.18,-1.15,g);rear.rotation.x=Math.PI/2;
    box(dark,.24,.62,.28,-.4,.2,.09,.25);box(dark,.24,.5,.28,-.34,-.4,.09,.25);
    box(dark,.18,.3,.4,.6,.1,.05);mesh(BALL,hi,.14,.14,.1,0,.64,.32,g);
  }else if(id===4){ /* laser gun */
    box(body,.46,.46,.95,.1,-.1,.2);tube(acc,.22,.8,.7);
    for(const z of[.55,.8,1.05])mesh(RING,hi,.5-(z-.55)*.2,.5-(z-.55)*.2,.7,0,.1,z,g);
    mesh(BALL,hi,.3,.3,.34,0,.1,1.22,g);mesh(BALL,hi,.52,.34,.55,0,.4,-.2,g);
    box(acc,.08,.5,.55,.45,-.6,.03,-.5);box(acc,.62,.08,.4,.08,-.34,.03);
    box(dark,.3,.72,.34,-.44,-.32,.13,.32);box(hi,.49,.07,.7,.02,-.08,.03);trigger(.04);
  }else{ /* minigun */
    for(let i=0;i<6;i++){const a=i*Math.PI/3;tube(i%2?acc:dark,.16,1.1,.82,.1+Math.sin(a)*.19,Math.cos(a)*.19)}
    for(const z of[.55,1.28])tube(body,.62,.1,z);tube(dark,.12,.2,1.4);
    box(body,.58,.58,.8,.1,-.1,.18);tube(acc,.66,.14,.3);
    mesh(CYL,hi,.5,.44,.5,0,-.36,-.05,g).rotation.z=Math.PI/2;
    box(dark,.12,.3,.12,.54,-.34,.04);box(dark,.12,.3,.12,.54,.14,.04);box(dark,.14,.14,.66,.7,-.1,.06);
    box(dark,.3,.62,.32,-.36,-.56,.12,.35);
  }
  outline(g,.028);glowing(g,k.glow);g.scale.setScalar(1.15);world.add(g);return g;
}
/* each weapon throws its own kind of shot; recoil is the same for all of them */
function fire(S,dz,dy){
  const id=shownSkin(2),base=Math.atan2(dy,dz);
  const shot=(angle,back,speed,life,color,size,blast=0)=>{
    const z=Math.cos(angle),y=Math.sin(angle),m=mesh(BALL,color,size[0],size[0],size[1],0,S.y+y*(1.7-back),S.z+z*(1.7-back),world);
    m.rotation.x=-angle;m.castShadow=false;
    S.bullets.push({m,vz:z*speed,vy:y*speed,life,blast});
  };
  if(id===0)shot(base,0,30,.8,0xfff275,[.3,.5]);
  else if(id===1)for(let i=-2;i<=2;i++)shot(base+i*.11,0,28,.45,0xffa04d,[.24,.24]);
  else if(id===2)for(let i=0;i<3;i++)shot(base,i*.8,34,.8,0xffe14d,[.18,.7]);
  else if(id===3)shot(base,0,20,1.3,0xff4757,[.5,1.1],2.3);
  else if(id===4)shot(base,0,48,.8,0x35f0ff,[.2,2.6]);
  else for(let i=0;i<6;i++)shot(base+(Math.random()-.5)*.16,i*.55,32,.7,0xffd23f,[.16,.4]);
}
function explode(S,z,y,r){
  for(const c of[0xff4757,0xff9f1c,0xffd23f])burst(0,y,z,c,7,.3);
  for(let j=S.targets.length-1;j>=0;j--){const t=S.targets[j];if(Math.hypot(z-t.z,y-t.y)<r)hitTarget(S,j)}
  beep(110,.3,'sawtooth',.1,-70);buzz(35);
}
function buildGun(){
  const S={plats:[],targets:[],bullets:[],z:0,y:1,vz:0,vy:0,a:0,w:5.5,end:0,rest:true,wall:[]};
  platform(S,-3,4,0,0x9b5de5);
  let z=4,top=0;const count=4+Math.min(save.levels[2],4);
  for(let i=0;i<count;i++){
    const gap=rand(3.2,5);
    for(let k=0;k<3;k++)target(S,z+gap*(k+1)/4,top+rand(1.6,4.2),'balloon');
    z+=gap;top=clamp(top+rand(-1.1,.9),-1,2);const len=rand(5,6.5);
    platform(S,z,z+len,top,[0xff6b6b,0x4ecdc4,0xffa94d,0x2e86ff][i%4]);
    for(let k=0;k<2;k++)target(S,z+len*.7,top+.45+k*.85,'crate');
    z+=len;
  }
  z+=8;S.end=z;S.base=-2;
  finishWall(S,z);
  water(z+10);S.gun=makeGun();
  return S;
}
function target(S,z,y,type){
  const m=new THREE.Group();m.position.set(0,y,z);world.add(m);let color;
  if(type==='balloon'){color=[0xff4757,0xffd23f,0xff70c0,0x3ddc5c][Math.floor(rng()*4)];
    mesh(BALL,color,.92,1.1,.92,0,0,0,m);mesh(BALL,0xffffff,.1,.3,.2,-.42,.2,-.14,m);
    mesh(CONE,color,.2,.18,.2,0,-.6,0,m);mesh(CYL,0xffffff,.03,.6,.03,0,-.97,0,m)}
  else{color=0xd9994f;rbox(color,.76,.76,.76,0,0,0,m,.07);
    for(const a of[-.34,.34]){rbox(0x8a5a2b,.84,.13,.84,0,a,0,m,.03);rbox(0x8a5a2b,.82,.82,.11,0,0,a,m,.03)}
    mesh(BOX,0x8a5a2b,.8,.11,.92,0,0,0,m).rotation.x=.785}
  S.targets.push({m,z,y,type,color});
}
function hitTarget(S,i){
  const t=S.targets.splice(i,1)[0];world.remove(t.m);
  burst(0,t.y,t.z,t.color,10);gain(t.type==='crate'?4:6);
  beep(t.type==='balloon'?800:200,.12,'square',.06,-150);
}
function tapGun(S){
  const dz=Math.cos(S.a),dy=Math.sin(S.a);
  S.vz=-dz*9;S.vy=-dy*9+4;S.rest=false;
  fire(S,dz,dy);
  S.w=dz>0?10:-10;
  burst(0,S.y+dy*1.5,S.z+dz*1.5,0xffc14d,4,.14);beep(180,.13,'sawtooth',.09,-120);buzz(18);
}
function stepGun(S,dt){
  S.w+=((S.w<0?-5.5:5.5)-S.w)*Math.min(1,dt*3);S.a+=S.w*dt;
  if(!S.rest){
    S.vy-=(S.vy<0?11:15)*dt;const pz=S.z,py=S.y;S.z+=S.vz*dt;S.y+=S.vy*dt;
    const p=platAt(S,S.z,S.y-.55);
    if(p){
      if(py-.55>=p.top-.25&&S.vy<=0){S.y=p.top+.55;S.vy=S.vz=0;S.rest=true;beep(660,.08,'sine',.07,200)}
      else{S.z=pz;S.vz=-S.vz*.4}
    }
    if(S.y>10){S.y=10;S.vy=Math.min(S.vy,0)}
    if(S.z<-2){S.z=-2;S.vz=Math.abs(S.vz)}
    if(S.y<-6)return fail('Blaster overboard.');
  }
  for(let i=S.bullets.length-1;i>=0;i--){const b=S.bullets[i],q=b.m.position;b.life-=dt;
    for(let s=0;s<3&&b.life>0;s++){q.z+=b.vz*dt/3;q.y+=b.vy*dt/3;
      for(let j=S.targets.length-1;j>=0;j--){const t=S.targets[j];if(Math.abs(q.z-t.z)<.7&&Math.abs(q.y-t.y)<.7){
        if(b.blast){b.life=0;explode(S,q.z,q.y,b.blast);break}hitTarget(S,j)}}}
    if(b.life<=0){world.remove(b.m);S.bullets.splice(i,1)}}
  for(let j=S.targets.length-1;j>=0;j--){const t=S.targets[j];
    if(t.type!=='crate'){t.m.position.y=t.y+Math.sin(T*3+t.z)*.12}
    if(Math.abs(S.z-t.z)<.8&&Math.abs(S.y-t.y)<.8)hitTarget(S,j)}
  S.gun.position.set(0,S.y,S.z);S.gun.rotation.x=-S.a;
  $('hint').textContent=S.z<7?'Tap to shoot. Aim back to fly forward!':'';
  if(S.z>=S.end-.6){win(S.wall[wallIndex(S,S.y)],'Blasted the wall.')}
}

/* ================= SNAKE ================= */
const COLS=13,ROWS=17;
/* screen-right is world -x for this camera */
const cellX=c=>(COLS-1)/2-c,cellZ=r=>r-(ROWS-1)/2;
function snakePart(i,head){
  const k=SKINS[3][shownSkin(3)],g=new THREE.Group(),color=k.c[i%k.c.length];
  mesh(BALL,color,1.08,.86,1.08,0,0,0,g);
  if(head){
    g.children[0].scale.set(1.12,.92,1.2);
    for(const x of[-.27,.27]){mesh(BALL,0xffffff,.34,.36,.34,x,.38,.2,g);mesh(BALL,0x1b1210,.17,.2,.17,x,.44,.34,g);mesh(BALL,0x1b1210,.09,.07,.06,x*.6,.14,.6,g)}
    mesh(BOX,0xff4d6d,.1,.05,.4,0,-.08,.72,g);
    for(const x of[-.09,.09])mesh(BOX,0xff4d6d,.07,.05,.22,x,-.08,.96,g).rotation.y=x*5;
  }
  outline(g,.03);glowing(g,k.glow);world.add(g);return g;
}
function apple(){
  const g=new THREE.Group();mesh(BALL,0xff3344,.82,.76,.82,0,0,0,g);mesh(BALL,0xffffff,.12,.2,.16,.22,.2,-.24,g);
  mesh(CYL,0x6b4a2a,.09,.28,.09,0,.45,0,g);mesh(BALL,0x45c15a,.42,.09,.22,-.2,.5,0,g);outline(g,.03);world.add(g);return g;
}
function buildSnake(){
  const S={z:0,end:1,gap:.17,t:0,wait:1,dir:[0,1],queue:[],cells:[],prev:[],parts:[],food:null,fc:null};
  rbox(0x3a2470,COLS+1,.8,ROWS+1,0,-.75,0,world,.3);
  for(let c=0;c<COLS;c++)for(let r=0;r<ROWS;r++){const m=mesh(BOX,(c+r)%2?0x6fbf4a:0x62ad3f,1,.3,1,cellX(c),-.45,cellZ(r),world);m.castShadow=false}
  for(const sx of[-1,1])rbox(0xffd23f,.45,.8,ROWS+1,sx*(COLS/2+.22),-.1,0,world,.18);
  for(const sz of[-1,1])rbox(0xffd23f,COLS+.9,.8,.45,0,-.1,sz*(ROWS/2+.22),world,.18);
  mesh(CYL,0x8d7bb0,5,6,5,0,-4,0,world);
  water(12);
  for(let i=0;i<3;i++){S.cells.push([6,5-i]);S.parts.push(snakePart(i,i===0))}
  S.prev=S.cells.map(c=>[...c]);dropFood(S);drawSnake(S,1);
  return S;
}
function dropFood(S){
  const free=[];for(let c=0;c<COLS;c++)for(let r=0;r<ROWS;r++)if(!S.cells.some(q=>q[0]===c&&q[1]===r))free.push([c,r]);
  S.fc=free[Math.floor(Math.random()*free.length)];
  if(!S.food)S.food=apple();S.food.position.set(cellX(S.fc[0]),.3,cellZ(S.fc[1]));
}
function turn(c,r){
  if(mode!=='play'||stage!==3)return;
  const last=L.queue.length?L.queue[L.queue.length-1]:L.dir;
  /* no reversing into yourself, and no more than two turns buffered */
  if(L.queue.length<2&&!(c===last[0]&&r===last[1])&&!(c===-last[0]&&r===-last[1])){L.queue.push([c,r]);beep(420,.04,'triangle',.04)}
}
function drawSnake(S,f){
  S.parts.forEach((m,i)=>{
    const a=S.prev[i]||S.cells[i],b=S.cells[i],size=i?Math.max(.62,1-i/S.parts.length*.4):1;
    m.position.set(cellX(a[0]+(b[0]-a[0])*f),.14+(size-1)*.3,cellZ(a[1]+(b[1]-a[1])*f));m.scale.setScalar(size);
  });
  const h=S.queue[0]||S.dir;S.parts[0].rotation.y=Math.atan2(-S.dir[0],S.dir[1]);
}
function stepSnake(S,dt){
  S.food.rotation.y+=dt*2;S.food.position.y=.35+Math.sin(T*5)*.1;
  $('hint').textContent=(S.z<1?'Swipe to turn\n':'')+'Length: '+S.cells.length+' / '+COLS*ROWS;
  if(S.wait>0){S.wait-=dt;return}
  S.t+=dt;
  while(S.t>=S.gap){
    S.t-=S.gap;if(S.queue.length)S.dir=S.queue.shift();
    const h=[S.cells[0][0]+S.dir[0],S.cells[0][1]+S.dir[1]],eat=h[0]===S.fc[0]&&h[1]===S.fc[1];
    /* the tail tip moves out of the way unless the snake is growing */
    const body=eat?S.cells:S.cells.slice(0,-1);
    if(h[0]<0||h[0]>=COLS||h[1]<0||h[1]>=ROWS)return fail('You hit the wall.');
    if(body.some(c=>c[0]===h[0]&&c[1]===h[1]))return fail('You bit yourself.');
    S.prev=S.cells.map(c=>[...c]);S.cells.unshift(h);
    if(eat){
      S.z++;S.gap=Math.max(.11,.17-S.z*.0006);
      /* no levels, so each apple is banked at once and survives a crash */
      save.coins[3]+=10;save.best=Math.max(save.best,S.cells.length);persist();showCoins();S.parts.push(snakePart(S.parts.length,false));S.prev.push([...S.prev[S.prev.length-1]]);
      burst(cellX(h[0]),.6,cellZ(h[1]),0xff3344,8,.18);beep(620,.1,'square',.06,420);buzz(12);
      if(S.cells.length>=COLS*ROWS){S.food.visible=false;drawSnake(S,1);return win(1,'You filled the whole board!')}
      dropFood(S);
    }else S.cells.pop();
  }
  drawSnake(S,S.t/S.gap);
}
/* coiled pose used on the menu and home tile */
function snakeModel(){
  const g=new THREE.Group();
  for(let i=0;i<11;i++){const p=snakePart(i,i===0),a=i*.62;p.position.set(Math.sin(a)*.95,i?-.02*i:.55,1.6-i*.34);p.scale.setScalar(1-i*.045);g.add(p)}
  world.add(g);return g;
}

/* ================= flow ================= */
const builders=[buildHerd,buildBlade,buildGun,buildSnake],steppers=[stepHerd,stepBlade,stepGun,stepSnake];
const names=['HERD UP!','SLICE!','BLAST!','SNAKE!'];
let tab='skin';
function build(g){
  stage=g;rng=seeded(save.levels[g]*97+g*13+5);setBackground(shownBg());clearWorld();camSnap=true;
  const menu=mode==='home'||mode==='shop';hemi.intensity=menu?1:.75;
  if(!menu){L=builders[g]();return}
  /* menus show the player's piece on a podium over open sea, so skins and backgrounds are easy to judge */
  water(20);
  mesh(CYL,0xffffff,3,.3,3,0,-.15,0,world);mesh(CYL,0xffd23f,2.7,.5,2.7,0,-.55,0,world);mesh(CYL,0x7b6d8d,1.5,6.2,1.5,0,-3.9,0,world);
  L={z:0,end:1};
  if(g===0){const o=makeCapy();world.add(o);L.hero=o}
  else L.hero=g===1?makeKnife():g===2?makeGun():snakeModel();
}
function show(id){
  for(const s of['shop','pause','result'])$(s).hidden=s!==id;
  $('hud').hidden=!(mode==='play'||mode==='pause');showCoins();dragX=null;
}
function goShop(g){
  mode='shop';earned=0;preview=null;resize();build(g);
  $('gname').textContent=GAMES[g];$('start').innerHTML='TAP ANYWHERE TO START<small>'+(g===3?'Best length '+save.best:'Level '+save.levels[g])+'</small>';
  renderShop();show('shop');
}
function startLevel(){
  preview=null;earned=0;mode='play';build(stage);
  $('lvl').textContent=stage===3?'Best '+save.best:'Level '+save.levels[stage];$('hint').textContent='';show(null);say(names[stage],1.1);
}
function pause(){if(mode==='play'){mode='pause';show('pause')}}
function resume(){if(mode==='pause'){mode='play';last=performance.now();acc=0;show(null)}}

/* shop */
const hex=c=>'#'+c.toString(16).padStart(6,'0');
const swatch=(t,i)=>t==='bg'?`linear-gradient(${BGS[i].top},${BGS[i].low} 55%,${BGS[i].sea} 56%)`
  :`linear-gradient(90deg,${SKINS[stage][i].c.map((c,k,a)=>`${hex(c)} ${k/a.length*100}% ${(k+1)/a.length*100}%`).join()})`;
const owned=(t,i)=>(t==='bg'?save.bgs:save.skins)[stage].includes(i);
function renderShop(){
  const list=tab==='bg'?BGS:SKINS[stage],cur=(tab==='bg'?save.bg:save.skin)[stage];
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
  $('items').replaceChildren(...list.map((it,i)=>{
    const b=document.createElement('button');
    b.className=(i===cur?'eq ':'')+(preview&&preview.i===i?'sel':'');
    b.innerHTML=`<i style="background:${swatch(tab,i)}"></i>${it.n}<span>${i===cur?'✓ Equipped':owned(tab,i)?'Owned':'● '+PRICES[i]}</span>`;
    b.onclick=()=>pick(i);return b;
  }));
  const buy=$('buy');buy.hidden=!preview;
  if(preview){const cost=PRICES[preview.i],short=cost-save.coins[stage];
    buy.disabled=short>0;buy.textContent=short>0?'Need '+short+' more coins':'Buy '+list[preview.i].n+' for ● '+cost}
  showCoins();
}
function equip(t,i){(t==='bg'?save.bg:save.skin)[stage]=i;persist()}
function pick(i){
  if(owned(tab,i)){preview=null;equip(tab,i)}else preview={tab,i};
  build(stage);renderShop();
}
function buy(){
  if(!preview)return;const {tab:t,i}=preview,cost=PRICES[i];
  if(owned(t,i)||save.coins[stage]<cost)return;
  save.coins[stage]-=cost;(t==='bg'?save.bgs:save.skins)[stage].push(i);equip(t,i);preview=null;
  beep(880,.2,'triangle',.09,500);build(stage);renderShop();
}

/* results */
let next=null,shownAt=0;
function panel(title,msg,label,fn){$('title').textContent=title;$('msg').textContent=msg;$('go').innerHTML='TAP ANYWHERE<small>'+label+'</small>';next=fn;shownAt=performance.now();show('result')}
/* short delay so a last gameplay tap does not skip the results */
function advance(){if(next&&performance.now()-shownAt>700){unlock();next()}}
function fail(why){
  mode='over';earned=0;beep(300,.5,'sawtooth',.07,-240);buzz(80);
  panel('OOPS!',stage===3?why+' Length '+L.cells.length+', best '+save.best+'.':why,stage===3?'PLAY AGAIN':'RETRY LEVEL '+save.levels[stage],startLevel);
}
function win(mult,how){
  mode='over';const total=stage===3?1000:(earned+50)*mult;save.coins[stage]+=total;save.levels[stage]++;earned=0;persist();
  [523,659,784,1047].forEach((f,i)=>setTimeout(()=>beep(f,.18,'triangle',.09),i*110));
  panel(stage===3?'YOU WIN!':mult>1?'×'+mult+'!':'CLEARED!',how+' You earned '+total+(stage===3?' bonus':'')+' coins.',stage===3?'PLAY AGAIN':'PLAY LEVEL '+save.levels[stage],startLevel);
}
function unlock(){
  if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}
  if(ac&&ac.state==='suspended')ac.resume();
}
const on=(id,fn)=>$(id).addEventListener('click',e=>{unlock();e.currentTarget.blur();fn()});
document.querySelectorAll('.tile').forEach(c=>c.addEventListener('click',()=>{unlock();tab='skin';goShop(+c.dataset.game)}));
document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab;preview=null;build(stage);renderShop()}));
on('toShop',()=>goShop(stage));on('rShop',()=>goShop(stage));
$('shop').addEventListener('click',e=>{if(!e.target.closest('button,#sheet')){unlock();startLevel()}});
$('result').addEventListener('click',e=>{if(!e.target.closest('button'))advance()});
on('restart',startLevel);on('resume',resume);on('pauseBtn',pause);on('buy',buy);
document.querySelectorAll('.mute').forEach(b=>b.addEventListener('click',()=>{muted=!muted;document.querySelectorAll('.mute').forEach(x=>x.textContent=muted?'Sound off':'Sound on')}));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});

/* ---------- input ---------- */
let dragX=null;
function tap(){
  if(mode!=='play')return;
  if(stage===1)tapBlade(L);else if(stage===2)tapGun(L);
}
const cv=renderer.domElement;
let swipe=null;
cv.addEventListener('pointerdown',e=>{e.preventDefault();swipe=[e.clientX,e.clientY];dragX=e.clientX;cv.setPointerCapture&&cv.setPointerCapture(e.pointerId);tap()});
cv.addEventListener('pointermove',e=>{
  if(dragX!==null&&mode==='play'&&stage===3){
    const x=e.clientX-swipe[0],y=e.clientY-swipe[1];
    if(Math.max(Math.abs(x),Math.abs(y))>18){Math.abs(x)>Math.abs(y)?turn(Math.sign(x),0):turn(0,-Math.sign(y));swipe=[e.clientX,e.clientY]}
  }
  if(dragX===null||mode!=='play'||stage!==0)return;
  /* camera looks down +z, so screen-right is world -x */
  L.tx=clamp(L.tx-(e.clientX-dragX)/Math.min(stageEl.clientWidth,500)*11,-3.1,3.1);dragX=e.clientX;
});
for(const ev of['pointerup','pointercancel'])cv.addEventListener(ev,()=>dragX=null);
const keys={};
addEventListener('keydown',e=>{
  if(mode==='home')return;keys[e.key]=1;
  if(e.key.startsWith('Arrow')||e.key===' ')e.preventDefault();
  const d={ArrowUp:[0,1],w:[0,1],ArrowDown:[0,-1],s:[0,-1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]}[e.key];
  if(d&&mode==='play'&&stage===3){e.preventDefault();return turn(...d)}
  if((e.key==='Escape'||e.key==='p')&&!e.repeat){mode==='pause'?resume():pause()}
  if((e.key===' '||e.key==='ArrowUp')&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();
    if(mode==='play')tap();else if(mode==='shop')startLevel();else if(mode==='over')advance()}});
addEventListener('keyup',e=>keys[e.key]=0);

/* ---------- camera & loop ---------- */
let camSnap=true;const look=new THREE.Vector3(),wantP=new THREE.Vector3(),wantL=new THREE.Vector3();
function menuCamera(){
  /* close-up of the player's piece, lifted above the shop sheet */
  const w=stageEl.clientWidth||400,h=stageEl.clientHeight||700;camera.setViewOffset(w,h,0,h*(mode==='home'?.02:.2),w,h);
  const o=L.hero,sway=Math.sin(T*.8)*.45;
  if(stage===0){o.position.set(0,0,0);o.rotation.y=-.9+sway;o.scale.setScalar(1.6);look.set(0,.8,0)}
  else if(stage===3){o.position.set(0,.5,0);o.scale.setScalar(.75);o.rotation.set(0,-.9+sway,0);look.set(0,.8,0)}
  else if(stage===1){o.position.set(0,1.5,0);o.rotation.set(.35+sway,0,0);look.set(0,1.45,0)}
  else{o.position.set(0,1.2,0);o.rotation.set(sway*.6,0,0);look.set(0,1.3,0)}
  const d=(stage===0?6.5:7)*Math.max(1,.6/camera.aspect);
  camera.position.set(look.x-d*.95,look.y+d*.2,look.z-d*.2);camera.lookAt(look);
  sun.position.set(-8,18,look.z-6);sun.target.position.copy(look);camSnap=true;
}
function moveCamera(dt){
  if(mode==='home'||mode==='shop')return menuCamera();
  camera.clearViewOffset();
  const narrow=Math.max(1,.62/camera.aspect);
  let fz;
  if(stage===3){
    const t=Math.tan(camera.fov*Math.PI/360),d=Math.max(7.6/(t*camera.aspect),11.5/t);
    fz=0;wantP.set(0,d*.93,-d*.37);wantL.set(0,0,0);
  }else if(stage===0){fz=L.z;wantP.set(L.px*.35,8.2*narrow,L.z-9.5*narrow);wantL.set(L.px*.2,0,L.z+5)}
  else{
    /* three-quarter side view: pulls back on tall phones so the next platform stays visible */
    const d=clamp(11/Math.sqrt(camera.aspect),9,19);fz=L.z;
    const cy=clamp(L.y,0,9);
    wantP.set(-d,cy*.6+d*.42,L.z-d*.45);wantL.set(0,cy*.6,L.z+3.4);
  }
  const k=camSnap?1:Math.min(1,dt*6);camSnap=false;
  camera.position.lerp(wantP,k);look.lerp(wantL,k);camera.lookAt(look);
  sun.position.set(-8,18,fz-6);sun.target.position.set(0,0,fz+4);
}
function step(dt){
  if(mode==='pause')return;
  T+=dt;seaTex.offset.set(T*.03,T*.015);
  if(mode==='play'){
    if(stage===0){const d=(keys.ArrowLeft?1:0)-(keys.ArrowRight?1:0);L.tx=clamp(L.tx+d*9*dt,-3.1,3.1)}
    steppers[stage](L,dt);
  }
  for(let i=debris.length-1;i>=0;i--){const d=debris[i];d.life-=dt;d.vy-=18*dt;
    d.m.position.x+=d.vx*dt;d.m.position.y+=d.vy*dt;d.m.position.z+=d.vz*dt;d.m.rotation.z+=(d.rz||6)*dt;
    if(d.life<=0){world.remove(d.m);debris.splice(i,1)}}
  if(say.t>0){say.t-=dt;if(say.t<=0)$('big').textContent=''}
  $('track').firstChild.style.width=clamp(stage===3?L.cells&&L.cells.length/(COLS*ROWS):L.z/L.end,0,1)*100+'%';
  moveCamera(dt);
}
goShop(GAME);persist();
let last=performance.now(),acc=0;
function frame(now){
  requestAnimationFrame(frame);
  acc+=Math.min(.1,(now-last)/1000);last=now;
  while(acc>=1/60){step(1/60);acc-=1/60}
  if(mode!=='home')renderer.render(scene,camera);
}
if(!window.__noLoop)requestAnimationFrame(frame);
window.__game={step,tap,turn,goShop,startLevel,pause,resume,render:()=>renderer.render(scene,camera),get L(){return L},get mode(){return mode},get save(){return save}};
