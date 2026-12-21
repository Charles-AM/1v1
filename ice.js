'use strict';
const Ice=(()=>{
  const {PI}=Math;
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
  return {smooth,haze,flake};
})();

function winterPalace(ctx,fx,{camY,palace}){
  const {strength,hit,age,intro,reduced}=fx;
  const {haze,flake}=Ice;
  const time=reduced?0:hit?22+hit.castTick+age:intro*22+fx.p.attack.t;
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

// Projectile tips are in simulation space. The body grows away from the
// wrist and the short wake ends at the tail, independent of camera motion.
function iceArt(ctx,g,hands,{path,sx,camY,zoom,shake,touch,reduced}){
  const {smooth,haze}=Ice;
  const size=zoom*(touch?.88:1),crystals=[],wakes=[],bursts=[],charges=[];
  const dimensions={dart:[67,9],bolt:[85,13],lance:[121,17],spear:[169,24]};
  const clock=reduced?0:g.tick;
  for(const p of g.p){
    const a=p.attack,v=a?.m.volley;
    if(!v||g.phase!=='fight')continue;
    const [x,y]=hands[p.side];
    const phase=a.t-a.m.wind;
    const power=smooth(a.t/a.m.wind)*(1-smooth((phase-a.m.active)/7));
    if(!power)continue;
    charges.push({x:x+12*p.face*size,y,power,dir:p.face});
    // Stage the unreleased shards outside the face and draw them to the palm.
    const n=v.damage.length;
    for(let i=0;i<n;i++){
      const left=i*v.interval-phase;
      if(left<0)continue;
      const gather=smooth((a.t-i*1.6)/(.74*a.m.wind));
      const ready=smooth(left/(n===1?7:10));
      const off=(i%2?1:-1)*(34+Math.floor(i/2)*38);
      const [l,r]=dimensions[i===n-1?v.kind:'dart'];
      const length=Math.min(l*(n===1?.5:.62),49+ready*62)*size*gather;
      if(length<1)continue;
      const aim=x+p.face*(length*.68+12*size);
      const rack=sx(p.x)+shake-p.face*(27+(i%2)*24)*size;
      const px=n===1?aim:aim+(rack-aim)*ready;
      const rest=camY-p.y*.89-size*(174+off+3*Math.sin(clock*.1+i));
      const py=n===1?y:y+(rest-y)*ready;
      crystals.push({x:px,y:py,dir:p.face,length,radius:r*size*gather*.73,
        roll:clock*.12+i,tilt:n===1?0:off*.002*ready});
    }
  }
  for(const shot of g.shots){
    const {dir,index,kind,travel}=shot;
    const [l,r]=dimensions[kind];
    const x=sx(shot.x)+shake,y=camY-shot.base*.89-shot.height*size;
    const length=Math.min(l*size,(travel+19)*zoom);
    const roll=clock*.175+index;
    const tilt=travel>=360?0:-Math.atan(shot.arc*Math.PI/360*Math.cos(travel*Math.PI/360));
    crystals.push({x,y,dir,length,radius:r*size,roll,tilt});
    wakes.push({x,y,dir,length,tilt,radius:r*size,trail:Math.min(l*1.1,travel*.65)*size});
    // Smaller splinters spin around the lance. The core alone deals damage.
    if(kind==='lance'||kind==='spear'){
      for(let i=0;i<3;i++){
        const angle=roll+i*2.094;
        crystals.push({x:x-dir*length*(.4+.13*Math.cos(angle)),y:y+r*size*1.34*Math.sin(angle),
          dir,length:length*.45,radius:r*size*.21,roll:angle,tilt:.11*Math.cos(angle)});
      }
    }
  }
  for(const f of g.fragments){
    const u=(f.age+1)/18,k=(f.kind==='spear'?2:f.kind==='lance'?1.35:1)*(f.hit?1:.4);
    const x=sx(f.x)+shake,y=camY-f.base*.89-f.height*size;
    const radius=k*size;
    bursts.push({x,y,radius,u});
    for(let i=0;i<(reduced?4:Math.round(11*k));i++){
      const a=i*2.4+f.index,flight=radius*(reduced?23:66+i*29%75)*(1-(1-u)**2);
      const r=radius*(1-u)*(1.7+i%4);
      if(r<.3)continue;
      crystals.push({x:x+f.dir*flight*(Math.cos(a)-.22),y:y+flight*Math.sin(a)+radius*u*u*78,
        dir:f.dir,length:r*(2+i%4),radius:r,roll:a+u*6,tilt:a+(reduced?0:u*5)});
    }
  }
  function behind(){
    for(const {x,y,power} of charges)haze(ctx,x,y,47*size*power,38*size*power,'#75e6ff8c');
    for(const {x,y,dir,length,tilt,radius,trail} of wakes){
      ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.rotate(tilt);
      haze(ctx,-length*.55,0,length*1.13,radius*2.8,'#66eaff93');
      const mist=ctx.createLinearGradient(-length-trail,0,0,0);
      mist.addColorStop(0,'#63c8ff00');mist.addColorStop(.7,'#74e3ffb3');mist.addColorStop(1,'#edffff');
      for(let i=-1;i<=1;i++){
        const h=radius*i*.51;
        path([[-length-trail,h*1.45],[-length*.66,h-radius*.21],[-length*.13,0],[-length*.66,h+radius*.22]],mist);
      }
      if(!reduced)for(let i=0;i<12;i++){
        const t=(i*31+clock*7)%107/107;
        const dx=-length*.72-t*trail,dy=radius*Math.sin(i*2.4)*(.43+t*1.12);
        ctx.globalAlpha=1-t;
        path([[dx,dy],[dx-3-i%6,dy]],null,'#dcffff',1.4);
      }
      ctx.restore();
    }
  }
  function front(){
    for(const {x,y,power,dir} of charges){
      ctx.save();ctx.globalAlpha=power;
      haze(ctx,x,y,19*size,15*size,'#f3ffffe0');
      if(!reduced)for(let i=0;i<12;i++){
        const u=(i*13+clock*3)%53/53;
        ctx.fillStyle='#d0faff';ctx.globalAlpha=u*power;
        ctx.fillRect(x-dir*(1-u)*size*44,y+Math.sin(i*13)*(1-u)*size*37,2.2,2.2);
      }
      ctx.restore();
    }
    for(const {x,y,radius,u} of bursts){
      const k=(1-u)*radius;
      if(k<=0)continue;
      ctx.save();ctx.globalAlpha=(1-u)*(reduced?.4:1);
      haze(ctx,x,y,k*64,k*58,'#5ad9ffee');
      haze(ctx,x,y,k*32,k*32,'#fafffffc');
      if(!reduced)haze(ctx,x,y,k*103,k*4,'#eaffff');
      ctx.restore();
    }
  }
  return {crystals,behind,front};
}
