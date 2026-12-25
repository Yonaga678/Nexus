'use strict';
const { createHash, randomBytes } = require('node:crypto');
const { transaction } = require('./database');
const { resolvePermissions } = require('./permissions');
const { readCrop } = require('./artwork');

// Automatic welcome posts are bounded independently from member-written chat.
const WELCOME_ICONS = Object.freeze(['nexus','server','hash','voice','megaphone','chat','image','mic','star','book','code','game','music','heart','flag','shield','sparkle','folder','help','grid','list','crown','people','rocket']);
const MEMBERSHIP_CONFIG = Object.freeze({ previewPerMinute: 60, joinsPerMinute: 30 });
const rulesVersion = server => createHash('sha256').update(server.id + '\n' + server.rules).digest('hex');
function installMembership(app, ctx) {
  const { db, config, auth, HttpError, limit, community, getUser, canView, hasPermission, refreshServerAccess, updateWorkspace, serverUsers, joinConversationRooms, publishMessage, enqueue, isOfficial } = ctx;
  function preview(server, userId) {
    community.checkBan(server.id,userId);
    const joined=Boolean(db.prepare('SELECT 1 FROM members WHERE serverId=? AND userId=?').get(server.id,userId));
    const channels=db.prepare('SELECT id,name,type,private FROM channels WHERE serverId=? ORDER BY position,id').all(server.id).filter(channel=>joined?canView({...channel,serverId:server.id,allowedRoleIds:db.prepare('SELECT allowedRoleIds FROM channels WHERE id=?').get(channel.id).allowedRoleIds},userId):!channel.private&&resolvePermissions(JSON.parse(server.defaultPermissions||'{}')).viewChannels);
    return { id:server.id,name:server.name,description:server.description,icon:server.icon,banner:server.banner,accent:server.accent,iconCrop:readCrop(server.iconCrop),bannerCrop:readCrop(server.bannerCrop),rules:server.rules,
      rulesVersion:rulesVersion(server),memberCount:db.prepare('SELECT count(*) AS n FROM members WHERE serverId=?').get(server.id).n,official:isOfficial(server),joined,channels:channels.map(({id,name,type})=>({id,name,type})) };
  }
  app.get('/api/servers/:id/join-preview',{ onRequest: auth },(req,res)=>{
    limit('join-preview:'+req.userId,MEMBERSHIP_CONFIG.previewPerMinute);
    const server=db.prepare('SELECT * FROM servers WHERE id=?').get(req.params.id);
    if(!server||!server.publicListing&&!db.prepare('SELECT 1 FROM members WHERE serverId=? AND userId=?').get(server.id,req.userId))throw new HttpError(404,'This server is not available.');
    res.header('Cache-Control','no-store').send({server:preview(server,req.userId)});
  });
  app.get('/api/invites/:code',{ onRequest: auth },(req,res)=>{
    limit('join-preview:'+req.userId,MEMBERSHIP_CONFIG.previewPerMinute);
    if(!/^[a-zA-Z0-9_-]{1,200}$/.test(req.params.code))throw new HttpError(404,'This invite is invalid or has been replaced.');
    const server=db.prepare('SELECT * FROM servers WHERE invite=?').get(req.params.code);
    if(!server)throw new HttpError(404,'This invite is invalid or has been replaced.');
    res.header('Cache-Control','no-store').send({server:preview(server,req.userId)});
  });
  function welcome(server,userId) {
    if(!server.welcomeChannelId)return null;
    const channel=db.prepare("SELECT * FROM channels WHERE id=? AND serverId=? AND type='text' AND private=0").get(server.welcomeChannelId,server.id);
    if(!channel||!canView(channel,userId))return null;
    const at=Date.now();
    const user=getUser(userId),count=db.prepare('SELECT count(*) AS n FROM members WHERE serverId=?').get(server.id).n;
    const text=(server.joinMessage||'Welcome {user} to {server}!').replace(/\{(user|server|memberCount)\}/g,(_,key)=>({user:'@'+user.username,server:server.name,memberCount:String(count)})[key]).slice(0,config.maxMessageLength);
    const data=JSON.stringify({userId,displayName:user.displayName,username:user.username,serverName:server.name,icon:WELCOME_ICONS.includes(server.joinMessageIcon)||server.joinMessageIcon?.startsWith('/files/')?server.joinMessageIcon:'nexus',iconCrop:readCrop(server.joinMessageIconCrop),serverIcon:server.icon,serverIconCrop:readCrop(server.iconCrop),serverAccent:server.accent});
    const id=`m_${at.toString(36).padStart(10,'0')}_${randomBytes(8).toString('hex')}`;
    db.prepare('INSERT INTO messages(id,conversationId,authorId,text,attachments,createdAt,mentions,systemKind,systemData) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(id,channel.id,userId,text,'[]',new Date(at).toISOString(),JSON.stringify([userId]),'member-joined',data);
    db.prepare('INSERT INTO welcome_posts VALUES (?,?,?) ON CONFLICT(serverId,userId) DO UPDATE SET postedAt=excluded.postedAt').run(server.id,userId,at);
    const row=db.prepare('SELECT * FROM messages WHERE id=?').get(id);enqueue(row);return row;
  }
  function join(server,userId,body={}) {
    community.checkBan(server.id,userId);
    if(db.prepare('SELECT 1 FROM members WHERE serverId=? AND userId=?').get(server.id,userId))return false;
    limit('server-join:'+userId,MEMBERSHIP_CONFIG.joinsPerMinute);
    const version=rulesVersion(server);
    if(server.rules.trim()&&(body.rulesAccepted!==true||body.rulesVersion!==version)){
      const error=new HttpError(body.rulesAccepted===true?409:400,'Read and accept the current server rules before joining.');error.publicCode='RULES_ACCEPTANCE_REQUIRED';throw error;
    }
    let message;
    transaction(db,()=>{
      db.prepare('INSERT INTO members VALUES (?,?,?,?)').run(server.id,userId,'member',new Date().toISOString());
      if(body.rulesAccepted===true)db.prepare('INSERT INTO server_join_receipts VALUES (?,?,?,?) ON CONFLICT(serverId,userId) DO UPDATE SET rulesVersion=excluded.rulesVersion,acceptedAt=excluded.acceptedAt').run(server.id,userId,version,new Date().toISOString());
      community.audit(server.id,userId,'member.joined',userId);message=welcome(server,userId);
    });
    refreshServerAccess(server.id);for(const channel of db.prepare('SELECT id FROM channels WHERE serverId=?').all(server.id))joinConversationRooms(userId,channel.id);
    updateWorkspace(serverUsers(server.id));if(message)publishMessage(message,'message:new');return true;
  }
  return {join,preview};
}
module.exports={installMembership,MEMBERSHIP_CONFIG,WELCOME_ICONS,rulesVersion};
