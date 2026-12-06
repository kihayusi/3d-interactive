import * as T from 'three';

const round = new T.SphereGeometry(1, 12, 9);
const ear = new T.ConeGeometry(1, 1, 3);
const materials = new Map();

function shape(parent, geometry, color, position, scale) {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({color, roughness: .95}));
  const mesh = new T.Mesh(geometry, materials.get(color));
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeCat(scene, coat, markings, patchX, phase) {
  const cat = new T.Group();
  scene.add(cat);
  const torso = new T.Group();
  cat.add(torso);
  shape(torso, round, coat, [0, 0, 0], [.22, .22, .41]);
  const head = new T.Group();
  torso.add(head);
  shape(head, round, coat, [0, 0, 0], [.205, .19, .18]);
  for (const side of [-1, 1]) {
    const outer = shape(head, ear, coat, [side*.135, .17, -.025], [.095, .19, .08]);
    outer.rotation.z = -side*.18;
    shape(head, ear, 0xc69587, [side*.135, .17, .019], [.057, .12, .043]).rotation.z = outer.rotation.z;
    shape(head, round, 0xa7ad70, [side*.092, .027, .152], [.039,.028,.022]);
    shape(head, round, 0x272821, [side*.092, .027, .172], [.009,.023,.006]);
    shape(head, round, 0xefe3d0, [side*.047,-.049,.165], [.066,.048,.055]);
    shape(head, round, markings, [side*.065,.117,.111], [.022,.049,.022]);
  }
  shape(head, round, 0x835e58, [0,-.026,.209], [.032,.021,.017]);
  const legs = [];
  for (const front of [false,true]) for (const side of [-1,1]) {
    const leg = new T.Group();
    cat.add(leg);
    const width = front ? .065 : .099;
    shape(leg, round, coat, [0,-.105,0], [width,.15,width]);
    shape(leg, round, 0xe7daca, [0,-.222,.025], [.068,.048,.089]);
    legs.push({leg,front,side});
  }
  const tail = new T.Group();
  cat.add(tail);
  let joint = tail;
  for (let i=0; i<6; i++) {
    const section = new T.Group();
    section.position.z = i ? -.093 : 0;
    section.rotation.x = i<3 ? .32 : -.21;
    joint.add(section);
    shape(section, round, i%3===2 ? markings : coat, [0,0,-.047], [.055-i*.003,.055-i*.003,.084]);
    joint = section;
  }
  cat.position.y = .113;
  let travel = phase;
  let sit = phase === 0 ? 1 : 0;
  return function update(seconds, dt, seated) {
    sit = T.MathUtils.damp(sit, seated ? 1 : 0, 4, dt);
    const sniff = T.MathUtils.smoothstep(Math.sin(seconds*.78+phase), .26, .83);
    travel += dt*.29*(1-sit)*(1-sniff);
    cat.position.x = patchX + 2.35*Math.sin(travel);
    cat.position.z = 9.5 + 1.3*Math.cos(travel);
    cat.rotation.y = Math.atan2(2.35*Math.cos(travel), -1.3*Math.sin(travel));
    torso.position.y = .394 - .058*sit + .006*Math.sin(seconds*3+phase);
    torso.rotation.x = -.74*sit;
    head.position.set(0, .105 + .034*sit - .125*sniff*(1-sit), .334);
    head.rotation.x = .65*sit + (1-sit)*(.14+.6*sniff);
    head.rotation.y = (.14+.17*sniff)*Math.sin(seconds*1.7+phase);
    for (const {leg,front,side} of legs) {
      const step = Math.sin(travel*29 + (front ? Math.PI : 0))*side*(1-sit)*(1-sniff);
      leg.position.set(side*.13,.268-.087*sit*Number(!front)+.026*Math.max(0,step),front?.215:-.235+.08*sit);
      leg.rotation.x = .48*step + (front ? 0 : -.83*sit);
    }
    tail.position.set(0,.38-.18*sit,-.32);
    tail.rotation.set(.35-.65*sit,.78*sit+.22*Math.sin(seconds*2+phase),0);
  };
}

export function createCampusCats(scene) {
  const cats = [makeCat(scene,0xc88b54,0x855535,-5,0), makeCat(scene,0x85847f,0x505252,5,2.4)];
  let start;
  return function updateCats(time,dt) {
    start ??= time;
    const seconds = (time-start)/1000;
    const seatedIndex = Math.floor(seconds/60)%2;
    cats.forEach((update,index)=>update(seconds,dt,index===seatedIndex));
  };
}
