'use strict';

const { readdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const parser = new Bun.Transpiler({ loader: 'js' });

// Browser modules are checked as ESM; the retained server uses CommonJS.
const ROOT = join(__dirname, '..');
const SERVER_FOLDERS = ['server', 'scripts', 'test'];
const SKIP = new Set(['node_modules', 'resources', 'dist', 'build', '.gradle']);
function scripts(folder) { return readdirSync(join(ROOT, folder), {withFileTypes:true}).flatMap(entry => SKIP.has(entry.name) ? [] : entry.isDirectory() ? scripts(`${folder}/${entry.name}`) : /\.(?:js|cjs|mjs)$/.test(entry.name) ? [`${folder}/${entry.name}`] : []); }
const browserFiles = readdirSync(join(ROOT, 'public')).filter(name => name.endsWith('.js'));
const serverFiles = ['server.js', ...SERVER_FOLDERS.flatMap(scripts)];
let failures = 0;
for (const filename of [...serverFiles, ...browserFiles.map(name => 'public/' + name)]) {
  try { parser.transformSync(readFileSync(join(ROOT, filename), 'utf8')); }
  catch (error) { console.error(filename, error); failures++; }
}
// Every shipped version needs matching member-facing release notes.
try {
  const version=JSON.parse(readFileSync(join(ROOT,'package.json'),'utf8')).version;
  const notes=JSON.parse(readFileSync(join(ROOT,'public/release-notes.json'),'utf8'));
  if(notes.version!==version||typeof notes.summary!=='string'||!Array.isArray(notes.items)||!notes.items.length)throw new Error('Update public/release-notes.json for this version.');
} catch(error) { console.error(error.message);failures++; }
if (failures) process.exitCode = 1;
else console.log(`Syntax verified: ${serverFiles.length} server/test scripts and ${browserFiles.length} browser modules.`);
