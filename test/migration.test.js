'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openDatabase } = require('../server/database');

test('schema fifteen gains community customization without changing existing accounts, messages or preferences',t=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-v15-community-')),filename=path.join(directory,'nexus.sqlite');t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
 const initial=openDatabase(filename),created='2026-10-01T00:00:00.000Z';
 initial.prepare('INSERT INTO users(id,username,displayName,passwordHash,customStatus,createdAt) VALUES (?,?,?,?,?,?)').run('u_community_keep','community_keep','Retained owner','existing-community-hash','Still here',created);
 initial.prepare('INSERT INTO servers(id,name,ownerId,invite,createdAt,rules) VALUES (?,?,?,?,?,?)').run('s_community_keep','Retained server','u_community_keep','retained-invite',created,'# Existing rules\nBe kind.');
 initial.prepare('INSERT INTO members VALUES (?,?,?,?)').run('s_community_keep','u_community_keep','owner',created);
 initial.prepare('INSERT INTO channels(id,serverId,name) VALUES (?,?,?)').run('c_community_keep','s_community_keep','general');
 initial.prepare('INSERT INTO messages(id,conversationId,authorId,text,createdAt) VALUES (?,?,?,?,?)').run('m_community_keep','c_community_keep','u_community_keep','**Saved message** #general',created);
 initial.prepare('INSERT INTO user_preferences VALUES (?,?,?,?)').run('u_community_keep','{"palette":"ocean","motion":false}',7,created);
 const addedServer=['joinMessageIconCrop','joinMessageIcon','welcomeChannelId','joinMessage','ownerRoleName','ownerRoleColor','ownerRoleIcon','ownerRoleIconCrop'];
 initial.exec('DROP INDEX welcome_icon_reference; DROP TABLE server_join_receipts; DROP TABLE welcome_posts;');for(const name of addedServer)initial.exec('ALTER TABLE servers DROP COLUMN '+name);for(const name of ['systemKind','systemData'])initial.exec('ALTER TABLE messages DROP COLUMN '+name);initial.exec('PRAGMA user_version=15;');
 const before={user:initial.prepare('SELECT * FROM users').get(),server:{...initial.prepare('SELECT * FROM servers').get()},message:{...initial.prepare('SELECT * FROM messages').get()},preferences:initial.prepare('SELECT * FROM user_preferences').get()};initial.close();
 const upgraded=openDatabase(filename);assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version,18);assert.deepEqual(upgraded.prepare('SELECT * FROM users').get(),before.user);assert.deepEqual(upgraded.prepare('SELECT * FROM user_preferences').get(),before.preferences);
 const server={...upgraded.prepare('SELECT * FROM servers').get()},message={...upgraded.prepare('SELECT * FROM messages').get()};assert.equal(server.welcomeChannelId,'');assert.equal(server.ownerRoleName,'Server owner');assert.equal(message.systemKind,'');for(const name of addedServer)delete server[name];delete message.systemKind;delete message.systemData;assert.deepEqual(server,before.server);assert.deepEqual(message,before.message);
 upgraded.prepare('UPDATE servers SET ownerRoleName=?,welcomeChannelId=?').run('Founder','c_community_keep');upgraded.close();const reopened=openDatabase(filename);assert.equal(reopened.prepare('SELECT ownerRoleName FROM servers').get().ownerRoleName,'Founder');assert.equal(reopened.prepare('SELECT welcomeChannelId FROM servers').get().welcomeChannelId,'c_community_keep');assert.equal(reopened.prepare('SELECT count(*) AS n FROM messages').get().n,1);assert.equal(reopened.prepare('PRAGMA foreign_key_check').all().length,0);reopened.close();
});

test('schema ten recovery addresses, code hashes and outstanding proofs survive the additive host-recovery migration',t=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-v10-recovery-')),filename=path.join(directory,'nexus.sqlite');t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
 const initial=openDatabase(filename),created='2026-10-01T00:00:00.000Z';
 initial.prepare('INSERT INTO users (id,username,displayName,passwordHash,createdAt) VALUES (?,?,?,?,?)').run('u_recovery_keep','recovery_keep','Retained recovery','existing-hash-fixture',created);
 initial.prepare('INSERT INTO account_security VALUES (?,?,?,?,?,?)').run('u_recovery_keep','verified@example.test',1000,'pending@example.test',2000,3000);
 initial.prepare('INSERT INTO account_tokens VALUES (?,?,?,?,?,?)').run('a'.repeat(64),'u_recovery_keep','reset','verified@example.test',2000,9999999999999);
 initial.prepare('INSERT INTO recovery_codes VALUES (?,?,?)').run('b'.repeat(64),'u_recovery_keep',2000);
 const before={security:initial.prepare('SELECT * FROM account_security').all(),tokens:initial.prepare('SELECT * FROM account_tokens').all(),codes:initial.prepare('SELECT * FROM recovery_codes').all()};
 initial.exec('DROP TABLE support_recovery_tokens; PRAGMA user_version=10');initial.close();
 const upgraded=openDatabase(filename);
 try{assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version,18);assert.deepEqual(upgraded.prepare('SELECT * FROM account_security').all(),before.security);assert.deepEqual(upgraded.prepare('SELECT * FROM account_tokens').all(),before.tokens);assert.deepEqual(upgraded.prepare('SELECT * FROM recovery_codes').all(),before.codes);assert.equal(upgraded.prepare('SELECT COUNT(*) AS count FROM support_recovery_tokens').get().count,0);assert.equal(upgraded.prepare('SELECT passwordHash FROM users WHERE id=?').get('u_recovery_keep').passwordHash,'existing-hash-fixture');}
 finally{upgraded.close();}
});

// Version-one columns match the previous release. Every record is disposable.
const LEGACY_SCHEMA = `
  PRAGMA user_version = 1;
  CREATE TABLE users (
    id TEXT PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    displayName TEXT NOT NULL, passwordHash TEXT NOT NULL,
    avatar TEXT NOT NULL DEFAULT '', banner TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '', pronouns TEXT NOT NULL DEFAULT '',
    accent TEXT NOT NULL DEFAULT '#f37970', status TEXT NOT NULL DEFAULT 'online', createdAt TEXT NOT NULL
  );
  CREATE TABLE servers (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
    icon TEXT NOT NULL DEFAULT '', accent TEXT NOT NULL DEFAULT '#f37970',
    ownerId TEXT NOT NULL REFERENCES users(id), invite TEXT NOT NULL UNIQUE, createdAt TEXT NOT NULL
  );
  CREATE TABLE files (
    id TEXT PRIMARY KEY, ownerId TEXT NOT NULL REFERENCES users(id),
    conversationId TEXT, purpose TEXT NOT NULL, name TEXT NOT NULL,
    mime TEXT NOT NULL, size INTEGER NOT NULL, diskName TEXT NOT NULL, createdAt TEXT NOT NULL
  );
  INSERT INTO users (id, username, displayName, passwordHash, createdAt)
    VALUES ('u_legacy', 'existing_user', 'Existing user', 'test-only-hash', '2026-01-01');
  INSERT INTO servers (id, name, ownerId, invite, createdAt)
    VALUES ('s_legacy', 'Existing server', 'u_legacy', 'existing-invitation', '2026-01-01');
  INSERT INTO files VALUES ('f_legacy', 'u_legacy', NULL, 'profile', 'existing.gif', 'image/gif', 100, 'f_legacy', '2026-01-01');
`;
test('upgrading a version-one database preserves accounts, servers, invitations and existing uploads', t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-migration-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const filename = path.join(folder, 'nexus.sqlite');
  const legacy = new DatabaseSync(filename); legacy.exec(LEGACY_SCHEMA); legacy.close();
  const db = openDatabase(filename);
  assert.equal(db.prepare('SELECT username FROM users').get().username, 'existing_user');
  const server = db.prepare('SELECT * FROM servers').get();
  assert.equal(server.name, 'Existing server'); assert.equal(server.invite, 'existing-invitation'); assert.equal(server.banner, '');
  const file = db.prepare('SELECT * FROM files').get();
  assert.equal(file.name, 'existing.gif'); assert.equal(file.purpose, 'profile'); assert.equal(file.serverId, null);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 18); db.close();
  const reopened = openDatabase(filename);
  assert.equal(reopened.prepare('SELECT count(*) AS count FROM users').get().count, 1);
  assert.equal(reopened.prepare('SELECT count(*) AS count FROM files').get().count, 1); reopened.close();
});


test('version-five permission migration preserves role grants once and keeps later invitation edits', t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-permission-migration-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const filename = path.join(folder, 'nexus.sqlite');
  const fixture = openDatabase(filename);
  fixture.exec(`
    INSERT INTO users (id,username,displayName,passwordHash,createdAt) VALUES ('u_owner','previous_owner','Previous owner','test-only','2026-01-01');
    INSERT INTO servers (id,name,ownerId,invite,createdAt) VALUES ('s_existing','Previous server','u_owner','existing-invite','2026-01-01');
    INSERT INTO server_roles (id,serverId,name,color,permissions) VALUES ('r_inviter','s_existing','Inviter','#ffffff','["inviteMembers","manageMessages"]');
    INSERT INTO channels (id,serverId,name) VALUES ('c_existing','s_existing','existing');
    INSERT INTO messages (id,conversationId,authorId,text,createdAt) VALUES ('m_existing','c_existing','u_owner','Keep this history','2026-01-01');
    DELETE FROM app_settings WHERE key='permissionsV6';
    ALTER TABLE servers DROP COLUMN defaultPermissions;
    ALTER TABLE server_roles DROP COLUMN deniedPermissions;
    ALTER TABLE channels DROP COLUMN cover;
    ALTER TABLE messages DROP COLUMN acceptedReplyId;
    PRAGMA user_version = 5;
  `);
  fixture.close();
  const upgraded = openDatabase(filename);
  assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version, 18);
  assert.equal(upgraded.prepare('SELECT text FROM messages').get().text, 'Keep this history');
  const role = upgraded.prepare('SELECT * FROM server_roles').get();
  assert.deepEqual(JSON.parse(role.permissions), ['inviteMembers','manageMessages','manageInvites']);
  assert.deepEqual(JSON.parse(role.deniedPermissions), []);
  assert.deepEqual(JSON.parse(upgraded.prepare('SELECT defaultPermissions FROM servers').get().defaultPermissions), {});
  assert.equal(upgraded.prepare('SELECT cover FROM channels').get().cover, '');
  upgraded.prepare('UPDATE server_roles SET permissions=?,deniedPermissions=? WHERE id=?').run('["inviteMembers"]','["manageInvites"]',role.id);
  upgraded.close();
  const reopened = openDatabase(filename);
  const edited = reopened.prepare('SELECT * FROM server_roles').get();
  assert.deepEqual(JSON.parse(edited.permissions), ['inviteMembers']);
  assert.deepEqual(JSON.parse(edited.deniedPermissions), ['manageInvites']);
  assert.equal(reopened.prepare('SELECT invite FROM servers').get().invite, 'existing-invite');
  reopened.close();
});


test('version-six upgrade keeps pins, roles and messages while adding account preferences and pin receipts',t=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-sync-migration-'));t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));const filename=path.join(folder,'nexus.sqlite');
  const fixture=openDatabase(filename);fixture.exec(`
    INSERT INTO users (id,username,displayName,passwordHash,createdAt) VALUES ('u_previous','previous_account','Previous account','test-only','2026-01-01');
    INSERT INTO conversations VALUES ('d_previous','previous-pair','2026-01-01');
    INSERT INTO participants VALUES ('d_previous','u_previous');
    INSERT INTO messages (id,conversationId,authorId,text,pinned,createdAt) VALUES ('m_pinned','d_previous','u_previous','Keep this pinned message',1,'2026-01-01');
    DROP INDEX message_pins;
    ALTER TABLE messages DROP COLUMN pinRevision;
    DROP TABLE user_preferences; DROP TABLE pin_counters; DROP TABLE pin_reads;
    PRAGMA user_version=6;
  `);fixture.close();
  const upgraded=openDatabase(filename);assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version,18);
  const message=upgraded.prepare('SELECT * FROM messages').get();assert.equal(message.text,'Keep this pinned message');assert.equal(message.pinned,1);assert.equal(message.pinRevision,0);
  upgraded.prepare('INSERT INTO user_preferences VALUES (?,?,?,?)').run('u_previous','{"palette":"rose","motion":false}',1,'2026-10-26');
  upgraded.prepare('INSERT INTO pin_counters VALUES (?,?)').run('d_previous',2);upgraded.prepare('INSERT INTO pin_reads VALUES (?,?,?)').run('d_previous','u_previous',1);upgraded.close();
  const reopened=openDatabase(filename);assert.equal(JSON.parse(reopened.prepare('SELECT preferences FROM user_preferences').get().preferences).palette,'rose');assert.equal(reopened.prepare('SELECT revision FROM pin_reads').get().revision,1);reopened.close();
});

test('version-seven type simplification preserves forum roots, replies, pins, files and new artwork settings after restart',t=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-channel-migration-'));t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));const filename=path.join(folder,'nexus.sqlite');
 const fixture=openDatabase(filename);fixture.exec(`
 INSERT INTO users (id,username,displayName,passwordHash,createdAt) VALUES ('u_v7','version_seven','Version seven','test-only','2026-01-01');
 INSERT INTO servers (id,name,ownerId,invite,createdAt) VALUES ('s_v7','Existing community','u_v7','keep-invite','2026-01-01');
 INSERT INTO members VALUES ('s_v7','u_v7','owner','2026-01-01');
 INSERT INTO channels (id,serverId,name,type,cover) VALUES ('c_qa','s_v7','help','qa','/files/f_cover'),('c_resources','s_v7','documents','resources','');
 INSERT INTO messages (id,conversationId,authorId,text,pinned,pinRevision,createdAt) VALUES ('m_root','c_qa','u_v7','Keep the question',1,3,'2026-01-01');
 INSERT INTO messages (id,conversationId,authorId,text,threadId,createdAt) VALUES ('m_reply','c_qa','u_v7','Keep its reply','m_root','2026-01-01');
 UPDATE messages SET acceptedReplyId='m_reply' WHERE id='m_root';
 INSERT INTO messages (id,conversationId,authorId,text,attachments,createdAt) VALUES ('m_doc','c_resources','u_v7','Keep the document','[{"id":"f_doc","type":"application/pdf","spoiler":true}]','2026-01-01');
 INSERT INTO files (id,ownerId,conversationId,serverId,purpose,name,mime,size,diskName,createdAt) VALUES ('f_doc','u_v7','c_resources','s_v7','attachment','notes.pdf','application/pdf',12,'keep-disk-file','2026-01-01');
 INSERT INTO server_roles (id,serverId,name,color) VALUES ('r_z','s_v7','Zebra','#ffffff'),('r_a','s_v7','Alpha','#ffffff');
 DELETE FROM app_settings WHERE key='channelTypesV8';
 ALTER TABLE users DROP COLUMN avatarCrop;ALTER TABLE users DROP COLUMN bannerCrop;
 ALTER TABLE servers DROP COLUMN iconCrop;ALTER TABLE servers DROP COLUMN bannerCrop;ALTER TABLE servers DROP COLUMN ownerRolePosition;ALTER TABLE servers DROP COLUMN ownerRoleDisplay;
 ALTER TABLE channels DROP COLUMN coverCrop;
 ALTER TABLE server_roles DROP COLUMN iconCrop;ALTER TABLE server_roles DROP COLUMN position;ALTER TABLE server_roles DROP COLUMN displayMembers;
 PRAGMA user_version=7;`);fixture.close();
 const upgraded=openDatabase(filename);assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version,18);assert.equal(upgraded.prepare('SELECT type FROM channels WHERE id=?').get('c_qa').type,'forum');assert.equal(upgraded.prepare('SELECT type FROM channels WHERE id=?').get('c_resources').type,'media');
 const topic=upgraded.prepare('SELECT * FROM messages WHERE id=?').get('m_root');assert.equal(topic.pinned,1);assert.equal(topic.pinRevision,3);assert.equal(topic.acceptedReplyId,'m_reply');assert.equal(upgraded.prepare('SELECT threadId FROM messages WHERE id=?').get('m_reply').threadId,'m_root');assert.equal(upgraded.prepare('SELECT diskName FROM files').get().diskName,'keep-disk-file');assert.equal(upgraded.prepare('SELECT cover FROM channels WHERE id=?').get('c_qa').cover,'/files/f_cover');assert.equal(JSON.parse(upgraded.prepare('SELECT attachments FROM messages WHERE id=?').get('m_doc').attachments)[0].spoiler,true);
 assert.deepEqual(upgraded.prepare('SELECT name FROM server_roles ORDER BY position').all().map(role=>role.name),['Alpha','Zebra']);
 upgraded.exec(`UPDATE server_roles SET position=10,displayMembers=1 WHERE id='r_a';UPDATE users SET avatarCrop='{"x":20,"y":80,"zoom":2}';`);upgraded.close();
 const reopened=openDatabase(filename);assert.equal(reopened.prepare('SELECT position FROM server_roles WHERE id=?').get('r_a').position,10);assert.equal(reopened.prepare('SELECT count(*) AS n FROM messages').get().n,3);assert.equal(JSON.parse(reopened.prepare('SELECT avatarCrop FROM users').get().avatarCrop).x,20);reopened.close();
});

test('version-thirteen accounts gain an empty custom status without changing their data and retain later edits on reopen',t=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-status-migration-')),filename=path.join(folder,'nexus.sqlite');t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
 const original=openDatabase(filename);
 original.prepare('INSERT INTO users (id,username,displayName,passwordHash,bio,status,createdAt) VALUES (?,?,?,?,?,?,?)').run('u_status_keep','status_keep','Kept name','existing-hash','Kept biography','dnd','2026-10-01');
 original.exec('ALTER TABLE users DROP COLUMN customStatus; PRAGMA user_version=13');
 const before=original.prepare('SELECT * FROM users WHERE id=?').get('u_status_keep');original.close();
 const upgraded=openDatabase(filename),row=upgraded.prepare('SELECT * FROM users WHERE id=?').get('u_status_keep');
 assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version,18);assert.equal(row.customStatus,'');delete row.customStatus;assert.deepEqual(row,before);
 upgraded.prepare('UPDATE users SET customStatus=? WHERE id=?').run('Kept after restart 🚀','u_status_keep');upgraded.close();
 const reopened=openDatabase(filename);assert.equal(reopened.prepare('SELECT customStatus FROM users WHERE id=?').get('u_status_keep').customStatus,'Kept after restart 🚀');reopened.close();
});

test('schema fourteen imports only retained DM exchanges once and keeps contact identities after deletion and reopen',t=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-contact-migration-')),filename=path.join(folder,'nexus.sqlite');t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
 const original=openDatabase(filename),created='2026-10-01T12:00:00.000Z';
 for(const id of ['u_contact_a','u_contact_b','u_contact_empty','u_contact_server'])original.prepare('INSERT INTO users (id,username,displayName,passwordHash,createdAt) VALUES (?,?,?,?,?)').run(id,id,id,'existing-hash',created);
 for(const [dm,peer]of [['d_kept','u_contact_b'],['d_empty','u_contact_empty']]){original.prepare('INSERT INTO conversations VALUES (?,?,?)').run(dm,'u_contact_a:'+peer,created);for(const user of ['u_contact_a',peer])original.prepare('INSERT INTO participants VALUES (?,?)').run(dm,user);}
 original.prepare('INSERT INTO messages (id,conversationId,authorId,text,createdAt) VALUES (?,?,?,?,?)').run('m_kept','d_kept','u_contact_a','Retained private text',created);
 original.prepare('INSERT INTO messages (id,conversationId,authorId,text,createdAt) VALUES (?,?,?,?,?)').run('m_server_only','c_server','u_contact_server','A server message',created);
 const accounts=original.prepare('SELECT * FROM users ORDER BY id').all();original.exec('DROP TABLE dm_contacts; PRAGMA user_version=14');original.close();
 const upgraded=openDatabase(filename);assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version,18);assert.deepEqual(upgraded.prepare('SELECT * FROM users ORDER BY id').all(),accounts);
 assert.deepEqual(upgraded.prepare('SELECT userId,peerId FROM dm_contacts ORDER BY userId').all().map(row=>({...row})),[{userId:'u_contact_a',peerId:'u_contact_b'},{userId:'u_contact_b',peerId:'u_contact_a'}]);
 upgraded.prepare('DELETE FROM messages WHERE conversationId=?').run('d_kept');upgraded.prepare('DELETE FROM conversations WHERE id=?').run('d_kept');upgraded.close();
 const reopened=openDatabase(filename);assert.equal(reopened.prepare('SELECT count(*) AS count FROM dm_contacts').get().count,2);assert.equal(reopened.prepare('SELECT count(*) AS count FROM messages WHERE conversationId=?').get('d_kept').count,0);reopened.close();
});

test('schema sixteen welcome icon upgrade preserves messages, crops and server settings across repeated opens',t=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-v16-icons-')),filename=path.join(directory,'nexus.sqlite');t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
 const old=openDatabase(filename),created='2026-10-01';old.prepare('INSERT INTO users(id,username,displayName,passwordHash,createdAt) VALUES (?,?,?,?,?)').run('u_keep','keep_owner','Keep owner','keep-hash',created);old.prepare('INSERT INTO servers(id,name,ownerId,invite,createdAt,iconCrop,joinMessage) VALUES (?,?,?,?,?,?,?)').run('s_keep','Keep community','u_keep','keep-invite',created,'{"x":20,"y":80,"zoom":2}','Hello {user}');
 old.exec('ALTER TABLE servers DROP COLUMN joinMessageIcon; ALTER TABLE servers DROP COLUMN joinMessageIconCrop; PRAGMA user_version=16');const before={...old.prepare('SELECT * FROM servers').get()};old.close();
 const upgraded=openDatabase(filename),row={...upgraded.prepare('SELECT * FROM servers').get()};assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version,18);assert.equal(row.joinMessageIcon,'nexus');delete row.joinMessageIcon;assert.equal(row.joinMessageIconCrop,'{}');delete row.joinMessageIconCrop;assert.deepEqual(row,before);upgraded.prepare('UPDATE servers SET joinMessageIcon=?').run('heart');upgraded.close();
 const reopened=openDatabase(filename);assert.equal(reopened.prepare('SELECT joinMessageIcon FROM servers').get().joinMessageIcon,'heart');assert.equal(reopened.prepare('PRAGMA foreign_key_check').all().length,0);reopened.close();
});

test('schema seventeen adds welcome crop metadata while retaining exact existing server records',t=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-v17-welcome-crop-')),filename=path.join(folder,'test.sqlite');t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));const old=openDatabase(filename);
 old.prepare('INSERT INTO users(id,username,displayName,passwordHash,createdAt) VALUES (?,?,?,?,?)').run('u_crop_keep','crop_keep','Retained member','keep-hash','2026-01-01');old.prepare('INSERT INTO servers(id,name,ownerId,invite,createdAt,joinMessageIcon) VALUES (?,?,?,?,?,?)').run('s_crop_keep','Retained server','u_crop_keep','keep-invite','2026-01-01','server');old.exec('ALTER TABLE servers DROP COLUMN joinMessageIconCrop; PRAGMA user_version=17');const before={...old.prepare('SELECT * FROM servers').get()};old.close();const updated=openDatabase(filename),row={...updated.prepare('SELECT * FROM servers').get()};assert.equal(updated.prepare('PRAGMA user_version').get().user_version,18);assert.equal(row.joinMessageIconCrop,'{}');delete row.joinMessageIconCrop;assert.deepEqual(row,before);updated.close();
});
