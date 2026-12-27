import { html as uiHTML, t } from './i18n.js';
import { CONFIG } from './config.js';
import { icon } from './icons.js';

// One visible notification at a time. A persistent update can wait behind a
// transient message without losing its button or consuming a second row.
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
    if (!node.hidden && life.duration > 0 && !life.hover && !life.focus) {
      life.timer = setTimeout(() => this.dismiss(node), life.duration);
    }
  }
  present() {
    const current = [...this.items.values()];
    const held = current.find(node => {
      const life = this.lifetimes.get(node);
      return life.focus || life.hover;
    });
    const transient = current.filter(node => this.lifetimes.get(node).duration > 0);
    const active = held || transient.find(node => this.lifetimes.get(node).error) || transient[0] || current[0];
    for (const node of current) {
      const hidden = node !== active;
      if (node.hidden === hidden) continue;
      node.hidden = hidden;
      this.restart(node);
    }
  }
  dismiss(node) {
    const life = this.lifetimes.get(node);
    if (!life) return;
    clearTimeout(life.timer);
    this.lifetimes.delete(node);
    if (this.items.get(life.key) === node) this.items.delete(life.key);
    node.remove();
    this.present();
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
      this.present();
      this.restart(existing);
      return existing;
    }
    // A transient confirmation should not displace a pending update action.
    if (this.items.size >= CONFIG.maxToasts) {
      const current = [...this.items.values()];
      const transient = current.filter(item => this.lifetimes.get(item).duration > 0);
      const replace = transient.find(item => !this.lifetimes.get(item).focus && !this.lifetimes.get(item).hover);
      this.dismiss(replace || transient[0] || current[0]);
    }
    const node = document.createElement('div');
    node.className = `toast${error ? ' error' : ''}${action ? ' has-action' : ''}`;
    node.innerHTML = uiHTML`<span class="toast-symbol" aria-hidden="true">${icon(error ? 'alert' : action ? 'bell' : 'check', 16)}</span><span class="toast-message"></span><button class="icon-button" type="button" data-action="dismiss-toast" aria-label="Dismiss notification">${icon('close', 16)}</button>`;
    node.querySelector('.toast-message').textContent = message;
    if (action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'toast-action';
      button.dataset.action = action.name;
      button.textContent = action.label;
      node.insertBefore(button, node.lastElementChild);
    }
    const life = { key, error, duration, hover: false, focus: false };
    this.lifetimes.set(node, life);
    this.items.set(key, node);
    const pause = (name, value) => {
      life[name] = value;
      this.present();
      this.restart(node);
    };
    node.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') pause('hover', true); });
    node.addEventListener('pointerleave', () => pause('hover', false));
    node.addEventListener('focusin', () => pause('focus', true));
    node.addEventListener('focusout', event => { if (!node.contains(event.relatedTarget)) pause('focus', false); });
    node.hidden = true;
    this.present();
    this.root.append(node);
    return node;
  }
}
