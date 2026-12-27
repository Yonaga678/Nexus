'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {once}=require('node:events');
const {createApp}=require('../server/app');
const {CONFIG}=require('../server/config');
const {EXPRESSION_LIMITS}=require('../server/expressions');
const {orphanedUploads}=require('../server/uploads');

// Disposable accounts, image bytes and database; production data is never opened.
const PASSWORD='Disposable-expression-fixture-73!';
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
let instance,server,io,folder,base,owner,member,visitor,space,other,channel,emoji,sticker,message;
async function api(route,{cookie,body,method='GET'}={}) {
  const response=await fetch(base+route,{method,headers:{Origin:base,...(cookie?{Cookie:cookie}:{}),...(body&&!(body instanceof FormData)?{'Content-Type':'application/json'}:{})},body:body instanceof FormData?body:body?JSON.stringify(body):undefined});
  return {status:response.status,data:await response.json().catch(()=>null),cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
const post=(route,account,body)=>api(route,{cookie:account.cookie,body,method:'POST'});
async function register(username){const result=await api('/api/auth/register',{method:'POST',body:{username,displayName:username,password:PASSWORD}});assert.equal(result.status,201);return {...result.data.user,cookie:result.cookie};}
async function upload(account=owner,target=space,bytes=PNG,purpose='expression') {
  const body=new FormData();body.append('files',new Blob([bytes],{type:'image/png'}),'fixture.png');
  return api(`/api/uploads?purpose=${purpose}&serverId=${target.id}`,{cookie:account.cookie,method:'POST',body});
}
async function add(kind,name){const uploaded=await upload();assert.equal(uploaded.status,201,JSON.stringify(uploaded.data));const result=await post(`/api/servers/${space.id}/expressions`,owner,{kind,name,fileId:uploaded.data.files[0].id});assert.equal(result.status,201,JSON.stringify(result.data));return result.data.expression;}
const token=expression=>`<:${expression.name}:${expression.id}>`;
before(async()=>{
  folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-expressions-'));
  instance=createApp({...CONFIG,databasePath:path.join(folder,'fixture.sqlite'),uploadPath:path.join(folder,'uploads'),requestsPerMinute:10000,mutationsPerMinute:10000,authAttemptsPerMinute:500,uploadsPerMinute:500,messagePolicy:{burstMessages:100},messagesPerMinute:500,mail:{},push:{...CONFIG.push,enabled:false}},{pushAutoStart:false});
  server=(await instance.app.ready()).server;io=instance.attachRealtime(server);server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;
  owner=await register('expression_owner');member=await register('expression_member');visitor=await register('expression_guest');
  await post('/api/servers',owner,{name:'Expression fixtures'});await post('/api/servers',owner,{name:'Other fixture'});
  [space,other]=(await api('/api/bootstrap',{cookie:owner.cookie})).data.servers;channel=space.channels.find(item=>item.type==='text').id;
  assert.equal((await post('/api/servers/join',member,{invite:space.invite})).status,200);
});
after(async()=>{await new Promise(resolve=>io.close(resolve));instance.close();fs.rmSync(folder,{recursive:true,force:true});});
test('only server managers can upload, create, rename or delete server expressions',async()=>{
  assert.equal((await upload(member)).status,403);assert.equal((await upload(visitor)).status,404);
  for(const account of [member,visitor])assert.equal((await post(`/api/servers/${space.id}/expressions`,account,{kind:'emoji',name:'wave',fileId:'fake'})).status,account===member?403:404);
  emoji=await add('emoji','Community_Wave');sticker=await add('sticker','community_sticker');assert.equal(emoji.name,'community_wave');
  for(const method of ['PATCH','DELETE'])assert.equal((await api(`/api/servers/${space.id}/expressions/${emoji.id}`,{method,cookie:member.cookie,body:method==='PATCH'?{name:'not_allowed'}:undefined})).status,403);
});
test('membership gates both catalog metadata and original media URLs',async()=>{
  const catalog=await api(`/api/servers/${space.id}/expressions`,{cookie:member.cookie});assert.equal(catalog.status,200);assert.equal(catalog.data.expressions.length,2);
  const bootstrap=(await api('/api/bootstrap',{cookie:member.cookie})).data;assert.ok(bootstrap.servers[0].expressions.some(item=>item.id===emoji.id));
  assert.equal((await api(`/api/servers/${space.id}/expressions`,{cookie:visitor.cookie})).status,404);
  assert.equal((await fetch(base+emoji.url,{headers:{Cookie:visitor.cookie}})).status,404);
  assert.equal((await fetch(base+emoji.url)).status,401);
  const media=await fetch(base+sticker.url,{headers:{Cookie:member.cookie}});assert.equal(media.status,200);assert.deepEqual(Buffer.from(await media.arrayBuffer()),PNG);
});
test('image type, byte limit, names, unique aliases and server ownership are checked',async()=>{
  assert.equal((await upload(owner,space,Buffer.from('<svg onload="alert(1)"></svg>'))).status,400);
  const excessive=await post(`/api/uploads/start?purpose=expression&serverId=${space.id}`,owner,{name:'large.png',size:EXPRESSION_LIMITS.stickerBytes+1});assert.equal(excessive.status,400);
  const file=(await upload()).data.files[0];
  for(const name of ['x','with spaces','<script>','x'.repeat(33)])assert.equal((await post(`/api/servers/${space.id}/expressions`,owner,{kind:'emoji',name,fileId:file.id})).status,400);
  assert.equal((await post(`/api/servers/${space.id}/expressions`,owner,{kind:'emoji',name:emoji.name,fileId:file.id})).status,409);
  assert.equal((await post(`/api/servers/${other.id}/expressions`,owner,{kind:'emoji',name:'cross_server',fileId:file.id})).status,400);
  assert.equal((await post(`/api/servers/${space.id}/expressions`,owner,{kind:'emoji',name:'reuse_upload',fileId:emoji.fileId})).status,409);
});
test('members send emoji and stickers without reuploading or claiming the shared asset',async()=>{
  const result=await post(`/api/conversations/${channel}/messages`,member,{text:'Hello '+token(emoji),stickers:[sticker.id]});assert.equal(result.status,201,JSON.stringify(result.data));message=result.data.message;
  assert.deepEqual(message.expressions.map(item=>item.id).sort(),[emoji.id,sticker.id].sort());assert.equal(message.attachments[0].kind,'sticker');assert.equal(message.attachments[0].expressionId,sticker.id);
  const file=instance.db.prepare('SELECT * FROM files WHERE id=?').get(sticker.fileId);assert.equal(file.ownerId,owner.id);assert.equal(file.conversationId,null);
  assert.equal((await post(`/api/conversations/${channel}/messages`,owner,{text:'Owner uses it too',stickers:[sticker.id]})).status,201);
});
test('members reuse custom media in DMs and other servers while forged references remain rejected',async()=>{
  const otherChannel=other.channels.find(item=>item.type==='text').id;
  for(const body of [{stickers:[emoji.id]},{stickers:[sticker.id,sticker.id]},{stickers:Array(5).fill(sticker.id)},{attachments:[sticker.fileId]}])assert.equal((await post(`/api/conversations/${otherChannel}/messages`,owner,body)).status,400);
  const dm=await post('/api/dms',member,{userId:owner.id});assert.equal(dm.status,200,JSON.stringify(dm.data));
  assert.equal((await post(`/api/conversations/${dm.data.id}/messages`,member,{text:token(emoji)})).status,201);
  assert.equal((await post(`/api/conversations/${dm.data.id}/messages`,member,{stickers:[sticker.id]})).status,201);
  const edit=await api(`/api/messages/${message.id}`,{cookie:member.cookie,method:'PATCH',body:{text:'Edited '+token(emoji)}});assert.equal(edit.status,200);
});
test('stickers obey attachment restrictions and channel permissions',async()=>{
  assert.equal((await api(`/api/channels/${channel}`,{cookie:owner.cookie,method:'PATCH',body:{allowAttachments:false}})).status,200);
  assert.equal((await post(`/api/conversations/${channel}/messages`,member,{text:'Restricted sticker',stickers:[sticker.id]})).status,403);
  assert.equal((await api(`/api/channels/${channel}`,{cookie:owner.cookie,method:'PATCH',body:{allowAttachments:true}})).status,200);
});
test('custom reactions are scoped, hydrated and listed like normal emoji',async()=>{
  const value='custom:'+emoji.id;
  const reacted=await post(`/api/messages/${message.id}/reactions`,member,{emoji:value});assert.equal(reacted.status,200);assert.ok(reacted.data.message.reactions.some(item=>item.emoji===value));
  const people=await api(`/api/messages/${message.id}/reactions?${new URLSearchParams({emoji:value})}`,{cookie:owner.cookie});assert.equal(people.status,200);assert.equal(people.data.total,1);assert.equal(people.data.users[0].id,member.id);
  const otherChannel=other.channels.find(item=>item.type==='text').id,result=await post(`/api/conversations/${otherChannel}/messages`,owner,{text:'Different server reaction target'});assert.equal(result.status,201);
  assert.equal((await post(`/api/messages/${result.data.message.id}/reactions`,owner,{emoji:value})).status,200);
  assert.equal((await post(`/api/messages/${message.id}/reactions`,member,{emoji:'custom:'+sticker.id})).status,400);
});
test('renaming updates metadata while stable IDs keep previous messages intact',async()=>{
  const renamed=await api(`/api/servers/${space.id}/expressions/${emoji.id}`,{cookie:owner.cookie,method:'PATCH',body:{name:'renamed_wave'}});assert.equal(renamed.status,200);emoji=renamed.data.expression;
  const history=await api(`/api/messages/${message.id}`,{cookie:member.cookie});assert.equal(history.data.message.expressions.find(item=>item.id===emoji.id).name,'renamed_wave');
});
test('deleting a sticker message never deletes a shared server upload',async()=>{
  // Use a different channel to avoid a same-sticker retry in the duplicate window.
  const room=await post(`/api/servers/${space.id}/channels`,owner,{type:'text',name:'sticker-deletion'});
  assert.equal(room.status,201);
  const result=await post(`/api/conversations/${room.data.id}/messages`,member,{text:'Delete this sticker message',stickers:[sticker.id]});assert.equal(result.status,201);
  assert.equal((await api(`/api/messages/${result.data.message.id}`,{cookie:member.cookie,method:'DELETE'})).status,200);
  assert.ok(instance.db.prepare('SELECT 1 FROM files WHERE id=?').get(sticker.fileId));assert.ok(instance.db.prepare('SELECT 1 FROM server_expressions WHERE id=?').get(sticker.id));
});
test('retired emoji stays in history but cannot be newly sent or added as a reaction',async()=>{
  assert.equal((await api(`/api/servers/${space.id}/expressions/${emoji.id}`,{cookie:owner.cookie,method:'DELETE'})).status,200);
  assert.ok(!(await api(`/api/servers/${space.id}/expressions`,{cookie:member.cookie})).data.expressions.some(item=>item.id===emoji.id));
  const history=(await api(`/api/messages/${message.id}`,{cookie:member.cookie})).data.message;assert.ok(history.expressions.find(item=>item.id===emoji.id).retired);
  assert.equal((await post(`/api/conversations/${channel}/messages`,member,{text:'New '+token(emoji)})).status,400);
  assert.equal((await api(`/api/messages/${message.id}`,{cookie:member.cookie,method:'PATCH',body:{text:'Retained '+token(emoji)}})).status,200);
  assert.equal((await post(`/api/messages/${message.id}/reactions`,owner,{emoji:'custom:'+emoji.id})).status,400);
  assert.equal((await post(`/api/messages/${message.id}/reactions`,member,{emoji:'custom:'+emoji.id})).status,200);
  assert.equal((await fetch(base+emoji.url,{headers:{Cookie:member.cookie}})).status,200);
});
test('active and historically referenced expression files survive ordinary orphan cleanup',()=>{
  instance.db.prepare("UPDATE files SET createdAt='2000-01-01T00:00:00.000Z'").run();
  const orphans=orphanedUploads(instance.db,new Date().toISOString()).map(item=>item.id);assert.ok(!orphans.includes(emoji.fileId));assert.ok(!orphans.includes(sticker.fileId));
});
test('leaving immediately revokes custom catalog, image, message and reaction access',async()=>{
  assert.equal((await post(`/api/servers/${space.id}/leave`,member,{})).status,200);
  assert.equal((await api(`/api/servers/${space.id}/expressions`,{cookie:member.cookie})).status,404);
  assert.equal((await fetch(base+sticker.url,{headers:{Cookie:member.cookie}})).status,404);
  assert.equal((await post(`/api/conversations/${channel}/messages`,member,{stickers:[sticker.id]})).status,404);
  assert.equal((await post(`/api/messages/${message.id}/reactions`,member,{emoji:'custom:'+emoji.id})).status,404);
});
test('emoji have a stricter size cap than stickers and quotas reject excess assets atomically',async()=>{
  const large=Buffer.concat([PNG,Buffer.alloc(EXPRESSION_LIMITS.emojiBytes+1-PNG.length)]),uploaded=await upload(owner,space,large);assert.equal(uploaded.status,201);
  assert.equal((await post(`/api/servers/${space.id}/expressions`,owner,{kind:'emoji',name:'too_large_emoji',fileId:uploaded.data.files[0].id})).status,400);
  assert.equal((await post(`/api/servers/${space.id}/expressions`,owner,{kind:'sticker',name:'large_sticker',fileId:uploaded.data.files[0].id})).status,201);
  const {randomUUID}=require('node:crypto'),created=new Date().toISOString();
  for(let i=0;i<EXPRESSION_LIMITS.emojiCount;i++){
    const fileId='f_'+randomUUID();instance.db.prepare('INSERT INTO files(id,ownerId,serverId,purpose,name,mime,size,diskName,createdAt) VALUES (?,?,?,?,?,?,?,?,?)').run(fileId,owner.id,other.id,'expression','quota.png','image/png',PNG.length,fileId,created);
    instance.db.prepare('INSERT INTO server_expressions(id,serverId,fileId,name,kind,creatorId,createdAt) VALUES (?,?,?,?,?,?,?)').run('x_'+randomUUID(),other.id,fileId,'quota_'+i,'emoji',owner.id,created);
  }
  const staged=await upload(owner,other);assert.equal(staged.status,201);
  const excess=await post(`/api/servers/${other.id}/expressions`,owner,{kind:'emoji',name:'over_limit',fileId:staged.data.files[0].id});assert.equal(excess.status,400);
  assert.equal(instance.db.prepare("SELECT count(*) AS n FROM server_expressions WHERE serverId=? AND kind='emoji' AND deletedAt IS NULL").get(other.id).n,EXPRESSION_LIMITS.emojiCount);
});
test('media galleries and forum posts retain sticker and custom emoji metadata',async()=>{
  for(const type of ['media','forum']){
    const created=await post(`/api/servers/${space.id}/channels`,owner,{name:type+'-expressions',type});assert.equal(created.status,201);
    const result=await post(`/api/conversations/${created.data.id}/messages`,owner,{text:'A '+type+' sticker post',stickers:[sticker.id]});assert.equal(result.status,201,JSON.stringify(result.data));assert.equal(result.data.message.attachments[0].expressionId,sticker.id);
    assert.equal((await api(`/api/conversations/${created.data.id}/messages`,{cookie:owner.cookie})).data.messages[0].expressions[0].id,sticker.id);
  }
});
test('deleting a retired asset without history frees its file, while referenced media stays',async()=>{
  const unused=await add('sticker','unused_sticker');assert.equal((await api(`/api/servers/${space.id}/expressions/${unused.id}`,{cookie:owner.cookie,method:'DELETE'})).status,200);
  const {installExpressions}=require('../server/expressions');const cleanup=installExpressions({get(){},post(){},patch(){},delete(){}},{db:instance.db,config:{uploadPath:path.join(folder,'uploads')}});cleanup.prune();
  assert.equal(instance.db.prepare('SELECT 1 FROM files WHERE id=?').get(unused.fileId),undefined);assert.ok(instance.db.prepare('SELECT 1 FROM files WHERE id=?').get(emoji.fileId));assert.ok(instance.db.prepare('SELECT 1 FROM files WHERE id=?').get(sticker.fileId));
});
test('transferred communities retain their expressions when the previous owner deletes their account',async()=>{
  assert.equal((await post('/api/servers/join',visitor,{invite:other.invite})).status,200);
  const uploaded=await upload(owner,other),created=await post(`/api/servers/${other.id}/expressions`,owner,{kind:'sticker',name:'transferred_sticker',fileId:uploaded.data.files[0].id});assert.equal(created.status,201);
  const asset=created.data.expression;assert.equal((await post(`/api/servers/${other.id}/transfer`,owner,{userId:visitor.id})).status,200);
  assert.equal(instance.db.prepare('SELECT ownerId FROM files WHERE id=?').get(asset.fileId).ownerId,visitor.id);
  const deletion=await api('/api/account',{cookie:owner.cookie,method:'DELETE',body:{password:PASSWORD,confirmUsername:owner.username,deleteOwnedServers:true}});assert.equal(deletion.status,200,JSON.stringify(deletion.data));
  const media=await fetch(base+asset.url,{headers:{Cookie:visitor.cookie}});assert.equal(media.status,200);assert.deepEqual(Buffer.from(await media.arrayBuffer()),PNG);
});
