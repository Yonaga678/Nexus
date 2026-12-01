'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {once}=require('node:events');
const {createApp}=require('../server/app'),{CONFIG}=require('../server/config');
// All credentials, accounts, images and databases below are disposable fixtures.
const PASSWORD='Disposable-ecosystem-password-73!';
const GIF=Buffer.from('R0lGODlhAQABAIAAAAD/AP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64');
let app,server,io,folder,base,owner,sender,recipient,stranger,origin,target,emoji,sticker,dm,message;
async function api(route,account,body,method='GET'){
 const response=await fetch(base+route,{method,headers:{Origin:base,...(account?{Cookie:account.cookie}:{}),...(body&&!(body instanceof FormData)?{'Content-Type':'application/json'}:{})},body:body instanceof FormData?body:body?JSON.stringify(body):undefined});
 return {status:response.status,data:await response.json().catch(()=>null),cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
const post=(route,account,body)=>api(route,account,body,'POST');
async function register(username){const result=await post('/api/auth/register',null,{username,displayName:username,password:PASSWORD});assert.equal(result.status,201);return {...result.data.user,cookie:result.cookie};}
async function upload(kind,name){const body=new FormData();body.append('files',new Blob([GIF],{type:'image/gif'}),'animated.gif');const file=await api('/api/uploads?purpose=expression&serverId='+origin.id,owner,body,'POST');assert.equal(file.status,201);const result=await post('/api/servers/'+origin.id+'/expressions',owner,{kind,name,fileId:file.data.files[0].id});assert.equal(result.status,201);return result.data.expression;}
const token=()=>`<:${emoji.name}:${emoji.id}>`;
before(async()=>{
 folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-ecosystem-'));
 app=createApp({...CONFIG,databasePath:path.join(folder,'fixture.sqlite'),uploadPath:path.join(folder,'uploads'),requestsPerMinute:10000,mutationsPerMinute:10000,authAttemptsPerMinute:1000,customStatusUpdatesPerMinute:1000,messagePolicy:{burstMessages:1000},messagesPerMinute:1000,mail:{},push:{...CONFIG.push,enabled:false}},{pushAutoStart:false});
 server=http.createServer(app.app);io=app.attachRealtime(server);server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;
 owner=await register('eco_owner');sender=await register('eco_sender');recipient=await register('eco_recipient');stranger=await register('eco_stranger');
 await post('/api/servers',owner,{name:'Origin'});await post('/api/servers',owner,{name:'Target'});[origin,target]=(await api('/api/bootstrap',owner)).data.servers;
 for(const space of [origin,target])assert.equal((await post('/api/servers/join',sender,{invite:space.invite})).status,200);
 await post('/api/servers/join',recipient,{invite:target.invite});
 emoji=await upload('emoji','animated_wave');sticker=await upload('sticker','animated_sticker');dm=(await post('/api/dms',sender,{userId:recipient.id})).data.id;
});
after(async()=>{await new Promise(resolve=>io.close(resolve));app.close();fs.rmSync(folder,{recursive:true,force:true});});
test('current source members send animated emoji and stickers in DMs to non-members',async()=>{
 const sent=await post('/api/conversations/'+dm+'/messages',sender,{text:'Shared '+token(),stickers:[sticker.id]});assert.equal(sent.status,201,JSON.stringify(sent.data));message=sent.data.message;
 const history=await api('/api/conversations/'+dm+'/messages',recipient);const received=history.data.messages.find(item=>item.id===message.id);
 assert.equal(received.attachments[0].type,'image/gif');assert.ok(received.expressions.every(item=>item.url.includes('?message='+message.id)));assert.ok(received.attachments[0].url.includes('?message='));
 for(const asset of [...received.expressions,...received.attachments]){const response=await fetch(base+asset.url,{headers:{Cookie:recipient.cookie}});assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),GIF);}
});
test('message media proofs grant no access to outsiders or to the complete source catalog',async()=>{
 assert.equal((await api('/api/servers/'+origin.id+'/expressions',recipient)).status,404);
 assert.equal((await fetch(base+emoji.url,{headers:{Cookie:recipient.cookie}})).status,404);
 assert.ok((await fetch(base+emoji.url+'?message='+message.id,{headers:{Cookie:stranger.cookie}})).status>=400);
 assert.equal((await fetch(base+emoji.url+'?message=not_a_message',{headers:{Cookie:recipient.cookie}})).status,404);
 assert.equal((await post('/api/conversations/'+dm+'/messages',recipient,{text:token()})).status,400);
 assert.equal((await post('/api/conversations/'+dm+'/messages',recipient,{stickers:[sticker.id]})).status,400);
});
test('source membership and destination permissions are enforced independently across servers',async()=>{
 const channel=target.channels.find(item=>item.type==='text').id;
 const sent=await post('/api/conversations/'+channel+'/messages',sender,{text:'Another server '+token(),stickers:[sticker.id]});assert.equal(sent.status,201);
 const received=(await api('/api/messages/'+sent.data.message.id,recipient)).data.message;
 assert.equal((await fetch(base+received.expressions[0].url,{headers:{Cookie:recipient.cookie}})).status,200);
 await api('/api/channels/'+channel,owner,{allowAttachments:false},'PATCH');
 assert.equal((await post('/api/conversations/'+channel+'/messages',sender,{stickers:[sticker.id]})).status,403);
});
test('custom reactions render to recipients but cannot be copied by non-members',async()=>{
 assert.equal((await post('/api/messages/'+message.id+'/reactions',sender,{emoji:'custom:'+emoji.id})).status,200);
 assert.equal((await post('/api/messages/'+message.id+'/reactions',recipient,{emoji:'custom:'+emoji.id})).status,400);
 const people=await api('/api/messages/'+message.id+'/reactions?'+new URLSearchParams({emoji:'custom:'+emoji.id}),recipient);assert.equal(people.status,200);assert.equal(people.data.total,1);
});
test('status emoji is stored separately and rejects text, multiple emoji and unauthorized assets',async()=>{
 for(const value of ['abc','1','😀😃','custom:'+sticker.id,'<script>'])assert.equal((await api('/api/profile',sender,{customStatusEmoji:value},'PATCH')).status,400,value);
 assert.equal((await api('/api/profile',recipient,{customStatusEmoji:'custom:'+emoji.id},'PATCH')).status,400);
 const saved=await api('/api/profile',sender,{customStatus:'Working on Nexus',customStatusEmoji:'custom:'+emoji.id},'PATCH');assert.equal(saved.status,200);assert.equal(saved.data.user.customStatus,'Working on Nexus');assert.equal(saved.data.user.customStatusEmoji,'custom:'+emoji.id);assert.equal(saved.data.user.customStatusEmojiAsset.type,'image/gif');
 const statusImage=await fetch(base+saved.data.user.customStatusEmojiAsset.url,{headers:{Cookie:recipient.cookie}});assert.equal(statusImage.status,200);assert.deepEqual(Buffer.from(await statusImage.arrayBuffer()),GIF);
 const native=await api('/api/profile',sender,{customStatusEmoji:'👩🏽‍💻'},'PATCH');assert.equal(native.status,200);assert.equal(native.data.user.customStatusEmoji,'👩🏽‍💻');assert.equal(native.data.user.customStatusEmojiAsset,null);
 const emojiOnly=await api('/api/profile',sender,{customStatus:'',customStatusEmoji:'custom:'+emoji.id},'PATCH');assert.equal(emojiOnly.status,200);assert.equal(emojiOnly.data.user.customStatus,'');
});
test('leaving the origin revokes new use and status display while received history remains readable',async()=>{
 assert.equal((await post('/api/servers/'+origin.id+'/leave',sender,{})).status,200);
 assert.equal((await post('/api/conversations/'+dm+'/messages',sender,{text:token()})).status,400);
 assert.equal((await post('/api/conversations/'+dm+'/messages',sender,{stickers:[sticker.id]})).status,400);
 assert.equal((await api('/api/profile',sender,{customStatusEmoji:'custom:'+emoji.id},'PATCH')).status,400);
 assert.equal((await api('/api/bootstrap',sender)).data.user.customStatusEmoji,'');
 assert.equal((await fetch(base+emoji.url+'?status='+sender.id,{headers:{Cookie:recipient.cookie}})).status,404);
 assert.equal((await api('/api/messages/'+message.id,sender,{text:'Edited existing '+token()},'PATCH')).status,200);
 const received=(await api('/api/messages/'+message.id,recipient)).data.message;assert.equal((await fetch(base+received.expressions[0].url,{headers:{Cookie:recipient.cookie}})).status,200);
 assert.equal((await post('/api/messages/'+message.id+'/reactions',sender,{emoji:'custom:'+emoji.id})).status,200);
 assert.equal((await post('/api/messages/'+message.id+'/reactions',sender,{emoji:'custom:'+emoji.id})).status,400);
});
