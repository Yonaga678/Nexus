// Geometry stays local and separate from the shared, account-synced color palette.
export const THEMES=Object.freeze({
  nexus:{name:'Nexus',description:'The original continuous workspace.',preview:'nexus'},
  orbit:{name:'Orbit',description:'Floating panels, calm gaps and rounded edges.',preview:'orbit'},
  dusk:{name:'Dusk',description:'An ordered workspace with aligned rows, even spacing and quiet surfaces.',preview:'dusk'},
  mono:{name:'Mono',description:'An angular workbench with a side navigation rail and ruled sections.',preview:'mono'},
});
export function applyTheme(key,root=document.documentElement) {const theme=Object.hasOwn(THEMES,key)?key:'nexus';if(root.dataset.theme!==theme)root.dataset.theme=theme;}
export function applyScrollbarVisibility(visible,root=document.documentElement) {const value=visible===false?'hidden':'visible';if(root.dataset.scrollbars!==value)root.dataset.scrollbars=value;}
function themePreview(theme) {
  const details=['dusk','mono'].includes(theme)?'<b></b><b></b><em></em>':'';
  return `<span class="interface-theme-preview theme-preview-${theme}" aria-hidden="true"><i class="theme-preview-nav"></i><i class="theme-preview-sidebar"></i><i class="theme-preview-conversation">${details}</i><i class="theme-preview-members"></i></span>`;
}
export function themeOptionsMarkup(selected='nexus') {
  return `<section class="interface-themes" aria-labelledby="interface-theme-title"><h3 id="interface-theme-title">Interface theme</h3><p class="field-hint">Change the shape and arrangement of the interface. Your selected color applies to every theme.</p><div class="interface-theme-options" role="group" aria-label="Interface themes">${Object.entries(THEMES).map(([key,theme])=>`<button type="button" class="interface-theme-option ${selected===key?'selected':''}" data-action="set-theme" data-theme="${key}" aria-pressed="${selected===key}">${themePreview(theme.preview)}<strong>${theme.name}</strong><small>${theme.description}</small><span class="theme-selection" aria-hidden="true">${selected===key?'✓':''}</span></button>`).join('')}</div></section>`;
}
