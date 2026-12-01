'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const load=name=>import(require('node:url').pathToFileURL(path.join(process.env.NEXUS_TEST_BROWSER_MODULES,name)).href);
const {normalizePreferences}=require('../server/preferences'),{SHORTCUT_IDS,validShortcut}=require('../server/shortcuts');
test('client/server shortcut validation agrees and stores only bounded supported account actions',async()=>{
 const model=await load('shortcut-model.js');assert.deepEqual(model.SHORTCUT_ACTIONS.map(item=>item.id),SHORTCUT_IDS);
 for(const value of [null,'Mod+KeyK','Mod+Shift+KeyM','Alt+ArrowDown','Ctrl+Alt+KeyX','Meta+Comma','F8','KeyM','Shift+KeyM','Ctrl+KeyR','Alt+F4','F5','Ctrl+Ctrl+KeyM','Shift+Mod+KeyM','Mod+Unknown','x'.repeat(100),42,{}])assert.equal(model.validShortcut(value),validShortcut(value),String(value));
 assert.deepEqual(normalizePreferences({shortcuts:{microphone:'Alt+KeyM',search:null}}),{shortcuts:{microphone:'Alt+KeyM',search:null}});
 for(const value of [[],null,{unknown:'Alt+KeyM'},{search:'KeyK'},{search:'Ctrl+KeyW'},{search:{code:'KeyK'}},Object.fromEntries(Array.from({length:40},(_,i)=>['x'+i,null]))])assert.throws(()=>normalizePreferences({shortcuts:value}),/valid keyboard/);
});
test('Mod follows the desktop platform, exact modifier sets are required, and unsafe typing chords are ignored',async()=>{
 const {matchesShortcut,shortcutFromEvent,shortcutBindings,shortcutLabel}=await load('shortcut-model.js'),event={code:'KeyM',key:'m',ctrlKey:true,shiftKey:true,altKey:false,metaKey:false};
 assert.equal(matchesShortcut(event,'Mod+Shift+KeyM',false),true);assert.equal(matchesShortcut(event,'Mod+Shift+KeyM',true),false);assert.equal(matchesShortcut({...event,altKey:true},'Mod+Shift+KeyM',false),false);
 assert.equal(shortcutFromEvent(event,false),'Mod+Shift+KeyM');assert.equal(shortcutFromEvent({...event,ctrlKey:false,metaKey:true},true),'Mod+Shift+KeyM');assert.equal(shortcutLabel('Mod+Comma',false),'Ctrl + ,');assert.equal(shortcutBindings({search:null}).search,null);
});
test('keyboard execution respects modal gating, IME composition, disabled bindings and key repeat',async()=>{
 const {KeyboardShortcuts}=await load('shortcuts.js'),doc=new EventTarget(),win=new EventTarget(),calls=[];let allowed=true,values={};
 const controller=new KeyboardShortcuts({doc,win,getOverrides:()=>values,canRun:()=>allowed,run:action=>calls.push(action),onChange(){}});
 function press(extra={}){const event={code:'KeyK',ctrlKey:true,key:'k',metaKey:false,altKey:false,shiftKey:false,isComposing:false,repeat:false,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){this.stopped=true;},...extra};controller.handleKey(event);return event;}
 assert.equal(press().defaultPrevented,true);assert.deepEqual(calls,['search']);press({repeat:true});assert.equal(calls.length,1);press({isComposing:true});press({key:'Dead'});press({getModifierState:key=>key==='AltGraph'});assert.equal(calls.length,1);allowed=false;assert.equal(press().defaultPrevented,false);allowed=true;values={search:null};assert.equal(press().defaultPrevented,false);controller.destroy();
});
test('equivalent shortcut preference maps do not enqueue repeated account writes',async t=>{
 const {PreferenceSync}=await load('preferences.js');const original=globalThis.localStorage,nav=Object.getOwnPropertyDescriptor(globalThis,'navigator');globalThis.localStorage={getItem:()=>null,setItem(){}};Object.defineProperty(globalThis,'navigator',{value:{onLine:false},configurable:true});
 t.after(()=>{globalThis.localStorage=original;if(nav)Object.defineProperty(globalThis,'navigator',nav);else delete globalThis.navigator;});
 const sync=new PreferenceSync({request:async()=>{throw new Error('No write needed.');},onApply(){},onStatus(){}});t.after(()=>sync.detach());sync.attach('u_keys',{preferences:{shortcuts:{search:null,microphone:'Alt+KeyM'}},revision:1},{});sync.queue({shortcuts:{microphone:'Alt+KeyM',search:null}});assert.deepEqual(sync.pending,{});
});
test('large custom emoji libraries expose successive bounded pages through the complete category selector',async()=>{
 const {emojiPicker,emojiGrid,EMOJI_SEARCH_CONFIG}=await load('pickers.js');const items=Array.from({length:500},(_,i)=>({id:'x_'+i,kind:'emoji',name:'emoji_'+i,url:'/files/f_'+i}));
 const html=emojiPicker('insert-emoji','',items,{category:'Server'});assert.match(html,/class="emoji-category-bar"/);assert.match(html,/data-category="Objects"/);assert.doesNotMatch(html,/<select|class="emoji-tabs"/);assert.equal((html.match(/data-expression-id=/g)||[]).length,EMOJI_SEARCH_CONFIG.pageSize);assert.match(html,/data-action="emoji-more"/);
 const all=emojiGrid('Server','insert-emoji','','',items,560);assert.equal((all.match(/data-expression-id=/g)||[]).length,500);assert.doesNotMatch(all,/data-action="emoji-more"/);
});

test('revealing a selected channel scrolls only its sidebar surface and leaves visible selections still',async()=>{
 const {revealSidebarSelection}=await load('navigation.js');const surface={clientHeight:500,scrollTop:0,getBoundingClientRect:()=>({top:0,bottom:500}),querySelectorAll:()=>[item]};
 const item={dataset:{id:'c_last'},getClientRects:()=>[{}],getBoundingClientRect:()=>({top:900-surface.scrollTop,bottom:944-surface.scrollTop})},root={querySelector:()=>surface};
 assert.equal(revealSidebarSelection(root,'c_missing'),false);assert.equal(surface.scrollTop,0);assert.equal(revealSidebarSelection(root,'c_last'),true);assert.equal(surface.scrollTop,452);revealSidebarSelection(root,'c_last');assert.equal(surface.scrollTop,452);surface.clientHeight=0;assert.equal(revealSidebarSelection(root,'c_last'),false);
});

test('immediate media sends preserve unfinished text and queued uploads, and reject concurrent duplicate clicks',async()=>{
 const vm=require('node:vm'),fs=require('node:fs');const source=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8'),start=source.indexOf('async function sendPickedExpression('),end=source.indexOf('async function sendMessage(',start);
 const pending=[{id:'f_unfinished',uploading:true}],input={value:'Unfinished text',disabled:false},state={pending,activeConv:'dm_fixture',activeThread:null,replyTo:null,connected:true,sending:false,loadingMessages:false,messages:[]},requests=[];let finish;
 const context={state,$:()=>input,UI:{canWrite:()=>true,currentServer:()=>null},canAttachExpressions:()=>true,messageCooldowns:{remaining:()=>({milliseconds:0}),accept(){}},updateComposerLimit(){},closePopover(){},request:(_url,options)=>{requests.push(options.body);return new Promise(resolve=>finish=resolve);},sounds:{play(){}},renderMessages(){},markRead(){},toast(){},t:x=>x};vm.createContext(context);vm.runInContext(source.slice(start,end)+';globalThis.sendPickedExpression=sendPickedExpression;',context);
 const first=context.sendPickedExpression({expressionId:'x_chosen'});await context.sendPickedExpression({expressionId:'x_chosen'});assert.equal(requests.length,1);assert.equal(requests[0].text,'');assert.deepEqual(Array.from(requests[0].stickers),['x_chosen']);assert.equal(requests[0].attachments.length,0);finish({message:{id:'m_sent'}});await first;
 assert.equal(input.value,'Unfinished text');assert.equal(state.pending,pending);assert.equal(state.pending[0].uploading,true);assert.equal(state.sending,false);assert.equal(state.messages.length,1);
});


test('shortcut search matches action names, localized labels, assigned chords and disabled actions without altering bindings',async()=>{
 const {findShortcuts,shortcutSettingsContent,SHORTCUT_SEARCH_CONFIG}=await load('shortcuts.js'),{configureLocale}=await load('i18n.js');
 const bindings={microphone:'Alt+KeyQ',emoji:null},before=JSON.stringify(bindings);
 assert.equal(findShortcuts('microphone',bindings)[0].id,'microphone');assert.equal(findShortcuts('alt q',bindings)[0].id,'microphone');
 assert.ok(findShortcuts('Not assigned',bindings).some(item=>item.id==='emoji'));assert.equal(findShortcuts('no-such-action-182',bindings).length,0);
 configureLocale({language:'ro'});try{assert.ok(findShortcuts('microfon',bindings).some(item=>item.id==='microphone'));assert.ok(findShortcuts('microphone',bindings).some(item=>item.id==='microphone'));}finally{configureLocale({language:'en'});}
 assert.equal(JSON.stringify(bindings),before);assert.equal(findShortcuts().length,SHORTCUT_IDS.length);
 const html=shortcutSettingsContent(bindings,'<img src=x>');assert.ok(html.includes('value="&lt;img src=x&gt;"'));assert.ok(!html.includes('<img src=x>'));assert.ok(html.includes('id="shortcut-search-empty"'));assert.ok(html.includes('maxlength="'+SHORTCUT_SEARCH_CONFIG.maxQueryLength+'"'));
});
