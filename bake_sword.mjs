// Quaternius Universal Animation Library 2 (CC0), DEF rig edition.
// Read animation data only. Retarget world-space rotations between T poses.
import {readFileSync,writeFileSync} from 'node:fs';
import {AnimationMixer,AnimationClip,LoopOnce,Quaternion} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import assert from 'node:assert/strict';

const [vrm,glb,out]=process.argv.slice(2);
const target=readFileSync(vrm);
const {nodes}=JSON.parse(target.subarray(20,20+target.readUInt32LE(12)));
const parents=new Map(nodes.flatMap(n=>(n.children||[]).map(i=>[nodes[i],n])));
function bind(n){
  if(!n)return new Quaternion();
  return bind(parents.get(n)).multiply(new Quaternion(...(n.rotation||[0,0,0,1]))).normalize();
}
const source=readFileSync(glb);
const {scene,animations}=await new GLTFLoader().parseAsync(
  source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength),'');
const bones=['C_Hips','C_Spine','C_Chest','C_UpperChest','R_Shoulder','R_UpperArm','R_LowerArm','R_Hand']
  .map(n=>'J_Bip_'+n);
const names=['hips','spine.001','spine.002','spine.003','shoulder.R','upper_arm.R','forearm.R','hand.R'];
const joints=names.map(n=>scene.getObjectByName('DEF-'+n.replaceAll('.','')));
const targets=bones.map(name=>nodes.find(n=>n.name===name));
assert(joints.every(Boolean)&&targets.every(Boolean),'Expected the DEF animation rig and Nari VRM');
const offsets=joints.map((j,i)=>j.getWorldQuaternion(new Quaternion()).invert().multiply(bind(targets[i])));
const cuts={};
// Frames in the 30 Hz original. Isolate each swing and omit root movement.
// Stretch the fast transitions independently to suit the fighting game clock.
for(const [key,name,first,hit,last] of [
  ['down','Sword_Combo_A',18,24,32],
  ['cross','Sword_Combo_A',5.7,7.25,9.2],
  ['power','Sword_Slam',10,18,22]
]){
  const anim=AnimationClip.findByName(animations,name);
  assert(anim&&anim.duration>=last/30,'Missing sword take: '+name);
  const mixer=new AnimationMixer(scene);
  const action=mixer.clipAction(anim).setLoop(LoopOnce,1);
  action.clampWhenFinished=true;
  action.play();
  const impact=16,frames=[];
  for(let f=0;f<=32;f++){
    const at=f<=impact?first+(hit-first)*f/impact:hit+(last-hit)*(f-impact)/16;
    mixer.setTime(at/30);
    let parent=bind(parents.get(targets[0]));
    frames.push(joints.flatMap((joint,i)=>{
      const world=joint.getWorldQuaternion(new Quaternion()).multiply(offsets[i]);
      const local=parent.invert().multiply(world).normalize();
      parent=world;
      return local.toArray().map(v=>Number(v.toFixed(6)));
    }));
  }
  mixer.stopAllAction();
  cuts[key]={impact,frames};
  console.log(name,key,frames.length,'frames');
}
writeFileSync(out,JSON.stringify({bones,cuts}));
