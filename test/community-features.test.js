'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {once}=require('node:events');
const {createApp}=require('../server/app');
const {CONFIG}=require('../server/config');

const PASSWORD='Disposable-community-policy-73!',RULES='# Community rules\n\nBe kind. Read #general.\n\n## Privacy\nKeep personal data private.';
let instance,server,io,folder,base,owner,member,visitor,space,channel,voice,privateSpace,welcomeId;
async function api(route,{cookie,method='GET',body}={}){const response=await fetch(base+route,{method,headers:{Origin:base,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};}
const post=(route,cookie,body)=>api(route,{cookie,body,method:'POST'}),patch=(route,cookie,body)=>api(route,{cookie,body,method:'PATCH'});
async function register(username){const result=await post('/api/auth/register',null,{username,displayName:username,password:PASSWORD});assert.equal(result.status,201,JSON.stringify(result.data));return {...result.data.user,cookie:result.cookie};}
async function acceptedJoin(account,target=space,invite=false){const preview=await api(invite?'/api/invites/'+target.invite:'/api/servers/'+target.id+'/join-preview',{cookie:account.cookie});assert.equal(preview.status,200);return post(invite?'/api/servers/join':'/api/servers/'+target.id+'/join-public',account.cookie,{...(invite?{invite:target.invite}:{}),rulesAccepted:true,rulesVersion:preview.data.server.rulesVersion});}
before(async()=>{
  folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-community-features-'));
  instance=createApp({...CONFIG,databasePath:path.join(folder,'test.sqlite'),uploadPath:path.join(folder,'uploads'),requestsPerMinute:10000,mutationsPerMinute:10000,authAttemptsPerMinute:500,mail:{},push:{...CONFIG.push,enabled:false},playback:{...CONFIG.playback,enabled:false}},{pushAutoStart:false,videoAutoStart:false});server=http.createServer(instance.app);io=instance.attachRealtime(server);server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;
  owner=await register('communityowner');member=await register('communitymember');visitor=await register('communityvisitor');
  await post('/api/servers',owner.cookie,{name:'Community features'});await post('/api/servers',owner.cookie,{name:'Private community'});
  const spaces=(await api('/api/bootstrap',{cookie:owner.cookie})).data.servers;space=spaces[0];privateSpace=spaces[1];channel=space.channels.find(item=>item.type==='text').id;voice=space.channels.find(item=>item.type==='voice').id;
  const saved=await patch('/api/servers/'+space.id,owner.cookie,{publicListing:true,rules:RULES,welcomeChannelId:channel,joinMessage:'Welcome **{user}** to {server}! Read #general. Member {memberCount}.'});assert.equal(saved.status,200,JSON.stringify(saved.data));
});
after(async()=>{await new Promise(resolve=>io.close(resolve));instance.close();fs.rmSync(folder,{recursive:true,force:true});});
test('join previews are authenticated, bounded and omit private channel/member metadata',async()=>{
  assert.equal((await api('/api/servers/'+space.id+'/join-preview')).status,401);
  const secret=await post('/api/servers/'+space.id+'/channels',owner.cookie,{name:'hidden-room',type:'text'});assert.equal((await patch('/api/channels/'+secret.data.id,owner.cookie,{private:true})).status,200);
  const preview=await api('/api/servers/'+space.id+'/join-preview',{cookie:member.cookie});assert.equal(preview.status,200);assert.equal(preview.data.server.rules,RULES);assert.ok(!preview.data.server.channels.some(item=>item.id===secret.data.id));
  for(const key of ['invite','ownerId','members','defaultPermissions'])assert.equal(preview.data.server[key],undefined);
  assert.equal((await api('/api/servers/'+privateSpace.id+'/join-preview',{cookie:member.cookie})).status,404);
  assert.equal((await api('/api/invites/'+privateSpace.invite,{cookie:member.cookie})).status,200);
});
test('both public and invitation joins require acceptance of the current nonempty rules',async()=>{
  assert.equal((await post('/api/servers/'+space.id+'/join-public',member.cookie,{})).status,400);
  assert.equal((await post('/api/servers/join',member.cookie,{invite:space.invite})).status,400);
  const stale=await post('/api/servers/'+space.id+'/join-public',member.cookie,{rulesAccepted:true,rulesVersion:'old'});assert.equal(stale.status,409);assert.equal(stale.data.code,'RULES_ACCEPTANCE_REQUIRED');
  assert.equal(instance.db.prepare('SELECT count(*) AS n FROM members WHERE serverId=?').get(space.id).n,1);
  const result=await acceptedJoin(member);assert.equal(result.status,200);const receipt=instance.db.prepare('SELECT * FROM server_join_receipts WHERE serverId=? AND userId=?').get(space.id,member.id);assert.ok(receipt.acceptedAt);assert.equal(receipt.rulesVersion.length,64);
});
test('an accepted new member receives one safe welcome post with an actual profile identity',async()=>{
  const rows=instance.db.prepare("SELECT * FROM messages WHERE conversationId=? AND systemKind='member-joined'").all(channel);assert.equal(rows.length,1);welcomeId=rows[0].id;
  assert.equal(rows[0].authorId,member.id);assert.ok(rows[0].text.includes('@communitymember'));assert.ok(rows[0].text.includes('Member 2'));
  assert.equal(JSON.parse(rows[0].systemData).userId,member.id);
  const history=await api('/api/conversations/'+channel+'/messages',{cookie:member.cookie});assert.equal(history.data.messages[0].systemKind,'member-joined');
  assert.equal((await post('/api/servers/'+space.id+'/join-public',member.cookie,{})).status,200);assert.equal(instance.db.prepare("SELECT count(*) AS n FROM messages WHERE systemKind='member-joined'").get().n,1);
});
test('each real rejoin gets a welcome while a duplicate join remains idempotent',async()=>{
  assert.equal((await post('/api/servers/'+space.id+'/leave',member.cookie,{})).status,200);
  assert.equal((await acceptedJoin(member,space,true)).status,200);
  assert.equal(instance.db.prepare("SELECT count(*) AS n FROM messages WHERE conversationId=? AND systemKind='member-joined'").get(channel).n,2);
});
test('welcome channel selection rejects other servers, voice rooms and private rooms',async()=>{
  for(const id of [privateSpace.channels[0].id,voice,instance.db.prepare("SELECT id FROM channels WHERE serverId=? AND private=1").get(space.id).id])assert.equal((await patch('/api/servers/'+space.id,owner.cookie,{welcomeChannelId:id})).status,400);
  assert.equal(instance.db.prepare('SELECT welcomeChannelId FROM servers WHERE id=?').get(space.id).welcomeChannelId,channel);
  assert.equal((await patch('/api/servers/'+space.id,member.cookie,{welcomeChannelId:''})).status,403);
});
test('a system welcome cannot be forged or edited by the joining member',async()=>{
  assert.equal((await patch('/api/messages/'+welcomeId,member.cookie,{text:'Forged owner announcement'})).status,403);
  assert.equal((await api('/api/messages/'+welcomeId,{cookie:member.cookie,method:'DELETE'})).status,403);
  const fake=await post('/api/conversations/'+channel+'/messages',member.cookie,{text:'This is ordinary member text.',systemKind:'member-joined',systemData:{userId:owner.id}});assert.equal(fake.status,201);assert.equal(fake.data.message.systemKind,'');assert.equal(fake.data.message.authorId,member.id);
  assert.equal((await patch('/api/messages/'+welcomeId,owner.cookie,{text:'Even owners do not rewrite an event'})).status,403);
});
test('rule edits invalidate a previously fetched acceptance version',async()=>{
  const preview=(await api('/api/servers/'+space.id+'/join-preview',{cookie:visitor.cookie})).data.server;
  assert.equal((await patch('/api/servers/'+space.id,owner.cookie,{rules:RULES+'\n\n## Updated\nRespect the new rule.'})).status,200);
  assert.equal((await post('/api/servers/'+space.id+'/join-public',visitor.cookie,{rulesAccepted:true,rulesVersion:preview.rulesVersion})).status,409);
  assert.equal((await acceptedJoin(visitor)).status,200);
});
test('banned members cannot preview or rejoin through a known invitation',async()=>{
  assert.equal((await post('/api/servers/'+space.id+'/moderation',owner.cookie,{userId:visitor.id,kind:'ban',hours:0,reason:'Local fixture restriction'})).status,200);
  const preview=await api('/api/invites/'+space.invite,{cookie:visitor.cookie});assert.equal(preview.status,403);assert.equal(preview.data.moderation.reason,'Local fixture restriction');
  assert.equal((await post('/api/servers/join',visitor.cookie,{invite:space.invite,rulesAccepted:true,rulesVersion:'anything'})).status,403);
});
test('disabling automation creates no welcome posts for later joins',async()=>{
  assert.equal((await patch('/api/servers/'+space.id,owner.cookie,{welcomeChannelId:''})).status,200);
  const newcomer=await register('silentnewcomer'),before=instance.db.prepare('SELECT count(*) AS n FROM messages').get().n;assert.equal((await acceptedJoin(newcomer)).status,200);assert.equal(instance.db.prepare('SELECT count(*) AS n FROM messages').get().n,before);
});
test('long multiline channel topics persist exactly and retain the configured upper bound',async()=>{
  const topic='# About this channel\n\n**Read** #general.\n'+('A useful line.\n'.repeat(250));assert.ok(topic.length>140);
  assert.equal((await patch('/api/channels/'+channel,owner.cookie,{topic})).status,200);assert.equal(instance.db.prepare('SELECT topic FROM channels WHERE id=?').get(channel).topic,topic.trim());
  assert.equal((await patch('/api/channels/'+channel,owner.cookie,{topic:'x'.repeat(8001)})).status,400);
});
test('welcome template substitutions cannot exceed the normal message size limit',async()=>{
  const existing=instance.db.prepare('SELECT name,joinMessage FROM servers WHERE id=?').get(space.id);
  const name='Community '.repeat(6).trim();
  assert.equal((await patch('/api/servers/'+space.id,owner.cookie,{name,welcomeChannelId:channel,joinMessage:'{server}'.repeat(250)})).status,200);
  const newcomer=await register('boundedwelcome');assert.equal((await acceptedJoin(newcomer)).status,200);
  const message=instance.db.prepare("SELECT text FROM messages WHERE authorId=? AND systemKind='member-joined'").get(newcomer.id);assert.equal(message.text.length,8000);
  assert.equal((await patch('/api/servers/'+space.id,owner.cookie,{...existing,welcomeChannelId:''})).status,200);
});
test('owner display is customizable but cannot be granted as a normal role or edited by another member',async()=>{
  assert.equal((await patch('/api/servers/'+space.id+'/owner-role',owner.cookie,{name:'Founder',color:'#66aaff',icon:'star',displayMembers:true})).status,200);
  const saved=(await api('/api/bootstrap',{cookie:member.cookie})).data.servers.find(item=>item.id===space.id);assert.equal(saved.ownerRoleName,'Founder');assert.equal(saved.ownerRoleColor,'#66aaff');assert.equal(saved.ownerRoleIcon,'star');
  assert.equal((await patch('/api/servers/'+space.id+'/owner-role',member.cookie,{name:'Fake founder'})).status,403);
  assert.equal((await api('/api/servers/'+space.id+'/members/'+member.id+'/roles',{cookie:owner.cookie,method:'PUT',body:{roleIds:['__owner__']}})).status,400);
  assert.equal((await patch('/api/servers/'+space.id+'/owner-role',owner.cookie,{permissions:['manageServer']})).status,400);
});
test('themes, color mode and scrollbar visibility are independent account settings across sessions',async()=>{
  const changed=await patch('/api/preferences',member.cookie,{preferences:{theme:'orbit',colorMode:'light',showScrollbars:false}});assert.equal(changed.status,200);assert.equal(changed.data.preferences.theme,'orbit');assert.equal(changed.data.preferences.colorMode,'light');assert.equal(changed.data.preferences.showScrollbars,false);
  const login=await post('/api/auth/login',null,{username:member.username,password:PASSWORD}),saved=await api('/api/preferences',{cookie:login.cookie});assert.equal(saved.data.preferences.theme,'orbit');assert.equal(saved.data.preferences.colorMode,'light');assert.equal(saved.data.preferences.showScrollbars,false);
  assert.equal((await patch('/api/preferences',member.cookie,{preferences:{theme:'https://untrusted.example/theme.css'}})).status,400);
});
test('moderation search returns bounded pages and accepts @username without exposing access to ordinary members',async()=>{
  const hash=instance.db.prepare('SELECT passwordHash FROM users WHERE id=?').get(owner.id).passwordHash;
  for(let i=0;i<25;i++){const id='u_ban_fixture_'+i;instance.db.prepare('INSERT INTO users(id,username,displayName,passwordHash,createdAt) VALUES (?,?,?,?,?)').run(id,'qa_ban_'+String(i).padStart(2,'0'),'Restriction '+i,hash,new Date().toISOString());instance.db.prepare('INSERT INTO moderations VALUES (?,?,?,?,?,?)').run(space.id,id,'ban',null,'Fixture reason',owner.id);}
  const first=await api('/api/servers/'+space.id+'/moderation?q=qa_ban_&kind=ban',{cookie:owner.cookie});assert.equal(first.data.total,25);assert.equal(first.data.entries.length,20);assert.equal(first.data.hasMore,true);
  const second=await api('/api/servers/'+space.id+'/moderation?q=qa_ban_&kind=ban&offset=20',{cookie:owner.cookie});assert.equal(second.data.entries.length,5);assert.equal(second.data.hasMore,false);
  const exact=await api('/api/servers/'+space.id+'/moderation?q=%40qa_ban_24',{cookie:owner.cookie});assert.equal(exact.data.entries.length,1);assert.equal(exact.data.entries[0].username,'qa_ban_24');
  assert.equal((await api('/api/servers/'+space.id+'/moderation',{cookie:member.cookie})).status,403);
});
test('making the configured welcome channel private clears the automation target',async()=>{
  const created=await post('/api/servers/'+space.id+'/channels',owner.cookie,{name:'temporary-welcome',type:'text'});await patch('/api/servers/'+space.id,owner.cookie,{welcomeChannelId:created.data.id});
  assert.equal((await patch('/api/channels/'+created.data.id,owner.cookie,{private:true})).status,200);assert.equal(instance.db.prepare('SELECT welcomeChannelId FROM servers WHERE id=?').get(space.id).welcomeChannelId,'');
});
test('owner display follows a real ownership transfer without assigning its reserved role ID',async()=>{
  assert.equal((await post('/api/servers/'+space.id+'/transfer',owner.cookie,{userId:member.id})).status,200);
  const saved=(await api('/api/bootstrap',{cookie:member.cookie})).data.servers.find(item=>item.id===space.id);assert.equal(saved.ownerId,member.id);assert.equal(saved.ownerRoleName,'Founder');assert.equal(saved.ownerRoleColor,'#66aaff');
  assert.equal(instance.db.prepare('SELECT count(*) AS n FROM member_roles WHERE roleId=?').get('__owner__').n,0);
});

test('welcome icon settings require server management, reject executable values and persist supported choices',async()=>{
  // The previous test transferred ownership to member.
  for(const icon of ['https://untrusted.example/icon.svg','<svg onload=alert(1)>','/files/foreign','unknown',null,[],{}]){
    if(icon===null)continue;assert.equal((await patch('/api/servers/'+space.id,member.cookie,{joinMessageIcon:icon})).status,400);
  }
  assert.equal((await patch('/api/servers/'+space.id,owner.cookie,{joinMessageIcon:'heart'})).status,403);
  for(const icon of ['heart','server','music','crown','nexus']){assert.equal((await patch('/api/servers/'+space.id,member.cookie,{joinMessageIcon:icon})).status,200);assert.equal(instance.db.prepare('SELECT joinMessageIcon FROM servers WHERE id=?').get(space.id).joinMessageIcon,icon);}
  await patch('/api/servers/'+space.id,member.cookie,{welcomeChannelId:channel,joinMessageIcon:'star'});
  const newcomer=await register('welcomeiconmember');assert.equal((await acceptedJoin(newcomer)).status,200);const saved=instance.db.prepare("SELECT * FROM messages WHERE systemKind='member-joined' AND authorId=?").get(newcomer.id),data=JSON.parse(saved.systemData);assert.equal(data.icon,'star');assert.deepEqual(JSON.parse(saved.mentions),[newcomer.id]);
  const bootstrap=(await api('/api/bootstrap',{cookie:newcomer.cookie})).data;assert.ok(bootstrap.servers.find(s=>s.id===space.id).channels.find(c=>c.id===channel).unread>=1);
  await patch('/api/servers/'+space.id,member.cookie,{joinMessageIcon:'heart'});assert.equal(JSON.parse(instance.db.prepare('SELECT systemData FROM messages WHERE id=?').get(saved.id).systemData).icon,'star');
});
