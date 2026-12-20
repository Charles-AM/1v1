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
assert.equal((page.match(/<script>/g)||[]).length, 5);
assert.equal((page.match(/data:image\/webp/g)||[]).length, 2);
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
  const models=process.env.ARC_CACHE?JSON.parse(fs.readFileSync(process.env.ARC_CACHE)):
    await require('./prepare.cjs')(process.argv[2]);
  const extra=[read('roster.js'),read('selection.js'),'window.arcAssets='+JSON.stringify(models)+';',bundle].join('\n');
  const license=read('node_modules/three/LICENSE');
  const content=page.replace('a two-fighter martial arts duel','a five-fighter martial arts duel')
    .replace('Nari versus Ren','Arc Clash fighter select')
    .replace('<script>',()=> '<!-- Three.js\n'+license+' -->\n<script>'+extra.replace(/<\/script/gi,'<\\/script')+'</script>\n<script>');
  const target=path.join(__dirname,'dist','Arc-Clash-3D.html');
  fs.writeFileSync(target,content);
  console.log(target);
}
if(process.argv[2])full().catch(e=>{console.error(e);process.exitCode=1;});
