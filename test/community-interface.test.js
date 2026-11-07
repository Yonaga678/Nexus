'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {resolvePermissions}=require('../server/permissions');
const PUBLIC=path.join(__dirname,'../public'),urls=new Map();
function sourceURL(name){if(urls.has(name))return urls.get(name);let source=fs.readFileSync(path.join(PUBLIC,name),'utf8');for(const relative of new Set([...source.matchAll(/['"](.\/[^'"\n]+\.js)['"]/g)].map(match=>match[1]))){const target=path.posix.normalize(path.posix.join(path.posix.dirname(name),relative)),url=JSON.stringify(sourceURL(target));source=source.split("'"+relative+"'").join(url).split('"'+relative+'"').join(url);}const result='data:text/javascript;base64,'+Buffer.from(source).toString('base64');urls.set(name,result);return result;}
const load=name=>import(sourceURL(name));
function fixture(){const user={id:'u_owner',username:'owner',displayName:'Owner',status:'online',badges:[],createdAt:'2026-01-01'},channel={id:'c_general',name:'general',type:'text',topic:'**Hello** #general',allowedRoleIds:[]},server={id:'s_community',name:'Community',role:'owner',ownerId:user.id,rules:'# Rules\n\nBe kind.\n\n## Channels\nRead #general.',memberCount:2,channels:[channel],roles:[],members:[{userId:user.id,role:'owner',roleIds:[]}],categories:[{id:'cat_first',name:'First',position:0},{id:'cat_second',name:'Second',position:1}]};return {user,users:[user],servers:[server],dms:[],activeServer:server.id,activeConv:channel.id,config:{maxProfileBytes:5*1024**3,maxServerRulesLength:32000,maxRoleNameLength:32},messages:[],voice:[],collapsedCategories:{}};}
test('category menus support creation, rename, move and confirmed deletion under category permission',async()=>{
  const {contextMenuModel}=await load('context-menu.js'),state=fixture();
  const first=contextMenuModel(state,{kind:'category',id:'cat_first'});for(const action of ['add-channel','edit-category','move-category','delete-category'])assert.ok(first.items.some(item=>item.action===action));
  const limited={...state.servers[0],role:'member',permissions:resolvePermissions({},[{permissions:['manageCategories']}])};state.servers=[limited];
  const second=contextMenuModel(state,{kind:'category',id:'cat_second'});assert.ok(second.items.some(item=>item.action==='move-category'&&item.direction===-1));assert.ok(!second.items.some(item=>item.action==='add-channel'));
  limited.permissions=resolvePermissions();const basic=contextMenuModel(state,{kind:'category',id:'cat_first'});assert.ok(!basic.items.some(item=>['delete-category','move-category'].includes(item.action)));
});
test('empty channel sidebar menus expose only the actions the account can perform',async()=>{
  const {contextMenuModel}=await load('context-menu.js'),state=fixture();assert.equal(contextMenuModel(state,{kind:'channel-space',id:state.activeServer}).items.length,2);
  state.servers[0].role='member';state.servers[0].permissions=resolvePermissions();assert.equal(contextMenuModel(state,{kind:'channel-space',id:state.activeServer}),null);
  state.servers[0].permissions=resolvePermissions({},[{permissions:['createChannels']}]);assert.equal(contextMenuModel(state,{kind:'channel-space',id:state.activeServer}).items[0].action,'add-channel');
});
test('channel references resolve only the supplied visible channels, survive Markdown and preserve punctuation',async()=>{
  const {channelResolver}=await load('channel-links.js'),{markdown}=await load('message-format.js'),state=fixture(),options={resolveChannel:channelResolver(state.servers[0])};
  const html=markdown('**Read #general.**\n<#c_general> and #hidden\n`#general`',options);assert.equal((html.match(/data-action="channel-link"/g)||[]).length,2);assert.ok(html.includes('</button>.</strong>'));assert.ok(html.includes('<code>#general</code>'));assert.ok(!html.includes('data-id="hidden"'));
  const atStart=markdown('#general hello',options);assert.ok(atStart.startsWith('<p>'));assert.ok(!atStart.includes('<h1>'));
  const passive=markdown('#general https://example.test',{...options,interactive:false});assert.ok(!passive.includes('<button'));assert.ok(!passive.includes('<a '));
});
test('channel reference aliases are bounded and ambiguous names cannot target the wrong channel',async()=>{
  const {channelResolver,channelSuggestions}=await load('channel-links.js'),state=fixture(),server=state.servers[0];server.channels.push({id:'other',name:'GENERAL',type:'text'});assert.equal(channelResolver(server)('general'),null);
  assert.equal(channelResolver(server)('c_general',true).id,'c_general');server.channels=Array.from({length:100},(_,i)=>({id:'c_'+i,name:'Channel '+i}));assert.equal(channelSuggestions(server,'').length,8);
});
test('long rulebooks keep their complete safe Markdown inside the split reader',async()=>{
  const {rulesDialogMarkup}=await load('community-views.js'),state=fixture(),server=state.servers[0];server.rules='# Full rules\n\n'+('Safe text. '.repeat(1800))+'\n\n## End\nEND_RULEBOOK <script>alert(1)</script>';
  const html=rulesDialogMarkup(state,server,{join:true});assert.ok(html.includes('END_RULEBOOK'));assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('community-rules-sidebar'));assert.ok(html.includes('data-join-rule-scroll'));assert.match(html,/data-rules-accepted disabled/);assert.match(html,/data-action="confirm-server-join"[^>]*disabled/);
});
test('rule confirmation stays disabled until the reader reaches the end and the member checks acceptance',async()=>{
  const {JoinRuleReader}=await load('community-views.js'),listeners=new Map();const checkbox={disabled:false,checked:false,addEventListener:(name,fn)=>listeners.set('check:'+name,fn),removeEventListener(){}};
  const reader={isConnected:true,scrollHeight:1000,clientHeight:400,scrollTop:0,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener(){},firstElementChild:null},button={},progress={textContent:''};
  const layout={querySelector:selector=>selector.includes('scroll')?reader:selector.includes('accepted')?checkbox:selector.includes('confirm')?button:progress};const root={querySelector:selector=>selector.includes('join-required')?layout:selector.includes(':checked')&&checkbox.checked&&!checkbox.disabled?checkbox:null};
  const control=new JoinRuleReader(()=>root);control.attach();assert.equal(checkbox.disabled,true);assert.equal(button.disabled,true);assert.equal(control.accepted(),false);
  reader.scrollTop=600;listeners.get('scroll')();assert.equal(checkbox.disabled,false);assert.equal(button.disabled,true);checkbox.checked=true;listeners.get('check:change')();assert.equal(button.disabled,false);assert.equal(control.accepted(),true);control.detach();
});
test('automatic welcome messages render a safe profile link and do not group with normal messages',async()=>{
  const ui=await load('ui.js'),{groupMessage}=await load('chat-tools.js'),state=fixture(),message={id:'m_welcome',conversationId:'c_general',authorId:'u_new',text:'Welcome @newmember to #general!',createdAt:'2026-01-01T10:00:00Z',systemKind:'member-joined',systemData:JSON.stringify({username:'newmember',displayName:'<New member>'})};
  const html=ui.renderMessage(state,message);assert.ok(html.includes('Automatic welcome'));assert.ok(html.includes('data-action="profile" data-id="u_new"'));assert.ok(html.includes('&lt;New member&gt;'));assert.ok(html.includes('data-action="channel-link"'));
  assert.equal(groupMessage(message,{...message,systemKind:''}),false);
});
test('owner name, color and icon appear in the role chip and follow the ownership identity',async()=>{
  const ui=await load('ui.js'),{orderedRoles,memberGroups}=await load('role-display.js'),state=fixture(),server=state.servers[0];Object.assign(server,{ownerRoleName:'Founder',ownerRoleColor:'#66aaff',ownerRoleIcon:'star',ownerRoleDisplay:true});
  const html=ui.rolesMarkup(server,server.members[0]);assert.ok(html.includes('Founder'));assert.ok(html.includes('--role-color:#66aaff'));assert.ok(!html.includes('Server owner</span>'));assert.equal(orderedRoles(server)[0].id,'__owner__');assert.equal(memberGroups(server,state.users)[0].label,'Founder');
});
test('preferences retain notification connection details and hide redundant sound, gesture and microphone-test controls',async()=>{
  const {preferenceSettingsMarkup}=await load('preference-ui.js'),{mediaSettingsMarkup}=await load('media-ui.js');const html=preferenceSettingsMarkup({motion:true,showScrollbars:true},{enabled:true});assert.ok(html.includes('Connected'));assert.ok(html.includes('Show scrollbars'));assert.ok(!html.includes('Test sound'));assert.ok(!html.includes('Touch gestures'));assert.ok(!html.includes('Sounds ·'));
  const media=mediaSettingsMarkup();assert.ok(media.includes('data-audio-meter="microphone"'));assert.ok(!media.includes('media-test-microphone'));assert.ok(media.includes('Test speakers'));
});
test('theme options are separate from color and donation is one labelled external link in account settings',async()=>{
  const ui=await load('ui.js'),{THEMES,themeOptionsMarkup}=await load('themes.js'),state=fixture();assert.equal(Object.keys(THEMES).length,2);const appearance=ui.appearanceMarkup({palette:'ruby',theme:'orbit'});assert.ok(appearance.includes('Interface color'));assert.ok(appearance.includes('Interface theme'));assert.ok(themeOptionsMarkup('orbit').includes('data-theme="orbit" aria-pressed="true"'));
  const settings=ui.settingsMarkup(state,'profile',{palette:'coral'},state.user);assert.equal((settings.match(/href="https:\/\/revolut.me\/norbertbaricz"/g)||[]).length,1);assert.ok(settings.includes('rel="noopener noreferrer"'));assert.ok(settings.includes('Support Nexus'));
});
test('blocked-user search accepts @usernames and bounds result rendering for a large saved list',async()=>{
  const {blockedResultsMarkup}=await load('people-settings.js'),users=Array.from({length:1000},(_,i)=>({id:'u_'+i,username:'blocked'+i,displayName:'Blocked '+i}));assert.equal((blockedResultsMarkup(users).match(/data-action="unblock-user"/g)||[]).length,20);
  const exact=blockedResultsMarkup(users,{query:'@blocked999'});assert.equal((exact.match(/data-action="unblock-user"/g)||[]).length,1);assert.ok(exact.includes('data-id="u_999"'));
});
test('new topic editors are multiline and the sidebar exposes an explicit category add action',async()=>{
  const community=await load('community-ui.js'),ui=await load('ui.js'),state=fixture(),server=state.servers[0];assert.match(community.createChannelMarkup(server),/<textarea name="topic"[^>]*rows="5"/);assert.match(community.channelSettingsMarkup(server,server.channels[0]),/<textarea id="edit-channel-topic"/);
  assert.match(ui.chatHeader(state,'general',{topic:server.channels[0].topic}),/<div class="header-title channel-topic-trigger"[^>]*data-action="channel-topic"/);
  const sidebar=ui.sidebarMainMarkup(state);assert.ok(sidebar.includes('data-server-channel-surface="s_community"'));assert.ok(sidebar.includes('class="icon-button category-add-channel"'));assert.ok(!sidebar.includes('data-action="edit-category"'));
});

test('server overview uses the verified badge and compact Members label while preserving authoritative counts',async()=>{
  const ui=await load('ui.js'),state=fixture(),server=state.servers[0];Object.assign(server,{official:true,onlineCount:25,memberCount:1000});
  const markup=ui.homeMarkup(state);assert.ok(markup.includes('server-home-title'));assert.ok(markup.includes('Official server'));assert.ok(markup.includes('<span>Members</span>'));assert.ok(!markup.includes('online / total members'));assert.ok(markup.includes('25 / 1000'));assert.ok(markup.includes('25 online out of 1000 members'));
  server.official=false;assert.ok(!ui.homeMarkup(state).includes('Official server'));
  delete server.onlineCount;delete server.memberCount;state.users[0].status='invisible';assert.equal(ui.serverMemberStats(server,state.users).text,'0 / 1');
  server.onlineCount=9;server.memberCount=2;assert.equal(ui.serverMemberStats(server,state.users).text,'2 / 2');
});

test('overview cards distinguish all six channel types and use the configured channel glyphs',async()=>{
  const ui=await load('ui.js'),{CHANNEL_TYPES}=await load('chat-tools.js'),state=fixture();
  state.servers[0].channels=Object.keys(CHANNEL_TYPES).map((type,index)=>({id:`c_type_${index}`,name:`Prepared ${type}`,type,icon:type==='forum'?'help':type==='announcement'?'heart':''}));
  const markup=ui.homeMarkup(state);
  for(const channel of state.servers[0].channels){const card=markup.split(`data-id="${channel.id}"`)[1].split('</button>')[0];assert.ok(card.includes(ui.channelGlyph(channel,22)));assert.ok(card.includes(`<small>${channel.type==='text'?'Text channel':channel.type==='voice'?'Voice channel':CHANNEL_TYPES[channel.type]}</small>`));}
  assert.equal((markup.match(/Text channel<\/small>/g)||[]).length,1);
});

test('empty-channel greetings resolve authorized stable references and escape owner content',async()=>{
  const ui=await load('ui.js'),state=fixture();state.servers[0].welcomeMessage='Read <#c_general> and <#c_private>. <script>unsafe</script>';
  const markup=ui.messagesMarkup(state);assert.ok(markup.includes('data-action="channel-link" data-id="c_general"'));assert.ok(!markup.includes('data-id="c_private"'));assert.ok(!markup.includes('<script>'));assert.ok(markup.includes('&lt;script&gt;'));
  state.servers[0].channels[0].name='renamed-help';assert.ok(ui.messagesMarkup(state).includes('#renamed-help'));
});

test('rule readers have one close control, consistent empty joins and a mobile disclosure instead of a second fixed sidebar',async()=>{
  const {rulesDialogMarkup}=await load('community-views.js'),state=fixture(),server=state.servers[0];
  const read=rulesDialogMarkup(state,server);assert.ok(!read.includes('Close rules'));assert.ok(!read.includes('community-rules-footer'));assert.ok(read.includes('rules-mobile-summary'));
  const join=rulesDialogMarkup(state,server,{join:true});assert.ok(join.includes('data-rules-accepted disabled'));assert.ok(join.includes('data-rules-progress'));assert.ok(join.includes('Join server'));
  server.rules='';const empty=rulesDialogMarkup(state,server,{join:true});assert.ok(!empty.includes('data-rules-accepted'));assert.ok(!empty.includes('data-rules-progress'));assert.ok(!/data-action="confirm-server-join"[^>]*disabled/.test(empty));
});
test('short-height rule readers gate acceptance on their continuous scroll surface and remove both listeners',async t=>{
  const {JoinRuleReader}=await load('community-views.js'),events=new Map(),removed=[];let bottom=1400;
  const original=globalThis.getComputedStyle;globalThis.getComputedStyle=()=>({overflowY:'auto'});t.after(()=>{if(original===undefined)delete globalThis.getComputedStyle;else globalThis.getComputedStyle=original;});
  const main={getBoundingClientRect:()=>({bottom:320}),addEventListener:(name,fn)=>events.set('main:'+name,fn),removeEventListener:name=>removed.push('main:'+name)};
  const reader={isConnected:true,closest:()=>main,scrollHeight:1200,clientHeight:1200,scrollTop:0,getBoundingClientRect:()=>({bottom}),addEventListener:(name,fn)=>events.set('reader:'+name,fn),removeEventListener:name=>removed.push('reader:'+name)};
  const checkbox={disabled:false,checked:false,addEventListener:(name,fn)=>events.set('check:'+name,fn),removeEventListener(){}},button={},progress={};
  const layout={querySelector:q=>q.includes('scroll')?reader:q.includes('accepted')?checkbox:q.includes('confirm')?button:progress},root={querySelector:q=>q.includes('join-required')?layout:checkbox.checked&&!checkbox.disabled?checkbox:null};
  const control=new JoinRuleReader(()=>root);control.attach();assert.equal(checkbox.disabled,true);bottom=320;events.get('main:scroll')();assert.equal(checkbox.disabled,false);assert.equal(button.disabled,true);checkbox.checked=true;events.get('check:change')();assert.equal(control.accepted(),true);assert.equal(button.disabled,false);control.detach();assert.deepEqual(removed,['reader:scroll','main:scroll']);
});
test('welcome icons are bounded, match backend validation and safely render a server icon snapshot',async()=>{
  const {CONFIG}=await load('config.js'),ui=await load('ui.js'),{WELCOME_ICONS}=require('../server/membership'),state=fixture();
  assert.deepEqual(CONFIG.welcomeIcons.map(([key])=>key),WELCOME_ICONS);
  assert.ok(ui.welcomeIconMarkup({joinMessageIcon:'heart'}).includes('<svg'));assert.equal(ui.welcomeIconMarkup({joinMessageIcon:'<script>'}),ui.welcomeIconMarkup({joinMessageIcon:'nexus'}));
  const snapshot=ui.welcomeIconMarkup({},{icon:'server',serverName:'<Retained>',serverIcon:'/files/f_safe',serverAccent:'#aabbcc',serverIconCrop:{x:20,y:80,zoom:2}});assert.ok(snapshot.includes('/files/f_safe'));assert.ok(snapshot.includes('scale(2)'));assert.ok(!snapshot.includes('<Retained>'));
  const message={id:'m_system',authorId:state.user.id,conversationId:state.activeConv,createdAt:'2026-01-01T10:00:00Z',systemKind:'member-joined',mentions:[state.user.id],systemData:'{"icon":"heart","username":"owner","displayName":"Owner"}',text:'Welcome @owner'};
  const markup=ui.renderMessage(state,message);assert.ok(markup.includes('system-message mentioned'));assert.ok(markup.includes('data-action="profile"'));assert.ok(ui.serverSettingsMarkup(state.servers[0],state.servers[0],1024,32000).includes('name="joinMessageIcon"'));
});

test('rule section links collapse the mobile outline and scroll only the active reader',async t=>{
 const {scrollToRuleSection}=await load('community-views.js'),calls=[],summary={open:true},main={kind:'main'},reader={scrollTop:50,closest:()=>main,querySelector:()=>summary,getBoundingClientRect:()=>({top:100}),scrollTo:options=>calls.push(options)},heading={closest:()=>reader,getBoundingClientRect:()=>({top:700})};
 const previous=globalThis.getComputedStyle;globalThis.getComputedStyle=node=>node===summary?{display:'block'}:{overflowY:'hidden'};t.after(()=>{if(previous===undefined)delete globalThis.getComputedStyle;else globalThis.getComputedStyle=previous;});
 const root={querySelector:id=>id==='#rules-section-2'?heading:null};assert.equal(scrollToRuleSection(root,'rules-section-2'),true);assert.equal(summary.open,false);assert.deepEqual(calls,[{top:630,behavior:'instant'}]);assert.equal(scrollToRuleSection(root,'not-a-section'),false);assert.equal(scrollToRuleSection(root,'rules-section-99'),false);
});
