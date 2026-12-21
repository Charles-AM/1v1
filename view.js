'use strict';
const arenas=[
  {id:'terrace',name:'Sunset Terrace',sky:0xfff8f4,bounce:0xe9d2f9,key:0xffebd2,rim:0xffcfac},
  {id:'summit',name:'Frostfang Ridge',sky:0xe4f3ff,bounce:0xc0d8ff,key:0xfff9ed,rim:0x93e4ff},
  {id:'siege',name:'Wardrum Gate',sky:0xffe5e0,bounce:0xffb196,key:0xffe3ca,rim:0xff7129}
];
function createView(canvas,layer,images){
  const ctx=canvas.getContext('2d'), mesh=window.loadFighters?null:Mesh.renderer(layer);
  const W=1280,H=720, white='#fff7e6',gold='#ffcd52',dark='#090d19';
  ctx.scale(canvas.width/W,canvas.height/H);
  const {sin,cos,PI}=Math;
  const roster=Duel.fighters;
  const strikeTrails=new WeakMap();
  const display='Impact, "Avenir Next Condensed", "Arial Black", sans-serif';
  function text(s,x,y,size,fill=white,align='center',bold=true,slant=0,limit=1200){
    ctx.save();
    ctx.translate(x,y);ctx.transform(1,0,-slant,1,0,0);
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=fill;
    ctx.font=bold?'900 '+size+'px '+display:'bold '+size+'px Arial, sans-serif';
    ctx.fillText(s,0,0,limit);ctx.restore();
  }
  function path(points,fill,stroke,width=1){
    ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
  }
  function box(x,y,w,h,fill,stroke,cut=10){
    path([[x+cut,y],[x+w,y],[x+w-cut,y+h],[x,y+h]],fill,stroke,1.6);
  }
  function fade(y1,y2,color){
    const gradient=ctx.createLinearGradient(0,y1,0,y2);
    gradient.addColorStop(0,color);gradient.addColorStop(1,'rgba(7,10,22,0)');
    ctx.fillStyle=gradient;ctx.fillRect(0,Math.min(y1,y2),W,Math.abs(y2-y1));
  }
  function petals(t,n){
    for(let i=1;i<n;i++){
      const x=((i*331+t*(.4+i%3)*.42)%1390)-50;
      const y=((i*109+t*.65)%740)-20+sin(t*.025+i*37)*17;
      ctx.save();ctx.translate(x,y);ctx.rotate(t*.04+i);
      ctx.fillStyle=i%2?'#ff7879bd':'#ffe1b8ab';
      ctx.beginPath();ctx.ellipse(0,0,1.3+i%3,1+Math.abs(sin(t*.05+i))*1.4,0,0,PI*2);
      ctx.fill();ctx.restore();
    }
  }
  function backdrop(){
    ctx.fillStyle='#0a0d1bca';ctx.fillRect(0,0,W,H);
  }
  function render(ui){
    let buttons=[];
    const {screen,game:g,hover,hero,mode,level,time,muted,touch}=ui;
    const stage=ui.stage||arenas[0];
    function weather(t){
      if(ui.reduced)return;
      if(stage.id==='terrace')return petals(t,43);
      const snow=stage.id==='summit';
      ctx.save();
      for(let i=0;i<84;i++){
        const speed=.55+(i%7)*.19;
        const u=((i*173+t*speed)%740)/740;
        const x=(i*331+t*speed*(snow?2.4:.47))%1390-55+sin(i*29+t*.027)*18;
        const y=snow?u*740-15:687-u*645;
        ctx.globalAlpha=sin(PI*u)*(.52+.4*cos(i+t*.044));
        ctx.fillStyle=snow?'#f5fdff':i%3?'#ffbf4f':'#ff6a26';
        ctx.beginPath();
        ctx.ellipse(x,y,speed*(snow?2.8:2.4),speed,snow?.39:-1.06,0,PI*2);
        ctx.fill();
      }
      ctx.restore();
    }
    const link=(id,x,y,w,h,label)=>{
      buttons.push({id,x,y,w,h,label});
      return id===hover;
    };
    function button(id,label,x,y,w,h,primary=false){
      const focus=link(id,x,y,w,h,label);
      box(x,y,w,h,primary?(focus?'#ffe591':gold):focus?'#384462':'#101728f7',primary?'#ffe994':'#7d8494',13);
      text(label,x+w/2,y+h/2+1,primary?31:23,primary?dark:white,'center',true,.09,w-28);
    }
    function icon(id,x,label,lines){
      const hot=link(id,x-24,20,48,46,label);
      box(x-24,20,48,46,hot?'#48516e':'#0a0e1eca','#fff5',6);
      lines.forEach(pts=>path(pts.map(([a,b])=>[x+a,43+b]),null,white,2.6));
    }
    function soundIcon(x){
      icon('sound',x,muted?'Enable sound':'Mute sound',[
        [[-11,-4],[-6,-4],[0,-10],[0,10],[-6,4],[-11,4],[-11,-4]],
        ...(muted?[[[4,-4],[12,4]],[[4,4],[12,-4]]]:[[[5,-5],[7,0],[5,5]],[[9,-9],[13,0],[9,9]]])]);
    }
    if((screen==='menu'||screen==='guide')&&ui.rig){
      selection(ui,ctx,images,layer,{text,box,fade,path,link,button,weather,soundIcon,stage});
    }else if(screen==='menu'||screen==='guide'){
      ctx.drawImage(images.rivals,0,0,W,H);
      fade(720,338,'#070c19');fade(720,515,'#070a14');
      fade(0,113,'#08081b88');
      weather(time);
      ctx.save();ctx.translate(640,52);ctx.transform(1,0,-.19,1,0,0);
      ctx.shadowColor='#050516';ctx.shadowBlur=10;
      text('ARC',-24,0,49,white,'right',true,0,106);
      text('CLASH',-14,0,49,'#ff4847','left',true,0,156);
      ctx.restore();
      path([[485,82],[783,75],[747,82],[568,87]],'#ff4644');
      icon('guide',51,'Controls',[[[-12,-8],[-12,8],[12,8],[12,-8],[-12,-8]],[[-8,-3],[-5,-3]],[[-2,-3],[1,-3]],[[4,-3],[7,-3]],[[-6,3],[6,3]]]);
      soundIcon(1229);
      ctx.save();ctx.translate(640,296);ctx.rotate(-.09);
      ctx.shadowBlur=24;ctx.shadowColor='#0a0b19';
      path([[-82,142],[20,-20],[1,-14],[82,-150],[45,-39],[61,-48]],'#ff4636');
      text('VS',-5,8,133,'#140d21','center',true,.22);
      text('VS',0,0,133,white,'center',true,.22);
      ctx.restore();
      roster.forEach((fighter,i)=>{
        const x=i?1033:247;
        const label=i===hero?'P1':mode==='local'?'P2':mode==='practice'?'DUMMY':'CPU';
        const focus=link('pick'+i,x-199,130,398,377,'Choose '+fighter.name);
        box(x-46,367,92,30,label==='P1'?gold:'#12172ce3',label==='P1'?gold:'#c6d0ed',8);
        text(label,x,383,17,label==='P1'?dark:white,'center',false);
        text(fighter.name.toUpperCase(),x,444,86,focus?gold:white,'center',true,.14,324);
        path([[x-112,488],[x+141,481],[x+63,492],[x-88,494]],fighter.color);
      });
      const modes=[['cpu','VS CPU'],['local','LOCAL 2P'],['practice','TRAINING']];
      modes.forEach(([key,label],i)=>{
        const x=446+i*194;
        const hot=link(key,x-93,514,186,57,label);
        text(label,x,541,22,mode===key?gold:hot?white:'#b4b8ca','center',false);
        if(mode===key)box(x-55,564,110,3,gold,null,3);
      });
      button('play',mode==='practice'?'START TRAINING':'START DUEL',477,587,326,69,true);
      if(mode==='cpu'){
        const hot=link('level',846,592,216,60,'Change CPU difficulty');
        text('CPU',880,621,15,'#adb3cc','right',false);
        text('‹   '+['EASY','NORMAL','HARD'][level]+'   ›',963,621,19,hot?gold:white,'center',false);
      }
      const controls=link('help',210,597,231,49,'How to play');
      text('HOW TO PLAY',333,621,18,controls?gold:'#e4e4f2','center',false);
    }else{
      const [a,b]=g.p;
      const film=ui.rig&&ultimateFrame(g,ui.reduced);
      // Frame close ground exchanges more tightly, leaving room for jumps.
      const lift=Math.min(1,Math.max(a.y,b.y)/164);
      const framing=ui.rig&&!ui.reduced ? .41-.26*lift*lift-.16*(film?.strength||0) : .25;
      const push=ui.rig&&!film?impactFrame(g,ui.reduced):0;
      const zoom=1+Math.max(0,1-Math.abs(a.x-b.x)/640)*framing+(film?.zoom||0)+.285*push;
      const mid=Duel.clamp((a.x+b.x)/2,640/zoom,1280-640/zoom);
      const origin=(640-mid)*.28;
      const shake=ui.shake+(film?.shake||0);
      const sx=x=>640+(x-mid)*zoom;
      const ground=(touch?548:581)+12*push;
      const camY=ground+shake*.5;
      const art=film&&ultimateArt(ctx,film,{path,text,roster,sx,camY,zoom,shake,touch});
      const background=images[stage.id];
      const left=-60+origin+shake;
      ctx.save();
      ctx.translate(640,ground);
      ctx.scale(1+push*.077,1+push*.077);
      ctx.translate(-640,-ground);
      if(stage.id==='terrace'){
        ctx.drawImage(background,left,touch?-56:-28,1400,touch?786:767);
      }else{
        // Extend the sky behind the HUD so the peaks and eclipse stay in view.
        const top=touch?48:78,x=-24+origin*.38+shake,w=1328;
        const {naturalWidth:sw,naturalHeight:sh}=background;
        const split=Math.round(sh*.27),skyHeight=Math.round(w*split/sw);
        ctx.drawImage(background,0,0,sw,12,x,0,w,top);
        ctx.drawImage(background,0,0,sw,split,x,top,w,skyHeight);
        ctx.drawImage(background,0,split,sw,sh-split,x,top+skyHeight,w,H-top-skyHeight);
      }
      ctx.restore();
      if(push){
        ctx.fillStyle='rgba(12,17,34,'+(.17*push)+')';
        ctx.fillRect(0,0,W,H);
      }
      weather(g.tick);
      art?.backdrop();
      if(mesh)mesh.clear();
      else ui.rig.begin(stage);
      const hands=[];
      for(const p of g.p){
        const x=sx(p.x)+shake,y=camY-p.y*.89;
        const ko=g.phase!=='fight'&&!film?.hit&&g.winner!==-1&&g.winner!==p.side;
        const size=zoom*(p.id?1.035:1)*(touch ? .88 : 1);
        ctx.save();ctx.translate(x,camY+3);ctx.scale(1,.137);
        let shadow=ctx.createRadialGradient(0,0,0,0,0,117*size);
        shadow.addColorStop(0,'#100c24b8');shadow.addColorStop(1,'#120d2700');
        ctx.fillStyle=shadow;ctx.fillRect(-160,-160,320,320);ctx.restore();
        if(ui.rig){
          const q=g.p[1-p.side],scale=zoom*(touch?.88:1);
          const gap=(q.x-p.x)*p.face;
          // Let the sword reopen to its normal guard as knockback creates room.
          const distance=p.id===0?gap:Math.min(gap,p.attack?.contactDistance??Infinity);
          const rival={impact:g.closeHit?.target===p.side?g.closeHit:null,
            distance:distance*zoom/scale,contact:(p.attack?.contactDistance??gap)*zoom/scale,
            elevation:(q.y-p.y)*.89/scale,
            height:([278,296,304,286,273][q.id]||285)-q.duck*74,guarding:q.guarding};
          hands.push(ui.rig.fight(p,x,y,scale,g.tick,ko,!film?.hit&&g.winner===p.side,false,rival));
          continue;
        }
        mesh.view(x,y,size,p.face,(x-640)*.00013*p.face+.04*sin(g.tick*.032),p.hit>6);
        hands.push(Models.draw(mesh,p,g.tick,ko,g.winner===p.side));
      }
      if(mesh)mesh.finish();else ui.rig.render();
      function strikeTrail(p){
        const a=p.attack,f=roster[p.id],[hx,hy]=hands[p.side];
        // Store points in arena space so zoom, shake and hit-stop don't
        // leave detached streaks or add duplicate points to the trail.
        const impact=a.cutImpact??a.m.wind+1;
        const age=a.t-impact;
        if(age<(p.id===0&&a.key==='heavy'?-8:-5)||age>7)return;
        let trail=strikeTrails.get(a);
        if(!trail){trail=[];strikeTrails.set(a,trail);}
        if(trail.at(-1)?.t!==a.t){
          trail.push({t:a.t,x:mid+(hx-shake-640)/zoom,y:(camY-hy)/zoom});
          while(trail[0].t<a.t-4)trail.shift();
        }
        ctx.save();
        ctx.lineCap='round';
        ctx.globalCompositeOperation='lighter';
        for(let j=1;j<trail.length;j++){
          const prev=trail[j-1],now=trail[j];
          const power=(1-(a.t-now.t)/4)*Math.min(1,(7-age)/4);
          const edge=[[sx(prev.x)+shake,camY-prev.y*zoom],[sx(now.x)+shake,camY-now.y*zoom]];
          ctx.globalAlpha=power*(p.id===0?.31:.17);
          path(edge,null,f.color,(a.key==='heavy'?15:9)*power);
          ctx.globalAlpha=power*(p.id===0?.84:.49);
          path(edge,null,f.glow,2.3*power);
        }
        ctx.restore();
      }
      // The backhand travels behind Nari while her back faces the camera.
      if(ui.rig&&!ui.reduced){
        for(const p of g.p)if(p.id!==1&&p.attack?.key==='heavy')strikeTrail(p);
      }
      ctx.drawImage(layer,0,0,W,H);
      for(const p of g.p){
        const x=sx(p.x)+shake,y=camY-p.y*.89, f=roster[p.id],a=p.attack;
        ctx.save();ctx.translate(x,y);ctx.scale(p.face*zoom*(touch ? .88 : 1),zoom*(touch ? .88 : 1));
        if(p.guarding){
          ctx.translate(0,68*p.duck);
          ctx.lineWidth=p.parry?7:4;ctx.strokeStyle=p.parry?white:f.glow;
          ctx.fillStyle=f.color+'29';ctx.beginPath();ctx.ellipse(48,-138,58,99,0,-1.49,1.49);
          ctx.fill();ctx.stroke();
        }
        if(p.dash)for(let j=0;j<7;j++)path([[-134-j*9,-45-j*22],[0,-48-j*22]],null,f.glow,1.8);
        ctx.restore();
        if(a){
          if(ui.rig&&a.key==='ult')continue;
          const [hx,hy]=hands[p.side];
          if(ui.rig&&p.id!==1&&(a.key==='light'||a.key==='heavy')){
            if(!ui.reduced&&a.key==='light'&&(p.id===0||p.id===3))strikeTrail(p);
            continue;
          }
          if(ui.rig&&a.key==='skill'){
            ctx.save();ctx.translate(x,y);ctx.scale(p.face*zoom,zoom);
            skillArt(ctx,p,f,path,(hx-x)*p.face/zoom,(hy-y)/zoom,ui.reduced);
            ctx.restore();
            continue;
          }
          const power=a.key==='skill'||a.key==='ult';
          const active=a.t>=a.m.wind-2 && a.t<=a.m.wind+a.m.active+3;
          // Keep Miro's unarmed strikes clean. Only show a flash on contact.
          if(ui.rig&&p.id===1&&!power){
            if(a.used&&g.freeze){
              const r=8+g.freeze*4;
              const flash=ctx.createRadialGradient(hx,hy,0,hx,hy,r);
              flash.addColorStop(0,white);flash.addColorStop(.3,a.blocked?f.glow:gold);
              flash.addColorStop(1,'#ff872000');
              ctx.fillStyle=flash;ctx.fillRect(hx-r,hy-r,2*r,2*r);
            }
            continue;
          }
          if(power||a.key==='heavy'){
            ctx.save();ctx.globalCompositeOperation='lighter';
            const rad=power?52:25;
            let glow=ctx.createRadialGradient(hx,hy,0,hx,hy,rad);
            glow.addColorStop(0,white);glow.addColorStop(.25,f.color+'af');glow.addColorStop(1,f.color+'00');
            ctx.fillStyle=glow;ctx.fillRect(hx-rad,hy-rad,rad*2,rad*2);ctx.restore();
          }
          if(active){
            ctx.save();ctx.translate(x,y);ctx.scale(p.face*zoom,zoom);ctx.shadowColor=f.color;ctx.shadowBlur=13;
            if(p.id===1&&a.key==='skill'){
              const pts=Array.from({length:18},(_,j)=>[105+15*j,-153+sin(j*17+g.tick)*15]);
              path(pts,null,f.color,17);path(pts,null,white,4);
              for(let i=0;i<3;i++){
                ctx.strokeStyle=f.glow;ctx.lineWidth=3;
                ctx.beginPath();ctx.ellipse(174+i*88,-153,15,52+i*8,0,0,2*PI);ctx.stroke();
              }
            }else{
              const reach=a.m.reach;
              ctx.translate(reach*.32,-149);
              ctx.beginPath();ctx.arc(0,0,reach*.68,-1.8,.49);
              ctx.quadraticCurveTo(reach*.78,-reach*.32,-reach*.16,-reach*.68);
              ctx.fillStyle=f.color+'cc';ctx.fill();ctx.strokeStyle=white;ctx.lineWidth=2.5;ctx.stroke();
              if(a.key==='ult'){
                path([[-155,69],[163,-86],[-106,66]],f.glow);
                path([[-99,-120],[240,69],[-85,-93]],white);
              }
            }
            ctx.restore();
          }
        }
      }
      art?.foreground(hands);
      for(const s of ui.sparks){
        const source=g.p[s.source],move=source?.attack;
        // Anchor a burst once to the rendered limb, including zoom and jump height.
        if(ui.rig&&!s.anchored&&move?.used&&!(source.id===2&&move.key==='skill')){
          const [hx,hy]=hands[s.source];
          const offset=source.id===0||source.id===3?0:move.key==='heavy'||source.id===4?17:10;
          s.x=mid+(hx-shake-640)/zoom+source.face*offset+s.age*s.vx/zoom;
          s.y=(camY-hy)/zoom+s.age*s.vy/zoom;
          s.anchored=true;
        }
        const x=sx(s.x)+shake,y=camY-s.y*(s.anchored?zoom:1);
        path([[x,y],[x+s.vx*1.8,y-s.vy*1.8]],null,s.color,s.life*.24);
      }
      fade(0,194,'#05091bef');fade(720,592,'#060914e8');
      for(const p of g.p){
        const f=roster[p.id],side=p.side;
        ctx.save();
        if(side){ctx.translate(W,0);ctx.scale(-1,1);}
        box(28,55,527,31,'#121220','#edebef');
        if(p.trail>1)box(32,59,518*p.trail/1000,23,'#ffc69b',null,0);
        if(p.hp>1)box(32,59,518*p.hp/1000,23,f.color,null,0);
        ctx.fillStyle='#ffffff55';ctx.fillRect(36,59,p.hp*.512,5);
        box(28,93,214,6,'#171624',null,0);box(28,93,214*p.guard/100,6,white,null,0);
        box(29,110,214,12,'#14182b',null,0);box(29,110,214*p.meter/100,12,p.meter===100?gold:f.color,null,0);
        for(let k=1;k<=3;k++)box(27+64*k,110,3,12,dark,null,0);
        for(let k=0;k<2;k++){
          const x=525-k*29;
          path([[x,92],[x+9,101],[x,110],[x-9,101]],g.wins[side]>k?gold:'#0d1122',white,1);
        }
        ctx.restore();
        const align=side?'right':'left';
        const x=side?1188:31;
        text((side?(mode==='local'?'P2':mode==='practice'?'DUMMY': 'CPU'):'P1')+'  /  '+f.name.toUpperCase(),x,32,29,white,align,true,.12);
        text(p.meter>=100?'ULT READY':'FOCUS '+Math.floor(p.meter),side?1025:255,116,14,p.meter>=100?gold:white,align,false);
        if(p.noticeTime){
          box(side?952:28,151,300,42,'#0c1024e0');
          text(p.notice,side?1102:178,173,24,gold,'center',true,.1,275);
        }
        if(p.combo>=2){
          text(p.combo+' HITS',side?1164:116,231,39,dark,'center',true,.1);
          text(p.combo+' HITS',side?1162:114,228,39,white,'center',true,.1);
        }
      }
      box(571,22,138,87,dark,'#ffc076',17);
      text(mode==='practice'?'∞':String(Math.ceil(g.remaining/60)).padStart(2,'0'),640,58,51);
      text('ROUND '+g.round,640,94,12,gold,'center',false);
      icon('pause',1232,'Pause',[[[-5,-9],[-5,9]],[[4,-9],[4,9]]]);
      if(mode==='practice'&&roster[hero].training&&!touch){
        const f=roster[hero];
        for(const [key,buttonKey,name,x] of [['skill','I',f.skill,310],['ult','O',f.ultimate,649]]){
          const cost=Duel.moves[hero][key].cost;
          const hot=link(key,x,583,321,38,name+' · '+buttonKey+' · '+cost+' focus');
          const lit=hot||a.attack?.key===key;
          box(x,583,321,38,lit?'#233865':'#090e20ed',lit?gold:'#657ca3',8);
          text(buttonKey,x+25,602,21,gold,'center',true,.09);
          text(name.toUpperCase(),x+49,602,17,lit?gold:white,'left',true,.07,174);
          text(cost+' FOCUS',x+298,602,13,f.glow,'right',false);
        }
        const back=a.face===1?'←  ←':'→  →';
        const cooldown=Math.ceil(a.rollDelay/6)/10;
        box(40,583,252,38,'#090e20ed',a.roll?gold:'#657ca3',8);
        text(back,66,602,22,gold,'left',false);
        text(!a.roll&&cooldown?'READY IN '+cooldown.toFixed(1)+'s':'BACK ROLL',268,602,17,a.roll?gold:white,'right',true,.07,134);
        const hit=g.lastHit&&g.tick-g.lastHit.tick<110?g.lastHit:null;
        const names={uppercut:'Rising fist',roundhouse:'Roundhouse',sweep:'Leg sweep',
          flying:'Flying kick',lunge:'Lunge',front:'Front kick',riposte:'Counter',skill:'Iron Rush',ult:'Mountain Breaker'};
        box(40,627,1200,77,'#090e20ef','#5b6588',13);
        text(f.karate?'ITTO-KAMI':f.name.toUpperCase(),72,650,22,gold,'left',true,.09);
        const swordMove=f.sword&&hit&&(hit.form==='light'?['Thrust','Rising cut','Pierce'][hit.follow]:
          hit.form==='heavy'?'Spin slash':null);
        const label=swordMove||hit&&(f.karate?names[hit.form]:{skill:f.skill,ult:f.ultimate}[hit.form]);
        text(hit?(label||hit.form).toUpperCase()+'    +'+hit.damage+' DMG':'LAND A STRIKE',72,679,16,white,'left',false,0,223);
        const paths=f.karate?[['J   J   J','UPPERCUT'],['J   J   K','ROUNDHOUSE'],['↓ + K','SWEEP'],['↑ + K','FLYING KICK'],['→ → J','LUNGE'],['L + J','COUNTER']]:
          f.sword?[['J','THRUST'],['J   J','RISING CUT'],['J   J   J','PIERCE'],['K','SPIN SLASH'],['L','GUARD'],['U','DASH']]:
          [['J','LIGHT'],['K','HEAVY'],['L','GUARD'],['U','DASH'],['↑','JUMP'],['↓','DUCK']];
        paths.forEach(([keys,label],i)=>{
          const x=356+117*i;
          const lit=hit&&(f.karate?(['uppercut','roundhouse','sweep','flying','lunge','riposte'][i]===hit.form||
            i<2&&['jab','cross'].includes(hit.form)):(swordMove||hit.form).toUpperCase()===label);
          text(f.karate&&i===4&&a.face<0?'← ← J':keys,x,651,20,lit?gold:white,'center',false);
          text(label,x,678,13,lit?gold:'#b1bfdc','center',false);
        });
        const reset=link('reset',1005,630,216,33,'Reset training positions');
        const drill=link('drill',1005,664,216,35,'Toggle dummy attacks');
        text('R    RESET',1112,650,16,reset?white:gold,'center',false);
        text('T    DUMMY  /  '+(g.drill?'ATTACK':'IDLE'),1112,680,15,drill||g.drill?gold:white,'center',false);
      }else if(!touch){
        const guide=mode==='local'?'P1    ← → ↑ ↓   /   J K L U I O               P2    A D W S   /   1 2 3 4 5 6':
          '← →  MOVE     ↑  JUMP     ↓  DUCK     J  LIGHT     K  HEAVY     L  GUARD     U  DASH     I  SKILL     O  ULT';
        text(guide,640,681,17,white,'center',false,0,1170);
      }
      const ultimate=g.p.find(p=>p.attack?.key==='ult' && p.attack.t<6);
      if(art&&g.phase==='fight')art.title(ui.rig.faces[film.p.id]);
      if(!ui.rig&&ultimate && g.phase==='fight'){
        const id=ultimate.id,f=roster[id],art=images.rivals;
        const band=[[0,253],[1280,169],[1280,345],[0,429]];
        ctx.save();
        path(band,dark,f.color,8);ctx.clip();
        const srcW=art.width*.36,srcH=art.height*.24;
        ctx.drawImage(art,id?art.width*.628:art.width*.015,art.height*(id ? .16 : .23),srcW,srcH,
          id?540:0,id?147:203,740,273);
        text(f.ultimate.toUpperCase(),id?302:973,id?319:260,61,f.glow,'center',true,.13,536);
        ctx.restore();
      }
      if(g.phase==='intro'||g.phase==='finish'&&(!film?.hit||film.age>=26)){
        const title=g.phase==='intro'?(g.delay>40?'ROUND '+g.round:'FIGHT!'):
          g.winner<0?'DRAW':g.remaining>0?'K.O.':'TIME UP';
        ctx.save();ctx.shadowBlur=14;ctx.shadowColor=dark;
        text(title,640,261,91,dark,'center',true,.12);text(title,636,256,91,gold,'center',true,.12);
        ctx.restore();
      }
    }
    if(screen==='menu'){
      const y=ui.rig?564:663,h=ui.rig?54:48;
      text('ARENA',101,y+h/2,17,'#c5cee2','center',false);
      arenas.forEach((item,i)=>{
        const x=156+i*355,w=345,selected=item===stage;
        const hot=link('stage-'+item.id,x,y,w,h,'Arena: '+item.name);
        ctx.save();
        box(x,y,w,h,dark,null,8);ctx.clip();
        ctx.drawImage(images[item.id],x,y-45,w,194);
        const shade=ctx.createLinearGradient(x,y,x+w,y);
        shade.addColorStop(0,'#04081800');shade.addColorStop(.48,'#05081bcc');shade.addColorStop(1,'#050819ef');
        ctx.fillStyle=shade;ctx.fillRect(x,y,w,h);
        text(item.name.toUpperCase(),x+w-18,y+h/2,21,selected?gold:white,'right',true,.08,w-105);
        ctx.restore();
        box(x,y,w,h,null,selected?gold:hot?white:'#474f66',8);
        if(selected){
          path([[x+8,y],[x+43,y],[x+38,y+h],[x,y+h]],gold);
          path([[x+14,y+h/2],[x+20,y+h/2+6],[x+32,y+h/2-8]],null,dark,3);
        }
      });
    }
    if(screen==='pause'||screen==='guide'||screen==='over'){
      buttons=[];backdrop();
      if(screen==='guide'){
        box(146,50,988,620,'#0b1022fa','#61728a',0);
        text('HOW TO PLAY',640,104,51,gold,'center',true,.12);
        text('MOVE  /  JUMP  /  DUCK',310,188,22);text('P1    ←  →  /  ↑  /  ↓',636,188,22,white,'center',false);text('P2    A  D  /  W  /  S',920,188,22,white,'center',false);
        ['LIGHT   /   HEAVY','GUARD   /   DASH','SKILL   /   ULTIMATE'].forEach((s,i)=>{
          text(s,310,243+i*55,22);
          text(['J    /    K','L    /    U','I    /    O'][i],636,243+i*55,24,gold,'center',false);
          text(['1    /    2','3    /    4','5    /    6'][i],920,243+i*55,24,gold,'center',false);
        });
        const help=roster[hero].karate?[
         'J J J   Rising uppercut      •      J J K   Roundhouse      •      K   Front kick',
         'Down + K   Sweep      •      Jump + K   Flying kick      •      Double-tap forward + J   Lunge',
         'L + J   Timed counter      •      Double-tap away from your rival to roll backward.',
         'I   Iron Rush (30) breaks weakened guards.      O   Mountain Breaker (100).      Try J J I.'
        ]:[roster[hero].sword?'J   Thrust      •      J J   Rising cut      •      J J J   Pierce      •      K   Spin slash':
         'Hold Down to duck under light attacks. Time your guard before impact to parry.',
         ui.rig?'Double-tap away from your rival to roll back. Skills cost 30 focus. Ultimates cost 100.':
         'Chain light hits into a finisher. A skill costs 30 focus. An ultimate costs 100.',
         ui.rig?'I   '+roster[hero].skill+'   •   '+roster[hero].special.help:'Nari lunges with Petal Step. Ren attacks from range with Echo Seal.',
         mode==='local'?'First to two rounds wins. Press Esc to pause.':'Solo also supports WASD and numpad 4 / 6 / 8 / 2. Press Esc to pause.'];
        help.forEach((s,i)=>text(s,640,421+i*35,20,white,'center',false,0,918));
        button('back','BACK',493,566,294,64,true);
      }else{
        const over=screen==='over';
        text(over?roster[g.p[g.winner].id].name.toUpperCase()+' WINS':'PAUSED',640,203,78,white,'center',true,.12);
        text(over?g.wins.join('   /   '):stage.name.toUpperCase(),640,282,23,gold,'center',false);
        button(over?'play':'resume',over?'REMATCH':'RESUME',464,345,352,65,true);
        if(!over)button('restart','RESTART MATCH',464,425,352,58);
        button('menu','FIGHTER SELECT',464,over?425:498,352,58);
        if(!over){soundIcon(1229);button('guide','HOW TO PLAY',464,571,352,54);}
      }
    }
    return buttons;
  }
  return render;
}
if(typeof module!=='undefined')module.exports=createView;
