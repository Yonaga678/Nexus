'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const urls=new Map();
function source(name){
 if(urls.has(name))return urls.get(name);let code=fs.readFileSync(path.join(__dirname,'../public',name),'utf8');
 for(const relative of new Set([...code.matchAll(/['"](.\/[^'"\n]+\.js)['"]/g)].map(match=>match[1])))code=code.split(`'${relative}'`).join(JSON.stringify(source(path.posix.join(path.posix.dirname(name),relative)))).split(`"${relative}"`).join(JSON.stringify(source(path.posix.join(path.posix.dirname(name),relative))));
 const url='data:text/javascript;base64,'+Buffer.from(code).toString('base64');urls.set(name,url);return url;
}
test('remote audio starts on track arrival and each mute/deafen/block gate stays independent of other arrivals',async t=>{
 const {NexusMediaView}=await import(source('media-view.js')),{ParticipantAudio}=await import(source('participant-audio.js'));
 const originals=new Map(['document','CSS'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 for(const [key,value] of Object.entries({CSS:{escape:value=>value},document:{createElement:()=>({dataset:{},muted:true,volume:1,srcObject:null,isConnected:true,plays:0,setAttribute(){},async play(){this.plays++;this.paused=false;},remove(){this.isConnected=false;}})}}))Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
 t.after(()=>{for(const [key,descriptor] of originals)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];});
 const elements=[],media={querySelector:selector=>elements.find(audio=>selector.includes(`"${audio.dataset.audioPeer}"`)),querySelectorAll:()=>elements,append:audio=>elements.push(audio),replaceChildren(){elements.length=0;}};
 const track={id:'live-audio',kind:'audio',readyState:'live',enabled:true,stops:0,stop(){this.stops++;}};let tracks=[];
 const stream={getAudioTracks:()=>tracks},otherStream={getAudioTracks:()=>[track]},people=[{socketId:'one',userId:'u_one',conversationId:'room',muted:false},{socketId:'two',userId:'u_two',conversationId:'room',muted:true}];
 const state={voice:people,blockedIds:[],audioBlocked:false},call={active:{conversationId:'room'},localStream:null,peers:new Map([['one',{stream}],['two',{stream:otherStream}]]),deafened:false};
 const view=Object.create(NexusMediaView.prototype);Object.assign(view,{getState:()=>state,getCall:()=>call,getSocketId:()=>'self',getRoot:()=>({querySelectorAll:()=>[]}),getMediaRoot:()=>media,onPlaybackBlocked:value=>{state.audioBlocked=value;},activity:{watch(){},retain(){},stop(){}},audio:new ParticipantAudio({contextFactory:()=>null}),output:{route:()=>true}});
 view.bind();const one=elements.find(a=>a.dataset.audioPeer==='one'),two=elements.find(a=>a.dataset.audioPeer==='two');assert.equal(one.srcObject,null);assert.equal(one.plays,0);assert.equal(two.muted,true);
 tracks=[track];view.bind();await Promise.resolve();assert.equal(one.srcObject,stream);assert.equal(one.plays,1);assert.equal(one.muted,false);assert.equal(two.muted,true);
 people.push({socketId:'three',userId:'u_three',conversationId:'room',muted:true});call.peers.set('three',{stream:otherStream});view.bind();assert.equal(elements.find(a=>a.dataset.audioPeer==='one'),one);assert.equal(one.plays,1);assert.equal(one.muted,false);
 for(const volume of [35,0,70]){view.audio.setVolume('u_one',volume);view.bind();assert.equal(one.volume,volume/100);assert.equal(one.muted,volume===0);assert.equal(two.muted,true);assert.equal(one.srcObject,stream);assert.equal(one.plays,1);}
 view.audio.setMuted('u_one',true);view.bind();assert.equal(one.muted,true);view.audio.reset('u_one');view.bind();assert.equal(one.volume,1);assert.equal(one.muted,false);assert.equal(one.plays,1);assert.equal(elements.find(a=>a.dataset.audioPeer==='one'),one);
 call.deafened=true;view.bind();assert.ok(elements.every(a=>a.muted));call.deafened=false;people[1].muted=false;people[1].deafened=true;view.bind();assert.equal(one.muted,false);assert.equal(two.muted,true);
 state.blockedIds=['u_one'];people[1].deafened=false;view.bind();assert.equal(one.muted,true);assert.equal(two.muted,false);
 people[1].canSpeak=false;view.bind();assert.equal(two.muted,true);call.active=null;view.bind();assert.equal(elements.length,0);assert.equal(track.stops,0);
});

test('leaving a participant card releases main and inset players without stopping call-owned tracks',async()=>{
 const {NexusMediaView}=await import(source('media-view.js'));let pauses=0,removals=0,stops=0,insets=0;const track={stop(){stops++;}},stream={getTracks:()=>[track]};
 const videos=['primary','camera'].map(role=>({dataset:{mediaRole:role},srcObject:stream,pause(){pauses++;},remove(){removals++;}})),classes=new Set(['has-video','has-camera-inset','is-portrait']);
 const tile={querySelectorAll:()=>videos,querySelector:()=>({remove(){insets++;}}),classList:{remove(...names){names.forEach(name=>classes.delete(name));}}},view=Object.create(NexusMediaView.prototype);view.getRoot=()=>({querySelectorAll:()=>[tile]});
 view.releaseVideoTiles();assert.equal(pauses,2);assert.equal(removals,2);assert.equal(insets,1);assert.ok(videos.every(video=>video.srcObject===null));assert.equal(classes.size,0);assert.equal(stops,0);
});

test('presentation audio survives microphone mute but obeys local volume, deafen, blocks and stopping the share',async t=>{
 const {NexusMediaView}=await import(source('media-view.js')),{ParticipantAudio}=await import(source('participant-audio.js'));
 const originals=new Map(['document','CSS'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 for(const [key,value] of Object.entries({CSS:{escape:value=>value},document:{createElement:()=>({dataset:{},muted:true,volume:1,srcObject:null,isConnected:true,setAttribute(){},async play(){this.paused=false;},remove(){this.isConnected=false;}})}}))Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
 t.after(()=>{for(const [key,descriptor] of originals)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];});
 const elements=[],media={querySelector:selector=>elements.find(audio=>audio.isConnected&&selector.includes(`"${audio.dataset.audioPeer}"`)),querySelectorAll:()=>elements.filter(audio=>audio.isConnected),append:audio=>elements.push(audio),replaceChildren(){elements.length=0;}};
 const micTrack={id:'microphone',readyState:'live'},soundTrack={id:'presentation',readyState:'live'},mic={getAudioTracks:()=>[micTrack]},screen={getAudioTracks:()=>[soundTrack]};
 const person={socketId:'remote',userId:'friend',muted:true,deafened:false,sharing:true},state={voice:[person],blockedIds:[]},call={active:{conversationId:'room'},peers:new Map([['remote',{stream:mic,screenAudioStream:screen}]]),deafened:false};
 const watched=[],view=Object.create(NexusMediaView.prototype);Object.assign(view,{getState:()=>state,getCall:()=>call,getSocketId:()=>'self',getRoot:()=>({querySelectorAll:()=>[]}),getMediaRoot:()=>media,onPlaybackBlocked(){},activity:{watch:(key,stream)=>watched.push(stream),retain(){},stop(){}},audio:new ParticipantAudio({contextFactory:()=>null}),output:{route:()=>true}});
 t.after(()=>view.audio.stop());view.bind();const microphone=elements.find(a=>a.dataset.audioPeer==='remote'),presentation=elements.find(a=>a.dataset.audioPeer==='remote:screen-audio');
 assert.equal(microphone.muted,true);assert.equal(presentation.muted,false);assert.equal(presentation.srcObject,screen);assert.equal(watched.includes(screen),false);
 person.deafened=true;view.bind();assert.equal(presentation.muted,false);person.muted=false;person.deafened=false;view.bind();assert.equal(microphone.muted,false);
 for(const volume of [45,0,100]){view.audio.setVolume('friend',volume);view.bind();assert.equal(microphone.volume,volume/100);assert.equal(microphone.muted,volume===0);assert.equal(presentation.volume,1);assert.equal(presentation.muted,false);}
 for(const volume of [25,0,80]){view.audio.setVolume('friend',volume,'screen');view.bind();assert.equal(presentation.volume,volume/100);assert.equal(presentation.muted,volume===0);assert.equal(microphone.volume,1);assert.equal(microphone.muted,false);}
 view.audio.setMuted('friend',true);view.bind();assert.ok([microphone,presentation].every(a=>a.muted));view.audio.reset('friend');view.bind();assert.ok([microphone,presentation].every(a=>!a.muted));
 call.deafened=true;view.bind();assert.ok([microphone,presentation].every(a=>a.muted));call.deafened=false;state.blockedIds=['friend'];view.bind();assert.ok([microphone,presentation].every(a=>a.muted));
 state.blockedIds=[];person.sharing=false;view.bind();assert.equal(presentation.muted,true);assert.equal(microphone.muted,false);person.sharing=true;view.bind();assert.equal(presentation.muted,false);assert.equal(elements.filter(a=>a.isConnected).length,2);
 call.peers.clear();view.bind();assert.equal(elements.filter(a=>a.isConnected).length,0);
});

test('source switching keeps its inset button available while replacement video frames load',async t=>{
 const {NexusMediaView}=await import(source('media-view.js')),original=Object.getOwnPropertyDescriptor(globalThis,'document'),classes=new Set();let inset,video,stops=0;
 const createElement=tag=>({tag,dataset:{},style:{setProperty(){}},readyState:0,isConnected:true,paused:true,setAttribute(name,value){this[name]=value;},addEventListener(){},append(child){if(child.tag==='video')video=child;},play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;},remove(){this.isConnected=false;}});
 Object.defineProperty(globalThis,'document',{value:{createElement},configurable:true});t.after(()=>{if(original)Object.defineProperty(globalThis,'document',original);else delete globalThis.document;});
 const tile={dataset:{mediaKey:'peer:participant'},classList:{add:name=>classes.add(name),remove:(...names)=>names.forEach(n=>classes.delete(n)),toggle:(name,on)=>on?classes.add(name):classes.delete(name)},querySelector:selector=>selector==='.tile-camera'?inset:video,append(node){inset=node;}};
 const view=Object.create(NexusMediaView.prototype),stream=()=>({getVideoTracks:()=>[{readyState:'live',stop(){stops++;}}]});
 const first=stream(),second=stream();view.bindVideo(tile,first,'camera','camera');const button=inset,player=video;
 assert.equal(button.tag,'button');assert.equal(button.dataset.action,'switch-media-source');assert.equal(button.dataset.key,'peer:participant');assert.equal(classes.has('has-camera-inset'),true);assert.equal(video.readyState,0);assert.equal(video.disablePictureInPicture,true);
 view.bindVideo(tile,second,'camera','screen');assert.equal(inset,button);assert.equal(video,player);assert.equal(video.srcObject,second);assert.equal(classes.has('has-camera-inset'),true);assert.equal(inset['aria-label'],'Show screen share in main view');assert.equal(stops,0);
 view.bindVideo(tile,null,'camera');assert.equal(classes.has('has-camera-inset'),false);assert.equal(stops,0);
});
