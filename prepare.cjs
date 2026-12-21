// Build local game assets from VRoid Studio 1.0 exports. Never rewrite a source.
const fs=require('node:fs'), path=require('node:path'), sharp=require('sharp');
const assert=require('node:assert/strict');
const names=['Nari','Miro','Jizo','Hikuto','Yuzo'];
function words(...values){
  const buf=Buffer.alloc(4*values.length);
  values.forEach((v,i)=>buf.writeUInt32LE(v,i*4));
  return buf;
}
const pad=(n,byte=0)=>Buffer.alloc((4-n%4)%4,byte);
async function prepare(dir,name){
  const file=fs.readFileSync(path.join(dir,name+'.vrm'));
  assert.equal(file.toString('ascii',0,4),'glTF');
  const end=20+file.readUInt32LE(12);
  const g=JSON.parse(file.subarray(20,end)), bin=file.subarray(end+8);
  const {meta,humanoid}=g.extensions.VRMC_vrm;
  assert.equal(meta.name,name,'Incorrect model name for '+name);
  const views=[],accessors=[],images=[],textures=[],chunks=[],used=new Map();
  let size=0;
  function raw(i){
    const {byteOffset=0,byteLength}=g.bufferViews[i];
    return bin.subarray(byteOffset,byteOffset+byteLength);
  }
  function append(data){
    const align=pad(data.length);
    chunks.push(data,align);
    const offset=size;
    size+=data.length+align.length;
    return views.push({buffer:0,byteOffset:offset,byteLength:data.length})-1;
  }
  function keep(i){
    if(!used.has(i)){
      const a=g.accessors[i];
      assert(!a.sparse && !g.bufferViews[a.bufferView].byteStride,'Expected unpacked VRoid attributes');
      used.set(i,accessors.push({...a,bufferView:append(raw(a.bufferView))})-1);
    }
    return used.get(i);
  }
  // Keep a small, named set of expression deltas. The facial submeshes
  // share accessors, so each target only adds one copy to the offline file.
  const features=['Fcl_BRW_Angry','Fcl_EYE_Angry','Fcl_EYE_Close','Fcl_MTH_I','Fcl_MTH_A'];
  for(const m of g.meshes){
    const names=m.extras?.targetNames||[];
    const active=features.filter(n=>names.includes(n));
    delete m.weights;delete m.extras;
    if(active.length)m.extras={targetNames:active};
    for(const p of m.primitives){
      if(active.length){
        p.targets=active.map(n=>({POSITION:keep(p.targets[names.indexOf(n)].POSITION)}));
      }else delete p.targets;
      p.indices=keep(p.indices);
      for(const key of Object.keys(p.attributes))p.attributes[key]=keep(p.attributes[key]);
    }
  }
  for(const skin of g.skins)skin.inverseBindMatrices=keep(skin.inverseBindMatrices);
  const pixels=i=>sharp(raw(g.images[i].bufferView));
  const face=await pixels(meta.thumbnailImage).resize(320,320).webp({quality:91}).toBuffer();
  const materials=[];
  for(const {name,alphaMode,alphaCutoff,doubleSided,pbrMetallicRoughness:pbr} of g.materials){
    const tex=pbr.baseColorTexture;
    if(tex){
      const {source,sampler}=g.textures[tex.index];
      const limit=/Tops|Face_/.test(name)?1024:512;
      const png=await pixels(source).resize(limit,limit,{fit:'inside',withoutEnlargement:true})
        .png({palette:true,effort:3,quality:95}).toBuffer();
      images.push({bufferView:append(png),mimeType:'image/png'});
      tex.index=textures.push({source:images.length-1,sampler})-1;
    }
    materials.push({name,alphaMode,alphaCutoff,doubleSided,pbrMetallicRoughness:pbr});
  }
  const {thumbnailImage,...credit}=meta;
  const {nodes,meshes,skins,scene,scenes,samplers}=g;
  const out={asset:{version:'2.0',extras:{credit}},extras:{bones:humanoid.humanBones},
    extensionsUsed:['KHR_texture_transform'],scene,scenes,nodes,meshes,skins,materials,samplers,
    images,textures,accessors,bufferViews:views,buffers:[{byteLength:size}]};
  const json=Buffer.from(JSON.stringify(out)), spaces=pad(json.length,32);
  const length=28+json.length+spaces.length+size;
  const glb=Buffer.concat([words(0x46546c67,2,length,json.length+spaces.length,0x4e4f534a),
    json,spaces,words(size,0x004e4942),...chunks]);
  console.log(name,file.length,'->',glb.length);
  return {name,face:'data:image/webp;base64,'+face.toString('base64'),data:glb.toString('base64')};
}
module.exports=async function(dir){
  const list=[];
  for(const n of names)list.push(await prepare(dir,n));
  return list;
};
