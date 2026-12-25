'use strict';

// Read-only people lists are bounded independently from reaction mutations.
const REACTION_CONFIG=Object.freeze({pageSize:30,maximumOffset:1000000,maximumEmojiLength:24,readsPerMinute:120});
const EMOJI=/^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[\uFE0F\u200D\u20E3\u{1F3FB}-\u{1F3FF}]|[0-9#*])+$/u;
const validEmoji=value=>typeof value==='string'&&value.length<=REACTION_CONFIG.maximumEmojiLength&&EMOJI.test(value);

function installReactions(app,ctx) {
  const {auth,HttpError,db,limit,messageFor,access,permission,getUser,broadcastMessage,hydratedMessage,expressions}=ctx;
  app.get('/api/messages/:id/reactions',{ onRequest: auth },(req,res)=>{
    const message=messageFor(req.params.id,req.userId),emoji=req.query.emoji,offset=Number(req.query.offset??0);
    const conversation=access(message.conversationId,req.userId);
    if(!(validEmoji(emoji)||expressions?.knownReaction(emoji,message.id))||!Number.isSafeInteger(offset)||offset<0||offset>REACTION_CONFIG.maximumOffset)throw new HttpError(400,'Choose a valid reaction and page.');
    limit('reaction-people:'+req.userId,REACTION_CONFIG.readsPerMinute);
    const where=`r.messageId=? AND r.emoji=? AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.ownerId=? AND b.targetId=r.userId) OR (b.targetId=? AND b.ownerId=r.userId))`,args=[message.id,emoji,req.userId,req.userId];
    const total=db.prepare('SELECT count(*) AS n FROM reactions r WHERE '+where).get(...args).n;
    const rows=db.prepare('SELECT r.userId FROM reactions r JOIN users u ON u.id=r.userId WHERE '+where+' ORDER BY u.displayName COLLATE NOCASE,u.username COLLATE NOCASE,r.userId LIMIT ? OFFSET ?').all(...args,REACTION_CONFIG.pageSize,offset);
    res.header('Cache-Control','no-store').send({emoji,total,users:rows.map(row=>getUser(row.userId)),offset,pageSize:REACTION_CONFIG.pageSize,hasMore:offset+rows.length<total});
  });
  app.post('/api/messages/:id/reactions',{ onRequest: auth },(req,res)=>{
    const message=messageFor(req.params.id,req.userId),conversation=access(message.conversationId,req.userId);
    if(conversation.serverId)permission(conversation.serverId,req.userId,'addReactions');
    const emoji=req.body.emoji;if(!(validEmoji(emoji)||expressions?.validReaction(emoji,req.userId)||expressions?.knownReaction(emoji,message.id)))throw new HttpError(400,'Choose a supported reaction.');
    const existing=db.prepare('SELECT 1 FROM reactions WHERE messageId=? AND userId=? AND emoji=?').get(message.id,req.userId,emoji);
    if(existing)db.prepare('DELETE FROM reactions WHERE messageId=? AND userId=? AND emoji=?').run(message.id,req.userId,emoji);
    else {if(!validEmoji(emoji)&&!expressions.validReaction(emoji,req.userId))throw new HttpError(400,'This emoji is no longer available.');db.prepare('INSERT INTO reactions VALUES (?,?,?)').run(message.id,req.userId,emoji);}
    broadcastMessage(message.id);res.send({message:hydratedMessage(message,req.userId)});
  });
}
module.exports={installReactions,REACTION_CONFIG,validEmoji};
