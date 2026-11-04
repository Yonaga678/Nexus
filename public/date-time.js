import { currentLocale, currentTimeFormat, t } from './i18n.js';

// Preserve the device time zone. Only presentation follows account preferences.
const FORMAT_LIMIT = 32;
const formats = new Map();
function formatter(options) {
  const locale = currentLocale(), key = locale + JSON.stringify(options);
  if (!formats.has(key)) { if (formats.size >= FORMAT_LIMIT) formats.clear();formats.set(key, new Intl.DateTimeFormat(locale,options)); }
  return formats.get(key);
}
function timeOptions() {
  const choice = currentTimeFormat();
  const hourCycle = choice === 'system' ? new Intl.DateTimeFormat(undefined,{hour:'numeric'}).resolvedOptions().hourCycle : choice === '12h' ? 'h12' : 'h23';
  return {hour:'2-digit',minute:'2-digit',hourCycle};
}
function format(value, options) { const date=new Date(value);return Number.isNaN(date.getTime()) ? '' : formatter(options).format(date); }
export const formatTime = value => format(value,timeOptions());
export const formatDateTime = value => format(value,{year:'numeric',month:'2-digit',day:'2-digit',...timeOptions()});
export const formatMonthYear = value => format(value,{month:'long',year:'numeric'});
export function formatDate(value) {
  const date=new Date(value), today=date.toDateString() === new Date().toDateString();
  const label=format(value,{day:'numeric',month:'long',...(today?{}:{year:'numeric'})});
  return today ? t('Today, {0}',[label]) : label;
}
