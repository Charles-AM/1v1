import * as T from 'three';
import {icePool} from './crystals.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {swordSample,restingReach,spinSample,spinEdge} from './sword.mjs';
import {seatJian,turnIntoCut,wrapFingers} from './jian.mjs';
import {makeWeapon} from './weapons.mjs';
import {outfit} from './costume.mjs';
import {lotusPose,lotusStance} from './yuzo.mjs';
import {expression} from './expression.mjs';
import {footwork,transitions} from './flow.mjs';
import {fitStrike,plantFoot} from './contact.mjs';
import {miroMotion,swordMotion} from './motion.mjs';
import {kickPhase} from './miro-kicks.mjs';

const {sin,cos,PI,min,max}=Math;
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{t=min(1,max(0,t));return t*t*(3-2*t);};
// A thin grazing highlight separates hair, sleeves and boots from the stage.
// Compress highlights so bright cloth keeps its folds under the key light.
function fighterLight(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float edge = 1.0 - abs(normal.z);
    float rim = edge*edge * (0.24 + 0.76*smoothstep(-0.35,0.6,normal.y));
    float lightFabric = smoothstep(0.18,0.64,dot(diffuseColor.rgb,vec3(0.21,0.72,0.07)));
    outgoingLight += vec3(0.061,0.069,0.085) * rim * (1.0-lightFabric);
    outgoingLight *= 1.0 - 0.39 * lightFabric * smoothstep(0.35,0.91,edge);
    vec3 bright = max(outgoingLight - 0.68, vec3(0.0));
    outgoingLight -= bright * (bright / (bright + 0.32));
    #include <opaque_fragment>
  `);
}
function fighter(gltf,id,clip){
  const body=gltf.scene,group=new T.Group(),bones={};
  group.add(body);
  const faces=[];
  body.traverse(m=>{
    if(m.isBone)bones[m.name]=m;
    if(!m.isMesh)return;
    m.frustumCulled=false;
    if(m.morphTargetInfluences)faces.push(m);
    const mat=m.material;
    // Only solid surfaces cast shadows. The painted lashes and other face
    // layers would otherwise leave dark streaks on the cheeks.
    m.castShadow=/SKIN|CLOTH|HAIR/.test(mat.name);
    m.receiveShadow=true;
    if(/CLOTH/.test(mat.name)){
      // Dye the existing fabric without painting over seams or folds.
      mat.color.multiply(new T.Color([0xe3c9c5,0xa5b7ce,0x84b6c9,0x827884,0xf2decb][id]));
    }
    if(/SKIN/.test(mat.name))mat.color.multiply(new T.Color(0xffeee4));
    if(/EyeWhite|EyeHighlight/.test(mat.name))mat.color.multiply(new T.Color(0xd8d5ce));
    mat.roughness=/HAIR/.test(mat.name)?.56:/SKIN/.test(mat.name)?.76:.93;
    if(mat.map){
      mat.map.minFilter=T.LinearMipmapLinearFilter;
      mat.map.generateMipmaps=true;
      mat.map.anisotropy=4;
    }
    if(!/Eye|Brow|Mouth/.test(mat.name))mat.onBeforeCompile=fighterLight;
    if(mat.transparent){mat.depthWrite=false;mat.alphaTest=.05;}
    if(mat.name.includes('Highlight'))m.renderOrder=3;
    if(mat.name.includes('Brow')||mat.name.includes('Eyeline'))m.renderOrder=2;
  });
  const bone=(key,side='C')=>bones['J_Bip_'+side+'_'+key];
  outfit(id,bone);
  const hips=bone('Hips'),spine=bone('Spine'),chest=bone('Chest'),head=bone('Head');
  // Keep the face, hair and accessories together. Preserve combat scale.
  head.scale.multiply(new T.Vector3(.94,.975,.95));
  body.updateMatrixWorld(true);
  const height=head.getWorldPosition(new T.Vector3()).y+.152;
  const heightPx=[278,296,304,286,273][id];
  const footY=bone('Foot','L').getWorldPosition(new T.Vector3()).y;
  const hair=Object.keys(bones).filter(n=>/^J_Sec_Hair\d+_01$/.test(n)).map(n=>bones[n]);
  const arms=['L','R'].map(side=>({
    front:side==='L',s:side==='L'?1:-1,
    arm:bone('UpperArm',side),elbow:bone('LowerArm',side),hand:bone('Hand',side),
    thigh:bone('UpperLeg',side),shin:bone('LowerLeg',side),foot:bone('Foot',side)
  }));
  for(const [name,b] of Object.entries(bones)){
    if(id===0&&name.startsWith('J_Bip_R_'))continue;
    if(/(Index|Middle|Ring|Little)\d$/.test(name))b.rotateZ((name.includes('_L_')?-1:1)*(id===2?.25:id===4?.12:1.1));
  }
  // Wrap the thumb across the curled index finger instead of leaving it in T-pose.
  for(const {s,front} of arms){
    const side=front?'L':'R';
    const thumb=bone('Thumb1',side);
    if(thumb && id!==2 && id!==4){
      thumb.rotation.set(.25,-s*.43,-s*.53,'YZX');
      bone('Thumb2',side).rotation.set(0,s*1.11,0);
      bone('Thumb3',side).rotation.set(0,s*.59,0);
    }
  }
  if(id===0)wrapFingers(bone);
  const weapon=(id===0||id===3)?makeWeapon(id===3):null;
  if(weapon)group.add(weapon);
  const tmp=new T.Vector3(), tip=new T.Vector3(), baseL=new T.Vector3(),baseR=new T.Vector3(),pelvis=new T.Vector3();
  const rest=new Map();
  for(const b of Object.values(bones))rest.set(b,b.quaternion.clone());
  const gait=footwork(id);
  const poseBone=/^J_Bip_.*_(Hips|Spine|Chest|UpperChest|Neck|Head|Shoulder|UpperArm|LowerArm|Hand|UpperLeg|LowerLeg|Foot)$/;
  const blendPose=transitions([body,...Object.values(bones).filter(b=>poseBone.test(b.name))]);
  const unit=height/heightPx;
  const motion=id===1&&clip?miroMotion(clip,bones,rest):null;
  const sword=id===0&&clip?.cuts?swordMotion(clip,bones,rest):null;
  function rotate(b,x=0,y=0,z=0){
    b.quaternion.copy(rest.get(b));b.rotateY(y);b.rotateX(x);b.rotateZ(z);
  }
  // Contact points along the tucked silhouette, in fractions of standing height.
  const supports=[[hips,.089],[spine,.077],[chest,.083],[head,.106]];
  for(const {front,elbow,hand,shin,foot} of arms){
    supports.push([elbow,.04],[hand,.04],[shin,.048],[foot,footY/height],
      [bone('ToeBase',front?'L':'R')||foot,.028]);
  }
  const pivot=new T.Vector3();
  function rollPose(p,t){
    const r=p.roll;
    const tuck=ease(r.t/7)*ease((r.total-r.t)/9);
    const u=r.phase%1;
    const press=Math.pow(max(0,cos((u-.56)*PI*3)),2);
    const plant=Math.pow(max(0,cos(u*2*PI)),2);
    const turn=2*PI*r.phase-.45*sin(2*PI*u);
    // Curl the trunk first. Rotate around the tucked body in the arena plane,
    // transferring ground contact from feet to hips, shoulder, hands and feet.
    body.rotation.set(0,mix(1.02,1.38,tuck),turn,'ZXY');
    rotate(hips,.19*tuck,0,.09*tuck);
    rotate(spine,.08+.47*tuck,-.22+.11*tuck);
    rotate(chest,.34*tuck,-.10+.22*tuck);
    rotate(head,.47*tuck,.48-.36*tuck);
    for(const {s,front,arm,elbow,hand,thigh,shin,foot} of arms){
      const knee=mix(.35,2.35+plant*.22,tuck);
      const lift=mix(.19+s*.26,2.32-plant*.53+s*.1,tuck);
      rotate(thigh,-lift,.13*s,s*.16);
      rotate(shin,knee);
      rotate(foot,lift-knee+.29*tuck);
      const pitch=mix(front?.71:.29,1.15+press*1.32,tuck);
      const spread=mix(front?.21:.35,.18+press*.2,tuck);
      arm.rotation.set(-pitch,mix(front?.06:.73,.35,tuck),-s*(PI/2-spread),'YXZ');
      elbow.rotation.set(0,-s*mix(front?1.43:1.96,1.75-press*.67,tuck),0);
      hand.rotation.set(0,0,press*tuck*s*.51);
    }
    blendPose(p,t,'roll');
    body.updateMatrixWorld(true);
    pivot.setFromMatrixPosition(hips.matrixWorld).lerp(tmp.setFromMatrixPosition(chest.matrixWorld),.32);
    let floor=Infinity;
    for(const [joint,radius] of supports){
      floor=min(floor,tmp.setFromMatrixPosition(joint.matrixWorld).y-height*radius);
    }
    body.position.set(-pivot.x*tuck,-floor,0);
    if(weapon){
      // Stow the blade while the hands support the body.
      weapon.scale.setScalar(1-ease(tuck*1.4));
      weapon.rotation.set(0,.08,id===3?-1.46:1.47,id===0?'YZX':'XYZ');
      if(id===0)seatJian(arms[1].hand,weapon);
      else weapon.position.copy(arms[1].hand.localToWorld(tmp.set(-.073,-.025,.006)));
    }
    arms[0].hand.getWorldPosition(tip);
  }
  // Poses are evaluated from the simulation clock so hit-stop also freezes the rig.
  function pose(p,t,ko,won,portrait,rival){
    motion?.reset();
    sword?.reset();
    const original=p.attack;
    let a=original;
    if(original?.m.barrage){
      const {m,t}=original,offsets=m.barrage.offsets,count=offsets.length;
      // Split the strike timeline at the midpoint between adjacent impacts.
      let index=0;
      while(index<count-1&&t>=m.wind+1+(offsets[index]+offsets[index+1])/2)index++;
      const peak=m.wind+offsets[index]+1;
      const last=index===count-1;
      const wind=index===0?m.wind:(offsets[index]-offsets[index-1])/2-1;
      const recovery=last?m.recovery:(offsets[index+1]-offsets[index])/2;
      const local=Math.max(0,Math.min(wind+1+recovery, t-peak+wind+1));
      a={...original,form:last?'uppercut':index%2?'cross':'jab',key:last?'ult':'light',
        m:{...m,wind,active:1,recovery,total:wind+1+recovery},t:local,follow:index%2};
    }
    const kind=a?.key,special=kind==='skill'||kind==='ult';
    const ultimate=kind==='ult',skill=kind==='skill';
    const form=a?.form,sweep=form==='sweep',flying=form==='flying',lowJab=id===1&&form==='lowJab';
    const parrying=form==='intercept',lunging=form==='lunge'||id===1&&kind==='skill';
    const rising=form==='uppercut'||id===1&&kind==='ult';
    const flow=gait(p,t);
    const guard=a?0:flow.guard,run=a?0:flow.dash,air=p.y>0;
    const neutral=!a&&!ko&&!won&&!p.stun&&!p.roll;
    const free=neutral?(1-guard)*(1-run)*(1-flow.air)*(1-(p.duck||0)):0;
    const landing=neutral?flow.land:0;
    const state=ko||won?'finish':p.stun?'hurt':original||(p.dash?'dash':air?'air':
      p.guarding?'guard':p.duck?'duck':p.walk?'walk':'ready');
    const hurt=ko||!p.stun?0:sin(PI*.65*p.stun/p.stunMax)*(.14+.86*ease((p.stunMax-p.stun)/3));
    const breath=flow.breath,step=flow.step*free;
    const sway=flow.sway*free;
    // Give the knife and spell gestures room to unwind through the
    // shoulder before the hand reaches full extension.
    const snap=id===3?(kind==='light'?.30:ultimate?.54:skill?.41:.48):
      id===2?(special?.54:.44):ultimate?.76:skill?.69:.6;
    const wind=a?ease(a.t/(a.m.wind*(id===3||id===2?snap:.62))):0;
    const release=a?ease((a.t-a.m.wind*snap)/(a.m.wind*(1-snap))):0;
    const recover=a?ease((a.t-a.m.wind-a.m.active)/(a.m.recovery*.88)):0;
    const close=rival?ease((225-rival.distance)/75):0;
    const guardAngle=mix(.07+.02*close,1.33,guard);
    const cut=id===0&&a?swordSample(a,guardAngle):null;
    const spin=cut&&kind==='heavy'?spinSample(a):null;
    const strike=cut?cut[1]:release*(1-recover),load=cut?cut[0]:wind*(1-release);
    const impact=rival?.impact;
    const flinch=impact?impact.force*ease((impact.age+1)/4)*(1-ease((impact.age-5)/10)):0;
    const pain=max(hurt,flinch);
    const weights=expression(id,t,ko||p.stun?0:min(1,strike+.55*load),pain,ko);
    for(const face of faces){
      for(const name in weights){
        const i=face.morphTargetDictionary[name];
        if(i!=null)face.morphTargetInfluences[i]=weights[name];
      }
    }
    const lotus=id===4&&a?lotusPose(a):null;
    const kick=!!a?.kickGap;
    // Chamber, extend and re-chamber before lowering the foot. Keep the thigh
    // tracking the opponent in the arena plane as the hip turns.
    const chamber=kick?wind*(1-ease((recover-.36)/.64)):0;
    const extension=kick?release*(1-ease(recover/.55)):0;
    const jab=kind==='light'&&(id===2||a.follow%2===0)&&id!==0&&id!==3&&!lunging&&form!=='riposte';
    const low=id===3?.18:0,duck=neutral?flow.duck:ease(p.duck||0);
    const dashDir=(p.dashDir||p.face)*p.face;
    const burst=run*sin(PI*(1-(p.dash||0)/12));
    const twist=kick?.18:jab?-.28:.64;
    body.rotation.set(0,portrait?.39:1.02-(spin?.hips??lotus?.body.turn??0),0,'ZXY');
    body.position.set(0,0,0);
    if(weapon)weapon.scale.setScalar(1);
    if(p.roll&&!ko&&!won){
      motion?.apply(p,t,false,false,true);
      rollPose(p,t);return;
    }
    const enter=a?.previousCut?ease(a.t/5):1;
    const gather=ultimate?load*(id===3?1:id===2?.25:.6):skill?load*(id===3?1:.55):0;
    const slip=skill&&id===3?load+.72*strike:0;
    const sink=sweep?chamber:parrying?wind*(1-recover):rising?load*.7:0;
    const stumble=p.reaction==='sweep'?hurt:0;
    const recoil=p.reaction==='uppercut'?.53:p.reaction==='roundhouse'?.42:.23;
    const hipTurn=cut?cut[7]:(strike-load*.6)*twist*.43+(sweep?.39*strike:0);
    rotate(hips,0,hipTurn);
    rotate(spine,.08+low+duck*.53+run*(dashDir>0?.39:-.14)+guard*.14+.012*breath-hurt*(recoil+.11)+strike*(kick?-.36:.23)+load*.11+
      slip*.50+sink*.32+stumble*.64+(lunging?.34*strike:rising?-.44*strike:0),
      -.22+twist*(strike*.58-load*.47),ko?.38:0);
    rotate(chest,ultimate?(id===3?.31*strike:-.16*load):0,
      -.10+step*.12+(ultimate&&id!==2?.4*(strike-load)*enter:0));
    rotate(head,.026-breath*.014+.15*guard-run*(dashDir>0?.21:-.08)-hurt*recoil-duck*.41-sink*.3,portrait?-.15:.48-twist*(strike*.75-load*.6));
    if(lotus){
      const {hip,lean,shoulders,look}=lotus.body;
      rotate(hips,0,hip);
      rotate(spine,.08+lean,-.22+shoulders);
      rotate(chest,0,-.10);
      rotate(head,.026-lean*.62,.48+look);
    }
    for(const strand of hair){
      rotate(strand,.027*breath+.085*(run+hurt)-.048*strike+.08*landing+.08*flow.lean*free,.046*step+.22*flow.trail*free);
    }
    let ground=Infinity;
    for(const {s,front,arm,elbow,hand,thigh,shin,foot} of arms){
      const attacking=front===(jab||lowJab)&&!kick;

      const jizo=id===2;
      let pitch=front?.71:.29,bend=front?1.43:1.96;
      let spread=front?.21:.35,yaw=front?.06:.73;
      if(id===0&&!front){pitch=portrait?.69:.22;bend=1.10;spread=.47;}
      if(id===0&&portrait&&front){pitch=.24;bend=1.17;}
      if(id===1){pitch+=front?.13:.22;bend+=.04;}
      if(id===2){pitch=front?.93:.23;bend=front?.72:1.13;}
      if(id===3){pitch=front?.92:.46;bend=front?1.65:1.32;}
      if(id===4){pitch=front?1.03:.38;bend=front?.92:1.88;yaw=front?.13:.81;spread=front?.23:.31;}
      pitch+=.02*breath-.16*s*step;
      pitch=mix(pitch,.82,guard);bend=mix(bend,1.85,guard);spread=mix(spread,.14,guard);
      const gesture=(jizo&&kind&&kind!=='light')||(special&&id===3);
      if(cut){
        if(front){
          // Draw the free hand back as the sword shoulder comes forward.
          pitch+=.18*load-.58*strike;
          bend+=.32*strike;
        }else{
          pitch=cut[2]+.02*breath;
          bend=cut[3]+.34*close*strike;
          yaw-=.67*strike;
          spread-=.32*strike;
        }
      }else if(attacking&&!gesture){
        pitch=mix(pitch,id===3?-.14:id===2?.12:-.62,load);
        bend=mix(bend,1.85,load);
        pitch=mix(pitch,1.73+(special?.17:0),strike);
        bend=mix(bend,.12,strike);
        yaw=mix(yaw,weapon?-.14:jab?.78:.58,strike);
        spread=mix(spread,.05,strike);
      }else if(kick){
        pitch=mix(pitch,front?.97:-.98,strike);bend=mix(bend,.54,strike);
      }
      if(gesture&&!front){
        // Preserve the contact orientation of the casting hand and knife.
        yaw=mix(yaw,weapon?-.14:jizo?.43:.58,strike);
        spread=mix(spread,.05,strike);
      }
      if(jizo&&(kind==='heavy'||skill)){
        // Gather the shot near the ribs, then send the rear palm forward.
        pitch=mix(pitch,front?1.12:skill?.55:-.08,load);
        bend=mix(bend,front?.87:1.62,load);
        pitch=mix(pitch,front?.44:skill?.77:.73,strike);
        bend=mix(bend,front?1.57:.23,strike);
        spread=mix(spread,front?.39:.1,strike);
      }
      if(skill&&id===3){
        pitch=mix(pitch,front?.62:-.81,load);
        pitch=mix(pitch,front?-.82:1.71,strike);
        bend=mix(bend,.27,strike);
      }
      if(ultimate&&id===2){
        pitch=mix(pitch,2.31+(.25*s),load);bend=mix(bend,.86,load);
        pitch=mix(pitch,.83+.1*s,strike);bend=mix(bend,.23,strike);
        spread=mix(spread,.17,load+strike);
      }
      if(ultimate&&id===3){
        pitch=mix(pitch,front?1.08:-.78,load);
        pitch=mix(pitch,front?-.91:1.66,strike);bend=mix(bend,.16,strike);
      }
      if(hurt){
        const give=min(1,1.18*pain);
        pitch=mix(pitch,front?.03:-.46,give);
        bend=mix(bend,front?1.9:.95,give);
        spread=mix(spread,front?.33:.53,give);
      }
      if(run){
        pitch=mix(pitch,front?.64:-.42,run);
        bend=mix(bend,front?1.78:1.04,run);spread=mix(spread,.31,run);
      }
      if(ko||won){
        pitch=ko?.12:front?2.63:-.78;
        bend=won?.37:.51;spread=.38;
      }
      if(parrying){
        pitch=front?1.36:.96;bend=front?1.18:2.08;yaw=front?.61:.81;
      }
      if(rising&&attacking){
        pitch=mix(pitch,2.02,strike);bend=mix(bend,1.14,strike);
      }
      if(id===1&&kick&&front){
        pitch=mix(pitch,1.08,chamber);bend=mix(bend,1.87,chamber);
      }
      const pose=lotus?.limbs[front?0:1];
      if(pose)({pitch,bend,yaw,spread}=pose);
      arm.rotation.set(-pitch,yaw,-s*(PI/2-spread),'YXZ');
      elbow.rotation.set(0,-s*bend,0);
      hand.rotation.set(0,0,id===4?s*(.21+(lotus&&!kick&&(front||lotus.twin)?.56*lotus.drive:0)):0);
      if(jizo&&a){
        hand.rotateZ(s*(.61*strike-.26*load));
        const v=a.m.volley;
        if(v&&a.t>=a.m.wind&&a.t<=a.m.wind+a.m.active+v.interval&&v.interval>1){
          const recoil=sin(PI*(a.t-a.m.wind)/v.interval)**2;
          if(!front||ultimate){elbow.rotateY(-s*.29*recoil);arm.rotateX(.17*recoil);}
        }
      }
      let lift=(jizo?.09:.26)*s;
      let knee=(jizo?.08:.35)+.1*guard+low;
      if(!a&&!air&&!ko&&!won&&!hurt&&!run){
        const settle=[.035,0,.012,.115,.087][id]*(1-duck);
        knee+=settle*(1.6+.26*breath);
        lift+=settle*(1+.14*breath);
      }
      if(air){
        // The lead knee rises first. Reach for the floor on descent.
        const tuck=a?1:flow.air*ease((p.vy+16)/14);
        lift+=(front?.62:.23)*tuck;knee+=(front?.72:1.04)*tuck;
      }
      if(run){
        // Gather the trailing leg as the leading foot reaches out.
        const lead=s===dashDir;
        lift+=s*.21*run+(lead?.22:-.13)*burst;
        knee+=(lead?.22:.39)*run+(lead?.27:.66)*burst;
      }
      knee+=landing*.59;
      lift+=knee*.55+(jizo?.03:.15)*s*strike;
      knee=mix(knee,2.1,duck);
      lift=mix(lift,1.14+s*.48,duck);
      let legYaw=front?.09:-.19,spreadLeg=s*(jizo?.04:.15);
      if(kick){
        if(front){
          // Pick up the support foot during the setup step and plant it before extension.
          const plant=air||!a.step?0:sin(PI*min(1,a.t/(a.m.wind*.62)))*a.step/26;
          lift=mix(lift,.25,chamber)+.34*plant;
          knee=mix(knee,.34,chamber)+.65*plant;
          legYaw+=.35*chamber;
        }else{
          legYaw=mix(legYaw,PI/2-body.rotation.y-hipTurn+.14,chamber);
          spreadLeg*=1-chamber;
          lift=mix(lift,mix(1.47,special?2.15:1.91,extension),chamber);
          knee=mix(knee,mix(1.97,.16,extension),chamber);
        }
      }
      if(sweep||stumble||parrying||rising){
        const fold=stumble||sink;
        lift=mix(lift,front?1.36:.79,fold);knee=mix(knee,2.14,fold);
        if(sweep&&!front){
          legYaw=mix(legYaw,1.65-body.rotation.y-hipTurn,chamber);
          lift=mix(lift,1.32,extension);knee=mix(knee,.18,extension);
        }
      }
      if(flying){
        lift=mix(lift,front?.76:1.49,extension);
        knee=mix(knee,front?1.85:.15,extension);
      }
      if(lunging){
        knee=mix(knee,front?1.32:.22,strike);
        lift=mix(lift,front?1.17:-.75,strike);
      }
      if(jizo&&kind==='heavy'&&!air){
        knee+=load*.53+strike*(front?.58:.17);
        lift+=load*.29+strike*(front?.57:-.32);
      }
      if(cut&&!air){
        // Keep the lead knee tracking over the toes as the rear heel pivots.
        legYaw-=hipTurn*(front?.87:.54);
      }
      if(cut&&!air&&!special){
        // Pick up the rear foot to make space, then drive onto the front knee.
        const retreat=a.step?sin(PI*min(1,a.t/Math.floor(a.m.wind*.56))):0;
        const drive=strike*(kind==='heavy'||a.follow===2?.95:.64);
        lift=mix(lift,front?.94:-.51,drive);
        knee=mix(knee,front?1.23:.23,drive);
        if(!front){knee+=.53*retreat;lift+=.19*retreat;}
      }
      if(spin&&!air){
        // Draw the stance in around the pivot. Lift the trailing heel and
        // open back out just before the blade meets the opponent.
        const tuck=ease(spin.u/.45)*(1-ease((spin.u-.55)/.43));
        lift=mix(lift,front?.32:.59,tuck);
        knee=mix(knee,front?.56:1.48,tuck);
        spreadLeg*=1-.62*tuck;
      }
      if((ultimate||skill)&&!kick){
        lift=mix(lift,front?1.38:.68,gather);
        knee=mix(knee,1.92,gather);
        if(id===3||id===0){
          lift=mix(lift,front?1.19+.34*slip:-.58,strike*enter);
          knee=mix(knee,front?1.39+.59*slip:.31,strike*enter);
        }
      }
      if(!air&&!ko&&pain){
        knee+=pain*(front?.36:.24);
        lift+=pain*(front?.23:.11);
      }
      if(ko){lift=front?1.4:.8;knee=front?1.5:2.2;}
      if(pose)({lift,knee,legYaw,splay:spreadLeg}=pose);
      rotate(thigh,-lift,legYaw,spreadLeg);
      rotate(shin,knee);
      rotate(foot,lift-knee+(air?.36*(a?1:flow.air):0)+(pose?pose.ankle:front?0:-(sweep?.15:.64)*extension));
    }
    if(cut&&!portrait&&!ko&&!won&&!p.stun){
      sword?.apply(a);
      turnIntoCut(spine,bone('UpperChest')||chest,head,cut[8],spin);
    }
    if(motion){
      const weight=motion.apply(original?.m.barrage?{...p,attack:a}:p,t,ko,won,portrait);
      body.rotation.y=mix(body.rotation.y,1.45,weight);
      // The captured boxing guard has a deep chin tuck. Lift the gaze
      // without adding rotation to the neck during a reaction.
      if(!ko&&!won&&!p.stun)head.rotateX(-.24*weight*(sweep||flying?1:1-.57*strike));
    }
    if(neutral){
      // Offset the ribs and the hands from the pelvis, with the head
      // counter-rotating to keep the eyes on the opposing fighter.
      const lean=.115*flow.lean*free+.17*landing;
      hips.rotateY(-.59*sway);
      spine.rotateX(lean+.28*sway);
      chest.rotateY(sway+.035*step);
      chest.rotateX(-.032*breath*free);
      head.rotateX(-.75*lean-.21*sway);
      head.rotateY(-.41*sway-.035*step);
      const pulse=[.042,.082,.028,.073,.096][id]*flow.pulse*(1-flow.walk)*free;
      for(const {arm,elbow,s,thigh,shin,foot} of arms){
        // Share the bend between hip and ankle so the sole stays level.
        thigh.rotateX(-.5*pulse);
        shin.rotateX(pulse);
        foot.rotateX(-.5*pulse);
        arm.rotateY(s*(.44*sway-.08*landing));
        elbow.rotateY(s*(.34*flow.trail*free-.04*step));
      }
    }
    if(id===3&&!portrait&&!ko&&!won)head.rotateX(-.12*(1-hurt));
    // Body blows fold the ribs over the hips. A high strike turns the
    // chin first. The arms give with the blow instead of dropping at once.
    if(flinch&&!ko){
      const high=impact.high;
      spine.rotateX((high?-.09:.28)*flinch);
      chest.rotateY(impact.twist*.28*flinch);
      head.rotateY(-impact.twist*.44*flinch);
      head.rotateX((high?-.19:.18)*flinch);
    }
    // Coil low into Iron Rush and drive the rear shoulder through the cross.
    if(skill&&id===1&&motion&&!clip?.ironRush){
      spine.rotateX(.32*load+.09*strike);
      arms[0].thigh.rotateX(-.43*load);
      arms[0].shin.rotateX(.77*load);
      arms[1].thigh.rotateX(-.27*load);
      arms[1].shin.rotateX(.68*load);
    }
    // Apply transitions before grounding, grip alignment and strike IK.
    // Those constraints therefore still win on the exact impact frame.
    if(flow.walk*free>0&&!portrait){
      const weight=flow.walk*free;
      const width=[41,45,35,43,42][id];
      const drop=[17,21,12,21,18][id]+2.8*flow.bob;
      for(const limb of arms){
        const arc=limb.front?flow.front:flow.back;
        const x=(limb.s*width+arc.x)*unit;
        plantFoot(limb,x,footY+(drop+arc.y)*unit,-limb.s*unit*14,arc.pitch,weight);
      }
    }
    if(!portrait)blendPose(p,t,state);
    // A single directional flip around the hips, only on an uncommitted jump.
    if(id===1&&p.flip&&!a&&!p.stun&&!ko&&!won&&!portrait){
      const u=ease((p.flip.age-5)/34);
      const tuck=ease((p.flip.age-3)/9)*(1-ease((p.flip.age-30)/9));
      body.rotation.set(0,1.38,0,'ZXY');
      rotate(hips,.16*tuck);
      rotate(spine,.44*tuck,-.1);
      rotate(chest,.25*tuck);
      rotate(head,.22*tuck,.36);
      for(const {s,front,arm,elbow,hand,thigh,shin,foot} of arms){
        rotate(thigh,-mix(front?.31:.18,1.95,tuck),.08*s,s*.12);
        rotate(shin,mix(.43,2.12,tuck));
        rotate(foot,mix(-.12,-.18,tuck));
        arm.rotation.set(-mix(front?.84:.48,1.26,tuck),front?.12:.56,-s*1.29,'YXZ');
        elbow.rotation.set(0,-s*mix(1.55,1.85,tuck),0);
      }
      // Rotate about the current pelvis, not the floor or scene root.
      body.updateMatrixWorld(true);
      hips.getWorldPosition(pelvis);
      body.rotation.z=-2*PI*u*(p.flip.direction||1);
      body.updateMatrixWorld(true);
      hips.getWorldPosition(tmp);
      body.position.copy(pelvis).sub(tmp);
      arms[0].hand.getWorldPosition(tip);
      return;
    }
    // A distinct loaded uppercut after the five straight punches.
    if(id===1&&original?.m.barrage&&ultimate&&!portrait){
      const coil=sin(PI*min(1,a.t/(a.m.wind+1)));
      spine.rotateX(.23*coil);
      for(const limb of arms){
        limb.foot.getWorldPosition(tmp);
        plantFoot(limb,tmp.x,tmp.y+36*unit,tmp.z,0,coil);
      }
    }
    // Crouch beneath the usual jab while keeping both feet in place.
    if(lowJab&&!portrait){
      const u=ease(a.t/(a.m.wind*.65))*(1-ease((a.t-a.m.wind-a.m.active)/a.m.recovery));
      for(const limb of arms){
        limb.foot.getWorldPosition(tmp);
        plantFoot(limb,tmp.x,tmp.y+65*unit,tmp.z,0,u);
      }
    }
    // Keep the trunk up in flight. Compute the extension from the actual
    // thigh and shin lengths instead of targeting a fixed, too-short reach.
    const snapKick=id===1&&flying&&!portrait;
    let baseFloor;
    if(snapKick){
      const {lift,snap,land}=kickPhase(a);
      arms[0].foot.getWorldPosition(baseL);
      arms[1].foot.getWorldPosition(baseR);
      hips.getWorldPosition(pelvis);
      baseFloor=min(baseL.y,baseR.y);
      const airLift=lift*ease(p.y/26);
      const rear=arms[1];
      rear.thigh.getWorldPosition(tmp);
      const length=rear.shin.position.length()+rear.foot.position.length();
      const target=tmp.clone().add(new T.Vector3(.995,-.08,.035).normalize().multiplyScalar(length*.998));
      const x=mix(pelvis.x+40*unit,target.x,snap);
      const y=mix(baseFloor+103*unit,target.y,snap);
      const z=mix(baseR.z*.58,target.z,snap);
      plantFoot(rear,x,y,z,0,airLift,{x:0,y:1,z:.16});
      plantFoot(arms[0],pelvis.x+34*unit,baseFloor+(83-19*snap)*unit,baseL.z,0,airLift*(1-.4*land));
    }
    for(const {foot} of arms){
      foot.updateWorldMatrix(true,false);
      ground=min(ground,tmp.setFromMatrixPosition(foot.matrixWorld).y);
    }
    // Raise/lower the hips to keep the lowest foot on the plane as the knees flex.
    // Keep the airborne arc independent of the folded support leg.
    const airborne=lotus&&ultimate?ease(p.y/36):0;
    body.position.y=(footY-(snapKick&&flying?baseFloor:ground))*(1-airborne);
    if(lotus&&kick&&rival?.distance>0){
      body.position.x=-lotusStance(a,rival.distance,rival.guarding)*height/heightPx;
    }else if(kick&&rival&&rival.distance>0&&!snapKick){
      // Shift the hips over the support leg as the knee comes up. Hold the
      // stance through impact, then return after the kicking foot retracts.
      const set=ease(a.t/(a.m.wind*.68));
      const reset=ease((a.t-a.m.wind-a.m.active-a.m.recovery*.24)/(a.m.recovery*.68));
      const room=a.kickGap+((a.blocked??rival.guarding)?20:0)-rival.distance;
      body.position.x=-min(75,max(0,room))*set*(1-reset)*height/heightPx;
    }
    if(weapon){
      if(cut&&rival&&rival.distance>0){
        // Leave enough blade between the guard and target on a crowded swing.
        const {arm,elbow,hand}=arms[1];
        const blocked=a.blocked??rival.guarding;
        const room=(spin?min(rival.distance,rival.contact??rival.distance):rival.distance)-(blocked?40:18);
        let reach=max(36,room-93,min(61,room-49));
        if(spin){
          const retract=ease((spin.u-.72)/.28)*(1-ease((spin.u-1.32)/.32));
          reach=mix(reach,max(57,room-119),retract);
        }
        const blend=(a.follow?1:ease(a.t/5))*ease((a.m.total-a.t)/7);
        fitStrike(arm,elbow,hand,reach*height/heightPx,false,blend);
      }
      if(id===0&&!portrait){
        const hand=arms[1].hand;
        hand.getWorldPosition(weapon.position);
        // Turn the cutting plane in depth at close range. Keep the vertical
        // travel of the tip and the full blade length, even on a short cut.
        let angle=cut?cut[4]:guardAngle;
        const scale=heightPx/height;
        const blocked=a?.blocked??rival?.guarding;
        const distance=rival?.distance??Infinity;
        // Never extend into knockback. Release the distance constraint as
        // the hilt comes home so idle guard resumes without a jump.
        const limit=rival&&a?.contactDistance!=null?mix(min(distance,rival.contact??a.contactDistance),distance,
          ease((a.t-a.cutImpact)/(a.m.total-a.cutImpact))):distance;
        const room=limit-(blocked?40:18);
        const reach=weapon.userData.tip.x*scale;
        if(angle<0)angle=max(angle,-Math.asin(min(1,max(0,(weapon.position.y*scale-8)/reach))));
        const available=reach*cos(angle);
        const extension=cut?cut[6]:restingReach;
        // Estimate from the wrist and refine once using the seated grip.
        weapon.position.x+=.05;
        for(let pass=0;pass<2;pass++){
          const length=min(available*.99,room-weapon.position.x*scale);
          const yaw=Math.acos(max(.23,min(.99,length/available-(1-extension)*.86)));
          const [bearing,tilt]=spin?spinEdge(spin,yaw,angle):[-yaw,angle];
          weapon.rotation.set(cut?cut[5]:.08,bearing,tilt,'YZX');
          seatJian(hand,weapon);
        }
      }else{
        const stance=-.8+(ultimate?1.45:skill?1.09:.9)*strike;
        const angle=portrait?(id===3?1.03:.84):mix(stance,-.98,close*(1-strike-load));
        weapon.rotation.set((id===3?-.12:.08)+.23*(strike-load),portrait&&id===0?.94:.075,angle,'ZYX');
        if(id===0)seatJian(arms[1].hand,weapon);
        else weapon.position.copy(arms[1].hand.localToWorld(tmp.set(-.073,-.025,.006)));
      }
    }
    // The captured uppercut uses the left hand. The procedural fallback uses the right.
    const lead=rising&&clip?.uppercut?true:id===1&&form?form==='jab'||lowJab:jab;
    const limb=arms[lotus?(lotus.leg??0):kick||!lead?1:0];
    const end=kick?limb.foot:limb.hand;
    const powerJab=id===1&&ultimate&&!portrait;
    const extendArm=(lowJab||powerJab)&&!portrait;
    if(extendArm){
      const drive=ease((a.t-a.m.wind*.4)/(a.m.wind*.6))*(1-ease((a.t-a.m.wind-a.m.active)/(a.m.recovery*.55)));
      limb.arm.getWorldPosition(tmp);
      const length=limb.elbow.position.length()+limb.hand.position.length();
      const angle=powerJab?mix(-.6,1.22,ease(a.t/(a.m.wind+1))):-.045;
      const direction=new T.Vector3(cos(angle),sin(angle),.025).normalize();
      const target=tmp.clone().addScaledVector(direction,length*.998);
      plantFoot({thigh:limb.arm,shin:limb.elbow,foot:limb.hand,front:true},target.x,target.y,target.z,0,drive,{x:0,y:-1,z:.14});
    }
    const physical=!weapon&&a&&!parrying&&!(id===2&&special);
    if(physical&&rival&&rival.distance>0){
      const scale=heightPx/height;
      end.getWorldPosition(tip);
      const h=tip.y*scale-rival.elevation;
      if(h>=-12&&h<=rival.height){
        // Stop at the near edge of the torso, guard, or leading shin. Allow for
        // the hand beyond the wrist and the foot beyond the ankle.
        const surface=rival.guarding?44:sweep?39:24;
        const stop=(rival.distance-surface-(kick?21:lotus?18:13))/scale;
        const blend=ease((a.t-a.m.wind*.45)/(.45*a.m.wind));
        if(snapKick||extendArm){
          const over=max(0,tip.x-stop);
          body.position.x-=over*blend;
        }else if(kick)fitStrike(limb.thigh,limb.shin,end,stop,true,blend);
        else fitStrike(limb.arm,limb.elbow,end,stop,false,blend);
        if(lotus?.twin)fitStrike(arms[1].arm,arms[1].elbow,arms[1].hand,stop,false,blend);
      }
    }
    end.getWorldPosition(tip);
    if(weapon)weapon.localToWorld(tip.copy(weapon.userData.tip));
  }
  return {group,draw(p,x,y,size,t,ko,won,portrait=false,rival){
    // Evaluate bones in meter space, then mirror the whole pose toward the rival.
    group.position.set(0,0,0);group.scale.setScalar(1);group.updateMatrixWorld(true);
    pose(p,t,ko,won,portrait,rival);
    const scale=(portrait?size:heightPx*size)/height;
    group.scale.set(scale*p.face,scale,scale);
    group.position.set(x,720-y,0);
    return [x+tip.x*scale*p.face,y-tip.y*scale];
  }};
}
window.loadFighters=async canvas=>{
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  const scene=new T.Scene(), camera=new T.OrthographicCamera(0,1280,720,0,1,5000);
  camera.position.z=2300;
  const sky=new T.HemisphereLight(0xfff8f4,0xe9d2f9,1.36);
  const key=new T.DirectionalLight(0xffebd2,2.38);
  key.target.position.set(640,360,0);
  key.position.set(1140,1160,1050);
  scene.add(key.target);
  // One shallow shadow map for both moving silhouettes and their clothing.
  // Skip the extra geometry pass on touch devices.
  if(!matchMedia('(pointer: coarse)').matches){
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    key.castShadow=true;
    key.shadow.mapSize.set(1536,1536);
    Object.assign(key.shadow.camera,{left:-740,right:740,top:700,bottom:-700,near:350,far:2500});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias=1.4;
    key.shadow.bias=-.00022;
    key.shadow.intensity=.66;
  }
  const rim=new T.DirectionalLight(0xffcfac,2.1);
  rim.position.set(-3,5,-5);
  scene.add(sky,key,rim);
  const drawIce=icePool(scene);
  const faces=[],models=[],loader=new GLTFLoader();
  for(const asset of window.arcAssets){
    const image=new Image();image.src=asset.face;await image.decode();faces.push(image);
    const bytes=Uint8Array.from(atob(asset.data),c=>c.charCodeAt(0));
    const model=fighter(await loader.parseAsync(bytes.buffer,''),models.length,asset.motion);
    models.push(model);scene.add(model.group);asset.data=null;
  }
  return {faces,begin(stage){
      sky.color.setHex(stage.sky);sky.groundColor.setHex(stage.bounce);
      key.color.setHex(stage.key);rim.color.setHex(stage.rim);
      for(const m of models)m.group.visible=false;
    },
    fight(p,...args){const m=models[p.id];m.group.visible=true;return m.draw(p,...args);},
    render(crystals){drawIce(crystals);renderer.render(scene,camera);}};
};
