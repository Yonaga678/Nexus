'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {PREFERENCE_DEFAULTS,normalizePreferences}=require('../server/preferences');
async function browser(name){await import('../scripts/browser-test-import.mjs');return import(pathToFileURL(path.join(process.env.NEXUS_TEST_BROWSER_MODULES,name)).href);}

test('account preferences accept only supported languages and clock formats, keeping legacy defaults',()=>{
  assert.equal(PREFERENCE_DEFAULTS.language,'en');assert.equal(PREFERENCE_DEFAULTS.timeFormat,'24h');
  for(const language of ['en','ro','hu','pl','zh-CN'])for(const timeFormat of ['24h','12h','system'])assert.deepEqual(normalizePreferences({language,timeFormat}),{language,timeFormat});
  for(const language of ['zh','EN','fr','../../x',null,{},1])assert.throws(()=>normalizePreferences({language}),/valid account preferences/);
  for(const timeFormat of ['12','auto',true,null,{}])assert.throws(()=>normalizePreferences({timeFormat}),/valid account preferences/);
  assert.deepEqual(normalizePreferences({language:'ro',motion:false}),{language:'ro',motion:false});
});

test('translated markup escapes source text, preserves attributes and never translates user content',async()=>{
  const {configureLocale,html,t}=await browser('i18n.js');
  const escape=value=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const user='Settings <img src=x onerror=alert(1)> \uE0000\uE001',safe=escape(user);
  configureLocale({language:'ro',timeFormat:'24h'});
  const output=html`<button class="Settings" data-title="Settings" title="Settings" aria-label="Delete ${safe} role">Settings</button><p>${safe}</p><code>Settings</code>`;
  assert.ok(output.includes('class="Settings" data-title="Settings"'));
  assert.ok(output.includes('title="Setări"'));
  assert.ok(output.includes('aria-label="Șterge rolul '+safe+'"'));
  assert.ok(output.includes('>Setări</button>'));
  assert.ok(output.includes('<p>'+safe+'</p><code>Settings</code>'));
  assert.ok(!output.includes('<img'));
  assert.equal(html`<small>to send &nbsp;·&nbsp;</small>`,'<small>pentru a trimite · </small>');
  assert.equal(html`<input aria-valuetext="${50} percent">`,'<input aria-valuetext="50 la sută">');
  assert.equal(t('Unknown source phrase'),'Unknown source phrase');
  assert.equal(t('Matching settings: {0}',[3]),'Setări găsite: 3');
  configureLocale({language:'en'});
  assert.equal(html`<p title="Settings">Settings ${safe}</p>`,'<p title="Settings">Settings '+safe+'</p>');
});

test('all four catalogs contain the same complete phrases and preserve numbered and welcome placeholders',async()=>{
  const {TRANSLATIONS}=await browser('locales.js');const first=Object.keys(TRANSLATIONS.ro).sort();assert.ok(first.length>1100);
  for(const [language,catalog]of Object.entries(TRANSLATIONS)){
    assert.deepEqual(Object.keys(catalog).sort(),first,language);
    for(const [source,translated]of Object.entries(catalog)){
      assert.ok(translated.length>0,language+' empty '+source);
      assert.deepEqual((translated.match(/\{\d+\}/g)||[]).sort(),(source.match(/\{\d+\}/g)||[]).sort(),language+' '+source);
      for(const name of ['user','server','memberCount'])assert.equal((translated.match(new RegExp('\\{'+name+'\\}','g'))||[]).length,(source.match(new RegExp('\\{'+name+'\\}','g'))||[]).length,language+' '+source);
    }
  }
});

test('locale and clock preferences format midnight, noon, profile dates and moderation dates consistently',async()=>{
  const {configureLocale,currentLanguage}=await browser('i18n.js');const time=await browser('date-time.js');
  const oldTZ=process.env.TZ;process.env.TZ='UTC';
  try{
    for(const language of ['en','ro','hu','pl','zh-CN']){
      configureLocale({language,timeFormat:'24h'});assert.equal(time.formatTime('2026-01-02T00:05:00Z'),'00:05');assert.equal(time.formatTime('2026-01-02T14:30:00Z'),'14:30');
      const date=time.formatDate('2026-01-02T14:30:00Z');assert.ok(date.includes('2026'));assert.ok(time.formatDateTime('2026-01-02T14:30:00Z').includes('14:30'));assert.ok(time.formatMonthYear('2026-01-02').includes('2026'));
      configureLocale({language,timeFormat:'12h'});assert.match(time.formatTime('2026-01-02T00:05:00Z'),/12:05/);assert.match(time.formatTime('2026-01-02T12:05:00Z'),/12:05/);assert.match(time.formatTime('2026-01-02T14:30:00Z'),/02:30/);
      configureLocale({language,timeFormat:'system'});assert.ok(time.formatTime('2026-01-02T14:30:00Z'));
    }
    assert.equal(time.formatTime('invalid'),'');configureLocale({language:'../../bad',timeFormat:'bad'});assert.equal(currentLanguage(),'en');assert.equal(time.formatTime('2026-01-02T14:30:00Z'),'14:30');
  }finally{if(oldTZ===undefined)delete process.env.TZ;else process.env.TZ=oldTZ;configureLocale({language:'en',timeFormat:'24h'});}
});

test('settings search uses permitted sections, localized or accent-free words and source names',async()=>{
  const {configureLocale}=await browser('i18n.js'),{settingsSearchEntries,findSettings}=await browser('settings-search.js');
  const tabs=[['profile','Your profile'],['preferences','Preferences'],['appearance','Appearance']];const entries=settingsSearchEntries('settings',tabs);
  configureLocale({language:'ro'});
  assert.equal(findSettings(entries,'limba')[0].selector,'#pref-language');assert.equal(findSettings(entries,'Language')[0].selector,'#pref-language');assert.equal(findSettings(entries,'ora')[0].tab,'preferences');
  assert.equal(findSettings(entries,'ciorna-secretă').length,0);
  const restricted=settingsSearchEntries('server-settings',[['channels','Channels']]);assert.equal(findSettings(restricted,'server rules').length,0);assert.ok(findSettings(restricted,'channels').length>0);
  configureLocale({language:'zh-CN'});assert.equal(findSettings(entries,'语言')[0].selector,'#pref-language');configureLocale({language:'en'});
});

test('queued language choices survive offline reloads and a late response cannot overwrite another account',async t=>{
  const {PreferenceSync,SYNC_DEFAULTS,enforcePreferences}=await browser('preferences.js');const store=new Map(),oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),oldNavigator=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>store.get(key)||null,setItem:(key,value)=>store.set(key,value)}});Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:false}});
  let apply,lastRelease;const request=()=>new Promise(resolve=>{lastRelease=resolve;});
  const sync=new PreferenceSync({request,onApply:value=>{apply=value;},onStatus(){}});t.after(()=>{sync.detach();if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else delete globalThis.localStorage;if(oldNavigator)Object.defineProperty(globalThis,'navigator',oldNavigator);else delete globalThis.navigator;});
  const snapshot={revision:1,preferences:{...SYNC_DEFAULTS}};sync.attach('first',snapshot,SYNC_DEFAULTS);sync.queue({...SYNC_DEFAULTS,language:'hu',timeFormat:'12h'});sync.detach();sync.attach('first',snapshot,SYNC_DEFAULTS);assert.equal(apply.language,'hu');assert.equal(apply.timeFormat,'12h');
  globalThis.navigator.onLine=true;const flight=sync.flush();sync.detach();sync.attach('second',snapshot,SYNC_DEFAULTS);assert.equal(apply.language,'en');lastRelease({revision:2,preferences:{...SYNC_DEFAULTS,language:'hu',timeFormat:'12h'}});await flight;assert.equal(apply.language,'en');assert.equal(sync.userId,'second');assert.equal(enforcePreferences({language:'wrong',timeFormat:'wrong'}).language,'en');
});
