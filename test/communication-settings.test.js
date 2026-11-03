'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { openDatabase } = require('../server/database');
const { MessagePolicy, MESSAGE_POLICY_CONFIG } = require('../server/message-policy');
const { resolvePermissions, PERMISSION_DEFINITIONS } = require('../server/permissions');
const { normalizePreferences } = require('../server/preferences');

const PUBLIC = path.join(__dirname,'../public'), urls = new Map();
function sourceURL(name) {
  if(urls.has(name))return urls.get(name);
  let source=fs.readFileSync(path.join(PUBLIC,name),'utf8');
  for(const relative of new Set([...source.matchAll(/['"](.\/[^'"\n]+\.js)['"]/g)].map(item=>item[1]))){const target=path.posix.normalize(path.posix.join(path.posix.dirname(name),relative)),url=JSON.stringify(sourceURL(target));source=source.split("'"+relative+"'").join(url).split('"'+relative+'"').join(url);}
  const url='data:text/javascript;base64,'+Buffer.from(source).toString('base64');urls.set(name,url);return url;
}
const load = name => import(sourceURL(name));
function policyFixture(t, overrides={}) {
  const db=openDatabase(':memory:');t.after(()=>db.close());
  for(const id of ['member','creator','impostor'])db.prepare('INSERT INTO users(id,username,displayName,passwordHash,createdAt) VALUES (?,?,?,?,?)').run(id,id,id,'fixture','2026-01-01');
  let now=200000;const grants=new Set();
  const options={db,config:{messagesPerMinute:45,...overrides},HttpError:class extends Error{constructor(status,message){super(message);this.status=status;}},isCreator:id=>id==='creator',hasPermission:(server,user,key)=>grants.has(user+':'+key),clock:()=>now};
  return {db,options,policy:new MessagePolicy(options),grants,advance:ms=>{now+=ms;},channel:{id:'channel',serverId:'server',type:'text',slowmodeSeconds:5}};
}
test('channel cooldown uses a durable send time, survives message deletion and restarts, and returns remaining time',t=>{
  const f=policyFixture(t),{policy,channel}=f,hash=policy.check(channel,'member','first');policy.record(channel,'member',hash);
  assert.equal(policy.snapshot(channel,'member').nextSendAt,205000);
  f.advance(1750);
  assert.throws(()=>policy.check(channel,'member','second'),error=>error.status===429&&error.publicCode==='SLOWMODE'&&error.details.retryAfterMs===3250);
  const restarted=new MessagePolicy(f.options);assert.equal(restarted.snapshot(channel,'member').nextSendAt,205000);
  f.advance(3250);assert.equal(restarted.snapshot(channel,'member').nextSendAt,0);assert.doesNotThrow(()=>restarted.check(channel,'member','third'));
});
test('only the immutable creator account and an effective bypass grant skip channel delay',t=>{
  const f=policyFixture(t);for(const id of ['creator','member','impostor'])f.policy.record(f.channel,id,f.policy.check(f.channel,id,'first '+id));
  assert.doesNotThrow(()=>f.policy.check(f.channel,'creator','creator again'));
  assert.throws(()=>f.policy.check(f.channel,'impostor','I changed my display name'),/cooldown/);
  f.grants.add('member:bypassSlowmode');assert.doesNotThrow(()=>f.policy.check(f.channel,'member','bypass works'));
  f.grants.delete('member:bypassSlowmode');assert.throws(()=>f.policy.check(f.channel,'member','revoked'),/cooldown/);
});
test('creator bypass cannot skip account burst limits across multiple servers and DMs',t=>{
  const f=policyFixture(t);for(let i=0;i<MESSAGE_POLICY_CONFIG.burstMessages;i++){const channel={id:'conversation-'+i,type:i%2?'dm':'text',...(i%2?{}:{serverId:'server-'+i})};f.policy.record(channel,'creator',f.policy.check(channel,'creator','message '+i));f.advance(500);}
  assert.throws(()=>f.policy.check({id:'another',type:'dm'},'creator','one more'),error=>error.publicCode==='MESSAGE_RATE_LIMIT'&&error.details.messagePolicy.accountNextSendAt>error.details.messagePolicy.serverTime);
  f.advance(10000);assert.doesNotThrow(()=>f.policy.check({id:'another',type:'dm'},'creator','normal again'));
});
test('account minute limits and repeated text checks apply across conversations',t=>{
  const f=policyFixture(t,{messagesPerMinute:3});
  for(let i=0;i<3;i++){const channel={id:'dm-'+i,type:'dm'};f.policy.record(channel,'member',f.policy.check(channel,'member','same macro text'));f.advance(100);}
  assert.throws(()=>f.policy.check({id:'new',type:'dm'},'member','different macro'),error=>error.publicCode==='MESSAGE_RATE_LIMIT');
  const other=policyFixture(t);for(let i=0;i<3;i++){const c={id:'dm-'+i,type:'dm'};other.policy.record(c,'member',other.policy.check(c,'member','SAME   text'));}
  assert.throws(()=>other.policy.check({id:'new',type:'dm'},'member','same text'),/repeating/);
});
test('expanded permissions retain broad grants and allow explicit granular denials',()=>{
  assert.equal(new Set(PERMISSION_DEFINITIONS.map(item=>item.key)).size,47);
  const permissions=resolvePermissions({},[{permissions:['manageChannels','manageRoles','manageMessages'],deniedPermissions:['deleteChannels','bypassSlowmode','assignRoles']}]);
  assert.equal(permissions.createChannels,true);assert.equal(permissions.manageCategories,true);assert.equal(permissions.speakOnStage,true);
  assert.equal(permissions.deleteChannels,false);assert.equal(permissions.bypassSlowmode,false);assert.equal(permissions.assignRoles,false);
  const member=resolvePermissions();assert.equal(member.replyToMessages,true);assert.equal(member.speakOnStage,false);assert.equal(member.createChannels,false);
});
test('fixed preferences normalize old saved switches while useful chat choices remain configurable',async()=>{
  assert.deepEqual(normalizePreferences({sounds:false,soundVolume:0,gestures:false,spellcheck:false,spoilerUploads:true}),{sounds:true,soundVolume:100,gestures:true,spellcheck:false,spoilerUploads:true});
  const {enforcePreferences}=await load('preferences.js');assert.deepEqual(enforcePreferences({sounds:false,soundVolume:12,gestures:false,motion:false}),{sounds:true,soundVolume:100,gestures:true,motion:false});
});
test('video quality exposes 100 Mbps as an upper target and retains adaptive automatic quality',async()=>{
  const {MEDIA_CONFIG,videoEncoding}=await load('media-devices.js');assert.equal(MEDIA_CONFIG.bitrates.at(-1),100);
  assert.equal(videoEncoding('screen',{screenBitrate:100}).maxBitrate,100000000);assert.ok(videoEncoding('camera',{}).maxBitrate<100000000);
});
test('member search accepts names and @usernames and bounds the rendered directory for 1200 members',async()=>{
  const {memberDirectory,memberResultsMarkup}=await load('member-settings.js');
  const state={user:{id:'owner'},users:Array.from({length:1200},(_,i)=>({id:'user-'+i,username:'member'+i,displayName:'Member '+i,status:'offline',badges:[]}))};
  const server={role:'owner',members:state.users.map(user=>({userId:user.id,role:'member',roleIds:[]}))};
  assert.equal(memberDirectory(state,server).items.length,20);assert.equal(memberDirectory(state,server).matches.length,1200);
  assert.equal(memberDirectory(state,server,{query:'@member1199'}).items[0].userId,'user-1199');
  const html=memberResultsMarkup(state,server,'user-1');assert.equal((html.match(/data-action="select-role-member"/g)||[]).length,20);assert.ok(html.includes('Next members'));
  assert.equal(memberDirectory(state,server,{query:'missing'}).items.length,0);
});
test('client cooldown compensates for clock skew, ignores stale snapshots and returns normal hint after expiration',async()=>{
  const {MessageCooldowns,cooldownLabel}=await load('message-cooldowns.js');let now=1000;const countdown=new MessageCooldowns({clock:()=>now});
  try {countdown.attach('account');countdown.accept('room',{serverTime:100000,nextSendAt:105000,accountNextSendAt:0});assert.equal(countdown.remaining('room').milliseconds,5000);
    countdown.accept('room',{serverTime:99900,nextSendAt:0,accountNextSendAt:0});assert.equal(countdown.remaining('room').milliseconds,5000);
    assert.match(cooldownLabel(61000),/1:01/);now=6000;assert.equal(countdown.remaining('room').milliseconds,0);
    countdown.accept('room',{serverTime:110000,nextSendAt:0,accountNextSendAt:112000});assert.equal(countdown.remaining('different').milliseconds,2000);
    countdown.attach('new-account');assert.equal(countdown.remaining('room').milliseconds,0);
  }finally{countdown.clear();}
});
test('audio meters measure real RMS samples and distinguish silence, quiet input and loud input',async()=>{
  const {meterLevel}=await load('media-diagnostics.js');assert.equal(meterLevel(new Float32Array(32)),0);
  assert.ok(meterLevel(new Float32Array(32).fill(.5))>meterLevel(new Float32Array(32).fill(.01)));assert.equal(meterLevel(new Float32Array(32).fill(1)),1);
});
function diagnosticsFixture(MediaDiagnostics,{borrowed=null,permission='granted',delay=null}={}) {
  let counter=0;const streams=[],contexts=[],preferences={microphoneId:'chosen-device'};
  const stream=()=>{const track={id:'track-'+(++counter),readyState:'live',enabled:true,muted:false,stops:0,stop(){this.stops++;this.readyState='ended';}};const value={getAudioTracks:()=>[track],getTracks:()=>[track]};streams.push(value);return value;};
  const context=()=>{const node=()=>({connect(){},disconnect(){}}),value={state:'running',createMediaStreamSource:()=>node(),createAnalyser:()=>({...node(),fftSize:1024,getFloatTimeDomainData:samples=>samples.fill(.1)}),async resume(){},async close(){this.closed=true;}};contexts.push(value);return value;};
  const nodes=new Map(),root={querySelector:selector=>{if(!nodes.has(selector))nodes.set(selector,{});return nodes.get(selector);}},doc={hidden:false,addEventListener(){},removeEventListener(){}};
  const settings=new MediaDiagnostics({getRoot:()=>root,getPreferences:()=>preferences,getInputStream:()=>borrowed,getOutputs:()=>[],refreshDevices:async()=>{},permissions:{query:async()=>({state:permission})},mediaDevices:{getUserMedia:async options=>{assert.equal(options.audio.deviceId.exact,preferences.microphoneId);return delay?delay():stream();}},createContext:context,document:doc});
  return {settings,streams,contexts,preferences,root,nodes,stream};
}
test('opening media settings starts the permitted selected microphone and closing releases its stream',async()=>{
  const {MediaDiagnostics}=await load('media-diagnostics.js'),f=diagnosticsFixture(MediaDiagnostics);
  await f.settings.open();assert.equal(f.streams.length,1);f.settings.sample();assert.ok([...f.nodes.values()].some(node=>node.value>0));
  f.preferences.microphoneId='new-device';await f.settings.open();assert.equal(f.streams[0].getTracks()[0].stops,1);assert.equal(f.streams.length,2);
  f.settings.close();assert.equal(f.streams[1].getTracks()[0].stops,1);assert.equal(f.settings.entries.size,0);assert.equal(f.settings.timer,null);assert.equal(f.contexts[0].closed,true);
});
test('a borrowed call stream is never stopped and a late permission result cannot leave a hidden microphone active',async()=>{
  const {MediaDiagnostics}=await load('media-diagnostics.js'),seed=diagnosticsFixture(MediaDiagnostics),borrowed=seed.stream(),f=diagnosticsFixture(MediaDiagnostics,{borrowed});
  await f.settings.open();f.settings.close();assert.equal(borrowed.getTracks()[0].stops,0);
  let resolve;const late=diagnosticsFixture(MediaDiagnostics,{delay:()=>new Promise(done=>{resolve=done;})}),opening=late.settings.open();
  await new Promise(done=>setImmediate(done));late.settings.close();const acquired=late.stream();resolve(acquired);await opening;assert.equal(acquired.getTracks()[0].stops,1);assert.equal(late.settings.entries.size,0);
});

test('reply controls and touch gestures use the same effective server permission',async()=>{
  const ui=await load('ui.js'),channel={id:'channel',type:'text'},server={id:'server',role:'member',channels:[channel],permissions:resolvePermissions({replyToMessages:false})},state={servers:[server],dms:[],activeServer:'server',activeConv:'channel'};
  assert.equal(ui.canWrite(state),true);assert.equal(ui.canReply(state),false);
  server.permissions=resolvePermissions();assert.equal(ui.canReply(state),true);
  server.permissions=resolvePermissions({sendMessages:false});assert.equal(ui.canReply(state),false);
});
