'use strict';
const {normalizeShortcutPreferences}=require('./shortcuts');

// Synced values follow an account; panel sizes and OS permissions stay local.
const UPDATE_PREFERENCE_RULES=Object.freeze({version:require('../package.json').version,maxLength:64,pattern:/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/});
const PREFERENCE_DEFAULTS = Object.freeze({ colorMode: 'dark', theme:'nexus', showScrollbars:true, sounds: true, soundVolume: 100, videoVolume:1,videoMuted:false, motion: true, gestures: true, mediaLayout: 'grid', forumLayout: 'grid', showTypingIndicators: true, sendTypingIndicators: true, showMessageTimestamps: true, spellcheck: true, spoilerUploads: false, language:'en', timeFormat:'24h', updateAnnouncements:true, seenReleaseVersion:'',shortcuts:Object.freeze({}) });
const LEGACY_PALETTES = new Set(['coral','blue','violet','green','slate','teal','gold','rose','ruby','ember','citrus','mint','arctic','indigo','plum','sand']);
const THEME_KEYS = new Set(['nexus','orbit','dusk','mono']);
const canonicalTheme = key => key==='orbit'?'orbit':'nexus';
// Older tabs may still sync these fields. They cannot change the current mode.
const RETIRED_KEYS = new Set(['compact','palette']);
const BOOLEAN_KEYS = new Set(['videoMuted','updateAnnouncements','sounds','motion','gestures','showTypingIndicators','sendTypingIndicators','showMessageTimestamps','spellcheck','spoilerUploads','showScrollbars']);
function normalizePreferences(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch) || Object.keys(patch).length > Object.keys(PREFERENCE_DEFAULTS).length + RETIRED_KEYS.size) throw new Error('Choose valid account preferences.');
  const values = {};
  for (const [key,value] of Object.entries(patch)) {
    if (RETIRED_KEYS.has(key)) {
      const validLegacyValue = key === 'compact' ? typeof value === 'boolean' : LEGACY_PALETTES.has(value);
      if (!validLegacyValue) throw new Error('Choose valid account preferences.');
      continue;
    }
    if(key==='shortcuts'){values.shortcuts=normalizeShortcutPreferences(value);continue;}
    if(key==='videoVolume'){if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>1)throw new Error('Choose a valid video volume.');values.videoVolume=Math.round(value*100)/100;continue;}
    const valid = BOOLEAN_KEYS.has(key) ? typeof value === 'boolean' : key === 'seenReleaseVersion' ? typeof value==='string'&&value.length<=UPDATE_PREFERENCE_RULES.maxLength&&(value===''||UPDATE_PREFERENCE_RULES.pattern.test(value)) : key === 'language' ? ['en','ro','hu','pl','zh-CN'].includes(value) : key === 'timeFormat' ? ['24h','12h','system'].includes(value) : key === 'theme' ? typeof value==='string'&&THEME_KEYS.has(value) : key === 'colorMode' ? value === 'dark' || value === 'light' : key === 'soundVolume' ? Number.isInteger(value) && value >= 0 && value <= 100 : ['mediaLayout','forumLayout'].includes(key) && ['grid','list'].includes(value);
    if (!valid) throw new Error('Choose valid account preferences.');
    values[key] = ['sounds','gestures'].includes(key) ? true : key === 'soundVolume' ? 100 : key==='theme'?canonicalTheme(value):value;
  }
  return values;
}
function installPreferences(app,{db,auth,HttpError,emitUsers}) {
  function snapshot(userId) {
    const row = db.prepare('SELECT * FROM user_preferences WHERE userId=?').get(userId);
    const stored = row ? JSON.parse(row.preferences) : {};
    const active = Object.fromEntries(Object.keys(PREFERENCE_DEFAULTS).filter(key => Object.hasOwn(stored,key)).map(key => [key,stored[key]]));
    return { preferences: {...PREFERENCE_DEFAULTS,...active,colorMode:active.colorMode === 'light' ? 'light' : 'dark',theme:canonicalTheme(active.theme??PREFERENCE_DEFAULTS.theme),sounds:true,soundVolume:100,gestures:true}, revision: row?.revision || 0, updatedAt: row?.updatedAt || null };
  }
  app.get('/api/preferences',{ onRequest: auth },(req,res)=>res.send(snapshot(req.userId)));
  app.patch('/api/preferences',{ onRequest: auth },(req,res)=>{
    let patch;
    try { patch=normalizePreferences(req.body.preferences); } catch(error) { throw new HttpError(400,error.message); }
    // A stale tab can change settings without clearing a newer acknowledged release.
    if(Object.hasOwn(patch,'seenReleaseVersion')&&patch.seenReleaseVersion!==UPDATE_PREFERENCE_RULES.version)delete patch.seenReleaseVersion;
    const current=snapshot(req.userId),values={...current.preferences,...patch};
    if (Object.keys(patch).some(key=>(key==='shortcuts'?JSON.stringify(current.preferences[key])!==JSON.stringify(values[key]):current.preferences[key]!==values[key])) || !current.revision) {
      db.prepare('INSERT INTO user_preferences (userId,preferences,revision,updatedAt) VALUES (?,?,?,?) ON CONFLICT(userId) DO UPDATE SET preferences=excluded.preferences,revision=excluded.revision,updatedAt=excluded.updatedAt')
        .run(req.userId,JSON.stringify(values),current.revision+1,new Date().toISOString());
      const result=snapshot(req.userId);emitUsers([req.userId],'preferences:updated',result);return res.send(result);
    }
    res.send(current);
  });
  return {snapshot};
}
module.exports={PREFERENCE_DEFAULTS,normalizePreferences,installPreferences};
