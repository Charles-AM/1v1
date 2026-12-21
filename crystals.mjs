import * as T from 'three';

// One unit-long, asymmetric hexagonal crystal, its leading point at x=0.
// A small shared mesh pool covers windup, flight and the flying fragments.
export function crystalGeometry(){
  const points=[],colors=[];
  const ring=(x,r,phase)=>Array.from({length:6},(_,i)=>{
    const t=i*Math.PI/3+phase;
    return [x+.036*Math.sin(i*7),Math.cos(t)*r,Math.sin(t)*r];
  });
  const tail=ring(-.84,.67,.13),waist=ring(-.54,1,0),neck=ring(-.31,.75,.18);
  function triangle(a,b,c,...tones){
    points.push(...a,...b,...c);
    for(const tint of tones)colors.push(...new T.Color(tint).toArray());
  }
  const white=0xf5ffff,deep=0x033972,blue=0x119ce1,pale=0x56d9ff;
  for(let i=0;i<6;i++){
    const j=(i+1)%6,a=tail[i],b=tail[j],c=waist[i],d=waist[j],e=neck[i],f=neck[j];
    triangle([-1,.05,0],b,a,white,blue,pale);
    triangle(a,b,c,pale,white,i%2?deep:blue);
    triangle(b,d,c,white,i%2?blue:deep,i%2?pale:deep);
    triangle(c,d,e,i%3?deep:blue,pale,white);
    triangle(e,d,f,blue,i%2?deep:blue,pale);
    triangle(e,f,[0,0,0],i%2?deep:pale,i%2?white:blue,white);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

export function icePool(scene){
  const geometry=crystalGeometry();
  const material=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
    color:0xa0eaff,specular:0xd9ffff,shininess:32,emissive:0x002947});
  const pool=[];
  return (list=[])=>{
    for(let i=0;i<list.length;i++){
      if(!pool[i]){
        pool[i]=new T.Mesh(geometry,material);
        scene.add(pool[i]);
      }
      const m=pool[i],{x,y,dir,length,radius,roll,tilt}=list[i];
      m.visible=true;
      m.position.set(x,720-y,205);
      m.scale.set(dir*length,radius,radius);
      m.rotation.set(roll,0,-tilt*dir,'ZXY');
    }
    for(let i=list.length;i<pool.length;i++)pool[i].visible=false;
  };
}
