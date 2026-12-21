// Pose targets in radians in Yuzo's unmirrored joint frame. Use a bent
// support knee and move the free arm opposite the striking leg for balance.
const mix=(x,y,t)=>x+(y-x)*t;
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const kicks={
  // striking leg, chamber angle, hip lift at impact, knee bend, trunk lean
  shin:      [0,1.07,1.05,.08,-.16],
  fade:      [0,1.51,1.60,.08,-.55],
  crescent:  [1,1.74,2.09,.08,-.37],
  axe:       [1,2.43,1.80,.08,-.29],
  skill:     [0,1.21,2.12,.07,-.46],
  ult:       [1,1.62,1.73,.08,-.61]
};
// Unconstrained ankle reach measured on Yuzo's rig at 273 px standing
// height, rounded up. Leave space for the foot before contact IK runs.
const reach={shin:126,fade:153,crescent:128,axe:141,skill:139,ult:142};
export function lotusStance(a,distance,guarding){
  const {t,m}=a;
  const space=reach[a.form||a.key]+21+((a.blocked??guarding)?44:24);
  const shift=Math.max(0,Math.min(88,space-distance));
  const plant=ease(t/(m.wind*.60));
  const release=ease((t-m.wind-m.active-m.recovery*.24)/(m.recovery*.68));
  return shift*plant*(1-release);
}

export function lotusPose(a){
  const move=a.form||a.key,{t,m}=a;
  const u=t/(m.wind+1);
  const recovery=(t-m.wind-m.active)/m.recovery;
  const weight=ease(u/.52)*(1-ease((recovery-.22)/.78));
  const release=move==='ult'?.74:.48;
  const drive=ease((u-release)/(1-release))*(1-ease(recovery/.52));
  const finish=ease((t-m.wind-1)/(m.active+2))*(1-ease(recovery/.77));
  // On a cancel the previous limb first comes home, even on a rapid tap.
  const prev=a.previousLotus&&t<6?lotusPose(a.previousLotus):null;
  const kick=kicks[move];
  const twin=move==='palms',axe=move==='axe',crescent=move==='crescent';
  const spin=move==='ult'?ease((u-.06)/.9):0;
  const turn=spin*2*Math.PI;
  const coil=weight-drive;
  const hip=kick?(kick[0]===0?-.32:.42)*weight:twin?.39*drive:-.22*drive;
  const lean=kick?kick[4]*drive+(move==='skill'?.39:.12)*coil:(twin?.4:.27)*drive-.08*coil;
  const shoulders=kick?-.32*hip:twin?.49*drive-.25*coil:-.29*drive+.44*coil;
  // Lead with the head through the turn, then spot the rival again.
  const body={hip,lean,shoulders,turn,look:.61*Math.sin(2*Math.PI*spin)-hip*.55-shoulders*.68};
  const limbs=[0,1].map(i=>{
    const front=i===0,sign=front?1:-1;
    let pitch=front?1.03:.38,bend=front?.92:1.88,yaw=front?.13:.81;
    let spread=front?.23:.31;
    let lift=front?.56:.01,knee=front?.59:.46;
    let legYaw=front?.09:-.19,splay=sign*.15,ankle=0;
    if(kick){
      const active=i===kick[0];
      const sweepBack=move==='ult'?-1.29:move==='shin'?-.27:-.85;
      pitch=mix(pitch,active?sweepBack:front?.81:.5,drive);
      bend=mix(bend,active?.58:1.53,drive);
      spread+=active?.34*drive:.08*coil;
      if(active){
        const chamber=axe?mix(1.28,kick[1],ease((u-.27)/.38)):kick[1];
        const extend=axe?ease((u-.65)/.35)*(1-ease(recovery/.5)):drive;
        // Raise the thigh before snapping the shin out. Retract in reverse
        // order to keep the ankle close to its final horizontal reach.
        const liftPhase=move==='skill'||crescent?extend+2.1*extend*(1-extend):extend;
        lift=mix(lift,mix(chamber,kick[2],liftPhase),weight);
        const fold=axe?mix(1.74,.31,ease((u-.31)/.34))+.95*ease(recovery/.4):1.91;
        knee=mix(knee,mix(fold,kick[3],extend),weight);
        const arc=crescent?.62*(ease((u-.35)/.65)-1+finish):0;
        legYaw=mix(legYaw,Math.PI/2-1.02-hip+arc,weight);
        splay*=1-weight;
        ankle=(move==='fade'?-.18:axe?-.38:-.62)*drive;
      }else{
        lift=mix(lift,.22+.26*coil,weight);
        knee=mix(knee,.32+.56*coil,weight);
        legYaw+=weight*(front?.54:-.17);
        splay*=1-.64*weight;
        if(move==='ult'){
          const tuck=ease((t-m.wind+10)/7)*(1-ease((t-m.wind-2)/8));
          lift=mix(lift,.68,tuck);
          knee=mix(knee,1.96,tuck);
        }
      }
    }else{
      if(front||twin){
        pitch=mix(mix(pitch,-.1,coil),1.68+(front?.08:-.09),drive);
        bend=mix(mix(bend,1.87,coil),.16,drive);
        yaw=mix(yaw,.87-hip-shoulders,drive);
        spread=mix(spread,.03,drive);
      }else{
        pitch-=.54*drive;bend+=.38*drive;
      }
      lift+=drive*(front?.5:-.62);
      knee+=drive*(front?.68:-.19);
    }
    return {pitch,bend,yaw,spread,lift,knee,legYaw,splay,ankle};
  });
  if(prev){
    const blend=ease(t/6);
    for(const k in body)body[k]=mix(prev.body[k],body[k],blend);
    limbs.forEach((limb,i)=>{for(const k in limb)limb[k]=mix(prev.limbs[i][k],limb[k],blend);});
  }
  return {body,limbs,leg:kick?.[0],twin,drive};
}
