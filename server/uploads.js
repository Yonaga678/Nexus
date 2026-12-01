'use strict';
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');
const { EXPRESSION_LIMITS } = require('./expressions');

// Bound raw-body memory, disk writers and periodic cleanup independently.
const UPLOAD_RUNTIME = Object.freeze({ concurrency:16, perAccount:4, janitorBatch:128, janitorIntervalMs:60000, minimumFreeBytes:128*1024**2 });

// Inspect the container signature, never the supplied filename or Content-Type.
function isoMediaType(header) {
  if (header.length < 12 || header.subarray(4,8).toString() !== 'ftyp') return null;
  const brand = header.subarray(8,12).toString();
  if (brand === 'qt  ') return 'video/quicktime';
  if (['M4A ','M4B ','M4P '].includes(brand)) return 'audio/mp4';
  if (['isom','mp41','mp42','avc1','hvc1','hev1','av01','M4V ','MSNV','dash'].includes(brand) || /^iso[2-9]$/.test(brand)) return 'video/mp4';
  return null;
}

// Custom welcome artwork remains referenced by both saved settings and events.
function orphanedUploads(db,cutoff,limit=Number.MAX_SAFE_INTEGER) {
  return db.prepare(`SELECT f.* FROM files f WHERE f.conversationId IS NULL AND f.createdAt<?
    AND NOT EXISTS (SELECT 1 FROM users u WHERE u.avatar='/files/'||f.id OR u.banner='/files/'||f.id)
    AND NOT EXISTS (SELECT 1 FROM servers s WHERE s.icon='/files/'||f.id OR s.banner='/files/'||f.id OR s.joinMessageIcon='/files/'||f.id)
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
  function reserve(req,res,uploadId) {
    if(activeWork>=work.concurrency||(accountWork.get(req.userId)||0)>=work.perAccount) {
      const error=new HttpError(503,'Upload capacity is busy. Please retry shortly.');error.publicCode='UPLOAD_BUSY';error.details={retryAfterMs:1000};throw error;
    }
    activeWork++;accountWork.set(req.userId,(accountWork.get(req.userId)||0)+1);
    if(uploadId)locks.add(uploadId);
    let released=false,diskBytes=0;
    const release=()=>{if(released)return;released=true;req.removeListener('aborted',abort);if(uploadId)locks.delete(uploadId);reservedDisk-=diskBytes;activeWork--;const count=accountWork.get(req.userId)-1;if(count)accountWork.set(req.userId,count);else accountWork.delete(req.userId);};
    const abort=()=>{if(!req.uploadWorking)release();};req.once('aborted',abort);
    req.uploadRelease=release;
    return async incomingBytes=>{
      try {
        const stats=await fs.promises.statfs(config.uploadPath,{bigint:true});
        const needed=BigInt(config.uploadMinFreeBytes??UPLOAD_RUNTIME.minimumFreeBytes)+BigInt(reservedDisk)+BigInt(incomingBytes);
        if(stats.bavail*stats.bsize<needed){const error=new HttpError(507,'Storage is almost full. Please contact the service operator.');error.publicCode='STORAGE_FULL';throw error;}
        if(req.aborted)throw new HttpError(400,'Upload cancelled.');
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
    return { id: fileId, url: `/files/${fileId}`, name: file.originalname, type: mime, size: file.size };
  }
  const cleanName = name => text(name, 160, 'File name', 1).replace(/[\x00-\x1f\x7f/\\]/g, '_');
  const storage = multer.diskStorage({ destination: config.uploadPath, filename: (req, file, done) => done(null, `.upload-${id('tmp')}`) });
  const multipartFor = purpose => multer({ storage, limits: { fileSize: maximum(purpose), files: config.maxAttachments, fields: 0, parts: config.maxAttachments } });
  app.post('/api/uploads', auth, async (req, res, next) => {
    limit(`upload:${req.userId}`, config.uploadsPerMinute);
    req.uploadPurpose = purposeFor(req); req.uploadServerId = validateTarget(req, req.uploadPurpose);
    const checkStorage=reserve(req,res);
    // Multipart normally carries Content-Length. Unknown lengths reserve one file
    // limit; chunked uploads remain the recommended path for large originals.
    const length=Number(req.headers['content-length']);
    await checkStorage(Number.isSafeInteger(length)&&length>0?length:maximum(req.uploadPurpose));
    multipartFor(req.uploadPurpose).array('files', config.maxAttachments)(req, res, error=>{if(error){req.uploadRelease();return next(error);}req.uploadWorking=true;next();});
  }, async (req, res) => {
    const completed = [];
    try {
      if (!req.files?.length) throw new HttpError(400, 'Choose a file to upload.');
      for (const file of req.files) completed.push(await commit({ ...file, originalname: cleanName(file.originalname) }, req.userId, req.uploadPurpose, req.uploadServerId));
      res.status(201).json({ files: completed });
    } catch (error) {
      for (const file of req.files||[]) await fs.promises.rm(file.path, { force: true });
      for (const file of completed) { db.prepare('DELETE FROM files WHERE id=?').run(file.id); await remove(file.id); }
      throw error;
    } finally { req.uploadRelease(); }
  });
  app.post('/api/uploads/start', auth, (req, res) => {
    limit(`upload:${req.userId}`, config.uploadsPerMinute);
    const purpose = purposeFor(req), serverId = validateTarget(req, purpose);
    const name = cleanName(req.body.name), size = Number(req.body.size);
    if (!Number.isSafeInteger(size) || size < 1 || size > maximum(purpose)) throw new HttpError(400, purpose==='expression'?'Choose an image up to '+Math.round(EXPRESSION_LIMITS.stickerBytes/1024**2)+' MB.':'The file exceeds the configured 5 GB limit or is empty.');
    if (db.prepare('SELECT count(*) AS n FROM upload_sessions WHERE ownerId=? AND expiresAt>? AND completedFileId IS NULL').get(req.userId, Date.now()).n >= config.maxActiveUploads) throw new HttpError(429, 'Finish or cancel an upload before starting another.');
    const uploadId = id('upload');
    fs.closeSync(fs.openSync(location(`.${uploadId}`), 'wx'));
    try { db.prepare('INSERT INTO upload_sessions(id,ownerId,serverId,purpose,name,size,expiresAt) VALUES (?,?,?,?,?,?,?)').run(uploadId, req.userId, serverId, purpose, name, size, Date.now() + config.uploadExpiryMs); }
    catch(error){fs.rmSync(location(`.${uploadId}`),{force:true});throw error;}
    res.status(201).json({ id: uploadId, received: 0, chunkBytes: config.uploadChunkBytes });
  });
  function session(req) {
    const upload = db.prepare('SELECT * FROM upload_sessions WHERE id=? AND ownerId=? AND expiresAt>?').get(req.params.id, req.userId, Date.now());
    if (!upload) throw new HttpError(404, 'This upload expired. Select the file again.');
    if (upload.serverId) permission(upload.serverId, req.userId, upload.purpose==='channel'?'editChannels':upload.purpose==='role'?'manageRoles':'manageServer');
    return upload;
  }
  const publicFile = file => { if(!file) throw new HttpError(410,'This attachment has already been removed.'); return {id:file.id,url:`/files/${file.id}`,name:file.name,type:file.mime,size:file.size}; };
  app.get('/api/uploads/:id', auth, (req, res) => { const upload = session(req); res.json({ id: upload.id, received: upload.received, size: upload.size, chunkBytes: config.uploadChunkBytes, ...(upload.completedFileId ? {files:[publicFile(db.prepare('SELECT * FROM files WHERE id=?').get(upload.completedFileId))]} : {}) }); });
  app.put('/api/uploads/:id/chunks', auth, async (req, res, next) => {
    limit(`chunk:${req.userId}`, config.uploadChunksPerMinute);
    const upload=session(req),offset=Number(req.query.offset);
    if(upload.completedFileId)throw new HttpError(409,'This upload is already complete.');
    if(locks.has(upload.id))throw new HttpError(409,'Another chunk is being written. Retry this chunk.');
    if(!Number.isSafeInteger(offset)||offset!==upload.received)throw new HttpError(409,'Upload position changed. Resume from the server position.');
    const checkStorage=reserve(req,res,upload.id);
    await checkStorage(config.uploadChunkBytes);
    // Lock and reserve capacity before express.raw allocates a chunk buffer.
    require('express').raw({type:'application/octet-stream',limit:config.uploadChunkBytes})(req,res,error=>{if(error){req.uploadRelease();return next(error);}req.uploadWorking=true;next();});
  }, async (req, res) => {
    try {
      const upload=session(req),offset=Number(req.query.offset);
      if(!Buffer.isBuffer(req.body)||!req.body.length||req.body.length>config.uploadChunkBytes)throw new HttpError(400,'Invalid upload chunk.');
      if(offset!==upload.received||offset+req.body.length>upload.size)throw new HttpError(409,'Upload position changed. Resume from the server position.');
      // Write at the acknowledged offset; a retry never appends duplicate bytes.
      const handle=await fs.promises.open(location(`.${upload.id}`),'r+');
      try {let written=0;while(written<req.body.length){const result=await handle.write(req.body,written,req.body.length-written,offset+written);if(!result.bytesWritten)throw new Error('The upload could not be written.');written+=result.bytesWritten;}}finally{await handle.close();}
      db.prepare('UPDATE upload_sessions SET received=?,expiresAt=? WHERE id=?').run(offset+req.body.length,Date.now()+config.uploadExpiryMs,upload.id);
      res.json({received:offset+req.body.length});
    } finally {req.uploadRelease();}
  });
  app.post('/api/uploads/:id/complete', auth, async (req, res) => {
    const upload = session(req);
    if (upload.completedFileId) return res.json({files:[publicFile(db.prepare('SELECT * FROM files WHERE id=?').get(upload.completedFileId))]});
    if (locks.has(upload.id)) throw new HttpError(409, 'Wait for the current chunk to finish.');
    if (upload.received !== upload.size) throw new HttpError(409, 'The file is still uploading.');
    reserve(req,res,upload.id);req.uploadWorking=true;
    try {
      const file = await commit({ path: location(`.${upload.id}`), size: upload.size, originalname: upload.name }, upload.ownerId, upload.purpose, upload.serverId);
      db.prepare('UPDATE upload_sessions SET completedFileId=? WHERE id=?').run(file.id,upload.id); res.status(201).json({ files: [file] });
    } catch (error) { db.prepare('DELETE FROM upload_sessions WHERE id=?').run(upload.id); await remove(`.${upload.id}`); throw error; }
    finally { req.uploadRelease(); }
  });
  app.delete('/api/uploads/:id', auth, async (req, res) => { const upload = session(req); if (locks.has(upload.id)) throw new HttpError(409, 'Wait for the current chunk to finish.'); db.prepare('DELETE FROM upload_sessions WHERE id=?').run(upload.id); await remove(`.${upload.id}`); res.json({ ok: true }); });
  app.delete('/api/files/:id', auth, async (req, res) => {
    const file = db.prepare("SELECT * FROM files WHERE id=? AND ownerId=? AND purpose='attachment' AND conversationId IS NULL").get(req.params.id,req.userId);
    if (!file) throw new HttpError(404,'Unsent attachment not found.');
    db.prepare('DELETE FROM files WHERE id=?').run(file.id); await remove(file.diskName); res.json({ok:true});
  });
  async function cleanup() {
    if(stopped||cleaning)return;cleaning=true;
    try {
      for(const upload of db.prepare('SELECT id FROM upload_sessions WHERE expiresAt<? ORDER BY expiresAt LIMIT ?').all(Date.now(),work.janitorBatch)) {
        if(stopped)break;
        if(!locks.has(upload.id)){db.prepare('DELETE FROM upload_sessions WHERE id=?').run(upload.id);await remove(`.${upload.id}`);}
      }
      if(stopped)return;
      const cutoff=new Date(Date.now()-config.uploadExpiryMs).toISOString();
      for(const file of orphanedUploads(db,cutoff,work.janitorBatch)) {
        if(stopped)break;
        db.prepare('DELETE FROM files WHERE id=?').run(file.id);await remove(file.diskName);
      }
    }catch(error){if(!stopped)console.error('[Nexus upload cleanup]',error.code||'Cleanup failed.');}
    finally{cleaning=false;}
  }
  const janitor=setInterval(cleanup,UPLOAD_RUNTIME.janitorIntervalMs);janitor.unref();
  return ()=>{stopped=true;clearInterval(janitor);};
}
module.exports = { installUploads, isoMediaType, orphanedUploads };
