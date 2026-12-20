'use strict';
function selection(ui,ctx,images,layer,tools){
  const {text,box,fade,path,link,button,weather,soundIcon,stage}=tools;
  const {hero,opponent,slot,mode,level,time,rig}=ui;
  const rival=mode==='local'?'PLAYER 2':mode==='practice'?'DUMMY':'CPU';
  ctx.drawImage(images[stage.id],0,0,1280,720);
  ctx.fillStyle='#090e24a1';ctx.fillRect(0,0,1280,720);
  fade(0,210,'#090c1c');fade(540,263,'#06091b');
  weather(time);
  const ids=[hero,opponent];
  rig.begin(stage);
  ids.forEach((id,i)=>{
    const x=i?980:300;
    const f=Duel.fighters[id];
    const grad=ctx.createRadialGradient(x,273,20,x,273,336);
    grad.addColorStop(0,f.color+'ba');grad.addColorStop(1,f.color+'00');
    ctx.fillStyle=grad;ctx.fillRect(x-332,0,664,550);
    rig.fight({id,face:i?-1:1,walk:0,stride:0},x,929,820,time,false,false,true);
  });
  rig.render();
  ctx.drawImage(layer,0,0);
  fade(493,290,'#080b18');fade(493,350,'#080b18');
  ctx.fillStyle='#080b18';ctx.fillRect(0,493,1280,227);
  text('ARC',620,43,41,'#fff6e7','right',true,.17);
  text('CLASH',630,43,41,'#ff5a4f','left',true,.17);
  path([[520,69],[765,64],[709,71],[549,74]],'#ff554b');
  soundIcon(1229);
  const guide=link('guide',27,16,149,46,'How to play');
  text('HOW TO PLAY',99,40,16,guide?'#ffcd52':'#f3f3ff','center',false);
  ctx.save();ctx.shadowColor='#150e24';ctx.shadowBlur=20;
  path([[596,328],[642,239],[628,247],[681,165],[660,227],[678,218]],'#ff4438');
  text('VS',640,254,85,'#fffaed','center',true,.16);
  ctx.restore();
  ids.forEach((id,i)=>{
    const x=i?980:300,f=Duel.fighters[id],label=i?rival:'PLAYER 1';
    const hot=link('side'+i,x-230,82,460,351,'Edit '+label+' · '+f.name);
    const tone=slot===i?'#ffd371':hot?'#fff':'#97a1b8';
    box(x-92,333,184,31,slot===i?tone:'#080d20',tone,8);
    text(label+(slot===i?'   /   PICK':''),x,349,16,slot===i?'#090d19':'#fff','center',false);
    text(f.name.toUpperCase(),x,396,60,'#fff6e8','center',true,.13);
    text(f.style.toUpperCase(),x,438,17,f.glow,'center',false);
  });
  text('SELECT '+(slot?rival:'PLAYER 1'),640,406,18,'#ffda83','center',false);
  text('Click either fighter to switch',640,431,15,'#d9e0f7','center',false);
  Duel.fighters.forEach((f,i)=>{
    const x=58+i*235,y=459,w=225,h=91;
    const focus=link('pick'+i,x,y,w,h,'Choose '+f.name);
    const owner=ids.indexOf(i);
    const border=focus||slot===owner?'#ffdb83':owner>=0?f.color:'#393e53';
    ctx.save();box(x,y,w,h,focus?'#323144':'#13182a',border,8);ctx.clip();
    ctx.drawImage(rig.faces[i],x,y,h,h);
    ctx.fillStyle=f.color;ctx.fillRect(x+90,y,3,h);
    text(f.name.toUpperCase(),x+105,y+35,24,'#fff9eb','left',true,.07,107);
    text(owner<0?'0'+(i+1):owner===0?'P1':mode==='local'?'P2':rival,x+105,y+63,15,
      owner<0?'#96a4be':f.glow,'left',false);
    ctx.restore();
  });
  ['cpu','local','practice'].forEach((key,i)=>{
    const x=168+i*173,label=['VS CPU','LOCAL 2P','TRAINING'][i];
    const hot=link(key,x-80,638,160,54,label);
    text(label,x,665,22,key===mode?'#ffcf61':hot?'#fff':'#aab1c4','center',false);
    if(mode===key)box(x-48,688,96,3,'#ffcf61',null,1);
  });
  if(mode==='cpu'){
    const hot=link('level',639,636,200,60,'Change CPU difficulty');
    text('‹   '+['EASY','NORMAL','HARD'][level]+'   ›',737,666,20,hot?'#ffcd52':'#fff','center',false);
  }
  button('play',mode==='practice'?'START TRAINING':'START DUEL',874,631,338,70,true);
}

function technique(ctx,p,t,f,path,hx,hy){
  const {key,m}=p.attack,ult=key==='ult',skill=key==='skill'||ult;
  const reach=m.reach;
  if(p.id===1&&skill){
    // Iron Rush trails the driving fist. Mountain Breaker rises with the strike.
    const phase=Math.max(0,p.attack.t-m.wind)/(m.active+3);
    ctx.translate(hx,hy);
    ctx.globalAlpha=Math.max(0,1-phase*phase);
    ctx.shadowBlur=9;
    if(ult){
      for(let i=0;i<3;i++){
        const k=i*13;
        ctx.beginPath();
        ctx.moveTo(-78-k,215);
        ctx.quadraticCurveTo(62-k,151,5-k*.6,-44-phase*68);
        ctx.quadraticCurveTo(33-k,115,-78-k,215);
        ctx.fillStyle=[f.color,'#80daff','#ffffef'][i];ctx.fill();
      }
      for(let j=0;j<3;j++){
        const r=28+62*phase+16*j;
        ctx.beginPath();ctx.ellipse(-7,49+j*41-80*phase,r,r*.27,-.15,0,2*Math.PI);
        ctx.lineWidth=3-j*.7;ctx.strokeStyle=j===0?'#fffceb':f.glow;ctx.stroke();
      }
    }else{
      for(let i=-3;i<=3;i++){
        const y=i*9;
        path([[-118-13*(i*i%5),y*1.8],[5,y*.38],[-37,y*.53+5]],i%2?f.color:f.glow);
      }
      ctx.strokeStyle='#e7faff';ctx.lineWidth=3;
      ctx.beginPath();ctx.ellipse(7,0,14+phase*17,34+phase*42,-.14,0,2*Math.PI);ctx.stroke();
    }
    return;
  }
  ctx.translate(0,-148);
  if(p.id===2&&(skill||key==='heavy')){
    const count=ult?9:skill?6:3;
    for(let i=0;i<count;i++){
      const x=79+(reach-90)*(i+1)/count,h=75+(i+1)*85/count+Math.sin(i*13+t*.2)*14;
      path([[x-25,143],[x+12,-h*.45],[x+20,139]],'#3183daba',f.glow,2);
      path([[x-7,128],[x+12,-h*.45],[x+16,54]],'#b5fbff');
    }
  }else if(p.id===0||p.id===4){
    ctx.save();ctx.translate(35,12);ctx.rotate(p.id===4?-.35:.24);
    ctx.scale(reach-35,ult?142:87);ctx.beginPath();
    ctx.arc(0,0,1,-1.64,.64);ctx.arc(0,0,.94,.64,-1.64,true);
    ctx.fillStyle=f.glow;ctx.fill();ctx.restore();
    if(skill)for(let i=0;i<16;i++){
      ctx.beginPath();ctx.ellipse((i*37+t*5)%reach,Math.sin(11*i+t*.15)*95,7,3,i+t*.1,0,Math.PI*2);
      ctx.fillStyle=i%2?f.glow:f.color;ctx.fill();
    }
  }else{
    for(let i=0;i<(ult?10:4);i++){
      const y=(i-2)*13+Math.sin(t+i)*8;
      path([[skill?-84:30,y+12],[reach-20,y-8],[reach,y-6]],i%2?f.glow:f.color);
    }
    if(skill){
      ctx.strokeStyle=f.glow;ctx.lineWidth=3;ctx.beginPath();
      ctx.ellipse(reach-24,0,18,ult?103:59,-.1,0,Math.PI*2);ctx.stroke();
    }
  }
}
