'use strict';
// The same ice faces that seal the target separate on release. Coordinates
// are relative to the floor or the projected wrist, never the camera center.
const Ice=(()=>{
  const {PI,cos,sin}=Math,tau=2*PI;
  const clamp=n=>Math.max(0,Math.min(1,n));
  const smooth=n=>{n=clamp(n);return n*n*(3-2*n);};
  function haze(ctx,x,y,w,h,color){
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  function flake(ctx,x,y,r,turn,color){
    ctx.save();ctx.translate(x,y);ctx.rotate(turn);ctx.beginPath();
    for(let k=0;k<6;k++){
      ctx.rotate(PI/3);ctx.moveTo(0,0);ctx.lineTo(0,-r);
      for(const d of [.38,.64,.82]){
        const w=(1-d)*r*.44;
        ctx.moveTo(-w,-r*d-w);ctx.lineTo(0,-r*d);ctx.lineTo(w,-r*d-w);
      }
    }
    ctx.strokeStyle=color;ctx.lineWidth=Math.max(.8,r*.027);ctx.stroke();ctx.restore();
  }
  // Uneven rows of paired triangular faces. Share edges until they split.
  const rows=[[0,67],[.21,84],[.38,79],[.67,96],[.82,76],[.97,49],[1,25]]
    .map(([v,w],j)=>[-1,-.56,0,.55,1].map((u,i)=>[
      w*u+sin(j*3.7+i*8)*7,-v*320+(j&&j<6?sin(i*12.9+j*2.2)*13:0)]));
  const cells=[];
  for(let j=1;j<rows.length;j++)for(let i=0;i<4;i++){
    const [a,b]=rows[j-1].slice(i,i+2),[c,d]=rows[j].slice(i,i+2);
    if((i+j)%2)cells.push([a,b,c],[c,d,b]);
    else cells.push([a,c,d],[a,b,d]);
  }
  function shell(ctx,path,ice,reduced){
    const {age,palace,breakAge,release}=ice;
    const fill=smooth((age+2)/(palace?17:11));
    const burst=breakAge==null?0:(breakAge+1)/release;
    const split=burst?1:smooth((age-(palace?29:15))/10);
    const fade=1-smooth((burst-.28)/.72);
    ctx.save();ctx.globalAlpha=fade;
    haze(ctx,0,-6,137,26,'#9cffffd0');
    for(let i=0;i<cells.length;i++){
      const tri=cells[i],x=(tri[0][0]+tri[1][0]+tri[2][0])/3;
      const y=(tri[0][1]+tri[1][1]+tri[2][1])/3;
      const weight=clamp((fill*370+y)/49);
      if(!weight)continue;
      const outer=Math.abs(x)/95;
      ctx.save();
      if(burst&&!reduced){
        const speed=(palace?1.48:1)*burst;
        ctx.translate(x+(x*1.37+65*sin(23*i))*speed,
          Math.min(2,y+(y*.77-83+103*cos(i*7))*speed+173*burst*burst));
        ctx.rotate(sin(i*13)*5*burst);ctx.scale(.49+.51*cos(i*burst),1-.37*burst);
        ctx.translate(-x,-y);
      }
      ctx.globalAlpha=weight*fade;
      const frost=ctx.createLinearGradient(x-28,y+34,x+23,y-38);
      frost.addColorStop(0,'#033860a6');frost.addColorStop(.55,'#59ceef60');
      frost.addColorStop(1,i%3?'#e0ffffac':'#61d4ff85');
      ctx.globalAlpha*=burst?1:.33+outer*.71;
      path(tri,frost,'#d2ffff80',.85);
      if(i%5===0||outer>.72){
        const [a,b]=tri;
        path([a,b,[a[0]+(b[0]-a[0])*.55+4,a[1]+(b[1]-a[1])*.55+7]],'#ebffffa3');
      }
      ctx.restore();
    }
    if(!burst){
      // A moving frost line and a narrow reflection travel up the glass.
      ctx.save();ctx.beginPath();ctx.rect(-110,-fill*325,220,330);ctx.clip();
      const contour=[...rows.map(row=>row[0]),...rows.map(row=>row[4]).reverse()];
      path(contour,'#9afaff0b','#daffffdc',2);ctx.clip();
      const t=age*12-390;
      path([[-100,t+60],[100,t-113],[100,t-143],[-100,t+48]],'#ffffff36');
      for(let i=0;i<17;i++){
        const x=(i%2?1:-1)*(47+i*17%35),y=-12-(i*47)%281;
        flake(ctx,x,y,5+i*19%17,i,'#d5ffff9c');
      }
      // Branching fractures propagate from a single point under pressure.
      for(let i=0;i<9&&split>0;i++){
        const line=[[12,-147]];
        for(let j=1;j<=Math.ceil(split*8);j++){
          const r=Math.min(j,split*8),b=i*2.4+sin(j*9+i)*.13;
          const pt=[12+cos(b)*r*16,-147+sin(b)*r*26];
          line.push(pt);
          if(j%3===0)path([pt,[pt[0]+cos(b+1)*21,pt[1]+sin(b+1)*30]],null,'#edffff',1);
        }
        path(line,null,'#052b49c7',3);path(line,null,'#eeffff',1.4);
      }
      ctx.restore();
      haze(ctx,0,-fill*315,107,20,'#cefaffb0');
    }
    ctx.restore();
  }
  function chips(ctx,path,x,y,progress,size,reduced){
    if(progress>=1||progress<=0)return;
    ctx.save();ctx.translate(x,y);
    ctx.globalAlpha*=1-smooth((progress-.42)/.58);
    for(let i=0;i<(reduced?4:19);i++){
      const a=i*2.4,d=(.45+i%7*.09)*size*progress*(reduced?.28:1);
      ctx.save();ctx.translate(cos(a)*d,sin(a)*d+size*progress*(progress-.6));
      ctx.rotate(a+(reduced?0:progress*6));const w=size*(.018+.007*(i%5));
      path([[-w,0],[w,-w],[w*2.6,w*.3],[0,w*.8]],i%2?'#64bfe8':'#d9ffff','#e7ffff',.8);
      path([[-w,0],[w,-w],[0,w*.8]],'#176baeaa');ctx.restore();
    }
    ctx.restore();
  }
  return {clamp,smooth,haze,flake,shell,chips};
})();

function winterPalace(ctx,fx,{camY,palace}){
  const {strength,hit,age,intro,reduced}=fx;
  const {haze,flake}=Ice;
  const time=reduced?0:hit?52+age:intro*22+fx.p.attack.t;
  ctx.save();ctx.globalAlpha=strength;
  if(palace){
    const width=camY<561?1480:1350,height=width*9/16;
    ctx.drawImage(palace,(1280-width)/2,720-height,width,height);
  }
  // Cold fog rolls across the frozen floor. The focus stays on the fighters.
  for(let i=0;i<8;i++){
    haze(ctx,640+Math.sin(i*9+time*.014)*620,camY-16-29*Math.cos(i*3),
      258,40+21*Math.sin(i*5),'#bceeff36');
  }
  if(!reduced)for(let i=0;i<114;i++){
    const x=((i*317+time*(2+i%4))%1440)-80,y=(i*83+time*(2+i%3))%660;
    if(i%11===0)flake(ctx,x,y,9+i%7,i+time*.035,'#e9ffffa6');
    else{ctx.fillStyle='#d0faffb0';ctx.fillRect(x,y,1+i%3,2+i%3);}
  }
  ctx.restore();
}

function iceArt(ctx,g,hands,{path,sx,camY,zoom,shake,touch,reduced,film}){
  const {smooth,clamp,haze,flake,shell,chips}=Ice;
  const p=g.p.find(p=>p.id===2),q=g.p[1-p.side],a=p.attack;
  const scale=zoom*(touch?.88:1),dir=p.face;
  const x=sx(p.x)+shake,y=camY-p.y*.89;
  const [hx,hy]=hands[p.side];
  const charge=a?clamp(a.t/a.m.wind):0;
  const age=a?.contactAge??0,clock=reduced?0:g.tick+age;
  const tail=a?1-smooth(a.used?age/17:(a.t-a.m.wind-a.m.active)/10):0;
  const mark=a?.mark??p.x+dir*(a?.m.reach||0);
  // Limit the front of the cast to the rival before contact, even point blank.
  const gap=(q.x-p.x)*dir;
  const stop=a?.contactDistance??(gap>0?Math.min(gap,a?.m.reach):a?.m.reach);
  const ultimate=a?.key==='ult',skill=a?.key==='skill',heavy=a?.key==='heavy';
  function at(px,py,facing=1,size=scale){
    ctx.save();ctx.translate(px,py);ctx.scale(facing*size,size);
  }
  function spread(){
    const radius=a.special?.radius??64;
    const distance=(mark-p.x)*dir;
    const travel=smooth(charge*1.34);
    at(x,camY,dir,zoom);
    ctx.globalAlpha=tail;
    // Freeze wet patches in succession. Only the final marked pool catches.
    for(let i=0;i<11;i++){
      const d=distance*(i+1)/12,w=24*smooth((travel-i/13)*5);
      if(!w)continue;
      const v=Math.sin(i*2.36)*6;
      haze(ctx,d,v,w*2,w*.54,'#69efffbb');
      path([[d-w,v],[d+w*.33,v-w*.3],[d+w,v+2],[d-w*.43,v+w*.19]],'#b1ffff77','#c7faffbb',.8);
    }
    ctx.translate(distance,-4);
    haze(ctx,0,-6,radius*1.5,30,'#68dfffca');
    ctx.beginPath();ctx.ellipse(0,0,radius,13,0,0,Math.PI*2);
    ctx.fillStyle='#2080a75a';ctx.fill();ctx.strokeStyle='#d9ffff';ctx.lineWidth=1.8;ctx.stroke();
    ctx.save();ctx.scale(1,.21);flake(ctx,0,0,radius*(.4+.6*charge),clock*.03,'#ebffff');ctx.restore();
    for(let i=0;i<11;i++){
      const u=charge*((i*13+clock*1.5)%49)/49;
      haze(ctx,Math.cos(i*2.4)*radius,-u*44,25,8+u*20,'#bbf9ff55');
    }
    if(!a.landed)chips(ctx,path,0,-9,clamp((a.t-a.m.wind)/14),88,reduced);
    ctx.restore();
  }
  function ward(){
    at(x,y+68*scale*p.duck,dir);
    ctx.translate(72,-176);
    const r=1-.41*p.parry/5;
    ctx.scale(.47*r,r);
    const pane=ctx.createLinearGradient(-94,-90,78,96);
    pane.addColorStop(0,'#edffffca');pane.addColorStop(.35,'#69bbda52');pane.addColorStop(1,'#1c74b2ae');
    for(let i=0;i<6;i++){
      ctx.rotate(Math.PI/3);
      path([[0,0],[0,-112],[97,-56]],pane,'#c9ffffae',1.6);
      path([[0,-112],[97,-56],[79,-53],[0,-105]],'#c6ffffce');
    }
    flake(ctx,0,0,88,clock*.009,'#d6ffffec');ctx.restore();
  }
  function cast(){
    const reach=stop-((a.blocked??q.guarding)&&!a.landed?46:ultimate?0:23);
    const tx=heavy||ultimate?x+dir*reach*zoom:hx+dir*scale*18;
    const ty=ultimate?(gap<=a.m.reach?camY-q.y*.89:y)-156*scale:hy+(heavy?11*scale:0);
    const release=smooth((charge-(heavy?.57:.42))/(heavy?.43:.58));
    const size=ultimate?42:heavy?22:skill?22:17;
    at(hx,hy,dir);
    ctx.globalAlpha=tail*smooth(charge*3);
    haze(ctx,0,0,size*1.9,size*1.9,'#8aefffca');
    flake(ctx,0,0,size*(.45+.55*charge),clock*.07,'#eeffff');
    ctx.restore();
    if(skill||!release)return;
    const dx=(tx-hx)*dir/scale,dy=(ty-hy)/scale;
    at(hx,hy,dir);ctx.globalAlpha=tail*release;
    if(ultimate){
      // Four streams of frost braid together, then wrap around the target.
      const length=dx*release;
      for(let i=0;i<4;i++){
        const points=[];
        for(let j=0;j<=26;j++){
          const u=j/26;
          const bend=Math.sin(u*Math.PI)*Math.sin(u*5+clock*.16+i*1.57);
          points.push([length*u,dy*release*u+bend*68]);
        }
        path(points,null,'#51bee941',15);path(points,null,'#dfffffbf',1.8);
      }
      const rad=16+release*68;
      haze(ctx,length,dy*release,rad*1.35,rad*1.35,'#a5ecffac');
      flake(ctx,length,dy*release,rad,clock*.067,'#efffff');
      flake(ctx,length,dy*release,rad*.74,-clock*.046,'#9fe0ff');
    }else if(heavy){
      // Sections of a curling wave lock together around the palm, then
      // shear off from the crest when it reaches the rival.
      const h=57;
      const section=u=>[dx*u+Math.sin(u*Math.PI)*h*.29,dy*u-h*Math.sin(u*Math.PI)*.63];
      const edge=u=>{
        const [bx,by]=section(u);
        return [bx-10*Math.sin(u*13),by+h*(.21+.68*Math.sin(u*Math.PI))];
      };
      const sheet=ctx.createLinearGradient(0,-h,0,h);
      sheet.addColorStop(0,'#f0ffff');sheet.addColorStop(.39,'#83e8ffe6');
      sheet.addColorStop(.57,'#2396b5b8');sheet.addColorStop(1,'#0b397865');
      for(let i=0;i<14;i++){
        const u=i/14*release,v=(i+1)/14*release;
        const a0=section(u),b=section(v),c=edge(v),d=edge(u);
        path([a0,b,c,d],sheet,'#8edaef70',.65);
        path([a0,b,c],i%3?'#e2ffff3b':'#075d8c57');
        path([a0,b],null,'#efffff',2);
      }
      const [ex,ey]=section(release);
      haze(ctx,ex,ey,43,57,'#c7ffffdc');
      // A second spiral freezes into a crest around the wave front.
      for(let i=0;i<24;i++){
        const u=i/24,v=(i+1)/24;
        const curl=(t,r)=>[ex-h*.26+h*r*Math.cos(-2.1+5.3*t)*(.96-.68*t),
          ey+h*.12+h*r*Math.sin(-2.1+5.3*t)*(.96-.68*t)];
        path([curl(u,.96),curl(v,.96),curl(v,.57),curl(u,.57)],sheet,'#ccffff65',.55);
        path([curl(u,.96),curl(v,.96),curl(u,.85-.21*Math.sin(i*23))],'#ffffffb0');
        if(i%2)haze(ctx,...curl(u,1.03),10,10,'#c8ffffaa');
      }
    }else{
      const length=dx*release;
      path([[-32,-9],[length*.42,-16],[length,dy*release],[length*.5,15],[-39,8]],'#65caf78a','#c8fbff',1);
      path([[-32,-9],[length*.42,-16],[length,dy*release],[0,0]],'#e2ffffaa');
    }
    chips(ctx,path,dx,dy,age/15,ultimate?192:heavy?133:79,reduced);
    ctx.restore();
  }
  return {
    behind(){
      if(skill&&tail)spread();
      if(q.ice){
        at(sx(q.x)+shake,camY-q.y*.89);
        const v=smooth((q.ice.age+2)/14);
        ctx.globalAlpha=1-smooth((q.ice.breakAge??0)/q.ice.release);
        haze(ctx,0,-150*v,135,213*v,'#4dcaffbb');
        if(q.ice.palace){
          ctx.globalAlpha*=.53;
          flake(ctx,0,-150,213*v,clock*.013,'#71d9ff9c');
          flake(ctx,0,-150,176*v,-clock*.009,'#e3ffffc0');
        }
        ctx.restore();
      }
    },
    front(){
      if(p.guarding)ward();
      if(tail&&(!ultimate||film))cast();
      if(!q.ice)return;
      at(sx(q.x)+shake,camY-q.y*.89,q.ice.face);
      ctx.scale(q.ice.palace?1.18:1,([278,296,304,286,273][q.id]+18)/320);
      shell(ctx,path,q.ice,reduced);ctx.restore();
    }
  };
}
