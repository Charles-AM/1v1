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
