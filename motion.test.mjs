import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Bone,Quaternion,Vector3} from 'three';
import {fitStrike,plantFoot} from './contact.mjs';
import {footwork,transitions,stepArc} from './flow.mjs';
import {swordSample,spinSample,spinEdge} from './sword.mjs';
import {turnIntoCut,seatJian} from './jian.mjs';
import {makeWeapon} from './weapons.mjs';
import {miroMotion,jabSample,strikeSample,swordMotion} from './motion.mjs';
import duel from './combat.js';
import install from './roster.js';

install(duel);
const clip={impact:26,bones:['hips','spine','arm'],
  idle:Array.from({length:199},()=>[0,0,0,1,0,0,0,1,0,0,0,1]),
  jab:Array.from({length:105},(_,i)=>[0,0,0,1,0,0,0,1,Math.sin(i/40),0,0,Math.cos(i/40)])};

test('jab reaches full extension on the first damage tick and holds through hit-stop',()=>{
  const g=duel.create('practice',1);
  const [p,rival]=g.p;
  rival.x=p.x+131;
  duel.step(g,{press:'light'});
  const {m}=p.attack;
  while(p.attack.t<=m.wind){
    assert.equal(rival.hp,1500);
    assert(jabSample(clip,p.attack).frame<clip.impact);
    duel.step(g);
  }
  assert.equal(rival.hp,1500-m.damage);
  assert(g.freeze>0);
  while(g.freeze){
    assert.deepEqual(jabSample(clip,p.attack),{frame:clip.impact,weight:1});
    duel.step(g);
  }
  while(p.attack.t<m.total)duel.step(g);
  assert.equal(jabSample(clip,p.attack).weight,0);
});

test('guard loops cleanly, repeated ticks are stable, and a kick releases the captured pose',()=>{
  const bones=Object.fromEntries(clip.bones.map(name=>[name,{name,quaternion:new Quaternion()}]));
  const motion=miroMotion(clip,bones,new Map(Object.values(bones).map(b=>[b,new Quaternion()])));
  const p=duel.create('practice',1).p[0];
  for(let i=0;i<400;i++){
    motion.reset();assert.equal(motion.apply(p,i),1);
    assert(Math.abs(bones.arm.quaternion.length()-1)<1e-6);
  }
  p.attack={key:'light',m:duel.moves[1].light,t:8,follow:0};
  for(let i=0;i<4;i++){
    motion.reset();motion.apply(p,401);
    assert(Math.abs(bones.arm.quaternion.x-Math.sin(clip.impact/40))<1e-6);
  }
  p.attack={key:'heavy'};
  motion.reset();assert.equal(motion.apply(p,405),0);
  assert.equal(bones.arm.quaternion.w,1);
});

function spar(distance=140,reverse=false){
  const match=duel.create('local',1);
  match.phase='fight';
  const [p,q]=match.p;
  p.x=640;p.face=reverse?-1:1;q.x=p.x+p.face*distance;
  return match;
}
for(const end of ['light','heavy']){
  test('Miro confirms both hits before '+(end==='light'?'launching':'knocking away')+' in either direction',()=>{
    for(const reverse of [true,false])for(const distance of [117,157]){
      const g=spar(distance,reverse),[p,q]=g.p,hits=[];
      for(let i=0;i<61;i++){
        duel.step(g,i===0||i===6?{press:'light'}:i===10?{press:end}:{});
        if(g.events.some(e=>e.type==='hit'))hits.push(p.attack.form);
      }
      assert.deepEqual(hits,['jab','cross',end==='light'?'uppercut':'roundhouse']);
      assert.equal(p.combo,3);
      if(end==='light')assert(q.y>40);
      else assert((q.x-p.x)*p.face>200);
    }
  });
}
test('a blocked opening or a whiff never starts a finisher',()=>{
  for(const distance of [130,390]){
    const g=spar(distance);
    for(let i=0;i<80;i++){
      duel.step(g,i<3?{press:'light'}:{},{guard:true});
      assert(!g.p[0].attack||g.p[0].attack.form==='jab');
    }
    assert.equal(g.p[1].hp,1500);
  }
});
test('low jab misses a jump, flying kick moves forward, double tap lunges toward the rival',()=>{
  for(const reverse of [false,true]){
    const g=spar(135,reverse);
    duel.step(g,{duck:true,press:'heavy'},{press:'jump'});
    assert.equal(g.p[0].attack.form,'lowJab');
    for(let i=0;i<25;i++)duel.step(g);
    assert.equal(g.p[1].hp,1500);
    const h=spar(200,reverse);
    duel.step(h,{press:'jump'});duel.step(h,{press:'heavy'});
    assert.equal(h.p[0].attack.form,'flying');
    for(let i=0;i<20;i++)duel.step(h);
    assert(h.p[1].hp<1500);
    const k=spar(235,reverse),dir=reverse?{left:true}:{right:true};
    duel.step(k,dir);duel.step(k);duel.step(k,{...dir,press:'light'});
    assert.equal(k.p[0].attack.form,'lunge');
    for(let i=0;i<20;i++)duel.step(k);
    assert(k.p[1].hp<1500);
  }
});
test('Itto-Kami intercept punishes a timed strike and leaves a whiff vulnerable',()=>{
  for(const timed of [true,false]){
    const g=spar(139);
    for(let i=0;i<35;i++)duel.step(g,i===(timed?5:0)?{guard:true,press:'light'}:{},i===0?{press:'light'}:{});
    assert.equal(g.p[0].hp===1500,timed);
    assert.equal(g.p[1].hp<1500,timed);
  }
});

test('captured strikes peak at contact and return to guard before control resumes',()=>{
  const take={impact:17,frames:Array(54)};
  for(const form of ['cross','uppercut','roundhouse']){
    const m=duel.fighters[1].karate[form];
    for(let t=0;t<=m.total;t++){
      const sample=strikeSample(take,{form,m,t});
      assert(sample.frame>=0&&sample.frame<take.frames.length);
      assert(sample.weight>=0&&sample.weight<=1);
      if(t<m.wind+1)assert(sample.frame<take.impact);
      if(t===m.wind+1)assert.deepEqual(sample,{frame:take.impact,weight:1});
      if(t===m.total)assert.equal(sample.weight,0);
    }
  }
});

test('Miro starts close enough to counter the training dummy on its first attack',()=>{
  const g=duel.create('practice',1);
  g.drill=true;
  let countered=false;
  for(let i=0;i<70;i++){
    duel.step(g,i===34?{guard:true,press:'light'}:{});
    if(g.p[0].attack?.form==='riposte'&&g.events.some(e=>e.type==='hit'))countered=true;
  }
  assert(countered);
  assert.equal(g.p[0].hp,1500);
});

for(const key of ['skill','ult']){
  test('Miro buffers '+key+' after jab and cross in either direction',()=>{
    for(const reverse of [false,true]){
      const g=spar(138,reverse),[p,q]=g.p;
      p.meter=100;
      const hits=[];
      for(let i=0;i<145;i++){
        duel.step(g,[0,6,10].includes(i)?{press:i===10?key:'light'}:{});
        if(g.events.some(e=>e.type==='charge'))assert.equal(p.meter,100-duel.moves[1][key].cost);
        if(g.events.some(e=>e.type==='hit')){
          hits.push(p.attack.form||p.attack.key);
          if(hits.length===3){
            assert.equal(q.vy,0);
            assert.equal(p.combo,3);
          }
        }
      }
      assert.deepEqual(hits,['jab','cross',...Array(key==='ult'?6:1).fill(key)]);
    }
  });
}
test('attacks stop driving on contact, including blocked strikes and corners',()=>{
  for(const reverse of [false,true])for(const guard of [false,true]){
    for(const key of ['light','heavy','skill','ult']){
      const g=spar(138,reverse),[p,q]=g.p;
      q.x=reverse?93:1187;
      p.x=q.x-p.face*138;
      p.meter=100;
      const target=q.x;
      let contact;
      for(let t=0;t<100;t++){
        duel.step(g,t===0?{press:key}:{},{guard});
        assert((q.x-p.x)*p.face>=117);
        if(!contact)assert.equal(q.x,target);
        if(p.attack?.used){
          contact??=p.x;
          assert.equal(p.x,contact);
          assert.equal(p.attack.blocked,guard);
          assert(p.attack.contactDistance>=117);
        }
      }
      assert.notEqual(contact,undefined);
    }
  }
});
test('the training dummy stays planted during every close-range windup',()=>{
  for(const id of duel.fighters.keys()){
    for(const key of ['light','heavy','skill','ult']){
      const g=duel.create('practice',id),[p,q]=g.p;
      const start=q.x;
      for(let t=0;t<90;t++){
        duel.step(g,t===0?{press:key}:{});
        assert.equal(q.x,start);
        if(p.attack?.used)break;
      }
      assert(p.attack?.used);
    }
  }
});

test('contact bends limbs without stretching bones or twisting the hand or foot',()=>{
  for(const leg of [true,false])for(const sign of [-1,1]){
    const root=new Bone(),top=new Bone(),mid=new Bone(),tip=new Bone();
    root.add(top);top.add(mid);mid.add(tip);
    root.rotation.y=.19*sign;
    mid.position.set(.4,.04,.01);tip.position.set(.36,-.02,0);
    const point=b=>b.getWorldPosition(new Vector3());
    const before=point(tip),orientation=tip.getWorldQuaternion(new Quaternion());
    fitStrike(top,mid,tip,.9,leg,1);
    assert(point(tip).distanceTo(before)<1e-6);
    fitStrike(top,mid,tip,.49,leg,1);
    assert(point(tip).distanceTo(before.clone().setX(.49))<1e-6);
    assert(Math.abs(point(top).distanceTo(point(mid))-mid.position.length())<1e-6);
    assert(Math.abs(point(mid).distanceTo(point(tip))-tip.position.length())<1e-6);
    assert(tip.getWorldQuaternion(new Quaternion()).angleTo(orientation)<1e-6);
  }
});

test('close kicks create room during windup without displacing the target or extending reach',()=>{
  for(const [id,key,form] of [[1,'heavy','front'],[1,'heavy','roundhouse'],
    [4,'heavy'],[4,'skill'],[4,'ult'],[4,'light','follow']]){
    for(const dir of [1,-1]){
      const g=duel.create('local',id),[p,q]=g.p;
      g.phase='fight';
      p.x=640;p.face=dir;q.x=640+135*dir;
      p.meter=100;p.chain=form==='roundhouse'?2:form==='follow'?1:0;
      const target=q.x;
      let previous=135;
      for(let i=0;i<80;i++){
        duel.step(g,i===0?{press:key,duck:form==='sweep'}:{});
        const gap=(q.x-p.x)*dir;
        assert.equal(q.x,target);
        assert(gap>=previous-1e-6&&gap-previous<11);
        previous=gap;
        if(p.attack?.used)break;
      }
      const a=p.attack;
      assert(a?.used);
      assert(a.contactDistance>=157&&a.contactDistance<=a.m.reach);
      assert(a.kickGap>=167&&a.kickGap<=192);
      assert.equal(a.contactDistance,previous);
    }
  }
});

test('training leaves room between fighters while all five opening lights still reach',()=>{
  for(const id of duel.fighters.keys()){
    const g=duel.create('practice',id),[p,q]=g.p;
    assert(q.x-p.x>=150);
    duel.step(g,{press:'light'});
    if(id===2)assert(q.x-p.x>400);
    for(let i=0;i<(id===2?24:16)&&!p.attack.used;i++)duel.step(g);
    assert(p.attack.used);
    assert(!p.attack.kickGap);
  }
});

test('the kick setup respects the back wall and a retreating opponent can escape',()=>{
  for(const dir of [1,-1]){
    const g=spar(135,dir<0),[p,q]=g.p;
    p.x=dir===1?93:1187;q.x=p.x+135*dir;
    const wall=p.x;
    for(let i=0;i<32;i++){
      duel.step(g,i?{}:{press:'heavy'},dir===1?{right:true}:{left:true});
      assert((p.x-wall)*dir>=0);
    }
    assert.equal(q.hp,1500);
  }
});

test('double-tap back rolls once for every 3D fighter facing either way, then recovers',()=>{
  for(const id of duel.fighters.keys())for(const face of [-1,1]){
    const g=duel.create('local',id),[p,q]=g.p;
    g.phase='fight';p.x=640;q.x=p.x+face*190;p.face=face;
    const away=face===1?{left:true}:{right:true};
    duel.step(g,away);duel.step(g);
    const start=p.x,meter=p.meter;
    let turns=0;
    for(let i=0;i<36;i++){
      const x=p.x;
      duel.step(g,i===0?away:i===15?{press:'heavy'}:{});
      if(g.events.some(e=>e.type==='roll'))turns++;
      assert((x-p.x)*face>=0);
      assert(!p.attack);
      if(!i)assert.equal(p.roll.total,36);
    }
    assert.equal(turns,1);
    assert(Math.abs((start-p.x)*face-218)<1e-6);
    assert.equal(p.roll,null);assert.equal(p.face,face);assert(p.meter>=meter);
    duel.step(g,away);duel.step(g);duel.step(g,away);
    assert(!p.roll);assert(p.rollDelay>0);
    duel.step(g,{press:'light'});
    assert(p.attack);
  }
});

test('back rolls honor walls, a held direction and the double tap window',()=>{
  for(const [room,distance] of [[96,0],[197,197-5.2],[345,218]]){
    const g=spar(170),[p,q]=g.p;
    p.x=93+room;q.x=p.x+170;
    duel.step(g,{left:true});duel.step(g);duel.step(g,{left:true});
    assert(Math.abs((p.roll?.distance??0)-distance)<1e-6);
    for(let i=0;i<66;i++){duel.step(g);assert(p.x>=93);}
    assert(!p.roll);
  }
  const g=spar(172);
  for(let t=0;t<25;t++)duel.step(g,{left:true});
  duel.step(g);duel.step(g,{left:true});
  assert(!g.p[0].roll);
});

test('the tucked phase evades a basic strike but low jabs and skills interrupt it',()=>{
  for(const type of ['light','heavy','lowJab','skill']){
    const g=duel.create('local',0,1,Math.random,1),[p,q]=g.p;
    g.phase='fight';p.x=550;q.x=685;
    duel.step(g,{left:true});duel.step(g);duel.step(g,{left:true});
    while(p.roll.t<9)duel.step(g);
    assert(p.roll.evading);
    const key=type==='lowJab'?'heavy':type;
    const m=type==='lowJab'?duel.fighters[1].karate.lowJab:duel.moves[1][key];
    q.x=p.x+135;
    q.attack={key,m,t:m.wind,form:type,follow:0};
    duel.step(g);
    const dodged=type==='light'||type==='heavy';
    assert.equal(p.hp===1500,dodged);
    assert.equal(!!p.roll,dodged);
  }
});

test('ultimate impact runs once on a confirmed hit and expires independently of hit-stop',()=>{
  for(const id of duel.fighters.keys())for(const face of [1,-1]){
    for(const result of ['hit','break','block','miss','parry']){
      const g=duel.create('local',id),[p,q]=g.p;
      g.phase='fight';p.meter=100;p.face=face;p.x=face===1?250:1030;
      q.x=p.x+face*(result==='miss'?770:154);
      if(result==='break')q.guard=30;
      let count=0;
      for(let i=0;i<150;i++){
        const guard=result==='block'||result==='break'||
          (result==='parry'&&p.attack?.t>=duel.moves[id].ult.wind-1);
        duel.step(g,i===0?{press:'ult'}:{},{guard});
        if(g.ultimateHit){
          const fx=g.ultimateHit;
          assert.equal(fx.id,id);assert.equal(fx.face,face);
          assert.equal(fx.age,count++);
          if(id===2&&result==='break')assert.equal(fx.damage,184);
          else assert.equal(fx.damage,duel.moves[id].ult.damage);
          if(fx.age<15)assert(g.freeze>0);
        }
      }
      assert.equal(count,['hit','break'].includes(result)?44:0,id+' '+result);
      assert.equal(g.ultimateHit,null);
      if(result==='parry'||result==='miss')assert.equal(q.hp,1500);
    }
  }
});

test('one back roll into Iron Rush closes the gap and pressures a guard on either side',()=>{
  for(const dir of [-1,1])for(const guard of [false,true]){
    const g=spar(154,dir<0),[p,q]=g.p;
    const away=dir===1?{left:true}:{right:true};
    for(let i=0;i<4;i++)duel.step(g,away);
    duel.step(g);duel.step(g,away);
    for(let i=0;i<35;i++)duel.step(g);
    assert(!p.roll);assert((q.x-p.x)*dir>380);
    for(let t=0;t<16;t++)duel.step(g,t?{}:{press:'skill'},{guard});
    assert.equal(p.attack.used,true);
    assert.equal(p.attack.blocked,guard);
    assert.equal(q.guard,guard?48:100);
    assert.equal(q.hp,guard?1489:1373);
    assert(p.meter<10);
  }
});

test('Petal Step retreats only after a clean strike',()=>{
  for(const guard of [true,false]){
    const g=duel.create('local',0),[p,q]=g.p;
    g.phase='fight';q.x=p.x+170;
    let start;
    for(let t=0;t<60;t++){
      duel.step(g,t?{}:{press:'skill'},{guard});
      if(p.attack?.used)start??=p.x;
    }
    assert.equal(start-p.x,guard?0:50);
  }
});

test('Shadow Slip passes under a light attack during the approach',()=>{
  const g=duel.create('local',3),[p,q]=g.p;
  g.phase='fight';q.x=p.x+151;
  for(let t=0;t<20;t++)duel.step(g,t?{}:{press:'skill'},t?{}:{press:'light'});
  assert.equal(p.hp,1500);assert(q.hp<1500);
});
test('Rising Heel catches a jumping rival near the apex',()=>{
  const g=duel.create('local',4),[p,q]=g.p;
  g.phase='fight';q.x=p.x+164;
  for(let t=0;t<16;t++)duel.step(g,t?{}:{press:'skill'},t?{}:{press:'jump'});
  assert(q.y>126);assert.equal(q.hp,1383);assert.equal(q.vy,10);
});
test('sword and knife have clean bevels and trail anchors at their tips',()=>{
  for(const short of [false,true]){
    const weapon=makeWeapon(short),blade=weapon.children[0].geometry;
    const {position,normal}=blade.attributes;
    const tip=weapon.userData.tip,vertex=new Vector3();
    let foundTip=false;
    for(let i=0;i<position.count;i++){
      vertex.fromBufferAttribute(position,i);
      assert(vertex.x<=tip.x+1e-6);
      if(vertex.distanceTo(tip)<1e-6)foundTip=true;
      assert(Math.abs(vertex.fromBufferAttribute(normal,i).length()-1)<1e-6);
    }
    assert(foundTip);
  }
});

test('Nari carries each confirmed cut into the next from either side',()=>{
  for(const face of [-1,1])for(const finish of ['light','heavy','skill','ult']){
    const g=duel.create('practice',0),[p,q]=g.p;
    p.face=face;q.x=p.x+face*150;
    const hits=[];
    for(let i=0;i<135;i++){
      const last=p.attack;
      duel.step(g,i===0||i===4?{press:'light'}:i===10?{press:finish}:{});
      const a=p.attack;
      if(!a)continue;
      if(a!==last&&a.follow){
        assert.equal(a.previousCut,last);
        assert.deepEqual(swordSample({...a,t:0},1.47),swordSample(last,1.47));
      }
      if(g.events.some(e=>e.type==='hit')){
        hits.push(a.key);
        assert.equal(a.t,a.cutImpact);
        const angle=t=>swordSample({...a,t},1.47)[4];
        if(a.follow===0)assert(Math.abs(angle(a.t-1)-angle(a.t+1))<.02);
        if(a.follow===1)assert(angle(a.t-1)<angle(a.t+1));
      }
    }
    assert.deepEqual(hits,['light','light',finish]);
  }
});

test('Nari returns to guard smoothly and keeps the impact pose during hit-stop',()=>{
  for(const [key,m] of Object.entries(duel.moves[0])){
    const a={key,m,follow:0,t:0};
    for(const guard of [.62,1.47]){
      const ready=swordSample(a,guard);
      let last=ready;
      for(let t=1;t<=m.total;t++){
        const pose=swordSample({...a,t},guard);
        assert(pose.every(Number.isFinite));
        assert(Math.abs(pose[4]-last[4])<.6);
        last=pose;
      }
      assert(last.every((v,i)=>Math.abs(v-ready[i])<1e-6));
    }
  }
  const g=duel.create('practice',0),[p,q]=g.p;
  q.x=p.x+207;
  duel.step(g,{press:'light'});
  const a=p.attack;
  assert(a.cutImpact>a.m.wind+1);
  for(let i=0;i<a.m.total&&!a.used;i++)duel.step(g);
  assert(a.used&&g.freeze>0);
  assert.equal(a.t,a.cutImpact);
  const contact=swordSample(a,.62);
  while(g.freeze){
    duel.step(g);
    assert.deepEqual(swordSample(a,.62),contact);
  }
});

test('buffered sword finishers require a clean first hit',()=>{
  for(const gap of [150,380]){
    const g=duel.create('local',0),[p,q]=g.p;
    g.phase='fight';q.x=p.x+gap;
    for(let t=0;t<65;t++){
      duel.step(g,t<3?{press:t===2?'heavy':'light'}:{},{guard:true});
      assert(!p.attack||!p.attack.follow);
    }
    assert.equal(q.hp,1500);
  }
});

test('optional sword captures use contact timing, blend through cancels and release to authored motion',()=>{
  const names=['hips','spine','chest','upperChest','shoulder','arm','elbow','wrist'];
  const bones=Object.fromEntries(names.map(name=>[name,new Bone()]));
  const rest=new Map(Object.values(bones).map(b=>[b,b.quaternion.clone()]));
  const frame=angle=>names.flatMap(name=>name==='arm'?[Math.sin(angle/2),0,0,Math.cos(angle/2)]:[0,0,0,1]);
  const take=sign=>({frames:[frame(0),frame(sign),frame(sign*.8),frame(0)],impact:1});
  const rig=swordMotion({bones:names,cuts:{down:take(1),power:take(1),cross:take(1),sweep:take(-1)}},bones,rest);
  const pose=a=>{rig.reset();rig.apply(a);return bones.arm.quaternion.x;};
  const first={key:'light',follow:1,t:12,cutImpact:12,m:duel.moves[0].light};
  const x=pose(first);
  assert(x>.4);
  assert.equal(pose(first),x);
  const second={...first,previousCut:first,key:'heavy',m:duel.moves[0].heavy,follow:2};
  assert.equal(pose({...second,t:0}),x);
  assert.equal(pose(second),-x);
  assert.equal(pose({...second,t:second.m.total}),0);
  for(const key of ['light','skill','ult']){
    assert.equal(pose({key,m:duel.moves[0][key],t:duel.moves[0][key].wind+1}),0);
  }
  assert.equal(pose({...first,follow:2}),0);
  assert.equal(pose(null),0);
});

test('Nari steps away without moving a stationary target or escaping through a wall',()=>{
  for(const face of [-1,1])for(const key of ['light','heavy','skill','ult']){
    for(const pinned of [false,true]){
      const g=duel.create('practice',0),[p,q]=g.p;
      p.face=face;p.x=pinned?(face===1?93:1187):640;
      const start=p.x,other=q.x=p.x+face*135;
      for(let t=0;t<80&&!p.attack?.used;t++){
        duel.step(g,t?{}:{press:key});
        assert.equal(q.x,other);
      }
      assert(p.attack.used);
      if(pinned)assert.equal(p.x,start);
      else assert((start-p.x)*face>=(key==='light'?20:40));
    }
  }
});

test('straight thrusts extend level and slashes sweep across at torso height',()=>{
  for(const [key,follow] of [['light',0],['light',1],['light',2],['heavy',0],['ult',0],['skill',0]]){
    const m=duel.moves[0][key],a={key,follow,m};
    const frames=Array.from({length:m.total+1},(_,t)=>swordSample({...a,t},.2));
    const hit=m.wind+1,ready=Math.floor(hit*.5);
    assert(frames.every(f=>Math.abs(f[4])<.65));
    assert.equal(frames[hit][6],1);
    assert(frames[ready][6]<.7);
    if(key==='light'&&follow!==1)assert(Math.abs(frames[hit][4])<.05);
    else assert(frames[hit+4][4]>frames[hit-4][4]);
  }
});

test('the rising cut leads from the hips and keeps the gaze forward',()=>{
  const hips=new Bone(),spine=new Bone(),chest=new Bone(),head=new Bone();
  hips.add(spine);spine.add(chest);chest.add(head);
  const m=duel.moves[0].light,impact=m.wind+1;
  const sample=t=>swordSample({key:'light',follow:1,m,t},.07);
  const coil=sample(4),drive=sample(7);
  const hit=sample(impact),finish=sample(impact+5);
  const progress=i=>(drive[i]-coil[i])/(hit[i]-coil[i]);
  assert(progress(7)>progress(8));
  assert(finish[8]>hit[8]+.35);
  const look=new Vector3(),q=new Quaternion();
  for(let t=0;t<=m.total;t++){
    const pose=sample(t);
    hips.rotation.y=1.02+pose[7];
    spine.rotation.set(.4,-.35,0);
    chest.rotation.set(.12,-.2,.04);
    head.rotation.set(.2,.48,0);
    turnIntoCut(spine,chest,head,pose[8]);
    look.set(0,0,1).applyQuaternion(chest.getWorldQuaternion(q));
    assert(Math.abs(Math.atan2(look.x,look.z)-(.70+pose[8]))<1e-6);
    look.set(0,0,1).applyQuaternion(head.getWorldQuaternion(q));
    assert(look.x>.84&&Math.abs(look.y)<.27);
  }
});

test('the hilt stays fixed in the palm with a bounded wrist throughout the cut',()=>{
  const elbow=new Bone(),hand=new Bone(),weapon=makeWeapon(false);
  elbow.add(hand);hand.position.x=-.212;
  const m=duel.moves[0].heavy;
  const q=new Quaternion(),local=new Quaternion(),palm=new Vector3();
  for(let t=0;t<=m.total;t++){
    const pose=swordSample({key:'heavy',m,t},.07);
    elbow.rotation.set(-.1,.4+pose[8],.2);
    weapon.rotation.set(pose[5],-.8,pose[4],'YZX');
    const wrist=hand.getWorldPosition(new Vector3());
    seatJian(hand,weapon);
    assert(hand.getWorldPosition(new Vector3()).distanceTo(wrist)<1e-7);
    assert(hand.quaternion.angleTo(new Quaternion())<=.96+1e-6);
    const grip=hand.worldToLocal(weapon.position.clone());
    hand.getWorldQuaternion(q).invert().multiply(weapon.quaternion);
    if(!t){palm.copy(grip);local.copy(q);}
    assert(palm.distanceTo(grip)<1e-6);
    assert(local.angleTo(q)<1e-6);
  }
});

test('the spinning slash turns once, spots the opponent before contact and unwinds to guard',()=>{
  const m=duel.moves[0].heavy;
  const hips=new Bone(),spine=new Bone(),chest=new Bone(),head=new Bone();
  hips.add(spine);spine.add(chest);chest.add(head);
  const look=joint=>new Vector3(0,0,1).applyQuaternion(joint.getWorldQuaternion(new Quaternion()));
  for(const cutImpact of [m.wind+1,m.wind+m.active]){
    let previous,total=0;
    for(let t=0;t<=m.total;t++){
      const a={key:'heavy',m,t,cutImpact},spin=spinSample(a),pose=swordSample(a,.07);
      hips.rotation.y=1.02+pose[7]-spin.hips;
      spine.rotation.set(.21,-.23,0);
      chest.rotation.set(.15,.2,.05);
      head.rotation.set(.1,.3,0);
      turnIntoCut(spine,chest,head,pose[8],spin);
      const gaze=look(head),torso=look(chest);
      const yaw=Math.atan2(gaze.x,gaze.z);
      if(previous!==undefined){
        const delta=Math.atan2(Math.sin(yaw-previous),Math.cos(yaw-previous));
        assert(Math.abs(delta)<.52);
        total+=delta;
      }
      previous=yaw;
      assert(gaze.angleTo(torso)<1.26);
      if(t===cutImpact-2)assert(gaze.x>.92&&torso.z<-.75);
      if(t===cutImpact)assert(gaze.x>.95&&torso.z<-.65);
    }
    assert(Math.abs(total+2*Math.PI)<1e-6);
  }
});

test('the spinning blade crosses behind Nari and keeps its projected reach during recovery',()=>{
  const m=duel.moves[0].heavy,hit=m.wind+1;
  for(const yaw of [.2,.9,1.31]){
    const tip=t=>{
      const a={key:'heavy',m,t};
      const [bearing,tilt]=spinEdge(spinSample(a),yaw,swordSample(a,.07)[4]);
      return new Vector3(Math.cos(bearing)*Math.cos(tilt),Math.sin(tilt),-Math.sin(bearing)*Math.cos(tilt));
    };
    const windup=Array.from({length:hit},(_,t)=>tip(t).x);
    assert(Math.min(...windup)<-.9);
    assert(tip(hit).z<0&&tip(m.total).z>0);
    for(let t=hit;t<=m.total;t++){
      assert(tip(t).x<=Math.cos(yaw)+1e-6);
      assert(tip(t).angleTo(tip(t-1))<.45);
    }
  }
});

test('expressions follow hit-stop and recover from a blink, attack or knockout',async()=>{
  const {expression}=await import('./expression.mjs');
  for(let id=0;id<5;id++){
    const t=184+id*17-37*id-73+4;
    const blink=expression(id,t,0,0,false);
    assert.equal(blink.Fcl_EYE_Close,1);
    assert.equal(expression(id,t,1,0,false).Fcl_EYE_Close,0);
    const hurt=expression(id,t+9,0,1,false);
    assert(hurt.Fcl_MTH_A>0&&hurt.Fcl_EYE_Close>.8);
    assert.deepEqual(hurt,expression(id,t+9,0,1,false));
    assert.equal(expression(id,t+9,0,0,true).Fcl_EYE_Close,1);
    assert.equal(expression(id,t+9,0,0,false).Fcl_EYE_Close,0);
  }
});

test('each costume batches fittings once per joint with finite geometry',async()=>{
  const {outfit}=await import('./costume.mjs');
  for(let id=0;id<5;id++){
    const bones=new Map();
    const bone=(name,side='C')=>{
      const key=side+name;
      if(!bones.has(key)){
        const b=new Bone();
        b.name=key;
        b.position.set(side==='R'?-.22:.22,-.48,0);
        bones.set(key,b);
      }
      return bones.get(key);
    };
    outfit(id,bone);
    if(id===3)assert.equal(bone("Head").children.length,0,"Hikuto fights unmasked");
    let count=0;
    for(const joint of bones.values()){
      assert(joint.children.length<=1);
      for(const mesh of joint.children){
        count++;
        const {position,color,normal}=mesh.geometry.attributes;
        assert.equal(position.count,color.count);
        assert.equal(position.count,normal.count);
        assert(position.array.every(Number.isFinite));
        assert(normal.array.every(Number.isFinite));
      }
    }
    assert(count>=1&&count<=6);
  }
});

test('Yuzo chains a palm and low kick into two distinct finishes on either side',()=>{
  for(const side of [0,1])for(const end of ['light','heavy']){
    const g=duel.create('local',side?1:4,1,Math.random,side?4:1);
    g.phase='fight';g.p[1].x=g.p[0].x+154;
    const p=g.p[side],q=g.p[1-side],hits=[];
    for(let i=0;i<94;i++){
      const input=i<3?{press:i===2?end:'light'}:{};
      duel.step(g,...(side?[{},input]:[input,{}]));
      if(g.events.some(e=>e.type==='hit'))hits.push(p.attack.form);
    }
    assert.deepEqual(hits,['palm','shin',end==='light'?'palms':'axe']);
    assert.equal(Math.abs(q.x-p.x)>220,end==='light');
  }
});

test('Yuzo needs clean contact to chain and the high crescent misses a crouch',()=>{
  for(const guard of [false,true]){
    const g=duel.create('local',4),[p,q]=g.p;
    g.phase='fight';q.x=p.x+154;
    for(let t=0;t<60;t++){
      duel.step(g,guard?(t<3?{press:'light'}:{}):t?{}:{press:'heavy'},{guard,duck:!guard});
      assert(!p.attack?.follow);
    }
    assert.equal(q.hp,1500);
  }
});

test('Fade Kick retreats on hit and block only, in both directions',()=>{
  for(const face of [-1,1])for(const result of ['miss','guard','hit']){
    const g=duel.create('local',4),[p,q]=g.p;
    g.phase='fight';p.x=640;q.x=640+face*(result==='miss'?290:180);p.face=face;
    for(let t=0;t<60;t++){
      duel.step(g,t?{}:{press:'heavy',left:face===1,right:face<0},{guard:result==='guard'});
      if(t===0)assert.equal(p.attack.form,'fade');
    }
    if(result==='miss')assert.equal(p.x,640);
    else assert((640-p.x)*face>70);
  }
});

test('Yuzo alternates kicking legs, drops the axe heel and spins once for Sky Lotus',async()=>{
  const {lotusPose}=await import('./yuzo.mjs');
  for(const [key,form,leg] of [['light','shin',0],['heavy','crescent',1],['heavy','axe',1],
    ['heavy','fade',0],['skill',null,0],['ult',null,1]]){
    const m=duel.fighters[4].lotus[form]||duel.moves[4][key];
    const frames=Array.from({length:m.total+1},(_,t)=>lotusPose({key,form,m,t}));
    const hit=frames[m.wind+1];
    assert.equal(hit.leg,leg);
    assert(hit.limbs[leg].knee<.3);
    assert.equal(hit.body.turn,key==='ult'?2*Math.PI:0);
    if(form==='axe')assert(frames[10].limbs[1].lift>hit.limbs[1].lift+.35);
    for(const f of frames){
      assert([...Object.values(f.body),...f.limbs.flatMap(Object.values)].every(Number.isFinite));
      assert(f.limbs.every(l=>l.knee>=0&&l.knee<Math.PI));
    }
  }
});

test('Sky Lotus hits at the apex and lands after a hit or miss',()=>{
  for(const gap of [154,600]){
    const g=duel.create('local',4),[p,q]=g.p;
    g.phase='fight';p.meter=100;q.x=p.x+gap;
    let apex=0,hit=false;
    for(let i=0;i<140;i++){
      duel.step(g,i?{}:{press:'ult'});
      apex=Math.max(apex,p.y);
      if(g.events.some(e=>e.type==='hit')){
        assert(p.y>50&&Math.abs(p.vy)<1);
        assert(q.vy>0);hit=true;
      }
    }
    assert.equal(hit,gap<200);
    assert(apex>50&&apex<56);
    assert.equal(p.y,0);
  }
});

test('Yuzo makes room for a soft, nearly straight knee before kick contact',async()=>{
  const {lotusPose,lotusStance}=await import('./yuzo.mjs');
  // Ankle travel in the five-fighter build, measured with contact IK off.
  for(const [key,form,ankle] of [['light','shin',125.9],['heavy','crescent',127.8],
    ['heavy','axe',140.4],['heavy','fade',152.7],['skill',null,138.7],['ult',null,141.6]]){
    const m=duel.fighters[4].lotus[form]||duel.moves[4][key];
    const a={key,form,m,t:m.wind+1};
    const pose=lotusPose(a),knee=pose.limbs[pose.leg].knee;
    assert(knee>0&&knee<.10);
    for(const distance of [135,154,167,180,225])for(const guard of [false,true]){
      const room=distance-(guard?44:24)-21;
      const stance=lotusStance(a,distance,guard);
      assert(ankle-stance<=room);
      assert(stance<=Math.max(0,ankle-room)+1);
      assert.equal(lotusStance({...a,t:0},distance,guard),0);
      assert.equal(lotusStance({...a,t:m.total},distance,guard),0);
      assert.equal(lotusStance({...a,blocked:guard},distance,!guard),stance);
    }
  }
});

test('the support foot stays level and fixed in stage space over each half-stride',()=>{
  for(const length of [45,55,59])for(let i=-100;i<100;i++){
    const t=i/100,front=stepArc(t,length,14),rear=stepArc(t+.5,length,14);
    assert(Math.min(front.y,rear.y)<1e-8);
    const start=stepArc(.5,length,14).x;
    const planted=stepArc(.5+Math.abs(t)*.5,length,14);
    assert(Math.abs(start-(planted.x+Math.abs(t)*length))<1e-8);
    const next=stepArc(t+.01,length,14);
    assert(Math.abs(next.x-front.x)<2.5);
    assert(Math.abs(next.y-front.y)<1);
  }
});

test('foot placement preserves bone lengths, ankle orientation and the knee bend direction',()=>{
  const thigh=new Bone(),shin=new Bone(),foot=new Bone();
  new Bone().add(thigh);thigh.add(shin);shin.add(foot);
  shin.position.y=-.42;foot.position.y=-.4;
  thigh.position.y=.8;
  const point=b=>b.getWorldPosition(new Vector3());
  for(const x of [-.26,0,.26]){
    plantFoot({thigh,shin,foot,front:true},x,.1,-.05,0,1);
    assert(point(foot).distanceTo(new Vector3(x,.1,-.05))<1e-6);
    assert(point(shin).x>x*.5);
    assert(Math.abs(point(thigh).distanceTo(point(shin))-.42)<1e-6);
    assert(Math.abs(point(shin).distanceTo(point(foot))-.4)<1e-6);
    assert(foot.getWorldQuaternion(new Quaternion()).angleTo(new Quaternion())<1e-6);
  }
});

test('stride uses actual travel in both directions and resets for a new round',()=>{
  for(let id=0;id<5;id++)for(const face of [-1,1]){
    const run=footwork(id),p={x:400,y:0,walk:1,face};
    const origin=run(p,0).phase;
    for(let i=1;i<=12;i++){p.x+=face*5;run(p,i);}
    const held=run(p,12);
    assert.equal(held.walk,1);
    assert.equal(run(p,13).phase,held.phase);
    assert.equal(run(p,13),run(p,13));
    p.walk=-1;
    for(let i=14;i<=25;i++){p.x-=face*5;run(p,i);}
    assert(Math.abs(run(p,25).phase-origin)<1e-8);
    assert.equal(run({...p},0).walk,0);
  }
});

test('guard, landing and dash transitions settle without moving during hit-stop',()=>{
  const run=footwork(4),p={x:0,y:0,face:1};
  run(p,0);p.guarding=true;
  assert(run(p,1).guard>0&&run(p,1).guard<1);
  assert.equal(run(p,4).guard,1);
  p.guarding=false;p.dash=8;
  assert(run(p,5).dash>0&&run(p,5).dash<1);
  p.dash=0;p.y=60;
  run(p,12);p.y=0;
  assert.equal(run(p,13).land,0);assert.equal(run(p,16).land,1);
  assert.equal(run(p,16),run(p,16));
  assert.equal(run(p,24).land,0);
});

test('a new action blends from the interrupted pose and reaches contact without delay',()=>{
  const joint=new Bone(),blend=transitions([joint]),p={face:1};
  const sample=(tick,state,yaw)=>{
    joint.rotation.set(0,yaw,0);
    blend(p,tick,state);
    return joint.quaternion.angleTo(new Quaternion());
  };
  sample(0,'ready',0);
  const guard=sample(1,'guard',1);
  assert(guard>0&&guard<.3);
  assert.equal(sample(1,'guard',1),guard);
  const attack={m:{wind:6},t:1};
  assert(sample(2,attack,1.2)>guard);
  attack.t=7;
  assert(Math.abs(sample(8,attack,1.2)-1.2)<1e-6);
  assert.equal(sample(0,'ready',0),0);
});

function castIce(key,side=0,gap=446,defense=()=>({})){
  const g=duel.create('local',side?1:2,1,Math.random,side?2:1);
  g.phase='fight';
  const p=g.p[side],q=g.p[1-side],events=[];
  p.meter=100;p.x=side?1090:190;q.x=p.x+p.face*gap;
  function tick(i){
    const caster=i?{}:{press:key},other=defense(g,p,q,i);
    duel.step(g,...(side?[other,caster]:[caster,other]));
    for(const e of g.events)events.push({...e,tick:g.tick});
  }
  return {g,p,q,events,tick,run(n=160){for(let i=0;i<n;i++)tick(i);}};
}

test('ice projectiles travel in either direction and hit once per shot at the defender',()=>{
  for(const side of [0,1])for(const key of ['light','heavy','skill','ult']){
    const {g,p,q,events,tick}=castIce(key,side);
    const {volley,damage,wind,cost}=duel.moves[2][key];
    const x=p.x,distances=[];
    for(let i=0;i<165;i++){
      tick(i);
      for(const s of g.shots){
        assert.equal(s.dir,p.face);
        assert.equal(s.x,x+p.face*(volley.hand+s.travel));
        if(!s.index)distances.push(s.travel);
      }
      for(const e of g.events.filter(e=>e.type==='hit')){
        assert.equal(e.x,q.x-24*p.face);
        assert(e.projectile);
      }
    }
    const hits=events.filter(e=>e.type==='hit');
    assert.deepEqual(hits.map(e=>e.damage),volley.damage);
    assert.equal(hits[0].tick,wind+Math.ceil((446-volley.hand-24)/volley.speed));
    assert(distances.length>9);
    assert.equal(q.hp,1500-damage);
    assert.equal(p.x,x);
    if(cost)assert(p.meter<100-cost+10);
    assert.equal(g.shots.length+g.fragments.length,0);
  }
});
test('a high dart passes a crouch, the lance catches it, and a timed jump clears the lance',()=>{
  for(const [key,defense,damage] of [
    ['light',()=>({duck:true}),0],['heavy',()=>({duck:true}),132],
    ['heavy',(g,p,q,i)=>i===19?{press:'jump'}:{},0]]){
    const {run,q}=castIce(key,0,446,defense);run();
    assert.equal(q.hp,1500-damage);
  }
});
test('a retreat extends flight time and a shot expires at its actual range',()=>{
  for(const gap of [300,500]){
    const {run,q,events,g}=castIce('light',0,gap,()=>({right:true}));run();
    assert.equal(g.shots.length,0);
    if(gap===500)assert.equal(q.hp,1500);
    else assert(events.find(e=>e.type==='hit').tick>18);
  }
});
test('a perfect parry clears a volley and a regular guard absorbs each projectile',()=>{
  for(const timed of [true,false]){
    const {run,q,events}=castIce('skill',0,446,(g,p,q,i)=>({guard:!timed||i>=28}));
    run();
    assert.equal(events.filter(e=>e.type==='hit').length,0);
    assert.equal(events.filter(e=>e.type==='block').length,timed?0:3);
    assert.equal(events.filter(e=>e.type==='parry').length,timed?1:0);
    assert.equal(q.hp,timed?1500:1493);
  }
});
test('a launched shard survives interruption while future launches stop',()=>{
  const {g,tick,q,p,events}=castIce('skill',0,446);
  for(let i=0;i<17;i++)tick(i);
  assert.equal(g.shots.length,1);
  p.attack=null;p.stun=p.stunMax=20;p.face=-1;
  for(let i=17;i<80;i++)tick(i);
  assert.equal(q.hp,1472);
  assert.equal(events.filter(e=>e.type==='hit').length,1);
  assert.equal(g.shots.length,0);
});
test('a knockout clears live shots and a new round starts with no fragments',()=>{
  const {g,run,q}=castIce('ult');q.hp=1;run(80);
  assert.equal(g.phase,'finish');assert.equal(g.shots.length,0);
  for(let t=0;t<145;t++)duel.step(g);
  assert.equal(g.round,2);assert.equal(g.fragments.length,0);
});
test('crystal geometry has finite normals and the mesh pool resets between frames',async()=>{
  const {Scene}=await import('three');
  const {icePool}=await import('./crystals.mjs');
  const scene=new Scene(),draw=icePool(scene);
  const c={x:50,y:204,dir:-1,length:90,radius:12,roll:.7,tilt:.2};
  draw([c,c]);
  const [m,n]=scene.children;
  assert.equal(m.geometry,n.geometry);
  assert(m.geometry.attributes.normal.array.every(Number.isFinite));
  assert.equal(m.position.y,516);
  assert.equal(m.scale.x,-90);
  draw([]);assert(!m.visible&&!n.visible);
  draw([c]);assert(m.visible&&!n.visible);assert.equal(scene.children.length,2);
});

test('grounded front kick chambers, holds through active frames and recovers',()=>{
  const m=duel.moves[1].heavy,take={impact:46,frames:Array(89)};
  const a={form:'front',m,t:0};
  for(let t=0;t<=m.total;t++){
    a.t=t;
    const s=strikeSample(take,a);
    assert(s.frame>=0&&s.frame<take.frames.length);
    if(t>=m.wind+1&&t<=m.wind+m.active)assert.deepEqual(s,{frame:46,weight:1});
    if(t===m.total)assert.equal(s.weight,0);
  }
});

test('extended clips are selected independently without changing the older fallback',async()=>{
  const {miroTake}=await import('./motion.mjs');
  for(const form of ['front','sweep','flying','lunge','intercept','riposte','roundhouse']){
    assert.equal(miroTake({riposte:{}},{form,key:'heavy'}),form);
  }
  assert.equal(miroTake({ironRush:{}},{key:'skill'}),'ironRush');
  assert.equal(miroTake({},{key:'skill'}),'cross');
  assert.equal(miroTake({},{key:'ult'}),'uppercut');
  assert.equal(miroTake({},{form:'riposte',key:'light'}),'cross');
});

test('Miro guard, flying kick and hurt layers use finite normalized rotations',()=>{
  const data=angles=>angles.map(a=>[0,0,0,1,0,0,0,1,Math.sin(a),0,0,Math.cos(a)]);
  const take={impact:4,frames:data([0,.1,.2,.3,.4,.4,.2,.1,0])};
  const c={...clip,front:take,flying:take,guard:take,hurtHead:take};
  const bones=Object.fromEntries(c.bones.map(name=>[name,{name,quaternion:new Quaternion()}]));
  const motion=miroMotion(c,bones,new Map(Object.values(bones).map(b=>[b,new Quaternion()])));
  const p=duel.create('practice',1).p[0];
  for(let i=0;i<60;i++){
    p.guarding=i<12;
    p.y=i>=12&&i<30?35:0;
    p.attack=p.y?{key:'heavy',form:'flying',m:duel.fighters[1].karate.flying,t:i-12}:null;
    p.stun=i>=30&&i<45?45-i:0;p.stunMax=15;
    motion.reset();motion.apply(p,i,false,false,false);
    for(const b of Object.values(bones)){
      assert(b.quaternion.toArray().every(Number.isFinite));
      assert(Math.abs(b.quaternion.length()-1)<1e-6);
    }
  }
});

test('Miro crouching jab uses the jab rather than the old sweep capture',()=>{
  const names=['J_Bip_C_Hips','J_Bip_C_Spine','J_Bip_L_Hand','J_Bip_R_Shoulder','J_Bip_L_UpperLeg'];
  const flat=[0,0,0,1],rot=[0,Math.sin(.5),0,Math.cos(.5)];
  const idle=Array.from({length:30},()=>names.flatMap(()=>flat));
  const capture=names.flatMap(()=>rot);
  const data={bones:names,idle,jab:idle,impact:5,sweep:{frames:Array.from({length:20},()=>capture),impact:8}};
  const bones=Object.fromEntries(names.map(name=>[name,{name,quaternion:new Quaternion()}]));
  const motion=miroMotion(data,bones,new Map(Object.values(bones).map(b=>[b,new Quaternion()])));
  const p=duel.create('practice',1).p[0],m=duel.fighters[1].karate.lowJab;
  p.attack={key:'heavy',form:'lowJab',m,t:m.wind+1};
  motion.reset();motion.apply(p,0,false,false,false);
  for(const name of names.slice(2,4))assert(bones[name].quaternion.angleTo(new Quaternion())<1e-6);
  for(const name of [names[0],names[4]])assert(bones[name].quaternion.angleTo(new Quaternion())<1e-6);
});

test('Miro one-two is a complete two-punch combo without needing a third input',()=>{
  for(const reverse of [true,false]){
    const g=spar(138,reverse),hits=[];
    for(let i=0;i<65;i++){
      duel.step(g,i===0||i===6?{press:'light'}:{});
      if(g.events.some(e=>e.type==='hit'))hits.push(g.p[0].attack.form);
    }
    assert.deepEqual(hits,['jab','cross']);
    assert.equal(g.p[0].attack,null);
  }
});

test('new snap kicks chamber before contact, extend at impact and retract before landing',async()=>{
  const {kickPhase}=await import('./miro-kicks.mjs');
  for(const form of ['flying']){
    const m=duel.fighters[1].karate[form],a={form,m,t:0};
    assert.equal(kickPhase(a).lift,0);
    a.t=Math.floor((m.wind+1)*.48);
    const chamber=kickPhase(a);
    assert(chamber.lift>.85&&chamber.snap===0);
    a.t=m.wind+1;
    assert.equal(kickPhase(a).snap,1);
    a.t=Math.ceil(m.wind+1+(m.total-m.wind-1)*.5);
    assert.equal(kickPhase(a).snap,0);
    a.t=m.total;
    assert.equal(kickPhase(a).lift,0);
  }
});

test('early Miro jump kick connects near the apex of a compact jump',()=>{
  for(const reverse of [false,true]){
    const g=spar(200,reverse),p=g.p[0];
    duel.step(g,{press:'jump'});duel.step(g,{press:'heavy'});
    for(let i=0;i<24&&!p.attack.used;i++)duel.step(g);
    assert(p.attack.used);
    assert(p.y>65&&p.y<120);
    assert(Math.abs(p.vy)<3);
  }
});

test('both down attack inputs select a crouching jab without kick spacing',()=>{
  for(const key of ['light','heavy'])for(const reverse of [true,false]){
    const g=spar(138,reverse),p=g.p[0];
    duel.step(g,{press:key,duck:true});
    assert.equal(p.attack.form,'lowJab');
    assert.equal(p.attack.kickGap,undefined);
    for(let i=0;i<20&&!p.attack.used;i++)duel.step(g);
    assert(p.attack.used);
    assert.equal(g.p[1].hp,1500-duel.fighters[1].karate.lowJab.damage);
  }
});

test('Miro normal jump completes one extended flip without an early kick being forced',()=>{
  for(const face of [1,-1]){
    const g=spar(300,face===-1),p=g.p[0];
    duel.step(g,{press:'jump'});assert.equal(p.flip.age,0);
    let peak=0,frames=0;
    while(p.y>0&&frames++<65){peak=Math.max(peak,p.y);duel.step(g);}
    assert(peak>175&&peak<205&&frames>=45&&frames<52);
    assert.equal(p.flip,null);assert.equal(p.y,0);
    duel.step(g,{press:'jump'});duel.step(g,{press:'heavy'});
    assert.equal(p.attack.form,'flying');assert.equal(p.flip,null);
  }
});

test('Mountain Breaker lifts the opponent higher on clean hit but does not launch on block',()=>{
  for(const blocked of [false,true]){
    const g=spar(154),[p,q]=g.p;p.meter=100;
    for(let i=0;i<100&&!g.ultimateHit;i++)duel.step(g,i===0?{press:'ult'}:{},{guard:blocked});
    if(!blocked)assert(g.ultimateHit);
    assert.equal(q.vy,blocked?0:21);
  }
});

test('Mountain Breaker delivers six separate strikes and only launches on the finisher',()=>{
  for(const reverse of [true,false]){
    const g=spar(150,reverse),[p,q]=g.p;p.meter=100;
    const hits=[];
    for(let i=0;i<130;i++){
      duel.step(g,i===0?{press:'ult'}:{});
      for(const e of g.events)if(e.type==='hit'){
        hits.push(e);assert.equal(q.vy,e.finisher?21:0);
        assert.equal(e.barrage,true);
      }
    }
    assert.deepEqual(hits.map(e=>e.damage),duel.moves[1].ult.barrage.damage);
    assert.equal(q.hp,q.maxHp-duel.moves[1].ult.damage);
    assert.equal(hits.filter(e=>e.finisher).length,1);
  }
});

test('a missed or blocked barrage opener cannot generate automatic follow-up damage',()=>{
  for(const blocked of [false,true]){
    const g=spar(blocked?150:780),[p,q]=g.p;p.meter=100;
    let hits=0,blocks=0;
    for(let i=0;i<120;i++){
      duel.step(g,i===0?{press:'ult'}:{},{guard:blocked});
      hits+=g.events.filter(e=>e.type==='hit').length;
      blocks+=g.events.filter(e=>e.type==='block').length;
    }
    assert.equal(hits,0);assert.equal(blocks,blocked?1:0);
  }
});

test('all fighters start with 1500 health and practice restores the new maximum',()=>{
  for(const id of duel.fighters.keys()){
    const g=duel.create('practice',id);
    for(const p of g.p)assert.equal(p.hp,p.maxHp);
    assert.equal(g.p[0].maxHp,1500);
    g.p[1].hp=10;duel.step(g);assert.equal(g.p[1].hp,1500);
  }
});

test('jump selects backward or forward rotation relative to opponent on either side',()=>{
  for(const face of [1,-1])for(const direction of [1,-1]){
    const g=spar(350,face===-1),p=g.p[0];
    duel.step(g,{press:'jump',[direction*face===1?'right':'left']:true});
    assert.equal(p.flip.direction,direction);
    for(let i=0;i<20;i++)duel.step(g);
    assert.equal(p.flip.direction,direction);
  }
});

test('double-tap forward dashes once for every fighter, facing either direction',()=>{
  for(const id of duel.fighters.keys())for(const face of [-1,1]){
    const g=duel.create('local',id),[p,q]=g.p;
    g.phase='fight';p.x=640-face*230;q.x=640+face*230;p.face=face;
    const forward=face===1?{right:true}:{left:true};
    duel.step(g,forward);assert.equal(p.dash,0);
    duel.step(g);const start=p.x;
    duel.step(g,forward);assert.equal(p.dash,11);
    assert(g.events.some(e=>e.type==='dash'));
    assert.equal(p.dashDir,face);
    let count=1;
    for(let i=0;i<20;i++){
      duel.step(g,forward);
      count+=g.events.filter(e=>e.type==='dash').length;
    }
    assert.equal(count,1);
    assert((p.x-start)*face>140);
    assert.equal(p.dash,0);
    assert(!p.roll);
    duel.step(g);duel.step(g,forward);duel.step(g);duel.step(g,forward);
    assert.equal(p.dash,0);
  }
});

test('forward dash requires two fresh taps within the window and no guard or duck',()=>{
  for(const modifier of [{},{guard:true},{duck:true}]){
    const g=spar(400),[p]=g.p;
    duel.step(g,{right:true});
    for(let i=0;i<(modifier.guard||modifier.duck?1:18);i++)duel.step(g);
    duel.step(g,{right:true,...modifier});
    assert.equal(p.dash,0);
  }
  const g=spar(400);
  for(let i=0;i<24;i++){
    duel.step(g,{right:true});
    assert.equal(g.p[0].dash,0);
  }
});

test('Miro retains the lunge after completing a forward dash',()=>{
  const g=spar(400),[p]=g.p;
  duel.step(g,{right:true});duel.step(g);duel.step(g,{right:true});
  while(p.dash)duel.step(g);
  duel.step(g,{press:'light'});
  assert.equal(p.attack.form,'lunge');
});
