'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),{once}=require('node:events');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createApp}=require('../server/app'),{CONFIG}=require('../server/config');
const PASSWORD='dm-contact-fixture-2026!';
let folder,instance,server,base,a,b,roxy,gidja,empty,media,outsider,dm,emptyDM,channel;
const config=()=>({...CONFIG,databasePath:path.join(folder,'nexus.sqlite'),uploadPath:path.join(folder,'uploads'),dmContactsPageSize:2,authAttemptsPerMinute:500,requestsPerMinute:5000,mutationsPerMinute:5000,messagesPerMinute:500,mail:{},push:{...CONFIG.push,enabled:false}});
async function start(){instance=createApp(config(),{pushAutoStart:false,videoAutoStart:false});server=http.createServer(instance.app);server.listen(0,'127.0.0.1');await once(server,'listening');base=`http://127.0.0.1:${server.address().port}`;}
async function stop(){await new Promise(resolve=>server.close(resolve));instance.close();}
async function api(route,{user,body,method='GET',origin=base}={}){const response=await fetch(base+route,{method,headers:{Origin:origin,...(user?{Cookie:user.cookie}:{}),...(body&&!(body instanceof FormData)?{'Content-Type':'application/json'}:{})},body:body instanceof FormData?body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};}
async function register(username){const result=await api('/api/auth/register',{method:'POST',body:{username,displayName:username,password:PASSWORD}});assert.equal(result.status,201);return {...result.data.user,cookie:result.cookie};}
async function open(peer,user=a){const result=await api('/api/dms',{user,method:'POST',body:{userId:peer.id}});assert.equal(result.status,200);return result.data.id;}
async function send(conversation,text,user=a,extra={}){const result=await api(`/api/conversations/${conversation}/messages`,{user,method:'POST',body:{text,...extra}});assert.equal(result.status,201,JSON.stringify(result.data));return result.data.message;}
async function contacts(user=a,cursor){return api('/api/dms/contacts'+(cursor?'?cursor='+encodeURIComponent(cursor):''),{user});}
before(async()=>{
 folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-dm-contacts-'));await start();
 [a,b,roxy,gidja,empty,media,outsider]=await Promise.all(['contact_owner','contact_bob','contact_roxy','contact_gidja','contact_empty','contact_media','contact_outsider'].map(register));
 await api('/api/servers',{user:a,method:'POST',body:{name:'Shared server only'}});const community=(await api('/api/bootstrap',{user:a})).data.servers[0];channel=community.channels.find(c=>c.type==='text').id;
 for(const user of [b,roxy,gidja])assert.equal((await api('/api/servers/join',{user,method:'POST',body:{invite:community.invite}})).status,200);
 dm=await open(b);emptyDM=await open(empty);await open(roxy);await send(channel,'A server message from Roxy.',roxy);await send(channel,'A server message from Gidja.',gidja);
});
after(async()=>{await stop();fs.rmSync(folder,{recursive:true,force:true});});
test('empty DMs, shared servers and username searches do not create previous DM contacts',async()=>{
 assert.deepEqual((await contacts()).data.users,[]);assert.equal((await api(`/api/conversations/${emptyDM}/messages`,{user:a,method:'POST',body:{text:''}})).status,400);
 const found=await api('/api/users?q=@contact_roxy',{user:a});assert.equal(found.status,200);assert.equal(found.data.users[0].id,roxy.id);
 assert.deepEqual((await contacts()).data.users,[]);assert.deepEqual((await contacts(outsider)).data.users,[]);assert.equal((await api('/api/dms/contacts')).status,401);
});
test('one real DM message establishes a contact for both participants and no other users',async()=>{
 await send(dm,'A real private conversation.');
 assert.deepEqual((await contacts()).data.users.map(u=>u.id),[b.id]);assert.deepEqual((await contacts(b)).data.users.map(u=>u.id),[a.id]);
 for(const user of [roxy,gidja,empty,outsider])assert.deepEqual((await contacts(user)).data.users,[]);
 const user=(await contacts()).data.users[0];assert.equal(user.passwordHash,undefined);assert.equal(user.contactAt,undefined);
});
test('deleting the entire DM retains the contact while permanently removing messages',async()=>{
 assert.equal((await api(`/api/dms/${dm}`,{user:a,method:'DELETE'})).status,200);
 assert.equal(instance.db.prepare('SELECT count(*) AS count FROM messages WHERE conversationId=?').get(dm).count,0);
 assert.equal(instance.db.prepare('SELECT count(*) AS count FROM conversations WHERE id=?').get(dm).count,0);
 assert.deepEqual((await contacts()).data.users.map(u=>u.id),[b.id]);assert.deepEqual((await contacts(b)).data.users.map(u=>u.id),[a.id]);
 const reopened=await open(b);assert.notEqual(reopened,dm);assert.deepEqual((await api(`/api/conversations/${reopened}/messages`,{user:a})).data.messages,[]);dm=reopened;
});
test('blocking in either direction hides previous contacts and username results; unblocking restores only real history',async()=>{
 assert.equal((await api(`/api/blocks/${b.id}`,{user:a,method:'PUT',body:{}})).status,200);
 assert.deepEqual((await contacts()).data.users,[]);assert.deepEqual((await contacts(b)).data.users,[]);assert.deepEqual((await api('/api/users?q=contact_bob',{user:a})).data.users,[]);
 assert.equal((await api('/api/dms',{user:a,method:'POST',body:{userId:b.id}})).status,403);
 assert.equal((await api(`/api/blocks/${b.id}`,{user:a,method:'DELETE'})).status,200);assert.deepEqual((await contacts()).data.users.map(u=>u.id),[b.id]);
});
test('an attachment-only DM establishes history and deletion removes its file bytes but keeps the contact',async()=>{
 const form=new FormData();form.append('files',new Blob(['A private document fixture.'],{type:'text/plain'}),'notes.txt');
 const uploaded=await api('/api/uploads',{user:a,method:'POST',body:form});assert.equal(uploaded.status,201);const file=uploaded.data.files[0],conversation=await open(media);
 await send(conversation,'',a,{attachments:[file.id]});assert.ok((await contacts()).data.users.some(user=>user.id===media.id));
 assert.equal((await api(`/api/dms/${conversation}`,{user:media,method:'DELETE'})).status,200);assert.equal(instance.db.prepare('SELECT 1 FROM files WHERE id=?').get(file.id),undefined);
 assert.deepEqual((await contacts(media)).data.users.map(u=>u.id),[a.id]);
});
test('contact pages are bounded, stable for equal timestamps, account-scoped and reject invalid cursors',async()=>{
 const extra=[];for(let index=0;index<3;index++){const user=await register(`contact_page_${index}`);extra.push(user);await send(await open(user),`A page fixture ${index}.`);}
 const peers=[b,media,...extra];instance.db.prepare('UPDATE dm_contacts SET lastInteractionAt=? WHERE userId=?').run('2026-11-01T12:00:00.000Z',a.id);
 let cursor=null,ids=[];do{const result=await contacts(a,cursor);assert.equal(result.status,200);assert.ok(result.data.users.length<=2);ids.push(...result.data.users.map(u=>u.id));cursor=result.data.nextCursor;}while(cursor);
 assert.deepEqual(ids,peers.map(u=>u.id).sort());assert.equal(new Set(ids).size,5);
 const forged=(await contacts()).data.nextCursor;assert.ok((await contacts(b,forged)).data.users.every(u=>u.id===a.id));
 for(const raw of ['bad!','a'.repeat(257),Buffer.from('null').toString('base64url'),Buffer.from(JSON.stringify({at:'invalid',peer:b.id})).toString('base64url')])assert.equal((await api('/api/dms/contacts?cursor='+encodeURIComponent(raw),{user:a})).status,400);
 const changed=await api('/api/profile',{user:b,method:'PATCH',body:{displayName:'A renamed contact',customStatus:'Still here'}});assert.equal(changed.status,200);
 let users=[],next=null;do{const response=await contacts(a,next);users.push(...response.data.users);next=response.data.nextCursor;}while(next);assert.equal(users.find(u=>u.id===b.id).displayName,'A renamed contact');
});
test('contacts survive a backend restart and account deletion removes both directions of its contact records',async()=>{
 await stop();await start();assert.equal((await contacts(b)).data.users[0].id,a.id);
 const result=await api('/api/account',{user:b,method:'DELETE',body:{password:PASSWORD,confirmUsername:b.username}});assert.equal(result.status,200,JSON.stringify(result.data));
 assert.equal(instance.db.prepare('SELECT count(*) AS count FROM dm_contacts WHERE userId=? OR peerId=?').get(b.id,b.id).count,0);
 assert.ok(!(await contacts()).data.users.some(u=>u.id===b.id));
});

test('exact username discovery works among many accounts and blocked matches do not consume the result limit',async()=>{
 const hash=instance.db.prepare('SELECT passwordHash FROM users WHERE id=?').get(a.id).passwordHash;
 for(let index=0;index<25;index++)instance.db.prepare('INSERT INTO users (id,username,displayName,passwordHash,createdAt) VALUES (?,?,?,?,?)').run(`u_search_${index}`,`aa_contact_roxy_${String(index).padStart(2,'0')}`,`Search fixture ${index}`,hash,new Date().toISOString());
 const found=await api('/api/users?q=@contact_roxy',{user:a});assert.equal(found.status,200);assert.equal(found.data.users[0].id,roxy.id);assert.equal(found.data.users.length,20);
 for(let index=0;index<5;index++)assert.equal((await api(`/api/blocks/u_search_${index}`,{user:a,method:'PUT',body:{}})).status,200);
 const filtered=await api('/api/users?q=contact_roxy',{user:a});assert.equal(filtered.data.users[0].id,roxy.id);assert.equal(filtered.data.users.length,20);assert.ok(filtered.data.users.every(user=>!['u_search_0','u_search_1','u_search_2','u_search_3','u_search_4'].includes(user.id)));
 assert.ok((await contacts()).data.users.every(user=>!user.id.startsWith('u_search_')));
});
