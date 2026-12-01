'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {once}=require('node:events');
const {createApp}=require('../server/app'),{CONFIG}=require('../server/config');
const {originalPlaybackStatus}=require('../server/video-playback');
const {isoMediaType}=require('../server/uploads');

// Exercise original bytes and access rules, including older client's terminal API.
const MEDIA_TEST_CONFIG=Object.freeze({payloadBytes:256*1024,parallelFiles:6});
// Give the original-byte stress fixture its declared six writer slots;
// default admission, backpressure and retry safety have separate regressions.
async function host(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-original-media-')),config={...CONFIG,databasePath:path.join(root,'nexus.sqlite'),uploadPath:path.join(root,'uploads'),authAttemptsPerMinute:1000,requestsPerMinute:5000,mutationsPerMinute:5000,uploadWork:{...CONFIG.uploadWork,perAccount:MEDIA_TEST_CONFIG.parallelFiles},mail:{},push:{...CONFIG.push,enabled:false}};
 let conversions=0;const app=createApp(config,{videoRunner:async()=>{conversions++;throw new Error('Media conversion must never run.');}}),server=http.createServer(app.app);server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(resolve=>server.close(resolve));app.close();fs.rmSync(root,{recursive:true,force:true});});
 const api=async(route,cookie,body,method=body?'POST':'GET')=>{const response=await fetch(base+route,{method,headers:{Origin:base,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};};
 const register=async username=>{const result=await api('/api/auth/register',null,{username,displayName:username,password:'Disposable-original-media-73!'});assert.equal(result.status,201);return {cookie:result.cookie,id:result.data.user.id};};
 const owner=await register('original_owner'),member=await register('original_member'),stranger=await register('original_stranger');
 const upload=async(bytes,type,name)=>{const form=new FormData();form.append('files',new Blob([bytes],{type}),name);const response=await fetch(base+'/api/uploads',{method:'POST',headers:{Origin:base,Cookie:owner.cookie},body:form});assert.equal(response.status,201);return (await response.json()).files[0];};
 return {root,config,app,base,api,owner,member,stranger,upload,conversions:()=>conversions};
}
const movie=()=>{const buffer=Buffer.alloc(MEDIA_TEST_CONFIG.payloadBytes,0x5a);buffer.writeUInt32BE(24,0);buffer.write('ftypqt  ',4);return buffer;};

test('ISO signatures identify original video/audio containers without decoding their contents',()=>{
 const header=brand=>{const b=Buffer.alloc(48);b.writeUInt32BE(24,0);b.write('ftyp',4);b.write(brand,8);return b;};
 assert.equal(isoMediaType(header('qt  ')),'video/quicktime');
 for(const brand of ['isom','iso8','hvc1','M4V '])assert.equal(isoMediaType(header(brand)),'video/mp4');
 for(const brand of ['M4A ','M4B '])assert.equal(isoMediaType(header(brand)),'audio/mp4');
 for(const brand of ['heic','avif','mif1','fake'])assert.equal(isoMediaType(header(brand)),null);
 assert.equal(isoMediaType(Buffer.from('ftypqt  ')),null);
});
test('parallel video uploads store identical originals, create no conversion jobs and spawn no worker',async t=>{
 const h=await host(t),bytes=movie(),files=await Promise.all(Array.from({length:MEDIA_TEST_CONFIG.parallelFiles},(_,index)=>h.upload(bytes,'application/octet-stream','phone-'+index+'.mov')));
 for(const file of files){assert.equal(file.type,'video/quicktime');assert.equal(file.size,bytes.length);assert.deepEqual(fs.readFileSync(path.join(h.config.uploadPath,file.id)),bytes);}
 assert.equal(h.conversions(),0);assert.equal(h.app.db.prepare('SELECT COUNT(*) AS count FROM video_jobs').get().count,0);
 assert.deepEqual(fs.readdirSync(h.config.uploadPath).sort(),files.map(file=>file.id).sort());
 assert.ok(!fs.existsSync(path.join(h.root,'video-playback')));
});
test('range, full download and legacy variant URLs return exact original bytes and MIME',async t=>{
 const h=await host(t),bytes=movie(),file=await h.upload(bytes,'video/quicktime','original.mov');
 for(const suffix of ['','?download=1','?variant=compat']){const response=await fetch(h.base+file.url+suffix,{headers:{Cookie:h.owner.cookie}});assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'video/quicktime');assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);}
 const partial=await fetch(h.base+file.url,{headers:{Cookie:h.owner.cookie,Range:'bytes=32-95'}});assert.equal(partial.status,206);assert.equal(partial.headers.get('content-range'),'bytes 32-95/'+bytes.length);assert.deepEqual(Buffer.from(await partial.arrayBuffer()),bytes.subarray(32,96));
 const head=await fetch(h.base+file.url,{method:'HEAD',headers:{Cookie:h.owner.cookie}});assert.equal(head.status,200);assert.equal(Number(head.headers.get('content-length')),bytes.length);assert.equal((await head.arrayBuffer()).byteLength,0);
 const legacy=await h.api('/api/files/'+file.id+'/playback',h.owner.cookie,{});assert.equal(legacy.status,200);assert.deepEqual(legacy.data,originalPlaybackStatus({id:file.id}));assert.equal(legacy.data.state,'failed');assert.equal(legacy.data.original,true);assert.equal(h.conversions(),0);assert.equal(h.app.db.prepare('SELECT COUNT(*) AS count FROM video_jobs').get().count,0);
});
test('original file streams and obsolete status requests keep authentication, membership and block gates',async t=>{
 const h=await host(t),file=await h.upload(movie(),'video/quicktime','private.mov');
 assert.equal((await fetch(h.base+file.url)).status,401);assert.equal((await h.api('/api/files/'+file.id+'/playback',h.member.cookie)).status,404);
 const dm=(await h.api('/api/dms',h.owner.cookie,{userId:h.member.id})).data.id;assert.equal((await h.api('/api/conversations/'+dm+'/messages',h.owner.cookie,{text:'An original video',attachments:[file.id]})).status,201);
 assert.equal((await fetch(h.base+file.url,{headers:{Cookie:h.member.cookie,Range:'bytes=0-15'}})).status,206);assert.equal((await fetch(h.base+file.url,{headers:{Cookie:h.stranger.cookie}})).status,404);
 assert.equal((await h.api('/api/files/'+file.id+'/playback',h.stranger.cookie,{})).status,404);assert.equal((await h.api('/api/blocks/'+h.owner.id,h.member.cookie,{},'PUT')).status,200);
 assert.equal((await fetch(h.base+file.url,{headers:{Cookie:h.member.cookie,Range:'bytes=0-15'}})).status,404);assert.equal((await h.api('/api/files/'+file.id+'/playback',h.member.cookie)).status,404);
});
test('images and documents preserve their uploaded bytes and do not enter a media processing table',async t=>{
 const h=await host(t),png=fs.readFileSync(path.join(__dirname,'../public/assets/nexus-icon-192.png')),pdf=Buffer.from('%PDF-1.7\nOriginal document bytes\n%%EOF');
 for(const [bytes,type,name]of [[png,'image/png','original.png'],[pdf,'application/pdf','original.pdf']]){const file=await h.upload(bytes,type,name);assert.deepEqual(fs.readFileSync(path.join(h.config.uploadPath,file.id)),bytes);const response=await fetch(h.base+file.url+'?download=1',{headers:{Cookie:h.owner.cookie}});assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);}
 assert.equal(h.app.db.prepare('SELECT COUNT(*) AS count FROM video_jobs').get().count,0);assert.equal(h.conversions(),0);
});

test('the main app retains native media policy without Wasm assets or a compatibility program',async t=>{
 const h=await host(t),main=await fetch(h.base+'/');assert.equal(main.status,200);assert.doesNotMatch(main.headers.get('content-security-policy'),/wasm-unsafe-eval|script-src[^;]*blob:/);
 assert.equal(fs.existsSync(path.join(__dirname,'../public/compatibility-player')),false);assert.equal((await fetch(h.base+'/compatibility-player/index.html')).status,404);
 assert.equal((await fetch(h.base+'/api/files/f_unknown/playback')).status,401);assert.equal(h.conversions(),0);
});

test('native video volume persists in account preferences independently from notifications and other users',async t=>{
 const h=await host(t);const saved=await h.api('/api/preferences',h.owner.cookie,{preferences:{videoVolume:.25,videoMuted:true}},'PATCH');assert.equal(saved.status,200);assert.equal(saved.data.preferences.videoVolume,.25);assert.equal(saved.data.preferences.videoMuted,true);assert.equal(saved.data.preferences.soundVolume,100);
 const loaded=await h.api('/api/preferences',h.owner.cookie);assert.equal(loaded.data.preferences.videoVolume,.25);const repeated=await h.api('/api/preferences',h.owner.cookie,{preferences:{videoVolume:.25,videoMuted:true}},'PATCH');assert.equal(repeated.data.revision,saved.data.revision);
 const other=await h.api('/api/preferences',h.member.cookie);assert.equal(other.data.preferences.videoVolume,1);assert.equal(other.data.preferences.videoMuted,false);
 for(const value of [-1,1.1,null,'0.25',{}])assert.equal((await h.api('/api/preferences',h.owner.cookie,{preferences:{videoVolume:value}},'PATCH')).status,400);
});
