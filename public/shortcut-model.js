// Default chords use Mod (Control on Windows/Linux, Command on macOS).
export const SHORTCUT_CONFIG=Object.freeze({maxOverrides:32,maxBindingLength:80});
export const SHORTCUT_ACTIONS=Object.freeze([
 ['search','Search Nexus','Mod+KeyK'],['settings','Open settings','Mod+Comma'],['messages','Open messages',''],['servers','Open servers',''],
 ['composer','Focus message box',''],['emoji','Open emoji & media','Mod+Shift+KeyE'],['latest','Jump to latest',''],['pins','Pinned messages',''],
 ['sidebar','Toggle channels',''],['members','Toggle members',''],['previousChannel','Previous channel','Alt+ArrowUp'],['nextChannel','Next channel','Alt+ArrowDown'],
 ['microphone','Toggle microphone','Mod+Shift+KeyM'],['deafen','Toggle deafen','Mod+Shift+KeyD'],['camera','Toggle camera',''],['screen','Toggle screen share',''],
 ['returnCall','Return to call',''],['disconnect','Disconnect call',''],['newMessage','New message',''],['shortcuts','Open shortcuts',''],
].map(([id,label,binding])=>Object.freeze({id,label,binding})));
const MODIFIERS=['Mod','Ctrl','Alt','Shift','Meta'];
const CODE=/^(?:Key[A-Z]|Digit[0-9]|F(?:[1-9]|1[0-2])|Arrow(?:Up|Down|Left|Right)|Space|Enter|Tab|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Home|End|PageUp|PageDown|Insert|Delete|Backspace)$/;
export const applePlatform=()=>typeof navigator!=='undefined'&&/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent||'');
export function validShortcut(value){
 if(value===null)return true;if(typeof value!=='string'||value.length>SHORTCUT_CONFIG.maxBindingLength)return false;
 const parts=value.split('+'),code=parts.pop();if(!CODE.test(code)||parts.some(key=>!MODIFIERS.includes(key))||new Set(parts).size!==parts.length||parts.join('+')!==MODIFIERS.filter(key=>parts.includes(key)).join('+'))return false;
 if(!parts.some(key=>['Mod','Ctrl','Alt','Meta'].includes(key))&&!/^F\d+$/.test(code))return false;
 if(['F5','F11'].includes(code)||parts.includes('Alt')&&code==='F4')return false;
 if(parts.some(key=>['Mod','Ctrl','Meta'].includes(key))&&!parts.includes('Alt')&&['KeyW','KeyT','KeyN','KeyL','KeyR','F4'].includes(code))return false;
 return true;
}
export function normalizeShortcuts(value){const result={};if(!value||typeof value!=='object'||Array.isArray(value))return result;for(const {id}of SHORTCUT_ACTIONS)if(Object.hasOwn(value,id)&&validShortcut(value[id]))result[id]=value[id];return result;}
export function shortcutBindings(overrides={}){return Object.fromEntries(SHORTCUT_ACTIONS.map(item=>[item.id,Object.hasOwn(overrides,item.id)?overrides[item.id]:item.binding]));}
export function shortcutFromEvent(event,apple=applePlatform()){
 const modifiers=[];if(apple?event.metaKey:event.ctrlKey)modifiers.push('Mod');if(apple&&event.ctrlKey)modifiers.push('Ctrl');if(event.altKey)modifiers.push('Alt');if(event.shiftKey)modifiers.push('Shift');if(!apple&&event.metaKey)modifiers.push('Meta');return [...modifiers,event.code].join('+');
}
export function matchesShortcut(event,binding,apple=applePlatform()){
 if(!binding)return false;const parts=binding.split('+'),code=parts.pop();return code===event.code&&Boolean(event.ctrlKey)===Boolean(parts.includes('Ctrl')||parts.includes('Mod')&&!apple)&&Boolean(event.metaKey)===Boolean(parts.includes('Meta')||parts.includes('Mod')&&apple)&&Boolean(event.altKey)===parts.includes('Alt')&&Boolean(event.shiftKey)===parts.includes('Shift');
}
export function shortcutLabel(binding,apple=applePlatform()) {return binding?binding.split('+').map(key=>key==='Mod'?(apple?'⌘':'Ctrl'):key==='Meta'?'⌘':key==='Alt'&&apple?'⌥':key.startsWith('Key')?key.slice(3):key.startsWith('Digit')?key.slice(5):({Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:"'",BracketLeft:'[',BracketRight:']',Backslash:'\\',Backquote:'`',Minus:'-',Equal:'='})[key]||key).join(' + '):'';}
