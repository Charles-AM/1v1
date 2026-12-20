import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Each station is [distance from palm, cutting edge, spine, half thickness].
// A sword has a central ridge. The knife keeps a thick spine and a long bevel.
const sword=[
  [.127,-.027,.027,.0058],[.176,-.027,.027,.0056],[.255,-.024,.024,.005],
  [.58,-.020,.020,.004],[.755,-.017,.017,.0034],[.817,-.013,.013,.0027],
  [.858,-.006,.006,.0015],[.881,0,0,0]
];
const knife=[
  [.078,-.024,.027,.006],[.105,-.024,.028,.006],[.12,-.035,.028,.0058],
  [.16,-.032,.028,.0057],[.21,-.032,.027,.005],[.25,-.034,.026,.0046],
  [.282,-.032,.024,.004],[.314,-.023,.019,.003],[.343,-.009,.014,.002],
  [.368,.008,.008,0]
];

// Flat normals at bevel boundaries keep both edges legible at game scale.
function steel(short){
  const stations=short?knife:sword;
  const section=short?[[0,0],[.12,.38],[.57,.9],[.63,.96],[.93,1],[1,.52]]:
    [[0,0],[.089,.29],[.441,.96],[.50,1],[.559,.96],[.911,.29],[1,0]];
  const shades=short?[0xf5fbff,0x748aa2,0x475462,0x293441,0xa9bbca]:
    [0xf9ffff,0x8b9fb0,0x596774,0xcbd9df,0xe4f0f6,0xffffff];
  const vertices=[],colors=[];
  function surface(a,b,c,d,shade){
    const tint=new T.Color(shade);
    // At the tip the two end vertices coincide, leaving one triangle.
    const face=b.every((value,i)=>value===c[i])?[a,c,d]:[a,b,c,a,c,d];
    for(const v of face){
      vertices.push(...v);colors.push(tint.r,tint.g,tint.b);
    }
  }
  const point=([x,low,high,z],[u,h],s)=>[x,low+(high-low)*u,z*h*s];
  for(let j=1;j<stations.length;j++){
    const start=stations[j-1],end=stations[j];
    for(const side of [1,-1]){
      for(let i=0;i<section.length-1;i++){
        const a=point(start,section[i],side),b=point(end,section[i],side);
        const c=point(end,section[i+1],side),d=point(start,section[i+1],side);
        if(side===1)surface(a,b,c,d,shades[i]);
        else surface(d,c,b,a,shades[i]);
      }
    }
    if(short){
      const top=section.at(-1);
      surface(point(start,top,1),point(end,top,1),point(end,top,-1),point(start,top,-1),0x89949f);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  // A narrow reflected band follows blade rotation. This avoids loading an
  // environment map into the offline game or changing character lighting.
  const mat=new T.ShaderMaterial({
    vertexColors:true,
    vertexShader:`
      varying vec3 tint;
      varying vec3 n;
      varying vec2 local;
      varying float tilt;
      void main(){
        tint=color;
        n=normalize(normalMatrix*normal);
        local=position.xy;
        tilt=normalize(normalMatrix*vec3(1.,0.,0.)).y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying vec3 n;
      varying vec2 local;
      varying float tilt;
      void main(){
        float s=local.x+local.y*.7+tilt*.28+n.y*.11;
        float shine=pow(max(0.,cos(15.*s)),18.);
        float sky=smoothstep(-.27,.16,n.y);
        vec3 reflection=mix(vec3(.31,.38,.48),vec3(.94,1.,1.03),sky);
        vec3 finish=tint*(reflection+.13+.14*sin(21.*s))+
          vec3(.54,.65,.76)*shine*(.24+tint.b);
        gl_FragColor=vec4(finish,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.name=short?'Satin steel · drop point':'Polished steel · double edge';
  return mesh;
}

export function makeWeapon(short){
  const weapon=new T.Group();
  weapon.name=short?'Hikuto · clan knife':'Nari · plum blossom jian';
  const pieces=[];
  const patina=short?0x343e49:0x755231,accent=short?0x88909c:0xc49a59;
  const leather=short?0x15171c:0x27191e,cord=short?0x34383a:0x562632;
  function add(geometry,x,y,z,color){
    const g=geometry.index?geometry.toNonIndexed():geometry;
    g.translate(x,y,z);
    g.deleteAttribute('uv');
    const shade=new T.Color(color),colors=[];
    for(let i=0;i<g.attributes.position.count;i++)colors.push(shade.r,shade.g,shade.b);
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    pieces.push(g);
  }
  function sleeve(a,b,r1,r2,color){
    const g=new T.CylinderGeometry(r2,r1,b-a,12).rotateZ(-Math.PI/2).scale(1,1,.84);
    add(g,(a+b)/2,0,0,color);
  }
  function outline(points,depth,color,z=0){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    const g=new T.ExtrudeGeometry(shape,{depth,bevelThickness:.0017,bevelSize:.0017,bevelSegments:1});
    add(g,0,0,z-depth/2,color);
  }
  const rear=short?-.079:-.131,front=short?.06:.088;
  sleeve(rear,front,.019,.017,leather);
  const wraps=short?9:14;
  for(let i=0;i<wraps;i++){
    const u=(i+.5)/wraps,r=.020-.002*u;
    const band=new T.CylinderGeometry(r,r,.009,10,1,true)
      .rotateZ(-Math.PI/2+.32).scale(1,1,.87);
    add(band,rear+(front-rear)*u,0,0,cord);
  }
  sleeve(rear-.013,rear,.022,.021,patina);
  sleeve(rear,rear+.005,.021,.021,accent);
  sleeve(front-.011,front,.021,.022,patina);
  sleeve(front-.003,front+.004,.022,.022,accent);
  if(short){
    // Low-profile finger guard and a pierced pommel.
    outline([[.054,-.042],[.073,-.048],[.082,-.029],[.084,.028],[.064,.029],[.06,-.014]],.028,patina);
    sleeve(.079,.093,.027,.024,patina);
    add(new T.TorusGeometry(.018,.0055,8,20),rear-.026,.003,0,patina);
    for(const x of [rear+.013,front-.019])add(new T.SphereGeometry(.0045,8,6),x,0,.016,accent);
  }else{
    // Swept quillons, a bronze throat and a plum flower set into the guard.
    sleeve(.093,.135,.032,.026,patina);
    sleeve(.119,.135,.029,.027,accent);
    sleeve(rear-.044,rear-.013,.015,.029,patina);
    sleeve(rear-.05,rear-.041,.011,.016,accent);
    sleeve(rear-.021,rear-.016,.028,.029,accent);
    outline([[.081,0],[.09,-.044],[.111,-.081],[.131,-.086],[.116,-.05],
      [.109,-.029],[.121,0],[.109,.029],[.116,.05],[.131,.086],[.111,.081],[.09,.044]],.035,patina);
    for(const s of [-1,1]){
      outline([[.095,.038*s],[.113,.077*s],[.125,.081*s],[.106,.041*s]],.002,accent,.019*s);
      const disc=new T.CylinderGeometry(.022,.022,.006,12).rotateX(Math.PI/2);
      add(disc,.101,0,.021*s,0x362429);
      for(let j=0;j<5;j++){
        const a=2*Math.PI*j/5;
        add(new T.SphereGeometry(.0066,8,5),.101+.011*Math.cos(a),.011*Math.sin(a),.024*s,accent);
      }
    }
  }
  const mounts=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({
    vertexColors:true,metalness:.31,roughness:.44
  }));
  mounts.name='Grip and fittings';
  weapon.add(steel(short),mounts);
  const [length,offset]=(short?knife:sword).at(-1);
  weapon.userData.tip=new T.Vector3(length,offset,0);
  return weapon;
}
