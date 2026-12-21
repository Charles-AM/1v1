import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Fittings for the five local VRoid exports, in millimetres in the joint frame.
// Batch by joint so the trim and stitching cost no additional draw calls.
export function outfit(id,bone){
  const groups=new Map();
  const ink=0x1a1925, gold=0xdba757, cord=0x922637, slate=0x353546, ivory=0xf6e8cd;
  const metal=0x9caacf, violet=0x71568e, jade=0x72dce1;
  function add(parent,geometry,color){
    const g=geometry.index?geometry.toNonIndexed():geometry;
    g.deleteAttribute('uv');
    const c=new T.Color(color),values=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<values.length;i+=3)c.toArray(values,i);
    g.setAttribute('color',new T.BufferAttribute(values,3));
    if(!groups.has(parent))groups.set(parent,[]);
    groups.get(parent).push(g);
  }
  function oval(parent,x,y,z,w,h,d,color,angle=0){
    add(parent,new T.SphereGeometry(1,12,8).scale(w,h,d).rotateZ(angle).translate(x,y,z),color);
  }
  function band(parent,y,z,w,d,height,color,taper=1,angle=0){
    add(parent,new T.CylinderGeometry(taper,1,height,32).scale(w,1,d).rotateZ(angle).translate(0,y,z),color);
  }
  const head=bone('Head'),waist=bone('Spine'),chest=bone('UpperChest');
  if(id===0){
    // A plum blossom on each side of the ponytail, and a bound silk sash.
    for(const side of [-1,1]){
      for(let i=0;i<5;i++){
        const a=2*i*Math.PI/5;
        oval(head,side*51,185+19*Math.cos(a),-133+19*Math.sin(a),8,15,13,0xd1495c);
      }
      oval(head,side*59,185,-133,9,12,12,gold);
      oval(head,side*87,14,2,6,15,6,gold);
    }
    band(waist,42,-6,147,119,71,0x391f2b,.92);
    for(const y of [13,69])band(waist,y,-6,y===13?149:140,y===13?121:116,5,gold);
    band(waist,40,-6,148,121,14,cord,1,-.07);
    oval(waist,-80,42,94,18,21,8,gold);
    oval(waist,-80,42,101,12,14,6,cord);
  }
  if(id===1){
    // Black belt with a double knot and two embroidered rank bars.
    band(waist,49,-19,194,138,75,ink,.94);
    for(const y of [24,69])band(waist,y,-19,194,139,5,slate);
    for(const sign of [-1,1]){
      const length=sign===1?157:192;
      const tab=(y,h,color,z)=>add(waist,new T.BoxGeometry(42,h,13)
        .translate(0,-y,0).rotateZ(sign*.39).rotateX(-.21).translate(0,43,z),color);
      tab(length/2,length,ink,134);
      for(const y of [length-14,length-26])tab(y,6,gold,137);
    }
    oval(waist,0,47,129,48,35,33,0x252430,-.3);
  }
  if(id===2){
    // Polished jade collar and a faceted ice pendant on the front of the robe.
    for(let i=-6;i<=6;i++){
      const a=i*.203;
      oval(chest,130*Math.sin(a),5+142*(1-Math.cos(a)),131-50*(1-Math.cos(a)),
        17,17,17,i%3===0?jade:0x254460);
    }
    add(chest,new T.OctahedronGeometry(1).scale(26,53,17).translate(0,-48,131),jade);
  }
  if(id===3){
    // Shaped half-mask. A dipped binding clears the ears and the centre
    // ridge leaves room for both the nose and the moving jaw.
    const cloth=[],indices=[],steps=36;
    const rows=[[-70,77,102],[-51,91,115],[-15,106,134],[6,114,147],[37,121,146],[44,121,147]];
    for(const [i,[y,w,d]] of rows.entries()){
      for(let j=0;j<=steps;j++){
        const a=j*2*Math.PI/steps,front=Math.max(0,Math.cos(a));
        const fold=4*Math.cos(i*Math.PI+Math.sin(a)*3);
        cloth.push(w*Math.sin(a),y+front**6*7-12*Math.abs(Math.sin(a)),(d+fold)*Math.cos(a));
        if(!i||!j)continue;
        const k=i*(steps+1)+j;
        indices.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1);
      }
    }
    const mask=new T.BufferGeometry();
    mask.setAttribute('position',new T.Float32BufferAttribute(cloth,3));
    mask.setIndex(indices);
    mask.computeVertexNormals();
    add(head,mask,ink);
    for(const sign of [-1,1]){
      for(let j=0;j<3;j++){
        oval(head,sign*(98+j*4),-27+j*13,53,6,2,14,0x766480);
      }
    }
    band(waist,27,-13,196,149,81,ink,.96);
    band(waist,32,-13,198,150,13,violet,1,.08);
  }
  if(id===1||id===3||id===4)for(const side of ['R','L']){
    const s=side==='R'?-1:1;
    const forearm=bone('LowerArm',side),shin=bone('LowerLeg',side);
    const wrist=Math.abs(bone('Hand',side).position.x)*1000;
    const ankle=-bone('Foot',side).position.y*1000;
    const cuff=(offset,r,width,color,slant=0)=>add(forearm,
      new T.CylinderGeometry(r,r,width,18).scale(1,1,1.08)
        .rotateZ(-s*(Math.PI/2+slant)).translate(s*(wrist-offset),0,0),color);
    if(id===1){
      // The uniform has long sleeves. Only tape the exposed wrist.
      cuff(-10,34,35,ivory);
      cuff(-15,35,5,0xaca18f,-.13);
    }else{
      const dark=id===3,base=dark?ink:0xa62733;
      for(let j=0;j<7;j++){
        const r=(dark?38:31)+j*.94;
        cuff(4+j*16,r,19,base);
        cuff(8+j*16,r+1,3,dark?slate:0xd4523c,(j%2?1:-1)*.09);
      }
      cuff(27,dark?42:35,10,dark?violet:ivory);
      cuff(97,dark?46:38,7,dark?metal:ink);
      const width=dark?48:39;
      for(let j=0;j<7;j++){
        const size=width+j*1.3;
        band(shin,-ankle+29+j*18,-7,size,size+7,21,base);
        band(shin,-ankle+34+j*18,-7,size+1,size+8,4,dark?slate:0xd4523c,1,s*.09);
      }
      band(shin,-ankle+122,-7,width+10,width+16,10,dark?violet:ivory);
    }
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.68});
  for(const [parent,parts] of groups){
    const mesh=new T.Mesh(mergeGeometries(parts),material);
    mesh.scale.setScalar(.001);
    mesh.name='Costume · '+parent.name;
    parent.add(mesh);
  }
}
