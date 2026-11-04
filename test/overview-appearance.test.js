'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {normalizePreferences}=require('../server/preferences');
async function browser(name){await import('../scripts/browser-test-import.mjs');return import(pathToFileURL(path.join(process.env.NEXUS_TEST_BROWSER_MODULES,name)).href);}
function fixture(){
 const user={id:'u_owner',username:'owner',displayName:'Owner',status:'online',badges:[]};
 const server={id:'s_community',name:'Community',role:'owner',ownerId:user.id,rules:'# Rules',memberCount:1,channels:[{id:'c_one',name:'First',type:'text',category:'General',allowedRoleIds:[]}],roles:[],members:[{userId:user.id,role:'owner',roleIds:[]}],categories:[{id:'cat_one',name:'General',position:0}]};
 return {user,users:[user],servers:[server],dms:[],activeServer:server.id,activeConv:null,homeTab:'spaces',view:'home',messages:[],voice:[],collapsedCategories:{},config:{}};
}
test('overview and rules precede categories without joining editable channel/category data',async()=>{
 const UI=await browser('ui.js'),state=fixture(),before=JSON.stringify(state.servers[0].channels),markup=UI.sidebarMainMarkup(state);
 assert.ok(markup.indexOf('data-system-overview=')<markup.indexOf('data-category-id='));
 const system=markup.slice(markup.indexOf('<div class="server-system-channels"'),markup.indexOf('<div class="uncategorized-channels"'));
 assert.ok(system.indexOf('data-system-overview=')<system.indexOf('data-system-rules='));
 assert.match(system,/draggable="false"/);assert.match(system,/data-action="community-home"/);assert.match(system,/data-action="server-rules"/);assert.match(system,/aria-haspopup="dialog"/);assert.match(system,/aria-current="page"/);assert.doesNotMatch(system,/data-drag-channel|data-drop-channel|data-drop-category|data-drag-category/);
 assert.equal(JSON.stringify(state.servers[0].channels),before);assert.ok(UI.homeMarkup(state).includes('server-overview-header'));
 state.activeConv='c_one';state.view='chat';assert.doesNotMatch(UI.sidebarMainMarkup(state).split('data-system-overview=')[1].split('data-system-rules=')[0],/aria-current="page"/);
});
test('system contexts have only Open and server menus omit overview and rules',async()=>{
 const {contextMenuModel}=await browser('context-menu.js'),state=fixture();
 const overview=contextMenuModel(state,{kind:'overview',id:state.activeServer});assert.deepEqual(overview.items.map(item=>item.action),['community-home']);
 const menu=contextMenuModel(state,{kind:'server',id:state.activeServer});assert.ok(!menu.items.some(item=>item.action==='community-home'));
 const rules=contextMenuModel(state,{kind:'rules',id:state.activeServer});assert.deepEqual(rules.items.map(item=>item.action),['server-rules']);assert.equal(rules.items[0].serverId,state.activeServer);assert.ok(!menu.items.some(item=>item.action==='server-rules'));
 assert.equal(contextMenuModel(state,{kind:'overview',id:'s_not_joined'}),null);assert.equal(contextMenuModel(state,{kind:'rules',id:'s_not_joined'}),null);
});
test('overview and real last channels survive navigation storage while inaccessible history falls back to overview',async()=>{
 const {NAVIGATION_CONFIG,validChannelHistory,lastServerChannel,saveNavigation,readNavigation}=await browser('navigation.js'),state=fixture(),server=state.servers[0],key=NAVIGATION_CONFIG.overviewId;
 assert.equal(lastServerChannel(server,{}),null);
 const history=validChannelHistory(state.servers,{[server.id]:key,s_unknown:key});assert.deepEqual(history,{[server.id]:key});assert.equal(lastServerChannel(server,history),null);
 state.lastChannels=history;const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};saveNavigation(state,{local:storage,session:null});assert.deepEqual(readNavigation(state.user.id,{local:storage,session:null}).lastChannels,history);
 assert.equal(lastServerChannel(server,{[server.id]:'c_one'}).id,'c_one');server.channels=[];assert.deepEqual(validChannelHistory(state.servers,{[server.id]:'c_one'}),{});assert.equal(lastServerChannel(server,{}),null);
});
test('appearance exposes the original palette first, five colors and only Nexus/Orbit',async()=>{
 const {PALETTES,paletteTokens}=await browser('appearance.js'),{THEMES}=await browser('themes.js');assert.deepEqual(Object.keys(THEMES),['nexus','orbit']);assert.deepEqual(Object.keys(PALETTES),['coral','blue','violet','green','slate']);assert.equal(PALETTES.coral.name,'Original');assert.equal(paletteTokens('coral')['--accent'],'#ff8c84');
 for(const palette of Object.keys(PALETTES))for(const theme of Object.keys(THEMES))assert.deepEqual(normalizePreferences({palette,theme}),{palette,theme});
});
test('older saved colors and removed themes normalize consistently without rejecting an older open client',async()=>{
 const {enforcePreferences}=await browser('preferences.js');
 for(const palette of ['teal','gold','rose','ruby','ember','citrus','mint','arctic','indigo','plum','sand'])for(const theme of ['dusk','mono']){
  const server=normalizePreferences({palette,theme});assert.equal(server.theme,'nexus');assert.ok(['coral','blue','violet','green','slate'].includes(server.palette));const client=enforcePreferences({palette,theme});assert.equal(client.palette,server.palette);assert.equal(client.theme,server.theme);
 }
 assert.throws(()=>normalizePreferences({palette:'made-up'}));assert.throws(()=>normalizePreferences({theme:'made-up'}));
});
