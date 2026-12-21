'use strict';
// Static, portable build for offline playtests. No network or bundler required.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const page = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + read('style.css') + '</style>')
  .replace(/art\/[\w-]+\.webp/g, name =>
    'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname,name)).toString('base64'))
  .replace(/<script src="([\w.-]+)"><\/script>/g, (_,name) => {
    const source = read(name);
    assert(!/<\/script/i.test(source), 'Unexpected script end in ' + name);
    return '<script>' + source + '</script>';
  });
assert.equal((page.match(/<script>/g)||[]).length, 6);
assert.equal((page.match(/data:image\/webp/g)||[]).length, 4);
assert(!/(?:src|href)="(?!data:|#)|url\((?!data:)/.test(page), 'Unbundled resource');
const out = path.join(__dirname,'dist','Arc-Clash.html');
fs.mkdirSync(path.dirname(out), {recursive:true});
fs.writeFileSync(out,page);
console.log(out);

// Optional private playtest: bundle the renderer and local characters into one file.
async function full(){
  const bundle=require('esbuild').buildSync({
    entryPoints:[path.join(__dirname,'rig.js')],bundle:true,write:false,minify:true,
    format:'iife',target:'es2020',legalComments:'inline'
  }).outputFiles[0].text;
  const models=await require('./prepare.cjs')(process.argv[2]);
  const enhanced=path.resolve(process.argv[2],'Miro.grounded.motion.json');
  const motion=fs.existsSync(enhanced)?enhanced:path.resolve(process.argv[2],'Miro.motion.json');
  if(fs.existsSync(motion)){
    const clip=JSON.parse(fs.readFileSync(motion,'utf8'));
    assert(clip.bones.length===20 && clip.idle.length>24 && clip.impact>=0 && clip.impact<clip.jab.length);
    assert([...clip.idle,...clip.jab].every(frame=>frame.length===80 && frame.every(Number.isFinite)));
    for(const key of ['cross','uppercut','roundhouse','front','sweep','flying','lunge','intercept','riposte','ironRush','guard','hurtHead','hurtBody','hurtUpper']){
      if(!clip[key])continue;
      const {frames,impact}=clip[key];
      assert(impact>0&&impact<frames.length-1&&frames.every(f=>f.length===80&&f.every(Number.isFinite)));
      console.log('Miro:',key,frames.length,'frames');
    }
    models.find(model=>model.name==='Miro').motion=clip;
    console.log('Miro: custom idle and jab enabled');
  }
  const nari=path.resolve(process.argv[2],'Nari.motion.json');
  if(fs.existsSync(nari)){
    const clip=JSON.parse(fs.readFileSync(nari,'utf8'));
    assert.deepEqual(clip.bones,['J_Bip_C_Hips','J_Bip_C_Spine','J_Bip_C_Chest','J_Bip_C_UpperChest',
      'J_Bip_R_Shoulder','J_Bip_R_UpperArm','J_Bip_R_LowerArm','J_Bip_R_Hand']);
    for(const [key,{frames,impact}] of Object.entries(clip.cuts)){
      assert(['down','cross','power','sweep'].includes(key));
      assert(Number.isInteger(impact)&&impact>0&&impact<frames.length-1);
      assert(frames.every(f=>f.length===clip.bones.length*4&&f.every(Number.isFinite)));
      console.log('Nari:',key,frames.length,'frames');
    }
    models.find(model=>model.name==='Nari').motion=clip;
  }
  const extra=[read('roster.js'),read('selection.js'),read('ice.js'),read('ultimate.js'),'window.arcAssets='+JSON.stringify(models)+';',bundle].join('\n');
  const license=read('node_modules/three/LICENSE');
  const palace=fs.readFileSync(path.join(__dirname,'art/palace.webp')).toString('base64');
  const content=page.replace('<img id="rivals"', '<img id="palace" src="data:image/webp;base64,'+palace+'" hidden alt="">\n<img id="rivals"')
    .replace('a two-fighter martial arts duel','a five-fighter martial arts duel')
    .replace('Nari versus Ren','Arc Clash fighter select')
    .replace('<script>',()=> '<!-- Three.js\n'+license+' -->\n<script>'+extra.replace(/<\/script/gi,'<\\/script')+'</script>\n<script>');
  const target=path.join(__dirname,'dist','Arc-Clash-3D.html');
  fs.writeFileSync(target,content);
  console.log(target);
}
if(process.argv[2])full().catch(e=>{console.error(e);process.exitCode=1;});
