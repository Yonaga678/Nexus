'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {VERSION,ROOT,verifyRelease}=require('../server/release');
const {assertSupportedBun}=require('./require-bun');

// Read-only deployment checks. No account, file, token, mail or push is changed.
const PREFLIGHT_LIMITS=Object.freeze({minimumFreeBytes:128*1024**2,schemaVersion:20});
function inside(candidate,parent){const relative=path.relative(parent,candidate);return relative===''||relative!=='..'&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative);}
function nearestDirectory(filename){let current=path.resolve(filename);while(!fs.existsSync(current)){const parent=path.dirname(current);if(parent===current)break;current=parent;}return current;}
function inspectDeployment(config,{root=ROOT,verify=true}={}){
 const checks=[],add=(name,status,detail)=>checks.push({name,status,detail});
 try{assertSupportedBun();add('Bun runtime','pass','Supported runtime.');}catch{add('Bun runtime','fail','Use Bun 1.5.0 or later.');}
 if(verify){try{verifyRelease(root);add('Release integrity','pass','Application source and dependency metadata match this release.');}catch{add('Release integrity','fail','Restore the complete application files from one release; retain private settings and storage.');}}
 let origin;try{origin=new URL(config.publicOrigin);if(origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)origin=null;}catch{}
 if(!origin||origin.protocol!=='https:')add('Public HTTPS origin','fail','Set PUBLIC_ORIGIN to the exact public HTTPS origin without a path.');else add('Public HTTPS origin','pass','An HTTPS origin is configured.');
 add('Secure cookies',config.secureCookies?'pass':'fail',config.secureCookies?'Session and request-proof cookies require HTTPS.':'Set SECURE_COOKIES=true for a public HTTPS deployment.');
 const trusted=config.trustProxy;
 add('Reverse proxy',Array.isArray(trusted)?'pass':'warn',Array.isArray(trusted)?'Only configured proxy IP ranges are trusted.':trusted?'Prefer TRUST_PROXY=loopback or explicit proxy IP/CIDR ranges.':'Forwarded headers are ignored. Configure the actual proxy peer if HTTPS terminates upstream.');
 add('Backend binding',['127.0.0.1','::1','localhost'].includes(config.host)?'pass':'warn',['127.0.0.1','::1','localhost'].includes(config.host)?'The backend listens on loopback.':'Restrict direct access to the Node port with the host firewall and trusted proxy configuration.');
 const publicPath=path.join(root,'public');
 add('Private storage',inside(config.databasePath,publicPath)||inside(config.uploadPath,publicPath)?'fail':'pass','The database and upload directories must be outside public/.');
 for(const [label,filename]of[['Database disk',path.dirname(config.databasePath)],['Upload disk',config.uploadPath]]){
  try{const directory=nearestDirectory(filename);if(!fs.statSync(directory).isDirectory())throw new Error('Storage must be a directory.');const stats=fs.statfsSync(directory,{bigint:true}),available=stats.bavail*stats.bsize,minimum=BigInt(config.uploadMinFreeBytes??PREFLIGHT_LIMITS.minimumFreeBytes);fs.accessSync(directory,fs.constants.W_OK);add(label,available>=minimum?'pass':'fail',available>=minimum?'Writable storage has the configured free-space reserve.':'Free disk space is below the configured upload reserve.');}catch{add(label,'fail','Check directory existence, write permissions and disk availability.');}
 }
 if(fs.existsSync(config.databasePath)){
  let db;try{db=new DatabaseSync(config.databasePath,{readOnly:true});const integrity=db.prepare('PRAGMA quick_check').all(),foreignKeys=db.prepare('PRAGMA foreign_key_check').all(),version=db.prepare('PRAGMA user_version').get().user_version;
   add('Database integrity',integrity.length===1&&integrity[0].quick_check==='ok'&&!foreignKeys.length?'pass':'fail','Read-only SQLite quick check and foreign-key checks completed.');
   add('Database schema',version<=PREFLIGHT_LIMITS.schemaVersion?'pass':'fail',version<=PREFLIGHT_LIMITS.schemaVersion?'Schema is supported; additive indexes are installed during startup.':'This database belongs to a newer application release.');
  }catch{add('Database integrity','fail','The database could not be checked. Stop the service and inspect a backup before retrying.');}finally{db?.close();}
 }else add('Database integrity','warn','The configured database is absent; first startup will create an empty installation. Verify the intended data path.');
 const relays=config.iceServers.filter(server=>[].concat(server.urls).some(url=>/^turns?:/i.test(url)));
 const authenticated=relays.filter(server=>config.turnSharedSecret || (server.username && server.credential));
 if(!authenticated.length)add('TURN relay',config.iceTransportPolicy==='relay'?'fail':'warn',
   'Set an authenticated TURN endpoint before relying on global calls. Relay-only mode requires one.');
 else {
   add('TURN relay','pass','An authenticated relay is configured. Test a real call across networks.');
   if(!config.turnSharedSecret)add('TURN credentials','warn','Static relay credentials are visible to signed-in browsers. Prefer short-lived credentials when the provider supports them.');
   if(authenticated.length!==relays.length)add('TURN endpoints','warn','At least one relay entry lacks authentication.');
 }
 const smtp=Boolean(config.mail.host&&config.mail.from);
 add('Recovery delivery',smtp?'pass':'warn',smtp?'SMTP is configured; verify delivery separately.':'Email recovery is not configured. Recovery codes and host-assisted recovery remain available.');
 add('Registration','warn',config.registrationOpen?'Registration is open. Set admission limits appropriate to your moderation and storage budget.':'Public registration is closed.');
 return{version:VERSION,ok:checks.every(check=>check.status!=='fail'),checks};
}
if(require.main===module){
 try{const {CONFIG}=require('../server/config');const result=inspectDeployment(CONFIG);if(process.argv.includes('--json'))console.log(JSON.stringify(result,null,2));else{console.log(`Nexus ${result.version} deployment checks`);for(const check of result.checks)console.log(`[${check.status.toUpperCase()}] ${check.name}: ${check.detail}`);console.log('No network delivery or private-data modification was performed.');}if(!result.ok)process.exitCode=1;}
 catch{console.error('Deployment checks could not complete. Check the local configuration and filesystem permissions.');process.exitCode=1;}
}
module.exports={inspectDeployment,PREFLIGHT_LIMITS};
