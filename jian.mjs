import {Quaternion,Vector3} from 'three';

const up=new Vector3(0,1,0);
const forward=new Vector3(0,0,1);
const across=new Vector3(1,0,0);
const aim=new Vector3(),direction=new Vector3(),world=new Quaternion(),correction=new Quaternion();

// The capture turns back early on a sweep. Match the chest to the blade's
// timeline after sampling the clip, retaining its pitch and shoulder motion.
export function turnIntoCut(spine,chest,head,turn,spin){
  const heading=bone=>{
    direction.copy(forward).applyQuaternion(bone.getWorldQuaternion(world));
    return Math.atan2(direction.x,direction.z);
  };
  // The pelvis only rotates around the vertical axis.
  spine.quaternion.premultiply(correction.setFromAxisAngle(up,.70+turn-(spin?.chest??0)-heading(chest)));
  // Keep sight of the opponent even as the captured torso leans forward.
  // Retain a little of the nod. Aim in parent space to preserve head roll.
  const yaw=1.18+.27*turn-(spin?.gaze??0);
  direction.copy(forward).applyQuaternion(head.getWorldQuaternion(world));
  const pitch=-.09+.18*(direction.y+.11);
  aim.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  head.parent.getWorldQuaternion(world).invert();
  head.quaternion.premultiply(correction.setFromUnitVectors(direction.applyQuaternion(world),aim.applyQuaternion(world)));
}

// Nari's right hand has fingers along -X, thumb toward +Z. The hilt runs
// diagonally across the curled fingers from the little finger to the index.
const palm=new Vector3(-.054,-.019,-.004);
const rake=.45;
const edgeOffset=.66;
const socket=new Quaternion().setFromAxisAngle(up,-Math.PI/2-rake)
  .multiply(new Quaternion().setFromAxisAngle(across,-Math.PI/2-edgeOffset));
const inverse=socket.clone().invert();
const neutral=new Quaternion(),twist=new Quaternion(),handWorld=new Quaternion(),offset=new Vector3();

export function wrapFingers(bone){
  for(const [finger,curls] of Object.entries({
    Index:[.85,1.26,1.04],Middle:[1.03,1.27,1.12],
    Ring:[1.19,1.23,1.08],Little:[1.31,1.22,1.05]
  })){
    curls.forEach((curl,i)=>bone(finger+(i+1),'R').rotateZ(curl));
  }
  bone('Thumb1','R').rotation.set(.25,.47,.56,'YZX');
  bone('Thumb2','R').rotation.set(0,-.81,0);
  bone('Thumb3','R').rotation.set(0,-.67,0);
}

// Orient the hand around the requested cutting plane. Transfer axial twist
// to the forearm so the wrist bends without winding up the cuff.
export function seatJian(hand,weapon){
  const elbow=hand.parent;
  // Bank the edge toward the forearm. Bias the roll near full extension,
  // where the projected arm direction alone would flip through 180 degrees.
  const preferred=1+weapon.rotation.x*.5;
  weapon.rotation.x=0;
  elbow.getWorldQuaternion(world);
  direction.set(-1,0,0).applyQuaternion(world).applyQuaternion(correction.copy(weapon.quaternion).invert());
  weapon.rotation.x=preferred-edgeOffset+.93*(direction.y*Math.sin(preferred)-direction.z*Math.cos(preferred));
  handWorld.copy(weapon.quaternion).multiply(inverse);
  hand.quaternion.copy(world).invert().multiply(handWorld);
  twist.set(hand.quaternion.x,0,0,hand.quaternion.w).normalize();
  elbow.quaternion.multiply(twist);
  hand.quaternion.premultiply(correction.copy(twist).invert());
  // In a corner, let the edge yield before forcing the wrist past its limit.
  const bend=neutral.angleTo(hand.quaternion);
  if(bend>.96)hand.quaternion.slerp(neutral,1-.96/bend);
  weapon.quaternion.copy(world).multiply(twist).multiply(hand.quaternion).multiply(socket);
  weapon.position.copy(hand.localToWorld(offset.copy(palm)));
}
