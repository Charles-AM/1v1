import {Quaternion} from 'three';

function smooth(x){
  x=Math.max(0,Math.min(1,x));
  return x*x*(3-2*x);
}

// The simulation increments attack.t after resolving contact. Hold the extended
// fist through hit-stop, then blend out before the player regains control.
export function jabSample(clip,a){
  const contact=a.m.wind+1,end=contact+a.m.active-1;
  const start=Math.max(0,clip.impact-15);
  if(a.t<=contact){
    return {frame:start+(clip.impact-start)*a.t/contact,weight:smooth(a.t/(contact*.66))};
  }
  const retract=Math.min(1,Math.max(0,(a.t-end)/(a.m.total-end)));
  return {frame:Math.min(clip.jab.length-1,clip.impact+Math.min(2,a.t-contact)+retract*39),
    weight:1-smooth((retract-.32)/.68)};
}

// Stretch anticipation and recovery independently so the strike peaks exactly
// when the simulation checks contact. A held pose stays frozen during hit-stop.
export function strikeSample(take,a){
  const contact=a.m.wind+1,peak=take.impact;
  const span=take.frames.length-1-peak;
  if(a.t<=contact)return {frame:peak*a.t/contact,weight:smooth(a.t/(contact*.58))};
  const tail=(a.t-contact)/(a.m.total-contact);
  const travel=span*Math.min(1,tail*(a.form==='uppercut'?1.25:1));
  return {frame:peak+travel,weight:1-smooth((tail-(a.form==='uppercut'?.27:.48))/(a.form==='uppercut'?.73:.52))};
}

export function miroMotion(clip,bones,rest){
  const joints=clip.bones.map(name=>bones[name]);
  const idle=clip.idle,jab=clip.jab,period=idle.length-12;
  const q=new Quaternion(),next=new Quaternion(),punch=new Quaternion();
  const hipCorrection=new Quaternion(),stance=new Quaternion();
  const previous=joints.map(()=>new Quaternion()),from=joints.map(()=>new Quaternion());
  let lastPlayer,lastTick,lastAttack,changed=-100,blend=0;
  function reset(){
    for(const bone of joints)bone.quaternion.copy(rest.get(bone));
  }
  function apply(p,t,ko,won,portrait){
    if(portrait){lastPlayer=null;return 0;}
    const a=p.attack;
    const lead=a?.form==='jab'||(!a?.form&&a?.key==='light'&&a.follow%2===0);
    const motionName=a?.key==='ult'?'uppercut':a?.key==='skill'||a?.form==='riposte'?'cross':a?.form;
    const take=clip[motionName];
    const walk=!a&&p.walk;
    const enabled=!ko&&!won&&!p.stun&&!p.dash&&!p.guarding&&!p.duck&&!p.y&&
      (lead||take?.frames||!a);
    if(p!==lastPlayer||t<lastTick){
      blend=enabled?1:0;changed=-100;
    }
    else{
      if(a!==lastAttack&&a?.follow&&blend>0){
        changed=t;
        previous.forEach((q,i)=>from[i].copy(q));
      }
      const amount=(t-lastTick)/(enabled?5:4);
      blend=enabled?Math.min(1,blend+amount):Math.max(0,blend-amount);
    }
    lastPlayer=p;lastTick=t;lastAttack=a;
    if(blend===0)return 0;
    const tick=t%period,wrap=smooth((tick-period+12)/12);
    const sample=lead?jabSample(clip,a):take?.frames?strikeSample(take,a):null;
    const frames=take?.frames||jab;
    const frame=sample?Math.floor(sample.frame):0;
    for(let i=0;i<joints.length;i++){
      const bone=joints[i],offset=4*i;
      q.fromArray(idle[tick+12],offset);
      if(wrap)q.slerp(next.fromArray(idle[tick-period+12],offset),wrap);
      // Open the guard toward the side camera and keep the rear hand visible.
      q.slerp(next.fromArray(jab[0],offset),.56);
      if(sample){
        punch.fromArray(frames[frame],offset).slerp(next.fromArray(frames[Math.min(frame+1,frames.length-1)],offset),sample.frame-frame);
        const guard=motionName==='uppercut'&&/J_Bip_R_(Shoulder|UpperArm|LowerArm|Hand)/.test(bone.name);
        if(!guard)q.slerp(punch,sample.weight);
      }
      // The boxing clip steps nearly a meter while the game advances a few pixels.
      // Keep the opening stance under both clips and pass hip twist into the spine.
      const leg=/Leg|Foot/.test(bone.name);
      if(i===0||leg){
        const transfer=motionName==='roundhouse'?1:motionName==='uppercut'?.64:.12;
        stance.fromArray(jab[0],offset).slerp(q,.12+(transfer-.12)*(sample?.weight||0));
        if(i===0)hipCorrection.copy(stance).invert().multiply(q);
        q.copy(stance);
      }else if(i===1){
        q.premultiply(hipCorrection);
      }
      if(t-changed<4)q.slerp(from[i],1-smooth((t-changed+1)/5));
      bone.quaternion.slerp(q,smooth(blend)*(walk&&leg?.12:1)).normalize();
      previous[i].copy(bone.quaternion);
    }
    return smooth(blend);
  }
  return {reset,apply};
}

// Animation-only sword clips overlay the one-handed guard. The hips and legs
// stay planted. Transfer the recorded pelvis rotation to the spine instead.
export function swordMotion(clip,bones,rest){
  const joints=clip.bones.map(name=>bones[name]);
  const [hips,spine]=joints;
  const pose=new Quaternion(),next=new Quaternion(),turn=new Quaternion();
  function reset(){
    for(const b of joints)b.quaternion.copy(rest.get(b));
  }
  function layer(a,amount){
    const contact=a.cutImpact??a.m.wind+1;
    // Delay the captured rising cut until the wrist has cleared the low guard.
    const u=a.t/contact;
    const enter=a.key==='light'&&a.follow===1?smooth((u-.38)/.62):smooth(u/(a.key==='heavy'?.95:.64));
    if(a.previousCut&&enter<1)layer(a.previousCut,amount*(1-enter));
    // The opening and finishing thrusts use straight-line extension.
    // Never reintroduce the overhead strike from an older motion file.
    const key=a.key==='heavy'?'sweep':a.key==='light'&&a.follow===1?'cross':null;
    const take=key&&clip.cuts[key];
    if(!take)return;
    const tail=Math.max(0,(a.t-contact)/(a.m.total-contact));
    const weight=amount*enter*(1-smooth((tail-.28)/.72));
    if(!weight)return;
    const {impact,frames}=take;
    const at=a.t<=contact?impact*a.t/contact:impact+(frames.length-1-impact)*tail;
    const i=Math.floor(at),j=Math.min(i+1,frames.length-1);
    for(let k=0;k<joints.length;k++){
      const b=joints[k];
      pose.fromArray(frames[i],4*k).slerp(next.fromArray(frames[j],4*k),at-i);
      if(b===hips){
        turn.copy(hips.quaternion).invert().multiply(pose);
        continue;
      }
      if(b===spine)pose.premultiply(turn);
      // Retain some of the authored extension for close-range blade clearance.
      b.quaternion.slerp(pose,weight*(k<=3?.62:.88)).normalize();
    }
  }
  return {reset,apply(a){if(a)layer(a,1);}};
}
