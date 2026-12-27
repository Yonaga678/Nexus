'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../public/viewport.js'), 'utf8');
const load = () => import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

test('the keyboard close animation retains each visible height after focus leaves the editor', async () => {
  const { viewportFrame } = await load();
  let frame = viewportFrame({ layoutHeight: 844, visual: { height: 844, scale: 1, offsetTop: 0 } }); assert.equal(frame.height, '844px');
  for (const height of [760, 620, 480, 480, 560, 700, 844]) {
    frame = viewportFrame({ layoutHeight: 844, visual: { height, scale: 1, offsetTop: 0 }, previous: frame });
    assert.equal(frame.height, height + 'px'); assert.equal(frame.top, '0px');
  }
});
test('visual panning, pinch zoom, layout-resizing browsers and invalid intermediate reads have safe geometry', async () => {
  const { viewportFrame } = await load();
  const panned = viewportFrame({ layoutHeight: 844, visual: { height: 480, scale: 1, offsetTop: 90 } }); assert.equal(panned.top, '90px');
  assert.equal(viewportFrame({ layoutHeight: 844, visual: { height: 844, scale: 1, offsetTop: 90 } }).top, '0px');
  const zoomed = viewportFrame({ layoutHeight: 844, visual: { height: 422, scale: 2, offsetTop: 90 } }); assert.equal(zoomed.height, '100dvh'); assert.equal(zoomed.top, '0px'); assert.equal(zoomed.visualHeight, '422px');
  assert.equal(viewportFrame({ layoutHeight: 480 }).height, '480px');
  for (const height of [0, -1, NaN, Infinity]) assert.equal(viewportFrame({ layoutHeight: 844, visual: { height }, previous: panned }), panned);
  assert.equal(viewportFrame({ layoutHeight: 0 }).height, '100dvh');
});
function fixture() {
  const values = new Map(), frames = new Map(); let writes = 0, next = 0;
  const doc = new EventTarget(), win = new EventTarget(), visual = new EventTarget();
  doc.documentElement = { style: { getPropertyValue: name => values.get(name) || '', setProperty: (name, value) => { values.set(name, value); writes++; } } };
  Object.assign(visual, { height: 844, scale: 1, offsetTop: 0 });
  Object.assign(win, { document: doc, AbortController, visualViewport: visual, innerHeight: 844, requestAnimationFrame: callback => { frames.set(++next, callback); return next; }, cancelAnimationFrame: id => frames.delete(id) });
  return { win, doc, visual, values, frames, writes: () => writes, flush: () => { const pending = [...frames.values()]; frames.clear(); for (const callback of pending) callback(); } };
}
test('resize/focus/scroll notifications share one frame; blur does not restore the full page behind an open keyboard', async () => {
  const { ViewportLayout } = await load(), f = fixture(); let layouts = 0;
  const controller = new ViewportLayout({ window: f.win, document: f.doc, onLayout: () => layouts++ });
  f.visual.height = 480;
  f.visual.dispatchEvent(new Event('resize')); f.win.dispatchEvent(new Event('resize')); f.doc.dispatchEvent(new Event('focusout'));
  assert.equal(f.frames.size, 1); f.flush(); assert.equal(f.values.get('--viewport-height'), '480px');
  const writes = f.writes(); f.doc.dispatchEvent(new Event('focusout')); f.visual.dispatchEvent(new Event('scroll')); f.flush();
  assert.equal(f.values.get('--viewport-height'), '480px'); assert.equal(f.writes(), writes); assert.equal(layouts, 2);
  f.visual.height = 700; f.visual.dispatchEvent(new Event('resize')); f.flush(); assert.equal(f.values.get('--viewport-height'), '700px');
  f.visual.height = 844; f.visual.dispatchEvent(new Event('resize')); f.flush(); assert.equal(f.values.get('--viewport-height'), '844px');
  controller.destroy(); f.win.dispatchEvent(new Event('resize')); assert.equal(f.frames.size, 0);
});
test('a restored page/orientation refreshes geometry without rebuilding the UI or changing input focus', async () => {
  const { ViewportLayout } = await load(), f = fixture(); const editor = {}; f.doc.activeElement = editor;
  const controller = new ViewportLayout({ window: f.win, document: f.doc });
  f.win.innerHeight = f.visual.height = 390; f.win.dispatchEvent(new Event('orientationchange')); f.win.dispatchEvent(new Event('pageshow')); f.flush();
  assert.equal(f.values.get('--viewport-height'), '390px'); assert.equal(f.doc.activeElement, editor); controller.destroy();
});
test('out-of-order keyboard viewport events cannot expand the workspace behind the keyboard', async () => {
  const { viewportFrame } = await load();
  assert.equal(viewportFrame({ layoutHeight: 480, visual: { height: 844, scale: 1, offsetTop: 0 } }).height, '480px');
  assert.equal(viewportFrame({ layoutHeight: 844, visual: { height: 480, scale: 1, offsetTop: 0 } }).height, '480px');
  assert.equal(viewportFrame({ layoutHeight: 844, visual: { height: 844, scale: 1, offsetTop: 0 } }).height, '844px');
});
test('keyboard focus repairs root document panning without moving panels or focus; pinch zoom remains native',async()=>{
 const {ViewportLayout}=await load(),f=fixture(),editor={},panel={scrollTop:220},resets=[];
 f.doc.activeElement=editor;f.doc.scrollingElement={scrollTop:180,scrollLeft:0};f.win.scrollY=180;f.win.scrollX=0;
 f.win.scrollTo=options=>{resets.push(options);f.win.scrollY=f.win.scrollX=0;};
 const controller=new ViewportLayout({window:f.win,document:f.doc});assert.equal(resets.length,1);assert.equal(f.doc.scrollingElement.scrollTop,0);assert.equal(panel.scrollTop,220);assert.equal(f.doc.activeElement,editor);
 f.win.scrollY=200;f.doc.scrollingElement.scrollTop=200;f.win.dispatchEvent(new Event('scroll'));f.flush();assert.equal(resets.length,2);assert.equal(f.doc.scrollingElement.scrollTop,0);
 f.visual.scale=2;f.win.scrollY=160;f.doc.scrollingElement.scrollTop=160;f.visual.dispatchEvent(new Event('scroll'));f.flush();assert.equal(resets.length,2);assert.equal(f.doc.scrollingElement.scrollTop,160);assert.equal(f.doc.activeElement,editor);
 controller.destroy();
});

test('overlay offsets track pinch panning without changing the layout viewport',async()=>{
  const {ViewportLayout}=await load(),f=fixture();
  f.win.innerWidth=390;Object.assign(f.visual,{width:195,height:422,scale:2,offsetTop:84,offsetLeft:64});
  const owner=new ViewportLayout({window:f.win,document:f.doc});
  assert.equal(f.values.get('--viewport-height'),'100dvh');assert.equal(f.values.get('--visual-top'),'0px');
  assert.equal(f.values.get('--overlay-left'),'64px');assert.equal(f.values.get('--overlay-top'),'84px');
  assert.equal(f.values.get('--overlay-width'),'195px');assert.equal(f.values.get('--overlay-height'),'422px');
  f.visual.offsetLeft=129;f.visual.dispatchEvent(new Event('scroll'));f.flush();
  assert.equal(f.values.get('--overlay-left'),'129px');assert.equal(f.values.get('--visual-top'),'0px');owner.destroy();
});
test('overlay bounds use symmetric screen cutout gutters and leave the keyboard unobstructed',async()=>{
  const {overlayBounds}=await load(),f=fixture();f.win.innerWidth=740;
  Object.assign(f.visual,{width:740,height:260,offsetTop:78});
  f.win.getComputedStyle=()=>({getPropertyValue:key=>({'--settings-safe-left':'38px','--settings-safe-bottom':'20px'}[key]||'0px')});
  assert.deepEqual(overlayBounds(f.win,12),{left:50,top:90,width:640,height:216});
});
test('invalid visual sizes retain the last overlay dimensions and stale offsets are clamped',async()=>{
  const {overlayFrame}=await load(),previous={left:0,top:0,width:320,height:470};
  const frame=overlayFrame({layoutWidth:320,layoutHeight:500,visual:{width:0,height:NaN,offsetTop:65,offsetLeft:-25},previous});
  assert.deepEqual(frame,{left:0,top:30,width:320,height:470});
});

test('sidebar notices follow the profile edges at each workspace inset and width',async()=>{
  const {noticeSlot,NOTICE_LAYOUT:{gap}}=await load();
  const frame={left:10,top:10,width:1346,height:748};
  for(const [left,width] of [[0,260],[11,314],[11,390]]){
    const profile={left,width,right:left+width,top:672,bottom:750},sidebar={top:91};
    const slot=noticeSlot(frame,{sidebar,profile});
    assert.equal(slot.placement,'sidebar');
    assert.equal(slot.left,profile.left+gap);
    assert.equal(slot.left+slot.width,profile.right-gap);
    assert.equal(slot.anchor,profile.top-gap);
    assert.ok(slot.anchor-slot.limit>sidebar.top);
  }
});

test('both the audio dock and the taller camera preview keep a full gutter above the call',async()=>{
  const {noticeSlot,NOTICE_LAYOUT:{gap}}=await load();
  const frame={left:10,top:10,width:1346,height:748},sidebar={top:92};
  const profile={left:11,width:314,right:325,top:679,bottom:757};
  for(const height of [58,125,240]){
    const dock={left:21,right:315,top:profile.top-gap-height,bottom:profile.top-gap};
    const slot=noticeSlot(frame,{sidebar,profile,dock});
    assert.equal(slot.placement,'sidebar');
    assert.equal(slot.left,dock.left);
    assert.equal(slot.left+slot.width,dock.right);
    assert.equal(slot.anchor+gap,dock.top);
    assert.ok(slot.anchor-slot.limit>sidebar.top);
  }
});

test('a mobile drawer uses the profile while a closed drawer protects the editor and bottom call',async()=>{
  const {noticeSlot}=await load();
  const frame={left:10,top:10,width:370,height:824},sidebar={top:68};
  const profile={left:0,width:316,right:316,top:690,bottom:768};
  const dock={left:0,right:390,top:768,bottom:844};
  const composer={left:0,right:390,top:638,bottom:768};
  assert.equal(noticeSlot(frame,{sidebar,profile,composer,dock}).anchor,680);
  assert.equal(noticeSlot(frame,{composer,dock}).anchor,628);
  assert.equal(noticeSlot(frame,{dock}).anchor,758);
  assert.equal(noticeSlot(frame,{controls:composer}).anchor,628);
  assert.equal(noticeSlot(frame).anchor,834);
});

test('landscape, displaced keyboards and zoom stay within the visible frame',async()=>{
  const {noticeSlot}=await load();
  for(const frame of [{left:10,top:10,width:548,height:300},{left:29,top:85,width:262,height:200},{left:193,top:250,width:162,height:260}]){
    const sidebar={top:68},profile={left:0,width:316,right:316,top:690,bottom:768};
    const dock={left:0,right:568,top:frame.top+frame.height-60,bottom:frame.top+frame.height};
    const slot=noticeSlot(frame,{sidebar,profile,dock});
    assert.equal(slot.placement,'floating');
    assert.ok(slot.left>=frame.left&&slot.left+slot.width<=frame.left+frame.width);
    assert.equal(slot.anchor,dock.top-10);
    assert.ok(slot.limit>=58&&slot.anchor-slot.limit>=frame.top);
  }
});

test('a short open landscape drawer retains room for channels and keeps the call unobstructed',async()=>{
  const {noticeSlot}=await load();
  const frame={left:10,top:10,width:548,height:300},sidebar={top:64};
  const profile={left:1,width:278,right:279,top:181,bottom:259};
  const dock={left:0,right:568,top:260,bottom:320},composer={left:0,right:568,top:143,bottom:260};
  const slot=noticeSlot(frame,{sidebar,profile,dock,composer,main:{top:64}});
  assert.equal(slot.placement,'floating');
  assert.ok(slot.left>profile.right && slot.left+slot.width<=558);
  assert.equal(slot.anchor,133);
  assert.ok(slot.limit>=58 && slot.anchor-slot.limit>=64);
});

test('notices follow the call and leave channel layout and scrolling untouched throughout their lifetime',async()=>{
  const {NoticeLayout}=await load();
  const element=box=>({getBoundingClientRect:()=>box,querySelector:()=>null,style:{},childElementCount:1});
  const profile=element({left:11,right:325,top:679,bottom:757,width:314,height:78});
  const dock=element({left:21,right:315,top:611,bottom:669,width:294,height:58});
  const content=element(),sidebar=element({top:92,width:314,height:665});
  const list=Object.freeze({scrollHeight:900,clientHeight:400,scrollTop:500});
  content.style=Object.freeze({marginBottom:'0px'});
  content.querySelector=selector=>selector==='.sidebar-scroll'?list:null;
  const elements={'#user-bar':profile,'#call-dock':dock,'#main':element(),'#sidebar':sidebar,'#sidebar-content':content};
  const app={querySelector:key=>elements[key]};
  const style=new Map(),observed=new Set();
  const root={...element({height:58}),dataset:{},toggleAttribute(){},removeAttribute(){},
    style:{setProperty:(name,value)=>style.set(name,value),removeProperty:name=>style.delete(name)},
    querySelector:()=>({isConnected:true})};
  const win={innerWidth:1366,innerHeight:768,document:{},getComputedStyle:()=>({getPropertyValue:()=>''}),
    MutationObserver:class {observe(){} disconnect(){}},
    ResizeObserver:class {observe(value){observed.add(value)} disconnect(){observed.clear()}}};
  const layout=new NoticeLayout(root,app,win);
  assert.ok(observed.has(dock)&&observed.has(profile)&&!observed.has(root));
  assert.equal(style.get('--notice-anchor'),'601px');
  assert.equal(content.style.marginBottom,'0px');
  assert.equal(list.scrollTop,500);
  root.getBoundingClientRect=()=>({height:164});
  layout.sync();
  assert.equal(style.get('--notice-anchor'),'601px');
  assert.equal(content.style.marginBottom,'0px');
  dock.getBoundingClientRect=()=>({width:0,height:0});
  layout.sync();
  assert.equal(style.get('--notice-anchor'),'669px');
  root.querySelector=()=>null;
  layout.bind();
  assert.equal(content.style.marginBottom,'0px');
  assert.equal(list.scrollTop,500);
  assert.equal(observed.size,0);
  assert.equal(style.size,0);
  layout.destroy();
});
