import {Quaternion} from 'three';

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const {sin,cos,PI}=Math;

// Half-stride in stage pixels, toe lift, guard rhythm and shoulder travel.
// Nari glides, Miro boxes, Jizo takes small steps, Hikuto stays low,
// and Yuzo carries her weight a little higher on the balls of her feet.
const styles=[
  [55,12,.064,.075],[59,16,.105,.11],[45,10,.043,.045],
  [59,15,.087,.12],[54,19,.095,.095]
];

// A planted foot moves back exactly as far as the root travels. The other
// foot swings past it and slows before landing. Reversing direction retraces
// the stride, without swapping legs or resetting the phase.
export function stepArc(phase,length,clearance){
  const u=phase-Math.floor(phase);
  const swing=u<.5;
  const v=swing?u*2:2*u-1;
  return {
    x:length*(swing?2*ease(v)-v-.5:.5-v),
    y:swing?clearance*sin(PI*v)**2:0,
    pitch:swing?.23*sin(2*PI*v)*sin(PI*v):0
  };
}

export function footwork(id){
  const [length,clearance,rate,travel]=styles[id];
  let owner,last,x,face,phase,walk,guard,dash,duck,air,landing,lean,output,wasAir;
  return (p,t)=>{
    const reset=p!==owner||t<last||t-last>10||face!==p.face;
    if(!reset&&t===last)return output;
    if(reset){
      owner=p;face=p.face;x=p.x;phase=.25;
      walk=dash=lean=0;guard=+!!p.guarding;duck=p.duck||0;
      air=+!!p.y;wasAir=!!p.y;landing=-100;
    }
    const dt=reset?0:t-last;
    const delta=(p.x-x)*p.face;
    const moving=!!p.walk&&!p.y&&!p.attack&&!p.stun&&!p.dash&&!p.guarding&&!p.duck&&Math.abs(delta)>.001;
    if(moving)phase+=delta/(2*length);
    if(!p.y&&wasAir)landing=t;
    wasAir=!!p.y;
    const target=(value,to,frames)=>value+Math.sign(to-value)*Math.min(Math.abs(to-value),dt/frames);
    walk=target(walk,+moving,moving?5:7);
    guard=target(guard,+!!p.guarding,p.guarding?4:6);
    dash=target(dash,+!!p.dash,5);
    duck=target(duck,p.duck||0,6);
    air=target(air,+!!p.y,5);
    lean=target(lean,moving?Math.sign(delta):0,6);
    x=p.x;last=t;
    const w=ease(walk),cycle=phase*2*PI,beat=t*rate+id*1.84;
    const age=t-landing;
    const land=age<11?ease(age/3)*(1-ease((age-3)/8)):0;
    const bounce=sin(beat)+.22*sin(beat*2+.4);
    output={walk:w,phase,guard:ease(guard),dash:ease(dash),duck:ease(duck),air:ease(air),land,lean,
      pulse:cos(beat-.26),breath:sin(t*.037+id*2),sway:travel*((1-w)*bounce+w*sin(cycle-.38)),
      step:w*sin(cycle),bob:w*cos(2*cycle),trail:sin(beat-.53)*travel,
      front:stepArc(phase,length,clearance),back:stepArc(phase+.5,length,clearance)};
    return output;
  };
}

// Crossfade from the last *displayed* pose. An interruption starts a new
// blend from that point. Never low-pass a strike through its contact frame.
export function transitions(joints){
  const prev=joints.map(()=>new Quaternion()),start=joints.map(()=>new Quaternion());
  let owner,key,face,last,begin,duration;
  return (p,t,state)=>{
    const reset=p!==owner||t<last||t-last>10||face!==p.face;
    if(reset){
      owner=p;face=p.face;duration=0;
    }else if(key!==state){
      begin=t;
      if(typeof state==='object'){
        duration=Math.min(5,Math.floor(state.m.wind*.58),Math.max(0,state.m.wind-state.t));
      }else if(state==='finish')duration=14;
      else if(state==='hurt'||state==='duck'||key==='duck')duration=3;
      else if(state==='dash'||key==='dash')duration=5;
      else if(state==='roll'||state==='guard')duration=4;
      else duration=6;
      for(let i=0;i<joints.length;i++)start[i].copy(prev[i]);
    }
    key=state;last=t;
    const remaining=duration?1-ease((t-begin+1)/duration):0;
    for(let i=0;i<joints.length;i++){
      const q=joints[i].quaternion;
      if(remaining)q.slerp(start[i],remaining);
      prev[i].copy(q);
    }
  };
}
