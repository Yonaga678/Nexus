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
 const context=vm.createContext({document:doc,state,call,modalType:'',imageUploads:0,$:()=>input});vm.runInContext(refreshSource,context);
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
 insertBefore(node,cursor){node.remove();const index=cursor?this.childNodes.indexOf(cursor):this.childNodes.length;this.childNodes.splice(index,0,node);node.parentNode=this;}
 remove(){if(this.parentNode){const list=this.parentNode.childNodes;list.splice(list.indexOf(this),1);this.parentNode=null;}}
 cloneNode(deep){const node=new Node(this.tagName,{id:this.id,text:this.nodeValue});node.dataset={...this.dataset};node.attributes=this.attributes.map(a=>({...a}));if(deep)for(const child of this.childNodes)node.append(child.cloneNode(true));return node;}
 hasAttribute(name){return this.attributes.some(a=>a.name===name);}
 getAttribute(name){return this.attributes.find(a=>a.name===name)?.value??null;}
 setAttribute(name,value){this.removeAttribute(name);this.attributes.push({name,value});}
 removeAttribute(name){this.attributes=this.attributes.filter(a=>a.name!==name);}
}
test('parent reconciliation cannot leave an old message/typing cache that skips the next content update',async t=>{
 const moduleSource=fs.readFileSync(path.join(__dirname,'../public/dom.js'),'utf8').replace("import { preserveMotionSource } from './animated-media.js';",'const preserveMotionSource=()=>{};');
 const {syncMarkup}=await import('data:text/javascript;base64,'+Buffer.from(moduleSource).toString('base64'));
 const trees={old:new Node('SPAN').append(new Node(null,{text:'Old message'})),loading:new Node('DIV').append(new Node('DIV',{id:'message-list'}).append(new Node(null,{text:'Loading'})))};
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document');Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(){const template={};Object.defineProperty(template,'innerHTML',{set(value){template.content=trees[value].cloneNode(true);}});return template;}}});t.after(()=>descriptor?Object.defineProperty(globalThis,'document',descriptor):delete globalThis.document);
 const host=new Node('MAIN'),list=new Node('DIV',{id:'message-list'});host.append(list);list.append(new Node(null,{text:'Old message'}));list._nexusMarkup='old';list._typingMarkup='old';
 syncMarkup(host,'loading');assert.equal(host.firstChild,list);assert.equal(list.innerHTML,'Loading');
 syncMarkup(list,'old');assert.equal(list.innerHTML,'Old message');assert.equal(list._typingMarkup,undefined);
});
test('retired compact settings are ignored without losing existing account preferences',()=>{
 const {normalizePreferences,installPreferences,PREFERENCE_DEFAULTS}=require('../server/preferences');
 assert.equal(Object.hasOwn(PREFERENCE_DEFAULTS,'compact'),false);
 assert.deepEqual(normalizePreferences({compact:true,palette:'gold',motion:false}),{palette:'gold',motion:false});
 assert.throws(()=>normalizePreferences({compact:'yes'}),/valid account/);
 const row={preferences:JSON.stringify({compact:true,palette:'mint',soundVolume:31,motion:false}),revision:8,updatedAt:'2026-10-29'};
 const {snapshot}=installPreferences({get(){},patch(){}},{db:{prepare:()=>({get:()=>row})},auth(){},HttpError:Error,emitUsers(){}});
 const result=snapshot('u_qa');assert.equal(result.preferences.palette,'mint');assert.equal(result.preferences.soundVolume,31);assert.equal(result.preferences.motion,false);assert.equal(result.revision,8);assert.equal(Object.hasOwn(result.preferences,'compact'),false);
});
