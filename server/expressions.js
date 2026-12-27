'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { transaction } = require('./database');

// Server media stays original. These caps bound storage and picker payloads.
const EXPRESSION_LIMITS = Object.freeze({ emojiCount:500, stickerCount:200, emojiBytes:8*1024**2, stickerBytes:32*1024**2, nameLength:32, stickersPerMessage:4, mutationsPerMinute:30, cleanupBatch:128 });
const EXPRESSION_ID = /^x_[a-f0-9-]{36}$/;
const EMOJI_TOKEN = /<:([a-z0-9_]{2,32}):(x_[a-f0-9-]{36})>/g;
// The display name is supplied by the composer. The validated ID identifies the emoji.
const canonicalEmojiText = value => String(value||'').replace(EMOJI_TOKEN,'<:$2>');
const customEmojiIds = value => [...String(value||'').matchAll(EMOJI_TOKEN)].map(match=>match[2]);
const reactionId = value => typeof value==='string' && value.startsWith('custom:') && EXPRESSION_ID.test(value.slice(7)) ? value.slice(7) : '';

function installExpressions(app, ctx) {
  const { db,config,auth,member,permission,HttpError,id,now,limit,serverUsers,updateWorkspace,audit } = ctx;
  const select = `SELECT e.*,f.mime,f.size FROM server_expressions e JOIN files f ON f.id=e.fileId`;
  const publicExpression = row => ({id:row.id,serverId:row.serverId,name:row.name,kind:row.kind,url:`/files/${row.fileId}`,fileId:row.fileId,type:row.mime,size:row.size,retired:Boolean(row.deletedAt)});
  function forServer(serverId) { return db.prepare(select+' WHERE e.serverId=? AND e.deletedAt IS NULL ORDER BY e.kind,e.name,e.id').all(serverId).map(publicExpression); }
  function find(expressionId,serverId,includeRetired=false) {
    if(!EXPRESSION_ID.test(String(expressionId)) || !serverId)return null;
    return db.prepare(select+' WHERE e.id=? AND e.serverId=?'+(includeRetired?'':' AND e.deletedAt IS NULL')).get(expressionId,serverId);
  }
  function forUser(expressionId,userId,includeRetired=false) {
    if(typeof expressionId!=='string'||!EXPRESSION_ID.test(expressionId)||!userId)return null;
    return db.prepare(select+' JOIN members member ON member.serverId=e.serverId AND member.userId=? WHERE e.id=?'+(includeRetired?'':' AND e.deletedAt IS NULL')).get(userId,expressionId);
  }
  function validateText(value,userId,existingMessageId) {
    const currentIds=customEmojiIds(value),ids=[...new Set(currentIds)];
    const previousIds=existingMessageId?customEmojiIds(db.prepare('SELECT text FROM messages WHERE id=?').get(existingMessageId)?.text):[];
    for(const expressionId of ids){
      const expression=forUser(expressionId,userId);
      const retained=existingMessageId&&currentIds.filter(id=>id===expressionId).length<=previousIds.filter(id=>id===expressionId).length&&db.prepare("SELECT 1 FROM message_expressions m JOIN server_expressions e ON e.id=m.expressionId WHERE m.messageId=? AND m.expressionId=? AND e.kind='emoji'").get(existingMessageId,expressionId);
      if((!expression||expression.kind!=='emoji')&&!retained)throw new HttpError(400,'Choose an emoji from a server you belong to.');
    }
    return ids;
  }
  function stickers(values,userId) {
    if(!Array.isArray(values)||values.length>EXPRESSION_LIMITS.stickersPerMessage||new Set(values).size!==values.length)throw new HttpError(400,'Choose up to four different stickers.');
    return values.map(expressionId=>{
      const expression=forUser(expressionId,userId);
      if(!expression||expression.kind!=='sticker')throw new HttpError(400,'Choose a sticker from a server you belong to.');
      return {id:expression.fileId,expressionId:expression.id,kind:'sticker',name:expression.name,type:expression.mime,size:expression.size,url:`/files/${expression.fileId}`};
    });
  }
  function record(messageId,emojiIds,attachments) {
    db.prepare('DELETE FROM message_expressions WHERE messageId=?').run(messageId);
    for(const expressionId of new Set([...emojiIds,...attachments.map(file=>file.expressionId).filter(Boolean)]))db.prepare('INSERT INTO message_expressions VALUES (?,?)').run(messageId,expressionId);
  }
  function forMessages(messageIds,viewerId) {
    const byMessage=new Map(),ids=JSON.stringify(messageIds);
    const rows=db.prepare(`SELECT refs.messageId,e.*,f.mime,f.size FROM (
      SELECT messageId,expressionId FROM message_expressions WHERE messageId IN (SELECT value FROM json_each(?))
      UNION SELECT messageId,substr(emoji,8) FROM reactions WHERE messageId IN (SELECT value FROM json_each(?)) AND emoji LIKE 'custom:%'
    ) refs JOIN server_expressions e ON e.id=refs.expressionId JOIN files f ON f.id=e.fileId`).all(ids,ids);
    const memberships=new Set(rows.length&&viewerId?db.prepare('SELECT serverId FROM members WHERE userId=?').all(viewerId).map(row=>row.serverId):[]);
    for(const row of rows){if(!byMessage.has(row.messageId))byMessage.set(row.messageId,[]);const item=publicExpression(row);if(viewerId&&!memberships.has(row.serverId))item.url+='?message='+encodeURIComponent(row.messageId);byMessage.get(row.messageId).push(item);}
    return byMessage;
  }
  function validReaction(value,userId,includeRetired=false) {const expression=forUser(reactionId(value),userId,includeRetired);return expression?.kind==='emoji';}
  function knownReaction(value,messageId) {const expressionId=reactionId(value);return Boolean(expressionId&&db.prepare("SELECT 1 FROM reactions WHERE messageId=? AND emoji=?").get(messageId,value));}
  function statusEmoji(value,userId){if(typeof value!=='string')throw new HttpError(400,'Choose a valid status emoji.');if(!value)return '';if(require('./status-emoji').nativeStatusEmoji(value))return value;const expression=forUser(reactionId(value),userId);if(expression?.kind!=='emoji')throw new HttpError(400,'Choose an emoji from a server you belong to.');return value;}
  function managed(req) {member(req.params.id,req.userId);permission(req.params.id,req.userId,'manageServer');limit('expressions:'+req.userId,EXPRESSION_LIMITS.mutationsPerMinute);}
  function name(value) {const result=typeof value==='string'?value.trim().toLowerCase():'';if(!/^[a-z0-9_]{2,32}$/.test(result))throw new HttpError(400,'Use 2–32 letters, numbers or underscores for the name.');return result;}
  app.get('/api/servers/:id/expressions',{ onRequest: auth },(req,res)=>{member(req.params.id,req.userId);res.send({expressions:forServer(req.params.id),limits:EXPRESSION_LIMITS});});
  app.post('/api/servers/:id/expressions',{ onRequest: auth },(req,res)=>{
    managed(req);const kind=req.body.kind,expressionName=name(req.body.name);
    if(!['emoji','sticker'].includes(kind))throw new HttpError(400,'Choose emoji or sticker.');
    const file=db.prepare("SELECT * FROM files WHERE id=? AND ownerId=? AND serverId=? AND purpose='expression' AND conversationId IS NULL").get(String(req.body.fileId),req.userId,req.params.id);
    if(!file || file.size>EXPRESSION_LIMITS[kind+'Bytes'])throw new HttpError(400,'Choose an image up to '+Math.round(EXPRESSION_LIMITS[kind+'Bytes']/1024**2)+' MB.');
    const expressionId=id('x');
    transaction(db,()=>{
      if(db.prepare('SELECT 1 FROM server_expressions WHERE fileId=?').get(file.id))throw new HttpError(409,'This upload is already in use.');
      const count=db.prepare('SELECT count(*) AS n FROM server_expressions WHERE serverId=? AND kind=? AND deletedAt IS NULL').get(req.params.id,kind).n;
      if(count>=EXPRESSION_LIMITS[kind+'Count'])throw new HttpError(400,'This server has reached its '+kind+' limit.');
      if(db.prepare('SELECT 1 FROM server_expressions WHERE serverId=? AND kind=? AND name=? AND deletedAt IS NULL').get(req.params.id,kind,expressionName))throw new HttpError(409,'This name is already in use.');
      db.prepare('INSERT INTO server_expressions(id,serverId,fileId,name,kind,creatorId,createdAt) VALUES (?,?,?,?,?,?,?)').run(expressionId,req.params.id,file.id,expressionName,kind,req.userId,now());
      db.prepare('UPDATE files SET ownerId=(SELECT ownerId FROM servers WHERE id=?) WHERE id=?').run(req.params.id,file.id);
    });
    audit?.(req.params.id,req.userId,'expression.created',expressionId,'',{targetName:expressionName});
    updateWorkspace(serverUsers(req.params.id));res.status(201).send({expression:publicExpression(find(expressionId,req.params.id))});
  });
  app.patch('/api/servers/:id/expressions/:expressionId',{ onRequest: auth },(req,res)=>{
    managed(req);const expression=find(req.params.expressionId,req.params.id),expressionName=name(req.body.name);
    if(!expression)throw new HttpError(404,'Emoji or sticker not found.');
    if(db.prepare('SELECT 1 FROM server_expressions WHERE serverId=? AND kind=? AND name=? AND id<>? AND deletedAt IS NULL').get(req.params.id,expression.kind,expressionName,expression.id))throw new HttpError(409,'This name is already in use.');
    db.prepare('UPDATE server_expressions SET name=? WHERE id=?').run(expressionName,expression.id);
    audit?.(req.params.id,req.userId,'expression.updated',expression.id,'',{targetName:expressionName,changes:[{label:'Name',before:expression.name,after:expressionName}]});
    updateWorkspace(serverUsers(req.params.id));res.send({expression:publicExpression(find(expression.id,req.params.id))});
  });
  app.delete('/api/servers/:id/expressions/:expressionId',{ onRequest: auth },(req,res)=>{
    managed(req);const expression=find(req.params.expressionId,req.params.id);
    if(!expression)throw new HttpError(404,'Emoji or sticker not found.');
    // Existing messages and reactions keep their artwork; deleted media cannot be reused.
    db.prepare('UPDATE server_expressions SET deletedAt=? WHERE id=?').run(now(),expression.id);
    audit?.(req.params.id,req.userId,'expression.deleted',expression.id,'',{targetName:expression.name});
    updateWorkspace(serverUsers(req.params.id));res.send({ok:true});
  });
  function prune() {
    const retired=db.prepare(`SELECT e.id,e.fileId,f.diskName FROM server_expressions e JOIN files f ON f.id=e.fileId WHERE e.deletedAt IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM message_expressions m WHERE m.expressionId=e.id)
      AND NOT EXISTS (SELECT 1 FROM reactions r WHERE r.emoji LIKE 'custom:%' AND r.emoji='custom:'||e.id) LIMIT ?`).all(EXPRESSION_LIMITS.cleanupBatch);
    for(const expression of retired){db.prepare('DELETE FROM files WHERE id=?').run(expression.fileId);fs.promises.rm(path.join(config.uploadPath,expression.diskName),{force:true}).catch(()=>{});}
  }
  return {forServer,forMessages,validateText,stickers,record,validReaction,knownReaction,statusEmoji,prune};
}
module.exports={EXPRESSION_LIMITS,canonicalEmojiText,customEmojiIds,reactionId,installExpressions};
