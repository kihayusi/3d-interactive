import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const periods = {
  morning: { sky: 0x92c9e7, horizon: 0xffe5c7, light: 0xffdda7, direction: [-53,34,28], power: 2.25, ambient: 1.7 },
  afternoon: { sky: 0x69aedb, horizon: 0xe3f0e9, light: 0xffefcc, direction: [35,64,38], power: 2.6, ambient: 1.85 },
  night: { sky: 0x152747, horizon: 0x495972, light: 0xa6c9ff, direction: [-26,43,38], power: .85, ambient: .84 }
};

export function createScenery(scene, sun, ambient, settings, roofTop, roofHalfWidth) {
  const skyMaterial = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { zenith: {value:new T.Color()}, horizon: {value:new T.Color()}, stars: {value:0} },
    vertexShader: `
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 zenith,horizon;
      uniform float stars;
      void main(){
        vec3 d=normalize(direction);
        vec3 color=mix(horizon,zenith,smoothstep(-.6,.65,d.y));
        vec3 cell=floor(d*165.);
        float seed=fract(sin(dot(cell,vec3(13.7,37.1,71.3)))*43758.5);
        float point=1.-smoothstep(.08,.34,length(fract(d*165.)-.5));
        color+=vec3(.7,.79,.92)*point*step(.978,seed)*stars*smoothstep(-.5,.15,d.y);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const sky=new T.Mesh(new T.SphereGeometry(1,32,16),skyMaterial);
  sky.renderOrder=-10;
  scene.add(sky);

  const count=1050;
  const drops=new Float32Array(count*6);
  for(let i=0;i<drops.length;i+=6){
    drops[i]=Math.random()*84-42;
    drops[i+1]=Math.random()*45;
    drops[i+2]=Math.random()*72-44;
  }
  const rainGeometry=new T.BufferGeometry();
  rainGeometry.setAttribute('position',new T.BufferAttribute(drops,3).setUsage(T.DynamicDrawUsage));
  const rain=new T.LineSegments(rainGeometry,new T.LineBasicMaterial({color:0xd8e9f6,transparent:true,opacity:.52,depthWrite:false}));
  rain.frustumCulled=false;
  scene.add(rain);

  // Bake the swallow's plumage into shared geometry so each body draws once.
  const plumage=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92});
  function tint(geometry,hex){
    const color=new T.Color(hex), colors=[];
    for(let i=0;i<geometry.attributes.position.count;i++)colors.push(color.r,color.g,color.b);
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    return geometry;
  }
  function oval(x,y,z,w,h,d,color){
    const geometry=new T.SphereGeometry(1,12,8);
    geometry.scale(w,h,d).translate(x,y,z);
    return tint(geometry,color);
  }
  const bill=new T.ConeGeometry(.065,.16,8).rotateX(Math.PI/2).translate(0,.09,.51);
  const bodyParts=[
    oval(0,0,0,.16,.155,.39,0x364857),
    oval(0,-.06,.05,.146,.12,.30,0xe4d8c1),
    oval(0,.08,.30,.135,.133,.16,0x344653),
    oval(0,.027,.36,.114,.081,.108,0xb87754),
    tint(bill,0x302c29)
  ];
  for(const side of [-1,1]){
    bodyParts.push(oval(side*.112,.108,.369,.023,.025,.021,0x181c20));
    const streamer=oval(0,0,0,.072,.027,.31,0x384753);
    streamer.rotateY(-side*.34).translate(side*.09,0,-.46);
    bodyParts.push(streamer);
  }
  const body=mergeGeometries(bodyParts);
  bodyParts.forEach(part=>part.dispose());

  // The raised leading edge and swept primaries stay readable from below.
  function wingStrip(sections,color){
    const vertices=[], indices=[];
    for(const [span,rise,front,back] of sections){
      const n=vertices.length/3;
      vertices.push(span,rise,front, span,rise+.025,front*.6+back*.4, span,rise-.025,back);
      if(n)indices.push(n-3,n,n-2, n-2,n,n+1, n-2,n+1,n-1, n-1,n+1,n+2);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return tint(geometry,color);
  }
  const innerWing=wingStrip([[0,0,.19,-.18],[.34,.035,.23,-.20],[.59,.065,.12,-.22]],0x556875);
  const outerWing=wingStrip([[0,0,.12,-.22],[.28,-.015,-.02,-.27],[.57,-.05,-.31,-.33]],0x34434e);
  // Each bird has its own patch of sky, orbit size and angular velocity.
  const routes=[
    [-32,-20,7,5,18,.17], [-12,-31,9,4,23,-.13], [12,-29,8,5,19,.19],
    [34,-16,6,8,21,-.16], [28,6,7,6,17,.21], [1,12,10,5,22,-.14],
    [-25,7,8,5,20,.18]
  ];
  const birds=routes.map(([x,z,rx,rz,y,speed],i)=>{
    const bird=new T.Group();
    bird.add(new T.Mesh(body,plumage));
    bird.rotation.order='YXZ';
    const wings=[-1,1].map(side=>{
      const shoulder=new T.Group();
      shoulder.position.set(side*.09,.035,0);
      shoulder.scale.x=side;
      shoulder.add(new T.Mesh(innerWing,plumage));
      const tip=new T.Mesh(outerWing,plumage);
      tip.position.set(.59,.065,0);
      shoulder.add(tip);
      bird.add(shoulder);
      return {shoulder,tip,side};
    });
    scene.add(bird);
    bird.scale.setScalar(.7+i%3*.12);
    return {bird,wings,x,z,rx,rz,y,speed};
  });

  let current='';
  return function update(time,dt,camera,indoors){
    const {period, rain:wet}=settings;
    const key=period+wet;
    if(key!==current){
      current=key;
      const p=periods[period];
      const grey=new T.Color(period==='night'?0x313c50:0x81939e);
      skyMaterial.uniforms.zenith.value.setHex(p.sky).lerp(grey,wet?.83:0);
      skyMaterial.uniforms.horizon.value.setHex(p.horizon).lerp(grey,wet?.72:0);
      skyMaterial.uniforms.stars.value=period==='night'&&!wet?1:0;
      scene.fog.color.copy(skyMaterial.uniforms.horizon.value);
      scene.fog.density=wet?.011:.0045;
      sun.position.fromArray(p.direction);
      sun.intensity=p.power*(wet?.43:1);
      sun.color.setHex(p.light);
      ambient.color.copy(skyMaterial.uniforms.horizon.value);
      ambient.intensity=p.ambient;
    }
    sky.position.copy(camera.position);
    sky.scale.setScalar(camera.far*.91);
    rain.visible=wet&&!indoors;
    if(rain.visible){
      for(let i=0;i<drops.length;i+=6){
        const roof=Math.abs(drops[i])<roofHalfWidth && drops[i+2]>-24.3 && drops[i+2]<.75;
        const bottom=roof?roofTop:0;
        let height=drops[i+1]-dt*22;
        if(height<=bottom)height=bottom+(height-bottom)%(45-bottom)+45-bottom;
        drops[i+1]=height;
        drops[i+3]=drops[i]+.08;
        drops[i+4]=height+.64;
        drops[i+5]=drops[i+2];
      }
      rainGeometry.attributes.position.needsUpdate=true;
    }
    birds.forEach(({bird,wings,x,z,rx,rz,y,speed},i)=>{
      const phase=time*.001*speed+i*2.4;
      bird.position.set(x+rx*Math.sin(phase),y+Math.sin(phase*2+i)*.85,z+rz*Math.cos(phase));
      bird.rotation.y=Math.atan2(speed*rx*Math.cos(phase),-speed*rz*Math.sin(phase));
      const beat=time*(.023+i*.0011)+i;
      const effort=T.MathUtils.smoothstep(Math.sin(time*.0017+i*2),-.35,.55);
      bird.rotation.z=speed*.82;
      bird.rotation.x=-.055*Math.cos(phase*2+i);
      for(const {shoulder,tip,side} of wings){
        shoulder.rotation.z=side*(.08+effort*.72*Math.sin(beat));
        tip.rotation.z=-.09+effort*.32*Math.sin(beat-.95);
        tip.rotation.y=.03+effort*.19*(1+Math.cos(beat));
      }
    });
  };
}

