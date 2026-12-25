'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{once}=require('node:events');
const {createApp}=require('../server/app'),{CONFIG}=require('../server/config'),{orphanedUploads}=require('../server/uploads');
const PASSWORD='Disposable-welcome-artwork-73!';
let instance,server,io,directory,base,owner,member,outsider,space,channel,customFile,welcomeMessage;
async function api(route,cookie,body,method=body?'POST':'GET') {
 const form=body instanceof FormData,response=await fetch(base+route,{method,headers:{Origin:base,...(cookie?{Cookie:cookie}:{}),...(body&&!form?{'Content-Type':'application/json'}:{})},body:body?(form?body:JSON.stringify(body)):undefined});
 return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
async function register(username){const r=await api('/api/auth/register',null,{username,displayName:username,password:PASSWORD});assert.equal(r.status,201);return {...r.data.user,cookie:r.cookie};}
async function createSpace(account,name){const created=await api('/api/servers',account.cookie,{name});assert.equal(created.status,201);return (await api('/api/bootstrap',account.cookie)).data.servers.find(s=>s.id===created.data.id);}
async function upload(account,target,purpose='server'){const form=new FormData();form.append('files',new Blob([fs.readFileSync(path.join(__dirname,'../public/assets/nexus-icon-192.png'))],{type:'image/png'}),'welcome.png');const r=await api('/api/uploads?purpose='+purpose+(target?'&serverId='+target.id:''),account.cookie,form);assert.equal(r.status,201,JSON.stringify(r.data));return r.data.files[0];}
const patch=(target,account,body)=>api('/api/servers/'+target.id,account.cookie,body,'PATCH');
const join=(target,account)=>api('/api/servers/join',account.cookie,{invite:target.invite});
before(async()=>{
 directory=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-welcome-artwork-'));instance=createApp({...CONFIG,databasePath:path.join(directory,'test.sqlite'),uploadPath:path.join(directory,'uploads'),requestsPerMinute:60000,mutationsPerMinute:60000,authAttemptsPerMinute:1000,mail:{},push:{...CONFIG.push,enabled:false},playback:{...CONFIG.playback,enabled:false}},{pushAutoStart:false,videoAutoStart:false});server=(await instance.app.ready()).server;io=instance.attachRealtime(server);server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;
 owner=await register('artwork_owner');member=await register('artwork_member');outsider=await register('artwork_outsider');space=await createSpace(owner,'Welcome artwork');channel=space.channels.find(c=>c.type==='text');
});
after(async()=>{await new Promise(resolve=>io.close(resolve));instance.close();fs.rmSync(directory,{recursive:true,force:true});});
test('custom welcome images require server management and a local image from the same server',async()=>{
 customFile=await upload(owner,space);const crop={x:20,y:80,zoom:1.7};assert.equal((await patch(space,owner,{welcomeChannelId:channel.id,joinMessageIcon:customFile.url,joinMessageIconCrop:crop})).status,200);
 const saved=(await api('/api/bootstrap',owner.cookie)).data.servers.find(s=>s.id===space.id);assert.equal(saved.joinMessageIcon,customFile.url);assert.deepEqual(saved.joinMessageIconCrop,crop);
 for(const value of ['https://example.test/icon.png','/files/not_owned','<svg>',{},[]])assert.equal((await patch(space,owner,{joinMessageIcon:value})).status,400);
 assert.equal((await patch(space,outsider,{joinMessageIcon:'nexus'})).status,404);
 const foreign=await createSpace(owner,'Foreign artwork'),otherFile=await upload(owner,foreign),profile=await upload(owner,null,'profile');
 for(const file of [otherFile,profile])assert.equal((await patch(space,owner,{joinMessageIcon:file.url})).status,400);
 assert.equal((await patch(space,owner,{joinMessageIconCrop:{zoom:0.5}})).status,400);
});
test('custom icon and crop snapshots render after joining and stay protected from non-members',async()=>{
 assert.equal((await join(space,member)).status,200);welcomeMessage=instance.db.prepare("SELECT * FROM messages WHERE authorId=? AND systemKind='member-joined'").get(member.id);const data=JSON.parse(welcomeMessage.systemData);assert.equal(data.icon,customFile.url);assert.deepEqual(data.iconCrop,{x:20,y:80,zoom:1.7});assert.deepEqual(JSON.parse(welcomeMessage.mentions),[member.id]);
 assert.equal((await fetch(base+customFile.url,{headers:{Cookie:member.cookie}})).status,200);assert.equal((await fetch(base+customFile.url,{headers:{Cookie:outsider.cookie}})).status,404);
 const before=instance.db.prepare("SELECT count(*) AS n FROM messages WHERE authorId=? AND systemKind='member-joined'").get(member.id).n;assert.equal((await join(space,member)).status,200);assert.equal(instance.db.prepare("SELECT count(*) AS n FROM messages WHERE authorId=? AND systemKind='member-joined'").get(member.id).n,before);
});
test('custom welcome artwork is retained by saved settings and historical messages, then released with its last reference',async()=>{
 instance.db.prepare('UPDATE files SET createdAt=? WHERE id=?').run('2020-01-01',customFile.id);const cutoff='2025-01-01';assert.ok(!orphanedUploads(instance.db,cutoff).some(f=>f.id===customFile.id));
 assert.equal((await patch(space,owner,{joinMessageIcon:'nexus'})).status,200);assert.ok(!orphanedUploads(instance.db,cutoff).some(f=>f.id===customFile.id));
 const orphan=await upload(owner,space);instance.db.prepare('UPDATE files SET createdAt=? WHERE id=?').run('2020-01-01',orphan.id);instance.db.prepare("INSERT INTO messages(id,conversationId,authorId,text,createdAt,systemKind,systemData) VALUES (?,?,?,?,?,?,?)").run('m_malformed_welcome',channel.id,owner.id,'Legacy','2020-01-01','member-joined','{invalid');assert.ok(orphanedUploads(instance.db,cutoff).some(f=>f.id===orphan.id));
 assert.equal((await api('/api/messages/'+welcomeMessage.id,owner.cookie,undefined,'DELETE')).status,200);assert.ok(orphanedUploads(instance.db,cutoff).some(f=>f.id===customFile.id));
});
test('every accepted rejoin is welcomed, including more than twenty joins, while the account join limit remains enforced',async()=>{
 const account=await register('repeat_joiner');
 for(let i=0;i<30;i++){assert.equal((await join(space,account)).status,200);assert.equal((await api('/api/servers/'+space.id+'/leave',account.cookie,{})).status,200);}
 assert.equal(instance.db.prepare("SELECT count(*) AS n FROM messages WHERE authorId=? AND systemKind='member-joined'").get(account.id).n,30);assert.equal((await join(space,account)).status,429);assert.equal(instance.db.prepare('SELECT count(*) AS n FROM members WHERE serverId=? AND userId=?').get(space.id,account.id).n,0);
});
test('deleting a former manager removes their custom artwork and resets both saved and event icon references safely',async()=>{
 const uploader=await register('icon_uploader'),successor=await register('icon_successor'),target=await createSpace(uploader,'Transferred artwork'),text=target.channels.find(c=>c.type==='text'),file=await upload(uploader,target);
 const uploadOwner=await upload(uploader,target,'role'), uploadRole=await upload(uploader,target,'role');
 assert.equal((await api('/api/servers/'+target.id+'/owner-role',uploader.cookie,{icon:uploadOwner.url},'PATCH')).status,200);
 assert.equal((await api('/api/servers/'+target.id+'/roles',uploader.cookie,{name:'Manager',icon:uploadRole.url})).status,201);
 assert.equal((await patch(target,uploader,{welcomeChannelId:text.id,joinMessageIcon:file.url,joinMessageIconCrop:{zoom:1.5}})).status,200);assert.equal((await join(target,successor)).status,200);
 assert.equal((await api('/api/servers/'+target.id+'/transfer',uploader.cookie,{userId:successor.id})).status,200);assert.equal((await api('/api/account',uploader.cookie,{confirmUsername:uploader.username,password:PASSWORD},'DELETE')).status,200);
 assert.equal(instance.db.prepare('SELECT ownerRoleIcon FROM servers WHERE id=?').get(target.id).ownerRoleIcon,'crown');
 assert.equal(instance.db.prepare("SELECT icon FROM server_roles WHERE serverId=? AND name='Manager'").get(target.id).icon,'shield');
 const saved=instance.db.prepare('SELECT joinMessageIcon,joinMessageIconCrop FROM servers WHERE id=?').get(target.id);assert.equal(saved.joinMessageIcon,'nexus');assert.equal(saved.joinMessageIconCrop,'{}');const event=instance.db.prepare("SELECT systemData FROM messages WHERE conversationId=? AND systemKind='member-joined'").get(text.id);assert.equal(JSON.parse(event.systemData).icon,'nexus');assert.equal(instance.db.prepare('SELECT 1 FROM files WHERE id=?').get(file.id),undefined);assert.equal(instance.db.prepare('PRAGMA foreign_key_check').all().length,0);
});

test('owner and regular role uploads survive cleanup, respect membership and recover from missing storage', async () => {
  const target = await createSpace(owner, 'Role artwork');
  assert.equal((await join(target,member)).status,200);
  const route = '/api/servers/' + target.id;
  const get = async (file,account) => {
    const response = await fetch(base + file.url, { headers:{ Cookie: account.cookie } });
    await response.arrayBuffer();
    return response;
  };
  const icon = await upload(owner,target,'role'), regular = await upload(owner,target,'role');
  assert.equal((await get(icon,member)).status,404);
  assert.equal((await api(route+'/owner-role',owner.cookie,{icon:icon.url},'PATCH')).status,200);
  assert.equal((await api(route+'/roles',owner.cookie,{name:'Helper',icon:regular.url})).status,201);
  const expired = () => orphanedUploads(instance.db,'9999-12-31T23:59:59.999Z').map(item=>item.id);
  for (const file of [icon,regular]) {
    assert.ok(!expired().includes(file.id));
    const visible = await get(file,member);
    assert.equal(visible.status,200);
    assert.equal(visible.headers.get('content-type'),'image/png');
    assert.equal((await get(file,outsider)).status,404);
  }
  assert.equal((await api('/api/servers/'+space.id+'/owner-role',owner.cookie,{icon:icon.url},'PATCH')).status,400);
  fs.unlinkSync(path.join(directory,'uploads',icon.id));
  const missing = await get(icon,member);
  assert.equal(missing.status,404);
  assert.equal((await api(icon.url+'?info=1',member.cookie)).status,404);
  assert.match(missing.headers.get('cache-control'),/no-store/);
  assert.equal(instance.db.prepare('SELECT ownerRoleIcon FROM servers WHERE id=?').get(target.id).ownerRoleIcon,icon.url);
  instance.db.prepare('DELETE FROM files WHERE id=?').run(icon.id);
  const saved = (await api('/api/bootstrap',member.cookie)).data.servers.find(s=>s.id===target.id);
  assert.equal(saved.ownerRoleIcon,'crown');
  assert.equal(saved.roles.find(role=>role.name==='Helper').icon,regular.url);
  assert.equal((await api(route+'/owner-role',owner.cookie,{name:'Founder'},'PATCH')).status,200);
  assert.equal(instance.db.prepare('SELECT ownerRoleIcon FROM servers WHERE id=?').get(target.id).ownerRoleIcon,'crown');
  assert.equal((await api(route+'/roles/'+saved.roles.find(role=>role.name==='Helper').id,owner.cookie,{icon:'shield'},'PATCH')).status,200);
  assert.ok(expired().includes(regular.id));
});
