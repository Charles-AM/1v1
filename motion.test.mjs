import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion} from 'three';
import {miroMotion,jabSample} from './motion.mjs';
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
