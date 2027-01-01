import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { playVoice,stopVoice,availableVoices,preferredVoice,spokenParts,sample } from '../js/call-voice.js';
import { lines } from '../js/call-lines.js';
import { callScript,callOptions } from '../js/ai/index.js';
import { setSettings } from '../js/store.js';

const data = new Map(), clips = [], spoken = [];
globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
const voices=['zh-CN','zh-TW','zh-TW','zh-HK','en-US','zh-TW'].map((lang,i)=>({lang,voiceURI:String(i),name:i===2?'Natural':'Voice',localService:i!==5}));
const engine={getVoices:()=>voices,speak:u=>{spoken.push(u);queueMicrotask(()=>u.onend?.());},cancel(){}};
globalThis.window={speechSynthesis:engine};
globalThis.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
let mode='ok';
globalThis.Audio=class{
  constructor(url){this.url=url;clips.push(this);}
  play(){
    if(mode==='fail'){queueMicrotask(()=>this.onerror?.());return Promise.reject(new Error('offline'));}
    if(mode==='ok')queueMicrotask(()=>this.onended?.());
    return Promise.resolve();
  }
  pause(){this.paused=true;}
};
assert.equal(sample,lines.hello);
assert.equal(callOptions({},{}).message,lines.walk);
assert.equal(callScript({age:66},{}),lines.move);
assert.equal(callScript({}, {workouts:[{}]}),lines.active);
assert.equal(callScript({}, {workouts:[{}],wellness:{restDay:true}}),lines.rest);
assert.equal(callScript({}, {wellness:{energy:'low'}}),lines.rest);
assert.deepEqual(availableVoices(),voices.slice(0,3));
assert.equal(preferredVoice(availableVoices()),voices[2]);
assert.deepEqual(spokenParts('😊 **慢慢來！**\n今天好嗎？'),['慢慢來。','今天好嗎？']);
for(const [key,line] of Object.entries(lines)){
  assert.ok(await playVoice(line));
  const clip=clips.at(-1);
  assert.ok(clip.url.endsWith('/audio/'+key+'.mp3'));
  assert.ok(existsSync(new URL(clip.url)));
}
assert.equal(spoken.length,0);
setSettings({callVoice:'1',callTempo:'relaxed'});
assert.ok(await playVoice('我在聽。慢慢來。'));
assert.equal(spoken.length,2);
assert.equal(spoken[1].voice,voices[1]);
assert.equal(spoken[1].rate,0.8);
mode='hold';
const pending=playVoice(sample);
assert.equal(clips.at(-1).playbackRate,0.92);
stopVoice();
assert.ok(clips.at(-1).paused);
assert.equal(await pending,false);
mode='fail';
assert.ok(await playVoice(lines.bye));
assert.equal(spoken.length,4);
const cut=playVoice('好。不要繼續。');
await Promise.resolve();stopVoice();
assert.equal(await cut,false);
await new Promise(resolve=>setTimeout(resolve,350));
assert.equal(spoken.length,5);
window.speechSynthesis=null;
assert.equal(await playVoice('晚安'),false);
mode='ok';
assert.ok(await playVoice(sample));
console.log('Passed: six recordings, settings, rest priority, device fallback, pause and cancellation.');
