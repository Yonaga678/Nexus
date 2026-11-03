'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {once}=require('node:events');
const {createApp}=require('../server/app');
const {CONFIG}=require('../server/config');

// Disposable accounts and files exercise the actual authorization boundary.
const PASSWORD='Disposable-directory-artwork-73!',CROP={x:36,y:64,zoom:1.7};
let instance,io,folder,server,base,owner,viewer,target,stranger,space,avatar,banner,unused,attachment;
async function api(route,{cookie,method='GET',body}={}) {
 const form=body instanceof FormData,response=await fetch(base+route,{method,headers:{Origin:base,...(cookie?{Cookie:cookie}:{}),...(body&&!form?{'Content-Type':'application/json'}:{})},body:body?(form?body:JSON.stringify(body)):undefined});
 return {status:response.status,data:await response.json().catch(()=>null),cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
async function register(username){const r=await api('/api/auth/register',{method:'POST',body:{username,displayName:username,password:PASSWORD}});assert.equal(r.status,201);return {cookie:r.cookie,...r.data.user};}
async function upload(purpose){const form=new FormData();form.append('files',new Blob([fs.readFileSync(path.join(__dirname,'../public/assets/nexus-icon-192.png'))],{type:'image/png'}),'directory.png');const r=await api('/api/uploads?purpose='+purpose,{cookie:target.cookie,method:'POST',body:form});assert.equal(r.status,201);return r.data.files[0];}
async function image(url,cookie){return fetch(base+url,{headers:cookie?{Cookie:cookie}:{}});}
async function block(actor,user){assert.equal((await api('/api/blocks/'+user.id,{cookie:actor.cookie,method:'PUT',body:{}})).status,200);}
async function unblock(actor,user){assert.equal((await api('/api/blocks/'+user.id,{cookie:actor.cookie,method:'DELETE'})).status,200);}
async function assigned(url){assert.equal((await api('/api/profile',{cookie:target.cookie,method:'PATCH',body:{avatar:url,avatarCrop:CROP,banner:banner.url}})).status,200);}
before(async()=>{
 folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-directory-artwork-'));instance=createApp({...CONFIG,databasePath:path.join(folder,'test.sqlite'),uploadPath:path.join(folder,'uploads'),requestsPerMinute:30000,mutationsPerMinute:30000,authAttemptsPerMinute:1000,mail:{},push:{...CONFIG.push,enabled:false},playback:{...CONFIG.playback,enabled:false}},{pushAutoStart:false,videoAutoStart:false});server=http.createServer(instance.app);io=instance.attachRealtime(server);server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;
 owner=await register('directory_owner');viewer=await register('directory_viewer');target=await register('directory_target');stranger=await register('directory_stranger');
 assert.equal((await api('/api/servers',{cookie:owner.cookie,method:'POST',body:{name:'Directory community'}})).status,201);space=(await api('/api/bootstrap',{cookie:owner.cookie})).data.servers[0];
 for(const account of [viewer,target])assert.equal((await api('/api/servers/join',{cookie:account.cookie,method:'POST',body:{invite:space.invite}})).status,200);
 avatar=await upload('profile');banner=await upload('profile');unused=await upload('profile');attachment=await upload('attachment');await assigned(avatar.url);
});
after(async()=>{await new Promise(resolve=>io.close(resolve));instance.close();fs.rmSync(folder,{recursive:true,force:true});});

test('the blocker directory displays only the current assigned avatar and preserves its crop',async()=>{
 await block(viewer,target);const listing=await api('/api/blocks',{cookie:viewer.cookie}),user=listing.data.users.find(u=>u.id===target.id);
 assert.equal(user.avatar,avatar.url+'?directory=blocked');assert.deepEqual(user.avatarCrop,CROP);
 const response=await image(user.avatar,viewer.cookie);assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/private, no-store/);assert.equal(response.headers.get('content-type'),'image/png');
 assert.equal((await image(avatar.url,viewer.cookie)).status,404);assert.equal((await api('/api/users?q=directory_target',{cookie:viewer.cookie})).data.users?.length||0,0);
});
test('directory context never unlocks banners, unassigned images, attachments or file metadata',async()=>{
 for(const file of [banner,unused,attachment])assert.equal((await image(file.url+'?directory=blocked',viewer.cookie)).status,404);
 for(const suffix of ['&download=1','&info=1','&variant=compat'])assert.equal((await image(avatar.url+'?directory=blocked'+suffix,viewer.cookie)).status,404);
 assert.equal((await image(avatar.url+'?directory=blocked')).status,401);
});
test('a directory URL cannot be reused by another account or after the block is removed',async()=>{
 for(const account of [owner,target,stranger])assert.equal((await image(avatar.url+'?directory=blocked',account.cookie)).status,404);
 await block(target,viewer);await unblock(viewer,target);assert.equal((await image(avatar.url+'?directory=blocked',viewer.cookie)).status,404);assert.equal((await image(avatar.url,viewer.cookie)).status,404);
 await unblock(target,viewer);await block(viewer,target);
});
test('changing the assigned picture invalidates the old directory image immediately',async()=>{
 await assigned(unused.url);assert.equal((await image(avatar.url+'?directory=blocked',viewer.cookie)).status,404);
 const user=(await api('/api/blocks',{cookie:viewer.cookie})).data.users.find(u=>u.id===target.id);assert.equal(user.avatar,unused.url+'?directory=blocked');assert.equal((await image(user.avatar,viewer.cookie)).status,200);await assigned(avatar.url);
});
test('only authorized moderation readers can see an active restricted member avatar, including across a block',async()=>{
 await block(owner,target);assert.equal((await api('/api/servers/'+space.id+'/moderation',{cookie:owner.cookie,method:'POST',body:{userId:target.id,kind:'ban',hours:0,reason:'Disposable moderation fixture'}})).status,200);
 const listing=await api('/api/servers/'+space.id+'/moderation',{cookie:owner.cookie}),entry=listing.data.entries[0],url=avatar.url+'?directory=moderation&serverId='+space.id;
 assert.equal(entry.avatar,url);assert.deepEqual(entry.avatarCrop,CROP);assert.equal((await image(url,owner.cookie)).status,200);assert.equal((await image(avatar.url,owner.cookie)).status,404);
 for(const account of [viewer,target,stranger])assert.equal((await image(url,account.cookie)).status,404);
 assert.equal((await api('/api/servers/'+space.id+'/moderation',{cookie:viewer.cookie})).status,403);
 for(const file of [banner,unused,attachment])assert.equal((await image(file.url+'?directory=moderation&serverId='+space.id,owner.cookie)).status,404);
});
test('a moderation image requires a current restriction in that exact server and rejects expiry or revocation',async()=>{
 const url=avatar.url+'?directory=moderation&serverId='+space.id;
 assert.equal((await image(avatar.url+'?directory=moderation&serverId=missing',owner.cookie)).status,404);
 for(const suffix of ['&download=1','&info=1','&variant=compat'])assert.equal((await image(url+suffix,owner.cookie)).status,404);
 instance.db.prepare('UPDATE moderations SET expiresAt=? WHERE serverId=? AND userId=?').run(Date.now()-1000,space.id,target.id);assert.equal((await image(url,owner.cookie)).status,404);
 instance.db.prepare('UPDATE moderations SET expiresAt=NULL WHERE serverId=? AND userId=?').run(space.id,target.id);assert.equal((await image(url,owner.cookie)).status,200);
 assert.equal((await api('/api/servers/'+space.id+'/moderation',{cookie:owner.cookie,method:'POST',body:{userId:target.id,kind:'unban'}})).status,200);assert.equal((await image(url,owner.cookie)).status,404);
});

test('revoking a moderator role or server membership also revokes the directory image',async()=>{
 assert.equal((await api('/api/servers/'+space.id+'/moderation',{cookie:owner.cookie,method:'POST',body:{userId:target.id,kind:'ban',hours:0}})).status,200);
 const role=await api('/api/servers/'+space.id+'/roles',{cookie:owner.cookie,method:'POST',body:{name:'Directory reviewer',permissions:['moderateMembers']}});assert.equal(role.status,201);
 const route='/api/servers/'+space.id+'/members/'+viewer.id+'/roles',url=avatar.url+'?directory=moderation&serverId='+space.id;
 assert.equal((await api(route,{cookie:owner.cookie,method:'PUT',body:{roleIds:[role.data.role.id]}})).status,200);assert.equal((await image(url,viewer.cookie)).status,200);
 assert.equal((await api(route,{cookie:owner.cookie,method:'PUT',body:{roleIds:[]}})).status,200);assert.equal((await image(url,viewer.cookie)).status,404);
 assert.equal((await api(route,{cookie:owner.cookie,method:'PUT',body:{roleIds:[role.data.role.id]}})).status,200);assert.equal((await image(url,viewer.cookie)).status,200);
 assert.equal((await api('/api/servers/'+space.id+'/leave',{cookie:viewer.cookie,method:'POST',body:{}})).status,200);assert.equal((await image(url,viewer.cookie)).status,404);
});
