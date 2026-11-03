'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {once}=require('node:events');
const {createApp}=require('../server/app');
const {CONFIG}=require('../server/config');

const PASSWORD='Disposable-communication-policy-72!',CLAIM='disposable-private-claim-token';
let instance,server,io,folder,base,owner,member,creator,space,channel;
async function api(route,{cookie,body,method='GET'}={}){
  const response=await fetch(base+route,{method,headers:{Origin:base,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0],headers:response.headers};
}
async function register(username,extra={}){const r=await api('/api/auth/register',{method:'POST',body:{username,displayName:username,password:PASSWORD,...extra}});assert.equal(r.status,201,JSON.stringify(r.data));return {...r.data.user,cookie:r.cookie};}
const edit=(route,cookie,body)=>api(route,{cookie,body,method:'PATCH'});
const post=(route,cookie,body)=>api(route,{cookie,body,method:'POST'});
before(async()=>{
  folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-communication-api-'));
  instance=createApp({...CONFIG,databasePath:path.join(folder,'test.sqlite'),uploadPath:path.join(folder,'uploads'),creatorClaimToken:CLAIM,authAttemptsPerMinute:200,requestsPerMinute:10000,mutationsPerMinute:10000,mail:{},push:{...CONFIG.push,enabled:false},playback:{...CONFIG.playback,enabled:false}},{pushAutoStart:false,videoAutoStart:false});
  server=http.createServer(instance.app);io=instance.attachRealtime(server);server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;
  owner=await register('policyowner');member=await register('policymember');creator=await register('maxultimat3',{creatorClaimToken:CLAIM});
  const created=await post('/api/servers',owner.cookie,{name:'Communication policy test'});assert.equal(created.status,201);
  space=(await api('/api/bootstrap',{cookie:owner.cookie})).data.servers.find(item=>item.id===created.data.id);channel=space.channels.find(item=>item.type==='text').id;
  for(const account of [member,creator])assert.equal((await post('/api/servers/join',account.cookie,{invite:space.invite})).status,200);
});
after(async()=>{await new Promise(resolve=>io.close(resolve));instance.close();fs.rmSync(folder,{recursive:true,force:true});});
test('profile form can save and clear custom status together with normal profile edits',async()=>{
  const result=await edit('/api/profile',member.cookie,{displayName:'MaxUltimat3',customStatus:'Testing server settings'});assert.equal(result.status,200);assert.equal(result.data.user.customStatus,'Testing server settings');assert.equal(result.data.user.username,'policymember');
  const cleared=await edit('/api/profile',member.cookie,{customStatus:''});assert.equal(cleared.data.user.customStatus,'');
  const defaults=await edit('/api/preferences',member.cookie,{preferences:{sounds:false,soundVolume:0,gestures:false,showTypingIndicators:false,spellcheck:false}});assert.equal(defaults.status,200);assert.equal(defaults.data.preferences.sounds,true);assert.equal(defaults.data.preferences.soundVolume,100);assert.equal(defaults.data.preferences.gestures,true);assert.equal(defaults.data.preferences.spellcheck,false);
});
test('slowmode reports an exact remaining deadline across reads, deleted messages and other sessions',async()=>{
  assert.equal((await edit('/api/channels/'+channel,owner.cookie,{slowmodeSeconds:10})).status,200);
  const first=await post('/api/conversations/'+channel+'/messages',member.cookie,{text:'Member first message'});assert.equal(first.status,201);assert.equal(first.data.messagePolicy.slowmodeSeconds,10);
  const blocked=await post('/api/conversations/'+channel+'/messages',member.cookie,{text:'Member too soon'});assert.equal(blocked.status,429);assert.equal(blocked.data.code,'SLOWMODE');assert.ok(blocked.data.retryAfterMs>0&&blocked.data.retryAfterMs<=10000);assert.ok(Number(blocked.headers.get('retry-after'))>0);
  const history=await api('/api/conversations/'+channel+'/messages',{cookie:member.cookie});assert.equal(history.data.messagePolicy.nextSendAt,first.data.messagePolicy.nextSendAt);
  assert.equal((await api('/api/messages/'+first.data.message.id,{cookie:member.cookie,method:'DELETE'})).status,200);
  assert.equal((await post('/api/conversations/'+channel+'/messages',member.cookie,{text:'Deleted message cannot skip delay'})).status,429);
});
test('the bound creator keeps channel bypass after renaming, while a matching display name does not grant it',async()=>{
  assert.equal((await edit('/api/profile',creator.cookie,{displayName:'Another display name'})).status,200);
  const first=await post('/api/conversations/'+channel+'/messages',creator.cookie,{text:'Creator first'}),second=await post('/api/conversations/'+channel+'/messages',creator.cookie,{text:'Creator second'});assert.equal(first.status,201);assert.equal(second.status,201);assert.equal(second.data.messagePolicy.slowmodeSeconds,0);
  assert.equal((await post('/api/conversations/'+channel+'/messages',member.cookie,{text:'My display name is also MaxUltimat3'})).data.code,'SLOWMODE');
});
test('a channel editor cannot create, delete or privatize channels without the separate grants',async()=>{
  const role=await post('/api/servers/'+space.id+'/roles',owner.cookie,{name:'Details editor',permissions:['editChannels']});assert.equal(role.status,201);
  assert.equal((await api('/api/servers/'+space.id+'/members/'+member.id+'/roles',{cookie:owner.cookie,method:'PUT',body:{roleIds:[role.data.role.id]}})).status,200);
  assert.equal((await edit('/api/channels/'+channel,member.cookie,{topic:'A permitted topic'})).status,200);
  assert.equal((await edit('/api/channels/'+channel,member.cookie,{private:true})).status,403);
  assert.equal((await post('/api/servers/'+space.id+'/channels',member.cookie,{name:'not-allowed',type:'text'})).status,403);
  assert.equal((await api('/api/channels/'+channel,{cookie:member.cookie,method:'DELETE'})).status,403);
  assert.equal((await post('/api/servers/'+space.id+'/categories',member.cookie,{name:'not-allowed'})).status,403);
});
test('role assignment is distinct from role editing and cannot escalate protected permissions',async()=>{
  const assigner=await post('/api/servers/'+space.id+'/roles',owner.cookie,{name:'Role assigner',permissions:['assignRoles']}),basic=await post('/api/servers/'+space.id+'/roles',owner.cookie,{name:'Reader',permissions:['readMessageHistory']}),protectedRole=await post('/api/servers/'+space.id+'/roles',owner.cookie,{name:'Protected admin',permissions:['manageServer']});
  assert.equal((await api('/api/servers/'+space.id+'/members/'+member.id+'/roles',{cookie:owner.cookie,method:'PUT',body:{roleIds:[assigner.data.role.id]}})).status,200);
  const route='/api/servers/'+space.id+'/members/'+creator.id+'/roles';
  assert.equal((await api(route,{cookie:member.cookie,method:'PUT',body:{roleIds:[basic.data.role.id]}})).status,200);
  assert.equal((await api(route,{cookie:member.cookie,method:'PUT',body:{roleIds:[protectedRole.data.role.id]}})).status,403);
  assert.equal((await post('/api/servers/'+space.id+'/roles',member.cookie,{name:'Escalation',permissions:['manageServer']})).status,403);
});
test('a granted cooldown bypass works and explicit denial removes a broad moderator bypass',async()=>{
  const role=await post('/api/servers/'+space.id+'/roles',owner.cookie,{name:'Fast messages',permissions:['bypassSlowmode']});assert.equal(role.status,201);
  const route='/api/servers/'+space.id+'/members/'+member.id+'/roles';assert.equal((await api(route,{cookie:owner.cookie,method:'PUT',body:{roleIds:[role.data.role.id]}})).status,200);
  assert.equal((await post('/api/conversations/'+channel+'/messages',member.cookie,{text:'Permitted bypass'})).status,201);
  const moderator=await post('/api/servers/'+space.id+'/roles',owner.cookie,{name:'Slow moderator',permissions:['manageMessages'],deniedPermissions:['bypassSlowmode']});
  await api(route,{cookie:owner.cookie,method:'PUT',body:{roleIds:[moderator.data.role.id]}});
  assert.equal((await post('/api/conversations/'+channel+'/messages',member.cookie,{text:'Explicit deny still waits'})).data.code,'SLOWMODE');
});
test('history, editing, deletion and replies are enforced on the API rather than only hidden controls',async()=>{
  const defaults={readMessageHistory:false,editOwnMessages:false,deleteOwnMessages:false,replyToMessages:false};
  assert.equal((await edit('/api/servers/'+space.id+'/permissions',owner.cookie,{defaultPermissions:defaults})).status,200);
  assert.equal((await api('/api/conversations/'+channel+'/messages',{cookie:member.cookie})).status,403);
  const message=await post('/api/conversations/'+channel+'/messages',owner.cookie,{text:'History permission test'});assert.equal(message.status,201);
  assert.equal((await api('/api/messages/'+message.data.message.id,{cookie:member.cookie})).status,403);
  await edit('/api/servers/'+space.id+'/permissions',owner.cookie,{defaultPermissions:{...defaults,readMessageHistory:true}});
  const own=await post('/api/conversations/'+channel+'/messages',creator.cookie,{text:'Creator still follows message permissions'});assert.equal(own.status,201);
  assert.equal((await edit('/api/messages/'+own.data.message.id,creator.cookie,{text:'Editing denied'})).status,403);
  assert.equal((await api('/api/messages/'+own.data.message.id,{cookie:creator.cookie,method:'DELETE'})).status,403);
  assert.equal((await post('/api/conversations/'+channel+'/messages',creator.cookie,{text:'Reply denied',replyTo:message.data.message.id})).status,403);
  assert.equal((await edit('/api/servers/'+space.id+'/permissions',owner.cookie,{defaultPermissions:{}})).status,200);
});
test('one macro cannot bypass the account burst limit by alternating two DMs',async()=>{
  const macro=await register('macrofixture'),one=await post('/api/dms',macro.cookie,{userId:owner.id}),two=await post('/api/dms',macro.cookie,{userId:creator.id});
  for(let i=0;i<8;i++)assert.equal((await post('/api/conversations/'+(i%2?one:two).data.id+'/messages',macro.cookie,{text:'Macro text '+i})).status,201);
  const limited=await post('/api/conversations/'+one.data.id+'/messages',macro.cookie,{text:'Macro text ninth'});assert.equal(limited.status,429);assert.equal(limited.data.code,'MESSAGE_RATE_LIMIT');assert.ok(limited.data.messagePolicy.accountNextSendAt>limited.data.messagePolicy.serverTime);
});
