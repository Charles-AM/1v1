'use strict';
// Quick push on confirmed hits. Ease back before the next neutral exchange.
function impactFrame(g,reduced){
  if(reduced||!g.closeHit||g.ultimateHit)return 0;
  const {age,force}=g.closeHit;
  const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  const distance=Math.abs(g.p[0].x-g.p[1].x);
  const ground=1-ease(Math.max(g.p[0].y,g.p[1].y)/140);
  return force*ground*(1-ease((distance-280)/230))*ease((age+1)/5)*(1-ease((age-6)/18));
}

// Cinematic effects run from simulation frames. The impact clock keeps advancing
// during hit-stop, while both characters hold their contact poses.
function ultimateFrame(g,reduced){
  const hit=g.ultimateHit;
  const p=hit?g.p[hit.side]:g.p.find(p=>p.attack?.key==='ult');
  if(!p||(!hit&&(g.phase!=='fight'||p.attack.finished)))return null;
  const a=p.attack,age=hit?.age??0,clamp=x=>Math.min(1,Math.max(0,x));
  if(p.id===1){
    if(!hit||age>18)return null;
    return {p,hit,age,charge:1,intro:0,fade:1-age/19,strength:0,zoom:0,
      shake:reduced?0:Math.cos(age*2.2)*Math.exp(-age*.17)*5,reduced,physical:true};
  }
  const intro=hit?0:a.t<=1?clamp((22-g.freeze)/22):1;
  const charge=hit?1:clamp(a.t/a.m.wind);
  // Keep the palace through the final projectile's flight, even on a whiff.
  const flight=a?.m.volley;
  const end=flight?a.m.wind+a.m.active-1:a?.m.wind;
  const flying=flight&&g.shots.some(shot=>shot.attack===a);
  const fade=hit?clamp((44-age)/21):flying?1:clamp(1-(a.t-end)/(a.used?5:13));
  if(!fade)return null;
  const strength=hit?fade:fade*(.45*intro+.55*charge);
  const punch=hit?Math.exp(-age*.07):0;
  const zoom=reduced?0:strength*(.12+.18*punch);
  const shake=reduced?0:Math.cos(age*2.4)*punch*9;
  return {p,hit,age,charge,intro,fade,strength,zoom,shake,reduced};
}

function ultimateArt(ctx,fx,tools){
  if(fx.physical){
    // A short, warm contact bloom and a few fine dust streaks. No lightning,
    // magical aura, cut-in or background replacement.
    const {hit,age,reduced}=fx;
    const {sx,camY,zoom,shake,touch}=tools;
    const {min,max,cos,sin,PI}=Math;
    return {backdrop(){},title(){},foreground(){
      if(!hit)return;
      const x=sx(hit.x)+shake,y=camY-hit.ground*.89-(hit.y-hit.ground)*zoom*(touch?.88:1);
      const life=max(0,1-age/13),flash=max(0,1-age/5);
      ctx.save();
      if(flash){
        const r=21+age*4;
        const g=ctx.createRadialGradient(x,y,0,x,y,r);
        g.addColorStop(0,'rgba(255,248,225,'+(.66*flash)+')');
        g.addColorStop(.35,'rgba(222,188,137,'+(.22*flash)+')');
        g.addColorStop(1,'rgba(222,188,137,0)');
        ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
      }
      if(life&&!reduced){
        ctx.globalAlpha=life*.55;
        ctx.strokeStyle='#e1c7a0';ctx.lineWidth=1.6;ctx.lineCap='round';
        for(let i=0;i<9;i++){
          const angle=-PI*.5+(i-4)*.26;
          const d=12+age*(3.5+i%3);
          const dx=cos(angle),dy=sin(angle);
          ctx.beginPath();ctx.moveTo(x+dx*d,y+dy*d+age*.7);
          ctx.lineTo(x+dx*(d+8*life),y+dy*(d+8*life)+age*.7);ctx.stroke();
        }
      }
      ctx.restore();
    }};
  }
  const {p,hit,age,charge,intro,fade,strength,reduced}=fx;
  const {path,text,roster,sx,camY,zoom,shake}=tools;
  const f=roster[p.id],id=p.id,dir=hit?.face??p.face;
  const {PI,cos,sin,min,max}=Math,tau=2*PI;
  const color=['#ff2255','#1b7dff','#20c9ff','#9851ff','#ff730d'][id];
  const pale=['#ffb1c9','#98ecff','#baffff','#edcfff','#ffe87e'][id];
  const deep=['#630332','#061a57','#024482','#350467','#a32b05'][id];
  const white='#fffdf3',ink='#030615';
  const clamp=x=>max(0,min(1,x)),out=x=>1-(1-clamp(x))**3;
  const clock=hit?age:p.attack.t+intro*22;
  const time=reduced?0:clock;
  const px=sx(p.x)+shake,py=camY-p.y*.89;
  const target=contactPoint();
  function contactPoint(){
    if(!hit)return [px+dir*10,py-zoom*148];
    return [sx(hit.x)+shake,camY-hit.ground*.89-(hit.y-hit.ground)*zoom*(tools.touch?.88:1)];
  }
  function halo(x,y,r,c,opacity=1){
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,c);grad.addColorStop(1,c+'00');
    ctx.save();ctx.globalAlpha*=opacity;ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
  }
  function ring(x,y,w,h,turn,c,line=2){
    ctx.beginPath();ctx.ellipse(x,y,w,h,turn,0,tau);ctx.lineWidth=line;ctx.strokeStyle=c;ctx.stroke();
  }
  function ray(x,y,angle,near,far,w,c){
    const dx=cos(angle),dy=sin(angle);
    path([[x+near*dx,y+near*dy],[x+far*dx-w*dy,y+far*dy+w*dx],
      [x+(far-15)*dx+w*dy,y+(far-15)*dy-w*dx]],c);
  }
  function petal(x,y,angle,len,w,c){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.beginPath();
    ctx.moveTo(0,0);ctx.bezierCurveTo(len*.45,-w,len*.84,-w,len,0);
    ctx.bezierCurveTo(len*.75,w,len*.35,w,0,0);ctx.fillStyle=c;ctx.fill();ctx.restore();
  }
  function bolt(x,y,angle,len,seed){
    const pts=[];
    for(let j=0;j<10;j++){
      const d=len*j/9,w=j===0||j===9?0:sin(seed+2.48*j+time*.31)*(11+7*sin(j*4.5+seed));
      pts.push([x+cos(angle)*d-sin(angle)*w,y+sin(angle)*d+cos(angle)*w]);
    }
    path(pts,null,color+'79',12);path(pts,null,color,6);path(pts,null,white,2.1);
    path([pts[4],[pts[4][0]-27,pts[4][1]-17],[pts[4][0]-44,pts[4][1]-51]],null,pale,1.7);
  }
  function backdrop(){
    if(id===2)return winterPalace(ctx,fx,tools);
    const [x,y]=target;
    ctx.save();
    ctx.globalAlpha=strength*(reduced?.48:.83);
    ctx.fillStyle=ink;ctx.fillRect(0,0,1280,720);
    ctx.globalAlpha=strength;
    halo(x,y,460,deep,.94);halo(x,y,300,color,.55);
    if(!reduced){
      for(let i=0;i<66;i++){
        const angle=i*2.4,dist=228+((i*127+time*(hit?9:-7))%263+263)%263;
        ray(x,y,angle,dist,dist+235+(i%4)*105,i%4+1,i%5?color+'62':pale+'b5');
      }
    }
    ctx.translate(x,y);ctx.scale(dir,1);
    const size=hit?1+.15*out(age/11):.48+.48*charge;
    ctx.scale(size,size);
    if(id===0||id===4){
      // A five-petal blossom and a flame-tipped lotus.
      const count=id===0?5:12;
      const petals=ctx.createLinearGradient(0,0,234,0);
      petals.addColorStop(0,white);petals.addColorStop(.26,pale);
      petals.addColorStop(.64,color+'ac');petals.addColorStop(1,deep+'20');
      for(let i=0;i<count;i++){
        const angle=i*tau/count-PI/2+time*.009;
        const len=id===0?238:202+62*(i%2);
        const width=id===0?117:45;
        petal(0,0,angle,len,width,color+'cc');
        petal(0,0,angle,len*.97,width*.95,deep);
        petal(0,0,angle,len*.94,width*.91,petals);
        for(let j=-1;j<=1;j++)petal(0,0,angle+j*.125,len*(.57+.15*sin(i*4+j)),3,pale+'cc');
      }
      if(id===4)ring(0,0,209,209,0,pale,2);
    }else if(id===1){
      ring(0,0,191,191,0,color,7);ring(0,0,203,203,0,pale,1.5);
      for(let i=0;i<8;i++)bolt(0,0,i*PI/4+.31,hit?330:230,i*31);
    }else{
      halo(0,0,315,color,.9);
      ctx.beginPath();ctx.arc(0,0,192,0,tau);ctx.fillStyle=ink;ctx.fill();
      ring(0,0,192,192,0,pale,3);
      ctx.beginPath();ctx.arc(0,0,184,0,tau);ctx.fillStyle=pale;ctx.fill();
      ctx.beginPath();ctx.arc(19,-17,174,0,tau);ctx.fillStyle=ink;ctx.fill();
      for(let i=0;i<9;i++){
        const off=sin(i*51.45)*136;
        cut(-17,off,-.12,202+51*sin(i*16),1.1);
      }
    }
    ctx.restore();
  }
  function cut(x,y,angle,len,w){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    path([[-len,0],[-5,-w],[len,0],[32,w]],color);
    path([[-len*.94,0],[0,-w*.36],[len*.93,0],[4,w*.38]],white);
    ctx.restore();
  }
  function arc(x,y,angle,r,thickness){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    for(const [width,c] of [[thickness,color],[thickness*.55,pale],[thickness*.19,white]]){
      ctx.beginPath();ctx.moveTo(-r,-r*.25);
      ctx.quadraticCurveTo(0,r*.84,r,-r*.36);
      ctx.quadraticCurveTo(0,r*.84-width*2,-r,-r*.25);ctx.fillStyle=c;ctx.fill();
    }
    ctx.restore();
  }
  function foreground(hands){
    if(id===2)return; // Projectiles render in the arena, including after an interruption.
    if(!hit){
      const [x,y]=hands[p.side];
      ctx.save();ctx.globalAlpha=fade;
      halo(x,y,32+charge*61,color,.92);halo(x,y,14+charge*23,white);
      for(let i=0;i<12;i++){
        const angle=i*2.4+time*.025,r=18+((i*19+122-time*2)%88+88)%88;
        ray(x,y,angle,r,r+21,2.2,pale);
      }
      // The attack trail is visible on a miss. The impact is reserved for a hit.
      if(charge>=.94){
        if(p.attack.blocked)ring(x,y,25,62,0,'#c4f8ff',4);
        else arc(x,y,dir*(id===0?.3:-1.15),99,16);
      }
      ctx.restore();return;
    }
    const [x,y]=target,bloom=out((age+2)/12),tail=1-clamp((age-8)/22);
    ctx.save();ctx.translate(x,y);ctx.scale(dir,1);
    ctx.globalAlpha=fade;
    if(id===0){
      for(let i=0;i<3;i++)cut(0,0,[-.32,.72,-.96][i],(355-i*40)*out((age+6-i*3)/10),tail*(12-i*3));
    }else if(id===1){
      for(let i=-1;i<=1;i++)bolt(0,15,-1.52+i*.42,155+82*bloom,18*i);
      for(let i=0;i<16;i++){
        const d=(i%2?1:-1)*(47+i*12)*bloom;
        const lift=(1+sin(9*i))*(12+age*3.5);
        const floor=camY-y-7;
        path([[0,floor],[d*.41,floor-7],[d*.64,floor-2],[d,floor-10]],null,pale,1.8);
        path([[d-9,floor-lift],[d+3,floor-lift-17],[d+15,floor-lift-7],[d+4,floor-lift+6]],ink,color,1.7);
      }
      arc(-51,93,-1.11,200*tail,37);
      for(let i=0;i<3;i++){
        const r=57+bloom*111+i*14;
        ring(-10,camY-y-8-i*17-age*1.8,r,r*.12,-.05,pale,3-i*.6);
      }
    }else if(id===3){
      cut(0,0,-.49,546*bloom,26*tail);cut(0,0,.56,493*bloom,19*tail);
      cut(0,-15,-.49,377*bloom,3*tail);cut(0,15,.56,297*bloom,3*tail);
    }else{
      arc(-88,112,-1.12,246*tail,48);
      arc(-66,95,-1.18,214*tail,16);
      for(let i=0;i<7;i++)petal(0,0,-2.9+i*.42,205*bloom,13*tail,pale+'bc');
    }
    // One sharp contact star followed by directional debris.
    const core=max(0,1-age/15);
    if(core>0){
      halo(0,0,112*core,color);halo(0,0,69*core,white);
      for(let i=0;i<13;i++)ray(0,0,i*2.4,(51+(i%4)*28)*core,4,8*core,white);
    }
    const count=reduced?10:34;
    for(let i=0;i<count;i++){
      const angle=i*2.4,dist=(36+((i*79)%273))*out((age+2)/26);
      const dx=cos(angle)*dist,dy=sin(angle)*dist*.82+age*age*.081-(id===1||id===4?age*4:0);
      const c=i%3===0?white:i%3===1?pale:color;
      if(id===0)petal(dx,dy,angle+time*.21,12+i%12,6,c);
      else if(id===1&&i%3===1)path([[dx,dy],[dx+sin(angle)*14,dy-17],[dx+12,dy-5]],id===1?ink:c,pale,1);
      else ray(dx,dy,angle,11+i%21,0,2+i%3,c);
    }
    ctx.restore();
  }
  function title(art){
    if(hit||charge>.56)return;
    const introIn=out(intro*3.8),exit=out((charge-.25)/.31);
    const travel=reduced?0:(introIn-1)*770+exit*960;
    ctx.save();ctx.globalAlpha=introIn*(1-exit);
    ctx.translate(travel,0);
    const band=[[-60,262],[1340,148],[1340,399],[-60,513]];
    path(band,ink,color,7);ctx.clip();
    halo(542,343,546,deep);
    for(let i=0;i<20;i++)ray(39,398,-.09,85+i*41,980+i*19,1+i%5,color+'3c');
    ctx.save();
    path([[637,202],[1340,145],[1340,414],[515,473]],color);ctx.clip();
    const w=854+(reduced?0:intro*64);
    ctx.drawImage(art,0,art.height*.36,art.width,art.height*.38,920-w/2,295-w*.19,w,w*.38);
    ctx.fillStyle=deep+'38';ctx.fillRect(506,122,833,344);
    ctx.restore();
    path([[642,190],[656,190],[518,484],[502,484]],pale);
    path([[625,190],[630,190],[496,484],[489,484]],color);
    text(f.name.toUpperCase()+'    /    ULTIMATE',56,312,21,pale,'left',false,.11);
    text(f.ultimate.toUpperCase(),48,373,65,white,'left',true,.13,476);
    path([[50,424],[429,424],[385,428],[50,429]],color);
    ctx.restore();
  }
  return {backdrop,foreground,title};
}
