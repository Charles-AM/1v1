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
  const contact=a.m.wind+1,peak=take.impact,span=take.frames.length-1-peak;
  const kick=!!a.kickGap||['front','roundhouse','sweep','flying'].includes(a.form);
  const front=a.form==='front';
  if(a.t<=contact){
    const u=Math.max(0,Math.min(1,a.t/contact));
    // Front kick chambers early; turning kicks accelerate through the pivot.
    const travel=front?(u<.7?.8*u/.7:.8+.2*(u-.7)/.3):kick?smooth(u):u;
    return {frame:peak*travel,weight:smooth(u/(front?.18:kick?.28:.58))};
  }
  // Keep the front kick extended during the active window, then re-chamber.
  const hold=front?Math.max(0,a.m.active-1):0;
  const tail=Math.max(0,Math.min(1,(a.t-contact-hold)/Math.max(1,a.m.total-contact-hold)));
  const upper=a.form==='uppercut';
  return {frame:peak+span*Math.min(1,tail*(upper?1.25:kick?.82:1)),
    weight:1-smooth((tail-(upper?.27:kick?.4:.48))/(upper?.73:kick?.6:.52))};
}

// Optional new takes use the same bone order and local rotations as the original
// private motion file. Older assets still work with procedural fallbacks.
export function miroTake(clip,a){
  if(!a)return null;
  if(a.form==='jab'||(!a.form&&a.key==='light'&&a.follow%2===0))return 'jab';
  if(a.key==='ult')return 'uppercut';
  if(a.key==='skill')return clip.ironRush?'ironRush':'cross';
  if(a.form==='riposte'&&!clip.riposte)return 'cross';
  return a.form|| (a.key==='heavy'&&a.m?'front':null);
}
const fullLeg=new Set(['front','roundhouse','sweep','flying']);
export function miroMotion(clip,bones,rest){
  const joints=clip.bones.map(name=>bones[name]);
  const idle=clip.idle,jab=clip.jab,period=idle.length-12;
  const q=new Quaternion(),next=new Quaternion(),punch=new Quaternion();
  const hipCorrection=new Quaternion(),stance=new Quaternion();
  const previous=joints.map(()=>new Quaternion()),from=joints.map(()=>new Quaternion());
  let lastPlayer,lastTick,lastAttack,lastMode,changed=-100,blend=0,lastSample=null;
  function reset(){
    for(const bone of joints)bone.quaternion.copy(rest.get(bone));
  }
  function apply(p,t,ko,won,portrait){
    if(portrait){lastPlayer=null;lastSample=null;return 0;}
    const a=p.attack,name=miroTake(clip,a),lead=name==='jab';
    const take=clip[name],walk=!a&&p.walk;
    const hurt=p.stun&&!p.roll&&!ko&&!won&&(
      ['uppercut','roundhouse'].includes(p.reaction)?clip.hurtUpper||clip.hurtHead:
      ['body','sweep'].includes(p.reaction)?clip.hurtBody||clip.hurtHead:clip.hurtHead);
    const guard=!a&&!p.stun&&!p.dash&&!p.duck&&!p.y&&p.guarding&&clip.guard;
    const active=!ko&&!won&&!p.roll&&!p.stun&&!p.dash&&!p.guarding&&!p.duck&&
      (!p.y||name==='flying')&&(lead||take?.frames||!a);
    const mode=ko||won?null:hurt?'hurt':guard?'guard':active?name||'idle':null;
    const enabled=!!mode;
    if(p!==lastPlayer||t<lastTick){
      blend=enabled?1:0;changed=-100;lastSample=null;
    }else{
      if((a!==lastAttack&&a?.follow||mode!==lastMode&&mode&& !a)&&blend>0){
        changed=t;previous.forEach((q,i)=>from[i].copy(q));
      }
      const amount=(t-lastTick)/(enabled?5:4);
      blend=enabled?Math.min(1,blend+amount):Math.max(0,blend-amount);
    }
    lastPlayer=p;lastTick=t;lastAttack=a;lastMode=mode;
    if(blend===0){lastSample=null;return 0;}
    const tick=t%period,wrap=smooth((tick-period+12)/12);
    let sample=null,frames=jab,motionName=mode;
    if(mode==='hurt'){
      frames=hurt.frames;
      const age=Math.max(0,p.stunMax-p.stun),u=Math.min(1,age/Math.max(1,p.stunMax));
      sample={frame:age<=4?hurt.impact*age/4:hurt.impact+(frames.length-1-hurt.impact)*Math.max(0,(u-.15)/.85),
        weight:1-smooth((u-.72)/.28)};
      if(hurt===clip.hurtUpper)motionName='hurtUpper';
    }else if(mode==='guard'){
      frames=guard.frames;
      // Settle on the raised guard rather than looping its entry animation.
      sample={frame:guard.impact+Math.sin(t*.075)*Math.min(3,guard.impact,frames.length-1-guard.impact),weight:1};
    }else if(active&&lead){sample=jabSample(clip,a);}
    else if(active&&take?.frames){frames=take.frames;sample=strikeSample(take,a);}
    if(enabled)lastSample={sample,frames,motionName};
    else if(lastSample)({sample,frames,motionName}=lastSample);
    const frame=sample?Math.max(0,Math.min(frames.length-1,Math.floor(sample.frame))):0;
    for(let i=0;i<joints.length;i++){
      const bone=joints[i],offset=4*i,leg=/Leg|Foot/.test(bone.name);
      q.fromArray(idle[tick+12],offset);
      if(wrap)q.slerp(next.fromArray(idle[tick-period+12],offset),wrap);
      if(i!==0&&!leg)q.slerp(next.fromArray(jab[0],offset),.56);
      if(sample){
        punch.fromArray(frames[frame],offset).slerp(next.fromArray(frames[Math.min(frame+1,frames.length-1)],offset),sample.frame-frame);
        // The sweep capture includes a distracting hand reach toward the floor.
        // Hold both arms in a compact guard while the hips and lead leg sweep.
        const keepGuard=(motionName==='sweep'&&/_(Shoulder|UpperArm|LowerArm|Hand)$/.test(bone.name))||
          (motionName==='uppercut'&&/J_Bip_R_(Shoulder|UpperArm|LowerArm|Hand)/.test(bone.name));
        if(!keepGuard)q.slerp(punch,sample.weight);
      }
      if(i===0||leg){
        // Preserve the full turning/chamber motion for kicks. For punches
        // keep the base stable and pass the remaining hip twist to the spine.
        const transfer=fullLeg.has(motionName)?1:motionName==='uppercut'?.74:
          motionName==='guard'?.62:motionName==='hurtUpper'?.7:motionName==='hurt'?.45:
          motionName==='idle'?.9:motionName==='lunge'||motionName==='ironRush'?.45:.12;
        stance.fromArray(jab[0],offset).slerp(q,.12+(transfer-.12)*(sample?.weight??1));
        if(i===0)hipCorrection.copy(stance).invert().multiply(q);
        q.copy(stance);
      }else if(i===1)q.premultiply(hipCorrection);
      if(t-changed<4)q.slerp(from[i],1-smooth((t-changed+1)/5));
      bone.quaternion.slerp(q,smooth(blend)*(walk&&leg?0:1)).normalize();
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
