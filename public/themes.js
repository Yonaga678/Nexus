import { html as uiHTML, t } from './i18n.js';
// Layout geometry is independent of the account's dark or light mode.
export const THEMES=Object.freeze({
  nexus:{name:'Nexus',description:'The original continuous workspace.',preview:'nexus'},
  orbit:{name:'Orbit',description:'Floating panels, calm gaps and rounded edges.',preview:'orbit'},
});
export const normalizeTheme = key => key==='orbit'?'orbit':'nexus';
export function applyTheme(key,root=document.documentElement) {const theme=normalizeTheme(key);if(root.dataset.theme!==theme)root.dataset.theme=theme;}
export function applyScrollbarVisibility(visible,root=document.documentElement) {const value=visible===false?'hidden':'visible';if(root.dataset.scrollbars!==value)root.dataset.scrollbars=value;}
function themePreview(theme) {
  return uiHTML`<span class="interface-theme-preview theme-preview-${theme}" aria-hidden="true"><i class="theme-preview-nav"></i><i class="theme-preview-sidebar"></i><i class="theme-preview-conversation"></i><i class="theme-preview-members"></i></span>`;
}
export function themeOptionsMarkup(selected='nexus') {
  return uiHTML`<section class="interface-themes" aria-labelledby="interface-theme-title"><h3 id="interface-theme-title">Interface theme</h3><p class="field-hint">Choose the layout. Both themes support Dark and Light.</p><div class="interface-theme-options" role="group" aria-label="Interface themes">${Object.entries(THEMES).map(([key,theme])=>uiHTML`<button type="button" class="interface-theme-option ${selected===key?'selected':''}" data-action="set-theme" data-theme="${key}" aria-pressed="${selected===key}">${themePreview(theme.preview)}<span class="theme-option-label"><strong>${t(theme.name)}</strong><span class="theme-selection" aria-hidden="true">${selected===key?'✓':''}</span></span><small>${t(theme.description)}</small></button>`).join('')}</div></section>`;
}
