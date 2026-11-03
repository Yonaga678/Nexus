'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{once}=require('node:events');
const {createApp}=require('../server/app'),{CONFIG}=require('../server/config');
const PASSWORD='Disposable-reaction-list-73!';
let app,server,io,folder,base,owner,member,outsider,space,channel,message;
async function api(route,{cookie,body,method='GET'}={}) {const response=await fetch(base+route,{method,headers:{Origin:base,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};}
const post=(route,cookie,body)=>api(route,{cookie,body,method:'POST'});
async function register(username){const result=await post('/api/auth/register',null,{username,password:PASSWORD});assert.equal(result.status,201);return {...result.data.user,cookie:result.cookie};}
before(async()=>{
 folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-reaction-list-'));app=createApp({...CONFIG,databasePath:path.join(folder,'test.sqlite'),uploadPath:path.join(folder,'uploads'),requestsPerMinute:10000,mutationsPerMinute:10000,authAttemptsPerMinute:500,mail:{},push:{...CONFIG.push,enabled:false},playback:{...CONFIG.playback,enabled:false}},{pushAutoStart:false,videoAutoStart:false});server=http.createServer(app.app);io=app.attachRealtime(server);server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;
 owner=await register('reactionowner');member=await register('reactionmember');outsider=await register('reactionoutsider');await post('/api/servers',owner.cookie,{name:'Reaction community'});space=(await api('/api/bootstrap',{cookie:owner.cookie})).data.servers[0];channel=space.channels.find(item=>item.type==='text').id;assert.equal((await post('/api/servers/join',member.cookie,{invite:space.invite})).status,200);
 message=(await post('/api/conversations/'+channel+'/messages',owner.cookie,{text:'A persistent reacted message.'})).data.message;
 const hash=app.db.prepare('SELECT passwordHash FROM users WHERE id=?').get(owner.id).passwordHash;
 app.db.exec('BEGIN');for(let i=0;i<35;i++){const id='u_reactor_'+String(i).padStart(2,'0');app.db.prepare('INSERT INTO users(id,username,displayName,passwordHash,createdAt) VALUES (?,?,?,?,?)').run(id,'reactor'+String(i).padStart(2,'0'),'Reactor '+String(i).padStart(2,'0'),hash,new Date().toISOString());app.db.prepare('INSERT INTO members VALUES (?,?,?,?)').run(space.id,id,'member',new Date().toISOString());app.db.prepare('INSERT INTO reactions VALUES (?,?,?)').run(message.id,id,'🔥');}app.db.exec('COMMIT');
});
after(async()=>{await new Promise(resolve=>io.close(resolve));app.close();fs.rmSync(folder,{recursive:true,force:true});});
test('reaction people require a session and current message/channel access',async()=>{
 assert.equal((await api('/api/messages/'+message.id+'/reactions?emoji=🔥')).status,401);
 assert.ok([403,404].includes((await api('/api/messages/'+message.id+'/reactions?emoji=🔥',{cookie:outsider.cookie})).status));
 const created=await post('/api/servers/'+space.id+'/channels',owner.cookie,{name:'private-room',type:'text'});await api('/api/channels/'+created.data.id,{cookie:owner.cookie,method:'PATCH',body:{private:true}});const hidden=(await post('/api/conversations/'+created.data.id+'/messages',owner.cookie,{text:'Private history'})).data.message;
 assert.ok([403,404].includes((await api('/api/messages/'+hidden.id+'/reactions?emoji=🔥',{cookie:member.cookie})).status));
});
test('large reaction lists return bounded stable pages and only public identities',async()=>{
 const first=await api('/api/messages/'+message.id+'/reactions?emoji=🔥',{cookie:member.cookie});assert.equal(first.status,200);assert.equal(first.data.total,35);assert.equal(first.data.users.length,30);assert.equal(first.data.hasMore,true);assert.equal(first.data.users[0].username,'reactor00');assert.ok(first.data.users.every(user=>user.passwordHash===undefined&&user.email===undefined));
 const second=await api('/api/messages/'+message.id+'/reactions?emoji=🔥&offset=30',{cookie:member.cookie});assert.equal(second.data.users.length,5);assert.equal(second.data.hasMore,false);assert.equal(second.data.users[4].username,'reactor34');assert.ok(!second.data.users.some(user=>first.data.users.some(previous=>previous.id===user.id)));
});
test('reaction toggles retain their existing behavior and isolate emoji people lists',async()=>{
 assert.equal((await post('/api/messages/'+message.id+'/reactions',owner.cookie,{emoji:'👍'})).status,200);
 let result=await api('/api/messages/'+message.id+'/reactions?emoji=👍',{cookie:member.cookie});assert.equal(result.data.total,1);assert.equal(result.data.users[0].id,owner.id);
 await post('/api/messages/'+message.id+'/reactions',owner.cookie,{emoji:'👍'});result=await api('/api/messages/'+message.id+'/reactions?emoji=👍',{cookie:member.cookie});assert.equal(result.data.total,0);assert.equal(result.data.users.length,0);
});
test('reaction people exclude both directions of a block and history counts agree',async()=>{
 await api('/api/blocks/u_reactor_00',{cookie:owner.cookie,method:'PUT',body:{}});
 const blocked=await post('/api/auth/login',null,{username:'reactor34',password:PASSWORD});await api('/api/blocks/'+owner.id,{cookie:blocked.cookie,method:'PUT',body:{}});
 const result=await api('/api/messages/'+message.id+'/reactions?emoji=🔥',{cookie:owner.cookie});assert.equal(result.data.total,33);assert.ok(result.data.users.every(user=>!['u_reactor_00','u_reactor_34'].includes(user.id)));
 const history=await api('/api/conversations/'+channel+'/messages',{cookie:owner.cookie});assert.equal(history.data.messages.find(item=>item.id===message.id).reactions.length,33);
});
test('read-only reaction permission can view identities while mutations remain forbidden',async()=>{
 await api('/api/servers/'+space.id+'/permissions',{cookie:owner.cookie,method:'PATCH',body:{defaultPermissions:{addReactions:false}}});
 assert.equal((await api('/api/messages/'+message.id+'/reactions?emoji=🔥',{cookie:member.cookie})).status,200);
 assert.equal((await post('/api/messages/'+message.id+'/reactions',member.cookie,{emoji:'👍'})).status,403);
});
test('DM reaction identities remain private to the two conversation participants',async()=>{
 const dm=(await post('/api/dms',owner.cookie,{userId:member.id})).data.id,privateMessage=(await post('/api/conversations/'+dm+'/messages',owner.cookie,{text:'Private DM reaction'})).data.message;
 assert.equal((await post('/api/messages/'+privateMessage.id+'/reactions',member.cookie,{emoji:'👍'})).status,200);
 const visible=await api('/api/messages/'+privateMessage.id+'/reactions?emoji=👍',{cookie:owner.cookie});assert.equal(visible.status,200);assert.equal(visible.data.users[0].id,member.id);
 assert.ok([403,404].includes((await api('/api/messages/'+privateMessage.id+'/reactions?emoji=👍',{cookie:outsider.cookie})).status));
});
test('reaction list inputs reject malformed emoji and unbounded page offsets',async()=>{
 for(const query of ['emoji=not-an-emoji','emoji=🔥&offset=-1','emoji=🔥&offset=1.5','emoji=🔥&offset=1000001','emoji=🔥&offset=nope','emoji[]=🔥'])assert.equal((await api('/api/messages/'+message.id+'/reactions?'+query,{cookie:owner.cookie})).status,400,query);
});
test('deleted messages cannot retain an accessible people endpoint',async()=>{
 assert.equal((await api('/api/messages/'+message.id,{cookie:owner.cookie,method:'DELETE'})).status,200);
 assert.equal((await api('/api/messages/'+message.id+'/reactions?emoji=🔥',{cookie:member.cookie})).status,404);
});
