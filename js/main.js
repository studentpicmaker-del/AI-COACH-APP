import { picture, scene } from './pictures.js?v=20270101-10';
const banner = document.createElement('div');
banner.className='coach-scene';
banner.setAttribute('aria-hidden','true');
document.querySelector('.topbar h1').after(banner);
document.querySelectorAll('.tabbar a').forEach(link=>{
  link.querySelector('svg')?.replaceWith(picture(link.dataset.route));
});
// App 啟動與換頁
const ROUTES = {
  coach:    { title: '我的健康教練',   load: () => import('./pages/coach.js?v=20270101-12') },
  body:     { title: '身體',      load: () => import('./pages/body.js?v=20270101-10') },
  food:     { title: '飲食',      load: () => import('./pages/food.js?v=20270101-10') },
  exercise: { title: '運動',      load: () => import('./pages/exercise.js?v=20270101-10') },
  score:    { title: '健康紀錄',  load: () => import('./pages/score.js?v=20270101-10') },
  settings: { title: '設定',      load: () => import('./pages/settings.js?v=20270101-10') },
  ai:       { title: 'AI 連線',   load: () => import('./pages/teacher.js?v=20270101-10') },
};
const DEFAULT = 'coach';

let currentPage = null;
let navToken = 0;

async function navigate() {
  const name = (location.hash.slice(1).split('?')[0]) || DEFAULT;
  const route = ROUTES[name] || ROUTES[DEFAULT];
  // 頂部右上角：設定頁、AI 連線頁不顯示設定鈕
  document.querySelector('.topbar .icon-btn').hidden = name === 'settings' || name === 'ai';
  banner.innerHTML=scene(name);
  const token = ++navToken;
  try { currentPage?.leave?.(); } catch (e) { console.error(e); }
  currentPage = null;

  document.getElementById('page-title').textContent = route.title;
  document.querySelectorAll('.tabbar a').forEach((a) =>
    a.classList.toggle('active', a.dataset.route === name));

  const view = document.getElementById('view');
  view.replaceChildren();
  view.scrollTop = 0;
  try {
    const mod = await route.load();
    if (token !== navToken) return; // 使用者已經又換頁了
    currentPage = mod;
    await mod.render(view);
  } catch (e) {
    console.error(e);
    view.innerHTML = '<div class="card"><p>這一頁出了點問題，請重新整理。</p></div>';
  }
}

// 啟動時套用使用者選的字體大小
import('./pages/settings.js?v=20270101-10').then((m) => m.applyFont?.()).catch(() => {});

window.addEventListener('hashchange', navigate);
navigate();

// 離線快取（PWA）。本機開發時 (localhost) 也啟用，方便測試離線。
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js?v=20270101-12', { updateViaCache: 'none' }).catch((e) => console.warn('SW 註冊失敗', e));
  });
}

