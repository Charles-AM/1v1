const {test}=require('node:test');
const assert=require('node:assert/strict');
const {step,create,moves}=require('./combat.js');
function fight(id=0,distance=140){
  const g=create('local',id);
  g.phase='fight';
  g.p[0].x=460;g.p[1].x=460+distance;
  return g;
}
function run(g,n,left,right){
  for(let i=0;i<n;i++)step(g,left,right);
}
for(const id of [0,1]){
  for(const key of ['light','heavy','skill','ult']){
    test('fighter '+id+' '+key+' hits once, after windup',()=>{
      const g=fight(id);g.p[0].meter=100;
      const m=moves[id][key];
      step(g,{press:key});
      run(g,m.wind-1+g.freeze);
      assert.equal(g.p[1].hp,1500);
      step(g);
      assert.equal(g.p[1].hp,1500-m.damage);
      run(g,80);
      assert.equal(g.p[1].hp,1500-m.damage);
    });
  }
}
test('whiff and focus requirement',()=>{
  const g=fight(0,560);
  step(g,{press:'ult'});assert(!g.p[0].attack);
  step(g,{press:'skill'});run(g,80);
  assert.equal(g.p[1].hp,1500);assert(g.p[0].meter<30);
});
test('late guard parries, early guard blocks, depleted guard breaks',()=>{
  const g=fight();
  step(g,{press:'heavy'});run(g,18);run(g,3,{},{guard:true});
  assert(g.p[0].stun>0);assert.equal(g.p[1].hp,1500);assert.equal(g.p[1].guard,100);
  for(const initial of [100,30]){
    const h=fight();h.p[1].guard=initial;
    step(h,{press:'heavy'},{guard:true});run(h,21,{},{guard:true});
    const b=h.p[1];
    if(initial===100){assert.equal(b.guard,51);assert.equal(b.stun,0);}
    else{assert.equal(b.notice,'GUARD BREAK');assert(b.stun>0);}
  }
});
test('a confirmed light chains to a second hit using the input buffer',()=>{
  const g=fight();step(g,{press:'light'});run(g,9);
  step(g,{press:'light'});run(g,22);
  assert.equal(g.p[0].combo,2);
});
test('jump crosses above an attack and the fighters turn',()=>{
  const g=fight(1,125);
  step(g,{press:'jump',right:true});run(g,9,{right:true});
  step(g,{right:true},{press:'light'});run(g,50,{right:true});
  assert.equal(g.p[0].hp,1500);assert.equal(g.p[0].y,0);
  assert.equal(g.p[0].face,-1);assert.equal(g.p[1].face,1);
});
test('dash cannot tunnel through a grounded fighter or arena edge',()=>{
  const g=fight();
  step(g,{press:'dash'});run(g,15);
  assert(g.p[1].x-g.p[0].x>=117);
  run(g,500,{left:true},{right:true});
  assert.equal(g.p[0].x,93);assert.equal(g.p[1].x,1187);
});
test('simultaneous hits trade, double KO is a draw',()=>{
  const g=fight();
  g.p.forEach(p=>p.hp=10);
  step(g,{press:'light'});step(g);step(g,{},{press:'light'});run(g,7);
  assert.equal(g.phase,'finish');assert.equal(g.winner,-1);
  assert.deepEqual(g.wins,[0,0]);
});
test('timeout awards rounds, first to two ends the game',()=>{
  const g=fight();
  for(let i=0;i<2;i++){
    g.remaining=1;g.p[1].hp=810;step(g);assert.equal(g.wins[0],i+1);
    run(g,126+102);
  }
  assert.equal(g.phase,'over');assert.equal(g.winner,0);
});
test('training resets the dummy and refills focus',()=>{
  const g=create('practice',1);g.p[1].x=g.p[0].x+166;
  step(g,{press:'ult'});run(g,55);assert(g.p[1].hp<1500);
  run(g,150);assert.equal(g.p[1].hp,1500);assert.equal(g.p[0].meter,100);
  assert.equal(g.remaining,4500);
});
test('both CPU fighters can finish a match on each level',()=>{
  for(const id of [0,1])for(const level of [0,1,2]){
    let seed=1;
    const g=create('cpu',id,level,()=>((seed=seed*16807%2147483647)/2147483647));
    run(g,12000);
    assert.equal(g.phase,'over');assert.equal(g.winner,1);
  }
});

test('all five fighters support all pairings, round resets and move windows',()=>{
  const duel=require('./combat.js');
  const oldRoster=duel.fighters.slice(),oldMoves=duel.moves.slice();
  try {
    require('./roster.js')(duel);
    assert.equal(duel.fighters.length,5);
    for(let hero=0;hero<5;hero++)for(let opponent=0;opponent<5;opponent++){
      if(hero===opponent)continue;
      const game=create('local',hero,1,Math.random,opponent);
      game.phase='fight';game.remaining=1;
      step(game);run(game,126);
      assert.deepEqual(game.p.map(p=>p.id),[hero,opponent]);
      for(const [key,m] of Object.entries(moves[hero])){
        const g=create('local',hero,1,Math.random,opponent);
        g.phase='fight';g.p[0].meter=100;g.p[1].x=g.p[0].x+139;
        step(g,{press:key});run(g,m.wind-1+g.freeze);
        assert.equal(g.p[1].hp,1500);
        if(m.volley){
          const flight=Math.max(1,Math.ceil((139-24-m.volley.hand)/m.volley.speed));
          run(g,flight-1);
          assert.equal(g.p[1].hp,1500);
          step(g);
          assert.equal(g.p[1].hp,1500-m.volley.damage[0]);
        }else{
          step(g);
          assert.equal(g.p[1].hp,1500-(m.barrage?.damage[0]??m.damage));
        }
        run(g,100);
        assert.equal(g.p[1].hp,1500-m.damage);
      }
    }
  }finally{
    duel.fighters.splice(0,5,...oldRoster);duel.moves.splice(0,5,...oldMoves);
  }
});

test('Jizo controls distance, Yuzo launches and Hikuto closes a gap',()=>{
  const duel=require('./combat.js');
  const original=duel.fighters.slice(),originalMoves=moves.slice();
  try{
    require('./roster.js')(duel);
    for(const [id,distance] of [[2,345],[3,295],[4,185]]){
      const g=fight(id,distance);
      step(g,{press:'skill'});run(g,21);
      const [p,q]=g.p;
      if(id===2){
        assert.equal(q.hp,1500);
        assert(g.shots.length>0);
        run(g,24);
        assert.equal(q.hp,1500-moves[2].skill.damage);
      }
      assert(q.hp<1500);
      if(id===3)assert(p.x>570);
      if(id===4)assert(q.vy>0);
    }
  }finally{
    duel.fighters.splice(0,5,...original);moves.splice(0,5,...originalMoves);
  }
});

test('every move renders through the active window and ultimate intro',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const context=vm.createContext({window:{loadFighters:true}});
  for(const name of ['combat','roster','selection','ice','ultimate','view']){
    vm.runInContext(fs.readFileSync(__dirname+'/'+name+'.js','utf8'),context);
  }
  const game=vm.runInContext('installRoster(Duel); Duel',context);
  const noop=()=>{};
  const pen=new Proxy({createLinearGradient:()=>({addColorStop:noop}),
    createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
  const draw=context.createView({getContext:()=>pen},{},{});
  const rig={begin:noop,render:noop,fight:()=>[350,320],faces:game.fighters.map(()=>({width:320,height:320}))};
  for(const id of game.fighters.keys()){
    const g=game.create('practice',id);
    const ui={game:g,hero:id,rig,screen:'fight',mode:'practice',shake:0,sparks:[]};
    for(const [key,m] of Object.entries(game.moves[id])){
      for(const t of [0,m.wind,m.wind+m.active,m.total]){
        g.p[0].attack={key,m,t};
        draw(ui);
      }
    }
  }
});

test('all arena choices render in both editions and cover the playfield on desktop and touch',()=>{
  const fs=require('node:fs'),vm=require('node:vm'),noop=()=>{};
  for(const full of [false,true]){
    const context=vm.createContext({window:{loadFighters:full},Mesh:{renderer:()=>({clear:noop,view:noop,finish:noop})},
      Models:{draw:()=>[0,0]}});
    for(const name of ['combat','roster','selection','ice','ultimate','view']){
      vm.runInContext(fs.readFileSync(__dirname+'/'+name+'.js','utf8'),context);
    }
    const game=vm.runInContext(full?'installRoster(Duel); Duel':'Duel',context);
    const stages=vm.runInContext('arenas',context);
    const images={rivals:{}};
    const html=fs.readFileSync(__dirname+'/index.html','utf8');
    for(const {id} of stages){
      assert(html.includes('id="'+id+'" src="art/'+id+'.webp"'));
      assert(fs.existsSync(__dirname+'/art/'+id+'.webp'));
      images[id]={naturalWidth:1672,naturalHeight:941};
    }
    const paints=[],gradient=()=>({addColorStop:noop});
    const pen=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
      drawImage:(...args)=>paints.push(args)},{get:(o,k)=>o[k]??noop});
    const draw=context.createView({getContext:()=>pen},{},images);
    let lighting;
    const rig=full?{begin:s=>{lighting=s;},render:noop,fight:()=>[0,0],faces:game.fighters.map(()=>({}))}:null;
    for(const stage of stages)for(const touch of [false,true]){
      const ui={stage,rig,hero:0,opponent:1,slot:0,level:1,time:0,mode:'cpu',screen:'menu',touch,
        game:game.create('cpu',0),shake:8,sparks:[]};
      const picks=draw(ui).filter(item=>item.id.startsWith('stage-'));
      assert.equal(picks.length,3);
      assert(picks.some(p=>p.id==='stage-'+stage.id && p.label.includes(stage.name)));
      ui.screen='fight';paints.length=0;draw(ui);
      if(full)assert.equal(lighting,stage);
      const plates=paints.filter(args=>args[0]===images[stage.id]);
      assert.equal(plates.length,1);
      const [,x,y,w,h]=plates[0];
      assert(x<=0&&x+w>=1280&&y<=0&&y+h>=720);
      assert.equal(w/h,16/9);
      const floorDepth=(touch?548:581)-(y+.75*h);
      assert(floorDepth>=32&&floorDepth<=80);
    }
  }
});

test('holding duck evades light attacks, plants the feet and releases into a jump',()=>{
  const g=fight(1,139);
  const [p,q]=g.p;
  const x=q.x;
  step(g,{press:'light'},{duck:true,left:true});
  run(g,p.attack.m.total,{}, {duck:true,left:true});
  assert.equal(q.duck,1);
  assert.equal(q.hp,1500);
  assert.equal(q.x,x);
  run(g,4);
  assert.equal(q.duck,0);
  run(g,4,{}, {duck:true});
  step(g,{}, {duck:true,press:'jump'});
  assert(q.y>0);
  assert.equal(q.duck,0);
  run(g,5,{}, {duck:true});
  assert.equal(q.duck,0);
});

test('ducking does not avoid a heavy, skill or ultimate, or protect a counterattack',()=>{
  for(const key of ['heavy','skill','ult']){
    const g=fight(0,140);
    g.p[0].meter=100;
    step(g,{press:key},{duck:true});
    run(g,60,{}, {duck:true});
    assert(g.p[1].hp<1500,key);
  }
  const g=fight();
  run(g,4,{duck:true});
  step(g,{duck:true,press:'light'});
  assert.equal(g.p[0].duck,0);
  assert.equal(g.p[0].attack.key,'light');
});

test('ultimate artwork renders across charge, impact and recovery with reduced motion support',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const ctx=vm.createContext({});
  for(const file of ['combat','roster','ice','ultimate']){
    vm.runInContext(fs.readFileSync(__dirname+'/'+file+'.js','utf8'),ctx);
  }
  const duel=vm.runInContext('installRoster(Duel); Duel',ctx);
  const finite=(...args)=>args.flat(2).forEach(v=>{if(typeof v==='number')assert(Number.isFinite(v));});
  const gradient=()=>({addColorStop:finite});
  const pen=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,key)=>o[key]??finite});
  for(const id of duel.fighters.keys()){
    const g=duel.create('practice',id);
    let sawHit=false,zoomed=false;
    for(let i=0;i<160;i++){
      duel.step(g,i===0?{press:'ult'}:{});
      for(const reduced of [true,false]){
        const frame=ctx.ultimateFrame(g,reduced);
        if(!frame)continue;
        if(reduced){assert.equal(frame.zoom,0);assert.equal(frame.shake,0);}
        else if(frame.hit&&frame.zoom>.2)zoomed=true;
        if(frame.hit)sawHit=true;
        const fx=ctx.ultimateArt(pen,frame,{path:finite,text:finite,roster:duel.fighters,
          sx:x=>x,camY:581,zoom:1.2+frame.zoom,shake:frame.shake});
        fx.backdrop();fx.foreground([[600,350],[700,350]]);fx.title({width:320,height:320});
      }
    }
    assert(sawHit&&(id===1?!zoomed:zoomed));
    assert.equal(ctx.ultimateFrame(g,false),null);
  }
});

test('close camera responds to clean hits, respects reduced motion and clears on schedule',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const ctx=vm.createContext({});
  for(const file of ['combat','roster','ice','ultimate']){
    vm.runInContext(fs.readFileSync(__dirname+'/'+file+'.js','utf8'),ctx);
  }
  const duel=vm.runInContext('installRoster(Duel); Duel',ctx);
  function strike(key,gap,guard=false){
    const g=duel.create('local',0);
    g.phase='fight';
    g.p[1].x=g.p[0].x+gap;
    for(let i=0;i<40&&!g.closeHit;i++)duel.step(g,i?{}:{press:key},{guard});
    return g;
  }
  assert.equal(strike('heavy',500).closeHit,null);
  assert.equal(strike('heavy',210,true).closeHit,null);
  const g=strike('heavy',210),light=strike('light',184);
  const tick=g.tick;
  for(let i=0;i<4;i++){duel.step(g);duel.step(light);}
  assert.equal(g.tick,tick);
  assert.equal(g.closeHit.target,1);
  assert.equal(ctx.impactFrame(g,true),0);
  assert(ctx.impactFrame(g,false)>ctx.impactFrame(light,false));
  assert(ctx.impactFrame(light,false)>0);
  g.p[1].y=165;
  assert.equal(ctx.impactFrame(g,false),0);
  for(let i=0;i<20;i++)duel.step(g);
  assert.equal(g.closeHit,null);
  assert.equal(ctx.impactFrame(g,false),0);
});

test('Miro ultimate uses a restrained contact-only effect without zoom or overlay',()=>{
  const fs=require('node:fs'),vm=require('node:vm'),ctx=vm.createContext({});
  vm.runInContext(fs.readFileSync(__dirname+'/ultimate.js','utf8'),ctx);
  const g={p:[{id:1,attack:{key:'ult'}}],phase:'fight'};
  assert.equal(ctx.ultimateFrame(g,false),null);
  g.ultimateHit={side:0,age:0,x:640,y:244,ground:0};
  const fx=ctx.ultimateFrame(g,false);
  assert.equal(fx.physical,true);assert.equal(fx.zoom,0);assert.equal(fx.shake,5);
  const calls=[],noop=()=>{};
  const pen=new Proxy({createRadialGradient:()=>({addColorStop:noop}),fillRect:()=>calls.push('flash'),stroke:()=>calls.push('dust')},{get:(o,k)=>o[k]??noop});
  const art=ctx.ultimateArt(pen,fx,{sx:x=>x,camY:581,zoom:1,shake:0});
  art.backdrop();art.title();assert.equal(calls.length,0);art.foreground();
  assert.equal(calls.filter(c=>c==='flash').length,1);assert.equal(calls.filter(c=>c==='dust').length,9);
  assert.equal(ctx.ultimateFrame(g,true).shake,0);
  g.ultimateHit.age=19;assert.equal(ctx.ultimateFrame(g,false),null);
});
