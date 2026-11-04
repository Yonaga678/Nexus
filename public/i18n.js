import { TRANSLATIONS } from './locales.js';

// Account language choices use native names so the picker stays recognizable.
export const LANGUAGES = Object.freeze([
  { id:'en', name:'English', locale:'en-GB', flag:'gb' },
  { id:'ro', name:'Română', locale:'ro-RO', flag:'ro' },
  { id:'hu', name:'Magyar', locale:'hu-HU', flag:'hu' },
  { id:'pl', name:'Polski', locale:'pl-PL', flag:'pl' },
  { id:'zh-CN', name:'简体中文', locale:'zh-CN', flag:'cn' },
]);
export const TIME_FORMATS = Object.freeze(['24h','12h','system']);
const TEMPLATE_MARKER = /\uE000(\d+)\uE001/g;
const PARAMETER = /\{(\d+)\}/g;
const ATTRIBUTE = /(\s)(aria-label|aria-description|aria-valuetext|title|placeholder|alt)=("[^"]*"|'[^']*')/g;
const templates = new WeakMap();
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
let language = 'en', timeFormat = '24h';
export const normalizeLanguage = value => LANGUAGES.some(item => item.id === value) ? value : 'en';
export const normalizeTimeFormat = value => TIME_FORMATS.includes(value) ? value : '24h';
export const currentLanguage = () => language;
export const currentLocale = () => LANGUAGES.find(item => item.id === language).locale;
export const currentTimeFormat = () => timeFormat;
export function configureLocale(values = {}) {
  const nextLanguage = normalizeLanguage(values.language), nextTime = normalizeTimeFormat(values.timeFormat);
  const changed = nextLanguage !== language || nextTime !== timeFormat;
  language = nextLanguage; timeFormat = nextTime;
  if (typeof document !== 'undefined') document.documentElement.lang = language;
  return changed;
}
export function t(source, parameters = []) {
  const key = String(source ?? '');
  const translated = TRANSLATIONS[language]?.[key] ?? key;
  return translated.replace(PARAMETER, (match, index) => parameters[index] === undefined ? match : String(parameters[index]));
}
export function text(strings, ...values) {
  const key = strings.reduce((result, part, index) => result + part + (index < values.length ? `{${index}}` : ''), '');
  return t(key, values);
}
function decode(value) {
  return value.replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39|#10|#x27);/g, entity => ({'&nbsp;':'\u00a0','&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'",'&#x27;':"'",'&#10;':'\n'}[entity]));
}
function raw(value) {
  const parts=value.split(TEMPLATE_MARKER);
  return values=>parts.map((part,index)=>index%2?String(values[Number(part)] ?? ''):part).join('');
}
function unit(value) {
  const indices = [];
  const source = value.replace(TEMPLATE_MARKER, (match, index) => { indices.push(Number(index));return `{${indices.length - 1}}`; });
  const trimmed = decode(source.trim()).replace(/\s+/g, ' ');
  if (!/[A-Za-z]/.test(trimmed.replace(PARAMETER, ''))) return raw(value);
  const leading = source.match(/^\s*/)[0], trailing = source.match(/\s*$/)[0];
  return values => leading + (TRANSLATIONS[language]?.[trimmed] ?? decode(source.trim())).split(PARAMETER).map((part,index) => index % 2 ? String(values[indices[Number(part)]] ?? '') : escape(part)).join('') + trailing;
}
function compile(strings) {
  const source = strings.reduce((result, part, index) => result + part + (index < strings.length - 1 ? `\uE000${index}\uE001` : ''), '');
  let ignored = 0;
  const parts = source.match(/<!--[\s\S]*?-->|<(?:[^>"']|"[^"]*"|'[^']*')*>|[^<]+|</g) || [];
  return parts.map(part => {
    if (part.startsWith('<!--')) return raw(part);
    if (part.startsWith('<')) {
      if (/^<\/(?:script|style|pre|code)\b/i.test(part)) ignored--;
      const attributes = [];
      const markup = part.replace(ATTRIBUTE, (match, spacing, name, quoted) => { const render=unit(quoted.slice(1,-1));attributes.push(render);return `${spacing}${name}="\uE002${attributes.length - 1}\uE003"`; });
      if (/^<(?:script|style|pre|code)\b/i.test(part)) ignored++;
      const fragments=markup.split(/(\uE002\d+\uE003|\uE000\d+\uE001)/g).map(fragment=>{const attribute=fragment.match(/^\uE002(\d+)\uE003$/);if(attribute)return attributes[Number(attribute[1])];return raw(fragment);});
      return values => fragments.map(render=>render(values)).join('');
    }
    return ignored ? raw(part) : unit(part);
  });
}
// Only source-owned text and accessibility attributes are translated. Dynamic
// values retain their existing escaping; names, messages and saved content stay intact.
export function html(strings, ...values) {
  if (language === 'en') return strings.reduce((result, part, index) => result + part + (index < values.length ? values[index] : ''), '');
  let compiled = templates.get(strings);
  if (!compiled) { compiled = compile(strings);templates.set(strings, compiled); }
  return compiled.map(part => part(values)).join('');
}
