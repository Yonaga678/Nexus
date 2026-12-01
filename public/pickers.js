import { html as uiHTML, t } from './i18n.js';
import { icon } from './icons.js';
import { emojiArtwork, customEmojiArtwork } from './emoji-artwork.js';
import { EMOJI_GROUPS } from './chat-tools.js';
import { EMOJI_LABELS } from './emoji-labels.js';
import { escape } from './ui.js';
import { giphyIdentity, trustedStill } from './animated-media.js';

const GIPHY_CONFIG = Object.freeze({ pageSize: 24, maxOffset: 499, lookupTimeoutMs: 6000 });
export const EMOJI_SEARCH_CONFIG = Object.freeze({ maxQueryLength:80, maxResults:96, pageSize:80 });
const EMOJI_ALIASES = Object.freeze({ '❤️':'love inima dragoste', '🔥':'fire flame foc', '😂':'laugh lol happy ras', '😭':'cry sad plans', '👍':'thumbs up like yes ok', '👎':'thumbs down dislike no', '🎉':'party celebration petrecere', '🐺':'wolf lup', '🐶':'dog caine', '🐱':'cat pisica', '🙏':'pray thanks multumesc', '💻':'computer laptop pc', '🎮':'game gaming joc', '🧡':'orange heart love', '💛':'yellow heart love', '💚':'green heart love', '💙':'blue heart love', '💜':'purple heart love', '🖤':'black heart love', '🤍':'white heart love', '🤎':'brown heart love' });
const normalizeEmojiQuery = value => String(value || '').slice(0,EMOJI_SEARCH_CONFIG.maxQueryLength).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[:_]+/g,' ').trim();
let emojiCatalog;
function catalog() {
  // Build once on first use; initial page rendering never creates a full emoji grid.
  return emojiCatalog ||= [...new Map(Object.entries(EMOJI_GROUPS).flatMap(([category,value])=>value.split(' ').map(emoji=>[emoji,{emoji,category,label:EMOJI_LABELS[emoji] || category,terms:normalizeEmojiQuery(`${emoji} ${EMOJI_LABELS[emoji] || ''} ${category} ${EMOJI_ALIASES[emoji] || ''}`)}]))).values()];
}
export function searchEmoji(query, category = t('Faces')) {
  const normalized=normalizeEmojiQuery(query), terms=normalized.split(/\s+/);
  return normalized ? catalog().filter(item=>terms.every(term=>item.terms.includes(term))).slice(0,EMOJI_SEARCH_CONFIG.maxResults) : catalog().filter(item=>item.category===category);
}

export const EMOJI_CATEGORIES = Object.keys(EMOJI_GROUPS);
export function emojiCategories(custom=[],includeCustom=false) {return custom.length||includeCustom?[...EMOJI_CATEGORIES,'Server']:EMOJI_CATEGORIES;}
export function emojiGrid(category, action, messageId = '', query = '', custom = [], limit = EMOJI_SEARCH_CONFIG.pageSize) {
  const normalized=normalizeEmojiQuery(query),terms=normalized.split(/\s+/);
  const serverEmoji=(query||category==='Server')?custom.filter(item=>item.kind==='emoji'&&(!query||terms.every(term=>normalizeEmojiQuery(item.name+' '+(item.serverName||'')).includes(term)))):[];
  const customButtons=serverEmoji.slice(0,limit).map(item=>uiHTML`<button type="button" data-action="${escape(action)}" data-id="${escape(messageId)}" data-render-key="emoji-${escape(item.id)}" data-expression-id="${escape(item.id)}" data-emoji="${escape(action!=='insert-emoji'?'custom:'+item.id:'<:'+item.name+':'+item.id+'>')}" aria-label=":${escape(item.name)}:" title=":${escape(item.name)}: ${escape(item.serverName||'')}">${customEmojiArtwork(item)}</button>`).join('');
  const nativeButtons=(category==='Server'&&!query?[]:searchEmoji(query,EMOJI_CATEGORIES.includes(category)?category:'Faces')).map(({emoji,label})=>uiHTML`<button type="button" data-action="${escape(action)}" data-id="${escape(messageId)}" data-render-key="emoji-${escape(emoji)}" data-emoji="${escape(emoji)}" aria-label="${escape(label)}" title="${escape(label)}">${emojiArtwork(emoji)}</button>`).join('');
  const more=serverEmoji.length>limit?uiHTML`<button type="button" class="emoji-more" data-action="emoji-more" data-limit="${limit+EMOJI_SEARCH_CONFIG.pageSize}">Load more</button>`:'';
  return customButtons+nativeButtons+more || uiHTML`<p class="picker-empty">No emoji found. Try another search.</p>`;
}
const CATEGORY_PICTURES=Object.freeze({Faces:'😀',People:'👋',Nature:'🐺',Food:'🍎',Activities:'⚽',Objects:'💡',Symbols:'❤️'});
export function emojiPicker(action,messageId='',custom=[],{heading=true,category='Faces',includeCustom=false}={}) {
 const categories=emojiCategories(custom,includeCustom),first=categories.includes(category)?category:categories[0];
 return uiHTML`<section class="emoji-picker" aria-label="Emoji picker" data-emoji-action="${escape(action)}" data-message-id="${escape(messageId)}" data-category="${first}" data-include-custom="${includeCustom}">${heading?uiHTML`<div class="picker-heading"><strong>Emoji</strong><button type="button" class="icon-button" data-action="close-picker" aria-label="Close emoji picker">×</button></div>`:''}<input id="emoji-search" type="search" inputmode="search" maxlength="${EMOJI_SEARCH_CONFIG.maxQueryLength}" placeholder="Search emoji" aria-label="Search emoji" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="emoji-category-navigation"><button type="button" class="icon-button emoji-category-arrow" data-action="emoji-category-rail" data-direction="-1" aria-label="Previous categories" hidden>${icon('back',16)}</button><div class="emoji-category-bar" role="tablist" aria-label="Emoji categories">${categories.map(item=>uiHTML`<button type="button" role="tab" class="emoji-category-button" id="emoji-tab-${item}" data-action="emoji-category" data-category="${item}" aria-controls="emoji-category-grid" aria-selected="${item===first}" tabindex="${item===first?0:-1}" aria-label="${t(item==='Server'?'Custom emoji':item)}" title="${t(item==='Server'?'Custom emoji':item)}">${item==='Server'?icon('people',22):emojiArtwork(CATEGORY_PICTURES[item])}</button>`).join('')}</div><button type="button" class="icon-button emoji-category-arrow" data-action="emoji-category-rail" data-direction="1" aria-label="Next categories" hidden>${icon('arrow',16)}</button></div><div class="emoji-results-heading"><small class="emoji-category-name">${t(first==='Server'?'Custom':first)}</small><small class="emoji-result-status" id="emoji-result-status" role="status" aria-live="polite"></small></div><div class="emoji-grid" id="emoji-category-grid" role="tabpanel" aria-labelledby="emoji-tab-${first}">${emojiGrid(first,action,messageId,'',custom)}</div></section>`;
}

// API keys for the GIPHY web API are browser-visible. Restrict the production
// key to the deployment's domains in the provider dashboard.
export async function searchGiphy({ key, query = '', offset = 0, signal, fetcher = fetch }) {
  const url = new URL(`https://api.giphy.com/v1/gifs/${query ? 'search' : 'trending'}`);
  const limit = GIPHY_CONFIG.pageSize;
  url.search = new URLSearchParams({ api_key: key, limit: String(limit), offset: String(offset), rating: 'pg', ...(query ? { q: query.slice(0, 50), lang: 'en' } : {}) });
  const response = await fetcher(url.href, { credentials: 'omit', signal, referrerPolicy: 'strict-origin-when-cross-origin' });
  if (!response.ok) throw new Error(response.status === 429 ? t('GIF search is busy. Please try again shortly.') : t('GIF search is unavailable. Please try again.'));
  const result = await response.json();
  const gifs = (Array.isArray(result.data) ? result.data : []).map(gif => ({
    id: `giphy:${gif.id}`, provider: 'giphy', providerId: String(gif.id), title: String(gif.title || 'GIF'),
    url: gif.images?.original?.url || gif.images?.fixed_height?.url,
    preview: gif.images?.fixed_width_small?.url || gif.images?.fixed_height_small?.url || gif.images?.fixed_height?.url,
    still: gif.images?.original_still?.url || gif.images?.fixed_height_still?.url || gif.images?.fixed_width_small_still?.url || gif.images?.fixed_height_small_still?.url || '',
  })).filter(gif => gif.url && gif.preview);
  const next = offset + (result.pagination?.count ?? gifs.length);
  return { gifs, nextOffset: next, hasMore: next < Math.min(GIPHY_CONFIG.maxOffset, result.pagination?.total_count ?? next) };
}

// Older messages have no saved still rendition. Resolve one lazily through the
// documented single-GIF endpoint, directly from the signed-in browser.
export async function lookupGiphyStill({ key, source, fetcher = fetch }) {
  const id = giphyIdentity(source); if (!key || !id) return '';
  const url = new URL(`https://api.giphy.com/v1/gifs/${id}`); url.searchParams.set('api_key', key);
  const response = await fetcher(url.href, { credentials: 'omit', signal: AbortSignal.timeout(GIPHY_CONFIG.lookupTimeoutMs), referrerPolicy: 'strict-origin-when-cross-origin' });
  if (!response.ok) return '';
  const result = await response.json(), images = result.data?.images;
  return trustedStill(source, images?.fixed_height_still?.url || images?.downsized_still?.url || images?.original_still?.url);
}
