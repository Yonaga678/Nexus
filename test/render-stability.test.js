'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const APP_SOURCE=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
const renderSource=APP_SOURCE.slice(APP_SOURCE.indexOf('function renderMain('),APP_SOURCE.indexOf('\nfunction renderAll(',APP_SOURCE.indexOf('function renderMain(')));
const refreshSource=APP_SOURCE.slice(APP_SOURCE.indexOf('function canRefreshClient('),APP_SOURCE.indexOf('\nconst artworkEditor',APP_SOURCE.indexOf('function canRefreshClient(')));

test('conversation changes reconcile the existing canvas and invalidate identical loading markup without clearing its nodes',()=>{
 for(const view of ['chat','home','voice']){
  const state={user:{id:'u_qa'},view,activeConv:'new_conversation',activeServer:null,homeTab:'inbox'},main={dataset:{viewKey:'old_conversation'},_nexusMarkup:'same loading markup'},calls=[];
  Object.defineProperty(main,'innerHTML',{set(){assert.fail('The entire conversation canvas was cleared.');}});
  const run=vm.runInNewContext('('+renderSource+')',{state,$:selector=>selector==='#main'?main:null,document:{body:{classList:{toggle(){}}}},isCollection:()=>false,UI:{activeConversation:()=>({}),homeMarkup:()=> 'same loading markup',chatMarkup:()=> 'same loading markup',voiceMarkup:()=> 'same loading markup'},composerResizeObserver:null,mediaView:{update:()=>false,releaseVideoTiles:()=>calls.push('release')},getCall:()=>({}),socket:null,syncMarkup:(node,html)=>{assert.equal(node,main);assert.equal(node._nexusMarkup,undefined);assert.equal(html,'same loading markup');calls.push('reconcile');},restoreComposer(){},watchComposer(){},renderTyping(){},bindChatScroll(){},scrollBottom(){}});
  run();assert.deepEqual(calls,['release','reconcile']);assert.ok(main.dataset.viewKey.includes('new_conversation'));
 }
});
test('automatic client updates wait while hidden or when a member has an unsent draft',()=>{
 const doc={hidden:false},input={value:''},state={user:{id:'u_qa'},sending:false,pending:[]},call={active:null,joining:false};
 const context=vm.createContext({t:value=>value,uiHTML:(parts,...values)=>String.raw({raw:parts},...values),document:doc,state,call,modalType:'',imageUploads:0,$:()=>input});vm.runInContext(refreshSource,context);
 assert.equal(context.canRefreshClient(),true);
 for(const value of ['A draft',' ','\n']){input.value=value;assert.equal(context.canRefreshClient(),false);}
 input.value='';doc.activeElement={id:'message-input'};assert.equal(context.canRefreshClient(),false);doc.activeElement=null;doc.hidden=true;assert.equal(context.canRefreshClient(),false);doc.hidden=false;
 call.active={};assert.equal(context.canRefreshClient(),false);call.active=null;
 state.pending=[{}];assert.equal(context.canRefreshClient(),false);state.pending=[];
 assert.equal(context.canRefreshClient(),true);
});

// A small DOM fixture exercises the production reconciler and its real cache,
// including the stale child cache produced by a parent loading-state update.
class Node {
 constructor(tagName=null,{id='',text=''}={}){this.nodeType=tagName?1:3;this.tagName=tagName;this.id=id;this.dataset={};this.nodeValue=text;this.attributes=[];this.childNodes=[];this.parentNode=null;}
 get firstChild(){return this.childNodes[0]||null;}
 get nextSibling(){const p=this.parentNode;return p?.childNodes[p.childNodes.indexOf(this)+1]||null;}
 get innerHTML(){return this.childNodes.map(n=>n.nodeType===3?n.nodeValue:`<${n.tagName}>${n.innerHTML}</${n.tagName}>`).join('');}
 append(node){this.insertBefore(node,null);return this;}
 replaceChildren(){for(const child of [...this.childNodes])child.remove();}
 insertBefore(node,cursor){node.remove();const index=cursor?this.childNodes.indexOf(cursor):this.childNodes.length;this.childNodes.splice(index,0,node);node.parentNode=this;}
 remove(){if(this.parentNode){const list=this.parentNode.childNodes;list.splice(list.indexOf(this),1);this.parentNode=null;}}
 cloneNode(deep){const node=new Node(this.tagName,{id:this.id,text:this.nodeValue});node.dataset={...this.dataset};node.attributes=this.attributes.map(a=>({...a}));if(deep)for(const child of this.childNodes)node.append(child.cloneNode(true));return node;}
 hasAttribute(name){return this.attributes.some(a=>a.name===name);}
 getAttribute(name){return this.attributes.find(a=>a.name===name)?.value??null;}
 setAttribute(name,value){this.removeAttribute(name);this.attributes.push({name,value});}
 removeAttribute(name){this.attributes=this.attributes.filter(a=>a.name!==name);}
}
test('parent reconciliation cannot leave an old message/typing cache that skips the next content update',async t=>{
 const {syncMarkup} = await import('../public/dom.js');
 const trees={old:new Node('SPAN').append(new Node(null,{text:'Old message'})),loading:new Node('DIV').append(new Node('DIV',{id:'message-list'}).append(new Node(null,{text:'Loading'})))};
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document');Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(){const template={};Object.defineProperty(template,'innerHTML',{set(value){template.content=trees[value].cloneNode(true);}});return template;}}});t.after(()=>descriptor?Object.defineProperty(globalThis,'document',descriptor):delete globalThis.document);
 const host=new Node('MAIN'),list=new Node('DIV',{id:'message-list'});host.append(list);list.append(new Node(null,{text:'Old message'}));list._nexusMarkup='old';list._typingMarkup='old';
 syncMarkup(host,'loading');assert.equal(host.firstChild,list);assert.equal(list.innerHTML,'Loading');
 syncMarkup(list,'old');assert.equal(list.innerHTML,'Old message');assert.equal(list._typingMarkup,undefined);
});
test('retired compact settings are ignored without losing existing account preferences',()=>{
 const {normalizePreferences,installPreferences,PREFERENCE_DEFAULTS}=require('../server/preferences');
 assert.equal(Object.hasOwn(PREFERENCE_DEFAULTS,'compact'),false);
 assert.deepEqual(normalizePreferences({compact:true,palette:'gold',motion:false}),{motion:false});
 assert.throws(()=>normalizePreferences({compact:'yes'}),/valid account/);
 const row={preferences:JSON.stringify({compact:true,palette:'mint',soundVolume:31,motion:false}),revision:8,updatedAt:'2026-10-29'};
 const {snapshot}=installPreferences({get(){},patch(){}},{db:{prepare:()=>({get:()=>row})},auth(){},HttpError:Error,emitUsers(){}});
 const result=snapshot('u_qa');assert.equal(result.preferences.colorMode,'dark');assert.equal(result.preferences.soundVolume,100);assert.equal(result.preferences.motion,false);assert.equal(result.revision,8);assert.equal(Object.hasOwn(result.preferences,'compact'),false);
});

test('custom-status updates patch existing labels and bubbles without replacing avatars or chat nodes',()=>{
 const source=APP_SOURCE.slice(APP_SOURCE.indexOf('function patchUserPresence('),APP_SOURCE.indexOf('\nfunction syncConnectionBanner(',APP_SOURCE.indexOf('function patchUserPresence(')));
 const bubble={hidden:true,textContent:'',title:'',closest:()=>null},compact={...bubble},draft={...bubble,textContent:'Unsent draft',closest:()=>({})},label={dataset:{},textContent:'Online',title:''},ring={setAttribute(){}},avatar={dataset:{},classList:{toggle(){}},querySelector:()=>ring,hasAttribute:()=>false};
 Object.defineProperty(avatar,'innerHTML',{set(){assert.fail('A live avatar was replaced.');}});
 const document={querySelectorAll:selector=>selector.startsWith('.avatar')?[avatar]:selector.startsWith('[data-presence-label')?[label]:selector.startsWith('[data-custom-status=')?[bubble,compact,draft]:[]};
 const run=vm.runInNewContext('('+source+')',{document,CSS:{escape:value=>value},UI:{statusLabel:status=>status==='dnd'?'Do not disturb':'Online'}});
 const user={id:'u_live',displayName:'Live member',status:'dnd',customStatus:'Working <carefully> 🚀'};run(user);
 assert.equal(draft.textContent,'Unsent draft');assert.equal(bubble.textContent,user.customStatus);assert.equal(compact.hidden,false);assert.equal(label.textContent,user.customStatus);assert.equal(label.dataset.customStatusHeader,'true');
 run({...user,customStatus:''});assert.equal(bubble.hidden,true);assert.equal(bubble.textContent,'');assert.equal(compact.title,'');assert.equal(label.textContent,'Do not disturb');assert.equal(label.dataset.customStatusHeader,'false');
});
test('custom-status Save and Reset persist only custom text, preserve presence and never rerender the conversation',async()=>{
 const source=APP_SOURCE.slice(APP_SOURCE.indexOf('async function saveCustomStatus('),APP_SOURCE.indexOf('\nfunction patchUserPresence(',APP_SOURCE.indexOf('async function saveCustomStatus(')));
 for(const message of ['A custom message','']){
  const user={id:'u_self',displayName:'Self',preferredStatus:'dnd'},controls=[{disabled:false},{disabled:false}],form={dataset:{},isConnected:true,querySelectorAll:()=>controls},calls=[];
  const state={user:{...user},users:[{...user}]};
  const run=vm.runInNewContext('('+source+')',{t:value=>value,state,modalType:'custom-status',modalDirty:true,async request(route,options){calls.push(options.body);assert.equal(route,'/api/profile');assert.equal(controls[0].disabled,true);return {user:{id:user.id,customStatus:message}};},closeModal(){calls.push('close');},renderChrome(){calls.push('chrome');},patchUserPresence(){calls.push('patch');},toast(){},renderAll(){assert.fail('Custom status rebuilt the chat.');}});
  await run(message,form);assert.equal(Object.keys(calls[0]).join(','),'customStatus');assert.equal(calls[0].customStatus,message);assert.equal(state.user.preferredStatus,'dnd');assert.equal(state.user.customStatus,message);assert.equal(state.users[0].customStatus,message);assert.deepEqual(calls.slice(1),['close','chrome','patch']);assert.ok(controls.every(control=>!control.disabled));assert.equal(form.dataset.saving,undefined);
 }
});
test('a failed custom-status save preserves the current profile and restores the editor for retry',async()=>{
 const source=APP_SOURCE.slice(APP_SOURCE.indexOf('async function saveCustomStatus('),APP_SOURCE.indexOf('\nfunction patchUserPresence(',APP_SOURCE.indexOf('async function saveCustomStatus(')));
 const state={user:{id:'u_self',customStatus:'Kept'},users:[]},controls=[{disabled:false}],form={dataset:{},querySelectorAll:()=>controls};
 const run=vm.runInNewContext('('+source+')',{state,async request(){throw Error('Disconnected');}});
 await assert.rejects(run('New',form),/Disconnected/);assert.equal(state.user.customStatus,'Kept');assert.equal(controls[0].disabled,false);assert.equal(form.dataset.saving,undefined);
});

test('hiding members, visiting overview and returning to identical data rebuild the panel once',async t=>{
 const {syncMarkup}=await import('../public/dom.js');
 const panel=new Node('ASIDE',{id:'members'});
 const scroll={scrollTo(x,y){this.scrollTop=y;}};
 panel.querySelector=key=>panel.firstChild&&key==='.members-scroll'?scroll:null;
 let hidden=false,parses=0;
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(){
  const template={};
  Object.defineProperty(template,'innerHTML',{set(value){
   parses++;
   template.content=new Node('DIV').append(new Node('HEADER').append(new Node(null,{text:'Members'}))).append(new Node('DIV').append(new Node(null,{text:value})));
  }});
  return template;
 }}});
 t.after(()=>descriptor?Object.defineProperty(globalThis,'document',descriptor):delete globalThis.document);
 const state={activeServer:'s_one',view:'chat'};
 const source=APP_SOURCE.slice(APP_SOURCE.indexOf('function renderMemberPanel('),APP_SOURCE.indexOf('\nfunction setMemberPanelEnabled('));
 const render=vm.runInNewContext('('+source+')',{state,setMarkup:syncMarkup,UI:{MEMBER_LIST:{page:80},renderMembers:()=> 'unchanged rows'},$:id=>id==='#members'?panel:{classList:{contains:()=>hidden}}});
 render();
 const original=panel.firstChild;
 render();
 assert.equal(panel.firstChild,original);
 assert.equal(parses,1);
 state.memberWindow.scrollTop=372;
 state.memberWindow.limit=160;
 for(const view of ['voice','home','chat']){
  hidden=true;state.view=view;render();render();
  assert.equal(panel.firstChild,null);
  assert.equal(panel._nexusMarkup,'');
  hidden=false;state.view='chat';render();
  assert.equal(panel.innerHTML,'<HEADER>Members</HEADER><DIV>unchanged rows</DIV>');
  assert.equal(scroll.scrollTop,372);
  assert.equal(state.memberWindow.limit,160);
 }
 // Also recover when a different component has cleared a cached host directly.
 panel.replaceChildren();
 render();
 assert.equal(panel.childNodes.length,2);
 assert.equal(parses,5);
 state.activeServer='s_two';render();
 assert.equal(scroll.scrollTop,0);
 assert.equal(state.memberWindow.limit,80);
});

test('voice inherits the open chat panel until the user chooses a separate voice layout',async()=>{
 const {memberPanelEnabled}=await import('../public/layout.js');
 for(const members of [false,true]){
  const legacy={members,voiceMembers:false};
  assert.equal(memberPanelEnabled('voice',legacy),members);
  assert.equal(memberPanelEnabled('voice',{...legacy,voiceMembers:true}),true);
  for(const voiceMembers of [false,true]){
   const choice={members,voiceMembers,voiceMembersChosen:true};
   assert.equal(memberPanelEnabled('voice',choice),voiceMembers);
   assert.equal(memberPanelEnabled('chat',choice),members);
  }
 }
});

test('retrying unchanged account recovery details clears the temporary error view',async()=>{
 const source=APP_SOURCE.slice(APP_SOURCE.indexOf('async function loadAccountSecurity('),APP_SOURCE.indexOf('\nfunction returnAccountSecurity('));
 const panel={},state={user:{id:'qa'}};
 let failed=false;
 const context=vm.createContext({state,securityRevision:0,modalType:'settings',$:()=>panel,settingsTab:'account',
  request:async()=>{if(failed)throw new Error('Try later');return {emailVerified:true};},
  accountSecurityMarkup:value=>value.emailVerified?'Verified':'Pending',e:t=>t,
  uiHTML:(parts,...values)=>String.raw({raw:parts},...values),
  syncMarkup:(host,html)=>{if(host.cached!==html){host.innerHTML=html;host.cached=html;}}});
 const load=vm.runInContext('('+source+')',context);
 await load();assert.equal(panel.innerHTML,'Verified');
 failed=true;await load();assert.match(panel.innerHTML,/Try later/);
 failed=false;await load();assert.equal(panel.innerHTML,'Verified');
});
