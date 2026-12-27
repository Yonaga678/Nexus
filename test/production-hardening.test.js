'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const http=require('node:http');
const {once}=require('node:events');
const {randomBytes,createHash,scryptSync}=require('node:crypto');
const WebSocket=require('ws');
const {spawnSync}=require('node:child_process');
const {CONFIG}=require('../server/config');
const {createApp}=require('../server/app');
const {WorkQueue}=require('../server/work-queue');
const {hashPassword,checkPassword,needsPasswordUpgrade,createSession}=require('../server/auth');

// Every credential, cookie, user and file below belongs to a disposable fixture.
const PASSWORD='Disposable-production-regression-72!';
const SALT='a1'.repeat(16);
const LEGACY_HASH=SALT+':'+scryptSync(PASSWORD,SALT,64,{N:16384,r:8,p:1}).toString('hex');
const GIF=Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==','base64');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function fixture(t,settings={}) {
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-production-'));
 const config={...CONFIG,publicOrigin:'',secureCookies:false,trustProxy:false,databasePath:path.join(directory,'test.sqlite'),uploadPath:path.join(directory,'uploads'),push:{...CONFIG.push,enabled:false},mail:{},requestsPerMinute:10000,mutationsPerMinute:10000,authAttemptsPerMinute:100,...settings};
 const instance=createApp(config,{pushAutoStart:false}),server=(await instance.app.ready()).server,io=instance.attachRealtime(server);
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const base=`http://127.0.0.1:${server.address().port}`,accounts=[];
 for(let index=0;index<3;index++){
  const id='u_fixture_'+index,token=randomBytes(32).toString('hex'),username='fixture_'+index;
  instance.db.prepare('INSERT INTO users(id,username,displayName,passwordHash,createdAt) VALUES (?,?,?,?,?)').run(id,username,username,LEGACY_HASH,new Date().toISOString());
  instance.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),id,Date.now()+60000);
  accounts.push({id,username,cookie:'nexus_session='+token});
 }
 t.after(async()=>{await new Promise(resolve=>io.close(resolve));instance.close();fs.rmSync(directory,{recursive:true,force:true});});
 async function api(route,{account=accounts[0],cookie=account?.cookie,body,method='GET',headers={}}={}) {
  const response=await fetch(base+route,{method,headers:{Origin:base,...(cookie?{Cookie:cookie}:{}),...(body!==undefined&&!Buffer.isBuffer(body)?{'Content-Type':'application/json'}:{}),...headers},body:body===undefined?undefined:Buffer.isBuffer(body)?body:JSON.stringify(body)});
  return {status:response.status,data:await response.json(),headers:response.headers,cookie:response.headers.get('set-cookie')?.split(';')[0]};
 }
 return{...instance,server,io,base,directory,accounts,config,api};
}
async function startUpload(f,account=f.accounts[0],purpose='attachment',serverId) {
 const response=await f.api('/api/uploads/start?'+new URLSearchParams({purpose,...(serverId?{serverId}:{})}),{account,method:'POST',body:{name:'fixture.gif',size:GIF.length}});
 assert.equal(response.status,201,JSON.stringify(response.data));return response.data.id;
}
const chunk=(f,id,account=f.accounts[0],body=GIF)=>f.api(`/api/uploads/${id}/chunks?offset=0`,{account,method:'PUT',body,headers:{'Content-Type':'application/octet-stream'}});
function heldChunk(f,id,account=f.accounts[0]) {
 const request=http.request(f.base+`/api/uploads/${id}/chunks?offset=0`,{method:'PUT',headers:{Origin:f.base,Cookie:account.cookie,'Content-Type':'application/octet-stream','Content-Length':GIF.length}});
 const response=new Promise((resolve,reject)=>{request.on('response',res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});request.on('error',reject);});response.catch(()=>{});
 request.write(GIF.subarray(0,1));return{request,response};
}
async function connect(f,account) {
 const socket=new WebSocket(f.base.replace('http:','ws:')+'/socket.io/?EIO=4&transport=websocket',{headers:{Origin:f.base,Cookie:account.cookie}});
 const events=[];
 const ready=new Promise((resolve,reject)=>{socket.on('error',reject);socket.on('message',bytes=>{const packet=bytes.toString();if(packet.startsWith('0'))socket.send('40');else if(packet==='2')socket.send('3');else if(packet.startsWith('40'))resolve();else if(packet.startsWith('42'))events.push(JSON.parse(packet.slice(2)));});});
 await ready;return{socket,events};
}

test('expensive password jobs have a bounded queue and recover after rejection and timeout',async()=>{
 const queue=new WorkQueue({concurrency:1,queued:1,timeoutMs:30});let release;
 const active=queue.run(()=>new Promise(resolve=>{release=resolve;}));await wait(1);
 const queued=queue.run(()=>assert.fail('An expired job must never start.'));
 await assert.rejects(queue.run(()=>{}),error=>error.status===503&&error.details.retryAfterMs===1000);
 await assert.rejects(queued,error=>error.status===503);release();await active;await wait(1);
 await assert.rejects(queue.run(()=>{throw new Error('fixture failure');}),/fixture failure/);await wait(1);
 assert.equal(await queue.run(()=>42),42);await wait(1);assert.deepEqual(queue.snapshot(),{active:0,queued:0,concurrency:1});
});
test('new password hashes are versioned and every valid legacy password remains usable',async()=>{
 assert.equal(await checkPassword(PASSWORD,LEGACY_HASH),true);assert.equal(await checkPassword('wrong',LEGACY_HASH),false);assert.equal(needsPasswordUpgrade(LEGACY_HASH),true);
 const hash=await hashPassword(PASSWORD);assert.match(hash,/^v2:[a-f0-9]{32}:[a-f0-9]{128}$/);assert.equal(needsPasswordUpgrade(hash),false);assert.equal(await checkPassword(PASSWORD,hash),true);assert.equal(await checkPassword('wrong',hash),false);
});
test('legacy hashes upgrade only after a successful login and account identity is retained',async t=>{
 const f=await fixture(t),user=f.accounts[0];
 assert.equal((await f.api('/api/auth/login',{method:'POST',body:{username:user.username,password:'wrong'}})).status,401);
 assert.equal(f.db.prepare('SELECT passwordHash FROM users WHERE id=?').get(user.id).passwordHash,LEGACY_HASH);
 const response=await f.api('/api/auth/login',{method:'POST',body:{username:user.username,password:PASSWORD}});assert.equal(response.status,200);assert.equal(response.data.user.id,user.id);
 const hash=f.db.prepare('SELECT passwordHash FROM users WHERE id=?').get(user.id).passwordHash;assert.match(hash,/^v2:/);assert.equal(await checkPassword(PASSWORD,hash),true);
 assert.equal(f.db.prepare('SELECT passwordHash FROM users WHERE id=?').get(f.accounts[1].id).passwordHash,LEGACY_HASH);
});
test('session retention is bounded without retaining an expired session',async t=>{
 const f=await fixture(t),user=f.accounts[0],tokens=[];
 f.db.prepare('UPDATE sessions SET expiresAt=0 WHERE userId=?').run(user.id);
 for(let n=0;n<4;n++)createSession(f.db,{cookie:(name,value)=>tokens.push(value)},user.id,{...f.config,maxSessionsPerUser:2});
 const rows=f.db.prepare('SELECT hash,expiresAt FROM sessions WHERE userId=?').all(user.id);assert.equal(rows.length,2);assert.ok(rows.every(row=>row.expiresAt>Date.now()));
 assert.deepEqual(new Set(rows.map(row=>row.hash)),new Set(tokens.slice(-2).map(token=>createHash('sha256').update(token).digest('hex'))));
});
test('untrusted origins are rejected before JSON decoding or decompression',async t=>{
 const f=await fixture(t);
 const response=await fetch(f.base+'/api/profile',{method:'PATCH',headers:{Origin:'https://attacker.example.test',Cookie:f.accounts[0].cookie,'Content-Type':'application/json'},body:'{invalid json'});
 assert.equal(response.status,403);assert.equal((await response.json()).code,'SOURCE_VERIFICATION_FAILED');
});
test('proxy ranges validate the connected peer before trusting forwarded target headers',async t=>{
 const headers={Origin:'https://forwarded.example.test','X-Forwarded-Host':'forwarded.example.test','X-Forwarded-Proto':'https'};
 for(const [trustProxy,status]of[[['192.0.2.0/24'],403],[['loopback'],200]]){
  const f=await fixture(t,{trustProxy});const response=await f.api('/api/profile',{method:'PATCH',body:{bio:'Proxy fixture'},headers});assert.equal(response.status,status);
 }
});
test('anonymous realtime transports are rejected before allocating Engine.IO clients',async t=>{
 const f=await fixture(t);
 for(let n=0;n<10;n++){const response=await fetch(f.base+'/socket.io/?EIO=4&transport=polling',{headers:{Origin:f.base}});assert.equal(response.status,403);await response.text();}
 assert.equal(f.io.engine.clientsCount,0);
 const ws=new WebSocket(f.base.replace('http:','ws:')+'/socket.io/?EIO=4&transport=websocket',{headers:{Origin:f.base}});await assert.rejects(once(ws,'open'),/400/);assert.equal(f.io.engine.clientsCount,0);
});
test('chunk locks and account/global capacity apply while the request body is still arriving',async t=>{
 const f=await fixture(t,{uploadWork:{concurrency:1,perAccount:1,janitorBatch:8}}),first=await startUpload(f),second=await startUpload(f),other=await startUpload(f,f.accounts[1]);
 const held=heldChunk(f,first);t.after(()=>held.request.destroy());await wait(40);
 assert.equal((await chunk(f,first)).status,409);
 for(const [id,account]of[[second,f.accounts[0]],[other,f.accounts[1]]]){const rejected=await chunk(f,id,account);assert.equal(rejected.status,503);assert.equal(rejected.data.code,'UPLOAD_BUSY');assert.equal(rejected.headers.get('retry-after'),'1');}
 held.request.end(GIF.subarray(1));assert.equal(await held.response,200);
 assert.equal((await chunk(f,second)).status,200);assert.equal((await chunk(f,other,f.accounts[1])).status,200);
});
test('aborted or oversized chunks release their slot and retain the acknowledged offset',async t=>{
 const f=await fixture(t,{uploadWork:{concurrency:1,perAccount:1},uploadChunkBytes:64}),id=await startUpload(f);
 const held=heldChunk(f,id);await wait(30);held.request.destroy();await wait(30);
 assert.equal((await f.api(`/api/uploads/${id}`)).data.received,0);
 assert.equal((await chunk(f,id,f.accounts[0],Buffer.alloc(65))).status,413);
 assert.equal((await chunk(f,id)).status,200);
 const completed=await f.api(`/api/uploads/${id}/complete`,{method:'POST',body:{}});assert.equal(completed.status,201);assert.deepEqual(fs.readFileSync(path.join(f.config.uploadPath,completed.data.files[0].id)),GIF);
});
test('low disk space rejects bytes before writing and permits a later safe retry',async t=>{
 const f=await fixture(t,{uploadMinFreeBytes:Number.MAX_SAFE_INTEGER}),id=await startUpload(f);
 const rejected=await chunk(f,id);assert.equal(rejected.status,507);assert.equal(rejected.data.code,'STORAGE_FULL');assert.equal(fs.statSync(path.join(f.config.uploadPath,'.'+id)).size,0);
 f.config.uploadMinFreeBytes=0;assert.equal((await chunk(f,id)).status,200);
});
test('delegated channel and role artwork can resume with their action-specific permission',async t=>{
 const f=await fixture(t),owner=f.accounts[0],delegate=f.accounts[1];
 const created=await f.api('/api/servers',{method:'POST',body:{name:'Delegation fixture'}});assert.equal(created.status,201);const serverId=created.data.id;
 f.db.prepare('INSERT INTO members(serverId,userId,role,joinedAt) VALUES(?,?,?,?)').run(serverId,delegate.id,'member',new Date().toISOString());
 f.db.prepare('INSERT INTO server_roles(id,serverId,name,color,permissions) VALUES(?,?,?,?,?)').run('r_delegate',serverId,'Artwork delegate','#ffffff','["editChannels","manageRoles"]');
 f.db.prepare('INSERT INTO member_roles(serverId,userId,roleId) VALUES(?,?,?)').run(serverId,delegate.id,'r_delegate');
 for(const purpose of['channel','role']){const id=await startUpload(f,delegate,purpose,serverId);assert.equal((await f.api(`/api/uploads/${id}`,{account:delegate})).status,200);assert.equal((await chunk(f,id,delegate)).status,200);assert.equal((await f.api(`/api/uploads/${id}/complete`,{account:delegate,method:'POST',body:{}})).status,201);}
 assert.equal((await f.api('/api/uploads/start?purpose=server&serverId='+serverId,{account:delegate,method:'POST',body:{name:'forbidden.gif',size:GIF.length}})).status,403);
});
test('incoming blocks hide reactions in batched history and live broadcasts and invalidate on unblock',async t=>{
 const f=await fixture(t),[reader,reactor,host]=f.accounts;
 const created=await f.api('/api/servers',{account:host,method:'POST',body:{name:'Reaction privacy fixture'}});assert.equal(created.status,201);const serverId=created.data.id;
 for(const user of[reader,reactor])f.db.prepare('INSERT INTO members(serverId,userId,role,joinedAt) VALUES(?,?,?,?)').run(serverId,user.id,'member',new Date().toISOString());
 const channel=f.db.prepare("SELECT id FROM channels WHERE serverId=? AND type='text'").get(serverId).id;
 const message=(await f.api(`/api/conversations/${channel}/messages`,{account:host,method:'POST',body:{text:'Third-party message'}})).data.message;
 assert.equal((await f.api('/api/blocks/'+reader.id,{account:reactor,method:'PUT',body:{}})).status,200);
 assert.deepEqual((await f.api('/api/bootstrap',{account:reader})).data.blockedIds,[]);
 const live=await connect(f,reader);t.after(()=>live.socket.terminate());
 const reaction=await f.api(`/api/messages/${message.id}/reactions`,{account:reactor,method:'POST',body:{emoji:'🔥'}});assert.equal(reaction.status,200);
 for(let n=0;n<50&&!live.events.some(([event])=>event==='message:updated');n++)await wait(10);
 const update=live.events.find(([event,payload])=>event==='message:updated'&&payload.id===message.id);assert.ok(update);assert.deepEqual(update[1].reactions,[]);
 const history=await f.api(`/api/conversations/${channel}/messages`,{account:reader});assert.deepEqual(history.data.messages.find(row=>row.id===message.id).reactions,[]);
 assert.equal((await f.api('/api/blocks/'+reader.id,{account:reactor,method:'DELETE'})).status,200);
 assert.deepEqual((await f.api(`/api/conversations/${channel}/messages`,{account:reader})).data.messages.find(row=>row.id===message.id).reactions,[{emoji:'🔥',userId:reactor.id}]);
});

test('an aborted multipart stream is cleaned up and cannot retain an upload slot',async t=>{
 const f=await fixture(t,{uploadWork:{concurrency:1,perAccount:1}}),boundary='nexus-fixture-boundary';
 const request=http.request(f.base+'/api/uploads?purpose=profile',{method:'POST',headers:{Origin:f.base,Cookie:f.accounts[0].cookie,'Content-Type':'multipart/form-data; boundary='+boundary,'Content-Length':4096}});request.on('error',()=>{});
 request.write(`--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="fixture.gif"\r\nContent-Type: image/gif\r\n\r\n`);request.write(GIF.subarray(0,20));await wait(40);request.destroy();await wait(50);
 const id=await startUpload(f);assert.equal((await chunk(f,id)).status,200);
 assert.deepEqual(fs.readdirSync(f.config.uploadPath).filter(name=>name.startsWith('.upload-')),[]);
});
test('deployment checks report actual blockers without exposing configured secrets or paths',async t=>{
 const f=await fixture(t),{inspectDeployment}=require('../scripts/preflight'),secret='fixture-secret-never-printed';
 const configured={...f.config,publicOrigin:'https://private-deployment.example.test',secureCookies:true,trustProxy:['loopback'],creatorClaimToken:secret,mail:{host:'private-smtp.example.test',from:'sender@example.test',password:secret},iceServers:[{urls:'turn:private-relay.example.test',username:'private-relay-user',credential:secret}]};
 const result=inspectDeployment(configured,{verify:false});assert.equal(result.ok,true);const output=JSON.stringify(result);
 for(const privateValue of[secret,f.directory,'private-deployment.example.test','private-smtp.example.test','private-relay.example.test','private-relay-user'])assert.equal(output.includes(privateValue),false);
 const cli=spawnSync(process.execPath,[path.join(__dirname,'../scripts/preflight.js')],{env:{...process.env,PASSWORD_CONCURRENCY:'invalid',PUBLIC_ORIGIN:configured.publicOrigin},encoding:'utf8'});assert.equal(cli.status,1);assert.equal(cli.stdout,'');assert.equal(cli.stderr.includes(f.directory),false);assert.equal(cli.stderr.includes('private-deployment'),false);assert.equal(cli.stderr.includes('preflight.js:'),false);
 const unsafe=inspectDeployment({...configured,secureCookies:false,publicOrigin:'http://insecure.example.test',uploadPath:path.join(__dirname,'../public')},{verify:false});assert.equal(unsafe.ok,false);for(const name of['Public HTTPS origin','Secure cookies','Private storage'])assert.equal(unsafe.checks.find(check=>check.name===name).status,'fail');
});
test('HTTP resource limits are applied and repeated shutdown drains one service exactly once',async t=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-http-hardening-')),{start}=require('../server.js');
 const running=start({...CONFIG,port:0,host:'127.0.0.1',databasePath:path.join(directory,'test.sqlite'),uploadPath:path.join(directory,'uploads'),mail:{},push:{...CONFIG.push,enabled:false}});
 t.after(async()=>{await running.shutdown();fs.rmSync(directory,{recursive:true,force:true});});await once(running.server,'listening');
 assert.equal(running.server.headersTimeout,CONFIG.http.headersTimeoutMs);assert.equal(running.server.requestTimeout,CONFIG.http.requestTimeoutMs);assert.equal(running.server.keepAliveTimeout,CONFIG.http.keepAliveTimeoutMs);assert.equal(running.server.maxConnections,CONFIG.http.maxConnections);assert.equal(running.server.maxRequestsPerSocket,CONFIG.http.maxRequestsPerSocket);
 const response=await fetch(`http://127.0.0.1:${running.server.address().port}/api/health`);assert.equal(response.status,200);await response.json();const closing=running.shutdown();assert.equal(running.shutdown(),closing);await closing;assert.equal(running.server.listening,false);
});

test('account upload limits leave capacity available to a different account',async t=>{
 const f=await fixture(t,{uploadWork:{concurrency:2,perAccount:1}}),first=await startUpload(f),second=await startUpload(f),other=await startUpload(f,f.accounts[1]);
 const held=heldChunk(f,first);t.after(()=>held.request.destroy());await wait(35);
 assert.equal((await chunk(f,second)).status,503);assert.equal((await chunk(f,other,f.accounts[1])).status,200);
 held.request.end(GIF.subarray(1));assert.equal(await held.response,200);assert.equal((await chunk(f,second)).status,200);
});
test('a new login immediately disconnects an old socket pruned by the session cap',async t=>{
 const f=await fixture(t,{maxSessionsPerUser:1}),user=f.accounts[0],live=await connect(f,user);t.after(()=>live.socket.terminate());
 const disconnected=once(live.socket,'close');const login=await f.api('/api/auth/login',{method:'POST',body:{username:user.username,password:PASSWORD}});assert.equal(login.status,200);await disconnected;
 assert.equal((await f.api('/api/bootstrap',{cookie:user.cookie})).status,401);assert.equal((await f.api('/api/bootstrap',{cookie:login.cookie})).status,200);
});

test('a flood of new rate-limit identities cannot grow state past its configured budget',async t=>{
 const f=await fixture(t,{rateLimitEntries:2});
 assert.equal((await f.api('/api/bootstrap')).status,200);assert.equal((await f.api('/api/ready')).status,200);
 const rejected=await f.api('/api/bootstrap',{account:f.accounts[1]});assert.equal(rejected.status,503);assert.equal(rejected.data.code,'SERVER_BUSY');assert.equal(rejected.headers.get('retry-after'),'1');
 assert.equal((await f.api('/api/bootstrap')).status,200);
});

test('Fastify enforces source and JSON size checks and keeps request errors private', async t => {
  const f = await fixture(t);
  const post = (body,origin=f.base) => f.api('/api/servers',{method:'POST',body:Buffer.from(body),headers:{Origin:origin,'Content-Type':'application/json'}});
  const large = JSON.stringify({name:'x'.repeat(f.config.jsonBodyLimit)});
  assert.equal((await post(large,'https://different.example')).status,403);
  assert.equal((await post(large)).status,413);
  const malformed = await post('{"name":');
  assert.equal(malformed.status,400);
  assert.equal(malformed.headers.get('cache-control'),'no-store');
  assert.ok(!JSON.stringify(malformed.data).includes('stack'));
  assert.equal((await f.api('/api/unknown-route')).status,404);
  assert.equal((await f.api('/api/ready')).status,200);
});

test('a failed multi-file upload removes staged files, releases capacity and publishes no partial records', async t => {
  const f=await fixture(t,{uploadWork:{concurrency:1,perAccount:1}});
  const body=new FormData();
  body.append('files',new Blob([GIF]),'valid.gif');
  body.append('files',new Blob(['not image data']),'bad.gif');
  const response=await fetch(f.base+'/api/uploads?purpose=profile',{method:'POST',body,headers:{Origin:f.base,Cookie:f.accounts[0].cookie}});
  assert.equal(response.status,400);
  await response.json();
  assert.equal(f.db.prepare('SELECT count(*) AS total FROM files').get().total,0);
  assert.deepEqual(fs.readdirSync(f.config.uploadPath),[]);
  assert.equal((await chunk(f,await startUpload(f))).status,200);
});

test('compact directory preserves the public response with no account credentials',async t=>{
 const f=await fixture(t);
 const full=(await f.api('/api/bootstrap')).data.users;
 const {users}= (await f.api('/api/bootstrap?directory=columns')).data;
 const {expandDirectory}=await import('../public/role-display.js');
 assert.ok(!users.fields.includes('passwordHash'));
 assert.equal(JSON.stringify(users).includes(LEGACY_HASH),false);
 assert.deepEqual(await expandDirectory(users),full);
 assert.deepEqual(await expandDirectory(full),full);
});
test('chunk backpressure reports a bounded retry delay and keeps the accepted position',async t=>{
 const f=await fixture(t,{uploadChunksPerMinute:1}),id=await startUpload(f);
 const first=await chunk(f,id,f.accounts[0],GIF.subarray(0,1));assert.equal(first.status,200);
 const next=await f.api('/api/uploads/'+id+'/chunks?offset=1',{method:'PUT',body:GIF.subarray(1),headers:{'Content-Type':'application/octet-stream'}});
 assert.equal(next.status,429);assert.ok(next.data.retryAfterMs>0 && next.data.retryAfterMs<=60000);
 assert.equal(Number(next.headers.get('retry-after')),Math.ceil(next.data.retryAfterMs/1000));
 assert.equal((await f.api('/api/uploads/'+id)).data.received,1);
});
test('chunked multipart enforces a shared disk reservation and removes staged files',async t=>{
 const f=await fixture(t,{maxUploadBytes:GIF.length+1,uploadWork:{concurrency:1,perAccount:1}});
 const response=await new Promise((resolve,reject)=>{
  const req=http.request(f.base+'/api/uploads',{method:'POST',headers:{Origin:f.base,Cookie:f.accounts[0].cookie,'Content-Type':'multipart/form-data; boundary=fixture','Transfer-Encoding':'chunked'}},response=>{
    response.resume();response.once('end',()=>resolve(response.statusCode));
  });
  req.on('error',reject);
  for(let i=0;i<2;i++) {
    req.write('--fixture\r\nContent-Disposition: form-data; name="files"; filename="file.gif"\r\nContent-Type: image/gif\r\n\r\n');
    req.write(GIF);req.write('\r\n');
  }
  req.end('--fixture--\r\n');
 });
 assert.equal(response,413);assert.equal(f.db.prepare('SELECT count(*) n FROM files').get().n,0);
 assert.equal(fs.readdirSync(f.config.uploadPath).filter(name=>name.startsWith('.upload-')).length,0);
 const id=await startUpload(f);assert.equal((await chunk(f,id)).status,200);
});
test('relay-only preflight requires usable credentials and authenticated clients receive time-limited TURN access',async t=>{
 const {inspectDeployment}=require('../scripts/preflight');
 const f=await fixture(t,{iceTransportPolicy:'relay',turnSharedSecret:'temporary-test-key',iceServers:[{urls:'turn:relay.example.test:3478'}]});
 const cfg={...f.config,publicOrigin:'https://example.test',secureCookies:true};
 assert.equal(inspectDeployment({...cfg,turnSharedSecret:''},{verify:false}).ok,false);
 assert.equal(inspectDeployment({...cfg,iceServers:[]},{verify:false}).ok,false);
 assert.equal(inspectDeployment(cfg,{verify:false}).ok,true);
 const guest=await f.api('/api/config',{cookie:''}),client=await f.api('/api/config');
 assert.deepEqual(guest.data.iceServers,[]);assert.equal(client.data.iceTransportPolicy,'relay');
 assert.ok(!JSON.stringify(client.data).includes(cfg.turnSharedSecret));
 const [entry]=client.data.iceServers;
 assert.ok(entry.credential);assert.ok(+entry.username.split(':')[0]>Date.now()/1000);
 assert.equal(entry.username.split(':')[1],f.accounts[0].id);
});
