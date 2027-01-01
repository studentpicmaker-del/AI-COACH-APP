import { detectLanguage, getSpeechLanguage } from './language.js';
// 通話和設定頁試聽共用播放流程。偏好只存到本機設定。
import { getSettings } from './store.js';

export const speeds = { relaxed:0.80, gentle:0.89, standard:1 };
import { lines } from './call-lines.js?v=20270101-9';
export const sample = lines.hello;
const recordings = new Map(Object.entries(lines).map(([name, text])=>[text, name]));

export function availableVoices(language = 'zh-TW') {
  try {
    const voices = window.speechSynthesis.getVoices();
    // 只列出裝置標示為本機的國語語音。不要為了換聲音而另傳通話內容。
    if (language !== 'zh-TW') return voices.filter(v=>v.localService && v.lang.toLowerCase().split(/[-_]/)[0] === language.toLowerCase().split('-')[0]);
    return voices.filter(v=>v.localService && /^(zh|cmn)([-_]|$)/i.test(v.lang)
      && !/[-_](HK|MO|yue)([-_]|$)/i.test(v.lang));
  } catch { return []; }
}
export function preferredVoice(voices, saved) {
  const taiwan=voices.filter(v=>/[-_]TW($|[-_])/i.test(v.lang));
  return voices.find(v=>v.voiceURI===saved)
    || taiwan.find(v=>/enhanced|premium|natural|增強|優質|自然/i.test(v.name))
    || taiwan[0] || voices.find(v=>v.default) || voices[0];
}
export function spokenParts(text) {
  return String(text || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu,'')
    .replace(/[*#`]+/g,'')
    .split(/(?<=[。！？?!])|(?<=\.)\s+|[\r\n]+/u).map(s=>s.trim()).filter(s=>s && !/^[。！？?]+$/.test(s));
}
let active=null;
export function stopVoice() {
  if(active) active.cancel();
}

// 以句子結尾作為停頓點，掛斷與重播時同步取消還沒說完的句子。
export function playVoice(text) {
  stopVoice();
  const engine=typeof window!=='undefined' && window.speechSynthesis;
  const parts=spokenParts(text);
  if(!parts.length)return Promise.resolve(false);
  const settings=getSettings();
  const language = detectLanguage(text, getSpeechLanguage());
  const voice=preferredVoice(availableVoices(language),language === 'zh-TW' ? settings.callVoice : undefined);
  const rate=Object.hasOwn(speeds,settings.callTempo)?speeds[settings.callTempo]:speeds.gentle;
  return new Promise(resolve=>{
    let timer, index=0, utterance, clip;
    function detach(){
      clearTimeout(timer);
      if(!clip)return;
      clip.onended=clip.onerror=null;
      clip.pause();
      clip=null;
    }
    function finish(ok) {
      if(active!==session) return;
      detach();
      if(utterance) utterance.onend=utterance.onerror=null;
      active=null;
      resolve(ok);
    }
    const session={cancel(){
      finish(false);
      try{engine.cancel();}catch{}
    }};
    active=session;
    function sayNext(){
      if(active!==session)return;
      try{
        const u=new SpeechSynthesisUtterance(parts[index++]);
        utterance=u;
        u.lang=voice?.lang || language;
        if(voice)u.voice=voice;
        u.rate=rate;u.pitch=1.03;u.volume=0.92;
        u.onend=()=>{
          clearTimeout(timer);
          u.onend=u.onerror=null;
          if(active!==session)return;
          if(index>=parts.length)finish(true);
          else timer=setTimeout(sayNext,300);
        };
        u.onerror=()=>finish(false);
        timer=setTimeout(()=>session.cancel(),Math.max(20000,u.text.length*600));
        engine.speak(u);
      }catch{finish(false);}
    }
    function useDevice(){
      if(active!==session)return;
      detach();
      if(!engine || typeof SpeechSynthesisUtterance==='undefined')return finish(false);
      sayNext();
    }
    try{engine?.cancel();}catch{}
    const name=recordings.get(text);
    if(!name || typeof Audio==='undefined')return useDevice();
    try{
      clip=new Audio(new URL('../audio/'+name+'.mp3',import.meta.url).href);
      clip.playbackRate=settings.callTempo==='relaxed'?0.92:settings.callTempo==='standard'?1.06:1;
      clip.onended=()=>finish(true);
      function fallback(){if(clip && active===session)useDevice();}
      clip.onerror=fallback;
      timer=setTimeout(fallback,15000);
      clip.play()?.catch(fallback);
    }catch{useDevice();}
  });
}

