'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { supportsBun, assertSupportedBun } = require('../scripts/require-bun');
const { digest, jsonDigest, verifyRelease } = require('../server/release');

function releaseFixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-startup-'));
  const project = { name: 'nexus-chat', version: '2.64.0', dependencies: { fastify: '5.12.10' } };
  const lock = { lockfileVersion: 1, workspaces: { '': project }, packages: { fastify: ['fastify@5.12.10', '', {}, 'sha512-fixture-only'] } };
  const files = { 'package.json': JSON.stringify(project, null, 2), 'bun.lock': JSON.stringify(lock), 'bunfig.toml': '[test]\\n' };
  for (const name of ['server.js','public/app.js','public/ui.js','public/styles.css','public/media-ui.js']) files[name] = 'fixture ' + name;
  for (const [name, body] of Object.entries(files)) { const file = path.join(root, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, body); }
  const entries = Object.fromEntries(Object.entries(files).map(([name, body]) => [name, {
    bytes: Buffer.byteLength(body), sha256: digest(body), ...(name === 'package.json' ? { jsonSha256: jsonDigest(body) } : {}),
  }]));
  fs.writeFileSync(path.join(root, 'release.json'), JSON.stringify({ format: 1, version: project.version, files: entries }));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, lock, writeLock: value => fs.writeFileSync(path.join(root, 'bun.lock'), value) };
}

test('launchers only accept a supported Bun release', () => {
  for (const version of ['1.5.0','1.5.2','v1.6.1']) assert.equal(supportsBun(version), true, version);
  for (const version of ['0.9.4','1.4.99','1.5.0-rc.1','1','invalid']) assert.equal(supportsBun(version), false, version);
  assert.doesNotThrow(() => assertSupportedBun('1.5.0', 'test-bun'));
  assert.throws(() => assertSupportedBun('1.3.0', 'old-bun'), /Detected 1\.3\.0 at old-bun/);
});

test('the actual runtime check reports the launcher executable', () => {
  const result = spawnSync(process.execPath, [path.join(__dirname, '../scripts/require-bun.js')], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.ok(result.stdout.includes(process.versions.bun)); assert.ok(result.stdout.includes(process.execPath));
  assert.equal(result.stderr, '');
});

test('the frozen Bun lock pins every direct production and development dependency', () => {
  const project = require('../package.json');
  const lock = Bun.JSONC.parse(fs.readFileSync(path.join(__dirname, '../bun.lock'), 'utf8'));
  assert.equal(lock.workspaces[''].name, project.name);
  for (const group of ['dependencies','devDependencies']) {
    assert.deepEqual(lock.workspaces[''][group], project[group]);
    for (const [name, version] of Object.entries(project[group])) assert.equal(lock.packages[name][0], name + '@' + version);
  }
  assert.ok(!lock.packages.express && !lock.packages.multer);
});

test('package metadata can be reformatted while complete release checks stay byte-exact', t => {
  const fixture = releaseFixture(t), filename = path.join(fixture.root, 'package.json');
  const project = JSON.parse(fs.readFileSync(filename, 'utf8'));
  fs.writeFileSync(filename, JSON.stringify(Object.fromEntries(Object.entries(project).reverse()), null, 4).replace(/\n/g, '\r\n'));
  assert.equal(verifyRelease(fixture.root).version, project.version);
  assert.throws(() => verifyRelease(fixture.root, { all: true }), /package\.json/);
});

test('changed dependency versions, sources and integrity or a missing lock stop startup', t => {
  const fixture = releaseFixture(t);
  for (const [index, value] of [[0,'fastify@0.0.0'],[1,'file:unexpected'],[3,'sha512-changed']]) {
    const changed = structuredClone(fixture.lock); changed.packages.fastify[index] = value; fixture.writeLock(JSON.stringify(changed));
    assert.throws(() => verifyRelease(fixture.root), /replace bun\.lock/);
  }
  fixture.writeLock('broken'); assert.throws(() => verifyRelease(fixture.root), /bun\.lock/);
  fs.unlinkSync(path.join(fixture.root, 'bun.lock')); assert.throws(() => verifyRelease(fixture.root), /bun\.lock is missing/);
});

test('JSON tolerance does not bypass mixed executable source checks', t => {
  const fixture = releaseFixture(t); fs.writeFileSync(path.join(fixture.root, 'public/app.js'), 'old UI');
  assert.throws(() => verifyRelease(fixture.root), /mixed-version files: public\/app\.js/);
});

test('automatic launcher resources leave host memory headroom and bound the worker pool', () => {
  const { launchResources } = require('../scripts/runtime-options');
  const smallHost = launchResources({}, { memoryMiB: 1024, parallelism: 1 });
  assert.equal(smallHost.heapMiB, 576);
  assert.equal(smallHost.workers, 4);
  assert.equal(smallHost.priority, 'normal');
  const desktop = launchResources({}, { memoryMiB: 16384, parallelism: 16 });
  assert.equal(desktop.heapMiB, 3072);
  assert.equal(desktop.workers, 8);
});

test('launcher resource settings accept exact overrides and reject malformed values', () => {
  const { launchResources } = require('../scripts/runtime-options');
  const host = { memoryMiB: 8192, parallelism: 4 };
  assert.deepEqual(launchResources({ NEXUS_HEAP_MB: '768', UV_THREADPOOL_SIZE: '6', NEXUS_CPU_PRIORITY: 'below-normal' }, host),
    { heapMiB: 768, workers: 6, priority: 'below-normal' });
  assert.throws(() => launchResources({ NEXUS_HEAP_MB: '3 GB' }, host), /NEXUS_HEAP_MB/);
  assert.throws(() => launchResources({ NEXUS_HEAP_MB: '0' }, host), /NEXUS_HEAP_MB/);
  assert.throws(() => launchResources({ UV_THREADPOOL_SIZE: '33' }, host), /UV_THREADPOOL_SIZE/);
  assert.throws(() => launchResources({ NEXUS_CPU_PRIORITY: 'realtime' }, host), /NEXUS_CPU_PRIORITY/);
});
