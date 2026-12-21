'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const touch=matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>0;
  const ui={screen:'menu',hero:0,opponent:1,slot:0,mode:'cpu',level:1,hover:null,muted:false,musicOff:false,time:0,
    shake:0,game:null,touch,sparks:[]};
  const layer=document.createElement('canvas');
  // Keep logical combat coordinates fixed. Match high-density screens up
  // to 1080p on desktop, with a smaller GPU budget for touch devices.
  const displayWidth=$('arena').getBoundingClientRect().width*(window.devicePixelRatio||1);
  const density=window.loadFighters?Math.max(1,Math.min(touch?1.125:1.5,Math.ceil(displayWidth/160)/8)):1;
  layer.width=$('arena').width=1280*density;
  layer.height=$('arena').height=720*density;
  const images={rivals:$('rivals')};
  for(const stage of arenas)images[stage.id]=$(stage.id);
  ui.stage=arenas[0];
  try{
    ui.musicOff=localStorage.getItem('arc-clash-music')==='off';
    ui.muted=localStorage.getItem('arc-clash-muted')==='yes';
    const saved=localStorage.getItem('arc-clash-arena');
    ui.stage=arenas.find(stage=>stage.id===saved)||ui.stage;
  }catch{} // Storage is optional for local files.
  const draw=createView($('arena'),layer,images);
  const inputs=[{},{}], buttons=$('buttons');
  const arrows={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',ArrowDown:'duck'};
  const wasd={KeyA:'left',KeyD:'right',KeyW:'jump',KeyS:'duck'};
  const keypad={Numpad4:'left',Numpad6:'right',Numpad8:'jump',Numpad2:'duck'};
  const p1={...arrows,KeyJ:'light',KeyK:'heavy',KeyL:'guard',KeyU:'dash',KeyI:'skill',KeyO:'ult'};
  const p2={...wasd,Digit1:'light',Digit2:'heavy',Digit3:'guard',Digit4:'dash',Digit5:'skill',Digit6:'ult'};
  const solo={...p1,...wasd,...keypad};
  const held=new Map();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  ui.reduced=reduced;
  let audio,returnTo='menu',last=0,accumulator=0,buttonState='',force=true;
  function sound(hz,stop,duration,type='sine',volume=.08,delay=0){
    if(ui.muted||!audio)return;
    const t=audio.currentTime+delay, osc=audio.createOscillator(),gain=audio.createGain();
    osc.type=type;osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(stop,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(volume,t+.007);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(t+duration);
  }
  function ultimateSound(id,impact){
    if(!audio||ui.muted)return;
    const pitch=[784,147,1175,415,587][id];
    if(!impact){
      sound(69,138,.48,'triangle',.14);
      sound(pitch*.35,pitch,.42,'sine',.062);
      sound(pitch*.7,pitch*1.5,.32,'sine',.036,.11);
      return;
    }
    // A short filtered crack over a falling bass note and a fighter-specific tail.
    const now=audio.currentTime,buf=audio.createBuffer(1,Math.floor(audio.sampleRate*.32),audio.sampleRate);
    const data=buf.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length)**5;
    const noise=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
    noise.buffer=buf;filter.type='lowpass';
    filter.frequency.setValueAtTime([8300,3200,11500,7100,5400][id],now);
    filter.frequency.exponentialRampToValueAtTime(380,now+.23);
    gain.gain.value=.28;noise.connect(filter);filter.connect(gain);gain.connect(audio.destination);noise.start();
    sound(154,32,.53,'sine',.32);
    sound(85,29,.54,'triangle',.24,.13);
    const notes=[[1.5,2,1],[1,.5,.25],[2,2.5,3,4],[2,1,.5],[1,1.5,2,3]][id];
    notes.forEach((n,i)=>sound(pitch*n,pitch*n*(id===2?.98:id===3?.24:.63),
      id===2?.44:.21,id===1?'triangle':'sine',.073/(1+i*.25),i*.057));
  }
  function skillSound(id,hit){
    const tone=[820,115,1480,470,690][id];
    if(!hit){
      sound(tone*.42,tone*1.55,.18,'triangle',.095);
      sound(94,165,.16,'sine',.08);
      return;
    }
    sound(tone*1.6,tone*(id===2?.93:.29),.2,'triangle',.12);
    sound(112,34,.23,'sine',.22);
    if(id===2||id===0)sound(tone*1.67,tone*1.31,.26,'sine',.05,.06);
    if(id===1)sound(81,29,.19,'triangle',.19,.056);
  }
  const score=Music.create();
  let intense=false;
  function climax(){
    const g=ui.game;
    return ui.screen==='fight'&&g.phase==='fight'&&ui.mode!=='practice'&&
      (g.remaining<=15*60||g.p.some(p=>p.hp<=250));
  }
  function mixScore(){
    intense=climax();
    score.setState({screen:ui.screen,stage:ui.stage.id,intense,
      muted:ui.muted||ui.musicOff,hidden:document.hidden});
  }
  function unlock(){
    if(!window.AudioContext)return;
    try{
      if(!audio){
        audio=new AudioContext();
        mixScore();
        score.attach(audio);
      }
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{ui.muted=true;}
  }
  function effects(g){
    for(const s of ui.sparks){s.x+=s.vx;s.y+=s.vy;s.vy-=.5;s.life--;s.age++;}
    ui.sparks=ui.sparks.filter(s=>s.life>0);
    ui.shake*=-.65;
    if(g.phase==='intro'&&g.delay===40)sound(560,140,.38,'triangle',.2);
    for(const e of g.events){
      if(e.type==='swing')sound(490,45,.135,'triangle');
      if(e.type==='roll')sound(124,43,.22,'triangle',.12);
      if(e.type==='dash')sound(172,55,.16,'triangle');
      if(e.type==='charge'){
        if(e.key==='ult')score.duck(.95);
        if(e.key==='ult'&&ui.rig)ultimateSound(g.p[e.side].id,false);
        else if(ui.rig)skillSound(g.p[e.side].id,false);
        else sound(160,760,.32,'sine',.06);
      }
      if(e.type==='land')sound(92,41,.14);
      if(e.type==='end')sound(230,35,.84,'triangle',.21);
      if(!['hit','block','parry'].includes(e.type))continue;
      const hit=e.type==='hit',parry=e.type==='parry';
      if(!reduced)ui.shake=hit?(e.key==='light'?3:8):2;
      if(hit&&e.key==='ult'&&ui.rig){
        ultimateSound(g.p[e.side].id,true);
        continue;
      }
      if(hit){
        sound(181,37,.22,'sine',.29);
        sound(630,55,.13,'sawtooth',.053);
      }else sound(parry?1700:840,parry?900:450,.27,'triangle',.15);
      const power=hit&&(e.key==='skill'||e.key==='ult');
      const colors=power?['#ffffff',Duel.fighters[g.p[e.side].id].glow,Duel.fighters[g.p[e.side].id].color]:
        ['#fffde6',hit?'#ffab37':'#98f2ff','#fff8ce'];
      if(power&&ui.rig)skillSound(g.p[e.side].id,true);
      else if(power)sound(e.key==='ult'?97:136,28,e.key==='ult'?.54:.32,'triangle',.35);
      const physical=ui.rig&&hit&&!power;
      const contactColors=physical&&g.p[e.side].id===2?['#c4faff','#6cdafb','#ffffff']:colors;
      const count=reduced?5:physical?(e.key==='heavy'?16:9):31;
      for(let i=0;i<count;i++){
        const angle=Math.random()*Math.PI*2, speed=3+Math.random()*(physical?7:13);
        ui.sparks.push({x:e.x,y:e.y,source:e.side,age:0,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
          color:contactColors[i%3],life:6+Math.random()*(physical?5:11)});
      }
    }
  }
  function release(){
    held.clear();inputs[0]={};inputs[1]={};
    document.querySelectorAll('.held').forEach(n=>n.classList.remove('held'));
  }
  function input(key,side,action,down){
    if(ui.screen!=='fight')return;
    if(down){
      if(held.has(key))return;
      held.set(key,{side,action});
      if(action==='left'||action==='right')inputs[side].tap=action==='left'?-1:1;
      if(['left','right','guard','duck'].includes(action))inputs[side][action]=true;
      else{
        const state=inputs[side];
        if(Duel.fighters[ui.game.p[side].id].karate&&
          ((action==='jump'&&state.press==='heavy')||(action==='heavy'&&state.press==='jump'))){
          state.jumpWithKick=true;state.press='heavy';
        }else state.press=action;
      }
    }else{
      held.delete(key);
      if(![...held.values()].some(v=>v.side===side&&v.action===action))inputs[side][action]=false;
    }
  }
  function change(screen){
    release();ui.hover=null;ui.screen=screen;force=true;
    $('pad').hidden=!(screen==='fight'&&touch);
    document.title='Arc Clash | '+(screen==='menu'?'Fighter Select':ui.stage.name);
    $('live').textContent=screen==='fight'?Duel.fighters[ui.hero].name+' versus '+Duel.fighters[ui.opponent].name+' at '+ui.stage.name:
      screen==='over'?Duel.fighters[ui.game.p[ui.game.winner].id].name+' wins':screen;
    mixScore();
    buttonState='';
  }
  function activate(id){
    unlock();
    if(id==='sound'||id==='music'){
      if(id==='sound')ui.muted=!ui.muted;
      else ui.musicOff=!ui.musicOff;
      mixScore();
      try{
        localStorage.setItem('arc-clash-music',ui.musicOff?'off':'on');
        localStorage.setItem('arc-clash-muted',ui.muted?'yes':'no');
      }catch{}
    }
    sound(390,520,.095,'sine',.045);
    if(id==='skill'||id==='ult'){
      if(ui.screen==='fight'&&ui.mode==='practice')inputs[0].press=id;
    }else if(id==='play'||id==='restart'){
      ui.game=Duel.create(ui.mode,ui.hero,ui.level,Math.random,ui.opponent);
      ui.sparks=[];ui.shake=0;change('fight');
    }else if(id==='drill'){
      ui.game.drill=!ui.game.drill;
    }else if(id==='reset'){
      const drill=ui.game.drill;
      activate('restart');
      ui.game.drill=drill;
    }else if(id==='pause'||id==='resume'||id==='menu'){
      change(id==='resume'?'fight':id);
    }else if(id==='help'||id==='guide'){
      returnTo=ui.screen;change('guide');
    }else if(id==='back')change(returnTo);
    else if(id==='level')ui.level=(ui.level+1)%3;
    else if(id.startsWith('stage-')){
      ui.stage=arenas.find(stage=>stage.id===id.slice(6));
      $('live').textContent=ui.stage.name+' selected';
      try{localStorage.setItem('arc-clash-arena',ui.stage.id);}catch{}
    }
    else if(id==='side0'||id==='side1')ui.slot=Number(id[4]);
    else if(id.startsWith('pick')){
      const i=Number(id[4]);
      if(!ui.rig){ui.hero=i;ui.opponent=1-i;}
      else{
        const side=ui.slot?'opponent':'hero',other=ui.slot?'hero':'opponent';
        if(i===ui[other])ui[other]=ui[side];
        ui[side]=i;
      }
    }
    else if(['cpu','local','practice'].includes(id))ui.mode=id;
    force=true;
  }
  // Transparent native buttons track the drawn controls at any canvas scale.
  function sync(items){
    const state=ui.stage.id+items.map(it=>it.id+it.label).join('/');
    if(state===buttonState)return;
    buttonState=state;
    buttons.replaceChildren();
    for(const {id,x,y,w,h,label} of items){
      const el=document.createElement('button');
      el.ariaLabel=label;el.dataset.id=id;
      if(id.startsWith('stage-'))el.setAttribute('aria-pressed',String(id==='stage-'+ui.stage.id));
      Object.assign(el.style,{left:x/12.8+'%',top:y/7.2+'%',width:w/12.8+'%',height:h/7.2+'%'});
      el.onmouseenter=el.onfocus=()=>{ui.hover=id;force=true;};
      el.onmouseleave=el.onblur=()=>{ui.hover=null;force=true;};
      el.onclick=()=>{el.blur();activate(id);};
      buttons.append(el);
    }
  }
  document.addEventListener('keydown',ev=>{
    if(ev.metaKey||ev.ctrlKey||ev.altKey)return;
    if(ev.code==='Escape'&&!ev.repeat){
      const target={guide:'back',fight:'pause',pause:'resume',over:'menu'}[ui.screen];
      if(target)activate(target);
      return;
    }
    if(ui.screen!=='fight'){
      if(ev.code==='Enter' && !ev.repeat && ev.target.tagName!=='BUTTON'){
        const action={menu:'play',over:'play',pause:'resume',guide:'back'}[ui.screen];
        if(action)activate(action);
      }
      return;
    }
    if(ui.mode==='practice'&&Duel.fighters[ui.hero].training&&['KeyR','KeyT'].includes(ev.code)){
      if(!ev.repeat)activate(ev.code==='KeyR'?'reset':'drill');
      return;
    }
    const local=ui.mode==='local';
    const code=local?ev.code.replace(/^Numpad/,'Digit'):ev.code;
    const side=local&&p2[code]?1:0;
    const action=(local?(side?p2:p1):solo)[code];
    if(!action)return;
    ev.preventDefault();
    if(!ev.repeat)input(ev.code,side,action,true);
  });
  document.addEventListener('keyup',ev=>{
    const info=held.get(ev.code);
    if(info)input(ev.code,info.side,info.action,false);
  });
  for(const el of document.querySelectorAll('[data-input]')){
    el.onpointerdown=ev=>{
      ev.preventDefault();
      el.setPointerCapture(ev.pointerId);
      el.classList.add('held');input(ev.pointerId,0,el.dataset.input,true);
    };
    el.onlostpointercapture=ev=>{
      el.classList.remove('held');input(ev.pointerId,0,el.dataset.input,false);
    };
  }
  function blur(){
    if(ui.screen==='fight')change('pause');
    last=0;
  }
  addEventListener('blur',blur);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)blur();mixScore();});
  const step=1000/60;
  function frame(now){
    const dt=last?Math.min(now-last,100):step;
    last=now;accumulator+=dt;
    let dirty=force;
    while(accumulator>=step){
      accumulator-=step;
      if(ui.screen==='fight'){
        Duel.step(ui.game,...inputs);
        inputs[0].tap=inputs[1].tap=0;
        inputs[0].press=inputs[1].press=null;
        inputs[0].jumpWithKick=inputs[1].jumpWithKick=false;
        effects(ui.game);
        if(intense!==climax())mixScore();
        if(ui.game.phase==='over')change('over');
        dirty=true;
      }else if(ui.screen==='menu'&&!reduced){
        ui.time++;if(ui.time%3===0)dirty=true;
      }
    }
    if(dirty){sync(draw(ui));force=false;}
    requestAnimationFrame(frame);
  }
  async function init(){
    await Promise.all(Object.values(images).map(im=>im.decode()));
    if(window.loadFighters){
      $('load').textContent='Preparing five fighters…';
      ui.rig=await window.loadFighters(layer);
      installRoster(Duel);
    }
  }
  init().then(()=>{
    $('load').hidden=true;requestAnimationFrame(frame);
  }).catch(()=>{$('load').textContent='Art could not load. Reopen the complete game folder or offline file.';});
})();
