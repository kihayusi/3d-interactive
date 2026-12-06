import { createIndoorView } from './indoor-view.js';
import { buildFirstFloor } from './first-floor.js';
import { buildUpperFloors } from './upper-floors.js';
import { findStairwell, resolveStairHeight } from './stairs.js';
import { buildCampusCourts } from './courts.js';
import { buildFrontEntrance } from './front-entrance.js';
import {setupStudentLogin} from './student-login.js';
import {setupWardrobe} from './wardrobe.js';
import { createCampusCats } from './cats.js';
import { createScenery } from './scenery.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const world = document.querySelector('#world');
const renderer = new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
world.append(renderer.domElement);
const scene=new T.Scene();
scene.background=new T.Color(0xd4e7f2);
scene.fog=new T.FogExp2(0xd4e7f2,.0045);
const camera=new T.PerspectiveCamera(40,1,.1,360);
const orbit=new OrbitControls(camera,renderer.domElement);
orbit.enablePan=false;
orbit.minDistance=6;
orbit.maxDistance=290;
orbit.maxPolarAngle=Math.PI*.475;
const sun=new T.DirectionalLight(0xfff1d5,2.25);
sun.position.set(-37,62,60);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-88,right:88,top:112,bottom:-112,far:250});
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias=.035;
const ambient=new T.HemisphereLight(0xfff6e3,0x93a98d,2);
scene.add(sun,ambient);
const updateCats=createCampusCats(scene);
const buildingWidth=82.5, buildingDepth=24;
const facadeScale=buildingWidth/32;
const buildingVerticalScale=1.45;
const roofTop=(10.18+.46/2)*buildingVerticalScale;
const updateScenery=createScenery(scene,sun,ambient,{period:'morning',rain:false},roofTop,16.15*facadeScale);
const materials=new Map(), batches=new Map();
let modelTransform=null;
const cube=new T.BoxGeometry(), sphere=new T.SphereGeometry(1,16,12), foliage=new T.IcosahedronGeometry(1,0);
function part(geo,color,x,y,z,w,h,d,parent){
  if(!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:.88}));
  const mesh=new T.Mesh(geo,materials.get(color));
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
  if(parent){mesh.castShadow=true;parent.add(mesh);}
  else{
    mesh.updateMatrix();
    if(modelTransform) mesh.matrix.premultiply(modelTransform);
    if(!batches.has(color)) batches.set(color,[]);
    batches.get(color).push(geo.clone().applyMatrix4(mesh.matrix));
  }
  return mesh;
}
const box=(...args)=>part(cube,...args);
const ball=(...args)=>part(sphere,...args);
const cream=0xf3e8cc, brick=0xb8755e, gold=0xe0be78, glass=0x394f51;
// A continuous rim supports the grounds and tapers into exposed rock below.
const rim=[[-38,16],[-33,30],[-22,40],[-7,43],[9,44],[24,40],[34,30],[38,14],[37,-7],[39,-22],[34,-33],[24,-38],[7,-39],[-12,-38],[-28,-37],[-37,-30],[-39,-18],[-37,-4]];
const centerZ=-9;
const groundsScale=1.95;
const shoreline=rim.map(([x,z])=>[x*groundsScale,centerZ+(z-centerZ)*groundsScale]);
const rings=[[1,-.12],[1,-.85],[.94,-3.25],[.78,-6.2],[.48,-9.7],[.19,-12.2]].map(([scale,height],layer)=>
  shoreline.map(([x,z],i)=>new T.Vector3(x*scale,height+(layer>1?.72*Math.sin(i*2.7+layer):0),centerZ+(z-centerZ)*scale))
);
const positions=[],colors=[];
function triangle(a,b,c,tint,brightness=1){
  const color=new T.Color(tint).multiplyScalar(brightness);
  for(const v of [a,b,c]){positions.push(v.x,v.y,v.z);colors.push(color.r,color.g,color.b);}
}
const strata=[0x8fa273,0xb99374,0xa0897c,0x887e78,0x78747a];
for(let i=0;i<rim.length;i++){
  const j=(i+1)%rim.length;
  triangle(new T.Vector3(0,-.12,centerZ),rings[0][i],rings[0][j],0x98b18b);
  for(let layer=0;layer<strata.length;layer++){
    const upper=rings[layer],lower=rings[layer+1];
    const light=1+.065*Math.sin(i*7+layer);
    triangle(upper[i],lower[i],upper[j],strata[layer],light);
    triangle(upper[j],lower[i],lower[j],strata[layer],light*.97);
  }
  triangle(rings.at(-1)[j],rings.at(-1)[i],new T.Vector3(0,-13.8,centerZ),0x77747b);
}
const terrain=new T.BufferGeometry();
terrain.setAttribute('position',new T.Float32BufferAttribute(positions,3));
terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));
terrain.computeVertexNormals();
const island=new T.Mesh(terrain,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
island.receiveShadow=true;scene.add(island);
box(0xdccfb2,0,-.08,3,84,.16,23);
box(0xc3c6b4,0,.05,9.5,118,.12,5);
box(0xe3d7bc,0,.085,4.8,8,.16,6);
// Keep the four-storey facade while increasing its footprint around a level entrance.
modelTransform=new T.Matrix4().makeScale(facadeScale,buildingVerticalScale,buildingDepth/8);
box(cream,0,5,-7.9,32,10,.2);
for(const side of [-1,1]){
  box(cream,side*15.92,5,-4,.16,10,8);
  box(cream,side*8.6,1.23,-.05,14.8,2.46,.18);
}
box(cream,0,6.25,-.05,32,7.5,.18);
box(0xdbceb6,0,-.015,-3.75,32,.06,8.5);
// Upper floor slabs are built in world space below with stairwell cutouts.
for(let level=0;level<4;level++){
  const y=level*2.5+1.3;
  for(let bay=-6;bay<=6;bay++){
    const x=bay*2.4;
    if(Math.abs(bay)<=1)continue;
    box(Math.abs(bay)===6?brick:gold,x,y,.08,2.39,2.45,.23);
    if(Math.abs(bay)<6){
      box(glass,x,y+.18,.24,1.84,1.15,.14);
      box(cream,x,y+.18,.33,.065,1.15,.06);
      box(0x8b5949,x,y-.96,.23,2.35,.44,.11);
    }
    box(cream,x-1.14,y,.35,.19,2.5,.46);
  }
  for(const side of [-1,1]){
    for(let z=-7;z<0;z+=2)box(glass,side*16.02,y,z,.1,1.25,1.35);
    box(cream,side*2.45,y-1.12,.95,2.55,.24,1.9);
    if(level>0){
      box(0x675e51,side*2.45,y-.42,1.84,2.5,.08,.08);
      for(let j=-4;j<=4;j++)box(0x867961,side*2.45+j*.26,y-.76,1.84,.045,.67,.045);
    }
  }
  if(level>0) box(glass,0,y,.36,2.18,1.98,.4);
  if(level>0) box(cream,0,y,.6,.09,1.96,.1);
}
for(const x of [-3.75,-1.2,1.2,3.75])box(cream,x,6.25,1.45,.29,7.6,.64);
box(cream,0,10.18,-4,32.3,.46,8.3);
for(let i=-6;i<=6;i+=2)box(gold,i*2.4,10.18,.18,2.4,.46,.15);
const arch=new T.Shape();arch.moveTo(-2,0);arch.lineTo(-2,.35);arch.quadraticCurveTo(0,2,2,.35);arch.lineTo(2,0);arch.closePath();
part(new T.ExtrudeGeometry(arch,{depth:.45,bevelEnabled:false}),cream,0,10.08,1.34,1,1,1);
ball(gold,0,10.65,1.84,.27,.27,.065);
box(cream,0,.012,1.05,7.9,.05,2.1);
modelTransform=null;
for(let level=1;level<=3;level++){
  const y=level*2.5*buildingVerticalScale;
  const h=.1*buildingVerticalScale;
  box(cream,0,y,-18.725,buildingWidth,h,10.55);
  box(cream,0,y,-2.725,buildingWidth,h,5.45);
  box(cream,(-buildingWidth/2-1.85)/2,y,-11.7,buildingWidth/2-1.85,h,3.5);
  box(cream,(1.85+buildingWidth/2)/2,y,-11.7,buildingWidth/2-1.85,h,3.5);
  box(cream,(-buildingWidth/2-40.45)/2,y,-7.7,buildingWidth/2-40.45,h,4.5);
  box(cream,0,y,-7.7,74.3,h,4.5);
  box(cream,(40.45+buildingWidth/2)/2,y,-7.7,buildingWidth/2-40.45,h,4.5);
}

const obstacles=[];
buildCampusCourts(scene,renderer,{box,ball,part,obstacle,colors:{cream,brick,glass}});
let seed=49;
function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
function tree(x,z,s){
  obstacle(x,z,.36*s,.36*s);
  box(0x79634d,x,1.45*s,z,.34*s,2.9*s,.36*s);
  for(let i=0;i<4;i++)part(foliage,[0x527d62,0x739465,0x668861,0x74996f][i],x+(i%2-.5)*s, (3.1+random()*.65)*s,z+(Math.floor(i/2)-.5)*s,1.45*s,(1.65+random()*.5)*s,1.3*s);
}
for(const side of [-1,1]){
  for(let z=-41;z<=15;z+=8)tree(side*(60+random()*3),z,1+random()*.6);
}
for(let x=-40;x<=40;x+=3.4)tree(x,-29-random()*3,.8+random()*.7);
for(const side of [-1,1]){
  for(let j=0;j<6;j++)tree(side*(buildingWidth/2+4+random()*5),-7+j*4,.8+random()*.45);
  for(const x of [11,22]){
    box(0x956e4b,side*x,.54,6.7,2.1,.14,.56);
    box(0x956e4b,side*x,.93,6.46,2.1,.44,.09);
    for(const dx of [-.74,.74])box(glass,side*x+dx,.27,6.7,.11,.54,.44);
  }
}

function obstacle(x,z,width,depth){
  obstacles.push({x,z,halfWidth:width/2+.34,halfDepth:depth/2+.34});
}
const storeyHeight=2.5*buildingVerticalScale;
const floorObstacles=[[],[],[],[]];
let currentFloor=0;
function registerFloorObstacle(level,x,z,width,depth){
  floorObstacles[level].push({x,z,halfWidth:width/2+.34,halfDepth:depth/2+.34});
}
function clearGround(x,z){
  if(currentFloor===0){
    const hit=o=>Math.abs(x-o.x)<o.halfWidth && Math.abs(z-o.z)<o.halfDepth;
    return !obstacles.some(hit) && !floorObstacles[0].some(hit);
  }
  if(Math.abs(x)>buildingWidth/2-.65 || z>-.55 || z<-buildingDepth+.65)return false;
  return !floorObstacles[currentFloor].some(o=>Math.abs(x-o.x)<o.halfWidth && Math.abs(z-o.z)<o.halfDepth);
}
// Keep the avatar inside a slightly inset copy of the visible island outline.
const walkingBoundary=shoreline.map(([x,z])=>[x*.98,centerZ+(z-centerZ)*.98]);
function onCampus(x,z){
  let inside=false;
  for(let i=0,j=walkingBoundary.length-1;i<walkingBoundary.length;j=i++){
    const [ax,az]=walkingBoundary[i], [bx,bz]=walkingBoundary[j];
    if((az>z)!==(bz>z) && x<ax+(z-az)*(bx-ax)/(bz-az))inside=!inside;
  }
  return inside;
}
obstacle(0,-23.7,buildingWidth,.6);
for(const side of [-1,1]){
  obstacle(side*15.92*facadeScale,-12,.16*facadeScale,buildingDepth);
  obstacle(side*8.6*facadeScale,-.15,14.8*facadeScale,.54);
}
for(const side of [-1,1]){
  for(const x of [11,22])obstacle(side*x,6.7,2.1,.64);
}

buildFrontEntrance(scene,obstacle);
buildFirstFloor(scene,(x,z,w,d)=>registerFloorObstacle(0,x,z,w,d),storeyHeight);
buildUpperFloors(scene,registerFloorObstacle,storeyHeight);
for(const [color,geos] of batches){
  const geometry=mergeGeometries(geos.map(g=>g.index ? g.toNonIndexed() : g));
  const mesh=new T.Mesh(geometry,materials.get(color));
  mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  geos.forEach(g=>g.dispose());
}
batches.clear();

const avatar=new T.Group();
avatar.position.set(0,.13,9.5);scene.add(avatar);
const wardrobeMaterials={};
function wearable(slot, mesh){
  wardrobeMaterials[slot] ??= mesh.material.clone();
  mesh.material=wardrobeMaterials[slot];
  return mesh;
}
const skin=0xdba77f,hair=0x44382e,uniform=0x296550;
wearable('shirt',ball(uniform,0,.82,0,.33,.43,.23,avatar));
wearable('skin',ball(skin,0,1.49,0,.48,.48,.42,avatar));
wearable('hair',ball(hair,0,1.73,-.05,.50,.34,.43,avatar));
for(const [name,pieces] of Object.entries({
  bob:[[-.37,1.45,-.06,.15,.36,.29],[.37,1.45,-.06,.15,.36,.29],[0,1.46,-.27,.43,.38,.22]],
  bun:[[0,1.97,-.21,.25,.24,.22]],
})){
  const style=new T.Group();style.name=name;style.visible=false;avatar.add(style);
  for(const piece of pieces)wearable('hair',ball(hair,...piece,style));
}
for(const side of [-1,1]){
  wearable('hair',ball(hair,side*.38,1.52,-.04,.13,.23,.29,avatar));
  ball(0x312e2b,side*.17,1.5,.39,.043,.061,.033,avatar);
  ball(0xfff7df,side*.17+.009,1.52,.416,.012,.016,.01,avatar);
  wearable('skin',ball(skin,side*.34,.8,.015,.106,.235,.11,avatar));
  wearable('shirt',ball(uniform,side*.32,.97,0,.136,.16,.14,avatar));
  const sleeve=wearable('shirt',ball(uniform,side*.34,.84,.015,.121,.199,.125,avatar));
  sleeve.name='longSleeve';sleeve.visible=false;
}
box(0xf9edd4,0,1.12,.17,.23,.13,.08,avatar);
ball(0x9b6849,0,.84,-.21,.26,.28,.12,avatar);
const legs=[-1,1].map(side=>{
 const leg=new T.Group();leg.position.set(side*.145,.56,0);avatar.add(leg);
 wearable('pants',ball(0x3a4d55,0,-.19,0,.13,.235,.13,leg));
 ball(0x3d3630,0,-.42,.052,.14,.095,.19,leg);return leg;
});
function canStepTo(x,z,footY){
  const stair=findStairwell(x,z);
  if(stair)return resolveStairHeight(stair,x,z,footY,storeyHeight);
  const floor=Math.max(0,Math.min(3,Math.round(footY/storeyHeight)));
  if(Math.abs(footY-floor*storeyHeight)>.45)return null;
  const prevFloor=currentFloor;
  currentFloor=floor;
  const ok=onCampus(x,z) && clearGround(x,z);
  currentFloor=prevFloor;
  return ok?{y:floor*storeyHeight,floor}:null;
}
avatar.rotation.y=Math.PI*.75;
function reset(){
  const aspect=world.clientWidth/world.clientHeight;
  currentFloor=0;
  avatar.position.set(0,.13,9.5);
  orbit.target.set(0,4,-7);
    const distance=Math.min(190,Math.max(74,118/aspect));
  camera.position.copy(orbit.target).addScaledVector(new T.Vector3(.45,.43,.81).normalize(),distance);
  orbit.update();
}
function resize(){camera.aspect=world.clientWidth/world.clientHeight;camera.updateProjectionMatrix();renderer.setSize(world.clientWidth,world.clientHeight,false);}
resize();reset();window.addEventListener('resize',resize);
document.querySelector('#reset').onclick=reset;
document.querySelector('#help').onclick=()=>{const tips=document.querySelector('#tips');tips.hidden=!tips.hidden;};
const keys=new Set(), axis=new T.Vector2();
setupWardrobe(avatar,wardrobeMaterials,()=>{keys.clear();axis.set(0,0);});
const chatInput=document.querySelector('#chat-input');
const messages=document.querySelector('#messages');
const bubble=document.querySelector('#speech-bubble');
const bubbleAnchor=new T.Vector3();
let bubbleUntil=0;
function positionBubble(view,time){
  if(!bubbleUntil)return;
  if(time>=bubbleUntil){
    bubble.hidden=true;
    bubbleUntil=0;
    return;
  }
  bubbleAnchor.set(0,2.12,0).applyMatrix4(avatar.matrixWorld).project(view);
  bubble.hidden=Math.abs(bubbleAnchor.x)>1 || Math.abs(bubbleAnchor.y)>1 || Math.abs(bubbleAnchor.z)>1;
  bubble.style.left=(bubbleAnchor.x+1)*50+'%';
  bubble.style.top=(1-bubbleAnchor.y)*50+'%';
  bubble.style.opacity=Math.min(1,(bubbleUntil-time)/400);
}
chatInput.addEventListener('focus',()=>keys.clear());
document.querySelector('#chat-form').addEventListener('submit',event=>{
  event.preventDefault();
  const message=chatInput.value.trim();
  if(!message)return;
  const row=document.createElement('p');
  const sender=document.createElement('strong');
  sender.textContent='You ';
  row.append(sender,document.createTextNode(message));
  messages.append(row);
  bubble.textContent=message;
  bubbleUntil=performance.now()+Math.min(15000,4500+message.length*40);
  messages.scrollTop=messages.scrollHeight;
  chatInput.value='';
  chatInput.focus();
});
chatInput.addEventListener('keydown',event=>{
  if(event.key==='Escape')chatInput.blur();
  event.stopPropagation();
});
const movementKeys=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'];
window.addEventListener('keydown',e=>{if(world.inert || document.querySelector('dialog[open]'))return;const k=e.key.toLowerCase();if(movementKeys.includes(k)){keys.add(k);e.preventDefault();}});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{keys.clear();axis.set(0,0);});
const pad=document.querySelector('#pad');
function setPad(e){const r=pad.getBoundingClientRect();axis.set((e.clientX-r.left-r.width/2)/34,(e.clientY-r.top-r.height/2)/34).clampLength(0,1);pad.firstChild.style.transform='translate('+axis.x*27+'px,'+axis.y*27+'px)';}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);setPad(e);};
pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))setPad(e);};
pad.onlostpointercapture=()=>{axis.set(0,0);pad.firstChild.style.transform='';};
const forward=new T.Vector3(),right=new T.Vector3(),delta=new T.Vector3();
const indoorView=createIndoorView(renderer.domElement);
const cameraHint=document.querySelector('#camera-hint');
let last=0,phase=0;
renderer.setAnimationLoop(time=>{
 const dt=Math.min((time-last)/1000,.05);last=time;
 const pressed=(a,b)=>Number(keys.has(a)||keys.has(b));
 const x=pressed('d','arrowright')-pressed('a','arrowleft')+axis.x;
 const z=pressed('w','arrowup')-pressed('s','arrowdown')-axis.y;
 if(x||z){
   (orbit.enabled?camera:indoorView.camera).getWorldDirection(forward);
   forward.y=0;forward.normalize();right.crossVectors(forward,camera.up);
   delta.copy(forward).multiplyScalar(z).addScaledVector(right,x).clampLength(0,1).multiplyScalar(dt*4.1);
   avatar.rotation.y=Math.atan2(delta.x,delta.z);
   const p=avatar.position;
   const footY=p.y-.13;
   let nextY=footY;
   const stepX=canStepTo(p.x+delta.x,p.z,footY);
   if(stepX){nextY=stepX.y;currentFloor=stepX.floor;}else{delta.x=0;}
   const stepZ=canStepTo(p.x+delta.x,p.z+delta.z,nextY);
   if(stepZ){nextY=stepZ.y;currentFloor=stepZ.floor;}else{delta.z=0;}
   delta.y=(nextY+.13)-p.y;
   p.add(delta);camera.position.add(delta);orbit.target.add(delta);phase+=dt*11;
 }
 legs.forEach((leg,i)=>leg.rotation.x=(x||z)?Math.sin(phase+i*Math.PI)*.52:0);
 const p=avatar.position;
 const inside=p.z<0 && p.z>-buildingDepth && Math.abs(p.x)<buildingWidth/2;
 indoorView.update(inside,p,camera.aspect);
 if(inside===orbit.enabled){
   orbit.enabled=!inside;
   avatar.visible=!inside;
   cameraHint.textContent=inside?'Drag to look around':'Drag to orbit';
 }
 const view=inside?indoorView.camera:camera;
 updateCats(time,dt);
 updateScenery(time,dt,view,inside);
 renderer.render(scene,view);
 if(inside)bubble.hidden=true; else positionBubble(view,time);
});








setupStudentLogin(()=>{
  keys.clear();
  axis.set(0,0);
  messages.replaceChildren();
  chatInput.value='';
  bubbleUntil=0;
  bubble.hidden=true;
  document.querySelector('#tips').hidden=true;
  reset();
});
