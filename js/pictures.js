// 自製插圖。可點擊項目仍由旁邊的文字提供名稱，圖案不重複朗讀。
import { mascotSVG } from './mascot.js?v=20270101-7';
const face=(x,y)=>`<g transform="translate(${x} ${y})" fill="#674539" stroke="none">
  <circle cx="-6" r="1.5"/><circle cx="6" r="1.5"/><path d="M-2 2q2 3 4 0" stroke="#674539" stroke-width="1.6" fill="none"/>
  <path d="M-10 3h2m16 0h2" stroke="#fb9e8f" stroke-width="3"/></g>`;
const art={
  body:'<rect x="8" y="6" width="32" height="36" rx="8" fill="#90ddc1"/><path d="M13 12q11-6 22 0l-3 10H16Z" fill="#fff9dc"/><path d="m23 21 4-7"/>'+face(24,30),
  food:'<path d="M6 24a8 8 0 0 1 7-12 9 9 0 0 1 16 1 10 10 0 0 1 13 11" fill="#8fd499"/><circle cx="31" cy="19" r="8" fill="#ff9278"/><path d="m27 11 4 2 3-4" fill="#7bd585"/><circle cx="17" cy="20" r="8" fill="#fffef2"/><circle cx="17" cy="20" r="4" fill="#ffca59" stroke="none"/><path d="M5 23h38Q41 42 24 42T5 23Z" fill="#ffe3a3"/>'+face(24,30),
  exercise:'<path d="M5 32 8 13q6 0 9 6l7-7 9 12q11 3 10 10v3H6Z" fill="#ffaf85"/><path d="M6 29q9-4 14 4l23-1v6H5Z" fill="#fffaef"/><path d="m23 23 5-5m0 9 5-5M9 19l6 6" fill="none"/>',
  score:'<rect x="8" y="6" width="32" height="37" rx="5" fill="#bcb8f6"/><rect x="13" y="6" width="27" height="33" rx="4" fill="#fffbea"/><path d="M5 15h6M5 24h6M5 33h6"/><path d="M26 31q-16-10-7-15 3-2 7 2 5-5 8-1 5 5-8 14Z" fill="#ff9a94"/>',
  goal:'<circle cx="22" cy="26" r="18" fill="#ff9882"/><circle cx="22" cy="26" r="12" fill="#fff"/><circle cx="22" cy="26" r="6" fill="#ffad94"/><path d="m22 26 15-15m-7 7 1-9 7-6v8h7l-7 7Z" fill="#68cfa7"/>',
  picnic:'<path d="M12 24Q15-8 33 18" fill="none" stroke-width="4"/><path d="M9 24V10q3-8 8 0l3 13" fill="#ffd779"/><circle cx="31" cy="19" r="8" fill="#ff9375"/><path d="m32 12 4-6"/><path d="M5 21h38l-5 20H10Z" fill="#ffce85"/><path d="M5 21h38v7H5Z" fill="#fff5e3"/><path d="M11 23v3m9-3v3m9-3v3m9-3v3" stroke="#ec8864" stroke-width="5" stroke-linecap="butt"/>'+face(24,33),
  sleep:'<path d="M29 6a19 19 0 1 0 13 25Q20 33 29 6Z" fill="#ffda7c"/><path d="M11 24q3 3 6 0m3 3q2 2 4 0m10-12 2-6 2 6 5 2-5 2-2 5-2-5-5-2Z" fill="#ccb9ee"/>',
  mood:'<path d="M24 2v4m0 36v4M2 24h4m36 0h4M8 8l3 3m26 26 3 3M8 40l3-3m26-26 3-3" stroke="#e89139" stroke-width="3"/><circle cx="24" cy="24" r="15" fill="#ffdb76"/>'+face(24,24),
  other:'<path d="M23 41Q-4 24 8 12 15 5 24 16 33 5 40 12 52 24 23 41Z" fill="#ffadac"/>'+face(24,23),
  calendar:'<rect x="5" y="9" width="38" height="33" rx="7" fill="#fff8df"/><path d="M5 20v-5q0-6 6-6h26q6 0 6 6v5Z" fill="#ffab92"/><path d="M15 5v8M33 5v8"/><path d="m17 30 5 5 10-10" fill="none" stroke="#399b74" stroke-width="4"/>',
  trend:'<rect x="4" y="7" width="40" height="34" rx="7" fill="#f6fcff"/><path d="m10 32 9-10 8 5 10-12" fill="none" stroke="#248671" stroke-width="3.5"/><g fill="#ffca63"><circle cx="19" cy="22" r="3"/><circle cx="37" cy="15" r="3"/></g>',
  weekly:'<path d="M14 11H4q0 13 12 13m18-13h10q0 13-12 13M21 30l-1 8h-6v4h20v-4h-6l-1-8" fill="#ffd675"/><path d="M10 6h28q-1 25-14 25T10 6Z" fill="#ffdc79"/>'+face(24,16),
  settings:'<path d="M5 29V19a19 16 0 0 1 38 0v10m-1 0q0 11-14 11" fill="none" stroke-width="4"/><g fill="#94d9cb"><rect x="4" y="19" width="11" height="16" rx="5"/><rect x="33" y="19" width="11" height="16" rx="5"/><rect x="20" y="37" width="10" height="6" rx="3"/></g>',
  habit:'<path d="M24 37V24Q6 26 6 9q18-2 18 15 0-21 19-20Q41 22 24 22" fill="#90d89a"/><path d="M9 28h30l-4 15H13Z" fill="#ffbf9c"/>'+face(24,34),
};
const aliases={history:'calendar',daily:'score',meals:'food',weeks:'weekly',ai:'settings'};
export function drawing(name){
  if(name==='coach')return mascotSVG('cheer');
  return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g stroke="#654837" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round">${art[aliases[name]||name]||art.habit}</g></svg>`;
}
export function picture(name, cls=''){
  const el=document.createElement('span');
  el.setAttribute('class','little-art '+cls);
  el.setAttribute('aria-hidden','true');
  el.innerHTML=drawing(name);
  return el;
}

// 各分頁的小健搭配不同道具。運動頁加上頭帶。
export function scene(route){
  const mood=route==='body'?'think':route==='exercise'?'cheer':'great';
  const bear=mascotSVG(mood).replace('<svg ','<svg x="31" y="0" width="69" height="64" ');
  const prop=drawing(route==='coach'?'other':route).replace('<svg ','<svg x="81" y="20" width="46" height="46" ');
  const band=route==='exercise'?'<path d="M43 21q21-5 45 1" stroke="#f1845c" stroke-width="5" stroke-linecap="round"/>':'';
  return `<svg viewBox="0 0 144 66" aria-hidden="true">
    <path d="M0 59Q15 27 61 43Q108 13 144 59Z" fill="#bce9cd"/>
    <path d="M0 59Q32 37 86 56Q119 42 144 59Z" fill="#83c798"/>
    <path d="M15 27q-8-2-4-8 2-3 6-2 4-12 12 0 6 0 6 6t-20 4Z" fill="#fff" stroke="#abdbd2" stroke-width="1.5"/>
    <path d="M115 8v9m-4-5h8M22 36v8m-4-4h8" stroke="#efaf48" stroke-width="3" stroke-linecap="round"/>
    ${bear}${band}${prop}</svg>`;
}

// 五種感測動作以姿勢區分，文字與警示仍保留。
const poses={
  jump_rope:[true,'M12 27 8 24M36 27l4-3','M20 34l-3 5 5 2M28 34l4 5 5-2',0,0],
  jumping_jack:['','M17 26 6 13M31 26l11-13','M21 34 12 44M27 34l9 10',0,0],
  squat:['','M17 31H6M28 31H15','M22 37H9l-2 6M29 37H18l-1 6',0,4],
  dumbbell_curl:['','M17 26l-6 6-5-9M31 26l6 6 5-9','M21 33l-3 11M27 33l3 11',0,0],
  sit_up:['','M17 26 10 19M31 26l-8-6','M19 34l9-9 10 10M24 34l9-9 10 10',-6,7],
};
export function pose(key){
  const [rope,arms,legs,x,y]=poses[key];
  const el=picture('coach','pose');
  const head=mascotSVG('great').replace('<svg ','<svg x="9" y="0" width="30" height="28" ');
  el.innerHTML=`<svg viewBox="0 -2 48 51" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="24" cy="45" rx="19" ry="2.5" fill="#40816a" opacity=".14"/>
  ${rope?'<path d="M6 26Q-1 2 24 0Q49 2 42 26" fill="none" stroke="#b77acd" stroke-width="1.8"/>':''}
  <g transform="translate(${x} ${y})" fill="none" stroke="#78553f">
    <path d="${legs}" stroke-width="6"/><path d="${legs}" stroke-width="3" stroke="#ffdfa9"/>
    <path d="${arms}" stroke-width="6"/><path d="${arms}" stroke-width="3" stroke="#ffdfa9"/>
    <rect x="16" y="21" width="16" height="14" rx="5" stroke-width="1.7" fill="#79d9ba"/>
    <g stroke="none">${head}</g>
    ${key==='dumbbell_curl'?'<path d="M2 23h8m28 0h8M2 20v6m8-6v6m28-6v6m8-6v6" stroke-width="3" stroke="#6776ac"/>':''}
  </g></svg>`;
  return el;
}
