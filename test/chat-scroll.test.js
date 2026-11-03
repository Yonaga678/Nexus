'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Model the browser's scrollTop clamp when an auto-sized editor briefly shrinks.
const TEST_CONFIG = Object.freeze({ contentHeight: 2400, workspaceHeight: 480, chromeHeight: 175, phoneMaxHeight: 88, desktopMaxHeight: 150, minHeight: 48 });
const publicRoot = path.join(__dirname, '../public');
const source = name => fs.readFileSync(path.join(publicRoot, name), 'utf8');
const dataUrl = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
const configUrl = dataUrl(source('config.js'));
const load = () => import(dataUrl(source('chat-scroll.js').replace("'./config.js'", JSON.stringify(configUrl))));
const resizeSource = source('app.js').match(/function resizeInput\(\) \{[\s\S]*?\n\}/)[0];
const { CONFIG } = require('node:vm').runInNewContext(source('config.js').replace('export const CONFIG', 'const CONFIG') + ';({CONFIG})');

function environment(ChatScroll, { limit = TEST_CONFIG.phoneMaxHeight, following = true, gap = 0, inChat = true } = {}) {
  let inputHeight = limit, height = TEST_CONFIG.contentHeight, top = 0, changes = 0;
  const node = new EventTarget();
  Object.defineProperties(node, {
    clientHeight: { get: () => TEST_CONFIG.workspaceHeight - TEST_CONFIG.chromeHeight - inputHeight },
    scrollHeight: { get: () => height },
    scrollTop: { get: () => top, set: value => { top = Math.max(0, Math.min(value, height - node.clientHeight)); } },
  });
  node.isConnected = true;
  const editor = { style: {}, clientWidth: 300, closest: selector => inChat && selector === '#main .composer-area' ? {} : null };
  Object.defineProperty(editor.style, 'height', { set: value => { inputHeight = Math.min(limit, Math.max(TEST_CONFIG.minHeight, parseFloat(value))); } });
  Object.defineProperty(editor, 'scrollHeight', { configurable: true, get: () => {
    // The offscreen mirror does not change the live editor or history layout.
    return height;
  } });
  const doc = { activeElement: editor };
  const scroll = new ChatScroll({ getFollow: () => following, setFollow: value => { following = value; }, getHistory: () => false, motion: () => true, onChange: () => { changes++; } });
  scroll.bind(node); node.scrollTop = height - node.clientHeight - gap;
  const composerSizer={resize(input,preserve){
    // The production sizer measures a separate hidden field, then writes only
    // the final height. This fixture models the browser's resulting scroll clamp.
    const next=Math.min(limit,Math.max(TEST_CONFIG.minHeight,input.scrollHeight));
    if(next===inputHeight)return false;
    preserve(()=>{input.style.height=`${next}px`;});return true;
  }};
  const resize = vm.runInNewContext('(' + resizeSource + ')', { CONFIG, $: selector => selector === '#message-input' ? editor : null, syncComposerPlaceholder() {}, composerSizer, chatScroll: scroll });
  return { node, editor, doc, scroll, resize, following: () => following, changes: () => changes, inputHeight: () => inputHeight };
}

for (const [name, limit] of [['phone', TEST_CONFIG.phoneMaxHeight], ['desktop', TEST_CONFIG.desktopMaxHeight]]) {
  test(`continued typing in a capped ${name} composer keeps the latest message visible without waiting for ResizeObserver`, async () => {
    const { ChatScroll } = await load(), f = environment(ChatScroll, { limit });
    f.scroll.userIntent();
    for (let i = 0; i < 30; i++) {
      f.resize(); f.node.dispatchEvent(new Event('scroll'));
      assert.equal(f.scroll.distance(), 0, `edit ${i + 1} left the chat above its latest message`);
      assert.equal(f.following(), true); assert.equal(f.inputHeight(), limit); assert.equal(f.doc.activeElement, f.editor);
    }
  });
}
test('typing while reading earlier messages preserves the exact reading position and does not resume following', async () => {
  const { ChatScroll } = await load();
  for (const gap of [5, 40, 260, 700]) {
    const f = environment(ChatScroll, { following: false, gap }); const top = f.node.scrollTop;
    for (let i = 0; i < 5; i++) { f.resize(); assert.equal(f.node.scrollTop, top); assert.equal(f.following(), false); }
  }
});
test('clearing a multiline draft follows the new bottom while retaining input focus', async () => {
  const { ChatScroll } = await load(), f = environment(ChatScroll);
  // Change the measurement returned by the actual editor, leaving message height intact.
  Object.defineProperty(f.editor, 'scrollHeight', { configurable: true, get: () => { f.node.scrollTop = f.node.scrollTop; return TEST_CONFIG.minHeight; } });
  f.resize(); assert.equal(f.scroll.distance(), 0); assert.equal(f.inputHeight(), TEST_CONFIG.minHeight); assert.equal(f.doc.activeElement, f.editor);
});
test('composer measurements do not interrupt a smooth jump to the latest or a pinned message', async () => {
  const { ChatScroll } = await load();
  for (const mode of ['latest', 'anchor']) {
    const f = environment(ChatScroll, { following: mode === 'latest', gap: 5 }); const top = f.node.scrollTop;
    f.scroll.mode = mode; f.scroll.frame = 123;
    f.resize(); assert.equal(f.node.scrollTop, top); assert.equal(f.scroll.frame, 123); assert.equal(f.scroll.mode, mode);
  }
});
test('editing a modal caption does not reposition the conversation behind it', async () => {
  const { ChatScroll } = await load(), f = environment(ChatScroll, { inChat: false, gap: 30 });
  let guarded = 0; f.scroll.preserveLayout = update => { guarded++;update(); };
  f.resize(); assert.equal(guarded, 0); assert.equal(f.inputHeight(), TEST_CONFIG.phoneMaxHeight);
});
test('a failed layout measurement restores scroll state and a replaced conversation is left untouched', async () => {
  const { ChatScroll } = await load(), f = environment(ChatScroll);
  assert.throws(() => f.scroll.preserveLayout(() => { f.node.scrollTop = 0; throw new Error('measurement'); }), /measurement/);
  assert.equal(f.scroll.distance(), 0); assert.equal(f.following(), true);
  f.scroll.preserveLayout(() => { f.scroll.node = null; f.node.scrollTop = 100; });
  assert.equal(f.node.scrollTop, 100);
});
