import { nativeEmojiAt, emojiArtwork, customEmojiArtwork } from './emoji-artwork.js';

// A bounded Markdown subset. Raw HTML and executable URL schemes stay plain text.
export const FORMAT_CONFIG = Object.freeze({ maxLength: 8000, maxDocumentLength:32000, maxNesting: 5, maxLanguageLength: 24, maxEmojiOnlyLength: 64 });
export const escapeText = value => String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const EMOJI_SHORTCODES = Object.freeze({sparkles:'✨',sparkle:'✨',heart:'❤️',wolf:'🐺',hug:'🫂',hugs:'🫂',shield:'🛡️',feet:'🐾',paw_prints:'🐾',warning:'⚠️',angry:'😠',lock:'🔒',no_entry_sign:'🚫',smile:'😄',grin:'😁',laughing:'😆',joy:'😂',sob:'😭',thinking:'🤔',eyes:'👀',wave:'👋',thumbsup:'👍',thumbsdown:'👎',fire:'🔥',star:'⭐',rocket:'🚀',tada:'🎉',check:'✅',white_check_mark:'✅',x:'❌',information_source:'ℹ️',bulb:'💡',sunny:'☀️',moon:'🌙',blue_heart:'💙',green_heart:'💚',purple_heart:'💜',black_heart:'🖤',white_heart:'🤍'});
const DELIMITERS = [['**','strong'],['__','u'],['~~','s'],['*','em'],['_','em']];
function safeLink(value) {
  try { const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?url.href:null; } catch { return null; }
}
export function inlineMarkdown(value,options={},depth=0) {
  const {resolveMention,resolveChannel,resolveEmoji,interactive=true}=options;
  const maximum=Math.min(FORMAT_CONFIG.maxDocumentLength,Math.max(FORMAT_CONFIG.maxLength,Number(options.maxLength)||0));
  const text=String(value).slice(0,maximum);let html='',index=0;
  while(index<text.length) {
    const rest=text.slice(index),char=text[index];
    if(char==='\\'&&index+1<text.length){html+=escapeText(text[index+1]);index+=2;continue;}
    if(char==='`') {
      const end=text.indexOf('`',index+1);
      if(end>index+1){html+=`<code>${escapeText(text.slice(index+1,end))}</code>`;index=end+1;continue;}
    }
    if(char==='<'){const match=/^<:([a-z0-9_]{2,32}):(x_[a-f0-9-]{36})>/.exec(rest);if(match){html+=customEmojiArtwork(resolveEmoji?.(match[2]),match[1]);index+=match[0].length;continue;}}
    const native=nativeEmojiAt(rest);if(native){html+=emojiArtwork(native);index+=native.length;continue;}
    if(char===':'){const match=/^:([a-z0-9_+-]{1,32}):/i.exec(rest),emoji=match&&EMOJI_SHORTCODES[match[1].toLowerCase()];if(emoji){html+=emojiArtwork(emoji);index+=match[0].length;continue;}}
    if(char==='['&&depth<FORMAT_CONFIG.maxNesting) {
      const labelEnd=text.indexOf('](',index+1),urlEnd=labelEnd>=0?text.indexOf(')',labelEnd+2):-1;
      if(labelEnd>=0&&urlEnd>labelEnd+2) {
        const url=safeLink(text.slice(labelEnd+2,urlEnd));
        if(url&&!interactive){html+=inlineMarkdown(text.slice(index+1,labelEnd),{...options,interactive:false},depth+1);index=urlEnd+1;continue;}
        if(url){html+=`<a href="${escapeText(url)}" target="_blank" rel="noopener noreferrer">${inlineMarkdown(text.slice(index+1,labelEnd),{...options,interactive:false},depth+1)}</a>`;index=urlEnd+1;continue;}
      }
    }
    const urlMatch=/^https?:\/\/[^\s<>]+/i.exec(rest);
    if(urlMatch) {
      const candidate=urlMatch[0].replace(/[.,!?;:)\]}]+$/,'');const url=safeLink(candidate);
      if(url&&candidate&&!interactive){html+=escapeText(candidate);index+=candidate.length;continue;}
      if(url&&candidate){html+=`<a href="${escapeText(url)}" target="_blank" rel="noopener noreferrer">${escapeText(candidate)}</a>`;index+=candidate.length;continue;}
    }
    if(resolveChannel&&(char==='#'||char==='<')&&(index===0||/[\s(>]/.test(text[index-1]))) {
      const explicit=/^<#([a-zA-Z0-9_-]{1,100})>/.exec(rest),named=!explicit&&/^#([\p{L}\p{N}\p{Extended_Pictographic}_.・:-]{1,100})/u.exec(rest),match=explicit||named;
      const channel=match&&resolveChannel(match[1],Boolean(explicit));
      if(channel){const label='#'+escapeText(channel.label);html+=!interactive||channel.disabled?`<span class="channel-mention">${label}</span>`:`<button type="button" class="channel-mention" data-action="channel-link" data-id="${escapeText(channel.id)}">${label}</button>`;index+=match[0].length-(explicit?0:(channel.trailing?.length||0));continue;}
    }
    if(char==='@'&&(index===0||/[\s(]/.test(text[index-1]))) {
      const match=/^@([a-z0-9_.]{3,24})\b/i.exec(rest),mention=match&&resolveMention?.(match[1].toLowerCase());
      if(mention){html+=mention.group||!interactive?`<span class="mention ${mention.group?'group-mention':''}">@${escapeText(mention.label)}</span>`:`<button class="mention" data-action="profile" data-id="${escapeText(mention.id)}">@${escapeText(mention.label)}</button>`;index+=match[0].length;continue;}
    }
    let formatted=false;
    if(depth<FORMAT_CONFIG.maxNesting)for(const [delimiter,tag] of DELIMITERS) {
      if(!rest.startsWith(delimiter)||delimiter.includes('_')&&index>0&&/\w/.test(text[index-1]))continue;
      const end=text.indexOf(delimiter,index+delimiter.length),inner=text.slice(index+delimiter.length,end);
      if(end>index+delimiter.length&&inner.trim()===inner&&!inner.includes('\n')){html+=`<${tag}>${inlineMarkdown(inner,options,depth+1)}</${tag}>`;index=end+delimiter.length;formatted=true;break;}
    }
    if(formatted)continue;html+=escapeText(char);index++;
  }
  return html;
}
export function markdown(value,options={}) {
  const raw=String(value??'').trim(),emojiOnly=raw.replace(/<:[a-z0-9_]{2,32}:x_[a-f0-9-]{36}>/g,'😀');if(raw&&emojiOnly.length<=FORMAT_CONFIG.maxEmojiOnlyLength&&/^[\p{Extended_Pictographic}\p{Regional_Indicator}\s\uFE0F\u200D\u{1F3FB}-\u{1F3FF}]+$/u.test(emojiOnly))return `<p><span class="emoji-message">${inlineMarkdown(raw,options)}</span></p>`;
  const maximum=Math.min(FORMAT_CONFIG.maxDocumentLength,Math.max(FORMAT_CONFIG.maxLength,Number(options.maxLength)||0));
  const lines=String(value ?? '').slice(0,maximum).replace(/\r\n?/g,'\n').split('\n');
  let html='',paragraph=[],list=null,code=null,language='';
  const flushParagraph=()=>{if(paragraph.length){html+=`<p>${paragraph.map(line=>inlineMarkdown(line,options)).join('<br>')}</p>`;paragraph=[];}};
  const closeList=()=>{if(list){html+=`</${list}>`;list=null;}};
  for(const line of lines) {
    if(code){if(/^\s*```\s*$/.test(line)){html+=`<pre><code${language?` data-language="${escapeText(language)}"`:''}>${escapeText(code.join('\n'))}</code></pre>`;code=null;}else code.push(line);continue;}
    const fence=/^\s*```([\w+-]*)\s*$/.exec(line);
    if(fence){flushParagraph();closeList();code=[];language=fence[1].slice(0,FORMAT_CONFIG.maxLanguageLength);continue;}
    if(!line.trim()){flushParagraph();closeList();continue;}
    const heading=/^(#{1,6})(?:\s+|(?=[^#\s]))(.+)$/.exec(line);
    const channelStart=/^#([\p{L}\p{N}\p{Extended_Pictographic}_.・:-]+)/u.exec(line);
    if(heading&&!(heading[1]==='#'&&channelStart&&options.resolveChannel?.(channelStart[1]))){flushParagraph();closeList();html+=`<h${heading[1].length}>${inlineMarkdown(heading[2],options)}</h${heading[1].length}>`;continue;}
    const item=/^\s*(?:(- |\* )|(\d+\. ))(.+)$/.exec(line);
    if(item){flushParagraph();const type=item[2]?'ol':'ul';if(list!==type){closeList();html+=`<${type}>`;list=type;}html+=`<li>${inlineMarkdown(item[3],options)}</li>`;continue;}
    closeList();
    if(/^>\s?/.test(line)){flushParagraph();html+=`<blockquote>${inlineMarkdown(line.replace(/^>\s?/,''),options)}</blockquote>`;continue;}
    paragraph.push(line);
  }
  flushParagraph();closeList();if(code)html+=`<pre><code>${escapeText(code.join('\n'))}</code></pre>`;
  return html;
}
