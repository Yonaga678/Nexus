'use strict';
const fs=require('node:fs'),path=require('node:path');
const {VERSION,ROOT,digest,jsonDigest,safeRelative}=require('../server/release');

// Refresh after authorized source edits or replacing separately licensed libraries.
// Private configuration, storage, dependencies and linked files are never read.
const SKIP=new Set(['.git','node_modules','data','backups','release.json','dist','build','.DS_Store']);
const JSON_MANIFESTS=new Set(['package.json','package-lock.json']);
function collect(folder,relative=''){
 const result={};
 for(const entry of fs.readdirSync(folder,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  if(SKIP.has(entry.name)||entry.name.startsWith('.env')&&entry.name!=='.env.example'||entry.isSymbolicLink())continue;
  const name=relative+entry.name;if(!safeRelative(name))continue;
  const filename=path.join(folder,entry.name);
  if(entry.isDirectory())Object.assign(result,collect(filename,name+'/'));
  else if(entry.isFile()){const bytes=fs.readFileSync(filename);result[name]={bytes:bytes.length,sha256:digest(bytes),...(JSON_MANIFESTS.has(name)?{jsonSha256:jsonDigest(bytes)}:{})};}
 }
 return result;
}
const manifest={format:1,version:VERSION,files:collect(ROOT)};
fs.writeFileSync(path.join(ROOT,'release.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(`Release ${VERSION}: ${Object.keys(manifest.files).length} source and asset fingerprints refreshed.`);
