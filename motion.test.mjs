import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion} from 'three';
import {miroMotion,jabSample,strikeSample} from './motion.mjs';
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
    assert.equal(rival.hp,1000);
    assert(jabSample(clip,p.attack).frame<clip.impact);
    duel.step(g);
  }
  assert.equal(rival.hp,1000-m.damage);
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
    assert.equal(g.p[1].hp,1000);
  }
});
test('sweep misses a jump, flying kick moves forward, double tap lunges toward the rival',()=>{
  for(const reverse of [false,true]){
    const g=spar(135,reverse);
    duel.step(g,{duck:true,press:'heavy'},{press:'jump'});
    assert.equal(g.p[0].attack.form,'sweep');
    for(let i=0;i<25;i++)duel.step(g);
    assert.equal(g.p[1].hp,1000);
    const h=spar(200,reverse);
    duel.step(h,{press:'jump'});duel.step(h,{press:'heavy'});
    assert.equal(h.p[0].attack.form,'flying');
    for(let i=0;i<20;i++)duel.step(h);
    assert(h.p[1].hp<1000);
    const k=spar(235,reverse),dir=reverse?{left:true}:{right:true};
    duel.step(k,dir);duel.step(k);duel.step(k,{...dir,press:'light'});
    assert.equal(k.p[0].attack.form,'lunge');
    for(let i=0;i<20;i++)duel.step(k);
    assert(k.p[1].hp<1000);
  }
});
test('Itto-Kami intercept punishes a timed strike and leaves a whiff vulnerable',()=>{
  for(const timed of [true,false]){
    const g=spar(139);
    for(let i=0;i<35;i++)duel.step(g,i===(timed?5:0)?{guard:true,press:'light'}:{},i===0?{press:'light'}:{});
    assert.equal(g.p[0].hp===1000,timed);
    assert.equal(g.p[1].hp<1000,timed);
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
  assert.equal(g.p[0].hp,1000);
});
