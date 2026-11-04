import { html as uiHTML, t } from './i18n.js';
import { icon } from './icons.js';

// Installation and notification permission are independent. No private offline cache.
export const APP_INSTALL_CONFIG = Object.freeze({ worker:'/service-worker.js', scope:'/' });
export class AppInstall {
  constructor({win=globalThis.window,nav=globalThis.navigator,onChange=()=>{}}={}) {
    Object.assign(this,{win,nav,onChange});this.deferred=null;this.busy=false;this.sessionInstalled=false;this.started=false;
    this.display=win?.matchMedia?.('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: fullscreen)');
    this.before=event=>{event.preventDefault();this.deferred=event;this.changed();};
    this.installed=()=>{this.sessionInstalled=true;this.deferred=null;this.changed();};
    this.displayChanged=()=>this.changed();
  }
  snapshot() {
    const installed=Boolean(this.sessionInstalled||this.display?.matches||this.nav?.standalone);
    const agent=this.nav?.userAgent||'',platform=this.nav?.userAgentData?.platform||this.nav?.platform||'';
    const ios=/iPad|iPhone|iPod/.test(agent)||/Mac/.test(platform)&&this.nav?.maxTouchPoints>1;
    const safari=!ios&&/Safari/.test(agent)&&!/Chrome|Chromium|Edg|OPR|Android/.test(agent);
    return {installed,ready:Boolean(this.deferred)&&this.win?.isSecureContext===true&&!installed&&!this.busy,busy:this.busy,secure:this.win?.isSecureContext===true,platform:ios?'ios':safari&&/Mac/.test(platform)?'mac-safari':'browser'};
  }
  changed() {this.onChange(this.snapshot());}
  start() {
    if(this.started)return;this.started=true;
    this.win?.addEventListener('beforeinstallprompt',this.before);this.win?.addEventListener('appinstalled',this.installed);this.display?.addEventListener?.('change',this.displayChanged);this.changed();
    if(this.win?.isSecureContext&&this.nav?.serviceWorker?.register)this.worker=this.nav.serviceWorker.register(APP_INSTALL_CONFIG.worker,{scope:APP_INSTALL_CONFIG.scope,updateViaCache:'none'}).catch(()=>null);
  }
  async prompt() {
    if(!this.snapshot().ready)return {outcome:'unavailable'};
    const event=this.deferred;this.deferred=null;this.busy=true;this.changed();
    try {await event.prompt();return await event.userChoice;}
    finally {this.busy=false;this.changed();}
  }
  dispose() {
    this.win?.removeEventListener('beforeinstallprompt',this.before);this.win?.removeEventListener('appinstalled',this.installed);this.display?.removeEventListener?.('change',this.displayChanged);this.started=false;this.deferred=null;
  }
}
export function installButtonMarkup(value={},compact=false) {
  if(value.installed)return '';
  return uiHTML`<button type="button" class="${compact?'navigation-install':'button-secondary'}" data-action="install-app" aria-label="Install Nexus" ${value.busy?'disabled':''}>${icon('download',18)}<span>${value.busy?t('Opening installer…'):t('Install Nexus')}</span></button>`;
}
export function installGuideMarkup(value={}) {
  const guidance=value.platform==='ios'?uiHTML`<li>Open your browser’s Share menu.</li><li>Select <strong>Add to Home Screen</strong>.</li><li>Confirm with <strong>Add</strong>.</li>`:value.platform==='mac-safari'?uiHTML`<li>Open Safari’s <strong>File</strong> menu.</li><li>Select <strong>Add to Dock…</strong>.</li><li>Confirm with <strong>Add</strong>.</li>`:uiHTML`<li>Open your browser’s menu or the install icon beside the address.</li><li>Select <strong>Install Nexus</strong>, <strong>Install app</strong> or <strong>Add to Home Screen</strong>.</li><li>Confirm the installation.</li>`;
  return uiHTML`<h2 id="modal-title">Install Nexus</h2>${value.secure===false?uiHTML`<p class="modal-description">Open the secure HTTPS address of Nexus to install it on this device.</p>`:uiHTML`<p class="modal-description">Use your browser to add Nexus to this device.</p><ol class="install-steps">${guidance}</ol><p class="field-hint">If installation is unavailable, Nexus stays available in this browser.</p>`}`;
}
