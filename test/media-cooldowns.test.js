'use strict';
const { test, before, after }=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const { createApp }=require('../server/app');
const { CONFIG }=require('../server/config');
const { MESSAGE_POLICY_CONFIG }=require('../server/message-policy');
const GIFS=require('../public/assets/gifs/catalog.json');

// All traffic is local. Provider URLs are validated as data and never downloaded.
const PASSWORD='Disposable-Cooldown-Test-18!',DELAY_SECONDS=60;
const GIF=Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==','base64');
const provider=(id='Abc123')=>({provider:'giphy',providerId:id,title:'Test',url:`https://media2.giphy.com/media/${id}/giphy.gif?cid=abc`});
const messages=id=>'/api/conversations/'+id+'/messages';
let folder,instance,io,base,owner,space,sticker,channel;

async function request(account,route,body,method=body?'POST':'GET'){
  const headers={Origin:base};
  if(account?.cookie)headers.Cookie=account.cookie;
  if(Buffer.isBuffer(body))headers['Content-Type']='application/octet-stream';
  else if(body && !(body instanceof FormData)){headers['Content-Type']='application/json';body=JSON.stringify(body);}
  const response=await fetch(base+route,{method,headers,body});
  return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0],retry:response.headers.get('retry-after')};
}
function ok(response,status=201){
  assert.equal(response.status,status,JSON.stringify(response.body).slice(0,200));
  return response.body;
}
async function register(username,join=true){
  const res=await request(null,'/api/auth/register',{username,displayName:username,password:PASSWORD});
  const account={...ok(res).user,cookie:res.cookie};
  if(join)ok(await request(account,'/api/servers/join',{invite:space.invite}),200);
  return account;
}
async function upload(user,bytes,name='a.gif',query=''){
  const form=new FormData();
  form.append('files',new Blob([bytes],{type:'image/gif'}),name);
  return ok(await request(user,'/api/uploads'+query,form)).files[0].id;
}
async function room(type){
  const c=ok(await request(owner,'/api/servers/'+space.id+'/channels',{name:'limited-'+type,type}));
  ok(await request(owner,'/api/channels/'+c.id,{slowmodeSeconds:DELAY_SECONDS},'PATCH'),200);
  return c.id;
}
async function dm(user,other=owner){
  const res=await request(user,'/api/dms',{userId:other.id});
  assert.ok([200,201].includes(res.status));return res.body.id;
}
function limited(response,code='MESSAGE_RATE_LIMIT'){
  assert.equal(response.status,429);assert.equal(response.body.code,code);
  assert.ok(response.body.retryAfterMs>0);assert.equal(Number(response.retry),Math.ceil(response.body.retryAfterMs/1000));
  const policy=response.body.messagePolicy,until=code==='SLOWMODE'?policy.nextSendAt:policy.accountNextSendAt;
  assert.ok(until>policy.serverTime);return until;
}
before(async()=>{
  folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-media-cooldowns-'));
  instance=createApp({...CONFIG,databasePath:path.join(folder,'fixture.sqlite'),uploadPath:path.join(folder,'uploads'),requestsPerMinute:10000,
    mutationsPerMinute:10000,authAttemptsPerMinute:200,mail:{},push:{...CONFIG.push,enabled:false}},{pushAutoStart:false});
  io=instance.attachRealtime(instance.app.server);base=await instance.app.listen({port:0,host:'127.0.0.1'});
  owner=await register('media_owner',false);
  ok(await request(owner,'/api/servers',{name:'Cooldown fixtures'}));
  space=ok(await request(owner,'/api/bootstrap'),200).servers[0];
  const fileId=await upload(owner,GIF,'sticker.gif','?purpose=expression&serverId='+space.id);
  sticker=ok(await request(owner,'/api/servers/'+space.id+'/expressions',{fileId,name:'sample',kind:'sticker'})).expression;
  channel=await room('text');
});
after(async()=>{await new Promise(resolve=>io.close(resolve));instance.close();fs.rmSync(folder,{recursive:true,force:true});});

test('one sticker starts channel slowmode for every format, including another login and after deletion',async()=>{
  const user=await register('media_channel'),route=messages(channel);
  const login=await request(null,'/api/auth/login',{username:user.username,password:PASSWORD});ok(login,200);
  const second={cookie:login.cookie};assert.notEqual(second.cookie,user.cookie);
  const fileId=await upload(user,GIF);
  const first=ok(await request(user,route,{stickers:[sticker.id]}));
  const deadline=first.messagePolicy.nextSendAt;
  assert.equal(first.messagePolicy.slowmodeSeconds,DELAY_SECONDS);
  ok(await request(user,'/api/messages/'+first.message.id,undefined,'DELETE'),200);
  for(const payload of [{gifs:[GIFS[0].id]},{providerGifs:[provider()]},{stickers:[sticker.id]},{attachments:[fileId]},{text:'🤝'},{text:'Normal text'}]){
    assert.equal(limited(await request(second,route,payload),'SLOWMODE'),deadline);
  }
  assert.equal(ok(await request(user,route),200).messagePolicy.nextSendAt,deadline);
  // A rejected upload stays available. A different conversation has its own channel policy.
  ok(await request(user,messages(await dm(user)),{attachments:[fileId]}));
});
test('simultaneous valid sends cannot both win, invalid requests do not start a timer',async()=>{
  const user=await register('media_race'),route=messages(channel);
  assert.equal((await request(user,route,{providerGifs:[{...provider(),providerId:'Other'}]})).status,400);
  const results=await Promise.all([{providerGifs:[provider()]},{stickers:[sticker.id]},{gifs:[GIFS[1].id]},{text:'hello'}].map(body=>request(user,route,body)));
  const accepted=results.filter(res=>res.status===201);assert.equal(accepted.length,1);
  for(const result of results)if(result!==accepted[0])assert.equal(limited(result,'SLOWMODE'),accepted[0].body.messagePolicy.nextSendAt);
  assert.equal(instance.db.prepare('SELECT count(*) AS n FROM messages WHERE conversationId=? AND authorId=?').get(channel,user.id).n,1);
});
test('forum roots, thread replies and gallery posts share the channel timer',async()=>{
  const user=await register('media_threads'),forum=messages(await room('forum')),gallery=messages(await room('media'));
  const root=ok(await request(user,forum,{text:'Support',gifs:[GIFS[0].id]}));
  limited(await request(user,forum,{threadId:root.message.id,stickers:[sticker.id]}),'SLOWMODE');
  ok(await request(user,gallery,{providerGifs:[provider()]}));
  limited(await request(user,gallery,{gifs:[GIFS[1].id]}),'SLOWMODE');
});
test('DM sticker repeats survive an intervening send, a new caption, another tab and a history refresh',async()=>{
  const user=await register('media_stickers'),route=messages(await dm(user));
  ok(await request(user,route,{stickers:[sticker.id]}));
  ok(await request(user,route,{text:'Intervening text'}));
  const second=await request(null,'/api/auth/login',{username:user.username,password:PASSWORD});ok(second,200);
  const until=limited(await request(second,route,{text:'Different caption',stickers:[sticker.id],gifs:[GIFS[0].id]}));
  assert.equal(ok(await request(user,route),200).messagePolicy.accountNextSendAt,until);
  assert.equal(limited(await request(user,route,{text:'Retry'})),until);
  ok(await request(owner,route,{stickers:[sticker.id]}));
});
test('GIF repeat keys ignore provider host, filename, query string, order and title',async()=>{
  const user=await register('media_provider'),route=messages(await dm(user));
  const variant={...provider(),url:'https://media4.giphy.com/media/v1.safe/Abc123/200.gif?cid=xyz',title:'Changed'};
  assert.equal((await request(user,route,{providerGifs:[provider(),variant]})).status,400);
  ok(await request(user,route,{providerGifs:[provider()]}));
  limited(await request(user,route,{providerGifs:[provider('OtherId'),variant],text:'another caption'}));
});
test('a bundled GIF cannot be repeated by adding other media',async()=>{
  const user=await register('media_bundled'),route=messages(await dm(user));
  ok(await request(user,route,{gifs:[GIFS[0].id]}));
  limited(await request(user,route,{gifs:[GIFS[1].id,GIFS[0].id],stickers:[sticker.id]}));
});
test('renamed files match across multipart and resumed chunk uploads while equal sizes alone do not match',async()=>{
  const user=await register('media_files'),route=messages(await dm(user));
  const fileId=await upload(user,GIF),changed=Buffer.from(GIF);changed[14]^=1;
  ok(await request(user,route,{attachments:[fileId]}));
  ok(await request(user,route,{attachments:[await upload(user,changed)]}));
  const session=ok(await request(user,'/api/uploads/start',{name:'renamed.gif',size:GIF.length}));
  const path='/api/uploads/'+session.id;
  ok(await request(user,path+'/chunks?offset=0',GIF.subarray(0,12),'PUT'),200);
  assert.equal((await request(user,path+'/chunks?offset=0',GIF.subarray(0,12),'PUT')).status,409);
  ok(await request(user,path+'/chunks?offset=12',GIF.subarray(12),'PUT'),200);
  const copy=ok(await request(user,path+'/complete',{})).files[0];
  limited(await request(user,route,{attachments:[copy.id]}));
});
test('distinct GIFs still hit the account burst limit when alternating DMs and an exempt channel',async()=>{
  const user=await register('media_burst'),other=await register('media_peer');
  const rooms=[await dm(user),await dm(user,other),channel];
  const role=ok(await request(owner,'/api/servers/'+space.id+'/roles',{name:'Bypass',permissions:['bypassSlowmode']})).role;
  ok(await request(owner,'/api/servers/'+space.id+'/members/'+user.id+'/roles',{roleIds:[role.id]},'PUT'),200);
  for(let i=0;i<MESSAGE_POLICY_CONFIG.burstMessages;i++){
    const result=ok(await request(user,messages(rooms[i%rooms.length]),{providerGifs:[provider('Different'+i)]}));
    assert.equal(result.messagePolicy.slowmodeSeconds,0);
  }
  const until=limited(await request(user,messages(channel),{stickers:[sticker.id]}));
  assert.equal(limited(await request(user,messages(rooms[0]),{text:'More'})),until);
});
