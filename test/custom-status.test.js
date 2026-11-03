'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const WebSocket = require('ws');
const { createApp } = require('../server/app');
const { CONFIG } = require('../server/config');

// Disposable records only; no configured host database or external services.
const PASSWORD = 'custom-status-fixture-2026!';
const WAIT_MS = 4000;
let folder, instance, server, io, base, owner, member, peer, outsider, blocker, secondSession;
const clients = [];
const configuration = () => ({ ...CONFIG, databasePath: path.join(folder, 'nexus.sqlite'), uploadPath: path.join(folder, 'uploads'), authAttemptsPerMinute: 200, requestsPerMinute: 3000, mutationsPerMinute: 3000, mail: {}, push: { ...CONFIG.push, enabled: false } });
async function api(route, { cookie, method = 'GET', body, origin = base } = {}) {
  const response = await fetch(base + route, { method, headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
}
async function register(username) {
  const response = await api('/api/auth/register', { method: 'POST', body: { username, displayName: username, password: PASSWORD } });
  assert.equal(response.status, 201); return { ...response.data.user, cookie: response.cookie };
}
async function start() {
  instance = createApp(configuration(), { pushAutoStart: false, videoAutoStart: false });
  server = http.createServer(instance.app); io = instance.attachRealtime(server);
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}`;
}
async function stop() {
  for (const client of clients.splice(0)) client.ws.close();
  await new Promise(resolve => io.close(resolve)); instance.close();
}
function connect(cookie) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(base.replace('http:', 'ws:') + '/socket.io/?EIO=4&transport=websocket', { headers: { Origin: base, Cookie: cookie } });
    const events = [], waiters = [];
    const timer = setTimeout(() => { ws.close(); reject(new Error('Socket connection timed out.')); }, WAIT_MS);
    const client = { ws, events, wait(message) {
      return new Promise((done, fail) => {
        const waiter = { message, done: payload => { clearTimeout(timeout); done(payload); } };
        const timeout = setTimeout(() => { waiters.splice(waiters.indexOf(waiter), 1); fail(new Error('Custom status update did not arrive.')); }, WAIT_MS);
        waiters.push(waiter);
      });
    } };
    ws.on('error', reject);
    ws.on('message', bytes => {
      const packet = bytes.toString();
      if (packet.startsWith('0')) ws.send('40');
      else if (packet === '2') ws.send('3');
      else if (packet.startsWith('40')) { clearTimeout(timer); clients.push(client); resolve(client); }
      else if (packet.startsWith('42')) {
        const [event, payload] = JSON.parse(packet.slice(2)); events.push({ event, payload });
        if (event === 'user:updated' && payload.id === owner.id) for (const waiter of [...waiters]) {
          if (payload.customStatus === waiter.message) { waiters.splice(waiters.indexOf(waiter), 1); waiter.done(payload); }
        }
      }
    });
  });
}
before(async () => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-custom-status-')); await start();
  owner = await register('status_owner'); member = await register('status_member'); peer = await register('status_peer'); outsider = await register('status_outsider'); blocker = await register('status_blocker');
  await api('/api/servers', { cookie: owner.cookie, method: 'POST', body: { name: 'Status fixtures' } });
  const community = (await api('/api/bootstrap', { cookie: owner.cookie })).data.servers[0];
  for (const user of [member, blocker]) assert.equal((await api('/api/servers/join', { cookie: user.cookie, method: 'POST', body: { invite: community.invite } })).status, 200);
  assert.equal((await api('/api/dms', { cookie: owner.cookie, method: 'POST', body: { userId: peer.id } })).status, 200);
  assert.equal((await api(`/api/blocks/${owner.id}`, { cookie: blocker.cookie, method: 'PUT', body: {} })).status, 200);
  secondSession = (await api('/api/auth/login', { method: 'POST', body: { username: owner.username, password: PASSWORD } })).cookie;
});
after(async () => { await stop(); fs.rmSync(folder, { recursive: true, force: true }); });

test('blank defaults and the server-authoritative limit are available to existing clients', async () => {
  assert.equal(owner.customStatus, '');
  assert.equal((await api('/api/config')).data.maxCustomStatusLength, CONFIG.maxCustomStatusLength);
  assert.equal((await api('/api/bootstrap', { cookie: secondSession })).data.user.customStatus, '');
});
test('saving broadcasts to server members, DM peers and other sessions, respecting block and audience rules', async () => {
  const audience = await Promise.all([owner.cookie, secondSession, member.cookie, peer.cookie, outsider.cookie, blocker.cookie].map(connect));
  for (const client of audience) client.events.length = 0;
  const message = 'Building Nexus 🚀';
  const received = audience.slice(0, 4).map(client => client.wait(message));
  const result = await api('/api/profile', { cookie: owner.cookie, method: 'PATCH', body: { customStatus: '  Building Nexus 🚀 \n ' } });
  assert.equal(result.status, 200); assert.equal(result.data.user.customStatus, message);
  for (const user of await Promise.all(received)) { assert.equal(user.customStatus, message); assert.equal(user.passwordHash, undefined); }
  // A subsequent round trip ensures the earlier broadcast has been delivered.
  await api('/api/bootstrap', { cookie: member.cookie });
  for (const client of audience.slice(4)) assert.equal(client.events.some(item => item.event === 'user:updated' && item.payload.customStatus === message), false);
  assert.equal(audience[1].events.some(item => item.event === 'preferences:status'), false);
  assert.equal(instance.db.prepare('SELECT customStatus FROM users WHERE id=?').get(owner.id).customStatus, message);
  for (const user of [member, peer]) assert.equal((await api('/api/bootstrap', { cookie: user.cookie })).data.users.find(item => item.id === owner.id).customStatus, message);
  const search = await api('/api/users?q=@status_owner', { cookie: peer.cookie });
  assert.equal(search.data.users[0].customStatus, message);
});
test('presence and normal profile edits preserve custom text, and custom edits preserve presence', async () => {
  let result = await api('/api/profile', { cookie: owner.cookie, method: 'PATCH', body: { status: 'dnd', bio: 'Retained bio', displayName: 'Updated display' } });
  assert.equal(result.data.user.customStatus, 'Building Nexus 🚀');
  result = await api('/api/profile', { cookie: secondSession, method: 'PATCH', body: { customStatus: 'Focused on the next release' } });
  assert.equal(result.status, 200); assert.equal(result.data.user.status, 'dnd'); assert.equal(result.data.user.bio, 'Retained bio');
  const row = instance.db.prepare('SELECT * FROM users WHERE id=?').get(owner.id);
  assert.equal(row.status, 'dnd'); assert.equal(row.displayName, 'Updated display'); assert.equal(row.username, owner.username);
});
test('authentication, request protection, type and length checks reject invalid custom status without modifying it', async () => {
  assert.equal((await api('/api/profile', { method: 'PATCH', body: { customStatus: 'Unsigned' } })).status, 401);
  assert.equal((await api('/api/profile', { cookie: owner.cookie, method: 'PATCH', origin: 'https://untrusted.test', body: { customStatus: 'Forged' } })).status, 403);
  for (const customStatus of [null, 42, {}, [], 'x'.repeat(CONFIG.maxCustomStatusLength + 1), '\0hidden', '\u202espoofed']) {
    assert.equal((await api('/api/profile', { cookie: owner.cookie, method: 'PATCH', body: { customStatus } })).status, 400);
  }
  assert.equal(instance.db.prepare('SELECT customStatus FROM users WHERE id=?').get(owner.id).customStatus, 'Focused on the next release');
});
test('empty save, whitespace save and Reset remove the persisted status for other sessions and members', async () => {
  for (const value of ['', ' \t\n ']) {
    const seen = clients.slice(0, 4).map(client => client.wait(''));
    const result = await api('/api/profile', { cookie: secondSession, method: 'PATCH', body: { customStatus: value } });
    assert.equal(result.status, 200); assert.equal(result.data.user.customStatus, ''); await Promise.all(seen);
    assert.equal((await api('/api/bootstrap', { cookie: member.cookie })).data.users.find(item => item.id === owner.id).customStatus, '');
  }
  assert.equal(instance.db.prepare('SELECT customStatus FROM users WHERE id=?').get(owner.id).customStatus, '');
});
test('custom status broadcasts are rate limited per account, including attempts to change another account ID', async () => {
  for (let index = 0; index < CONFIG.customStatusUpdatesPerMinute; index++) {
    const result = await api('/api/profile', { cookie: outsider.cookie, method: 'PATCH', body: { customStatus: `Update ${index}`, id: owner.id } });
    assert.equal(result.status, 200); assert.equal(result.data.user.id, outsider.id);
  }
  assert.equal((await api('/api/profile', { cookie: outsider.cookie, method: 'PATCH', body: { customStatus: 'Too many' } })).status, 429);
  assert.equal(instance.db.prepare('SELECT customStatus FROM users WHERE id=?').get(owner.id).customStatus, '');
});
test('saved custom status and account data survive a complete backend restart', async () => {
  const message = 'Back tomorrow ✨';
  assert.equal((await api('/api/profile', { cookie: owner.cookie, method: 'PATCH', body: { customStatus: message } })).status, 200);
  await stop(); await start();
  for (const cookie of [owner.cookie, secondSession, member.cookie, peer.cookie]) {
    const snapshot = await api('/api/bootstrap', { cookie });
    assert.equal(snapshot.status, 200); assert.equal(snapshot.data.users.find(user => user.id === owner.id).customStatus, message);
  }
  const row = instance.db.prepare('SELECT * FROM users WHERE id=?').get(owner.id);
  assert.equal(row.bio, 'Retained bio'); assert.equal(row.status, 'dnd'); assert.equal(row.username, owner.username);
});
