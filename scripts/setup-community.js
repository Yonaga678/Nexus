'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { CONFIG } = require('../server/config');
const { openDatabase } = require('../server/database');
const { createCommunityInstaller } = require('../server/community-template');

// Local setup defaults. Backups live beside the configured database, never inside uploads.
const SETUP = Object.freeze({ manifest: path.join(__dirname,'../setup/community.json'), backupFolder: 'community-backups', fileMode: 0o600, directoryMode: 0o700 });

function backupDatabase(db, databasePath) {
  const folder = path.join(path.dirname(databasePath),SETUP.backupFolder);
  fs.mkdirSync(folder,{ recursive: true, mode: SETUP.directoryMode });
  const filename = path.join(folder,`before-community-${new Date().toISOString().replace(/[:.]/g,'-')}-${randomUUID()}.sqlite`);
  try {
    // SQLite creates a consistent standalone snapshot, including committed WAL contents.
    db.prepare('VACUUM INTO ?').run(filename);
    fs.chmodSync(filename,SETUP.fileMode);
    return filename;
  } catch (error) { fs.rmSync(filename,{ force: true }); throw new Error(`Could not create the community backup: ${error.message}`); }
}

// Explicit local setup only; normal startup and account registration never import a server.
function setupCommunity(manifest = SETUP.manifest, config = CONFIG, options = {}) {
  const manifestPath = path.resolve(manifest), databasePath = config.databasePath;
  if (!fs.existsSync(manifestPath)) throw new Error('The community JSON file could not be found.');
  if (!fs.existsSync(databasePath)) throw new Error('Start Nexus and identify your creator account first, then stop Nexus and run community setup. No database was created.');
  const setupConfig = { ...config, communityTemplatePath: manifestPath };
  let preview = new DatabaseSync(databasePath,{ readOnly: true }), db, backup = '';
  try {
    const creatorId = preview.prepare("SELECT value FROM app_settings WHERE key='creatorUserId'").get()?.value;
    if (!creatorId || !preview.prepare('SELECT 1 FROM users WHERE id=?').get(creatorId)) throw new Error('Identify your creator account in Nexus first, then stop Nexus and run community setup.');
    const plan = createCommunityInstaller(preview,setupConfig).plan(creatorId,options), result = { ...plan.summary, backup, dryRun: options.dryRun === true };
    if (result.action === 'deleted') throw new Error('This imported community was deliberately deleted. Run setup-community.bat, setup-community.sh, or npm run setup:community -- --recreate to build a fresh prepared community.');
    if (options.dryRun === true) {
      console.info('[Nexus] Community preview:',JSON.stringify(result,null,2));
      return result;
    }
    if (result.action !== 'unchanged') backup = backupDatabase(preview,databasePath);
    preview.close(); preview = null;
    if (result.action !== 'unchanged') {
      db = openDatabase(databasePath);
      result.serverId = createCommunityInstaller(db,setupConfig).install(creatorId,options);
    }
    if (backup) console.info('[Nexus] Database backup:',backup);
    console.info('[Nexus] Community ready:',result.name,`· ${result.channels} channels · ${result.roles} roles · ${result.addedPosts} new guides · ${result.updatedPosts} refreshed guides.`);
    if (result.preserved.length) console.info('[Nexus] Preserved custom fields or posts:',result.preserved.length);
    console.info(result.action === 'unchanged' ? '[Nexus] This community revision was already applied. No changes or extra backup were made.' : result.action === 'recreate' ? '[Nexus] A fresh community was recreated from the prepared bundle. Restart Nexus to open it.' : '[Nexus] Restart Nexus to open your community. Existing conversations, memberships and custom content are kept.');
    return { ...result, backup };
  } finally { preview?.close(); db?.close(); }
}

function parseArguments(args) {
  let manifest = SETUP.manifest, supplied = false, dryRun = false, recreate = false, help = false;
  for (const arg of args) {
    if (arg === '--dry-run') dryRun = true;
    else if (arg === '--recreate') recreate = true;
    else if (arg === '--help' || arg === '-h') help = true;
    else if (arg.startsWith('-') || supplied) throw new Error('Use: node scripts/setup-community.js [path/to/community.json] [--dry-run] [--recreate]');
    else { manifest = arg; supplied = true; }
  }
  return { manifest, dryRun, recreate, help };
}

if (require.main === module) {
  try {
    const options = parseArguments(process.argv.slice(2));
    if (options.help) console.info('Stop Nexus first. Run setup-community.bat on Windows or ./setup-community.sh on Linux/macOS.\nThe launchers include --recreate: a deleted earlier import is rebuilt from the prepared bundle. Existing communities are never deleted or reset by this option.\nFor direct Node/npm commands, add --recreate explicitly to rebuild a deleted import.\nOptional: --dry-run previews without writes; a JSON path selects another local bundle.\nAn automatic database snapshot is kept beside DATABASE_PATH before changes. Existing uploads are retained.');
    else setupCommunity(options.manifest,CONFIG,options);
  } catch (error) { console.error('[Nexus community setup]',error.message); process.exitCode = 1; }
}
module.exports = { setupCommunity, parseArguments };
