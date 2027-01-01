// 新增的生活習慣資料：只接受固定選項，避免收集不必要的個人資訊。
export const SLEEP = { good: '精神很好', normal: '普通', tired: '經常疲倦' };
export const MEALS = { regular: '三餐大多規律', sometimes: '有時不規律', irregular: '經常不固定' };
export const SPORTS = { rope: '跳繩', run: '跑步', basketball: '籃球', badminton: '羽球', swim: '游泳', bike: '騎腳踏車', walk: '散步', other: '其他' };
export const BARRIERS = { time: '沒有時間', forget: '容易忘記', motivation: '缺乏動力', unsure: '不知道該怎麼開始', resources: '沒有運動空間或器材', none: '目前沒有困難' };
const valid = (map, v) => typeof v === 'string' && Object.hasOwn(map, v) ? v : '';
const time = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '';
const list = (map, v) => Array.isArray(v) ? [...new Set(v.filter((x) => valid(map, x)))] : [];
export function normalizeHabits(raw = {}) {
  const b = list(BARRIERS, raw?.barriers);
  return { wakeTime: time(raw?.wakeTime), bedTime: time(raw?.bedTime),
    sleepQuality: valid(SLEEP, raw?.sleepQuality), mealRegularity: valid(MEALS, raw?.mealRegularity),
    favoriteSports: list(SPORTS, raw?.favoriteSports),
    barriers: b.includes('none') ? ['none'] : b };
}
export function habitRows(profile) {
  const x = normalizeHabits(profile?.habits);
  return [
    ['生活作息', [x.wakeTime && '起床 ' + x.wakeTime, x.bedTime && '睡覺 ' + x.bedTime].filter(Boolean).join('／')],
    ['睡眠品質', SLEEP[x.sleepQuality]],
    ['運動偏好', x.favoriteSports.map((s) => SPORTS[s]).join('、')],
    ['飲食習慣', MEALS[x.mealRegularity]],
    ['習慣困難', x.barriers.map((s) => BARRIERS[s]).join('、')],
  ].filter(([, value]) => value);
}
export function shareHabitRows(profile) {
  // 未成年或年齡未知一律只在裝置內使用新增資料。
  return Number(profile?.age) >= 18 && profile?.shareHabitsWithAI === true ? habitRows(profile) : [];
}
export function habitTip(profile, topic = '') {
  const x = normalizeHabits(profile?.habits);
  if (/睡|作息/.test(topic) || (!topic && x.sleepQuality === 'tired')) {
    if (x.sleepQuality === 'tired') return '你設定的睡眠感受是經常疲倦。可以先留意休息與作息；如果總是疲倦或影響生活，請和信任的大人或醫療人員討論。';
    if (x.bedTime || x.wakeTime) return '你已設定平常的作息，可以把它當成安排睡前準備與起床的參考，依實際需要調整。';
  }
  if (/運動|活動/.test(topic) || (!topic && x.favoriteSports.length)) {
    const sports = x.favoriteSports.filter((s) => s !== 'other' && (!(profile?.conditions || []).includes('joint') || ['walk','swim','bike'].includes(s))).map((s) => SPORTS[s]);
    if (sports.length) return '你喜歡' + sports.join('、') + '。可以從自己熟悉、適合的活動中選一項，累了或不舒服就先休息。';
  }
  if (/飲食|吃飯|餐/.test(topic) || (!topic && x.mealRegularity && x.mealRegularity !== 'regular')) {
    if (x.mealRegularity) return '你已記下自己的用餐習慣。可以試著安排規律用餐，選擇多樣食物，並留意自己的飢飽感。';
  }
  if (/困難|習慣|目標/.test(topic) || !topic) {
    const tips = { time: '你提到平常沒有時間。先選一個能融入日常的小習慣，不需要勉強。', forget: '你提到容易忘記。可以選擇一個方便的提醒時間。', motivation: '你提到有時缺乏動力。試著選自己喜歡的小活動，重視每個小進步。', unsure: '你提到不知道怎麼開始。可以先選一個簡單、想做得到的小習慣。', resources: '你提到沒有器材或空間。可以選擇在安全空間內能自在完成的活動。' };
    const hit = x.barriers.find((b) => tips[b]);
    if (hit) return tips[hit];
  }
  if (!topic && habitRows(profile).length) return '已了解你的生活習慣。我們可以按自己的步調，建立適合你的健康習慣。';
  return '';
}
