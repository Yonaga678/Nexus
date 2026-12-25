'use strict';

// Contact history contains identities and a timestamp, never deleted messages.
const DM_CONTACT_LIMITS = Object.freeze({ cursorLength: 256, userIdLength: 80, timestampLength: 40 });
function installDMContacts(app, { db, config, auth, HttpError, publicUser }) {
  const record = db.prepare(`INSERT INTO dm_contacts (userId,peerId,lastInteractionAt)
    SELECT own.userId,peer.userId,? FROM participants own
    JOIN participants peer ON peer.conversationId=own.conversationId AND peer.userId<>own.userId
    JOIN conversations dm ON dm.id=own.conversationId WHERE dm.id=?
    ON CONFLICT(userId,peerId) DO UPDATE SET lastInteractionAt=max(dm_contacts.lastInteractionAt,excluded.lastInteractionAt)`);
  const page = db.prepare(`SELECT users.*,contacts.lastInteractionAt AS contactAt
    FROM dm_contacts contacts JOIN users ON users.id=contacts.peerId
    WHERE contacts.userId=@owner AND users.id<>@owner
      AND NOT EXISTS (SELECT 1 FROM blocks WHERE (ownerId=@owner AND targetId=users.id) OR (ownerId=users.id AND targetId=@owner))
      AND (@at='' OR contacts.lastInteractionAt<@at OR (contacts.lastInteractionAt=@at AND contacts.peerId>@peer))
    ORDER BY contacts.lastInteractionAt DESC,contacts.peerId ASC LIMIT @limit`);
  app.get('/api/dms/contacts', { onRequest: auth }, (req, res) => {
    let cursor = { at: '', peer: '' };
    if (req.query.cursor !== undefined) {
      const raw = req.query.cursor;
      if (typeof raw !== 'string' || !new RegExp(`^[A-Za-z0-9_-]{1,${DM_CONTACT_LIMITS.cursorLength}}$`).test(raw)) throw new HttpError(400, 'Invalid contact page.');
      try {
        cursor = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
        if (!cursor || typeof cursor.at !== 'string' || !cursor.at || cursor.at.length > DM_CONTACT_LIMITS.timestampLength || !Number.isFinite(Date.parse(cursor.at)) || typeof cursor.peer !== 'string' || !cursor.peer || cursor.peer.length > DM_CONTACT_LIMITS.userIdLength) throw new Error('Invalid cursor.');
      } catch { throw new HttpError(400, 'Invalid contact page.'); }
    }
    const rows = page.all({owner:req.userId,at:cursor.at,peer:cursor.peer,limit:config.dmContactsPageSize+1});
    const hasMore = rows.length > config.dmContactsPageSize;
    if (hasMore) rows.pop();
    const last = rows.at(-1);
    res.send({users:rows.map(publicUser),nextCursor:hasMore?Buffer.from(JSON.stringify({at:last.contactAt,peer:last.id})).toString('base64url'):null});
  });
  return { record(conversationId, at) { record.run(at, conversationId); } };
}
module.exports = { installDMContacts, DM_CONTACT_LIMITS };
