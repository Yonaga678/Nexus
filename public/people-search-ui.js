import { html as uiHTML, t } from './i18n.js';
export const PEOPLE_SETTINGS_CONFIG=Object.freeze({pageSize:20,maximumQuery:80});
export function peopleSearchMarkup(kind) {
  const blocked=kind==='blocked';
  return uiHTML`<div class="people-search-controls"><div><label for="${kind}-people-search">${blocked?t('Search blocked users'):t('Search bans and mutes')}</label><input id="${kind}-people-search" type="search" data-settings-search="${kind}" maxlength="${PEOPLE_SETTINGS_CONFIG.maximumQuery}" placeholder="Name or @username…" autocomplete="off"></div>${blocked?'':uiHTML`<div><label for="moderation-kind-filter">Restriction</label><select id="moderation-kind-filter" data-settings-search="moderation-kind"><option value="">All restrictions</option><option value="ban">Bans</option><option value="mute">Mutes</option></select></div>`}</div>`;
}
