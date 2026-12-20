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
