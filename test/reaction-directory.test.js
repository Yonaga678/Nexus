'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function sourceURL(name) {
 // The shared browser-test hook copies modules once and preserves real ESM identity.
 const directory=process.env.NEXUS_TEST_BROWSER_MODULES;
 if(!directory)throw new Error('Run browser module tests with npm test.');
 return require('node:url').pathToFileURL(path.join(directory,name)).href;
}
const load=()=>import(sourceURL('reactions.js'));
test('late reaction pages cannot replace another emoji, another account or a closed dialog',async()=>{
 const {ReactionDirectory}=await load(),pending=[],results=[];let account='u_first',open=true;
 const directory=new ReactionDirectory({request:url=>new Promise(resolve=>pending.push({url,resolve})),getAccountId:()=>account,isOpen:()=>open,onResult:value=>results.push(value)});
 const first=directory.open('m_first','🔥'),second=directory.select('👍');pending[0].resolve({users:[],total:0,offset:0});await first;assert.equal(results.length,0);pending[1].resolve({users:[],total:0,offset:0});await second;assert.equal(results.length,1);
 const switched=directory.load(30);account='u_second';pending[2].resolve({users:[{id:'private-first-account'}],total:31,offset:30,pageSize:30});await switched;assert.equal(results.length,1);
 const closed=directory.open('m_second','🔥');directory.close();open=false;pending[3].resolve({users:[{id:'late-person'}],total:1,offset:0});await closed;assert.equal(results.length,1);
});
test('removing the final item of a later page returns to a valid page without an inverted range',async()=>{
 const {ReactionDirectory}=await load(),requests=[],results=[];
 const directory=new ReactionDirectory({request:async url=>{requests.push(url);const offset=Number(new URL('http://local'+url).searchParams.get('offset'));return {users:[],total:offset===30?30:30,offset,pageSize:30};},getAccountId:()=> 'u_first',isOpen:()=>true,onResult:result=>results.push(result)});
 await directory.open('m_first','🔥');await directory.load(30);assert.equal(results.at(-1).offset,0);assert.equal(directory.view.offset,0);assert.equal(requests.length,3);directory.close();
});
test('live reaction refreshes coalesce and stop after leaving the dialog',async()=>{
 const {ReactionDirectory,REACTION_UI_CONFIG}=await load();let calls=0;
 const directory=new ReactionDirectory({request:async()=>{calls++;return {users:[],total:0,offset:0};},getAccountId:()=> 'u_first',isOpen:()=>true,onResult:()=>{}});await directory.open('m_first','🔥');
 for(let i=0;i<10;i++)directory.refresh('m_first');directory.refresh('another-message');await new Promise(resolve=>setTimeout(resolve,REACTION_UI_CONFIG.refreshDelayMs+40));assert.equal(calls,2);
 directory.refresh('m_first');directory.close();await new Promise(resolve=>setTimeout(resolve,REACTION_UI_CONFIG.refreshDelayMs+40));assert.equal(calls,2);
});
test('reaction identity markup escapes names and keeps profiles as explicit actions',async()=>{
 const {reactionPeopleMarkup,reactionOptionsMarkup}=await load();const markup=reactionPeopleMarkup({users:[{id:'u_person',displayName:'<script>bad()</script>',username:'person'}],total:31,offset:30,pageSize:30});assert.ok(!markup.includes('<script>'));assert.ok(markup.includes('&lt;script&gt;'));assert.ok(markup.includes('data-action="profile"'));assert.ok(markup.includes('31–31 / 31'));
 const options=reactionOptionsMarkup({reactions:[{emoji:'🔥'},{emoji:'🔥'}]},'👍');assert.ok(options.includes('🔥 · 2'));assert.ok(options.includes('👍 · 0'));
});

test('a failed people request pauses automatic refresh until an explicit retry succeeds',async()=>{
 const {ReactionDirectory}=await load();let fail=true,calls=0,results=0,errors=0;
 const directory=new ReactionDirectory({request:async()=>{calls++;if(fail)throw new Error('Temporary outage');return {users:[],total:0,offset:0};},getAccountId:()=> 'u_first',isOpen:()=>true,onResult:()=>results++,onError:()=>errors++});
 await directory.open('m_first','🔥');for(let i=0;i<20;i++)directory.refresh('m_first');assert.equal(calls,1);assert.equal(directory.timer,null);assert.equal(errors,1);
 fail=false;await directory.load();assert.equal(results,1);directory.refresh('m_first');assert.notEqual(directory.timer,null);directory.close();
});
