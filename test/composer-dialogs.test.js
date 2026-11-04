'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../public'),source=name=>fs.readFileSync(path.join(root,name),'utf8');
const url=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
const load=name=>import(url(source(name).replace("'./config.js'",JSON.stringify(url(source('config.js'))))));
const app=source('app.js');

test('phone/tablet Enter inserts a line while desktop and touch laptops retain desktop shortcuts',async()=>{
 const {enterSendsMessage}=await load('composer-layout.js');
 for(const nav of [{userAgent:'Android Tablet',maxTouchPoints:5},{userAgent:'iPhone',maxTouchPoints:5},{userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:5},{userAgent:'Unknown',userAgentData:{mobile:true}},{userAgent:'Linux',userAgentData:{mobile:false,platform:'Android'}},{userAgent:'Unknown',maxTouchPoints:1}])assert.equal(enterSendsMessage(nav),false,JSON.stringify(nav));
 for(const nav of [{userAgent:'Windows NT 10.0',maxTouchPoints:10},{userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:0},{userAgent:'X11; Linux x86_64',maxTouchPoints:0},{}])assert.equal(enterSendsMessage(nav),true,JSON.stringify(nav));
});
test('editing dialogs reject passive dismissal, including new unknown types, and read-only views retain it',async()=>{
 const {canDismissModal}=await load('modal-policy.js');
 for(const type of ['custom-status','settings','server-settings','create-server','create-channel','channel-settings','category','edit-message','collection-upload','forum-post','security-email','recovery-codes','future-editor'])for(const reason of ['backdrop','gesture'])assert.equal(canDismissModal({type},reason),false,`${type} ${reason}`);
 for(const type of ['profile','server-rules','image-viewer','search:messages','search:pinned','incoming'])for(const reason of ['backdrop','gesture'])assert.equal(canDismissModal({type},reason),true,`${type} ${reason}`);
 for(const busy of [false,true])for(const reason of ['explicit','escape'])assert.equal(canDismissModal({type:'custom-status',dirty:true,hasForm:true,busy},reason),!busy);
 for(const extra of [{hasForm:true},{dirty:true},{busy:true}])assert.equal(canDismissModal({type:'profile',...extra},'backdrop'),false);
});
test('composer measurement respects responsive CSS caps without touching the visible editor',async()=>{
 const {ComposerSizer}=await load('composer-layout.js'),values=new Map(),attributes=new Map(),writes=[];
 const mirror={isConnected:false,style:{setProperty:(key,value)=>values.set(key,value)},setAttribute:(key,value)=>attributes.set(key,value),scrollHeight:500,remove(){this.isConnected=false;}};
 const style={getPropertyValue:key=>key==='font-size'?'16px':'',minHeight:'48px',maxHeight:'88px',borderLeftWidth:'0px',borderRightWidth:'0px',borderTopWidth:'0px',borderBottomWidth:'0px'};
 const doc={createElement:name=>{assert.equal(name,'textarea');return mirror;},body:{append:node=>{node.isConnected=true;}}},win={getComputedStyle:()=>style};
 const visible={clientWidth:180,value:'A long draft\nwith a second line',wrap:'soft',style:{set height(value){writes.push(value);}}};
 const sizer=new ComposerSizer({document:doc,window:win});assert.equal(sizer.measure(visible),88);assert.deepEqual(writes,[]);assert.equal(mirror.value,visible.value);assert.equal(mirror.style.width,'180px');assert.equal(values.get('font-size'),'16px');assert.equal(attributes.get('aria-hidden'),'true');assert.equal(mirror.inert,true);
 sizer.destroy();assert.equal(mirror.isConnected,false);
});
test('typing in a capped composer does not repeatedly shrink, reflow or reposition the editor',async()=>{
 const {ComposerSizer}=await load('composer-layout.js'),sizer=new ComposerSizer({document:{},window:{}});let height=150,preserves=0;const writes=[];
 const input={style:{},getBoundingClientRect:()=>({height})};Object.defineProperty(input.style,'height',{get:()=>`${height}px`,set:value=>{height=parseFloat(value);writes.push(value);}});
 sizer.measure=()=>150;for(let i=0;i<50;i++)assert.equal(sizer.resize(input,update=>{preserves++;update();}),false);
 assert.deepEqual(writes,[]);assert.equal(preserves,0);
 sizer.measure=()=>72;assert.equal(sizer.resize(input,update=>{preserves++;update();}),true);assert.deepEqual(writes,['72px']);assert.equal(preserves,1);
 sizer.measure=()=>48;sizer.resize(input,update=>{preserves++;update();});assert.deepEqual(writes,['72px','48px']);
});
test('an explicit close guards an unsaved custom status and the active save cannot be dismissed',async()=>{
 const {canDismissModal}=await load('modal-policy.js');
 const requestSource=app.slice(app.indexOf('function requestModalClose('),app.indexOf('\nfunction closeModal(',app.indexOf('function requestModalClose(')));
 const form={dataset:{}},closed=[],notices=[];
 const context={t:value=>value,modalType:'custom-status',modalDirty:true,profileDirty:false,serverGeneralDirty:false,serverPoliciesDirty:false,roleDirty:false,memberRoleDrafts:{},state:{pending:[],sending:false},imageUploads:0,$:selector=>selector==='#modal-root form'?form:form.dataset.submitting==='true'||form.dataset.saving==='true'?form:null,canDismissModal,closeModal:(...args)=>closed.push(args),toast:message=>notices.push(message)};
 const request=vm.runInNewContext('('+requestSource+')',context);
 for(const reason of ['backdrop','gesture'])request(reason);assert.equal(closed.length,0);
 request('explicit');assert.deepEqual(closed[0],[false,false,true]);
 form.dataset.submitting='true';request('explicit');request('escape');assert.equal(closed.length,1);assert.equal(notices.length,2);
});
test('an incoming call preserves an active editing dialog instead of replacing its unsaved form',async()=>{
 const {canDismissModal}=await load('modal-policy.js');
 const code=app.slice(app.indexOf('function showIncomingCall('),app.indexOf('\nfunction showAuth(',app.indexOf('function showIncomingCall(')));
 const context={state:{blockedIds:[],users:[]},call:{active:null},incomingCall:null,sounds:{startRing(){}},modalType:'custom-status',modalDirty:true,imageUploads:0,$:()=>({}),canDismissModal,toast(){},showModal(){assert.fail('An incoming call replaced the editor.');}};
 const payload={user:{id:'u_caller',displayName:'Caller'}};vm.runInNewContext('('+code+')',context)(payload);assert.equal(context.incomingCall,payload);
});

test('explicit forum and media submit buttons publish on touch while mobile Enter stays a newline',async()=>{
 const start=app.indexOf("  if (event.target.id === 'composer')",app.indexOf("document.addEventListener('submit'")),end=app.indexOf('\n  const form =',start);assert.ok(start>=0&&end>start);
 for(const desktopEnter of [false,true]){let sent=0,prevented=0;const handler=vm.runInNewContext('(async event=>{'+app.slice(start,end)+'})',{desktopEnter,sendMessage:async()=>sent++});
  for(const name of ['button[type=submit]','input[type=submit]']){await handler({target:{id:'composer'},submitter:{matches:selectors=>selectors.split(',').includes(name)},preventDefault:()=>prevented++});}
  assert.equal(sent,2);await handler({target:{id:'composer'},submitter:null,preventDefault:()=>prevented++});assert.equal(sent,desktopEnter?3:2);assert.equal(prevented,3);
 }
});
