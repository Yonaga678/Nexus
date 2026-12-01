'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const load=()=>import(require('node:url').pathToFileURL(path.join(process.env.NEXUS_TEST_BROWSER_MODULES,'native-video.js')).href);
class Node extends EventTarget{
 constructor(){super();this.attrs=new Map();this.isConnected=true;this.value='';}
 getAttribute(key){return this.attrs.get(key)??null;}setAttribute(key,value){this.attrs.set(key,String(value));}removeAttribute(key){this.attrs.delete(key);}
}
class Video extends Node{
 constructor(){super();this.controls=true;this.duration=5;this.currentTime=0;this.paused=true;this.ended=false;this.level=1;this.silent=false;this.plays=0;this.pauses=0;this.setAttribute('aria-label','fixture.webm');}
 get volume(){return this.level;}set volume(value){if(this.locked||value===this.level)return;this.level=value;queueMicrotask(()=>this.dispatchEvent(new Event('volumechange')));}
 get muted(){return this.silent;}set muted(value){if(value===this.silent)return;this.silent=value;queueMicrotask(()=>this.dispatchEvent(new Event('volumechange')));}
 play(){this.paused=false;this.plays++;this.dispatchEvent(new Event('play'));return Promise.resolve();}pause(){this.paused=true;this.pauses++;this.dispatchEvent(new Event('pause'));}
}
function root(){const root=new Node(),elements=new Map();for(const key of ['.viewer-video-time','.viewer-video-seek','.viewer-video-volume','[data-video-control=play]','[data-video-control=mute]'])elements.set(key,new Node());root.querySelector=key=>elements.get(key);root.matches=key=>key===root.match;root.closest=()=>({dataset:{videoControl:root.action}});return root;}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('video surface click and keyboard toggle once; cancelled clicks and repeated keys do not toggle',async()=>{
 const {NativeVideoControls}=await load(),video=new Video(),controls=new NativeVideoControls(video,root());video.dispatchEvent(new Event('click'));await tick();assert.equal(video.plays,1);video.dispatchEvent(new Event('click'));assert.equal(video.pauses,1);
 const key=new Event('keydown',{cancelable:true,bubbles:true});Object.defineProperties(key,{code:{value:'Space'},repeat:{value:false}});video.dispatchEvent(key);await tick();assert.equal(video.plays,2);assert.equal(key.defaultPrevented,true);
 const repeated=new Event('keydown',{cancelable:true});Object.defineProperties(repeated,{code:{value:'Space'},repeat:{value:true}});video.dispatchEvent(repeated);assert.equal(video.pauses,1);
 const cancelled=new Event('click',{cancelable:true});cancelled.preventDefault();video.dispatchEvent(cancelled);assert.equal(video.pauses,1);controls.destroy();video.dispatchEvent(new Event('click'));assert.equal(video.pauses,1);assert.equal(video.getAttribute('role'),null);assert.equal(video.getAttribute('aria-label'),'fixture.webm');
});
test('restore and remote volume application do not echo writes; input and mute notify persistent preferences',async()=>{
 const {NativeVideoControls}=await load(),video=new Video(),r=root(),saved=[];const controls=new NativeVideoControls(video,r,{preferences:{volume:.25,muted:false},onPreferences:value=>saved.push(value)});await tick();assert.equal(video.volume,.25);assert.equal(saved.length,0);
 r.match='.viewer-video-volume';r.value='.4';r.dispatchEvent(new Event('input'));await tick();assert.deepEqual(saved,[{volume:.4,muted:false}]);r.action='mute';r.dispatchEvent(new Event('click'));await tick();assert.deepEqual(saved.at(-1),{volume:.4,muted:true});
 controls.setPreferences({volume:.35,muted:false});await tick();assert.equal(saved.length,2);assert.equal(video.volume,.35);assert.equal(r.querySelector('.viewer-video-volume').value,'0.35');controls.destroy();
});
test('muting on a browser with locked volume retains the requested account volume instead of overwriting it',async()=>{
 const {NativeVideoControls}=await load(),video=new Video(),r=root(),saved=[];video.locked=true;const controls=new NativeVideoControls(video,r,{preferences:{volume:.2,muted:false},onPreferences:value=>saved.push(value)});await tick();assert.equal(saved.length,0);r.action='mute';r.dispatchEvent(new Event('click'));await tick();assert.deepEqual(saved,[{volume:.2,muted:true}]);controls.destroy();
});
