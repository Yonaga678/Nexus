import { html as uiHTML, t } from './i18n.js';
import { CONFIG } from './config.js';
import { icon } from './icons.js';

// ViewportLayout owns positioning. Notices only manage content and lifetimes.
export class Notices {
  constructor(root) {
    this.root = root;
    this.items = new Map();
    this.lifetimes = new WeakMap();
    root.setAttribute('aria-label', t('Notifications'));
  }
  restart(node) {
    const life = this.lifetimes.get(node);
    if (!life) return;
    clearTimeout(life.timer);
    if (life.duration > 0 && !life.hover && !life.focus) {
      life.timer = setTimeout(() => this.dismiss(node), life.duration);
    }
  }
  dismiss(node) {
    const life = this.lifetimes.get(node);
    if (!life) return;
    clearTimeout(life.timer);
    this.lifetimes.delete(node);
    if (this.items.get(life.key) === node) this.items.delete(life.key);
    node.remove();
  }
  dismissAction(action) {
    for (const node of [...this.root.children]) {
      if (node.querySelector(`[data-action="${action}"]`)) this.dismiss(node);
    }
  }
  show(message, error = false, { duration = CONFIG.toastDurationMs, action = null } = {}) {
    const key = JSON.stringify([error, message, action?.name]);
    const existing = this.items.get(key);
    if (existing?.isConnected) {
      this.lifetimes.get(existing).duration = duration;
      this.restart(existing);
      return existing;
    }
    // A transient confirmation should not displace a pending update action.
    if (this.items.size >= CONFIG.maxToasts) {
      const current = [...this.items.values()];
      this.dismiss(current.find(item => this.lifetimes.get(item)?.duration > 0) || current[0]);
    }
    const node = document.createElement('div');
    node.className = `toast${error ? ' error' : ''}${action ? ' has-action' : ''}`;
    node.innerHTML = uiHTML`<span class="toast-symbol" aria-hidden="true">${icon(error ? 'alert' : action ? 'bell' : 'check', 18)}</span><span class="toast-message"></span><button class="icon-button" type="button" data-action="dismiss-toast" aria-label="Dismiss notification">${icon('close', 18)}</button>`;
    node.querySelector('.toast-message').textContent = message;
    if (action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'toast-action';
      button.dataset.action = action.name;
      button.textContent = action.label;
      node.insertBefore(button, node.lastElementChild);
    }
    const life = { key, duration, hover: false, focus: false };
    this.lifetimes.set(node, life);
    this.items.set(key, node);
    const pause = (name, value) => { life[name] = value; this.restart(node); };
    node.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') pause('hover', true); });
    node.addEventListener('pointerleave', () => pause('hover', false));
    node.addEventListener('focusin', () => pause('focus', true));
    node.addEventListener('focusout', event => { if (!node.contains(event.relatedTarget)) pause('focus', false); });
    this.root.append(node);
    this.restart(node);
    return node;
  }
}
