'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');

const LOCAL = '/files/f_role';
function element(tagName,src,role) {
  const attrs = new Map([['src',src]]);
  return {
    tagName, dataset: { roleFallback:role },
    getAttribute: name => attrs.get(name) ?? null,
    setAttribute: (name,value) => attrs.set(name,value),
    matches(){ return false; }
  };
}
test('role defaults follow the owner identity in both the editor and every role chip', async () => {
  const {roleGlyph} = await import('../public/ui.js');
  const {iconPicker} = await import('../public/community-ui.js');
  const {icon} = await import('../public/icons.js');
  for (const [ownerRole, name] of [[true,'crown'],[false,'shield']]) {
    const markup = iconPicker(LOCAL, 'role-icon', name);
    assert.equal(markup.split('data-icon="' + name + '"').length,2);
    assert.ok(markup.includes('data-role-fallback="' + name + '"'));
    assert.ok(roleGlyph({ownerRole,icon:LOCAL}).includes('data-role-fallback="' + name + '"'));
    assert.equal(roleGlyph({ownerRole,icon:''}),icon(name,16));
  }
});
test('a failed role image only keeps the substitute for the same source, role and bounded retry period', async () => {
  const {imageFailed,preserveImageFallback} = await import('../public/image-fallback.js');
  const {icon} = await import('../public/icons.js');
  for (const role of ['crown','shield']) {
    const parent=element('SPAN'), image=element('IMG',LOCAL,role);
    parent.matches = selector => selector === '.role-icon-art';
    image.parentElement=parent;
    image._nexusMotion={active:true,source:LOCAL,applied:'blob:still'};
    assert.equal(imageFailed(image),false);
    image._nexusMotion.applied=LOCAL;
    assert.equal(imageFailed(image),true);
    assert.equal(parent.innerHTML,icon(role,16));
    const desired = {...element('SPAN'),firstElementChild:element('IMG',LOCAL,role)};
    assert.equal(preserveImageFallback(parent,desired),true);
    parent._nexusFailure.until=0;
    assert.equal(preserveImageFallback(parent,desired),false);
    imageFailed(image);
    desired.firstElementChild=element('IMG','/files/f_replaced',role);
    assert.equal(preserveImageFallback(parent,desired),false);
  }
});
test('missing attachments have one inline placeholder without a second network request or error loop', async () => {
  const {imageFailed,preserveImageFallback}=await import('../public/image-fallback.js');
  const image=element('IMG',LOCAL);
  image.parentElement=element('BUTTON');
  assert.equal(imageFailed(image),true);
  assert.match(image.getAttribute('src'),/^data:image\/svg\+xml,/);
  const desired=element('IMG',LOCAL);
  preserveImageFallback(image,desired);
  assert.equal(desired.getAttribute('src'),image.getAttribute('src'));
  assert.ok(imageFailed(image));
  assert.equal(image.hidden,true);
  const changed=element('IMG','/files/f_restored');
  preserveImageFallback(image,changed);
  assert.equal(changed.getAttribute('src'),'/files/f_restored');
});
