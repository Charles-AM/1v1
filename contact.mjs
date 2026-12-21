import {Vector3,Quaternion} from 'three';

// Work in the fighter's unmirrored frame, before camera zoom and screen offsets.
// The bend plane follows the original motion. No bone lengths are changed.
const root=new Vector3(),joint=new Vector3(),tip=new Vector3(),target=new Vector3();
const hinge=new Vector3(),axis=new Vector3(),pole=new Vector3(),bend=new Vector3(),from=new Vector3(),to=new Vector3();
const rotation=new Quaternion(),world=new Quaternion(),parent=new Quaternion(),endRotation=new Quaternion();
function aim(bone,child,goal){
  bone.getWorldPosition(from);
  to.subVectors(goal,from).normalize();
  child.getWorldPosition(bend);
  from.subVectors(bend,from).normalize();
  rotation.setFromUnitVectors(from,to);
  bone.getWorldQuaternion(world);
  bone.parent.getWorldQuaternion(parent);
  bone.quaternion.copy(parent.invert()).multiply(rotation).multiply(world).normalize();
}

export function fitStrike(top,mid,end,stop,leg,weight){
  end.getWorldPosition(tip);
  if(tip.x<=stop||weight<=0)return;
  top.getWorldPosition(root);
  mid.getWorldPosition(joint);
  end.getWorldQuaternion(endRotation);
  const a=root.distanceTo(joint),b=joint.distanceTo(tip);
  target.copy(tip);
  target.x+=(stop-tip.x)*weight;
  axis.subVectors(target,root);
  const d=Math.max(Math.abs(a-b)+1e-5,Math.min(a+b-1e-5,axis.length()));
  if(axis.lengthSq()<1e-10)return;
  axis.normalize();
  target.copy(root).addScaledVector(axis,d);
  // Preserve the elbow/knee direction even when the original limb is nearly straight.
  from.subVectors(tip,root).normalize();
  pole.subVectors(joint,root);
  pole.addScaledVector(from,-pole.dot(from));
  const sign=leg?1:-1;
  if(pole.lengthSq()<.0004||pole.y*sign<0)pole.set(0,sign,0);
  // Let a compressed kick fold partly toward the camera, clear of the chest.
  if(leg){
    pole.normalize();
    const compression=Math.max(0,1-d/(a+b));
    pole.z+=Math.sign(pole.z||1)*compression*1.5;
  }
  pole.addScaledVector(axis,-pole.dot(axis));
  if(pole.lengthSq()<1e-8)pole.set(0,0,1);
  pole.normalize();
  const along=(a*a-b*b+d*d)/(2*d);
  hinge.copy(root).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
  aim(top,mid,hinge);
  aim(mid,end,target);
  mid.getWorldQuaternion(parent);
  end.quaternion.copy(parent.invert()).multiply(endRotation).normalize();
}

// Two-link walking IK. Use an explicit forward knee pole so a nearly
// straight support leg cannot flip as the other foot swings through.
export function plantFoot(limb,x,y,z,pitch,weight){
  const {thigh,shin,foot}=limb;
  thigh.getWorldPosition(root);
  shin.getWorldPosition(joint);
  foot.getWorldPosition(tip);
  foot.getWorldQuaternion(endRotation);
  const a=root.distanceTo(joint),b=joint.distanceTo(tip);
  target.set(x,y,z).lerp(tip,1-weight);
  axis.subVectors(target,root);
  const d=Math.min(a+b-.0005,Math.max(Math.abs(a-b)+.0005,axis.length()));
  axis.normalize();
  target.copy(root).addScaledVector(axis,d);
  pole.set(1,0,limb.front?-.22:.34);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const along=(a*a-b*b+d*d)/(2*d);
  hinge.copy(root).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
  aim(thigh,shin,hinge);
  aim(shin,foot,target);
  shin.getWorldQuaternion(parent);
  foot.quaternion.copy(parent.invert()).multiply(endRotation);
  foot.rotateX(pitch*weight);
}

// Stabilize the support ankle in arena space while a kick connects. Preserve
// the knee bend and allow a pivot about the foot. The anchor belongs to one
// displayed attack, never to the opponent or the camera.
export function supportLock(){
  let attack,anchor;
  return (p,ankleX)=>{
    const a=p.attack;
    if(!p.unarmed||!a?.kickGap||p.y||p.stun||a.form==='flying'||a.key==='ult'){
      attack=null;return 0;
    }
    const age=a.t-a.m.wind;
    if(age<0){attack=null;return 0;}
    const foot=p.x+p.face*ankleX;
    if(attack!==a){attack=a;anchor=foot;return 0;}
    const u=Math.max(0,Math.min(1,(age-a.m.active)/(a.m.recovery*.55)));
    const slip=(anchor-foot)*p.face;
    return Math.max(-18,Math.min(18,slip))*(1-u*u*(3-2*u));
  };
}

// A block folds the elbows and settles the weight. A deflection turns the
// lead forearm out. Both responses follow simulation time, including pauses.
export function guardResponse(p,t){
  if(!p.brace||!p.guarding||p.stun||p.attack)return null;
  const age=t-p.brace.tick,parry=p.brace.parry;
  if(age<0||age>=12)return null;
  const u=Math.max(0,(age-2)/10);
  const force=(.45+.55*Math.min(1,age/2))*(1-u*u*(3-2*u));
  return {force,parry,low:p.brace.level==='low'};
}
