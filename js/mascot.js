// 小健的六種表情共用同一張臉，供首頁、訊息、來電和飲食遊戲使用。
function eye(x, y, happy) {
  return happy
    ? `<path d="M${x-4} ${y+1}q4-7 8 0" fill="none" stroke="#583e34" stroke-width="3.4"/>`
    : `<ellipse cx="${x}" cy="${y}" rx="4.2" ry="5.3" fill="#50382e" stroke="none"/>
       <circle cx="${x-1.2}" cy="${y-1.9}" r="1.45" fill="white" stroke="none"/>`;
}

export function mascotSVG(mood = 'good') {
  const happy = mood === 'great';
  const y = mood === 'think' ? 52 : mood === 'low' ? 56 : 54;
  return `<svg viewBox="0 0 120 112" class="mascot" role="img" aria-label="小熊教練小健" xmlns="http://www.w3.org/2000/svg">
  <g stroke="#754f39" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="60" cy="102" rx="37" ry="6" fill="#326d5a" opacity=".1" stroke="none"/>
    <path d="M35 87q-7 5-6 13c16 7 46 7 62 0q1-8-6-13" fill="#ffefd1"/>
    <path d="M78 82q15 2 19 14l-9-1-1 7q-11-2-14-13" fill="#54be9b"/>
    <path d="M31 78q25 9 58 0l-5 12-22 10q-2 1-4 0L36 90Z" fill="#77d5b4"/>
    <path d="M47 89q12 5 25 0" fill="none" stroke="#dcf8de" stroke-width="2.5"/>
    <circle cx="24" cy="32" r="15" fill="#f8daaa"/><circle cx="96" cy="32" r="15" fill="#f8daaa"/>
    <g fill="#f4b194" stroke="none"><circle cx="24" cy="33" r="8.9"/><circle cx="96" cy="33" r="8.9"/></g>
    <path d="M60 17C34 17 18 29 14 48 5 78 25 89 60 89S115 78 106 48C102 29 86 17 60 17Z" fill="#fff0cf"/>
    <path d="M17 63q5 21 43 21t43-21Q102 87 60 87T17 63" fill="#f6d5a4" stroke="none"/>
    <path d="M31 34q7-8 18-9" fill="none" stroke="#fffaf0" stroke-width="4"/>
    <path d="M60 19C49 20 42 14 42 6q16-1 18 13Z" fill="#91d9a2" stroke-width="2.5"/>
    <path d="M60 19Q59 3 79 3q-1 16-19 16Z" fill="#56be8e" stroke-width="2.5"/>
    <g fill="#ffb5a0" stroke="none"><ellipse cx="29" cy="64" rx="8" ry="4.5"/><ellipse cx="91" cy="64" rx="8" ry="4.5"/></g>
    ${eye(39,y,happy)}${eye(81,y,happy)}
    <ellipse cx="60" cy="65" rx="15" ry="11" fill="#fffaf1" stroke="none"/>
    <path d="M55 60q5-3 10 0 0 4-5 5-5-1-5-5" fill="#573c32" stroke="none"/>
    <path d="M60 64v2q-3 5-7 1m7-1q3 5 7 1" fill="none" stroke="#573c32" stroke-width="2.3"/>
    ${mood==='cheer'||happy?'<path d="M56 69q4 10 8 0l-4-2Z" fill="#ed8a81" stroke-width="1.6"/>':''}
    <ellipse cx="31" cy="94" rx="11" ry="8.8" fill="#ffe5ba" transform="rotate(-14 31 94)"/>
    <ellipse cx="89" cy="94" rx="11" ry="8.8" fill="#ffe5ba" transform="rotate(14 89 94)"/>
    <path d="M28 102v-4m6 4v-4m52 4v-4m6 4v-4" stroke-width="1.8" stroke="#b68863"/>
    ${happy||mood==='cheer'?'<path d="M11 5q0 8 7 8-7 1-7 9-1-8-8-9 7 0 8-8Z" fill="#ffcf60" stroke="#cb8835" stroke-width="1.5"/>':''}
    ${mood==='think'?'<g fill="#fff" stroke-width="1.8"><circle cx="88" cy="15" r="2"/><circle cx="98" cy="9" r="4"/></g>':''}
  </g></svg>`;
}

export function mascot(mood='good', cls='') {
  const face=document.createElement('div');
  face.className=('mascot-wrap '+cls).trim();
  face.innerHTML=mascotSVG(mood);
  return face;
}

export function moodOf(score, hasData=true) {
  if (!hasData) return {mood:'cheer',emoji:'🌱',label:'一起開始吧'};
  if (score>=85) return {mood:'great',emoji:'😄',label:'為你開心'};
  if (score>=70) return {mood:'good',emoji:'🙂',label:'繼續照自己的步調'};
  if (score>=50) return {mood:'ok',emoji:'🙂',label:'慢慢來就好'};
  return {mood:'low',emoji:'🌱',label:'我陪你一起來'};
}
