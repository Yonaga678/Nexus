import { html as uiHTML, t } from './i18n.js';
import { settingsSearchMarkup } from './settings-search.js';
import { icon } from './icons.js';
import { CONFIG } from './config.js';

// Shared dialog navigation. The width breakpoint matches CONFIG.mobileBreakpoint
// and the settings navigation media query in styles.css.
export const ACCOUNT_SETTINGS_TABS = Object.freeze([
  ['profile', 'Your profile'], ['media', 'Voice & video'],
  ['preferences', 'Preferences'], ['shortcuts', 'Shortcuts'], ['appearance', 'Appearance'],
  ['blocked', 'Blocked users'], ['account', 'Account'],
]);
const NAV_ICONS = Object.freeze({
  shortcuts:'keyboard', profile: 'user', media: 'video', preferences: 'settings', appearance: 'sparkle',
  blocked: 'ban', account: 'shield', expressions:'smile', general: 'settings', permissions: 'lock',
  channels: 'hash', categories: 'folder', roles: 'shield', members: 'people',
  moderation: 'shield', audit: 'list', overview: 'edit', behavior: 'settings',
});
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

export function settingsShellMarkup({ title, tabs, active, action, pageId, content, panels = false, support=false }) {
  const selected = tabs.some(([key]) => key === active) ? active : tabs[0]?.[0];
  const label = tabs.find(([key]) => key === selected)?.[1] || title;
  return uiHTML`<div class="settings-shell" data-settings-shell data-settings-scope="${action==='settings-tab'?'settings':action==='server-tab'?'server-settings':'channel-settings'}" data-settings-mode="${panels ? 'panels' : 'pages'}" data-settings-active="${escape(selected)}">
    <aside class="settings-sidebar" id="${pageId}-navigation" aria-label="${escape(t(title))}">
      <div class="settings-sidebar-heading"><strong>${escape(t(title))}</strong><button type="button" class="icon-button settings-sidebar-close" data-action="close-settings-navigation" aria-label="Back to settings">${icon('arrow',20)}</button></div>
      ${settingsSearchMarkup()}<nav class="settings-navigation" role="tablist" aria-orientation="vertical" aria-label="${escape(t(title))} sections">
        ${tabs.map(([key, text]) => uiHTML`<button type="button" id="${pageId}-tab-${key}" class="settings-nav-item ${key === selected ? 'active' : ''}" role="tab" aria-selected="${key === selected}" aria-controls="${panels ? pageId + '-panel-' + key : pageId}" tabindex="${key === selected ? 0 : -1}" data-action="${action}" data-tab="${key}" data-settings-key="${key}" data-settings-label="${escape(text)}">${icon(NAV_ICONS[key] || 'settings',20)}<span>${escape(t(text))}</span></button>`).join('')}
      </nav>${support?uiHTML`<a class="settings-support-link" href="${CONFIG.donationUrl}" target="_blank" rel="noopener noreferrer" aria-label="Support Nexus with an optional donation via Revolut">${icon('heart',20)}<span>Support Nexus</span>${icon('arrow',16)}</a>`:''}
    </aside>
    <button type="button" class="settings-navigation-scrim" data-action="close-settings-navigation" aria-label="Close settings sections" tabindex="-1" hidden></button>
    <div class="settings-main">
      <header class="settings-header"><button type="button" class="icon-button settings-menu-toggle" data-action="toggle-settings-navigation" aria-controls="${pageId}-navigation" aria-expanded="false" aria-label="Show settings sections" title="Show settings sections">${icon('menu',20)}</button><h2 id="modal-title" data-settings-current>${escape(t(label))}</h2></header>
      <section id="${pageId}" class="settings-page" data-settings-page ${panels ? '' : `role="tabpanel" tabindex="0" aria-labelledby="${pageId}-tab-${selected}"`}>${content}</section>
    </div>
  </div>`;
}

export function syncSettingsNavigation(root, active) {
  const shell = root?.matches?.('[data-settings-shell]') ? root : root?.querySelector('[data-settings-shell]');
  if (!shell) return;
  const buttons = [...shell.querySelectorAll('[data-settings-key]')];
  const selected = buttons.find(button => button.dataset.settingsKey === active);
  if (!selected) return;
  shell.dataset.settingsActive = active;
  for (const button of buttons) {
    const current = button === selected;
    button.classList.toggle('active', current);
    button.setAttribute('aria-selected', String(current));
    button.tabIndex = current ? 0 : -1;
  }
  const heading = shell.querySelector('[data-settings-current]');
  const label = selected.querySelector('span').textContent;
  if (heading.textContent !== label) heading.textContent = label;
  const page = shell.querySelector('[data-settings-page]');
  if (shell.dataset.settingsMode === 'panels') {
    for (const panel of page.querySelectorAll('[data-settings-panel]')) {
      panel.hidden = panel.dataset.settingsPanel !== active;
      panel.setAttribute('aria-labelledby', page.id + '-tab-' + panel.dataset.settingsPanel);
    }
  } else page.setAttribute('aria-labelledby', selected.id);
}

export function createSettingsNavigation(root, { beforeOpen = () => {} } = {}) {
  const media = window.matchMedia(`(max-width: ${CONFIG.mobileBreakpoint}px)`);
  const scrollPositions = new WeakMap();
  let shell = null, open = false, lastFocused = null;
  const toggle = () => shell?.querySelector('.settings-menu-toggle');
  function apply() {
    if (!shell) return;
    const drawer = media.matches;
    shell.classList.toggle('settings-navigation-open', drawer && open);
    const sidebar = shell.querySelector('.settings-sidebar');
    sidebar.inert = drawer && !open;
    sidebar.setAttribute('aria-hidden', String(drawer && !open));
    shell.querySelector('.settings-main').inert = drawer && open;
    shell.querySelector('.settings-navigation-scrim').hidden = !drawer || !open;
    toggle().setAttribute('aria-expanded', String(drawer && open));
  }
  function refresh() {
    const current = root.querySelector('[data-settings-shell]');
    if (current !== shell) { shell = current; open = false; lastFocused = null; }
    apply();
  }
  function close({ restoreFocus = false } = {}) {
    const wasOpen = open;
    open = false; apply();
    if (restoreFocus && wasOpen && media.matches) toggle()?.focus({ preventScroll: true });
  }
  function focusControl(node) {
    if (!node) return;
    if (node.matches('[data-settings-key]')) {
      for (const button of shell.querySelectorAll('[data-settings-key]')) button.tabIndex = button === node ? 0 : -1;
    }
    node.focus({ preventScroll: true });
    // Scroll only the navigation, never the form or its containing dialog.
    const navigation = node.closest('.settings-navigation');
    if (!navigation) return;
    const item = node.getBoundingClientRect(), viewport = navigation.getBoundingClientRect();
    if (item.top < viewport.top) navigation.scrollTop -= viewport.top - item.top;
    else if (item.bottom > viewport.bottom) navigation.scrollTop += item.bottom - viewport.bottom;
  }
  function focusTab(active) {
    if (!shell) return;
    const node = media.matches && !open ? toggle() : [...shell.querySelectorAll('[data-settings-key]')].find(button => button.dataset.settingsKey === active);
    focusControl(node);
  }
  function show() {
    refresh();
    if (!shell || !media.matches) return;
    beforeOpen(); open = true; apply();
    focusControl(shell.querySelector('[data-settings-key][aria-selected=true]'));
  }
  function selectPanel(active) {
    if (!shell || shell.dataset.settingsMode !== 'panels') return;
    const page = shell.querySelector('[data-settings-page]');
    if (![...page.querySelectorAll('[data-settings-panel]')].some(panel => panel.dataset.settingsPanel === active)) return;
    let positions = scrollPositions.get(shell);
    if (!positions) { positions = new Map(); scrollPositions.set(shell, positions); }
    positions.set(shell.dataset.settingsActive, page.scrollTop);
    syncSettingsNavigation(shell, active);
    page.scrollTop = positions.get(active) || 0;
  }
  function onClick(event) {
    const button = event.target.closest('button[data-action]');
    if (!button || !root.contains(button)) return;
    const action = button.dataset.action;
    if (action === 'toggle-settings-navigation') {
      event.preventDefault(); event.stopPropagation();
      if (open) close({ restoreFocus: true }); else show();
    } else if (action === 'close-settings-navigation') {
      event.preventDefault(); event.stopPropagation(); close({ restoreFocus: true });
    } else if (action === 'settings-section') {
      event.preventDefault(); event.stopPropagation();
      selectPanel(button.dataset.tab); close({ restoreFocus: true });
    }
  }
  function onKeyDown(event) {
    if (!shell || root.querySelector('#dialog-guard-root')) return;
    if (open && event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); close({ restoreFocus: true }); return;
    }
    if (open && event.key === 'Tab') {
      const nodes = [...shell.querySelector('.settings-sidebar').querySelectorAll('input:not([disabled]),button:not([disabled]),a[href]')].filter(node => node.tabIndex >= 0 && node.getClientRects().length);
      const first = nodes[0], last = nodes.at(-1);
      event.stopPropagation();
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      return;
    }
    const button = event.target.closest('[data-settings-key]');
    if (!button || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const buttons = [...shell.querySelectorAll('[data-settings-key]')];
    const at = buttons.indexOf(button);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (at + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
    event.preventDefault(); event.stopPropagation();
    focusControl(buttons[next]);
  }
  function onInvalid(event) {
    const panel = event.target.closest('[data-settings-panel]');
    if (!panel?.hidden) return;
    selectPanel(panel.dataset.settingsPanel);
    close();
  }
  function onFocusIn(event) { lastFocused = event.target; }
  function onResize() {
    // CSS and inert can blur a control before the media-query callback runs.
    const focused = root.contains(document.activeElement) ? document.activeElement : lastFocused;
    const inSidebar = focused?.isConnected && shell?.querySelector('.settings-sidebar')?.contains(focused);
    const hiddenDesktopControl = focused?.isConnected && focused.matches('.settings-menu-toggle,.settings-sidebar-close');
    refresh(); close();
    if (media.matches && inSidebar) focusControl(toggle());
    else if (!media.matches && hiddenDesktopControl) focusTab(shell?.dataset.settingsActive);
  }
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('invalid', onInvalid, true);
  root.addEventListener('focusin', onFocusIn);
  media.addEventListener('change', onResize);
  return {
    refresh, close, focusTab, selectPanel,
    isOpen: () => open,
    destroy() {
      root.removeEventListener('click', onClick); root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('invalid', onInvalid, true); root.removeEventListener('focusin', onFocusIn);
      media.removeEventListener('change', onResize);
    },
  };
}
