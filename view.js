'use strict';
const arenas=[
  {id:'terrace',name:'Sunset Terrace',sky:0xfff5ec,bounce:0xd3c4ba,key:0xffebd8,rim:0xffbf87},
  {id:'summit',name:'Frostfang Ridge',sky:0xe0edf9,bounce:0xb0c2d2,key:0xeaf3ff,rim:0xc3deff},
  {id:'siege',name:'Wardrum Gate',sky:0xf1e3dc,bounce:0xc09986,key:0xffdebf,rim:0xff984d}
];
function createView(canvas,layer,images){
  const ctx=canvas.getContext('2d'), mesh=window.loadFighters?null:Mesh.renderer(layer);
  const W=1280,H=720, white='#f5efe2',gold='#d6b681',dark='#111416';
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
  function title(s,x,y,size,color,align='center'){
    ctx.save();
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;
    ctx.font=size+'px Georgia, "Times New Roman", serif';
    ctx.letterSpacing='2px';
    ctx.fillText(s,x,y);ctx.restore();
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
      ctx.fillStyle=i%2?'#b963629c':'#f6d8bd8c';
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
      if(stage.id==='terrace')return petals(t,24);
      const snow=stage.id==='summit';
      ctx.save();
      for(let i=0;i<(snow?62:39);i++){
        const speed=.55+(i%7)*.19;
        const u=((i*173+t*speed)%740)/740;
        const x=(i*331+t*speed*(snow?2.4:.47))%1390-55+sin(i*29+t*.027)*18;
        const y=snow?u*740-15:687-u*645;
        ctx.globalAlpha=sin(PI*u)*(.52+.4*cos(i+t*.044));
        ctx.fillStyle=snow?'#eff5fa':i%3?'#efae65':'#df793d';
        ctx.beginPath();
        ctx.ellipse(x,y,speed*(snow?2.2:1.9),speed,snow?.39:-1.06,0,PI*2);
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
      box(x,y,w,h,primary?(focus?'#f0dbb4':gold):focus?'#343637':'#111619f7',primary?'#ead3aa':'#7b7b76',0);
      text(label,x+w/2,y+h/2+1,primary?23:19,primary?dark:white,'center',false,0,w-28);
    }
    function icon(id,x,label,lines){
      const hot=link(id,x-24,20,48,46,label);
      box(x-24,20,48,46,hot?'#554a39':'#0a0e10a3','#ddc4a353',0);
      lines.forEach(pts=>path(pts.map(([a,b])=>[x+a,43+b]),null,white,2.6));
    }
    function soundIcon(x){
      icon('music',x-58,ui.musicOff?'Enable music':'Mute music',[
        [[-5,6],[-5,-7],[9,-10],[9,4]],[[-10,7],[-6,6],[-6,9],[-10,10],[-10,7]],
        [[4,5],[8,4],[8,7],[4,8],[4,5]],...(ui.musicOff?[[[-12,-11],[12,12]]]:[])]);
      icon('sound',x,muted?'Enable sound':'Mute sound',[
        [[-11,-4],[-6,-4],[0,-10],[0,10],[-6,4],[-11,4],[-11,-4]],
        ...(muted?[[[4,-4],[12,4]],[[4,4],[12,-4]]]:[[[5,-5],[7,0],[5,5]],[[9,-9],[13,0],[9,9]]])]);
    }
    if((screen==='menu'||screen==='guide')&&ui.rig){
      selection(ui,ctx,images,layer,{text,title,box,fade,path,link,button,weather,soundIcon,stage});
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
      const art=film&&ultimateArt(ctx,film,{path,text,roster,sx,camY,zoom,shake,touch,palace:images.palace});
      const background=images[stage.id];
      // Each 2D plate has its floor at 75% height. Crop uniformly and
      // reserve a little extra paving below the fighters for touch controls.
      const width=touch?1504:1408,height=width*9/16;
      const margin=(width-W)/2;
      const left=-margin+Duel.clamp(origin+shake,-margin,margin);
      ctx.save();
      ctx.translate(640,ground);
      ctx.scale(1+push*.077,1+push*.077);
      ctx.translate(-640,-ground);
      ctx.drawImage(background,left,H-height+4,width,height);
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
        shadow.addColorStop(0,'#110c0ce0');shadow.addColorStop(1,'#120d2700');
        ctx.fillStyle=shadow;ctx.fillRect(-225,-225,450,450);ctx.restore();
        if(ui.rig){
          const q=g.p[1-p.side],scale=zoom*(touch?.88:1);
          const gap=(q.x-p.x)*p.face;
          // Let the sword reopen to its normal guard as knockback creates room.
          const distance=p.id===0?gap:Math.min(gap,p.attack?.contactDistance??Infinity);
          const rival={impact:g.closeHit?.target===p.side?g.closeHit:null,
            distance:distance*zoom/scale,contact:(p.attack?.contactDistance??gap)*zoom/scale,
            elevation:(q.y-p.y)*.89/scale,
            height:(roster[q.id].height||285)-q.duck*74,guarding:q.guarding};
          hands.push(ui.rig.fight(p,x,y,scale,g.tick,ko,!film?.hit&&g.winner===p.side,false,rival));
          continue;
        }
        mesh.view(x,y,size,p.face,(x-640)*.00013*p.face+.04*sin(g.tick*.032),p.hit>6);
        hands.push(Models.draw(mesh,p,g.tick,ko,g.winner===p.side));
      }
      const frost=ui.rig&&g.p.some(p=>p.id===2)&&iceArt(ctx,g,hands,
        {path,sx,camY,zoom,shake,touch,reduced:ui.reduced});
      if(mesh)mesh.finish();else ui.rig.render(frost?.crystals);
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
      if(frost)frost.behind();
      // The backhand travels behind Nari while her back faces the camera.
      if(ui.rig&&!ui.reduced){
        for(const p of g.p)if(p.id!==1&&p.id!==2&&p.attack?.key==='heavy')strikeTrail(p);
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
          if(ui.rig&&(a.key==='ult'||p.id===2))continue;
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
      if(frost)frost.front();
      for(const s of ui.sparks){
        const source=g.p[s.source],move=source?.attack;
        // Anchor a burst once to the rendered limb, including zoom and jump height.
        if(ui.rig&&!s.anchored&&move?.used){
          const [hx,hy]=hands[s.source];
          const offset=source.id===0||source.id===3?0:move.key==='heavy'||source.id===4?17:10;
          s.x=mid+(hx-shake-640)/zoom+source.face*offset+s.age*s.vx/zoom;
          s.y=(camY-hy)/zoom+s.age*s.vy/zoom;
          s.anchored=true;
        }
        const x=sx(s.x)+shake,y=camY-s.y*(s.anchored?zoom:1);
        path([[x,y],[x+s.vx*1.8,y-s.vy*1.8]],null,s.color,s.life*.24);
      }
      if(mode==='practice'&&ui.boxes&&g.zones){
        ctx.save();
        const rect=(b,color)=>{
          const x=sx(b.x)+shake,y=camY-(b.y+b.h)*zoom;
          ctx.fillStyle=color+'30';ctx.strokeStyle=color;ctx.lineWidth=2;
          ctx.fillRect(x,y,b.w*zoom,b.h*zoom);ctx.strokeRect(x,y,b.w*zoom,b.h*zoom);
        };
        for(const z of g.zones)for(const b of z.hurt)rect(b,'#65dcff');
        for(const z of g.zones)if(z.strike)rect(z.strike,'#ff624e');
        ctx.restore();
      }
      fade(0,176,'#080909fa');fade(0,135,'#151616b8');
      fade(720,mode==='practice'?563:618,'#0b0d0ff7');
      for(const p of g.p){
        const side=p.side,align=side?'right':'left',inward=side?'left':'right';
        const at=x=>side?W-x:x;
        const role=side?(mode==='local'?'P2':mode==='practice'?'DUMMY':'CPU'):'P1';
        const ready=p.meter>=100;
        const hp=p.hp<=250?'#e28d74':white;
        const rule=(x,y,w,h,color)=>{
          ctx.fillStyle=color;ctx.fillRect(at(x),y,side?-w:w,h);
        };
        text(role,at(76),35,15,gold,align,false);
        const start=role==='DUMMY'?148:124;
        rule(start-13,24,1,21,'#d9c7ad80');
        title(roster[p.id].name.toUpperCase(),at(start),35,29,white,align);
        text(p.hp+' HP',at(559),35,17,hp,inward,false);
        if(mode!=='practice')for(let k=0;k<2;k++){
          ctx.beginPath();ctx.arc(at(452-k*20),34,5,0,2*PI);
          ctx.fillStyle=g.wins[side]>k?gold:'#242628';ctx.fill();
          ctx.lineWidth=1;ctx.strokeStyle=gold;ctx.stroke();
        }
        rule(75,55,486,18,'#c5b59d91');
        rule(76,56,484,16,'#211e1e');
        rule(76,56,484*p.trail/1000,16,'#a84838');
        rule(76,56,484*p.hp/1000,16,hp);
        rule(76,68,484*p.hp/1000,4,'#73482538');
        for(let k=1;k<4;k++)rule(76+121*k,56,1,16,'#19141059');
        text('GUARD',at(76),91,13,white,align,false);
        rule(136,88,124,6,'#3c4246');
        rule(136,88,124*p.guard/100,6,p.guard<25?'#ec9672':'#b4cacb');
        text(ready?'ULT READY':'FOCUS  '+Math.floor(p.meter),at(284),91,13,ready?gold:white,align,false);
        rule(374,88,186,6,'#443e35');
        rule(374,88,186*p.meter/100,6,ready?'#ffdb8a':gold);
        for(let k=1;k<=3;k++)rule(374+56*k,88,2,6,'#161615');
        ctx.save();ctx.shadowBlur=6;ctx.shadowColor='#000';
        if(p.noticeTime)text(p.notice,at(76),136,20,white,align,false,0,300);
        if(p.combo>=2)title(p.combo+' HITS',at(76),178,30,white,align);
        ctx.restore();
      }
      title(mode==='practice'?'∞':String(Math.ceil(g.remaining/60)).padStart(2,'0'),640,52,53,white);
      text(mode==='practice'?'TRAINING':'ROUND  '+g.round,640,91,13,gold,'center',false);
      icon('pause',1245,'Pause',[[[-5,-9],[-5,9]],[[4,-9],[4,9]]]);
      if(mode==='practice'&&roster[hero].training&&!touch){
        const f=roster[hero];
        fade(720,575,'#0a0b0bf7');
        path([[44,632],[1236,632]],null,'#ccb39170');
        for(const [key,buttonKey,name,x] of [['skill','I',f.skill,412],['ult','O',f.ultimate,814]]){
          const cost=Duel.moves[hero][key].cost;
          const hot=link(key,x,585,365,46,name+' · '+buttonKey+' · '+cost+' focus');
          const lit=hot||a.attack?.key===key;
          box(x,596,26,25,lit?gold:'#171819bf',gold,0);
          text(buttonKey,x+13,609,16,lit?dark:gold,'center',false);
          text(name.toUpperCase(),x+39,609,16,lit?gold:white,'left',false,0,190);
          text(cost+' FOCUS',x+245,609,14,gold,'left',false);
        }
        const back=a.face===1?'←  ←':'→  →';
        const cooldown=Math.ceil(a.rollDelay/6)/10;
        text(back,66,608,22,gold,'left',false);
        text(!a.roll&&cooldown?'READY IN '+cooldown.toFixed(1)+'s':'BACK ROLL',145,609,16,a.roll?gold:white,'left',false);
        const hit=g.lastHit&&g.tick-g.lastHit.tick<110?g.lastHit:null;
        const names={uppercut:'Rising fist',roundhouse:'Roundhouse',sweep:'Leg sweep',
          flying:'Flying kick',lunge:'Lunge',front:'Front kick',riposte:'Counter',skill:'Iron Rush',ult:'Mountain Breaker'};
        for(const x of [305,1004])path([[x,646],[x,696]],null,'#c9b4945e');
        text(f.karate?'ITTO-KAMI':f.name.toUpperCase(),65,656,17,gold,'left',false);
        const swordMove=f.sword&&hit&&(hit.form==='light'?['Thrust','Rising cut','Pierce'][hit.follow]:
          hit.form==='heavy'?'Spin slash':null);
        const technique=hit&&f.techniques?.find(([,form])=>form===hit.form)?.[2];
        const label=technique||swordMove||hit&&(f.karate?names[hit.form]:{skill:f.skill,ult:f.ultimate}[hit.form]);
        text(hit?(label||hit.form).toUpperCase()+'    +'+hit.damage+' DMG':'LAND A STRIKE',65,684,15,white,'left',false,0,223);
        const paths=f.techniques?f.techniques.map(([keys,form,name])=>
          [form==='fade'&&a.face<0?'→ + K':keys,name.toUpperCase()]):f.karate?[['J   J   J','UPPERCUT'],['J   J   K','ROUNDHOUSE'],['↓ + K','SWEEP'],['↑ + K','FLYING KICK'],['→ → J','LUNGE'],['L + J','COUNTER']]:
          f.sword?[['J','THRUST'],['J   J','RISING CUT'],['J   J   J','PIERCE'],['K','SPIN SLASH'],['L','GUARD'],['U','DASH']]:
          [['J','LIGHT'],['K','HEAVY'],['L','GUARD'],['U','DASH'],['↑','JUMP'],['↓','DUCK']];
        paths.forEach(([keys,label],i)=>{
          const x=356+117*i;
          const lit=hit&&(f.karate?(['uppercut','roundhouse','sweep','flying','lunge','riposte'][i]===hit.form||
            i<2&&['jab','cross'].includes(hit.form)):(technique||swordMove||hit.form).toUpperCase()===label);
          text(f.karate&&i===4&&a.face<0?'← ← J':keys,x,656,18,lit?gold:white,'center',false);
          text(label,x,684,13,lit?gold:'#c3c5c6','center',false);
        });
        if(g.unarmed){
          const hot=link('boxes',1190,582,64,47,'Show or hide contact boxes');
          text('H  BOX',1220,609,12,hot||ui.boxes?gold:white,'center',false);
        }
        const reset=link('reset',1005,630,216,33,'Reset training positions');
        const drill=link('drill',1005,664,216,35,'Cycle training dummy behavior');
        text('R    RESET',1112,656,15,reset?white:gold,'center',false);
        text('T    DUMMY  /  '+(g.drill==='reply'?'REPLY':g.drill?'ATTACK':'IDLE'),1112,684,15,drill||g.drill?gold:white,'center',false);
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
        const banner=g.phase==='intro'?(g.delay>40?'ROUND '+g.round:'FIGHT'):
          g.winner<0?'DRAW':g.remaining>0?'K.O.':'TIME UP';
        ctx.save();ctx.shadowBlur=14;ctx.shadowColor=dark;
        title(banner,640,255,72,white);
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
        box(x,y,w,h,dark,null,0);ctx.clip();
        ctx.drawImage(images[item.id],x,y-45,w,194);
        const shade=ctx.createLinearGradient(x,y,x+w,y);
        shade.addColorStop(0,'#04081800');shade.addColorStop(.48,'#05081bcc');shade.addColorStop(1,'#050819ef');
        ctx.fillStyle=shade;ctx.fillRect(x,y,w,h);
        text(item.name.toUpperCase(),x+w-18,y+h/2,17,selected?gold:white,'right',false,0,w-105);
        ctx.restore();
        box(x,y,w,h,null,selected?gold:hot?white:'#474f54',0);
        if(selected){
          box(x,y,5,h,gold,null,0);
          path([[x+14,y+h/2],[x+20,y+h/2+6],[x+32,y+h/2-8]],null,white,3);
        }
      });
    }
    if(screen==='pause'||screen==='guide'||screen==='over'){
      buttons=[];backdrop();
      if(screen==='guide'){
        box(146,50,988,620,'#0b1022fa','#61728a',0);
        title('HOW TO PLAY',640,104,43,gold);
        text('MOVE  /  JUMP  /  DUCK',310,188,22);text('P1    ←  →  /  ↑  /  ↓',636,188,22,white,'center',false);text('P2    A  D  /  W  /  S',920,188,22,white,'center',false);
        ['LIGHT   /   HEAVY','GUARD   /   DASH','SKILL   /   ULTIMATE'].forEach((s,i)=>{
          text(s,310,243+i*55,22);
          text(['J    /    K','L    /    U','I    /    O'][i],636,243+i*55,24,gold,'center',false);
          text(['1    /    2','3    /    4','5    /    6'][i],920,243+i*55,24,gold,'center',false);
        });
        const help=roster[hero].lotus?[
         'J   Silk Palm      •      J J   Shin Tap      •      K   Crescent kick misses crouching rivals.',
         'J J J   Twin Palms pushes them away.      J J K   Axe Heel keeps you close.',
         'Hold away + K   Fade Kick springs back on contact, even against a block.',
         'I   Rising Heel (30) catches jumps.      O   Sky Lotus (100) launches with a flying spin.'
        ]:roster[hero].karate?[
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
        if(ui.rig&&[hero,ui.opponent].every(i=>roster[i]?.lotus||roster[i]?.karate)){
          help[2]='Guard mids standing. Duck high strikes. Hold Down + Guard to block a sweep.';
          help[3]='↓ ↘ → + J toward your rival or I for a skill. Training uses H for boxes and T for drills.';
        }
        help.forEach((s,i)=>text(s,640,421+i*35,20,white,'center',false,0,918));
        button('back','BACK',493,566,294,64,true);
      }else{
        const over=screen==='over';
        title(over?roster[g.p[g.winner].id].name.toUpperCase()+' WINS':'PAUSED',640,203,62,white);
        text(over?g.wins.join('   /   '):stage.name.toUpperCase(),640,282,23,gold,'center',false);
        button(over?'play':'resume',over?'REMATCH':'RESUME',464,345,352,65,true);
        if(!over)button('restart','RESTART MATCH',464,425,352,58);
        button('menu','FIGHTER SELECT',464,over?425:498,352,58);
        soundIcon(1229);
        if(!over)button('guide','HOW TO PLAY',464,571,352,54);
      }
    }
    return buttons;
  }
  return render;
}
if(typeof module!=='undefined')module.exports=createView;
