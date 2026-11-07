'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, randomBytes, createHash } = require('node:crypto');
const { transaction } = require('./database');
const { PERMISSION_KEYS, normalizeDefaults } = require('./permissions');
const { CHANNEL_TYPES, CHANNEL_ICONS } = require('./community');

// Setup artwork has a small independent budget; ordinary upload limits stay unchanged.
const TEMPLATE_LIMITS = Object.freeze({ documentBytes: 256 * 1024, assetBytes: 32 * 1024 ** 2, totalAssetBytes: 64 * 1024 ** 2, slowmodeSeconds: 21600 });
const CROP_DEFAULT = Object.freeze({ x: 50, y: 50, zoom: 1 });
const SERVER_DEFAULTS = Object.freeze({ name: '', description: '', rules: '', welcomeMessage: '', publicListing: 0, defaultNotifications: 'mentions', defaultPermissions: '{}', ownerRoleName: 'Server owner', ownerRoleColor: '#e6bf70', ownerRoleIcon: 'crown', ownerRolePosition: 0, ownerRoleDisplay: 0, welcomeChannelId: '', joinMessage: 'Welcome {user} to {server}!', joinMessageIcon: 'nexus', icon: '', banner: '', iconCrop: '{}', bannerCrop: '{}' });
const CHANNEL_DEFAULTS = Object.freeze({ topic: '', category: '', position: 0, icon: '', readOnly: 0, private: 0, allowedRoleIds: '[]', allowMedia: 1, allowAttachments: 1, slowmodeSeconds: 0, userLimit: 0, cover: '', coverCrop: '{}' });
const JSON_FIELDS = new Set(['defaultPermissions', 'permissions', 'deniedPermissions', 'allowedRoleIds', 'iconCrop', 'bannerCrop', 'coverCrop']);
const hash = value => createHash('sha256').update(value).digest('hex');
const slug = value => String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const keyValid = value => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,79}$/.test(value);
const bounded = (value, max, min = 0) => typeof value === 'string' && value.length <= max && value.trim().length >= min;
function canonical(value) {
  if (Array.isArray(value)) return JSON.stringify(value.map(item => JSON.parse(canonical(item))).sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b))));
  if (value && typeof value === 'object') return JSON.stringify(Object.fromEntries(Object.keys(value).sort().map(key => [key, JSON.parse(canonical(value[key]))])));
  return JSON.stringify(value);
}
function same(field, first, second) {
  if (!JSON_FIELDS.has(field)) return first === second;
  try { return canonical(typeof first === 'string' ? JSON.parse(first) : first) === canonical(typeof second === 'string' ? JSON.parse(second) : second); } catch { return false; }
}
function crop(value = CROP_DEFAULT) {
  if (!value || typeof value !== 'object' || !Number.isFinite(value.x) || value.x < 0 || value.x > 100 || !Number.isFinite(value.y) || value.y < 0 || value.y > 100 || !Number.isFinite(value.zoom) || value.zoom < 1 || value.zoom > 4) throw new Error('Choose a valid template image crop.');
  return JSON.stringify({ x: value.x, y: value.y, zoom: value.zoom });
}
function jsonFields(values) {
  return Object.fromEntries(Object.entries(values).map(([key,value]) => [key, JSON_FIELDS.has(key) && typeof value !== 'string' ? JSON.stringify(value) : value]));
}

// Validate the whole local bundle before opening a write transaction or copying files.
function loadTemplate(config) {
  const manifestPath = path.resolve(config.communityTemplatePath), base = fs.realpathSync(path.dirname(manifestPath));
  function localFile(name, maximum) {
    if (typeof name !== 'string' || !name || path.isAbsolute(name)) throw new Error('Template files must use relative paths inside the setup folder.');
    const filename = fs.realpathSync(path.resolve(base, name)), relative = path.relative(base, filename), stat = fs.statSync(filename);
    if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative) || !stat.isFile()) throw new Error('Template files must stay inside the setup folder, including symbolic links.');
    if (!stat.size || stat.size > maximum) throw new Error(`Template file exceeds its setup limit: ${name}`);
    return { filename, size: stat.size, name: path.basename(filename) };
  }
  const document = name => fs.readFileSync(localFile(name, TEMPLATE_LIMITS.documentBytes).filename, 'utf8').trim();
  const data = JSON.parse(document(path.basename(manifestPath)));
  if (!keyValid(data.key) || !bounded(data.name,60,1) || !Number.isSafeInteger(data.revision ?? 1) || (data.revision ?? 1) < 1 || !Array.isArray(data.categories) || !Array.isArray(data.channels) || !Array.isArray(data.roles)) throw new Error('Choose a valid community template.');
  if (data.channels.length > config.maxChannels || data.roles.length > config.maxServerRoles || data.categories.length > config.maxCategories) throw new Error('The community template exceeds the server limits.');
  const rules = data.rulesFile ? document(data.rulesFile) : '';
  if (!bounded(rules,config.maxServerRulesLength) || !bounded(data.description ?? '',180) || !bounded(data.welcomeMessage ?? '',500) || !bounded(data.joinMessage ?? SERVER_DEFAULTS.joinMessage,config.maxJoinMessageLength)) throw new Error('Community copy exceeds a configured limit.');
  if (data.defaultPermissions !== undefined) normalizeDefaults(data.defaultPermissions);
  if (data.defaultNotifications && !['all','mentions','none'].includes(data.defaultNotifications)) throw new Error('Choose valid default notifications.');
  const categories = data.categories.map((name,index) => {
    if (!bounded(name,50,1)) throw new Error('Invalid category in community template.');
    return { key: name, name, values: { name, position: index } };
  });
  const roles = data.roles.map((role,index) => {
    if (!keyValid(role.key) || !bounded(role.name,config.maxRoleNameLength,1) || !/^#[0-9a-f]{6}$/i.test(role.color) || !CHANNEL_ICONS.has(role.icon ?? '') || !Array.isArray(role.permissions) || role.deniedPermissions !== undefined && !Array.isArray(role.deniedPermissions) || [...role.permissions,...(role.deniedPermissions ?? [])].some(key => !PERMISSION_KEYS.has(key))) throw new Error('Invalid role in community template.');
    return { ...role, values: jsonFields({ name: role.name, color: role.color, permissions: role.permissions, deniedPermissions: role.deniedPermissions ?? [], icon: role.icon ?? '', position: index + 1, displayMembers: Number(role.displayMembers === true) }) };
  });
  let assetBytes = 0;
  const assets = new Map();
  function asset(name) {
    if (assets.has(name)) return assets.get(name);
    const file = localFile(name,Math.min(TEMPLATE_LIMITS.assetBytes,config.maxServerImageBytes,config.maxUploadBytes));
    const bytes = fs.readFileSync(file.filename);
    const mime = bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? 'image/png' : /^GIF8[79]a$/.test(bytes.subarray(0,6).toString()) ? 'image/gif' : null;
    if (!mime) throw new Error('Community setup artwork must be an original PNG or GIF.');
    assetBytes += file.size;
    if (assetBytes > TEMPLATE_LIMITS.totalAssetBytes) throw new Error('Community setup artwork exceeds the total setup budget.');
    const result = { ...file, mime, hash: hash(bytes), source: name }; assets.set(name,result); return result;
  }
  for (const kind of ['icon','banner']) if (data[kind]) { asset(data[kind]); crop(data[`${kind}Crop`]); }
  if (data.ownerRole && (!bounded(data.ownerRole.name,config.maxRoleNameLength,1) || !/^#[0-9a-f]{6}$/i.test(data.ownerRole.color) || !CHANNEL_ICONS.has(data.ownerRole.icon))) throw new Error('Invalid community owner role.');
  const channels = data.channels.map((channel,index) => {
    const key = channel.key || slug(channel.name), roleKeys = channel.roles ?? [];
    if (!keyValid(key) || !bounded(channel.name,40,1) || !CHANNEL_TYPES.has(channel.type) || !CHANNEL_ICONS.has(channel.icon ?? '') || !data.categories.includes(channel.category) || !Array.isArray(roleKeys) || roleKeys.some(key => !roles.some(role => role.key === key)) || !bounded(channel.topic ?? '',config.maxChannelTopicLength)) throw new Error('Invalid channel in community template.');
    for (const [field,maximum] of [['slowmodeSeconds',TEMPLATE_LIMITS.slowmodeSeconds],['userLimit',config.maxVoiceParticipants]]) if (!Number.isInteger(channel[field] ?? 0) || (channel[field] ?? 0) < 0 || (channel[field] ?? 0) > maximum) throw new Error(`Invalid ${field} in community template.`);
    if (channel.cover) { if (!['forum','media'].includes(channel.type)) throw new Error('Only forum and media channels accept template covers.'); asset(channel.cover); crop(channel.coverCrop); }
    if (channel.posts !== undefined && !Array.isArray(channel.posts)) throw new Error('Template posts must be a list.');
    const posts = (channel.posts ?? (channel.post ? [{ key: 'guide', file: channel.post }] : [])).map(post => {
      if (!keyValid(post.key) || !post.file || ['voice','stage'].includes(channel.type)) throw new Error('Invalid community starter post.');
      const text = document(post.file), attachments = post.attachments ?? [];
      if (!Array.isArray(attachments) || attachments.length > config.maxAttachments || !bounded(text,config.maxMessageLength,1) || channel.type === 'media' && !attachments.length || attachments.length && channel.allowAttachments === false) throw new Error('Invalid community starter post content or attachments.');
      attachments.forEach(asset); return { ...post, text, attachments, pinned: post.pinned !== false };
    });
    return { ...channel, key, roleKeys, posts, values: { ...CHANNEL_DEFAULTS, name: channel.name, type: channel.type, topic: channel.topic ?? '', category: channel.category, position: index, icon: channel.icon ?? '', readOnly: Number(channel.readOnly === true || channel.type === 'announcement'), private: Number(roleKeys.length > 0), allowMedia: Number(channel.allowMedia !== false), allowAttachments: Number(channel.allowAttachments !== false), slowmodeSeconds: channel.slowmodeSeconds ?? 0, userLimit: channel.userLimit ?? 0 } };
  });
  for (const items of [categories,roles,channels,...channels.map(channel => channel.posts)]) if (new Set(items.map(item => item.key)).size !== items.length) throw new Error('Template keys must be unique.');
  for (const items of [roles,channels]) if (new Set(items.map(item => slug(item.name))).size !== items.length) throw new Error('Template names must be distinct.');
  if (data.welcomeChannel && !channels.some(channel => channel.key === data.welcomeChannel && channel.type === 'text' && !channel.roleKeys.length)) throw new Error('Automatic welcomes require a public text channel.');
  for (const retired of data.retireRoles ?? []) if (!bounded(retired.name,config.maxRoleNameLength,1) || !roles.some(role => role.key === retired.replacement)) throw new Error('A retired role needs a valid replacement.');
  const legacy = data.legacyFile ? JSON.parse(document(data.legacyFile)) : {};
  return { data, rules, categories, roles, channels, assets, legacy };
}

// Explicit setup only. Three-way updates retain live edits, IDs, history and deleted posts.
function createCommunityInstaller(db, config) {
  function plan(creatorId, options = {}) {
    if (!creatorId || !config.communityTemplatePath) return null;
    const template = loadTemplate(config), { data, legacy } = template, marker = `communityTemplate:${data.key}`;
    if (!db.prepare('SELECT 1 FROM users WHERE id=?').get(creatorId)) throw new Error('Identify your creator account in Nexus before running community setup.');
    const installed = db.prepare('SELECT value FROM app_settings WHERE key=?').get(marker)?.value;
    const appliedRevision = Number(db.prepare('SELECT value FROM app_settings WHERE key=?').get(`${marker}:revision`)?.value || 0);
    const existing = installed ? db.prepare('SELECT * FROM servers WHERE id=?').get(installed) : db.prepare('SELECT * FROM servers WHERE ownerId=? AND lower(name)=lower(?) ORDER BY createdAt,id LIMIT 1').get(creatorId,data.name);
    if (existing && existing.ownerId !== creatorId) throw new Error('Only the bound creator can update this imported community.');
    const recreating = Boolean(installed && !existing && options.recreate === true);
    const action = recreating ? 'recreate' : installed && !existing ? 'deleted' : installed && appliedRevision >= (data.revision ?? 1) ? 'unchanged' : existing ? 'update' : 'create';
    const serverId = recreating ? `s_${randomUUID()}` : existing?.id || installed || `s_${randomUUID()}`;
    const summary = { action, serverId, name: existing?.name || data.name, revision: data.revision ?? 1, channels: existing ? db.prepare('SELECT count(*) AS n FROM channels WHERE serverId=?').get(serverId).n : 0, roles: existing ? db.prepare('SELECT count(*) AS n FROM server_roles WHERE serverId=?').get(serverId).n : 0, addedChannels: 0, addedRoles: 0, addedPosts: 0, updatedPosts: 0, preserved: [] };
    const result = { summary, creatorId, marker, serverId, previousServerId: recreating ? installed : '', template, files: new Map(), models: {}, posts: [], state: { format: 1, revision: data.revision ?? 1, server: {}, categories: {}, roles: {}, channels: {}, posts: {}, files: {} } };
    if (action === 'deleted' || action === 'unchanged') return result;
    const rawState = db.prepare('SELECT value FROM app_settings WHERE key=?').get(`${marker}:state`)?.value;
    // A deliberate rebuild gets entirely new IDs and guides, not deleted managed-post bindings.
    const previous = recreating ? {} : rawState ? JSON.parse(rawState) : installed ? legacy : {};
    if (rawState && !recreating && previous.format !== 1) throw new Error('This community setup state requires a newer importer.');
    const previousSection = section => previous[section] ?? {};
    result.state.files = { ...previousSection('files') };
    function match(table, item, section) {
      const rows = db.prepare(`SELECT * FROM ${table} WHERE serverId=?`).all(serverId), bound = previousSection(section)[item.key]?.id;
      if (bound) return rows.find(row => row.id === bound);
      const names = [item.name,...(item.aliases ?? []),previousSection(section)[item.key]?.name].filter(Boolean).map(slug);
      const matches = rows.filter(row => names.includes(slug(row.name)));
      if (matches.length > 1) throw new Error(`More than one existing ${section} matches ${item.name}. Rename the duplicate before setup.`);
      return matches[0];
    }
    function merge(label, current, desired, baseline, defaults = {}) {
      const values = {}, managed = { ...desired };
      for (const [field,value] of Object.entries(desired)) {
        const before = baseline?.[field] ?? defaults[field];
        if (!current || same(field,current[field],value) || before !== undefined && same(field,current[field],before)) values[field] = value;
        else summary.preserved.push(`${label}: ${field}`);
      }
      return { values, managed };
    }
    function file(source, purpose, conversationId = null) {
      const asset = template.assets.get(source), key = `${purpose}:${conversationId || ''}:${source}`, prior = previousSection('files')[key];
      const cached = prior?.hash === asset.hash && db.prepare('SELECT * FROM files WHERE id=? AND serverId=? AND purpose=? AND ownerId=?').get(prior.id,serverId,purpose,creatorId);
      const reusable = cached && cached.conversationId === conversationId && fs.existsSync(path.join(config.uploadPath,cached.diskName));
      if (!result.files.has(key)) result.files.set(key,{ ...asset, id: reusable ? cached.id : `f_${randomUUID()}`, purpose, conversationId, copy: !reusable });
      return result.files.get(key);
    }
    function image(values, current, baseline, kind, source, sourceCrop, purpose) {
      if (!source) return;
      const before = baseline?.[kind] ?? '';
      if (current?.[kind] && current[kind] !== before) return;
      values[kind] = `/files/${file(source,purpose).id}`;
      const cropField = `${kind}Crop`;
      if (!current || !current[cropField] || same(cropField,current[cropField],baseline?.[cropField] ?? '{}')) values[cropField] = crop(sourceCrop);
    }
    const roleModels = template.roles.map(item => {
      const current = match('server_roles',item,'roles'), baseline = jsonFields(previousSection('roles')[item.key]?.values ?? previousSection('roles')[item.key] ?? {});
      const id = current?.id || `r_${randomUUID()}`, merged = merge(`Role ${item.name}`,current,item.values,baseline);
      if (!current) summary.addedRoles++;
      result.state.roles[item.key] = { id, name: item.name, values: merged.managed };
      return { id, item, current, values: merged.values };
    });
    const roleId = key => roleModels.find(model => model.item.key === key).id;
    const categoryModels = template.categories.map(item => {
      const current = match('categories',item,'categories'), id = current?.id || `cat_${randomUUID()}`;
      const baseline = previousSection('categories')[item.key]?.values ?? previousSection('categories')[item.key];
      const merged = merge(`Category ${item.key}`,current,item.values,baseline);
      result.state.categories[item.key] = { id, name: item.key, values: merged.managed };
      return { id, current, values: merged.values };
    });
    const channelModels = template.channels.map(item => {
      const current = match('channels',item,'channels'), id = current?.id || `c_${randomUUID()}`;
      if (current && current.type !== item.type) throw new Error(`Channel ${current.name} uses another type. Rename it before setup to preserve its history.`);
      const prior = previousSection('channels')[item.key], baseline = { ...(prior?.values ?? prior) };
      if (baseline.roles) baseline.allowedRoleIds = JSON.stringify(baseline.roles.map(roleId));
      const category = categoryModels[template.categories.findIndex(category => category.key === item.category)];
      const desired = { ...item.values, category: category.current?.name || item.category, allowedRoleIds: JSON.stringify(item.roleKeys.map(roleId)) };
      image(desired,current,baseline,'cover',item.cover,item.coverCrop,'channel');
      const merged = merge(`Channel ${item.name}`,current,desired,baseline,CHANNEL_DEFAULTS);
      if (!current) summary.addedChannels++;
      const final = { ...current, ...merged.values };
      if (item.roleKeys.length && (!final.private || !same('allowedRoleIds',final.allowedRoleIds,desired.allowedRoleIds))) throw new Error(`Private access for ${item.name} was customized. Review its allowed roles or rename the channel before importing this private workspace.`);
      if (item.key === data.welcomeChannel && (final.private || final.type !== 'text')) throw new Error('The configured welcome channel must remain a public text channel. Review it before setup.');
      result.state.channels[item.key] = { id, name: item.name, values: merged.managed };
      return { id, item, current, values: merged.values };
    });
    const channelId = key => channelModels.find(model => model.item.key === key)?.id;
    const render = text => text.replace(/\{\{channel:([a-z0-9_-]+)\}\}/g,(_match,key) => {
      if (!channelId(key)) throw new Error(`Unknown channel reference in community copy: ${key}`);
      return `<#${channelId(key)}>`;
    });
    const serverBaseline = { ...(previous.server?.values ?? previous.server ?? {}) };
    const normalizeLegacy = value => (legacy.textReplacements ?? []).reduce((text,item) => text.split(item.from).join(item.to),value);
    if (serverBaseline.rulesHash && existing && hash(normalizeLegacy(existing.rules)) === serverBaseline.rulesHash) serverBaseline.rules = existing.rules;
    if (!rawState && installed && existing) for (const field of ['description','welcomeMessage']) if (normalizeLegacy(existing[field]) === serverBaseline[field]) serverBaseline[field] = existing[field];
    const serverDesired = { name: data.name, description: data.description ?? '', rules: template.rules, publicListing: Number(data.publicListing === true), welcomeMessage: render(data.welcomeMessage ?? ''), defaultNotifications: data.defaultNotifications ?? 'mentions', defaultPermissions: JSON.stringify(data.defaultPermissions ?? {}) };
    if (data.ownerRole) Object.assign(serverDesired,{ ownerRoleName: data.ownerRole.name, ownerRoleColor: data.ownerRole.color, ownerRoleIcon: data.ownerRole.icon, ownerRolePosition: 0, ownerRoleDisplay: Number(data.ownerRole.displayMembers !== false) });
    if (data.welcomeChannel) Object.assign(serverDesired,{ welcomeChannelId: channelId(data.welcomeChannel), joinMessage: data.joinMessage ?? SERVER_DEFAULTS.joinMessage, joinMessageIcon: data.joinMessageIcon ?? 'server' });
    if (serverDesired.joinMessageIcon && !['nexus','server',...CHANNEL_ICONS].includes(serverDesired.joinMessageIcon)) throw new Error('Choose a valid welcome icon.');
    for (const kind of ['icon','banner']) image(serverDesired,existing,serverBaseline,kind,data[kind],data[`${kind}Crop`],'server');
    if (existing && !installed && data.replaceExistingContent === true) for (const field of ['description','rules','publicListing','welcomeMessage']) serverBaseline[field] = existing[field];
    const serverMerged = merge('Server',existing,serverDesired,serverBaseline,SERVER_DEFAULTS);
    result.state.server = { values: serverMerged.managed };
    result.models = { servers: [{ id: serverId, current: existing, values: serverMerged.values }], server_roles: roleModels, categories: categoryModels, channels: channelModels };
    for (const model of channelModels) for (const post of model.item.posts) {
      const key = `${model.item.key}:${post.key}`, prior = previousSection('posts')[key];
      let current;
      if (prior?.id) {
        current = db.prepare('SELECT * FROM messages WHERE id=? AND conversationId=? AND authorId=?').get(prior.id,model.id,creatorId);
        if (!current) { result.state.posts[key] = prior; summary.preserved.push(`Post ${key}: deleted`); continue; }
      } else if (prior?.textHash) {
        const candidates = db.prepare('SELECT * FROM messages WHERE conversationId=? AND authorId=? AND pinned=1 AND threadId IS NULL').all(model.id,creatorId);
        const matches = candidates.filter(row => hash(row.text) === prior.textHash || row.text.split('\n')[0] === prior.heading);
        if (matches.length > 1) throw new Error(`Multiple original guides in ${model.item.name}; keep one pinned guide before setup.`);
        current = matches[0];
      }
      if (current && (hash(current.text) !== prior.textHash || current.pinned !== Number(prior.pinned ?? true) || prior.attachments !== undefined && current.attachments !== prior.attachments || !prior.id && current.attachments !== '[]')) {
        result.state.posts[key] = { ...prior, id: current.id }; summary.preserved.push(`Post ${key}: edited`); continue;
      }
      const text = render(post.text);
      if (text.length > config.maxMessageLength) throw new Error(`Resolved community post is too long: ${key}`);
      const attachments = post.attachments.map(source => {
        const item = file(source,'attachment',model.id);
        return { id: item.id, name: item.name, type: item.mime, size: item.size, url: `/files/${item.id}` };
      });
      const values = { text, attachments: JSON.stringify(attachments), pinned: Number(post.pinned) };
      const id = current?.id || `m_${Date.now().toString(36).padStart(10,'0')}_${randomBytes(8).toString('hex')}`;
      if (!current || Object.entries(values).some(([field,value]) => current[field] !== value)) {
        result.posts.push({ id, conversationId: model.id, current, values }); summary[current ? 'updatedPosts' : 'addedPosts']++;
      }
      result.state.posts[key] = { id, textHash: hash(text), attachments: values.attachments, pinned: post.pinned };
    }
    const allRoles = db.prepare('SELECT * FROM server_roles WHERE serverId=?').all(serverId);
    result.retired = (data.retireRoles ?? []).flatMap(item => allRoles.filter(role => role.name === item.name && role.id !== roleId(item.replacement)).map(role => ({ id: role.id, replacement: roleId(item.replacement) })));
    summary.channels += summary.addedChannels; summary.roles += summary.addedRoles - result.retired.length;
    if (summary.channels > config.maxChannels || summary.roles > config.maxServerRoles || db.prepare('SELECT count(*) AS n FROM categories WHERE serverId=?').get(serverId).n + categoryModels.filter(model => !model.current).length > config.maxCategories) throw new Error('Existing custom items plus this setup exceed the configured server limits.');
    for (const model of channelModels) if (db.prepare('SELECT count(*) AS n FROM messages WHERE conversationId=? AND pinned=1').get(model.id).n + result.posts.filter(post => post.conversationId === model.id && !post.current && post.values.pinned).length > config.maxPins) throw new Error(`Pin limit reached in ${model.item.name}. Unpin a message before setup.`);
    const references = JSON.stringify([Object.values(result.models).flat().map(model => model.values),result.posts.map(post => post.values)]);
    for (const [key,item] of result.files) if (references.includes(item.id)) result.state.files[key] = { id: item.id, hash: item.hash };
    return result;
  }

  function install(creatorId, options = {}) {
    const prepared = plan(creatorId,options);
    if (!prepared) return null;
    const { summary, serverId, marker, models, state } = prepared;
    if (summary.action === 'unchanged' || summary.action === 'deleted') return serverId;
    const copied = [], now = new Date().toISOString();
    function write(table, model, extra = {}) {
      const values = { ...extra, ...model.values }, fields = Object.keys(values);
      if (model.current) {
        if (fields.length) db.prepare(`UPDATE ${table} SET ${fields.map(field => `${field}=?`).join(',')} WHERE id=?`).run(...Object.values(values),model.id);
      } else db.prepare(`INSERT INTO ${table}(id,${fields.join(',')}) VALUES (?,${fields.map(() => '?').join(',')})`).run(model.id,...Object.values(values));
    }
    try {
      fs.mkdirSync(config.uploadPath,{ recursive: true });
      transaction(db,() => {
        const server = models.servers[0];
        write('servers',server,server.current ? {} : { ownerId: creatorId, invite: randomBytes(12).toString('base64url'), createdAt: now });
        db.prepare("INSERT OR IGNORE INTO members VALUES (?,?,'owner',?)").run(serverId,creatorId,now);
        for (const [key,item] of prepared.files) if (state.files[key] && item.copy) {
          const destination = path.join(config.uploadPath,item.id);
          if (fs.statSync(item.filename).size !== item.size) throw new Error('Community artwork changed during setup. Run setup again.');
          // Reserve an owned path first: cleanup also covers a partially failed copy.
          const descriptor = fs.openSync(destination,'wx',0o600); copied.push(destination); fs.closeSync(descriptor);
          fs.copyFileSync(item.filename,destination);
          if (fs.statSync(destination).size !== item.size || hash(fs.readFileSync(destination)) !== item.hash) throw new Error('Community artwork changed during setup. Run setup again.');
          db.prepare('INSERT INTO files(id,ownerId,serverId,conversationId,purpose,name,mime,size,diskName,createdAt) VALUES (?,?,?,?,?,?,?,?,?,?)').run(item.id,creatorId,serverId,item.conversationId,item.purpose,item.name,item.mime,item.size,item.id,now);
        }
        for (const table of ['server_roles','categories','channels']) for (const model of models[table]) write(table,model,model.current ? {} : { serverId });
        for (const retired of prepared.retired) {
          db.prepare('INSERT OR IGNORE INTO member_roles(serverId,userId,roleId) SELECT serverId,userId,? FROM member_roles WHERE serverId=? AND roleId=?').run(retired.replacement,serverId,retired.id);
          for (const channel of db.prepare('SELECT id,allowedRoleIds FROM channels WHERE serverId=?').all(serverId)) db.prepare('UPDATE channels SET allowedRoleIds=? WHERE id=?').run(JSON.stringify(JSON.parse(channel.allowedRoleIds).filter(id => id !== retired.id)),channel.id);
          db.prepare('DELETE FROM server_roles WHERE id=?').run(retired.id);
        }
        for (const post of prepared.posts) {
          const revision = post.values.pinned ? db.prepare('INSERT INTO pin_counters(conversationId,revision) VALUES (?,(SELECT coalesce(max(pinRevision),0)+1 FROM messages WHERE conversationId=?)) ON CONFLICT(conversationId) DO UPDATE SET revision=max(revision,excluded.revision-1)+1 RETURNING revision').get(post.conversationId,post.conversationId).revision : post.current?.pinRevision || 0;
          write('messages',{ ...post, values: { ...post.values, pinRevision: revision, ...(post.current ? { editedAt: now } : { conversationId: post.conversationId, authorId: creatorId, createdAt: now }) } });
        }
        if (summary.action === 'recreate') db.prepare("UPDATE app_settings SET value=? WHERE key='officialServerId' AND value=?").run(serverId,prepared.previousServerId);
        db.prepare("INSERT OR IGNORE INTO app_settings VALUES ('officialServerId',?)").run(serverId);
        db.prepare("INSERT OR IGNORE INTO app_settings VALUES ('officialBindingV1','true')").run();
        for (const [key,value] of [[marker,serverId],[`${marker}:revision`,String(summary.revision)],[`${marker}:state`,JSON.stringify(state)]]) db.prepare('INSERT OR REPLACE INTO app_settings VALUES (?,?)').run(key,value);
      });
    } catch (error) { for (const filename of copied) fs.rmSync(filename,{ force: true }); throw error; }
    return serverId;
  }
  return { plan, install };
}
module.exports = { createCommunityInstaller, TEMPLATE_LIMITS };
