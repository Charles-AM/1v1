'use strict';
// All gameplay runs at 60 Hz. Coordinates are stage pixels, positive y is up.
const Duel = (() => {
  const clamp = (x,l,h) => Math.max(l,Math.min(x,h));
  const fighters = [
    {name:'Nari', style:'Plum blade', skill:'Petal Step', ultimate:'Thousand Petals',
     color:'#ff495c', glow:'#ffbdad', speed:4.8},
    {name:'Ren', style:'Spirit fist', skill:'Echo Seal', ultimate:'Void Breaker',
     color:'#36baff', glow:'#acfaff', speed:5.3}
  ];
  function move(wind, active, recovery, reach, damage, stun, push, drive, cost=0){
    return {wind,active,recovery,reach,damage,stun,push,drive,cost,total:wind+active+recovery};
  }
  const moves = [
    {light:move(9,4,17,196,55,15,5,12), heavy:move(21,6,23,238,135,24,12,36),
     skill:move(14,9,20,224,118,22,11,205,30), ult:move(25,10,34,278,300,37,17,156,100)},
    {light:move(7,4,17,151,52,13,5,22), heavy:move(17,6,21,172,144,25,14,53),
     skill:move(18,8,23,379,106,19,9,18,30), ult:move(22,10,31,235,310,36,18,180,100)}
  ];
  function player(id,side){
    return {id,side,x:side?852:428,face:side?-1:1,y:0,vy:0,vx:0,walk:0,stride:0,
      hp:1000,trail:1000,meter:35,guard:100,guardDelay:0,guarding:false,parry:0,duck:0,
      parryDelay:0,blockStun:0,stun:0,stunMax:0,dash:0,dashDelay:0,dashDir:1,hit:0,
      roll:null,rollDelay:0,lastBack:-Infinity,prevDir:0,attack:null,buffer:null,chain:0,combo:0,comboTime:0,notice:'',noticeTime:0};
  }
  function create(mode='cpu',hero=0,level=1,random=Math.random,opponent=hero===0?1:0){
    const game={mode,hero,level,random,opponent,wins:[0,0],round:1,tick:0,events:[]};
    // The close-combat rules are scoped to the two unarmed styles.
    game.unarmed=!!(fighters[hero].karate&&fighters[opponent].lotus||
      fighters[hero].lotus&&fighters[opponent].karate);
    reset(game);
    return game;
  }
  function reset(g){
    g.p=[player(g.hero,0),player(g.opponent,1)];
    for(const p of g.p)p.unarmed=g.unarmed;
    if(g.mode==='practice'&&fighters[g.hero].training){
      const half=(fighters[g.hero].trainingGap??fighters[g.hero].sword?.light??154)/2;
      g.p[0].x=640-half;g.p[1].x=640+half;
    }
    g.phase=g.mode==='practice'?'fight':'intro';
    g.delay=g.phase==='intro'?102:0;
    g.remaining=60*75;
    g.shots=[];g.fragments=[];g.zones=null;
    g.freeze=0;g.ultimateHit=null;g.closeHit=null;
    g.winner=-1;
    g.events=[];
    g.brain={wait:25,input:{},rest:0};
    if(g.mode==='practice') g.p[0].meter=100;
  }
  function event(g,type,p,extra={}){
    g.events.push({type,side:p.side,x:p.x,y:p.y,...extra});
  }
  function notice(p,text,n=40){p.notice=text;p.noticeTime=n;}
  // The first active frame sets the baseline. Later contact leaves the
  // attacker less recovery to serve. All values exclude the shared pause.
  function strikeRules(a){
    const low=a.form==='sweep'||a.form==='shin';
    const high=a.form==='jab'||a.form==='cross'||a.form==='crescent'||a.form==='palm';
    const level=low?'low':high?'high':'mid';
    const minus={jab:2,palm:2,cross:4,shin:5,front:13,crescent:13,fade:6,
      sweep:16,roundhouse:14,axe:10,uppercut:17,lunge:7,palms:9,flying:8,riposte:8}[a.form]
      ??(a.key==='ult'?22:12);
    return {level,blockStun:Math.max(1,a.m.active+a.m.recovery-1-minus)};
  }
  function recovering(a){
    return a&&a.t<a.m.total&&(a.blocked||(!a.used&&a.t>=a.m.wind+a.m.active));
  }
  function begin(g,p,key,input={},forced){
    const style=fighters[p.id].karate;
    let form=forced;
    if(style&&!form){
      if(key==='light'){
        if(p.chain===2)form='uppercut';
        else if(p.chain===1)form='cross';
        else if(!p.y&&input.guard)form='intercept';
        else if(!p.y&&p.lungeUntil>=g.tick)form='lunge';
        else form='jab';
      }else if(key==='heavy'){
        form=p.y?'flying':p.chain===2?'roundhouse':input.duck?'sweep':'front';
      }
    }
    const lotus=fighters[p.id].lotus;
    if(lotus){
      if(key==='light')form=['palm','shin','palms'][p.chain];
      if(key==='heavy'){
        const away=p.face===1?input.left:input.right;
        form=p.chain===2?'axe':away&&!p.y?'fade':'crescent';
      }
    }
    const follow=p.chain&&key==='light'&&fighters[p.id].followCut;
    const m=follow||lotus?.[form]||style?.[form]||moves[p.id][key];
    if(p.meter<m.cost){
      notice(p,'NEED '+m.cost+' FOCUS');
      return;
    }
    p.meter-=m.cost;
    p.repeat=p.lastMove===key && g.tick-p.lastAttack<115 ? p.repeat+1 : 1;
    p.lastAttack=g.tick;
    p.lastMove=key;
    p.brace=null;
    p.attack={key,m,t:0,used:false,follow:p.chain,form};
    if(g.unarmed)Object.assign(p.attack,strikeRules(p.attack));
    if(fighters[p.id].sword){
      // Time the cut for the expected meeting point during a moving attack.
      // Include the fading push from the last hit when chaining at max range.
      const q=g.p[1-p.side],start=Math.floor(m.wind*.56);
      // Take a short step back only when already crowded. A late approach
      // by the defender can still jam the swing or trap Nari at the wall.
      const spacing=fighters[p.id].sword[key];
      const room=p.face===1?p.x-wall:1280-wall-p.x;
      const retreat=(spacing-(q.x-p.x)*p.face)*(key==='light'?.5:1);
      const step=p.y?0:clamp(retreat,0,Math.min(room,start*6));
      Object.assign(p.attack,{spacing,step});
      const drift=(q.vx-p.vx)*(1-.8**(m.wind+1))/.2;
      const gap=(q.x-p.x+drift)*p.face+step;
      const steps=Math.ceil((gap-m.reach)*(m.wind+m.active-start)/m.drive);
      p.attack.cutImpact=clamp(start+steps,m.wind+1,m.wind+m.active);
    }
    if(key==='skill'&&fighters[p.id].special){
      p.attack.special=fighters[p.id].special;
    }
    // Select the kick stance once. The setup step never follows a retreating
    // target, increases the damage range, or pushes the defender away.
    const kickGap=fighters[p.id].kickGaps?.[form||key]||
      (key==='light'&&p.chain===1?fighters[p.id].kickGaps?.follow:0);
    if(kickGap){
      const distance=(g.p[1-p.side].x-p.x)*p.face;
      const spacing=Math.min(m.reach-2,kickGap);
      const step=p.y?0:clamp(spacing-distance,0,26);
      Object.assign(p.attack,{kickGap,spacing,step});
    }
    p.lungeUntil=p.lastForward=-Infinity;
    p.chain=0;
    p.guarding=false;
    p.parry=0;
    if(key==='ult') g.freeze=22;
    if(key==='skill'||key==='ult'){
      notice(p,fighters[p.id][key==='skill'?'skill':'ultimate'].toUpperCase(),m.total);
      event(g,'charge',p,{key});
    }
  }
  function queue(p,key,life){
    const a=p.attack;
    const cut=fighters[p.id].sword&&a?.key==='light'&&a.follow<2;
    const lotus=a?.form==='palm'||a?.form==='shin';
    if((cut||lotus||a?.form==='jab'||a?.form==='cross')&&['light','heavy','skill','ult'].includes(key)){
      // Save a fast third tap while waiting for the opener to connect.
      if((a.form==='jab'||a.form==='palm'||cut&&!a.follow)&&p.buffer?.key==='light'){
        a.finish=key;return;
      }
      life=Math.max(life,a.m.wind+6);
    }
    p.buffer={key,life};
  }
  const wall=93;
  // Six frames to load, one 22-frame turn, eight to stand.
  function startRoll(g,p){
    const room=p.face===1?p.x-wall:1280-wall-p.x;
    if(room<108){notice(p,'NO ROOM',24);return;}
    const total=36;
    p.roll={t:0,phase:0,total,distance:Math.min(room,218)};
    p.rollDelay=total+44;
    p.buffer=null;p.guarding=false;p.parry=0;p.duck=0;p.vx=0;
    p.lastForward=p.lungeUntil=-Infinity;
    notice(p,'BACK ROLL',total);
  }
  function advanceRoll(g,p){
    const r=p.roll;
    const progress=t=>{
      const x=clamp((t-4)/26,0,1);
      return x-Math.sin(2*Math.PI*x)/(2*Math.PI)*.42;
    };
    p.x-=p.face*r.distance*(progress(r.t+1)-progress(r.t));
    r.t++;
    r.phase=clamp((r.t-6)/22,0,1);
    r.evading=r.t>=9&&r.t<=23;
    if(r.t===6)event(g,'roll',p);
    if(r.t===28)event(g,'land',p);
    if(r.t>=r.total)p.roll=null;
  }
  // Facing-relative quarter circle. Read direction changes during stop,
  // but time the command on the duel clock. Never change the caller's input.
  function command(p,input,tick){
    if(!p.unarmed)return input;
    let c=p.command;
    if(!c||c.face!==p.face||tick-c.start>15)c=p.command={face:p.face,start:tick,step:0};
    const x=(Number(!!input.right)-Number(!!input.left))*p.face;
    if(x<0||input.guard||input.press==='jump')c.step=0;
    else if(input.duck&&!x){c.step=1;c.start=tick;}
    else if(input.duck&&x===1&&c.step===1)c.step=2;
    else if(!input.duck&&x===1&&c.step===2){c.step=3;c.end=tick;}
    if(!input.press)return input;
    const skill=c.step===3&&tick-c.end<=3&&input.press==='light';
    c.step=0;
    return skill?{...input,press:'skill'}:input;
  }
  function control(g,p,q,input){
    input=command(p,input,g.tick);
    const dir=(input.right?1:0)-(input.left?1:0);
    p.walk=0;
    for(const key of ['hit','parry','parryDelay','dashDelay','rollDelay','guardDelay','noticeTime','comboTime']){
      if(p[key]>0)p[key]--;
    }
    if(!p.comboTime)p.combo=0;
    p.trail=Math.max(p.hp,p.trail-3.8);
    p.meter=Math.min(100,p.meter+.055);
    if(!p.guardDelay&&!p.guarding)p.guard=Math.min(100,p.guard+.7);
    const tap=input.tap||(dir!==p.prevDir?dir:0);
    p.prevDir=dir;
    if(input.press)queue(p,input.press,8);
    else if(p.buffer && --p.buffer.life<=0)p.buffer=null;
    p.x+=p.vx; p.vx*=.80;
    if(p.y>0||p.vy>0){
      p.y+=p.vy;p.vy-=.91;
      if(p.y<=0){p.y=0;p.vy=0;event(g,'land',p);}
    }
    if(p.stun>0){p.stun--;p.guarding=false;return;}
    // Keep the guard up through pressure. Only a late input survives to
    // the first free frame. Holding guard never refreshes a parry here.
    if(p.blockStun){
      p.blockStun--;p.guarding=true;p.parry=0;
      return;
    }
    const karate=fighters[p.id].karate;
    if(p.roll){advanceRoll(g,p);return;}
    if(fighters[p.id].stanceGap&&tap&&!p.attack&&!p.dash&&!p.y){
      const back=tap===-p.face&&!input.guard&&!input.duck&&!p.buffer&&!p.rollDelay;
      if(back&&p.backDir===tap&&g.tick-p.lastBack<=16){
        p.lastBack=-Infinity;
        startRoll(g,p);
        if(p.roll){advanceRoll(g,p);return;}
      }
      p.backDir=tap;
      p.lastBack=back?g.tick:-Infinity;
      if(karate&&tap===p.face){
        if(g.tick-p.lastForward<=15)p.lungeUntil=g.tick+12;
        p.lastForward=g.tick;
      }
    }
    let finish,previousCut,previousLotus;
    if(p.attack){
      const a=p.attack;
      if(a.t>=a.m.total) p.attack=null;
      else if(p.unarmed&&a.used&&!a.blocked&&!a.follow&&
        (a.form==='front'||a.form==='crescent')&&p.buffer?.key==='skill'&&
        a.t>=a.contactTick+3&&a.t<=a.contactTick+8&&p.meter>=moves[p.id].skill.cost){
        if(fighters[p.id].lotus)previousLotus=a;
        p.attack=null;
      }
      else if(a.used && a.key==='light' && (!karate||a.form==='jab'||a.form==='cross') &&
        a.t>=a.m.wind+5 && !a.blocked && p.buffer &&
        ['light','heavy','skill','ult'].includes(p.buffer.key) && a.follow<2 &&
        p.meter>=moves[p.id][p.buffer.key].cost){
        if(fighters[p.id].sword)previousCut=a;
        if(fighters[p.id].lotus)previousLotus=a;
        p.chain=a.follow+1;finish=a.finish;p.attack=null;
      }
    }
    if(!p.attack&&!p.dash){
      p.face=q.x>=p.x?1:-1;
      const key=p.buffer?.key;
      if(karate&&key==='heavy'&&input.jumpWithKick&&!p.y){
        p.vy=17.5;p.y=1;
      }
      if(key==='dash' && !p.dashDelay && !p.y){
        p.dash=12;p.dashDir=dir||p.face;p.dashDelay=41;
        p.guarding=false;p.buffer=null;event(g,'dash',p);
      }else if(key==='jump'&&!p.y){
        p.vy=17.5;p.y=1;p.buffer=null;p.guarding=false;
      }else if(moves[p.id][key]){
        begin(g,p,key,input);p.buffer=null;
        if(previousCut)p.attack.previousCut=previousCut;
        if(previousLotus)p.attack.previousLotus=previousLotus;
        if(finish&&(previousCut||p.attack?.form==='shin'||p.attack?.form==='cross'))queue(p,finish,13);
      }
    }
    // Lower into a dodge over four ticks. Committing to an action ends it.
    p.duck=(p.y||p.attack||p.dash)?0:clamp(p.duck+(input.duck ? .25 : -.25),0,1);
    if(p.dash){
      p.x+=p.dashDir*(6+p.dash*.98);
      p.dash--;
      return;
    }
    if(p.attack){
      const {key,m,t}=p.attack;
      const start=Math.floor(m.wind*.56);
      const {step,spacing}=p.attack;
      // Sky Lotus takes off during the turn. Gravity carries Yuzo through
      // the apex on the contact frame, including on a whiff.
      if(fighters[p.id].lotus&&key==='ult'&&t===m.wind-10&&!p.y){
        p.vy=9.1;p.y=1;
      }
      if(step&&t<start){
        // Ease the supporting foot back during the chamber, before extension.
        const ease=x=>x*x*(3-2*x);
        const shift=step*(ease((t+1)/start)-ease(t/start));
        p.x-=p.face*clamp(spacing-(q.x-p.x)*p.face,0,shift);
      }
      // Close the gap without pushing the other fighter through the arena.
      // Only the hit response can move a stationary defender.
      if(!p.attack.used && t>=start && t<m.wind+m.active){
        const above=Math.abs(p.y-q.y)>115&&p.attack.form!=='flying';
        const space=spacing||bodyGap(p);
        const room=above?m.drive:(q.x-p.x)*p.face-space;
        // Deliver the full rush on the captured cross's contact frame.
        const end=p.attack.special?.rush?m.wind+1:m.wind+m.active;
        const drive=t<end?m.drive/(end-start):0;
        p.x+=p.face*clamp(room,0,drive);
      }
      const a=p.attack;
      // A planted stop kick can spring away off a guard, but never on a miss.
      if(a.form==='fade'&&a.used&&t>a.contactTick&&t<=a.contactTick+12){
        const u=(t-a.contactTick-.5)/12;
        p.x-=p.face*10*Math.sin(Math.PI*u);
      }
      if(a.special?.stepOut&&a.landed&&t>a.contactTick&&t<=a.contactTick+10){
        // A clean Petal Step recoils over ten moving frames after hit-stop.
        p.x-=p.face*a.special.stepOut/10;
      }
      if(t===m.wind&&m.active) event(g,'swing',p,{key});
      return;
    }
    if(input.guard&&!p.y){
      if(!p.guarding&&!p.parryDelay){p.parry=5;p.parryDelay=34;}
      p.guarding=true;
    }else{
      p.guarding=false;p.parry=0;p.brace=null;
      if(input.duck&&!p.y)return;
      const dx=dir*fighters[p.id].speed*(p.y ? .82 : 1);
      p.walk=dir*p.face;p.x+=dx;p.stride+=dx*p.face/33;
    }
  }
  function strikeHeight(p,a){
    const h={palm:184,shin:65,palms:162,axe:187,crescent:217,fade:136,
      jab:192,cross:215,uppercut:244,roundhouse:174,sweep:36,front:193,
      flying:74,lunge:172,riposte:215}[a.form];
    return a.special?.height??(a.key==='ult'&&fighters[p.id].lotus?174:
      h??(fighters[p.id].karate?(a.key==='ult'?244:215):145));
  }
  // World-space volumes are sampled before resolving either fighter. Training
  // draws that same sample even when contact interrupts one of the moves.
  function volumes(p){
    const a=p.attack,s=p.face;
    const rect=(start,end,bottom,top)=>({
      x:p.x+(s>0?start:-end),y:p.y+bottom,w:end-start,h:top-bottom
    });
    const top=fighters[p.id].height-p.duck*74;
    const hurt=[rect(-26,24,5,top*.39),rect(-32,24,top*.39,top-55),
      rect(-20,24,top-55,top)];
    let strike=null;
    if(a&&!a.used&&a.m.active){
      const age=a.t-a.m.wind;
      const height=strikeHeight(p,a);
      const kick=!!a.kickGap;
      const tip=a.m.reach-24;
      const radius=a.form==='sweep'?16:kick?23:18;
      if(age>=0&&age<a.m.active){
        // High kicks travel on an arc. The opening frame is full reach.
        const phase=age/Math.max(1,a.m.active-1);
        const y=height+(a.form==='crescent'?-18:a.form==='uppercut'?25:0)*phase;
        const end=tip-(a.form==='crescent'||a.form==='roundhouse'?9*phase:0);
        strike=rect(end-(kick?63:51),end,y-radius,y+radius);
      }
      // Part of the extending limb stays vulnerable during early recovery.
      // A precisely spaced response can punish it without reaching the torso.
      const left=age-a.m.active,life=kick?11:7;
      if(left>=0&&left<life&&!p.y){
        const reach=24+(tip*.67-24)*(1-left/life);
        hurt.push(rect(20,reach,height-16,height+16));
      }
    }
    return {hurt,strike};
  }
  function overlaps(a,b){
    return a.x<=b.x+b.w&&b.x<=a.x+a.w&&a.y<=b.y+b.h&&b.y<=a.y+a.h;
  }
  function contacts(p,q,zones){
    const a=p.attack;
    if(!a || a.m.volley || a.used || a.t<a.m.wind || a.t>=a.m.wind+a.m.active)return false;
    const d=(q.x-p.x)*p.face;
    if(d < -22 || (!zones&&d>a.m.reach))return false;
    if(q.dash>=6 && q.dash<=10)return false;
    if(a.form==='shin'&&q.y-p.y>45)return false;
    if(q.duck>=.75 && (a.level?a.level==='high':a.key==='light'&&a.form!=='shin'||a.form==='crescent'))return false;
    const evade=q.attack;
    if(evade?.special?.slip&&evade.t>=4&&evade.t<=evade.m.wind&&a.key==='light')return false;
    if(q.roll?.evading&&a.form!=='sweep'&&(a.key==='light'||a.key==='heavy'))return false;
    if(zones){
      const strike=zones[p.side].strike;
      if(!strike||!zones[q.side].hurt.some(box=>overlaps(strike,box)))return false;
    }
    const height=q.y-p.y;
    if(a.special?.antiAir)return height>=-147&&height<=210;
    if(a.form==='sweep')return q.y<38;
    if(a.form==='flying')return height>=-183&&height<=105;
    return height<=(a.key==='ult'?220:a.key==='heavy'?161:126) && height>=-147;
  }
  function stagger(p,frames){
    p.stun=p.stunMax=frames;p.blockStun=0;p.brace=null;
    p.roll=null;p.lastBack=-Infinity;
    p.attack=null;p.dash=0;p.guarding=false;p.buffer=null;p.parry=0;p.duck=0;
  }
  function resolve(g,p,q,a,shot){
    const {key,m}=a,dir=shot?.dir??p.face;
    const intermediate=shot&&!shot.last;
    a.used=true;
    if(a.cutImpact)a.cutImpact=a.t+1;
    a.contactDistance=Math.abs(q.x-p.x);
    a.contactTick=a.t;
    if(a.special)a.contactAge=0;
    const y=shot?.height??strikeHeight(p,a);
    // A high cover leaves the legs open. A low cover slips highs but
    // exposes the body. Commit to the stance before the blow arrives.
    const covered=q.guarding&&(!a.level||(a.level==='low')===(q.duck>=.75));
    const impact={key,x:shot?.x??(g.unarmed?p.x+dir*Math.min(m.reach-24,a.contactDistance-(covered?46:24)):q.x-dir*(covered?46:24)),
      y:shot?shot.base+y:clamp(p.y+y,q.y+26,q.y+250),projectile:!!shot};
    if(q.attack?.form==='intercept'&&a.level!=='low'&&q.attack.t<q.attack.m.wind&&
       (key==='light'||key==='heavy')&&Math.abs(q.x-p.x)<=170){
      stagger(p,23);
      q.face=p.x>=q.x?1:-1;
      begin(g,q,'light',{},'riposte');
      g.freeze=6;notice(q,'ITTO-KAMI COUNTER');event(g,'parry',q,impact);return;
    }
    if(covered&&q.parry>0){
      if(g.unarmed){
        q.guard=Math.min(100,q.guard+16);
        q.brace={tick:g.tick,level:a.level,parry:true};
        stagger(p,18);p.vx=-p.face*1.4;q.parry=0;
        q.meter=Math.min(100,q.meter+15);
        g.freeze=5;notice(q,'DEFLECT',24);event(g,'parry',q,impact);return;
      }
      if(shot)a.parried=true;
      stagger(p,29);p.vx=-p.face*5;q.parry=0;q.meter=Math.min(100,q.meter+25);
      g.freeze=8;notice(q,'PERFECT PARRY');event(g,'parry',q,impact);return;
    }
    const blocked=covered;
    a.blocked=blocked;
    if(blocked){
      const guardDamage=shot?.guardDamage??a.special?.guardDamage??({light:16,heavy:49,skill:31,ult:65})[key];
      q.guard=Math.max(0,q.guard-guardDamage);
      q.guardDelay=50;q.vx=dir*(intermediate?1:m.push)*.55;
      if(q.guard>0){
        if(g.unarmed){
          q.blockStun=a.blockStun;
          q.brace={tick:g.tick,level:a.level,parry:false};
          q.vx=dir*Math.min(1.65,m.push*.26);
          if(g.mode==='practice'){
            const advantage=q.blockStun-(m.total-a.t-1);
            notice(p,'ON BLOCK  '+(advantage>0?'+':'')+advantage+'F',48);
          }
        }
        q.hp=Math.max(1,q.hp-(key==='light'?0:Math.floor((shot?.damage??m.damage)*.09)));
        g.freeze=3;notice(q,'GUARD',18);event(g,'block',q,impact);return;
      }
    }
    if(a.special)a.landed=true;
    const counter=q.attack && q.attack.t<q.attack.m.wind;
    const punish=g.unarmed&&!!recovering(q.attack);
    const scaling=key==='light' && p.repeat>3 ? .65 : 1;
    // A volley shares one combo multiplier, even though every shard tests contact.
    if(shot)a.multiplier??=Math.max(.65,1-.08*p.combo);
    const damage=Math.round((shot?.damage??m.damage)*scaling*(counter?1.2:1)*
      (a.multiplier??Math.max(.65,1-.08*p.combo)));
    q.hp=Math.max(0,q.hp-damage);
    q.vx=dir*(intermediate?1:key==="light" && a.follow===2 && !a.form ? 15 : m.push);
    if(fighters[p.id].karate&&key==='ult'){
      q.vy=16;q.y=Math.max(1,q.y);
    }else if(a.form==='uppercut'){
      q.vy=12;q.y=Math.max(1,q.y);notice(p,'RISING FIST');
    }else if(a.form==='roundhouse')notice(p,'ROUNDHOUSE');
    else if(a.form==='sweep')notice(p,'LEG SWEEP');
    q.meter=Math.min(100,q.meter+damage*.12);p.meter=Math.min(100,p.meter+(m.cost?0:damage*.21));
    if(p.id===4 && (key==='skill'||key==='ult')){
      q.vy=key==='ult'?15:10;
      q.y=Math.max(1,q.y);
    }
    q.hit=8;
    if(blocked){notice(q,'GUARD BREAK');q.guard=45;a.guardBroken=true;}
    else if(punish)notice(p,'PUNISH');
    else if(counter)notice(p,'COUNTER');
    p.combo++;p.comboTime=m.stun+9;
    a.totalDamage=(a.totalDamage||0)+damage;
    if(g.mode==='practice'&&!p.side){
      g.lastHit={form:a.form||a.key,damage:a.totalDamage,follow:a.follow,tick:g.tick};
    }
    stagger(q,a.guardBroken?44:intermediate?m.volley.interval+4:m.stun+(punish?3:0));
    q.reaction=fighters[p.id].karate&&key==='ult'?'uppercut':a.special?.antiAir?'uppercut':
      a.special?.rush?'roundhouse':a.form;
    g.freeze=intermediate?2:key==='ult'?12:key==='light'?4:7;
    // Only confirmed ultimates get the cinematic hit. A guard break counts,
    // but a parry, normal block or miss never triggers the finishing effect.
    if(key==='ult'&&!intermediate&&fighters[p.id].training){
      a.finished=true;
      g.ultimateHit={side:p.side,id:p.id,face:dir,x:impact.x,y:impact.y,castTick:a.t,
        age:0,damage:a.totalDamage,ground:q.y};
      g.freeze=15;
    }
    if(!intermediate&&fighters[p.id].training){
      const force=key==='light'?(a.follow===2?.79:.43):key==='heavy'?1:.89;
      g.closeHit=key==='ult'?null:{age:0,target:q.side,force,high:y>=211,twist:a.follow===1?-1:1};
    }
    event(g,'hit',p,{...impact,damage,punish});
  }
  // Resolve released shots independently of the caster. Interrupting a cast
  // cancels the remaining launches, but a shard already in flight keeps going.
  function launch(g,p){
    const a=p.attack,v=a?.m.volley;
    if(!v)return;
    const i=(a.t-a.m.wind)/v.interval;
    if(!Number.isInteger(i)||i<0||i>=v.damage.length)return;
    const last=i===v.damage.length-1;
    g.shots.push({side:p.side,dir:p.face,attack:a,x:p.x+p.face*v.hand,
      base:p.y,height:v.height,arc:v.arc?.[i]??0,travel:0,speed:v.speed,range:a.m.reach-v.hand,
      damage:v.damage[i],guardDamage:v.guard[i],index:i,last,kind:last?v.kind:'dart'});
  }
  function advanceShots(g){
    if(!g.shots.length)return;
    g.shots=g.shots.filter(shot=>{
      const {side,dir,attack:a}=shot,p=g.p[side],q=g.p[1-side];
      if(a.parried)return false;
      const step=Math.min(shot.speed,shot.range-shot.travel);
      const gap=(q.x-shot.x)*dir;
      const near=q.guarding?46:24;
      // Alternating arcs are fixed at release. Sample the trajectory where
      // the tip would meet the near side, without steering at the defender.
      const delta=clamp(gap-near,0,step);
      const altitude=travel=>a.m.volley.height+shot.arc*Math.sin(Math.PI*Math.min(1,travel/360));
      const h=altitude(shot.travel+delta)+shot.base-q.y;
      const evade=q.dash>=6&&q.dash<=10||q.roll?.evading||
        (q.attack?.special?.slip&&q.attack.t>=4&&q.attack.t<=q.attack.m.wind&&a.key==='light');
      // Sweep the leading tip through the whole step, including close casts.
      const hit=!evade&&gap>=0&&gap<=step+near&&h>=20&&h<=(q.duck>=.75?184:fighters[q.id].height);
      const distance=hit?delta:step;
      shot.x+=dir*distance;shot.travel+=distance;
      shot.height=altitude(shot.travel);
      if(!hit&&shot.travel<shot.range&&shot.x>0&&shot.x<1280)return true;
      g.fragments.push({...shot,age:0,hit});
      if(hit)resolve(g,p,q,a,shot);
      return false;
    });
  }
  function cpu(g){
    const p=g.p[1],q=g.p[0],b=g.brain,rand=g.random;
    const d=Math.abs(p.x-q.x), sign=Math.sign(q.x-p.x);
    const towards={left:sign<0,right:sign>0}, away={left:sign>0,right:sign<0};
    if(b.rest>0)b.rest--;
    if(g.unarmed){
      if(p.blockStun)return {guard:true,duck:p.duck>=.75};
      // Recognize a committed miss or a blocked unsafe move once. Never
      // read future inputs or attempt a jab from outside its travel range.
      const a=q.attack,light=moves[p.id].light;
      if(!p.attack&&!p.stun&&!p.dash&&!p.roll&&!p.y&&recovering(a)&&
          (a.blocked||a.t>=a.m.wind+a.m.active+[9,6,4][g.level])&&
          a.m.total-a.t>light.wind&&d<=light.reach+light.drive&&b.read!==a){
        b.read=a;
        if(rand()<[.16,.54,.86][g.level]){
          b.wait=5;b.input={};b.rest=14;
          return {press:'light'};
        }
      }
      if(a?.level==='low'&&a.t===a.m.wind-5&&d<a.m.reach+20&&!p.attack&&!p.stun&&
          rand()<[.12,.42,.72][g.level]){
        b.input={guard:true,duck:true};b.wait=10;return b.input;
      }
    }
    if(g.level && !p.stun && !p.attack && !p.dash && q.stun>=22 && d<190){
      b.wait=8;b.input={};return {press:'heavy'};
    }
    // A predictable string gives the opponent a chance to read the next windup.
    if(!p.stun&&!p.attack&&!p.dash && q.attack && q.attack.t===Math.max(2,q.attack.m.wind-4) &&
      d<q.attack.m.reach+45 && q.repeat>=3 && rand()<[.08,.52,.82][g.level]){
      b.wait=12;b.input={guard:true};b.rest=0;
    }
    if(fighters[p.id].lotus&&g.level&&p.attack?.used&&!p.attack.blocked&&p.attack.t===p.attack.contactTick+2){
      if(p.attack.form==='palm')return {press:'light'};
      if(p.attack.form==='shin')return {press:rand()<.5?'heavy':'light'};
    }
    if(--b.wait>0)return b.input;
    const level=g.level;
    b.wait=10+Math.floor(rand()*10)-3*level;
    b.input={};
    if(p.stun||p.dash)return {};
    if(q.attack && d<q.attack.m.reach+75 && rand()<.22+level*.24 && p.guard>15){
      b.input={guard:true};return b.input;
    }
    if(p.attack){
      if(p.attack.used && p.attack.key==='light' && level && rand()<.65)return {press:'heavy'};
      return {};
    }
    const reach=fighters[p.id].meleeRange??moves[p.id].light.reach;
    if(fighters[p.id].meleeRange&&!b.rest&&d>215&&d<650&&rand()<.6){
      b.rest=42;
      return {press:p.meter>=100?'ult':p.meter>=30&&rand()<.55?'skill':d>540?'heavy':'light'};
    }
    if(q.stun>12 && d<reach+30 && level)return {press:'light'};
    if(!b.rest && d<reach+30 && rand()<[.42,.26,.1][level]){
      b.wait=18;b.input=rand()<.55?away:{guard:true};return b.input;
    }
    if(!b.rest && d<reach+14){
      b.rest=[60,42,25][level]+Math.floor(rand()*23);
      if(g.unarmed&&fighters[p.id].karate&&q.guarding&&q.duck<.75&&rand()<.55){
        return {press:'heavy',duck:true};
      }
      return {press:p.meter>=100 && rand()<.8?'ult':rand()<.54?'light':'heavy'};
    }
    if(!b.rest && d<370 && d>reach+18 && p.meter>=30 && rand()<.48){
      b.rest=48;return {press:'skill'};
    }
    if(b.rest>7&&d<reach+60){b.input=rand()<.5?away:{guard:true};}
    else if(d>reach+8) {
      b.input=towards;
      if(d>310 && rand()<.28)return {...towards,press:'dash'};
      if(d>240 && rand()<.11)return {...towards,press:'jump'};
    } else if(rand()<.48)b.input=away;
    else if(rand()<.64)b.input={guard:true};
    return b.input;
  }
  const bodyGap=p=>fighters[p.id].stanceGap??117;
  function separate(a,b){
    const limit=wall;
    const keep=p=>{p.x=clamp(p.x,limit,1280-limit);};
    keep(a);keep(b);
    // A committed flying kick occupies a lane until it lands or misses.
    const flying=[a,b].some(p=>p.attack?.form==='flying'&&p.attack.t<p.attack.m.wind+p.attack.m.active);
    if(Math.abs(a.y-b.y)>(flying?183:115))return;
    const [l,r]=a.x<=b.x?[a,b]:[b,a];
    const gap=bodyGap(l);
    if(r.x-l.x<gap){
      const half=gap/2;
      const middle=clamp((r.x+l.x)/2,limit+half,1280-limit-half);
      l.x=middle-half;r.x=middle+half;
    }
  }
  function step(g,left={},right={}){
    g.events=[];
    if(g.phase==='over')return;
    if(g.closeHit&&++g.closeHit.age>=24)g.closeHit=null;
    if(g.ultimateHit&&++g.ultimateHit.age>=44)g.ultimateHit=null;
    for(const p of g.p)if(p.attack?.contactAge!=null)p.attack.contactAge++;
    if(g.fragments.length)g.fragments=g.fragments.filter(f=>++f.age<18);
    if(g.freeze){
      for(const [i,input] of [left,right].entries()){
        const key=command(g.p[i],input,g.tick).press;
        if(key)queue(g.p[i],key,10);
      }
      g.freeze--;return;
    }
    g.tick++;
    if(g.phase!=='fight'){
      if(--g.delay<=0){
        if(g.phase==='intro')g.phase='fight';
        else if(g.wins.includes(2))g.phase='over';
        else {g.round++;reset(g);}
      }
      return;
    }
    const [a,b]=g.p;
    const drill=g.drill===true&&g.tick%110===30&&!b.stun&&!b.attack;
    const defend=g.unarmed&&g.drill==='reply';
    const bot=g.mode==='cpu'?cpu(g):g.mode==='practice'?
      (defend?(b.blockStun===1?{press:'light'}:{guard:!b.buffer}):drill?{press:'light'}:{}):right;
    control(g,a,b,left);control(g,b,a,bot);
    if(defend)b.parry=0;
    separate(a,b);
    launch(g,a);launch(g,b);
    g.zones=g.unarmed?[volumes(a),volumes(b)]:null;
    const hits=[contacts(a,b,g.zones),contacts(b,a,g.zones)], attacks=[a.attack,b.attack];
    // Read both contacts before hit reactions so simultaneous attacks trade.
    if(hits[0]) resolve(g,a,b,attacks[0]);
    if(hits[1]) resolve(g,b,a,attacks[1]);
    advanceShots(g);
    for(const p of g.p)if(p.attack)p.attack.t++;
    if(g.mode==='practice'){
      a.meter=100;
      if(!b.stun&&a.comboTime===0)b.hp=b.trail=1000;
      return;
    }
    g.remaining--;
    if(!a.hp||!b.hp||!g.remaining){
      g.winner=a.hp===b.hp?-1:a.hp>b.hp?0:1;
      if(g.winner>=0)g.wins[g.winner]++;
      g.phase='finish';g.delay=126;g.shots=[];
      event(g,'end',g.p[Math.max(0,g.winner)]);
    }
  }
  return {fighters,moves,move,create,step,clamp};
})();
if(typeof module!=='undefined')module.exports=Duel;
