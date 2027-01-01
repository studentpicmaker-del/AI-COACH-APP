// 離線快取：第一次打開時把所有檔案存進手機，之後沒網路也能用。
// 有網路時優先拿最新版（所以改程式後不用手動清快取），沒網路時用存好的版本。
const CACHE = 'aicoach-v28-language';
const RELEASE = '20270101-10';
const LANGUAGE = '20270101-12';
const VOICE = '20270101-9';
const FILES = [
  './js/language.js', './js/ai/english-demo.js',
  ...['js/main.js','js/pages/coach.js','js/ui.js','js/ai/index.js','js/call-voice.js','css/ai.css'].map(path=>'./'+path+'?v='+LANGUAGE),
  './js/call-lines.js?v=' + VOICE, './js/pictures.js?v=' + RELEASE, './css/pictures.css?v=' + RELEASE,
  ...['hello','walk','rest','active','move','bye'].map(name=>'./audio/'+name+'.mp3'),
  './', './index.html', './manifest.webmanifest',
  './css/app.css', './css/pages.css', './css/ai.css', './css/food.css', './css/exercise.css',
  './js/main.js', './js/store.js', './js/weekly.js', './js/daily-health.js', './js/pages/health-records.js', './js/profile-habits.js', './js/ui.js', './js/icons.js', './js/mascot.js', './js/quicklog.js', './js/activities.js', './js/health.js', './js/foods.js',
  './js/sensor/index.js', './js/sensor/SensorSource.js', './js/sensor/MockSensor.js', './js/sensor/MqttSensor.js', './js/sensor/exercises.js',
  './js/ai/index.js', './js/ai/claude.js', './js/ai/openai.js', './js/ai/gemini.js',
  './js/pages/coach.js', './js/pages/body.js', './js/pages/food.js', './js/pages/exercise.js',
  './js/pages/score.js', './js/pages/settings.js', './js/pages/teacher.js',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
  // 精確快取新版入口與路由，保留舊路徑的離線相容性。
  './js/ui.js?v=' + VOICE, './js/ai/index.js?v=' + VOICE, './js/call-voice.js?v=' + VOICE,
  './js/picnic.js?v=20270101-7', './js/mascot.js?v=20270101-7', './css/picnic.css?v=20270101-7',
  './js/daily-health.js?v=20270101-6', './js/pages/health-records.js?v=' + RELEASE, './css/pages.css?v=' + RELEASE, './js/main.js?v=' + RELEASE,
  ...['coach', 'body', 'food', 'exercise', 'score', 'settings', 'teacher'].map(page => './js/pages/' + page + '.js?v=' + RELEASE),
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) =>
    // 一個一個加，某個檔案不存在也不會讓整個安裝失敗
    Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'reload' })).catch(() => console.warn('沒快取到', f))))
  ).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k.startsWith('aicoach-') && k !== CACHE).map((k) => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // 只處理自己網站的 GET；AI 公司的網址不快取
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'reload' })
      .then((res) => {
        if (res.ok && res.status !== 206) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })
        .then((r) => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});


