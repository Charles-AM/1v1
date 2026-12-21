'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {themes,resolveTheme,create}=require('./music.js');

test('all five scores loop on complete bars and match game screens',()=>{
  assert.equal(resolveTheme('guide','summit'),themes.menu);
  assert.equal(resolveTheme('over','siege'),themes.over);
  for(const stage of ['terrace','summit','siege']){
    assert.equal(resolveTheme('fight',stage),themes[stage]);
    assert.equal(resolveTheme('pause',stage),themes[stage]);
  }
  for(const theme of Object.values(themes)){
    assert.equal(theme.length%16,0);
    for(const pattern of Object.values(theme).filter(Array.isArray)){
      assert.equal(pattern.length,theme.length);
      assert(pattern.every(Number.isFinite));
    }
  }
});

test('one music clock respects pause, mute, hidden tabs and ultimate ducking',t=>{
  const clocks=[],starts=[],targets=[];
  t.mock.method(global,'setInterval',fn=>clocks.push(fn));
  t.mock.method(global,'clearInterval',id=>assert.equal(id,1));
  const param={
    setValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){},
    setTargetAtTime(value,time){targets.push([value,time]);}
  };
  const node=()=>({gain:param,frequency:param,Q:{},ratio:{},threshold:{},
    connect(){},start(time){starts.push(time);},stop(){}});
  const ctx={currentTime:0,state:'running',sampleRate:48000,createGain:node,
    createBuffer:()=>({getChannelData:()=>new Float32Array(16)}),
    createBiquadFilter:node,createDynamicsCompressor:node,createOscillator:node,createBufferSource:node};
  const score=create();
  score.attach(ctx);score.attach(ctx);
  assert.equal(clocks.length,1);
  const [tick]=clocks;
  tick();assert(starts.length>0);
  score.setState({screen:'fight',stage:'siege',intense:true});
  ctx.currentTime=1;tick();
  score.duck(.95);
  assert.deepEqual(targets.slice(-2),[[.25,1],[1,1.95]]);
  score.setState({screen:'pause'});
  assert.deepEqual(targets.slice(-2),[[themes.siege.gain*.32,1],[680,1]]);
  score.setState({screen:'fight'});
  for(const key of ['muted','hidden']){
    score.setState({[key]:true});
    const count=starts.length;
    ctx.currentTime+=3;tick();assert.equal(starts.length,count);
    score.setState({[key]:false});
    for(let i=0;i<40;i++){ctx.currentTime+=.025;tick();}
    assert(starts.length>count);
    assert(starts.slice(count).every(time=>time>=ctx.currentTime-1-1e-6));
  }
  score.stop();
});
