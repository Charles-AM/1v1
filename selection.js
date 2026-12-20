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

function technique(ctx,p,t,f,path){
  const {key,m}=p.attack,reach=m.reach;
  ctx.translate(0,-148);
  if(p.id===2&&key==='heavy'){
    const count=3;
    for(let i=0;i<count;i++){
      const x=79+(reach-90)*(i+1)/count,h=75+(i+1)*85/count+Math.sin(i*13+t*.2)*14;
      path([[x-25,143],[x+12,-h*.45],[x+20,139]],'#3183daba',f.glow,2);
      path([[x-7,128],[x+12,-h*.45],[x+16,54]],'#b5fbff');
    }
  }else if(p.id===0||p.id===4){
    ctx.save();ctx.translate(35,12);ctx.rotate(p.id===4?-.35:.24);
    ctx.scale(reach-35,87);ctx.beginPath();
    ctx.arc(0,0,1,-1.64,.64);ctx.arc(0,0,.94,.64,-1.64,true);
    ctx.fillStyle=f.glow;ctx.fill();ctx.restore();
  }else{
    for(let i=0;i<4;i++){
      const y=(i-2)*13+Math.sin(t+i)*8;
      path([[30,y+12],[reach-20,y-8],[reach,y-6]],i%2?f.glow:f.color);
    }
  }
}

// Special moves stay in the arena. The limb drives the trail and the game
// clock drives the expanding hit effect, even while the pose is held.
function skillArt(ctx,p,f,path,hx,hy,reduced){
  const a=p.attack,{m,t,landed}=a,id=p.id;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const charge=clamp(t/m.wind),release=clamp((charge-.62)/.38);
  const age=a.contactAge??0;
  const fade=1-clamp(a.used?(age-9)/13:(t-m.wind-m.active)/6);
  if(!fade)return;
  const bloom=1-(1-clamp((age+1)/11))**3;
  const c=f.color,l=f.glow,w='#fffdf3',tau=Math.PI*2;
  const x=(a.contactDistance??m.reach)-24;
  const y=-(f.special?.height??155);
  const clock=reduced?0:t+age;
  const alpha=fade*(.25+.75*charge);
  function glow(x,y,r,color){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,w);g.addColorStop(.21,color);g.addColorStop(1,color+'00');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function ring(x,y,rx,ry,angle,color,width){
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,tau);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function ribbon(ax,ay,bx,by,cx,cy,width){
    for(const [size,color] of [[width,c+'ae'],[width*.63,l],[width*.23,w]]){
      ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo(bx,by,cx,cy);
      ctx.quadraticCurveTo(bx-size,by-size,ax,ay);
      ctx.fillStyle=color;ctx.fill();
    }
  }
  ctx.globalAlpha=alpha;
  if(id===2){
    // Keep the frost marker fixed where the spell was cast. Moving out beats it.
    const mark=(a.mark-p.x)*p.face||m.reach;
    const radius=f.special.radius;
    ring(mark,-5,radius,11,0,l,2);
    ring(mark,-5,radius*(1-.69*charge),7,0,c,3);
    for(let i=0;i<6;i++){
      const angle=i*tau/6+clock*.045;
      path([[mark+Math.cos(angle)*radius,-5+Math.sin(angle)*10],
        [mark+Math.cos(angle+2.09)*radius,-5+Math.sin(angle+2.09)*10]],null,l,1);
    }
    glow(hx,hy,27,c);
    if(release>0){
      const grow=release*release;
      for(const i of [-1,1,0]){
        const base=mark+i*33,tip=base+i*29;
        const h=grow*(i?145:235);
        const ice=ctx.createLinearGradient(0,1,0,-h);
        ice.addColorStop(0,'#082990d9');ice.addColorStop(.62,'#18c8e2aa');ice.addColorStop(1,w);
        path([[base-26,0],[base-21,-h*.7],[tip,-h],[base+25,-h*.53],[base+18,0]],ice,l,1.6);
        path([[base-23,-3],[tip,-h],[base-9,-h*.45]],'#affbffc9');
        path([[tip,-h],[base+25,-h*.53],[base+14,-h*.51]],w);
      }
    }
  }else{
    glow(hx,hy,13+charge*26,c);
    if(!release)return;
    ctx.globalAlpha=alpha*release;
    if(id===0){
      const edge=x+42;
      ribbon(-72,-73,edge*.68,-37,edge+18,-277,46);
      ribbon(-26,-72,edge*.68,-57,edge+4,-250,9);
      for(let i=0;i<(reduced?4:14);i++){
        const u=(i*41+clock*2)%107/107;
        ctx.beginPath();ctx.ellipse(-44+u*(edge+85),-66-191*u*u+Math.sin(i*2.2+clock*.12)*34,
          6+i%6,3+i%3,i*.9+clock*.12,0,tau);ctx.fillStyle=i%3?l:c;ctx.fill();
      }
    }else if(id===1){
      // Pressure cone and compressed shock rings along the actual punching arm.
      for(let i=-4;i<=4;i++){
        const dy=i*13,tail=116+(i*i*23)%91;
        path([[hx-tail,hy+dy],[hx+11,hy+dy*.13],[hx-49,hy+dy*.52+5]],i%2?'#1362f8bc':l);
      }
      for(let i=0;i<3;i++){
        const r=21+i*12+(landed?bloom*17:0);
        ring(hx-62+i*33,hy,r*.3,r,-.15,i===2?w:c,3-i*.55);
      }
      if(landed){
        for(const s of [-1,1])path([[hx,hy],[hx+31,hy+s*13],[hx+22,hy+s*24],[hx+92*bloom,hy+s*42]],null,l,3);
      }
    }else if(id===3){
      for(let i=0;i<6;i++){
        const yy=-78-i*22;
        path([[-195+i*17,yy+11],[52,yy-8],[14,yy+1]],i%2?'#431680bd':c+'ae');
      }
      for(const i of [-1,0,1]){
        const yy=y+i*15;
        path([[-101,yy-41],[x,yy-7],[x+76,yy+13],[x-16,yy+3]],i?c:w);
      }
    }else{
      ribbon(-22,-24,hx+66,-51,hx+12,hy-24,54);
      ribbon(6,-19,hx+91,-72,hx+23,hy-14,15);
      for(let i=0;i<10;i++){
        const u=(i*31+clock*2)%101/101;
        const dx=hx*(.54+.69*u)+Math.cos(i*8)*18,dy=-14+(hy+12)*u;
        path([[dx-7,dy+13],[dx,dy-16],[dx+3,dy+3]],i%2?l:c);
      }
    }
  }
  if(a.used){
    const limb=id===1||id===4,tx=limb?hx+12:x,ty=limb?hy:y;
    ctx.globalAlpha=fade;
    if(!landed){ring(tx,ty,18,48,.04,'#bbfaff',3);return;}
    glow(tx,ty,42+16*(1-bloom),l);
    for(let i=0;i<(reduced?5:12);i++){
      const angle=i*2.4,dx=Math.cos(angle),dy=Math.sin(angle),d=(38+i%5*13)*bloom;
      path([[tx+dx*d,ty+dy*d],[tx+dx*10-3*dy,ty+dy*10+3*dx],
        [tx+dx*10+3*dy,ty+dy*10-3*dx]],i%3?w:l);
    }
  }
}
