// Only references in the current authorized channel list can become navigation.
export const CHANNEL_LINK_CONFIG=Object.freeze({maximumAliases:100,cacheEntries:40,results:8,maximumToken:100});
const cache=new Map();
export function channelSlug(name) { return String(name||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,''); }
export function channelResolver(server, { interactive=true }={}) {
  const channels=server?.channels||[],signature=JSON.stringify(channels.map(channel=>[channel.id,channel.name]));
  let index=cache.get(signature);
  if(!index){
    const ids=new Map(),aliases=new Map();
    for(const channel of channels){ids.set(channel.id,channel);for(const alias of new Set([String(channel.name).normalize('NFKC').toLowerCase(),channelSlug(channel.name)])){if(!alias)continue;aliases.set(alias,aliases.has(alias)?null:channel);}}
    index={ids,aliases};if(cache.size>=CHANNEL_LINK_CONFIG.cacheEntries)cache.delete(cache.keys().next().value);cache.set(signature,index);
  }
  return (name,explicit=false)=>{const key=String(name).normalize('NFKC').toLowerCase(),exact=explicit?index.ids.get(name):index.aliases.get(key),channel=exact||(!explicit&&index.aliases.get(key.replace(/[.:]+$/,'')));return channel?{id:channel.id,label:channel.name,disabled:!interactive,trailing:exact?'':String(name).match(/[.:]+$/)?.[0]||''}:null;};
}
export function channelMentionMatch(input) {return /(?:^|\s)#([\p{L}\p{N}_.-]{0,60})$/u.exec(input.value.slice(0,input.selectionStart));}
export function channelSuggestions(server,query='') {const term=query.toLowerCase();return (server?.channels||[]).filter(channel=>`${channel.name} ${channelSlug(channel.name)}`.toLowerCase().includes(term)).slice(0,CHANNEL_LINK_CONFIG.results);}
