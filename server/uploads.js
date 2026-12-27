'use strict';
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const path = require('node:path');
const { Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { EXPRESSION_LIMITS } = require('./expressions');

// Bound raw-body memory, disk writers and periodic cleanup independently.
const UPLOAD_RUNTIME = Object.freeze({ digestEntries:8192, concurrency:16, perAccount:4, janitorBatch:128, janitorIntervalMs:60000, minimumFreeBytes:128*1024**2 });

// Inspect the container signature, never the supplied filename or Content-Type.
function isoMediaType(header) {
  if (header.length < 12 || header.subarray(4,8).toString() !== 'ftyp') return null;
  const brand = header.subarray(8,12).toString();
  if (brand === 'qt  ') return 'video/quicktime';
  if (['M4A ','M4B ','M4P '].includes(brand)) return 'audio/mp4';
  if (['isom','mp41','mp42','avc1','hvc1','hev1','av01','M4V ','MSNV','dash'].includes(brand) || /^iso[2-9]$/.test(brand)) return 'video/mp4';
  return null;
}

// The owner identity lives on servers, separate from ordinary server_roles.
// Welcome events can also keep older versions of their artwork alive.
function orphanedUploads(db,cutoff,limit=Number.MAX_SAFE_INTEGER) {
  return db.prepare(`SELECT f.* FROM files f WHERE f.conversationId IS NULL AND f.createdAt<?
    AND NOT EXISTS (SELECT 1 FROM users u WHERE u.avatar='/files/'||f.id OR u.banner='/files/'||f.id)
    AND NOT EXISTS (SELECT 1 FROM servers s WHERE s.icon='/files/'||f.id OR s.banner='/files/'||f.id OR s.joinMessageIcon='/files/'||f.id OR s.ownerRoleIcon='/files/'||f.id)
    AND NOT EXISTS (SELECT 1 FROM server_expressions e WHERE e.fileId=f.id)
    AND NOT EXISTS (SELECT 1 FROM channels c WHERE c.cover='/files/'||f.id)
    AND NOT EXISTS (SELECT 1 FROM server_roles r WHERE r.icon='/files/'||f.id)
    AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.systemKind='member-joined'
      AND json_extract(CASE WHEN json_valid(m.systemData) THEN m.systemData ELSE '{}' END,'$.icon')='/files/'||f.id) ORDER BY f.createdAt,f.id LIMIT ?`).all(cutoff,limit);
}

// Disk storage bounds memory regardless of the configured multi-gigabyte limit.
function installUploads(app, ctx) {
  const { db, config, auth, permission, HttpError, id, now, imageType, PROFILE_IMAGE_TYPES, limit, text } = ctx;
  const locks = new Set(), accountWork=new Map(), work={...UPLOAD_RUNTIME,...config.uploadWork};
  let activeWork=0,reservedDisk=0,stopped=false,cleaning=false;
  // Stream content fingerprints as bytes pass through the existing writer.
  // Cache loss skips only identical-file matching, never channel or account limits.
  const attachmentDigests=ctx.attachmentDigests || new Map(),chunkDigests=new Map();
  function remember(map,key,value) {
    if(map.size>=work.digestEntries)map.delete(map.keys().next().value);
    map.set(key,value);
  }
  function reserve(req,res,uploadId) {
    if(activeWork>=work.concurrency||(accountWork.get(req.userId)||0)>=work.perAccount) {
      const error=new HttpError(503,'Upload capacity is busy. Please retry shortly.');error.publicCode='UPLOAD_BUSY';error.details={retryAfterMs:1000};throw error;
    }
    activeWork++;accountWork.set(req.userId,(accountWork.get(req.userId)||0)+1);
    if(uploadId)locks.add(uploadId);
    let released=false,diskBytes=0;
    const release=()=>{if(released)return;released=true;req.raw.removeListener('aborted',abort);if(uploadId)locks.delete(uploadId);reservedDisk-=diskBytes;activeWork--;const count=accountWork.get(req.userId)-1;if(count)accountWork.set(req.userId,count);else accountWork.delete(req.userId);};
    const abort=()=>{if(!req.uploadWorking)release();};req.raw.once('aborted',abort);
    req.uploadRelease=release;
    return async incomingBytes=>{
      try {
        const stats=await fs.promises.statfs(config.uploadPath,{bigint:true});
        const needed=BigInt(config.uploadMinFreeBytes??UPLOAD_RUNTIME.minimumFreeBytes)+BigInt(reservedDisk)+BigInt(incomingBytes);
        if(stats.bavail*stats.bsize<needed){const error=new HttpError(507,'Storage is almost full. Please contact the service operator.');error.publicCode='STORAGE_FULL';throw error;}
        if(req.raw.aborted)throw new HttpError(400,'Upload cancelled.');
        diskBytes=incomingBytes;reservedDisk+=diskBytes;
      }catch(error){release();throw error;}
    };
  }
  const location = key => path.join(config.uploadPath, key);
  const remove = async key => {await fs.promises.rm(location(key),{force:true}).catch(()=>{});};
  const purposeFor = req => req.query.purpose === 'expression' ? 'expression' : req.query.purpose === 'role' ? 'role' : req.query.purpose === 'channel' ? 'channel' : req.query.purpose === 'server' ? 'server' : req.query.purpose === 'profile' ? 'profile' : 'attachment';
  function validateTarget(req, purpose) {
    if (!['server','channel','role','expression'].includes(purpose)) return null;
    const serverId = text(req.query.serverId, 80, 'Server ID', 1);
    permission(serverId, req.userId, purpose==='channel'?'editChannels':purpose==='role'?'manageRoles':'manageServer'); return serverId;
  }
  const maximum = purpose => purpose === 'expression' ? EXPRESSION_LIMITS.stickerBytes : purpose === 'profile' ? config.maxProfileBytes : ['server','channel','role'].includes(purpose) ? config.maxServerImageBytes : config.maxUploadBytes;
  async function commit(file, ownerId, purpose, serverId) {
    const handle = await fs.promises.open(file.path, 'r'); const header = Buffer.alloc(48);
    try { await handle.read(header, 0, header.length, 0); } finally { await handle.close(); }
    const mime = imageType(header) || isoMediaType(header) || (header.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])) ? 'video/webm' : header.subarray(0,4).toString()==='OggS' ? 'audio/ogg' : header.subarray(0,3).toString()==='ID3' || header[0]===255&&(header[1]&0xe0)===0xe0 ? 'audio/mpeg' : header.subarray(0,4).toString()==='RIFF'&&header.subarray(8,12).toString()==='WAVE' ? 'audio/wav' : 'application/octet-stream');
    if (file.size > maximum(purpose) || purpose !== 'attachment' && !PROFILE_IMAGE_TYPES.has(mime)) throw new HttpError(400, 'Choose a PNG, JPEG, WebP or GIF within the image limit.');
    const fileId = id('f');
    await fs.promises.rename(file.path, location(fileId));
    try {
      db.prepare('INSERT INTO files (id,ownerId,serverId,purpose,name,mime,size,diskName,createdAt) VALUES (?,?,?,?,?,?,?,?,?)')
        .run(fileId, ownerId, serverId, purpose, file.originalname, mime, file.size, fileId, now());
    } catch (error) { await remove(fileId); throw error; }
    if(file.digest)remember(attachmentDigests,fileId,file.digest.digest('hex'));
    return { id: fileId, url: `/files/${fileId}`, name: file.originalname, type: mime, size: file.size };
  }
  const cleanName = name => text(name, 160, 'File name', 1).replace(/[\x00-\x1f\x7f/\\]/g, '_');
  app.post('/api/uploads', { onRequest: auth }, async (req, res) => {
    limit(`upload:${req.userId}`, config.uploadsPerMinute);
    const purpose = purposeFor(req), serverId = validateTarget(req, purpose);
    if (!req.isMultipart()) throw new HttpError(400, 'Choose a file to upload.');
    const checkStorage = reserve(req, res), length = Number(req.headers['content-length']);
    // With no Content-Length, multiple multipart files still share one reservation.
    const reservedBytes=Number.isSafeInteger(length) && length>0 ? length : maximum(purpose);
    await checkStorage(reservedBytes);
    let remaining=reservedBytes;
    req.uploadWorking = true;
    const pending = [], completed = [];
    try {
      // Stream into unique staging files. Do not publish a partial multipart request.
      const limits = { fields: 0, files: config.maxAttachments, parts: config.maxAttachments + 1, fileSize: maximum(purpose) + 1 };
      for await (const part of req.parts({ limits })) {
        if (part.type !== 'file' || part.fieldname !== 'files') {
          part.file?.resume();
          throw new HttpError(400, 'Unexpected upload field.');
        }
        const file = { path: location(`.upload-${id('tmp')}`), originalname: cleanName(part.filename) };
        if(purpose==='attachment')file.digest=createHash('sha256');
        pending.push(file);
        const output = fs.createWriteStream(file.path, { flags: 'wx', mode: 0o600 });
        const budget=new Transform({transform(chunk,encoding,done) {
          if(chunk.length>remaining) return done(new HttpError(413,'The combined upload exceeds the reserved space. Upload files separately.'));
          remaining-=chunk.length;file.digest?.update(chunk);done(null,chunk);
        }});
        await pipeline(part.file,budget,output);
        file.size = output.bytesWritten;
        if (part.file.truncated || file.size > maximum(purpose)) throw new HttpError(413, 'File exceeds the upload limit.');
      }
      if (!pending.length || req.raw.aborted) throw new HttpError(400, 'Choose a file to upload.');
      if(serverId) validateTarget(req,purpose);
      for (const file of pending) completed.push(await commit(file, req.userId, purpose, serverId));
      return res.status(201).send({ files: completed });
    } catch (error) {
      for (const file of pending) await remove(path.basename(file.path));
      for (const file of completed) { attachmentDigests.delete(file.id);db.prepare('DELETE FROM files WHERE id=?').run(file.id); await remove(file.id); }
      if (error.code?.startsWith('FST_') || /unexpected end of (?:form|multipart)/i.test(error.message)) throw new HttpError(400, 'Invalid or incomplete upload.');
      throw error;
    } finally { req.uploadRelease(); }
  });
  app.post('/api/uploads/start', { onRequest: auth }, (req, res) => {
    limit(`upload:${req.userId}`, config.uploadsPerMinute);
    const purpose = purposeFor(req), serverId = validateTarget(req, purpose);
    const name = cleanName(req.body.name), size = Number(req.body.size);
    if (!Number.isSafeInteger(size) || size < 1 || size > maximum(purpose)) throw new HttpError(400, purpose==='expression'?'Choose an image up to '+Math.round(EXPRESSION_LIMITS.stickerBytes/1024**2)+' MB.':'The file exceeds the configured 5 GB limit or is empty.');
    if (db.prepare('SELECT count(*) AS n FROM upload_sessions WHERE ownerId=? AND expiresAt>? AND completedFileId IS NULL').get(req.userId, Date.now()).n >= config.maxActiveUploads) throw new HttpError(429, 'Finish or cancel an upload before starting another.');
    const uploadId = id('upload');
    fs.closeSync(fs.openSync(location(`.${uploadId}`), 'wx', 0o600));
    try { db.prepare('INSERT INTO upload_sessions(id,ownerId,serverId,purpose,name,size,expiresAt) VALUES (?,?,?,?,?,?,?)').run(uploadId, req.userId, serverId, purpose, name, size, Date.now() + config.uploadExpiryMs); }
    catch(error){fs.rmSync(location(`.${uploadId}`),{force:true});throw error;}
    res.status(201).send({ id: uploadId, received: 0, chunkBytes: config.uploadChunkBytes });
  });
  function session(req) {
    const upload = db.prepare('SELECT * FROM upload_sessions WHERE id=? AND ownerId=? AND expiresAt>?').get(req.params.id, req.userId, Date.now());
    if (!upload) throw new HttpError(404, 'This upload expired. Select the file again.');
    if (upload.serverId) permission(upload.serverId, req.userId, upload.purpose==='channel'?'editChannels':upload.purpose==='role'?'manageRoles':'manageServer');
    return upload;
  }
  const publicFile = file => { if(!file) throw new HttpError(410,'This attachment has already been removed.'); return {id:file.id,url:`/files/${file.id}`,name:file.name,type:file.mime,size:file.size}; };
  app.get('/api/uploads/:id', { onRequest: auth }, (req, res) => { const upload = session(req); res.send({ id: upload.id, received: upload.received, size: upload.size, chunkBytes: config.uploadChunkBytes, ...(upload.completedFileId ? {files:[publicFile(db.prepare('SELECT * FROM files WHERE id=?').get(upload.completedFileId))]} : {}) }); });
  app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer' }, (req, body, done) => {
    if (req.routeOptions.url !== '/api/uploads/:id/chunks') return done(new HttpError(415, 'Unsupported content type.'));
    done(null, body);
  });
  async function admitChunk(req, res) {
    if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/octet-stream') throw new HttpError(400, 'Invalid upload chunk.');
    limit(`chunk:${req.userId}`, config.uploadChunksPerMinute);
    const upload=session(req),offset=Number(req.query.offset);
    if(upload.completedFileId)throw new HttpError(409,'This upload is already complete.');
    if(locks.has(upload.id))throw new HttpError(409,'Another chunk is being written. Retry this chunk.');
    if(!Number.isSafeInteger(offset)||offset!==upload.received)throw new HttpError(409,'Upload position changed. Resume from the server position.');
    const checkStorage=reserve(req,res,upload.id);
    await checkStorage(config.uploadChunkBytes);
  }
  // Acquire the per-upload lock before Fastify allocates the chunk buffer.
  app.put('/api/uploads/:id/chunks', {
    onRequest: [auth, admitChunk], bodyLimit: config.uploadChunkBytes,
    onError(req, res, error, done) { req.uploadRelease?.(); done(); }
  }, async (req, res) => {
    req.uploadWorking = true;
    try {
      const upload=session(req),offset=Number(req.query.offset);
      if(!Buffer.isBuffer(req.body)||!req.body.length||req.body.length>config.uploadChunkBytes)throw new HttpError(400,'Invalid upload chunk.');
      if(offset!==upload.received||offset+req.body.length>upload.size)throw new HttpError(409,'Upload position changed. Resume from the server position.');
      // Write at the acknowledged offset; a retry never appends duplicate bytes.
      const handle=await fs.promises.open(location(`.${upload.id}`),'r+');
      try {let written=0;while(written<req.body.length){const result=await handle.write(req.body,written,req.body.length-written,offset+written);if(!result.bytesWritten)throw new Error('The upload could not be written.');written+=result.bytesWritten;}}finally{await handle.close();}
      db.prepare('UPDATE upload_sessions SET received=?,expiresAt=? WHERE id=?').run(offset+req.body.length,Date.now()+config.uploadExpiryMs,upload.id);
      if(upload.purpose==='attachment'){
        // Hash acknowledged chunks once. A resumed upload may have started on a previous process.
        if(offset===0)remember(chunkDigests,upload.id,createHash('sha256'));
        chunkDigests.get(upload.id)?.update(req.body);
      }
      res.send({received:offset+req.body.length});
    } finally {req.uploadRelease();}
  });
  app.post('/api/uploads/:id/complete', { onRequest: auth }, async (req, res) => {
    const upload = session(req);
    if (upload.completedFileId) return res.send({files:[publicFile(db.prepare('SELECT * FROM files WHERE id=?').get(upload.completedFileId))]});
    if (locks.has(upload.id)) throw new HttpError(409, 'Wait for the current chunk to finish.');
    if (upload.received !== upload.size) throw new HttpError(409, 'The file is still uploading.');
    reserve(req,res,upload.id);req.uploadWorking=true;
    try {
      const file = await commit({ path: location(`.${upload.id}`), size: upload.size, originalname: upload.name, digest:chunkDigests.get(upload.id) }, upload.ownerId, upload.purpose, upload.serverId);
      db.prepare('UPDATE upload_sessions SET completedFileId=? WHERE id=?').run(file.id,upload.id); res.status(201).send({ files: [file] });
    } catch (error) { db.prepare('DELETE FROM upload_sessions WHERE id=?').run(upload.id); await remove(`.${upload.id}`); throw error; }
    finally { chunkDigests.delete(upload.id);req.uploadRelease(); }
  });
  app.delete('/api/uploads/:id', { onRequest: auth }, async (req, res) => { const upload = session(req); if (locks.has(upload.id)) throw new HttpError(409, 'Wait for the current chunk to finish.'); chunkDigests.delete(upload.id);db.prepare('DELETE FROM upload_sessions WHERE id=?').run(upload.id); await remove(`.${upload.id}`); res.send({ ok: true }); });
  app.delete('/api/files/:id', { onRequest: auth }, async (req, res) => {
    const file = db.prepare("SELECT * FROM files WHERE id=? AND ownerId=? AND purpose='attachment' AND conversationId IS NULL").get(req.params.id,req.userId);
    if (!file) throw new HttpError(404,'Unsent attachment not found.');
    attachmentDigests.delete(file.id);db.prepare('DELETE FROM files WHERE id=?').run(file.id); await remove(file.diskName); res.send({ok:true});
  });
  async function cleanup() {
    if(stopped||cleaning)return;cleaning=true;
    try {
      for(const upload of db.prepare('SELECT id FROM upload_sessions WHERE expiresAt<? ORDER BY expiresAt LIMIT ?').all(Date.now(),work.janitorBatch)) {
        if(stopped)break;
        if(!locks.has(upload.id)){chunkDigests.delete(upload.id);db.prepare('DELETE FROM upload_sessions WHERE id=?').run(upload.id);await remove(`.${upload.id}`);}
      }
      if(stopped)return;
      const cutoff=new Date(Date.now()-config.uploadExpiryMs).toISOString();
      // A settings save must not race a stale orphan list while disk I/O yields.
      const unused = orphanedUploads(db, cutoff, work.janitorBatch);
      const forget = db.prepare('DELETE FROM files WHERE id=?');
      for (const file of unused) {attachmentDigests.delete(file.id);forget.run(file.id);}
      for (const file of unused) await remove(file.diskName);
    }catch(error){if(!stopped)console.error('[Nexus upload cleanup]',error.code||'Cleanup failed.');}
    finally{cleaning=false;}
  }
  const janitor=setInterval(cleanup,UPLOAD_RUNTIME.janitorIntervalMs);janitor.unref();
  return ()=>{stopped=true;clearInterval(janitor);chunkDigests.clear();attachmentDigests.clear();};
}
module.exports = { installUploads, isoMediaType, orphanedUploads };
