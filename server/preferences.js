'use strict';

// Synced values follow an account; panel sizes and OS permissions stay local.
const UPDATE_PREFERENCE_RULES=Object.freeze({version:require('../package.json').version,maxLength:64,pattern:/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/});
const PREFERENCE_DEFAULTS = Object.freeze({ palette: 'coral', theme:'nexus', showScrollbars:true, sounds: true, soundVolume: 100, motion: true, gestures: true, mediaLayout: 'grid', forumLayout: 'grid', showTypingIndicators: true, sendTypingIndicators: true, showMessageTimestamps: true, spellcheck: true, spoilerUploads: false, language:'en', timeFormat:'24h', updateAnnouncements:true, seenReleaseVersion:'' });
const PALETTE_KEYS = new Set(['coral','blue','violet','green','slate']);
const RETIRED_PALETTES = Object.freeze({teal:'green',gold:'coral',rose:'coral',ruby:'coral',ember:'coral',citrus:'coral',mint:'green',arctic:'blue',indigo:'violet',plum:'violet',sand:'coral'});
const THEME_KEYS = new Set(['nexus','orbit','dusk','mono']);
const canonicalPalette = key => PALETTE_KEYS.has(key)?key:typeof key==='string'&&Object.hasOwn(RETIRED_PALETTES,key)?RETIRED_PALETTES[key]:'coral';
const canonicalTheme = key => key==='orbit'?'orbit':'nexus';
// Older open clients may send the retired density key during an update.
const RETIRED_KEYS = new Set(['compact']);
const BOOLEAN_KEYS = new Set(['updateAnnouncements','sounds','motion','gestures','showTypingIndicators','sendTypingIndicators','showMessageTimestamps','spellcheck','spoilerUploads','showScrollbars']);
function normalizePreferences(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch) || Object.keys(patch).length > Object.keys(PREFERENCE_DEFAULTS).length + RETIRED_KEYS.size) throw new Error('Choose valid account preferences.');
  const values = {};
  for (const [key,value] of Object.entries(patch)) {
    if (RETIRED_KEYS.has(key)) { if (typeof value !== 'boolean') throw new Error('Choose valid account preferences.'); continue; }
    const valid = BOOLEAN_KEYS.has(key) ? typeof value === 'boolean' : key === 'seenReleaseVersion' ? typeof value==='string'&&value.length<=UPDATE_PREFERENCE_RULES.maxLength&&(value===''||UPDATE_PREFERENCE_RULES.pattern.test(value)) : key === 'language' ? ['en','ro','hu','pl','zh-CN'].includes(value) : key === 'timeFormat' ? ['24h','12h','system'].includes(value) : key === 'theme' ? typeof value==='string'&&THEME_KEYS.has(value) : key === 'palette' ? typeof value==='string'&&(PALETTE_KEYS.has(value)||Object.hasOwn(RETIRED_PALETTES,value)) : key === 'soundVolume' ? Number.isInteger(value) && value >= 0 && value <= 100 : ['mediaLayout','forumLayout'].includes(key) && ['grid','list'].includes(value);
    if (!valid) throw new Error('Choose valid account preferences.');
    values[key] = ['sounds','gestures'].includes(key) ? true : key === 'soundVolume' ? 100 : key==='palette'?canonicalPalette(value):key==='theme'?canonicalTheme(value):value;
  }
  return values;
}
function installPreferences(app,{db,auth,HttpError,emitUsers}) {
  function snapshot(userId) {
    const row = db.prepare('SELECT * FROM user_preferences WHERE userId=?').get(userId);
    const stored = row ? JSON.parse(row.preferences) : {};
    const active = Object.fromEntries(Object.keys(PREFERENCE_DEFAULTS).filter(key => Object.hasOwn(stored,key)).map(key => [key,stored[key]]));
    return { preferences: {...PREFERENCE_DEFAULTS,...active,palette:canonicalPalette(active.palette??PREFERENCE_DEFAULTS.palette),theme:canonicalTheme(active.theme??PREFERENCE_DEFAULTS.theme),sounds:true,soundVolume:100,gestures:true}, revision: row?.revision || 0, updatedAt: row?.updatedAt || null };
  }
  app.get('/api/preferences',auth,(req,res)=>res.json(snapshot(req.userId)));
  app.patch('/api/preferences',auth,(req,res)=>{
    let patch;
    try { patch=normalizePreferences(req.body.preferences); } catch(error) { throw new HttpError(400,error.message); }
    // A stale tab can change settings without clearing a newer acknowledged release.
    if(Object.hasOwn(patch,'seenReleaseVersion')&&patch.seenReleaseVersion!==UPDATE_PREFERENCE_RULES.version)delete patch.seenReleaseVersion;
    const current=snapshot(req.userId),values={...current.preferences,...patch};
    if (Object.keys(patch).some(key=>current.preferences[key]!==values[key]) || !current.revision) {
      db.prepare('INSERT INTO user_preferences (userId,preferences,revision,updatedAt) VALUES (?,?,?,?) ON CONFLICT(userId) DO UPDATE SET preferences=excluded.preferences,revision=excluded.revision,updatedAt=excluded.updatedAt')
        .run(req.userId,JSON.stringify(values),current.revision+1,new Date().toISOString());
      const result=snapshot(req.userId);emitUsers([req.userId],'preferences:updated',result);return res.json(result);
    }
    res.json(current);
  });
  return {snapshot};
}
module.exports={PREFERENCE_DEFAULTS,normalizePreferences,installPreferences};
