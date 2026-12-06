import * as T from 'three';

export function setupWardrobe(avatar, materials, stopWalking){
  const dialog=document.querySelector('#wardrobe');
  const form=dialog.querySelector('form');
  const portrait=document.querySelector('#portrait');
  const storageKey='bcc-ano.avatar.v1';
  const fields=[...form.querySelectorAll('[name]')];
  let saved={};
  try{saved=JSON.parse(localStorage.getItem(storageKey))??{};}catch{}
  for(const field of fields){
    const value=saved[field.name];
    const valid=field.type==='color' ? /^#[0-9a-f]{6}$/i.test(value) : [...field.options].some(o=>o.value===value);
    if(valid)field.value=value;
  }

  const studio=new T.Scene();
  studio.background=new T.Color(0xdce8db);
  const model=avatar.clone();
  model.position.set(0,0,0);
  model.rotation.set(0,.22,0);
  studio.add(model,new T.HemisphereLight(0xfff9ed,0xccd6be,2));
  const light=new T.DirectionalLight(0xfff5db,2);
  light.position.set(-3,5,4);
  studio.add(light);
  const camera=new T.OrthographicCamera(-1,1,1.3,-1.3,.1,20);
  camera.position.set(0,1.36,5);
  camera.lookAt(0,1.1,0);
  let renderer;
  function draw(){
    if(!dialog.open || !renderer)return;
    const w=portrait.clientWidth,h=portrait.clientHeight;
    if(!w || !h)return;
    camera.left=-1.3*w/h;
    camera.right=-camera.left;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    renderer.render(studio,camera);
  }
  function apply(){
    for(const [slot,material] of Object.entries(materials))material.color.set(form.elements[slot].value);
    for(const character of [avatar,model]){
      character.getObjectByName('bob').visible=form.elements.style.value==='bob';
      character.getObjectByName('bun').visible=form.elements.style.value==='bun';
      character.traverse(part=>{
        if(part.name==='longSleeve')part.visible=form.elements.sleeves.value==='long';
      });
    }
    draw();
  }
  apply();
  form.addEventListener('input',()=>{
    apply();
    try{localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(new FormData(form))));}catch{}
  });
  document.querySelector('#edit-avatar').addEventListener('click',()=>{
    stopWalking();
    dialog.showModal();
    if(!renderer){
      renderer=new T.WebGLRenderer({antialias:true});
      renderer.setPixelRatio(Math.min(devicePixelRatio,2));
      portrait.append(renderer.domElement);
    }
    draw();
  });
  new ResizeObserver(draw).observe(portrait);
}
