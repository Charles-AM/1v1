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

export function miroMotion(clip,bones,rest){
  const joints=clip.bones.map(name=>bones[name]);
  const idle=clip.idle,jab=clip.jab,period=idle.length-12;
  const q=new Quaternion(),next=new Quaternion(),punch=new Quaternion();
  const hipCorrection=new Quaternion(),stance=new Quaternion();
  let lastPlayer,lastTick,blend=0;
  function reset(){
    for(const bone of joints)bone.quaternion.copy(rest.get(bone));
  }
  function apply(p,t,ko,won,portrait){
    if(portrait){lastPlayer=null;return 0;}
    const a=p.attack;
    const lead=a?.key==='light'&&a.follow%2===0;
    const enabled=!ko&&!won&&!p.stun&&!p.dash&&!p.guarding&&!p.duck&&!p.y&&
      (lead||(!a&&!p.walk));
    if(p!==lastPlayer||t<lastTick)blend=enabled?1:0;
    else{
      const amount=(t-lastTick)/(enabled?5:4);
      blend=enabled?Math.min(1,blend+amount):Math.max(0,blend-amount);
    }
    lastPlayer=p;lastTick=t;
    if(blend===0)return 0;
    const tick=t%period,wrap=smooth((tick-period+12)/12);
    const sample=lead?jabSample(clip,a):null;
    const frame=sample?Math.floor(sample.frame):0;
    for(let i=0;i<joints.length;i++){
      const bone=joints[i],offset=4*i;
      q.fromArray(idle[tick+12],offset);
      if(wrap)q.slerp(next.fromArray(idle[tick-period+12],offset),wrap);
      // Open the guard toward the side camera and keep the rear hand visible.
      q.slerp(next.fromArray(jab[0],offset),.56);
      if(sample){
        punch.fromArray(jab[frame],offset).slerp(next.fromArray(jab[Math.min(frame+1,jab.length-1)],offset),sample.frame-frame);
        q.slerp(punch,sample.weight);
      }
      // The boxing clip steps nearly a meter while the game advances a few pixels.
      // Keep the opening stance under both clips and pass hip twist into the spine.
      if(i===0||/Leg|Foot/.test(bone.name)){
        stance.fromArray(jab[0],offset).slerp(q,.12);
        if(i===0)hipCorrection.copy(stance).invert().multiply(q);
        q.copy(stance);
      }else if(i===1){
        q.premultiply(hipCorrection);
      }
      bone.quaternion.slerp(q,smooth(blend)).normalize();
    }
    return smooth(blend);
  }
  return {reset,apply};
}
