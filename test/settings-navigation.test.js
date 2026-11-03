'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Import the delivered browser modules, including their shared navigation.
const PUBLIC = path.join(__dirname, '../public');
const modules = new Map();
function sourceURL(name) {
  if (modules.has(name)) return modules.get(name);
  let source = fs.readFileSync(path.join(PUBLIC, name), 'utf8');
  const imports = [...new Set([...source.matchAll(/['"](.\/[^'"\n]+\.js)['"]/g)].map(match => match[1]))];
  for (const relative of imports) {
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(name), relative));
    const url = JSON.stringify(sourceURL(target));
    source = source.split("'" + relative + "'").join(url).split('"' + relative + '"').join(url);
  }
  const url = 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
  modules.set(name, url); return url;
}
const browserModule = name => import(sourceURL(name));
function fixture() {
  const user = { id:'user', username:'member', displayName:'Member', createdAt:'2026-01-01', status:'online', badges:[] };
  const channel = { id:'channel', name:'general', topic:'A topic', type:'text', allowedRoleIds:['role'], allowAttachments:true, slowmodeSeconds:15 };
  const server = { id:'server', name:'Community', role:'owner', channels:[channel], categories:[], roles:[{id:'role',name:'Member'}], members:[{userId:user.id,role:'owner',roleIds:[]}] };
  return { user, users:[user], servers:[server], dms:[], config:{maxProfileBytes:5*1024**3,maxServerImageBytes:5*1024**3,maxServerRulesLength:32000}, activeServer:server.id };
}
test('account sections use one vertical sidebar with labelled panels and button-only navigation', async () => {
  const ui = await browserModule('ui.js'), state = fixture();
  const html = ui.settingsMarkup(state,'profile',{},state.user);
  assert.match(html,/class="settings-sidebar"/);
  assert.match(html,/role="tablist" aria-orientation="vertical"/);
  assert.equal((html.match(/data-action="settings-tab"/g)||[]).length,6);
  assert.match(html,/id="settings-page"[^>]*role="tabpanel"[^>]*aria-labelledby="settings-page-tab-profile"/);
  assert.equal((html.match(/type="button" id="settings-page-tab-/g)||[]).length,6);
  assert.ok(!html.includes('account-tabs'));
  assert.match(html,/aria-controls="settings-page-navigation" aria-expanded="false"/);
});
test('server navigation keeps permission-filtered sections and stable page identities', async () => {
  const community = await browserModule('community-ui.js'), state = fixture(), server = state.servers[0];
  const owner = community.serverAdminMarkup(state,server,server,'general',null,null);
  assert.equal((owner.match(/data-action="server-tab"/g)||[]).length,8);
  assert.match(owner,/id="server-settings-page"/);
  const moderator = { ...server, role:'member', permissions:{manageChannels:true} };
  const limited = community.serverAdminMarkup(state,moderator,moderator,'general',null,null);
  assert.equal((limited.match(/data-action="server-tab"/g)||[]).length,2);
  assert.ok(limited.includes('data-tab="channels"'));assert.ok(limited.includes('data-tab="categories"'));
  assert.ok(!limited.includes('data-tab="permissions"'));assert.ok(!limited.includes('data-tab="members"'));
});
test('channel sections retain one form and all existing text-channel controls', async () => {
  const community = await browserModule('community-ui.js'), state = fixture(), server = state.servers[0];
  const html = community.channelSettingsMarkup(server,server.channels[0]);
  assert.equal((html.match(/<form /g)||[]).length,1);
  assert.equal((html.match(/data-settings-panel="/g)||[]).length,3);
  for (const name of ['name','topic','type','icon','coverCrop','cover','category','private','allowedRoleIds','readOnly','allowAttachments','slowmodeSeconds'])
    assert.ok(html.includes('name="'+name+'"'),name);
  assert.match(html,/data-settings-panel="permissions"[^>]*hidden/);
  assert.match(html,/data-settings-panel="behavior"[^>]*hidden/);
  assert.ok(html.includes('value="role" checked'));
  assert.ok(html.includes('value="15"'));assert.ok(!html.includes('name="userLimit"'));
  assert.match(html,/data-action="delete-channel"/);
});
test('voice channels preserve their media controls and channel names stay escaped', async () => {
  const community = await browserModule('community-ui.js'), state = fixture(), server = state.servers[0];
  const html = community.channelSettingsMarkup(server,{...server.channels[0],type:'voice',allowMedia:true,userLimit:5,name:'<img src=x onerror=alert(1)>'});
  assert.ok(html.includes('name="allowMedia"'));assert.ok(html.includes('name="userLimit" value="5"'));
  assert.ok(!html.includes('name="slowmodeSeconds"'));assert.ok(!html.includes('name="readOnly"'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));assert.ok(!html.includes('<img src=x'));
  assert.match(html,/data-tab="behavior"[^>]*>[\s\S]*Voice &amp; video/);
});
