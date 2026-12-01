'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const load=name=>import(require('node:url').pathToFileURL(path.join(process.env.NEXUS_TEST_BROWSER_MODULES,name)).href);
const EMOJI={id:'x_11111111-2222-4333-8444-555555555555',serverId:'s_fixture',kind:'emoji',name:'community_wave',url:'/files/f_fixture'};
const STICKER={...EMOJI,id:'x_66666666-7777-4888-8999-000000000000',kind:'sticker',name:'community_sticker'};
test('every built-in picker emoji and skin/keycap/flag samples have local artwork',async()=>{
  const {EMOJIS}=await load('chat-tools.js'),{emojiAsset}=await load('emoji-artwork.js');
  for(const emoji of [...EMOJIS,'👍🏽','👩🏿‍💻','🇷🇴','🇭🇺','🇵🇱','🇨🇳','1️⃣']){const asset=emojiAsset(emoji);assert.ok(asset,emoji);assert.ok(fs.existsSync(path.join(__dirname,'../public',asset)),emoji);}
});
test('custom emoji render in normal and emoji-only messages while code and HTML stay safe',async()=>{
  const {markdown}=await load('message-format.js'),token=`<:${EMOJI.name}:${EMOJI.id}>`,options={resolveEmoji:id=>id===EMOJI.id?EMOJI:null};
  const {ImageViewer}=await load('image-viewer.js');const entries=ImageViewer.prototype.entries.call({getState:()=>({messages:[{id:'m_fixture',text:token,expressions:[EMOJI],attachments:[{url:'/files/f_fixture',type:'image/png'}]}]})});assert.deepEqual(entries[0].expressions,[EMOJI]);
  assert.match(markdown('Hello '+token,options),/class="emoji-artwork custom-emoji"/);assert.match(markdown(token+' '+token,options),/class="emoji-message"/);
  assert.match(markdown('`'+token+'`',options),/<code>&lt;:community_wave:/);assert.doesNotMatch(markdown('`'+token+'`',options),/<img/);
  assert.doesNotMatch(markdown(token,{resolveEmoji:()=>({...EMOJI,url:'javascript:alert(1)'})}),/src=/);
  assert.match(markdown('<script>alert(1)</script>'),/&lt;script&gt;/);
  assert.doesNotMatch(markdown('```\n'+token+'\n```',options),/<img/);
});
test('custom emoji are a scoped category, searchable and serialized separately for text and reactions',async()=>{
  const {emojiPicker,emojiGrid}=await load('pickers.js');
  const normal=emojiPicker('insert-emoji','',[EMOJI],{category:'Server'});assert.match(normal,/data-category="Server"/);assert.match(normal,/custom-emoji/);
  assert.doesNotMatch(emojiPicker('insert-emoji'),/data-category="Server"/);
  assert.match(emojiGrid('Server','insert-emoji','','wave',[EMOJI]),/&lt;:community_wave:/);
  assert.match(emojiGrid('Server','reaction','m_fixture','',[EMOJI]),/data-emoji="custom:x_/);
});
test('one picker exposes emoji, stickers and GIFs with keyboard tabs and safe empty states',async()=>{
  const {expressionPicker,stickerGrid}=await load('expressions.js'),server={expressions:[EMOJI,STICKER]};
  for(const tab of ['emoji','stickers','gifs']){const html=expressionPicker({tab,server});assert.equal((html.match(/data-action="expression-tab"/g)||[]).length,3);assert.match(html,new RegExp('data-expression-tab="'+tab+'"'));}
  assert.match(stickerGrid(server),/data-action="pick-sticker"/);assert.doesNotMatch(stickerGrid(null),/data-action="pick-sticker"/);
  assert.match(stickerGrid(server,'',false),/disabled/);
  assert.doesNotMatch(expressionPicker({server,canUseGifs:false}),/data-tab="gifs"/);
});
test('inline video markup never autoplays or downloads the original eagerly',async()=>{
  const {inlineVideoContents,preserveInlineVideo}=await load('inline-video.js'),html=inlineVideoContents({url:'/files/f_fixture',name:'Original <video>.webm'});
  assert.match(html,/<video/);assert.match(html,/preload="metadata"/);assert.match(html,/muted playsinline/);assert.match(html,/data-inline-video-src="\/files\/f_fixture"/);
  assert.doesNotMatch(html,/\sautoplay|\scontrols|<source|<video[^>]*\ssrc=/);assert.match(html,/Original &lt;video&gt;/);
  assert.equal(inlineVideoContents({url:'https://outside.test/video',name:'bad'}),'');
  const attributes=new Map([['src','/files/f_fixture#t=0.1'],['data-preview-state','ready']]),desired={dataset:{inlineVideoSrc:'/files/f_fixture#t=0.1'},setAttribute:(name,value)=>attributes.set('desired:'+name,value)};
  preserveInlineVideo({tagName:'VIDEO',dataset:{inlineVideoSrc:desired.dataset.inlineVideoSrc},hasAttribute:name=>attributes.has(name),getAttribute:name=>attributes.get(name)},desired);
  assert.equal(attributes.get('desired:src'),attributes.get('src'));assert.equal(attributes.get('desired:data-preview-state'),'ready');
});
test('video previews load only nearby media with a bounded queue and stop cleanly on reset',async()=>{
  const {InlineVideoPreviews,INLINE_VIDEO}=await load('inline-video.js');let intersect;const nodes=[];
  for(let i=0;i<12;i++){const listeners=new Map();nodes.push({tagName:'VIDEO',dataset:{inlineVideoSrc:'/files/f_'+i},isConnected:true,videoWidth:640,videoHeight:360,readyState:2,duration:1,loads:0,listeners,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name),load(){this.loads++;},removeAttribute(name){delete this[name];}});}
  const win={IntersectionObserver:class{constructor(callback){intersect=callback;}observe(){}unobserve(){}disconnect(){}},MutationObserver:class{observe(){}disconnect(){}},setTimeout:()=>1,clearTimeout(){}};
  const previews=new InlineVideoPreviews({root:{querySelectorAll:()=>nodes},win});assert.equal(nodes.filter(node=>node.src).length,0);
  intersect(nodes.map(target=>({target,isIntersecting:true})));assert.equal(previews.active,INLINE_VIDEO.concurrency);assert.equal(nodes.filter(node=>node.src).length,INLINE_VIDEO.concurrency);
  nodes[0].listeners.get('loadeddata')();assert.equal(nodes[0].dataset.previewState,'ready');assert.equal(previews.active,INLINE_VIDEO.concurrency);assert.equal(nodes.filter(node=>node.src).length,INLINE_VIDEO.concurrency+1);
  intersect([{target:nodes[0],isIntersecting:false}]);assert.equal(nodes[0].src,undefined);assert.equal(previews.records.get(nodes[0]).started,false);
  previews.reset();assert.equal(previews.active,0);assert.equal(previews.records.size,0);assert.equal(nodes.filter(node=>node.src).length,0);previews.destroy();
});

test('video metadata with no picture waits for a late decoded frame; failed cards do not retry during scrolling',async()=>{
 const {InlineVideoPreviews}=await load('inline-video.js');let intersect;
 const nodes=Array.from({length:2},(_,i)=>({tagName:'VIDEO',dataset:{inlineVideoSrc:'/files/f_late_'+i},isConnected:true,videoWidth:0,videoHeight:0,readyState:0,duration:4,loads:0,listeners:new Map(),addEventListener(name,fn){this.listeners.set(name,fn);},removeEventListener(name){this.listeners.delete(name);},load(){this.loads++;},removeAttribute(name){delete this[name];}}));
 const win={IntersectionObserver:class{constructor(callback){intersect=callback;}observe(){}unobserve(){}disconnect(){}},MutationObserver:class{observe(){}disconnect(){}},setTimeout:()=>1,clearTimeout(){}};
 const previews=new InlineVideoPreviews({root:{querySelectorAll:()=>nodes},win});intersect(nodes.map(target=>({target,isIntersecting:true})));
 const [late,bad]=nodes;late.readyState=1;late.listeners.get('loadedmetadata')();assert.equal(late.dataset.previewState,undefined);assert.equal(previews.active,2);
 late.readyState=2;late.listeners.get('loadeddata')();assert.equal(late.dataset.previewState,undefined);
 late.videoWidth=640;late.videoHeight=360;late.listeners.get('resize')();assert.equal(late.dataset.previewState,'ready');assert.equal(previews.active,1);
 bad.error={code:4};bad.listeners.get('error')();assert.equal(bad.dataset.previewState,'error');assert.equal(previews.active,0);const loads=bad.loads;
 for(let i=0;i<5;i++){intersect([{target:bad,isIntersecting:false}]);intersect([{target:bad,isIntersecting:true}]);assert.equal(bad.dataset.previewState,'error');assert.equal(bad.loads,loads);}
 previews.destroy();assert.equal(previews.active,0);
});
test('status emoji is independent of text, legacy prefixes split only in the editor, and asset proof URLs stay constrained',async()=>{
 const {statusEditorValue,statusContent,statusEmojiMarkup}=await load('status-emoji.js'),{customEmojiArtwork}=await load('emoji-artwork.js');
 const old={customStatus:'🤪 I made this!'},draft=statusEditorValue(old);assert.equal(draft.customStatus,'I made this!');assert.equal(draft.customStatusEmoji,'🤪');assert.equal(old.customStatus,'🤪 I made this!');
 assert.equal(statusEditorValue({customStatus:'Hello 🤪'}).customStatusEmoji,'');assert.equal(statusEditorValue({customStatus:'🤪joined'}).customStatusEmoji,'');
 const asset={...EMOJI,url:'/files/f_fixture?status=u_fixture'},user={customStatus:'<hello>',customStatusEmoji:'custom:'+EMOJI.id,customStatusEmojiAsset:asset};
 assert.match(statusContent(user),/custom-emoji/);assert.match(statusContent(user),/&lt;hello&gt;/);assert.match(statusEmojiMarkup(user),/\?status=u_fixture/);
 assert.doesNotMatch(statusContent({...user,customStatus:''},'Online'),/Online/);
 assert.match(customEmojiArtwork({...asset,url:'/files/f_fixture?message=m_fixture'}),/\?message=m_fixture/);
 for(const url of ['/files/f_fixture?status=u_fixture&extra=1','https://outside.test/files/f_fixture','/files/f_fixture?status=../../secret','/files/f_fixture?status=u_fixture#bad'])assert.doesNotMatch(customEmojiArtwork({...asset,url}),/src=/);
});
test('only uploaded images and videos qualify for the viewer; expressions and documents stay out',async()=>{
 const {isViewerAttachment}=await load('media-attachments.js');
 const photo={url:'/files/f_fixture',type:'image/png'};assert.equal(isViewerAttachment(photo),true);assert.equal(isViewerAttachment({...photo,type:'video/mp4'}),true);
 for(const extra of [{kind:'sticker'},{expressionId:'x_fixture'},{provider:'giphy'},{gifId:'g_fixture'},{url:'/assets/gifs/wave.gif'},{type:'application/pdf'},{type:'audio/ogg'},{url:'https://outside.test/movie.mp4'}])assert.equal(isViewerAttachment({...photo,...extra}),false);
});
