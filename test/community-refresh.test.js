'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { openDatabase } = require('../server/database');
const { CONFIG } = require('../server/config');
const { createCommunityInstaller } = require('../server/community-template');
const { resolvePermissions } = require('../server/permissions');
const { setupCommunity, parseArguments } = require('../scripts/setup-community');

const ROOT = path.join(__dirname,'..');
const CREATED = '2026-01-01T00:00:00.000Z';
const LEGACY = require('./fixtures/community-v2.json');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
function fixture(t,{ disk = false } = {}) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(),'nexus-community-refresh-'));
  const config = { ...CONFIG, databasePath: disk ? path.join(folder,'real database.sqlite') : ':memory:', uploadPath: path.join(folder,'original uploads'), communityTemplatePath: path.join(ROOT,'setup/community.json') };
  const db = openDatabase(config.databasePath);
  db.prepare('INSERT INTO users(id,username,displayName,passwordHash,createdAt) VALUES (?,?,?,?,?)').run('u_creator','maxultimat3','Creator','not-a-login-hash',CREATED);
  db.prepare("INSERT INTO app_settings VALUES ('creatorUserId','u_creator')").run();
  let closed = false;
  const close = () => { if (!closed) { db.close(); closed = true; } };
  t.after(() => { close(); fs.rmSync(folder,{ recursive: true, force: true }); });
  return { folder, db, config, close, importer: () => createCommunityInstaller(db,config), install: () => createCommunityInstaller(db,config).install('u_creator') };
}
function editableBundle(f) {
  const folder = path.join(f.folder,'editable setup'); fs.cpSync(path.join(ROOT,'setup'),folder,{ recursive: true });
  f.config.communityTemplatePath = path.join(folder,'community.json');
  const data = JSON.parse(fs.readFileSync(f.config.communityTemplatePath));
  return { folder, data, save: () => fs.writeFileSync(f.config.communityTemplatePath,JSON.stringify(data)) };
}
function snapshot(db) {
  return JSON.stringify(Object.fromEntries(['servers','members','server_roles','member_roles','categories','channels','messages','files','pin_counters','app_settings'].map(table => [table,db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()])));
}
function deletePreparedCommunity(db,config,serverId) {
  for(const channel of db.prepare('SELECT id FROM channels WHERE serverId=?').all(serverId)) {
    for(const table of ['messages','reads','pin_reads','pin_counters'])db.prepare(`DELETE FROM ${table} WHERE conversationId=?`).run(channel.id);
  }
  for(const file of db.prepare('SELECT diskName FROM files WHERE serverId=?').all(serverId))fs.rmSync(path.join(config.uploadPath,file.diskName),{force:true});
  db.prepare('DELETE FROM files WHERE serverId=?').run(serverId);
  db.prepare("DELETE FROM app_settings WHERE key='officialServerId' AND value=?").run(serverId);
  db.prepare('DELETE FROM servers WHERE id=?').run(serverId);
}
function legacyCommunity(f) {
  const { db, config } = f, data = LEGACY.manifest, serverId = 's_legacy';
  db.prepare('INSERT INTO servers(id,name,description,ownerId,invite,createdAt,rules,publicListing,welcomeMessage,ownerRoleDisplay) VALUES (?,?,?,?,?,?,?,?,?,1)').run(serverId,data.name,data.description,'u_creator','old-invite',CREATED,LEGACY.rules,1,data.welcomeMessage);
  db.prepare("INSERT INTO members VALUES (?,'u_creator','owner',?)").run(serverId,CREATED);
  fs.mkdirSync(config.uploadPath,{ recursive: true });
  for (const kind of ['icon','banner']) {
    const id = `f_legacy_${kind}`, bytes = fs.readFileSync(path.join(ROOT,'setup',data[kind]));
    fs.writeFileSync(path.join(config.uploadPath,id),bytes);
    db.prepare('INSERT INTO files(id,ownerId,serverId,purpose,name,mime,size,diskName,createdAt) VALUES (?,?,?,?,?,?,?,?,?)').run(id,'u_creator',serverId,'server',path.basename(data[kind]),kind === 'icon' ? 'image/png' : 'image/gif',bytes.length,id,CREATED);
    db.prepare(`UPDATE servers SET ${kind}=?,${kind}Crop=? WHERE id=?`).run(`/files/${id}`,JSON.stringify(data[`${kind}Crop`]),serverId);
  }
  data.roles.forEach((role,index) => db.prepare('INSERT INTO server_roles(id,serverId,name,color,permissions,icon,position,displayMembers) VALUES (?,?,?,?,?,?,?,?)').run(`r_${role.key}`,serverId,role.name,role.color,JSON.stringify(role.permissions),role.icon,index+1,Number(role.displayMembers)));
  data.categories.forEach((name,index) => db.prepare('INSERT INTO categories VALUES (?,?,?,?)').run(`cat_${index}`,serverId,name,index));
  data.channels.forEach((channel,index) => {
    const id = `c_legacy_${index}`;
    db.prepare('INSERT INTO channels(id,serverId,name,type,topic,category,position,icon,readOnly,private,allowedRoleIds) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(id,serverId,channel.name,channel.type,channel.topic,channel.category,index,channel.icon,Number(channel.type === 'announcement'),Number(Boolean(channel.roles?.length)),JSON.stringify((channel.roles ?? []).map(key => `r_${key}`)));
    if (channel.post) {
      db.prepare('INSERT INTO messages(id,conversationId,authorId,text,createdAt,pinned,pinRevision) VALUES (?,?,?,?,?,1,1)').run(`m_legacy_${index}`,id,'u_creator',LEGACY.posts[channel.post],CREATED);
      db.prepare('INSERT INTO pin_counters VALUES (?,1)').run(id);
    }
  });
  db.prepare("INSERT INTO app_settings VALUES ('communityTemplate:skypixel-framework',?)").run(serverId);
  db.prepare("INSERT INTO app_settings VALUES ('communityTemplate:skypixel-framework:revision','2')").run();
  db.prepare("INSERT INTO app_settings VALUES ('officialServerId',?)").run(serverId);
  return serverId;
}

test('fresh community configures all six channel types, real original gallery files, private access, stage roles and automatic welcomes',t => {
  const f = fixture(t), id = f.install(), { db } = f;
  const server = db.prepare('SELECT * FROM servers WHERE id=?').get(id), channels = db.prepare('SELECT * FROM channels WHERE serverId=? ORDER BY position').all(id), roles = db.prepare('SELECT * FROM server_roles WHERE serverId=? ORDER BY position').all(id);
  assert.equal(channels.length,19); assert.equal(roles.length,6); assert.equal(db.prepare('SELECT count(*) AS n FROM categories').get().n,5);
  assert.deepEqual(new Set(channels.map(channel => channel.type)),new Set(['text','announcement','forum','media','voice','stage']));
  const arrivals = channels.find(channel => channel.name === 'arrivals');
  assert.equal(server.welcomeChannelId,arrivals.id); assert.equal(server.joinMessageIcon,'server'); assert.match(server.joinMessage,/\{user\}.*\{server\}.*\{memberCount\}/);
  assert.equal(arrivals.private,0); assert.equal(arrivals.readOnly,1); assert.equal(arrivals.allowAttachments,0);
  assert.equal(server.defaultNotifications,'mentions'); assert.equal(server.ownerRoleName,'Founder');
  assert.equal(channels.filter(channel => channel.type === 'forum' && channel.cover.startsWith('/files/')).length,6);
  assert.equal(db.prepare("SELECT count(*) AS n FROM files WHERE purpose='channel'").get().n,1);
  const gallery = channels.find(channel => channel.type === 'media'), post = db.prepare('SELECT * FROM messages WHERE conversationId=?').get(gallery.id), attachments = JSON.parse(post.attachments);
  assert.equal(attachments.length,2);
  for (const attachment of attachments) {
    assert.equal(attachment.url,`/files/${attachment.id}`);
    const file = db.prepare('SELECT * FROM files WHERE id=?').get(attachment.id);
    assert.equal(file.purpose,'attachment'); assert.equal(file.conversationId,gallery.id); assert.equal(file.serverId,id);
    assert.deepEqual(fs.readFileSync(path.join(f.config.uploadPath,file.diskName)),fs.readFileSync(path.join(ROOT,'setup/assets',attachment.name)));
  }
  const parsed = role => ({ permissions: JSON.parse(role.permissions), deniedPermissions: JSON.parse(role.deniedPermissions) });
  const host = resolvePermissions({},[parsed(roles.find(role => role.name === 'Stage host'))]);
  assert.equal(host.speakOnStage,true); assert.equal(host.manageMessages,false); assert.equal(host.inviteMembers,false);
  for (const name of ['Tester','Contributor','Member']) {
    const permissions = resolvePermissions({},[parsed(roles.find(role => role.name === name))]);
    for (const key of ['manageServer','manageMessages','manageRoles','speakOnStage','viewAuditLog']) assert.equal(permissions[key],false);
  }
  const privateIds = channels.filter(channel => channel.private).map(channel => channel.id);
  for (const channel of channels.filter(channel => !channel.private)) for (const message of db.prepare('SELECT text FROM messages WHERE conversationId=?').all(channel.id)) {
    assert.ok(!message.text.includes('{{channel:'));
    for (const privateId of privateIds) assert.ok(!message.text.includes(privateId));
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM messages WHERE pinned=1').get().n,15);
  for (const channel of channels.filter(channel => ['voice','stage'].includes(channel.type))) assert.ok(channel.userLimit <= CONFIG.maxVoiceParticipants && channel.topic.length > 60);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
});

test('revision 2 upgrades in place, refreshes original guides and keeps history, custom fields, image crops and recognition assignments',t => {
  const f = fixture(t), { db } = f, id = legacyCommunity(f);
  db.prepare("UPDATE channels SET topic='My detailed topic',slowmodeSeconds=7 WHERE name='general'").run();
  db.prepare("UPDATE servers SET ownerRoleName='CEO',ownerRoleColor='#ff0000',iconCrop=? WHERE id=?").run('{"x":36,"y":64,"zoom":1.6}',id);
  db.prepare("UPDATE server_roles SET color='#123456',deniedPermissions='[\"shareScreen\"]' WHERE name='Tester'").run();
  db.prepare('INSERT INTO users(id,username,displayName,passwordHash,createdAt) VALUES (?,?,?,?,?)').run('u_tester','tester_person','Tester','not-a-login-hash',CREATED);
  db.prepare("INSERT INTO members VALUES (?,'u_tester','member',?)").run(id,CREATED);
  db.prepare("INSERT INTO member_roles VALUES (?,'u_tester','r_tester')").run(id);
  db.prepare("INSERT INTO messages(id,conversationId,authorId,text,createdAt) VALUES ('m_keep','c_legacy_3','u_tester','A real earlier conversation',?)").run(CREATED);
  const before = db.prepare('SELECT * FROM messages WHERE id=?').get('m_keep'), icon = db.prepare('SELECT icon,iconCrop,banner,bannerCrop FROM servers WHERE id=?').get(id);
  assert.equal(f.importer().plan('u_creator').summary.addedChannels,4);
  assert.equal(f.install(),id);
  assert.deepEqual(db.prepare('SELECT * FROM messages WHERE id=?').get('m_keep'),before);
  assert.deepEqual(db.prepare('SELECT icon,iconCrop,banner,bannerCrop FROM servers WHERE id=?').get(id),icon);
  assert.equal(db.prepare("SELECT id FROM channels WHERE name='start-here'").get().id,'c_legacy_0');
  assert.equal(db.prepare("SELECT id FROM channels WHERE name='community-guide'").get().id,'c_legacy_1');
  assert.match(db.prepare("SELECT text FROM messages WHERE id='m_legacy_0'").get().text,/Your first few minutes/);
  assert.match(db.prepare("SELECT text FROM messages WHERE id='m_legacy_1'").get().text,/Make yourself at home/);
  assert.equal(db.prepare("SELECT createdAt FROM messages WHERE id='m_legacy_1'").get().createdAt,CREATED);
  assert.equal(db.prepare("SELECT count(*) AS n FROM messages WHERE conversationId='c_legacy_1'").get().n,1);
  const general = db.prepare("SELECT * FROM channels WHERE name='general'").get(); assert.equal(general.topic,'My detailed topic'); assert.equal(general.slowmodeSeconds,7);
  const tester = db.prepare("SELECT * FROM server_roles WHERE name='Tester'").get(); assert.equal(tester.color,'#123456'); assert.equal(tester.deniedPermissions,'["shareScreen"]');
  assert.equal(db.prepare("SELECT roleId FROM member_roles WHERE userId='u_tester'").get().roleId,'r_tester');
  assert.equal(db.prepare('SELECT ownerRoleName FROM servers WHERE id=?').get(id).ownerRoleName,'CEO');
  const installed = snapshot(db), files = fs.readdirSync(f.config.uploadPath).sort();
  assert.equal(f.install(),id); assert.equal(snapshot(db),installed); assert.deepEqual(fs.readdirSync(f.config.uploadPath).sort(),files);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
});

test('future revisions preserve edited or deleted guides and renamed channels while reusing original artwork',t => {
  const f = fixture(t), bundle = editableBundle(f), id = f.install(), { db } = f;
  const general = db.prepare("SELECT * FROM channels WHERE name='general'").get(), support = db.prepare("SELECT * FROM channels WHERE name='support'").get();
  const generalPost = db.prepare('SELECT * FROM messages WHERE conversationId=?').get(general.id), supportPost = db.prepare('SELECT * FROM messages WHERE conversationId=?').get(support.id);
  db.prepare("UPDATE messages SET text='Owner customized this guide',pinned=0 WHERE id=?").run(generalPost.id);
  db.prepare("DELETE FROM messages WHERE conversationId=(SELECT id FROM channels WHERE name='ideas')").run();
  db.prepare("UPDATE channels SET name='help-desk',topic='A customized support topic' WHERE id=?").run(support.id);
  db.prepare('UPDATE pin_counters SET revision=100 WHERE conversationId=?').run(support.id);
  fs.appendFileSync(path.join(bundle.folder,'posts/support.md'),'\nA new help-guide paragraph.\n');
  bundle.data.revision = 4; bundle.save(); assert.equal(f.install(),id);
  assert.equal(db.prepare('SELECT text FROM messages WHERE id=?').get(generalPost.id).text,'Owner customized this guide');
  assert.equal(db.prepare('SELECT pinned FROM messages WHERE id=?').get(generalPost.id).pinned,0);
  assert.equal(db.prepare("SELECT count(*) AS n FROM messages WHERE conversationId=(SELECT id FROM channels WHERE name='ideas')").get().n,0);
  const refreshed = db.prepare('SELECT * FROM messages WHERE id=?').get(supportPost.id);
  assert.match(refreshed.text,/A new help-guide paragraph/); assert.equal(refreshed.pinRevision,101); assert.equal(refreshed.createdAt,supportPost.createdAt);
  assert.equal(db.prepare('SELECT name FROM channels WHERE id=?').get(support.id).name,'help-desk');
  const count = db.prepare('SELECT count(*) AS n FROM files').get().n;
  bundle.data.revision = 5; bundle.save(); f.install(); assert.equal(db.prepare('SELECT count(*) AS n FROM files').get().n,count);
  assert.equal(db.prepare('SELECT count(*) AS n FROM servers').get().n,1);
});

test('edited legacy pinned guides are retained rather than overwritten or duplicated',t => {
  const f = fixture(t); legacyCommunity(f);
  f.db.prepare("UPDATE messages SET text=text||'\nMy additional instructions.' WHERE id='m_legacy_0'").run();
  f.install(); assert.match(f.db.prepare("SELECT text FROM messages WHERE id='m_legacy_0'").get().text,/My additional instructions/);
  assert.equal(f.db.prepare("SELECT count(*) AS n FROM messages WHERE conversationId='c_legacy_0'").get().n,1);
});

test('preflight rejects escaped files, unknown references, incompatible channels and unsafe private collisions without writes',t => {
  const f = fixture(t), bundle = editableBundle(f), original = snapshot(f.db);
  bundle.data.rulesFile = '../outside.md'; fs.writeFileSync(path.join(f.folder,'outside.md'),'Outside rules.'); bundle.save(); assert.throws(f.install,/inside the setup folder/); assert.equal(snapshot(f.db),original);
  fs.symlinkSync(path.join(f.folder,'outside.md'),path.join(bundle.folder,'outside-link.md')); bundle.data.rulesFile = 'outside-link.md'; bundle.save(); assert.throws(f.install,/inside the setup folder/); assert.equal(snapshot(f.db),original);
  bundle.data.rulesFile = 'rules.md'; fs.appendFileSync(path.join(bundle.folder,'posts/support.md'),'\n{{channel:missing-channel}}'); bundle.save(); assert.throws(f.install,/Unknown channel reference/); assert.equal(snapshot(f.db),original);
  fs.copyFileSync(path.join(ROOT,'setup/posts/support.md'),path.join(bundle.folder,'posts/support.md'));
  f.db.prepare('INSERT INTO servers(id,name,ownerId,invite,createdAt) VALUES (?,?,?,?,?)').run('s_manual','Skypixel Framework','u_creator','private-collision',CREATED);
  f.db.prepare("INSERT INTO channels(id,serverId,name,type) VALUES ('c_wrong','s_manual','testing-lab','voice')").run();
  const incompatible = snapshot(f.db); assert.throws(f.install,/another type/); assert.equal(snapshot(f.db),incompatible);
  f.db.prepare("UPDATE channels SET type='forum' WHERE id='c_wrong'").run();
  // A custom public forum must never receive private staff/tester material under the same name.
  f.db.prepare("UPDATE channels SET private=1,allowedRoleIds='[\"custom-role\"]' WHERE id='c_wrong'").run();
  const unsafe = snapshot(f.db); assert.throws(f.install,/Private access/); assert.equal(snapshot(f.db),unsafe);
  assert.ok(!fs.existsSync(f.config.uploadPath));
});

test('late database failure rolls back the community and removes every newly copied upload',t => {
  const f = fixture(t), original = snapshot(f.db);
  f.db.exec("CREATE TRIGGER fail_community_post BEFORE INSERT ON messages BEGIN SELECT RAISE(ABORT,'simulated write failure'); END;");
  assert.throws(f.install,/simulated write failure/);
  assert.equal(snapshot(f.db),original); assert.deepEqual(fs.readdirSync(f.config.uploadPath),[]);
});

test('an interrupted artwork copy removes its partial file and keeps unrelated uploads',t => {
  const f=fixture(t),before=snapshot(f.db);fs.mkdirSync(f.config.uploadPath);fs.writeFileSync(path.join(f.config.uploadPath,'existing-original'),'Keep these exact original bytes.');
  t.mock.method(fs,'copyFileSync',(_source,destination)=>{fs.writeFileSync(destination,'An incomplete copy.');throw new Error('simulated copy failure');});
  assert.throws(f.install,/simulated copy failure/);assert.equal(snapshot(f.db),before);assert.deepEqual(fs.readdirSync(f.config.uploadPath),['existing-original']);assert.equal(fs.readFileSync(path.join(f.config.uploadPath,'existing-original'),'utf8'),'Keep these exact original bytes.');
});

test('real database snapshots precede writes and repeat setup makes no extra backup; dry-run leaves data untouched',t => {
  const f = fixture(t,{ disk: true }), before = snapshot(f.db); f.close();
  const preview = setupCommunity(f.config.communityTemplatePath,f.config,{ dryRun: true });
  assert.equal(preview.dryRun,true); assert.equal(preview.channels,19); assert.ok(!fs.existsSync(f.config.uploadPath));
  let inspect = new DatabaseSync(f.config.databasePath,{ readOnly: true }); assert.equal(snapshot(inspect),before); inspect.close();
  const applied = setupCommunity(f.config.communityTemplatePath,f.config);
  assert.ok(fs.existsSync(applied.backup));
  inspect = new DatabaseSync(applied.backup,{ readOnly: true }); assert.equal(snapshot(inspect),before); assert.equal(inspect.prepare('PRAGMA quick_check').get().quick_check,'ok'); inspect.close();
  if (process.platform !== 'win32') assert.equal(fs.statSync(applied.backup).mode & 0o777,0o600);
  const repeated = setupCommunity(f.config.communityTemplatePath,f.config); assert.equal(repeated.action,'unchanged'); assert.equal(repeated.serverId,applied.serverId); assert.equal(repeated.backup,'');
  assert.equal(fs.readdirSync(path.dirname(applied.backup)).length,1);
  inspect = openDatabase(f.config.databasePath); inspect.prepare('DELETE FROM files WHERE serverId=?').run(applied.serverId); inspect.prepare('DELETE FROM servers WHERE id=?').run(applied.serverId); inspect.close();
  assert.throws(() => setupCommunity(f.config.communityTemplatePath,f.config),/deliberately deleted/);
});

test('explicit recreation ignores deleted bindings and fully rebuilds a missing community without adopting another same-name server',t=>{
  const f=fixture(t),oldId=f.install(),oldChannelIds=f.db.prepare('SELECT id FROM channels WHERE serverId=?').all(oldId).map(row=>row.id);
  const oldState=f.db.prepare("SELECT value FROM app_settings WHERE key='communityTemplate:skypixel-framework:state'").get().value;
  deletePreparedCommunity(f.db,f.config,oldId);
  f.db.prepare('INSERT INTO servers(id,name,ownerId,invite,createdAt,rules) VALUES (?,?,?,?,?,?)').run('s_unrelated','Skypixel Framework','u_creator','keep-other-invite',CREATED,'Keep these unrelated rules.');
  const unrelated=f.db.prepare("SELECT * FROM servers WHERE id='s_unrelated'").get(),before=snapshot(f.db);
  assert.equal(f.importer().plan('u_creator').summary.action,'deleted');assert.equal(f.install(),oldId);assert.equal(snapshot(f.db),before);
  const preview=f.importer().plan('u_creator',{recreate:true});assert.equal(preview.summary.action,'recreate');assert.equal(preview.summary.channels,19);assert.equal(preview.summary.roles,6);assert.equal(preview.summary.addedPosts,15);assert.notEqual(preview.serverId,oldId);assert.equal(snapshot(f.db),before);
  const id=f.importer().install('u_creator',{recreate:true});assert.notEqual(id,oldId);assert.notEqual(id,'s_unrelated');
  assert.deepEqual(f.db.prepare("SELECT * FROM servers WHERE id='s_unrelated'").get(),unrelated);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM channels WHERE serverId=?').get(id).n,19);assert.equal(f.db.prepare('SELECT count(*) AS n FROM server_roles WHERE serverId=?').get(id).n,6);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM categories WHERE serverId=?').get(id).n,5);assert.equal(f.db.prepare('SELECT count(*) AS n FROM messages WHERE conversationId IN (SELECT id FROM channels WHERE serverId=?) AND pinned=1').get(id).n,15);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM files WHERE serverId=?').get(id).n,5);
  for(const channel of f.db.prepare('SELECT id FROM channels WHERE serverId=?').all(id))assert.ok(!oldChannelIds.includes(channel.id));
  assert.equal(f.db.prepare("SELECT value FROM app_settings WHERE key='officialServerId'").get().value,id);
  assert.notEqual(f.db.prepare("SELECT value FROM app_settings WHERE key='communityTemplate:skypixel-framework:state'").get().value,oldState);
  const ready=snapshot(f.db);assert.equal(f.importer().install('u_creator',{recreate:true}),id);assert.equal(snapshot(f.db),ready);assert.deepEqual(f.db.prepare('PRAGMA foreign_key_check').all(),[]);
});

test('recreate never resets an existing imported community or bypasses ownership checks',t=>{
  const f=fixture(t),id=f.install();f.db.prepare("UPDATE servers SET name='My customized community',rules='Owner rules' WHERE id=?").run(id);f.db.prepare("DELETE FROM messages WHERE conversationId=(SELECT id FROM channels WHERE serverId=? AND name='support')").run(id);f.db.prepare("UPDATE channels SET topic='Keep my topic' WHERE serverId=? AND name='general'").run(id);
  const before=snapshot(f.db);assert.equal(f.importer().plan('u_creator',{recreate:true}).summary.action,'unchanged');assert.equal(f.importer().install('u_creator',{recreate:true}),id);assert.equal(snapshot(f.db),before);
  f.db.prepare('INSERT INTO users(id,username,displayName,passwordHash,createdAt) VALUES (?,?,?,?,?)').run('u_other','another_owner','Other owner','not-a-login-hash',CREATED);f.db.prepare('UPDATE servers SET ownerId=? WHERE id=?').run('u_other',id);
  assert.throws(()=>f.importer().install('u_creator',{recreate:true}),/Only the bound creator/);
});

test('recreation can replace its own stale official binding but preserves a different official community',t=>{
  const f=fixture(t),first=f.install();deletePreparedCommunity(f.db,f.config,first);f.db.prepare("INSERT INTO app_settings VALUES ('officialServerId',?)").run(first);
  const second=f.importer().install('u_creator',{recreate:true});assert.equal(f.db.prepare("SELECT value FROM app_settings WHERE key='officialServerId'").get().value,second);
  deletePreparedCommunity(f.db,f.config,second);f.db.prepare('INSERT INTO servers(id,name,ownerId,invite,createdAt) VALUES (?,?,?,?,?)').run('s_other_official','Another official community','u_creator','other-official-invite',CREATED);f.db.prepare("INSERT INTO app_settings VALUES ('officialServerId','s_other_official')").run();
  const third=f.importer().install('u_creator',{recreate:true});assert.notEqual(third,second);assert.equal(f.db.prepare("SELECT value FROM app_settings WHERE key='officialServerId'").get().value,'s_other_official');
});

test('late recreation failure rolls back new content and retains the old deletion marker and state',t=>{
  const f=fixture(t),id=f.install();deletePreparedCommunity(f.db,f.config,id);const before=snapshot(f.db);
  f.db.exec("CREATE TRIGGER fail_recreate BEFORE INSERT ON app_settings WHEN NEW.key='communityTemplate:skypixel-framework' BEGIN SELECT RAISE(ABORT,'simulated recreation failure'); END;");
  assert.throws(()=>f.importer().install('u_creator',{recreate:true}),/simulated recreation failure/);assert.equal(snapshot(f.db),before);assert.deepEqual(fs.readdirSync(f.config.uploadPath),[]);
});

test('CLI recreation previews without writes, snapshots the deleted state, and ignores stale managed-post metadata',t=>{
  const f=fixture(t,{disk:true}),oldId=f.install();deletePreparedCommunity(f.db,f.config,oldId);f.db.prepare("UPDATE app_settings SET value='old state is deliberately unusable' WHERE key='communityTemplate:skypixel-framework:state'").run();const before=snapshot(f.db);f.close();
  const preview=setupCommunity(f.config.communityTemplatePath,f.config,{dryRun:true,recreate:true});assert.equal(preview.action,'recreate');assert.equal(preview.addedPosts,15);assert.ok(!fs.existsSync(path.join(f.folder,'community-backups')));
  let db=new DatabaseSync(f.config.databasePath,{readOnly:true});assert.equal(snapshot(db),before);db.close();
  const created=setupCommunity(f.config.communityTemplatePath,f.config,{recreate:true});assert.equal(created.action,'recreate');assert.notEqual(created.serverId,oldId);assert.ok(fs.existsSync(created.backup));
  db=new DatabaseSync(created.backup,{readOnly:true});assert.equal(snapshot(db),before);db.close();
  db=new DatabaseSync(f.config.databasePath,{readOnly:true});assert.equal(db.prepare('SELECT count(*) AS n FROM messages').get().n,15);assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);db.close();
  const repeated=setupCommunity(f.config.communityTemplatePath,f.config,{recreate:true});assert.equal(repeated.action,'unchanged');assert.equal(repeated.serverId,created.serverId);assert.equal(fs.readdirSync(path.dirname(created.backup)).length,1);
});

test('the executable shell wrapper finds its own spaced folder, loads .env and forwards dry-run and help',t => {
  const f = fixture(t,{ disk: true }); f.close();
  const installation = path.join(f.folder,'Nexus folder with spaces'); fs.mkdirSync(installation);
  fs.cpSync(path.join(ROOT,'scripts'),path.join(installation,'scripts'),{ recursive: true }); fs.cpSync(path.join(ROOT,'server'),path.join(installation,'server'),{ recursive: true }); fs.cpSync(path.join(ROOT,'setup'),path.join(installation,'setup'),{ recursive: true });
  fs.copyFileSync(path.join(ROOT,'package.json'),path.join(installation,'package.json'));
  fs.copyFileSync(path.join(ROOT,'setup-community.sh'),path.join(installation,'setup-community.sh')); fs.chmodSync(path.join(installation,'setup-community.sh'),0o755);
  fs.symlinkSync(fs.realpathSync(path.join(ROOT,'node_modules')),path.join(installation,'node_modules'),'dir');
  fs.writeFileSync(path.join(installation,'.env'),`DATABASE_PATH=${JSON.stringify(f.config.databasePath)}\nUPLOAD_PATH=${JSON.stringify(f.config.uploadPath)}\n`);
  const run = args => spawnSync(path.join(installation,'setup-community.sh'),args,{ cwd: os.tmpdir(), encoding: 'utf8', env: { ...process.env, DATABASE_PATH: '', UPLOAD_PATH: '' } });
  // Existing environment values intentionally take precedence over .env in Node; remove them here.
  const env = { ...process.env }; delete env.DATABASE_PATH; delete env.UPLOAD_PATH;
  const execute = args => spawnSync(path.join(installation,'setup-community.sh'),args,{ cwd: os.tmpdir(), encoding: 'utf8', env });
  const dryRun = execute(['--dry-run']); assert.equal(dryRun.status,0,dryRun.stderr); assert.match(dryRun.stdout,/"dryRun": true/); assert.ok(!fs.existsSync(f.config.uploadPath));
  const actual = execute([]); assert.equal(actual.status,0,actual.stderr); assert.match(actual.stdout,/19 channels/); assert.ok(fs.existsSync(f.config.uploadPath));
  const repeated = execute([]); assert.equal(repeated.status,0,repeated.stderr); assert.match(repeated.stdout,/already applied/);
  let db=openDatabase(f.config.databasePath);const oldId=db.prepare("SELECT value FROM app_settings WHERE key='communityTemplate:skypixel-framework'").get().value;deletePreparedCommunity(db,f.config,oldId);db.close();
  const recreatePreview=execute(['--dry-run']);assert.equal(recreatePreview.status,0,recreatePreview.stderr);assert.match(recreatePreview.stdout,/"action": "recreate"/);assert.equal(fs.readdirSync(path.join(f.folder,'community-backups')).length,1);
  const recreated=execute([]);assert.equal(recreated.status,0,recreated.stderr);assert.match(recreated.stdout,/A fresh community was recreated/);assert.equal(fs.readdirSync(path.join(f.folder,'community-backups')).length,2);
  db=new DatabaseSync(f.config.databasePath,{readOnly:true});const newId=db.prepare("SELECT value FROM app_settings WHERE key='communityTemplate:skypixel-framework'").get().value;assert.notEqual(newId,oldId);assert.equal(db.prepare('SELECT count(*) AS n FROM channels WHERE serverId=?').get(newId).n,19);assert.equal(db.prepare('SELECT count(*) AS n FROM messages').get().n,15);db.close();
  assert.match(execute([]).stdout,/already applied/);assert.equal(fs.readdirSync(path.join(f.folder,'community-backups')).length,2);
  const help = run(['--help']); assert.equal(help.status,0,help.stderr); assert.match(help.stdout,/Linux\/macOS/);
  assert.equal(execute(['--unknown']).status,1);
  assert.equal(parseArguments(['--dry-run','setup/community.json']).dryRun,true);
  assert.equal(parseArguments(['--recreate','--dry-run','setup/community.json']).recreate,true);
});

test('invalid input and missing creator never create a database, backup or community',t => {
  const f = fixture(t,{ disk: true }); f.close();
  assert.throws(() => setupCommunity(f.config.communityTemplatePath,{ ...f.config, databasePath: path.join(f.folder,'missing.sqlite') }),/No database was created/);
  assert.ok(!fs.existsSync(path.join(f.folder,'missing.sqlite')));
  const db = openDatabase(f.config.databasePath); db.prepare("DELETE FROM app_settings WHERE key='creatorUserId'").run(); db.close();
  const bytes = sha(fs.readFileSync(f.config.databasePath)); assert.throws(() => setupCommunity(f.config.communityTemplatePath,f.config),/Identify your creator account/);
  assert.equal(sha(fs.readFileSync(f.config.databasePath)),bytes); assert.ok(!fs.existsSync(path.join(f.folder,'community-backups')));
});
