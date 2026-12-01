// Only channels in the current authorized workspace can be restored.
export const NAVIGATION_CONFIG=Object.freeze({prefix:'nexus.view.',overviewId:'__server_overview__'});
export function readNavigation(userId,{local,session}={}) {
  if(!userId)return null;
  for(const storage of [()=>session===undefined?globalThis.sessionStorage:session,()=>local===undefined?globalThis.localStorage:local])try{
    const value=JSON.parse(storage()?.getItem(NAVIGATION_CONFIG.prefix+userId)||'null');
    if(value&&typeof value==='object'&&!Array.isArray(value))return value;
  }catch{/* Try the independent durable/tab store. */}
  return null;
}
export function saveNavigation(state,{local,session}={}) {
  if(!state.user?.id)return;
  const value=JSON.stringify({server:state.activeServer,conversation:state.activeConv,view:state.view,homeTab:state.homeTab,lastDM:state.lastDM,lastChannels:state.lastChannels});
  for(const storage of [()=>local===undefined?globalThis.localStorage:local,()=>session===undefined?globalThis.sessionStorage:session])try{storage()?.setItem(NAVIGATION_CONFIG.prefix+state.user.id,value);}catch{/* One unavailable store must not disable the other. */}
}
export function validChannelHistory(servers, history) {
  if (!history || typeof history !== 'object' || Array.isArray(history)) return {};
  return Object.fromEntries(servers.flatMap(server => {
    const id = Object.hasOwn(history, server.id) ? history[server.id] : null;
    return typeof id === 'string' && (id === NAVIGATION_CONFIG.overviewId || server.channels.some(channel => channel.id === id)) ? [[server.id, id]] : [];
  }));
}

export function lastServerChannel(server, history) {
  const id = history && Object.hasOwn(history, server.id) ? history[server.id] : null;
  return server.channels.find(channel => channel.id === id) || null;
}

// Reveal the selected channel inside its own scroll surface, without moving the page.
export function revealSidebarSelection(root,conversationId,overview=false) {
 const surface=root?.querySelector('.sidebar-scroll');if(!surface||!surface.clientHeight)return false;
 const item=[...surface.querySelectorAll(overview?'[data-action=community-home]':'[data-action=conversation]')].find(node=>overview||node.dataset.id===conversationId);
 if(!item||!item.getClientRects().length)return false;
 const box=item.getBoundingClientRect(),bounds=surface.getBoundingClientRect(),gap=8;
 if(box.top<bounds.top+gap)surface.scrollTop-=bounds.top+gap-box.top;
 else if(box.bottom>bounds.bottom-gap)surface.scrollTop+=box.bottom-bounds.bottom+gap;
 return true;
}
