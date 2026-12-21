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

test('ultimate charge is audible and the contact frame is silent in both builds',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const source=fs.readFileSync(__dirname+'/game.js','utf8');
  // Run the game effects dispatcher with a recording sound sink.
  const sounds=[];
  const ui={sparks:[],shake:0};
  const context=vm.createContext({ui,reduced:false,sound:(...args)=>sounds.push(args),
    score:{duck(){}},Duel:{fighters:[{glow:'#fff',color:'#ddd'}]}});
  vm.runInContext(source.slice(source.indexOf('  function ultimateCharge'),source.indexOf('  const score='))+
    source.slice(source.indexOf('  function effects'),source.indexOf('  function release')),context);
  const play=(...events)=>context.effects({p:[{id:0}],events});
  for(const rig of [false,true]){
    ui.rig=rig;sounds.length=0;
    play({type:'charge',key:'ult',side:0});
    assert(sounds.length>0);
    sounds.length=0;
    for(const type of ['hit','block','parry']){
      play({type:'swing',key:'ult',side:0},{type,key:'ult',side:0});
      assert.equal(sounds.length,0);
    }
    play({type:'hit',key:'heavy',side:0});
    assert(sounds.length>0);
  }
});

test('Miro I and each O barrage hit use ordinary punch impact without activation audio',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const source=fs.readFileSync(__dirname+'/game.js','utf8'),sounds=[],ducks=[];
  const ui={sparks:[],shake:0,rig:true};
  const context=vm.createContext({ui,reduced:false,sound:(...a)=>sounds.push(a),
    score:{duck:(...a)=>ducks.push(a)},Duel:{fighters:[{}, {glow:'#aed9ff',color:'#528aff'}]}});
  vm.runInContext(source.slice(source.indexOf('  function ultimateCharge'),source.indexOf('  const score='))+
    source.slice(source.indexOf('  function effects'),source.indexOf('  function release')),context);
  const play=(key,type)=>context.effects({p:[{id:1}],events:[{key,type,side:0,x:0,y:0}]});
  for(const type of ['charge','swing','hit','block','parry'])play('ult',type);
  for(const type of ['charge','swing'])play('skill',type);
  assert.equal(sounds.length,0);assert.equal(ducks.length,0);
  play('skill','hit');const impact=sounds.splice(0);
  play('light','hit');assert.deepEqual(sounds.splice(0),impact);
  assert(impact.length>0);
  for(let i=0;i<6;i++){
    context.effects({p:[{id:1}],events:[{key:'ult',type:'hit',side:0,x:0,y:0,barrage:true,finisher:i===5}]});
    assert.deepEqual(sounds.splice(0),impact);
  }
  assert(!ui.sparks.some(s=>['#aed9ff','#528aff'].includes(s.color)));
  play('light','hit');play('heavy','swing');assert(sounds.length>0);
});
