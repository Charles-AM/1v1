'use strict';
const Models = (() => {
  const {add,mix,mul,sub,joint,rotate}=Mesh;
  const {sin,cos,PI}=Math;
  const ease=t=>{t=Math.max(0,Math.min(t,1));return t*t*(3-2*t);};
  const ink='#201b32', blue='#384577', skin='#f9ad80', boot='#29263d', red='#df233e',
    silk='#ffecdf', silver='#dce5ff', cyan='#49e7ff', gold='#ffc568';
  function head(r,center,ren,turn,t,speed){
    const {orb,loft,rod,face}=r;
    const pt=(x,y,z)=>add(center,rotate([x,y,z],turn));
    const hair=ren?'#d7daef':'#211b34', sheen=ren?'#fff6e8':'#433254';
    loft([[pt(10,-23,0),5,6],[pt(5,-18,0),12,14],[pt(1,-6,0),18,18],
      [pt(0,8,0),19,19],[pt(-1,18,0),14,14],[pt(-2,22,0),7,8]],skin,12);
    orb(pt(-6,-5,16),4.3,5,3,skin);
    face(pt(17,0,5),pt(23,-8,3),pt(16,-10,7),null,'#e5916b');
    // Eyelids, angular brow, iris and mouth sit just above the cheek.
    for(const side of [1,-1]){
      const eye=(x,y,z)=>pt(x,y,z*side);
      face(eye(5,0,18.6),eye(17,-4,9.3),eye(10,-7,16.4),null,'#fff6e1');
      rod(eye(4,1,19),eye(17,-3.8,9.6),1.8,.7,ink);
      rod(eye(4,5,19),eye(17,0,10),2,1,ink);
      orb(eye(12,-4,15.4),1.85,2.25,1.75,ren?'#009ab8':'#78308e',6);
      rod(eye(12,-13,11.1),eye(18,-12,5),.6,.45,'#672839');
      if(!ren)rod(eye(3,-12,16.3),eye(11,-8,15.6),.65,.4,'#9e4540');
    }
    orb(pt(-5,10,0),22,18.8,21,hair,11);
    orb(pt(-14,0,0),14,18,19,hair,9);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      const root=pt(-4+14*cos(a),17,14*sin(a));
      const end=pt(-15+24*cos(a),ren?28+7*sin(i*13):3,22*sin(a));
      rod(root,end,8,.15,i%2?sheen:hair,5);
    }
    for(let k=-2;k<=2;k++){
      const side=k*9;
      const top=pt(9,20,side*.62);
      const mid=pt(17-Math.abs(k)*2,12,side);
      rod(top,mid,7,6,k===0?sheen:hair,6);
      rod(mid,pt(23-Math.abs(k)*10, k===0?0:Math.abs(k)===2?-15:4,side*1.15),6,.1,hair,6);
    }
    if(ren){
      for(let i=0;i<7;i++){
        const a=i*.96;
        rod(pt(-15,11,11*cos(a)),pt(-43+5*cos(i),18+20*sin(a),20*cos(a)),9,.2,i%2?sheen:hair,5);
      }
      return;
    }
    const tie=pt(-23,20,0);
    orb(tie,8,8,10,red);
    for(let j=-1;j<=1;j++){
      const root=add(tie,[0,1,j*5]);
      const mid=add(root,[-32,4+j*6+sin(t*.09)*3,j*6]);
      const low=add(mid,[-25-speed*17,-38+12*speed+sin(t*.09-1)*6,j*5]);
      rod(root,mid,6,10,hair);
      rod(mid,low,10,6,j===1?sheen:hair);
      rod(low,add(low,[-12-speed*22,-28+12*sin(t*.09-2),0]),6,.1,hair,5);
    }
    for(const j of [-1,1]){
      const mid=add(tie,[-52,8*sin(t*.12)+7*j,16]);
      rod(tie,mid,5,3.8,red,5);
      rod(mid,add(mid,[-46,13*sin(t*.12-1)-15+j*7,1]),4,.1,red,5);
    }
  }
  function draw(r,p,t,ko=false,win=false){
    const {rod,orb,loft,face}=r;
    const ren=p.id===1, a=p.attack, m=a?.m;
    const wind=a?ease(a.t/(m.wind*.7))*(1-ease((a.t-m.wind+5)/5)):0;
    const strike=a?ease((a.t-m.wind+5)/6)*(1-ease((a.t-m.wind-m.active)/m.recovery)):0;
    const strong=a&&a.key!=='light', guard=Number(p.guarding);
    const recoil=p.stun?Math.min(1,p.stun/Math.max(1,p.stunMax-4)):0;
    const air=Math.min(1,p.y/90), dash=p.dash?1:0, walking=p.walk!==0&&!air;
    const speed=Number(walking)+dash+strike;
    const pulse=sin(t*.095+3*p.side);
    const duck=p.duck||0;
    const drop=duck*67+guard*12+wind*10+12*strike+dash*26+recoil*10+air*12+(ko?68:0);
    const hip=[0,124-drop+pulse*1.8+(walking?3*cos(p.stride*2):0),0];
    const lean=11+duck*35+strike*(strong?36:23)-wind*19-recoil*44+dash*37+(ko?30:0);
    const twist=.6-.2*wind+.46*strike;
    const neck=add(hip,[lean,87-lean*lean*.004-(ko?31:0),2]);
    const torso=(u,dx=0,z=0)=>add(mix(hip,neck,u),rotate([dx,0,z],-twist));
    const cloth=ren?'#222943':silk, trim=ren?cyan:red;
    for(const j of [-1,1]){
      const root=add(hip,[j*8,0,j*10]);
      const phase=p.stride+(j===1?0:PI);
      const step=walking?Math.asin(sin(phase))*29:j*(48+strike*18+guard*5+dash*13);
      const toe=[step+9+(air?(j===1?14:-10):0),12+(walking?Math.max(0,cos(phase))*21:0)+
        air*(j===1?41:17),j*24];
      if(ko && j===-1)toe[0]=-72;
      const knee=joint(root,toe,[1,0,j*.42],64);
      const ankle=add(toe,[-7,2,0]);
      const pant=ren?'#32364e':'#423764';
      rod(root,knee,20,14,pant,9);
      orb(knee,14,15,14,pant);
      rod(knee,ankle,15,8,pant);
      const cuff=mix(knee,ankle,.48);
      rod(cuff,ankle,12,9,boot);
      rod(cuff,mix(knee,ankle,.56),12.5,12,ren?blue:'#b7a5b4');
      if(ren)rod(mix(knee,ankle,.7),mix(knee,ankle,.74),11,11,cyan);
      const foot=add(toe,[0,-3,0]);
      loft([[add(foot,[5,-8,0]),20,10],[add(foot,[5,-4,0]),20,10,ren?silver:ink],
        [add(foot,[4,2,0]),19,10],[add(foot,[-5,9,0]),11,9]],boot,9);
    }
    // Waist, fitted jacket, lapels and split coat tails.
    loft([[torso(-.1),23,26],[torso(.17),17,20],[torso(.58),21,26],[torso(.81),22,29],
      [torso(.95),17,22],[neck,12,14]],cloth,12);
    for(const j of [-1,1]){
      const tail=add(hip,[-26-20*speed,ren?-32:-43,j*31]);
      face(torso(.09,-17,j*15),torso(.09,10,j*21),add(tail,[44,0,j*2]),add(tail,[-12,-8,0]),cloth);
      rod(add(tail,[-12,-8,0]),add(tail,[44,0,j*2]),1.6,1.5,ren?cyan:blue);
    }
    loft([[torso(.02),23,27],[torso(.17),21,25]],ren?ink:blue);
    rod(torso(.1,-22,13),add(hip,[-59,4*sin(t*.13),25]),6,3,trim);
    // Sash knot and the near edge of the tunic.
    const seam=add(hip,[8,11,27]);
    orb(seam,6,5,5,trim);
    rod(seam,add(hip,[-27,10,25]),2.8,2.6,trim);
    rod(add(hip,[-20,12,16]),add(hip,[-47-speed*18,-18+sin(.12*t)*7,30]),5,2,trim);
    rod(torso(.93),add(neck,[4,11,0]),11,10,skin);
    if(ren){
      loft([[torso(.83),21,26],[add(neck,[0,7,0]),21,23],[add(neck,[0,10,0]),22,24,cyan]],ink,9);
      rod(torso(.15,17,12),torso(.93,15,18),1.9,2,cyan);
    }else{
      rod(torso(.95,4,23),torso(.2,20,9),6,4,blue);
      rod(torso(.98,1,24),torso(.25,20,11),2,1,red);
    }
    const skull=add(neck,[6,22-guard*4,1]);
    head(r,skull,ren,.29+wind*.19-strike*.23,t,speed);
    if(!ren) {
      const collar=add(neck,[1,-2,8]);
      rod(add(collar,[-21,-8,5]),add(collar,[8,2,8]),5,5,blue);
      rod(add(collar,[8,2,8]),add(collar,[21,-16,10]),4,4,blue);
    }
    let weapon;
    for(const j of [-1,1]){
      const lead=j===1;
      const shoulder=torso(.82,0,j*28);
      const main=lead!==Boolean(a?.follow%2 && ren);
      let fist=add(neck,[lead?58:32,ren?(lead?-13:0):(lead?-50:-24),j*29]);
      if(guard)fist=add(neck,[lead?34:48,lead?13:4,j*17]);
      if(dash||ko)fist=add(shoulder,[ko?30:-65,ko?-65:-29,j*12]);
      if(win)fist=add(shoulder,[lead?37:-12,lead?74:-70,j*14]);
      if(air)fist=add(fist,[0,14,0]);
      if(recoil)fist=mix(fist,add(shoulder,[-39,-46,j*17]),recoil);
      const prep=add(shoulder,[strong?1:-22,strong?73:9,12*j]);
      const hit=add(shoulder,[83,strong?-14:2,j*4]);
      if(main){
        fist=mix(fist,prep,wind);
        fist=mix(fist,hit,strike);
      }else{
        fist=mix(fist,add(shoulder,[-54,-39,10*j]),strike);
      }
      const elbow=joint(shoulder,fist,[-.6,-1,.38*j],43);
      const sleeve=ren?skin:cloth;
      orb(shoulder,15,16,15,sleeve);
      rod(shoulder,elbow,15,ren?10:16,sleeve,9);
      if(lead){
        const patch=add(shoulder,[0,-4,15]);
        if(!ren){
          for(let i=0;i<5;i++)orb(add(patch,[4*cos(i*1.257),4*sin(i*1.257),0]),2.7,2.7,1.7,red,6);
          orb(patch,2,2,2,gold,5);
        }else{
          rod(mix(shoulder,elbow,.31),mix(shoulder,elbow,.53),15,14,ink);
          rod(mix(shoulder,elbow,.36),mix(shoulder,elbow,.4),15.3,15.3,cyan);
        }
      }
      orb(elbow,ren?10:15,ren?10:15,ren?10:15,sleeve);
      rod(elbow,fist,ren?10:14,7,sleeve);
      rod(mix(elbow,fist,.4),fist,11,7,ren?ink:blue,8);
      rod(mix(elbow,fist,.7),mix(elbow,fist,.81),10,9,trim);
      orb(fist,10,10,9,ren?boot:skin);
      if(ren){
        for(let i=-1;i<2;i++)rod(add(fist,[6,4*i,5]),add(fist,[8,4*i,0]),2,2,cyan,5);
      }
      if(lead) weapon=fist;
    }
    if(!ren){
      const angle=ko?-1:win?1.37:guard?1.25:dash?-2.55:.53+1.32*wind-.68*strike-.11*recoil;
      const point=d=>add(weapon,[cos(angle)*d,sin(angle)*d,d*.04]);
      rod(point(-27),point(13),4,4,ink);
      rod(point(-29),point(-25),5,5,gold);
      rod(point(11),point(16),11,11,gold,10);
      const off=[-sin(angle)*5,cos(angle)*5,0];
      face(add(point(16),off),add(point(121),off),point(139),point(16),silver);
      face(sub(point(16),off),sub(point(121),off),point(139),point(16),'#efffff');
      rod(point(16),point(134),1.35,.35,'#79a3d3',4);
    }
    return r.project(weapon);
  }
  return {draw};
})();
if(typeof module!=='undefined')module.exports=Models;
