'use strict';

// The minimum is shared by the launchers, preflight and package manager.
const MINIMUM_BUN = require('../package.json').engines.bun.slice(2);
function supportsBun(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) return false;
  const minimum = MINIMUM_BUN.split('.').map(Number);
  for (let index = 0; index < minimum.length; index++) {
    const value = Number(match[index + 1]);
    if (value !== minimum[index]) return value > minimum[index];
  }
  return true;
}
function assertSupportedBun(version = process.versions.bun, executable = process.execPath) {
  if (!supportsBun(version)) throw new Error(`Nexus requires Bun ${MINIMUM_BUN} or later. Detected ${version || 'another runtime'} at ${executable}.`);
}
if (require.main === module) {
  try { assertSupportedBun(); console.info(`[Nexus] Bun ${process.versions.bun} (${process.execPath})`); }
  catch (error) { console.error('[Nexus runtime]', error.message); process.exitCode = 1; }
}
module.exports = { MINIMUM_BUN, supportsBun, assertSupportedBun };
