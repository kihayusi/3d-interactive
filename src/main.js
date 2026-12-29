import { createIndoorView } from './campus/indoor-view.js';
import { buildFirstFloor } from './campus/first-floor.js';
import { buildUpperFloors } from './campus/upper-floors.js';
import { findStairwell, resolveStairHeight } from './shared/stairs.js';
import { buildCampusCourts } from './campus/courts.js';
import { createCampusDirectory, findLocationByRoomCode } from './shared/campus-directory.js';
import { createDestinationGuide } from './features/destination-guide.js';
import { setupRoomFinder } from './rooms/room-finder.js';
import { setupCampusAI } from './features/campus-ai.js';
import { buildFrontEntrance } from './campus/front-entrance.js';
import {setupCampusPresence} from './features/campus-presence.js';
import {setupCampusChat} from './features/campus-chat.js';
import {setupWardrobe} from './features/wardrobe.js';
import { createAvatar } from './features/avatar-clothes.js';
import { createCampusCats } from './campus/cats.js';
import { createScenery } from './campus/scenery.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createStaticBatches } from './campus/static-batches.js';

// Start the directory request while the outdoor scene is being built.
const campusDataRequest = fetch('/api/public/campus', { signal: AbortSignal.timeout(5000) })
  .then(response => response.ok ? response.json() : null)
  .catch(() => null);

// Give the login form a paint before starting synchronous WebGL setup.
await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

let verifyStudentSession;
let framePending=false,sceneReady=false;
const world = document.querySelector('#world');
const renderer = new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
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
const exterior = createStaticBatches({ castShadow: true });
let modelTransform=null;
const cube=new T.BoxGeometry(), sphere=new T.SphereGeometry(1,16,12), foliage=new T.IcosahedronGeometry(1,0);
function part(geo,color,x,y,z,w,h,d){
  exterior.add(geo,color,x,y,z,w,h,d,{parentMatrix:modelTransform});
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

box(cream,0,.012,1.05,7.9,.05,2.1);
modelTransform=null;
{
  const sealTex=new T.TextureLoader().load('/bcc-logo.png',requestRender);
  sealTex.colorSpace=T.SRGBColorSpace;
  sealTex.anisotropy=renderer.capabilities.getMaxAnisotropy();
  const sealZ=1.79*(buildingDepth/8)+.06;
  const sealY=10.68*buildingVerticalScale;
  const sealBacking=new T.Mesh(
    new T.CylinderGeometry(.92,.92,.14,40),
    new T.MeshStandardMaterial({color:gold,roughness:.45,metalness:.25})
  );
  sealBacking.rotation.x=Math.PI/2;
  sealBacking.position.set(0,sealY,sealZ);
  sealBacking.castShadow=true;
  scene.add(sealBacking);
  const sealFace=new T.Mesh(
    new T.CircleGeometry(.86,40),
    new T.MeshStandardMaterial({map:sealTex,roughness:.55})
  );
  sealFace.position.set(0,sealY,sealZ+.085);
  scene.add(sealFace);
}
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
const campusData = await campusDataRequest;
const campusDirectory = Array.isArray(campusData?.locations) ? campusData.locations : createCampusDirectory(storeyHeight);
const rooms = new Map(campusDirectory.map(room => [room.id, room]));
const floors = [
  buildFirstFloor(scene,(x,z,w,d)=>registerFloorObstacle(0,x,z,w,d),storeyHeight,rooms),
  ...buildUpperFloors(scene,registerFloorObstacle,storeyHeight,rooms),
];
exterior.finish(scene);

const { avatar, legs, wardrobeMaterials } = createAvatar();
const followHeight=1.2;
avatar.position.set(0,.13,9.5);scene.add(avatar);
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
  orbit.target.set(0,.13+followHeight,9.5);
    const distance=Math.min(190,Math.max(74,118/aspect));
  camera.position.copy(orbit.target).addScaledVector(new T.Vector3(.45,.43,.81).normalize(),distance);
  orbit.update();
}
function resize(){camera.aspect=world.clientWidth/world.clientHeight;camera.updateProjectionMatrix();renderer.setSize(world.clientWidth,world.clientHeight,false);}
resize();reset();
window.addEventListener('resize',()=>{
  resize();
  requestRender();
});
renderer.domElement.addEventListener('webglcontextrestored',requestRender);
document.querySelector('#reset').onclick=reset;
document.querySelector('#help').onclick=()=>{const tips=document.querySelector('#tips');tips.hidden=!tips.hidden;};
const keys=new Set(), axis=new T.Vector2();
const wardrobe=setupWardrobe(avatar,wardrobeMaterials,()=>{keys.clear();axis.set(0,0);});
const chatInput=document.querySelector('#chat-input');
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
const campusChat=setupCampusChat({
  form:document.querySelector('#chat-form'),
  input:chatInput,
  messages:document.querySelector('#messages'),
  status:document.querySelector('#chat-status'),
  showSpeechBubble(message){
    bubble.textContent=message;
    bubbleUntil=performance.now()+Math.min(15000,4500+message.length*40);
  },
  verifySession:()=>verifyStudentSession(),
});
chatInput.addEventListener('keydown',event=>{
  if(event.key==='Escape')chatInput.blur();
  event.stopPropagation();
});
const movementKeys=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'];
window.addEventListener('keydown',e=>{if(world.inert || document.querySelector('dialog[open]'))return;const k=e.key?.toLowerCase();if(movementKeys.includes(k)){keys.add(k);e.preventDefault();}});
window.addEventListener('keyup',e=>keys.delete(e.key?.toLowerCase()));
window.addEventListener('blur',()=>{keys.clear();axis.set(0,0);});
const pad=document.querySelector('#pad');
function setPad(e){const r=pad.getBoundingClientRect();axis.set((e.clientX-r.left-r.width/2)/34,(e.clientY-r.top-r.height/2)/34).clampLength(0,1);pad.firstChild.style.transform='translate('+axis.x*27+'px,'+axis.y*27+'px)';}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);setPad(e);};
pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))setPad(e);};
pad.onlostpointercapture=()=>{axis.set(0,0);pad.firstChild.style.transform='';};
const forward=new T.Vector3(),right=new T.Vector3(),delta=new T.Vector3();
const indoorView=createIndoorView(renderer.domElement);
const destinationGuide=createDestinationGuide(scene,storeyHeight);
const campusNoticeEl=document.querySelector('#campus-notice');
const campusNoticeTitle=document.querySelector('#campus-notice-title');
const campusNoticeText=document.querySelector('#campus-notice-text');
document.querySelector('#campus-notice-close')?.addEventListener('click',()=>{
  if(campusNoticeEl)campusNoticeEl.hidden=true;
});
function travelToPlace(place){
  keys.clear();
  axis.set(0,0);
  currentFloor=place.floor;
  const targetY=place.floor*storeyHeight+.13;
  avatar.position.set(place.entry.x,targetY,place.entry.z);
  avatar.rotation.y=place.lookYaw??0;
  if(place.indoor){
    indoorView.setYaw(place.lookYaw??0);
    orbit.target.set(place.position.x,targetY+1.4,place.position.z);
    camera.position.set(place.entry.x,targetY+8,place.entry.z+14);
  }else{
    orbit.target.set(place.entry.x,targetY+followHeight,place.entry.z);
    const offset=new T.Vector3(14,16,22);
    camera.position.copy(orbit.target).add(offset);
    followSnap=true;
    orbit.update();
  }
}
const roomFinder=setupRoomFinder({
  directory:campusDirectory,
  guide:destinationGuide,
  getAvatarState:()=>({position:avatar.position,floor:currentFloor}),
  onTravel:travelToPlace,
  onStopWalking:()=>{keys.clear();axis.set(0,0);}
});
function isIndoors({x,z}){
  return z<0 && z>-buildingDepth && Math.abs(x)<buildingWidth/2;
}
function getAvatarContext(){
  const {x,y,z}=avatar.position;
  const inside=isIndoors(avatar.position);
  return {x,y,z,floor:inside?currentFloor:0,inside};
}
const campusPresence=setupCampusPresence(scene,()=>({
  ...getAvatarContext(), yaw:avatar.rotation.y, appearance:wardrobe.getAppearance(),
}),()=>verifyStudentSession(),campusChat.update);
const campusAI=setupCampusAI({
  directory:campusDirectory,
  getAvatarContext,
  getActiveDestination:()=>destinationGuide.getDestination(),
  onNavigate:place=>roomFinder.selectDestination(place),
  onTravel:travelToPlace,
  onStopWalking:()=>{keys.clear();axis.set(0,0);}
});
if (campusData?.aiConfig) campusAI.applyConfig(campusData.aiConfig);
const campusInfo = campusData?.campusInfo;
if (campusNoticeEl && campusInfo?.announcementEnabled && campusInfo.announcementText) {
  campusNoticeTitle.textContent = campusInfo.announcementTitle || 'Campus Notice';
  campusNoticeText.textContent = campusInfo.announcementText;
  campusNoticeEl.hidden = false;
}
let last=0,phase=0,lastAiPillUpdate=0;
// Outdoor camera follow: keep the orbit target locked onto the avatar.
const walkMaxDistance=42;
const followTarget=new T.Vector3(), followShift=new T.Vector3();
let followSnap=true;
// The login backdrop needs one frame, then only redraws on resize, resource
// load or session changes. A single pending frame also coalesces resize events.
function requestRender(){
  if(!sceneReady || framePending)return;
  framePending=true;
  requestAnimationFrame(renderFrame);
}
function renderFrame(time){
 framePending=false;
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
 const inside=isIndoors(p);
 indoorView.update(inside,p,camera.aspect);
 if(inside===orbit.enabled){
   orbit.enabled=!inside;
   avatar.visible=!inside;
   if(!inside)followSnap=true;
 }
 if(!inside){
   followTarget.set(p.x,p.y+followHeight,p.z);
   followShift.subVectors(followTarget,orbit.target).multiplyScalar(followSnap?1:1-Math.exp(-dt*10));
   orbit.target.add(followShift);camera.position.add(followShift);
   followSnap=false;
   // While walking, ease in from far overview distances so the character stays readable.
   if(x||z){
     const dist=camera.position.distanceTo(orbit.target);
     if(dist>walkMaxDistance){
       const next=dist+(walkMaxDistance-dist)*(1-Math.exp(-dt*2.5));
       camera.position.sub(orbit.target).multiplyScalar(next/dist).add(orbit.target);
     }
   }
   orbit.update();
 }
 const view=inside?indoorView.camera:camera;
 const navStatus=destinationGuide.update(time,dt,p,currentFloor,inside,view);
 roomFinder.updateHud(navStatus);
 if(campusAI.isOpen() && time-lastAiPillUpdate>900){
   lastAiPillUpdate=time;
   campusAI.refreshSpatialPill();
 }
 updateCats(time,dt);
 updateScenery(time,dt,view,inside);
 campusPresence.update(time,dt,p,currentFloor,inside);
 // Only the ground-floor entrance is open. Orbiting may put the camera
 // through the facade even when the avatar is still outdoors.
 const cameraInBuilding=isIndoors(view.position) && view.position.y<=roofTop;
 for(let i=0;i<floors.length;i++){
   // Keep the flights above and below visible through the open stairwells.
   floors[i].visible=inside ? Math.abs(currentFloor-i)<=1 : i===0 || cameraInBuilding;
 }
 renderer.render(scene,view);
 if(inside)bubble.hidden=true; else positionBubble(view,time);
 if(!world.inert)requestRender();
}
sceneReady=true;
requestRender();

export function resetCampus(){
  keys.clear();
  axis.set(0,0);
  bubbleUntil=0;
  bubble.hidden=true;
  document.querySelector('#tips').hidden=true;
  roomFinder.clearDestination();
  campusAI.close();
  campusAI.reset();
  reset();
}
export function selectRoom(roomCode){
  const match=findLocationByRoomCode(campusDirectory,roomCode);
  if(match)roomFinder.selectDestination(match);
  else roomFinder.open();
}
export function setStudent(student,verifySession){
  verifyStudentSession=verifySession;
  wardrobe.loadAppearance(student);
  campusChat.setStudent(student);
  campusPresence.setStudent(student);
  requestRender();
}
