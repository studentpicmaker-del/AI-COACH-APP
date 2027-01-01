import { picture } from '../pictures.js?v=20270101-10';
// 「身體」：第一次填基本資料；之後看身高、體重、BMI、每日建議熱量，並記錄每週身體觀察。
import { h, toast } from '../ui.js';
import { getWeek, getWeeks, weekLabel, lastMeasurement, saveWeeklyMeasurement } from '../weekly.js';
import { icon } from '../icons.js';
import { SLEEP, MEALS, SPORTS, BARRIERS, normalizeHabits, habitRows } from '../profile-habits.js';
import { getProfile, setProfile, addWeight, updateDay } from '../store.js';
import { calcBMI, bmiLevel, calcBMR, calcTDEE, dailyTarget, ACTIVITY, ageMode, goalsFor, effectiveGoal, PACES, CONDITIONS, proteinTarget } from '../health.js';

let root = null;

export function render(r) {
  root = r;
  const p = getProfile();
  if (!p || !(p.age >= 2 && p.heightCm >= 50 && p.weightKg >= 10 && ['M', 'F'].includes(p.sex))) showForm(p || null); else showInfo(p);
}

// ---------- 顯示資料 ----------
function showInfo(p) {
  const bmi = calcBMI(p.weightKg, p.heightCm);
  const lv = bmiLevel(bmi, p.age, p.sex);
  const bmr = calcBMR(p), tdee = calcTDEE(p), target = dailyTarget(p);
  const mode = ageMode(p);
  const goal = goalsFor(p)[effectiveGoal(p)];
  const conds = (p.conditions || []).filter((c) => CONDITIONS[c]);
  root.replaceChildren(
    h('div', { class: 'card profile-head' },
      h('div', {},
        h('div', { class: 'profile-name' }, p.name || '我的資料'),
        h('div', { class: 'muted small' }, `${p.age} 歲・${p.sex === 'F' ? '女' : '男'}・目標：${goal.label}${effectiveGoal(p) === 'lose' ? `（${(PACES[p.pace] || PACES.gentle).label}）` : ''}`),
        conds.length ? h('div', { class: 'cond-tags' }, conds.map((c) => h('span', { class: 'cond-tag' }, `${CONDITIONS[c].emoji} ${CONDITIONS[c].label}`))) : ''),
      h('button', { class: 'btn ghost', onclick: () => showForm(p) }, '編輯'),
    ),
    habitCard(p),
    weeklyMeasurementCard(),
    h('div', { class: 'card' },
      h('div', { class: 'metric-grid' },
        metric('身高', p.heightCm, '公分'),
        metric('體重', p.weightKg, '公斤'),
        h('div', { class: 'metric' },
          h('div', { class: 'metric-label' }, 'BMI'),
          h('div', { class: 'metric-num' }, bmi ?? '—'),
          lv ? h('span', { class: `status ${lv.level}` }, lv.label) : ''),
        mode === 'child' ? metric('每天需要', target ?? '—', '大卡') : metric('基礎代謝', bmr ?? '—', '大卡'),
      ),
      lv ? h('p', { class: 'small muted note' }, bmiTip(lv, p.age, mode)) : '',
    ),
    energyCard(p, bmr, tdee, target),
    goalCard(p, lv, tdee, target),
    nutrientCard(p, target),
  );
}

// ---------- 熱量：BMR → TDEE → 每日建議 ----------
function energyCard(p, bmr, tdee, target) {
  const mode = ageMode(p), goal = effectiveGoal(p);
  if (mode === 'child') {
    return h('div', { class: 'card' },
      h('h2', {}, '🔥 每天需要多少能量？'),
      h('p', {}, `身體每天大約需要 `, h('b', {}, target ?? '—'), ` 大卡的能量，三餐吃飽、少喝含糖飲料就好。`),
      h('p', { class: 'muted small' }, '🌱 你正在長大，不用節食，也不用算得很精準。多喝水、多動一動、早點睡，身體就會健康長大。'),
      h('p', { class: 'fine' }, '數字是用身高、體重和年齡估算的，僅供參考。'),
    );
  }
  const act = ACTIVITY[p.activity] || ACTIVITY.mid;
  const step = (emoji, label, val, note) => h('div', { class: 'flow-step' },
    h('div', { class: 'flow-e' }, emoji),
    h('div', { class: 'grow' }, h('div', { class: 'small bold' }, label), h('div', { class: 'fine' }, note)),
    h('div', { class: 'flow-v' }, h('b', {}, val ?? '—'), h('span', { class: 'muted small' }, ' 大卡')));
  const targetNote = goal === 'lose'
    ? (p.pace === 'standard' ? `減脂（標準）：每天少吃約 ${Math.max(0, tdee - target)} 大卡，每週約 0.5 公斤` : '減脂（溫和）：TDEE 減少約 10%')
    : goal === 'gain' ? (mode === 'teen' ? '增肌（成長期）：比平常多吃約 5%' : '增肌：TDEE 增加約 10%')
    : '維持：與 TDEE 相同';
  return h('div', { class: 'card' },
    h('h2', {}, '🔥 每天需要多少熱量？'),
    step('🛌', '基礎代謝 BMR', bmr, '就算整天躺著不動，心跳、呼吸、維持體溫也要用掉的熱量'),
    step('🚶', '每日總消耗 TDEE', tdee, `加上走路、${ageMode(p) === 'teen' ? '上課' : ageMode(p) === 'senior' ? '做家事' : '工作'}、運動等活動後，一天大約用掉的熱量（活動量「${act.label}」× ${act.factor}）`),
    step('🎯', '每日建議攝取', target, targetNote),
    mode === 'teen' && goal === 'gain' ? h('p', { class: 'small' }, '💪 成長期增肌：吃足熱量與蛋白質、搭配阻力訓練（深蹲、伏地挺身、彈力帶）、睡飽 8–10 小時。') : '',
    mode === 'teen' ? h('p', { class: 'muted small' }, '🌱 未滿 18 歲仍在成長，不建議節食或刻意減重。') : '',
    h('p', { class: 'fine' }, '以上為公式估算，僅供參考，不能取代醫師或營養師的建議。'),
  );
}

// ---------- 健康體重範圍與目標體重 ----------
function healthyRange(p, lv) {
  const m2 = (p.heightCm / 100) ** 2;
  const lo = lv?.cut?.under ?? 18.5, hi = lv?.cut?.over ?? 24;
  return [Math.round(lo * m2 * 10) / 10, Math.round(hi * m2 * 10) / 10];
}
function goalCard(p, lv, tdee, target) {
  const [lo, hi] = healthyRange(p, lv);
  const mode = ageMode(p);
  const minor = mode === 'child' || mode === 'teen';
  const goal = Number(p.goalWeightKg) || null;
  const input = h('input', { type: 'number', inputmode: 'decimal', step: '0.1', min: '10', max: '250', value: goal ?? '', placeholder: '目標體重', 'aria-label': '目標體重（公斤）' });
  let plan = '';
  if (goal && !minor) {
    const diff = Math.round((goal - p.weightKg) * 10) / 10;
    const gap = (target ?? tdee) - tdee;                      // 每天多吃(+)或少吃(−)的熱量（已含減脂速度）
    const perWeek = Math.min(0.5, (Math.abs(gap) * 7) / 7700); // 每公斤脂肪約 7700 大卡，每週上限 0.5 公斤
    const sameWay = (diff < 0 && gap < 0) || (diff > 0 && gap > 0);
    const weeks = Math.abs(diff) < 0.1 ? 0 : perWeek > 0 && sameWay ? Math.ceil(Math.abs(diff) / perWeek) : null;
    const done = new Date(); if (weeks) done.setDate(done.getDate() + weeks * 7);
    plan = h('div', { class: 'goal-plan' },
      h('div', { class: 'row between' }, h('span', {}, diff === 0 ? '🎉 已達到目標' : `${diff < 0 ? '還要減' : '還要增加'} ${Math.abs(diff)} 公斤`),
        weeks ? h('span', { class: 'muted small' }, `約 ${weeks} 週`) : ''),
      weeks ? h('div', { class: 'fine' }, `照目前的每日建議攝取，每週約 ${Math.round(perWeek * 10) / 10} 公斤，預計 ${done.getFullYear()}/${done.getMonth() + 1} 達成。`) : '',
      weeks === null ? h('div', { class: 'fine' }, diff < 0 ? '目前的目標不是「減脂」，若想降低體重，請到「編輯」選擇減脂。' : '目前的目標不是「增肌」，若想增加體重，請到「編輯」選擇增肌。') : '',
      goal < lo || goal > hi ? h('div', { class: 'fine warn-text' }, '⚠️ 這個目標不在健康體重範圍內，建議調整。') : '',
    );
  }
  // 範圍條：把目前體重與目標標在健康範圍上
  const min = Math.min(lo * 0.85, p.weightKg, goal ?? Infinity), max = Math.max(hi * 1.15, p.weightKg, goal ?? 0);
  const pos = (v) => `${((v - min) / (max - min)) * 100}%`;
  return h('div', { class: 'card goal-card' },
    h('h2', {}, '🎯 健康體重與目標'),
    h('div', { class: 'range' },
      h('div', { class: 'range-ok', style: { left: pos(lo), width: `calc(${pos(hi)} - ${pos(lo)})` } }),
      h('div', { class: 'range-pin now', style: { left: pos(p.weightKg) } }, h('span', {}, `現在 ${p.weightKg}`)),
      goal ? h('div', { class: 'range-pin goal', style: { left: pos(goal) } }, h('span', {}, `目標 ${goal}`)) : '',
    ),
    h('p', { class: 'small' }, `健康體重範圍：${lo}–${hi} 公斤`, h('span', { class: 'muted' }, minor ? '（兒童及青少年標準）' : mode === 'senior' ? '（65 歲以上長者標準 BMI 22–27）' : '（BMI 18.5–24）')),
    minor ? h('p', { class: 'muted small' }, mode === 'teen' && effectiveGoal(p) === 'gain'
        ? '💪 成長期增肌：吃足熱量與蛋白質、搭配阻力訓練、睡飽。身高還在長，不需要設定目標體重。'
        : '🌱 成長期以健康成長為主：身高還會增加，不需要設定目標體重，也不設減重時程。')
      : h('div', { class: 'row' }, input, h('span', { class: 'unit' }, '公斤'),
        h('button', { class: 'btn ghost', onclick: () => {
          const v = Math.round(Number(input.value) * 10) / 10;
          if (!(v >= 10 && v <= 250)) return toast('請輸入正確的目標體重');
          setProfile({ ...getProfile(), goalWeightKg: v }); toast('🎯 已設定目標體重');
          const view = document.getElementById('view'); const top = view?.scrollTop ?? 0;
          showInfo(getProfile());
          if (view) view.scrollTop = top;
          root.querySelector('.goal-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } }, '設定')),
    plan,
  );
}

// ---------- 每日營養參考 ----------
function nutrientCard(p, target) {
  const mode = ageMode(p);
  const water = Math.round((p.weightKg * 30) / 50) * 50;
  const conds = p.conditions || [];
  const cell = (e, label, val, unit, note) => h('div', { class: 'nut' },
    h('div', { class: 'nut-e' }, e), h('div', { class: 'muted small' }, label),
    h('div', {}, h('b', { class: 'nut-v' }, val), h('span', { class: 'muted small' }, ' ' + unit)), h('div', { class: 'fine' }, note));
  const notes = [
    conds.includes('hypertension') ? h('p', { class: 'small cond-note' }, '🧂 每日鹽 < 6 克（約 1 茶匙）：少喝湯底、少沾醬，醃漬品、加工肉少吃。') : '',
    conds.includes('diabetes') ? h('p', { class: 'small cond-note' }, '🍬 血糖偏高：不喝含糖飲料，主食定量，飯後散步 10–15 分鐘。') : '',
    conds.includes('joint') ? h('p', { class: 'small cond-note' }, '🦵 建議低衝擊運動：散步、游泳、騎腳踏車、太極拳、椅子操，避免跳繩與跑跳。') : '',
  ];
  if (mode === 'child') {
    return h('div', { class: 'card' },
      h('h2', {}, '🥗 每天這樣吃'),
      h('div', { class: 'nut-grid' },
        cell('💧', '喝水', water, '毫升', `約 ${Math.round(water / 250)} 杯白開水`),
        cell('🍗', '豆魚蛋肉', '每餐', '一掌心的食量', '蛋、豆腐、魚、雞肉'),
        cell('🥛', '乳品', '1.5–2', '杯', '牛奶、優格、起司'),
        cell('🥦', '蔬果', '蔬菜 3', '份＋水果 2 份', '每餐都有青菜'),
      ),
      notes,
      h('p', { class: 'fine' }, '依國民健康署兒童飲食建議整理，每個人食量不同，吃飽就好。'),
    );
  }
  const pt = proteinTarget(p);
  const protein = pt.grams;
  const fat = Math.round((target * 0.3) / 9);
  const carb = Math.round((target - protein * 4 - fat * 9) / 4);
  return h('div', { class: 'card' },
    h('h2', {}, '🥗 每日營養參考'),
    h('div', { class: 'nut-grid' },
      cell('💧', '喝水', water, '毫升', `體重 × 30 毫升，約 ${Math.round(water / 250)} 杯`),
      cell('🍗', '蛋白質', protein, '克', `每公斤 ${pt.perKg} 克`),
      cell('🍚', '醣類', carb, '克', '其餘熱量'),
      cell('🥑', '脂肪', fat, '克', '約 30% 熱量'),
    ),
    notes,
    mode === 'teen' ? h('p', { class: 'fine' }, '成長期參考值；蛋白質平均分在三餐，搭配乳品（每天 1.5–2 杯）更好。')
      : h('p', { class: 'fine' }, '一般健康成人的參考值；有慢性病、懷孕或特殊需求請諮詢專業人員。'),
  );
}

function metric(label, num, unit) {
  return h('div', { class: 'metric' },
    h('div', { class: 'metric-label' }, label),
    h('div', { class: 'metric-num' }, String(num), unit ? h('span', { class: 'metric-unit' }, unit) : ''));
}

function bmiTip(lv, age, mode) {
  const range = `${lv.cut.under}–${lv.cut.over}`;
  const std = age < 18 ? `（依 ${age} 歲兒童及青少年標準，正常範圍 ${range}）` : mode === 'senior' ? `（65 歲以上長者標準 ${range}）` : `（成人正常範圍 ${range}）`;
  if (age < 18) return {
    under: `BMI 偏低${std}。三餐吃飽、多喝牛奶，有疑問可以問家長或校護。`,
    normal: `BMI 在正常範圍${std}，請繼續保持。`,
    over: `BMI 略高${std}。少喝含糖飲料、多活動就好，不需要節食。`,
    obese: `BMI 偏高${std}。可以和家長一起請教醫師或營養師。`,
  }[lv.level];
  return {
    under: `BMI 偏低${std}。建議均衡飲食、吃足熱量。`,
    normal: `BMI 在正常範圍${std}，請繼續保持。`,
    over: `BMI 略高${std}。減少含糖飲料與油炸食物、增加活動量會有幫助。`,
    obese: `BMI 偏高${std}。建議諮詢醫師或營養師，訂定合適的計畫。`,
  }[lv.level];
}

// 每週的身高、體重只保留一個測量快照；更正不增加測量次數，也不影響計分。
function weeklyMeasurementCard() {
  const w = getWeek(), m = w.measurement, prev = lastMeasurement(w.key);
  const height = h('input', { type: 'number', inputmode: 'decimal', step: '0.1', min: 50, max: 230, value: m?.heightCm ?? '', placeholder: '填選', 'aria-label': '本週身高（公分）' });
  const weight = h('input', { type: 'number', inputmode: 'decimal', step: '0.1', min: 10, max: 250, value: m?.weightKg ?? '', placeholder: '填選', 'aria-label': '本週體重（公斤）' });
  const line = (label, field, unit) => {
    const now = m?.[field], before = prev?.[field];
    const dx = now != null && before != null ? Math.round((now - before) * 10) / 10 : null;
    return h('div', {},
      h('div', { class: 'small bold' }, label),
      h('div', { class: 'small' }, '前次 ' + (before == null ? '未填' : before + ' ' + unit) + '　→　本週 ' + (now == null ? '未填' : now + ' ' + unit)),
      h('div', { class: 'fine' }, dx == null ? '尚無兩次同項數據可比較' : '差異：' + (dx > 0 ? '+' : '') + dx + ' ' + unit));
  };
  const history = Object.values(getWeeks()).filter(x => x.measurement).sort((a,b) => b.key.localeCompare(a.key));
  const form = h('form', { onsubmit: (e) => {
    e.preventDefault();
    const r = saveWeeklyMeasurement({ heightCm: height.value, weightKg: weight.value });
    if (!r.ok) return toast(r.reason);
    const data = r.measurement;
    const p = { ...getProfile() };
    if (data.heightCm != null) p.heightCm = data.heightCm;
    if (data.weightKg != null) {
      p.weightKg = data.weightKg;
      addWeight(data.weightKg, data.date);
      updateDay(d => { d.weightKg = data.weightKg; }, data.date);
    }
    setProfile(p); toast(m ? '已更正本週觀察' : '已記錄本週身體觀察'); showInfo(p);
  } }, h('div', { class: 'grid2' },
    h('div', {}, h('label', {}, '身高（公分）'), height),
    h('div', {}, h('label', {}, '體重（公斤）'), weight)),
    h('p', { class: 'fine' }, '填選至少一項即可。使用相同測量方式較容易比較。'),
    h('button', { class: 'btn block', type: 'submit' }, m ? '更正本週測量資料' : '儲存本週測量資料'));
  return h('div', { class: 'card' },
    h('h2', {}, picture('body'),'每週身體觀察'),
    h('p', { class: 'small muted' }, weekLabel(w.key)),
    h('p', { class: 'small' }, m ? '本週已測量（' + m.date + '），不必再次量測。' : '每週選一天測量身高或體重，依自己的需要填選。'),
    m ? h('div', { class: 'weekly-compare' },
      h('p', { class: 'fine' }, prev ? '比較上次實際紀錄（' + prev.date + '）' : '這是第一筆週測量紀錄'),
      line('身高', 'heightCm', '公分'), line('體重', 'weightKg', '公斤')) : '',
    m ? h('details', { class: 'weekly-edit' }, h('summary', {}, '資料輸入錯誤？更正本週資料'), form) : form,
    h('p', { class: 'fine' }, '身體數據會自然波動，尤其在成長期間。變化只供觀察，不代表健康好壞，也不影響積分。'),
    h('a', { class: 'link-btn', href: '#score?tab=weekly' }, '前往每週健康目標與積分', icon('chevron')),
    history.length > 1 ? h('details', { class: 'weekly-edit' }, h('summary', {}, '歷週身體觀察紀錄'),
      history.map(x => h('p', { class: 'small' }, x.measurement.date + '　' + (x.measurement.heightCm != null ? x.measurement.heightCm + ' 公分' : '—') + '　' + (x.measurement.weightKg != null ? x.measurement.weightKg + ' 公斤' : '—')))) : '');
}

// ---------- 生活習慣摘要 ----------
function habitCard(p) {
  const rows = habitRows(p);
  return h('section', { class: 'card habit-summary' },
    h('div', { class: 'row between' }, h('h2', {}, picture('habit'),'我的生活習慣'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => showForm(p, 1) }, '更新')),
    rows.length ? h('dl', { class: 'habit-detail' }, rows.map(([label, value]) =>
      h('div', {}, h('dt', {}, label), h('dd', {}, value)))) :
      h('p', { class: 'muted small' }, '可以補充作息、睡眠、運動及飲食偏好，讓教練更認識你。'),
    h('p', { class: 'fine' }, Number(p.age) >= 18 && p.shareHabitsWithAI === true
      ? '你已同意在連線 AI 對話時分享這些生活習慣。可隨時改回只在此裝置使用。'
      : '新增生活習慣只在這支裝置使用。'),
    );
}

// ---------- 三步驟初始設定／編輯 ----------
function showForm(old, startStep = 0) {
  const v = old || { goal: 'keep', activity: 'mid' };
  const habits = normalizeHabits(v.habits);
  const state = {
    sex: v.sex || '', goal: v.goal || 'keep', activity: v.activity || 'mid',
    pace: v.pace || 'gentle', conditions: new Set(v.conditions || []),
    favoriteSports: new Set(habits.favoriteSports), barriers: new Set(habits.barriers),
  };
  let step = Math.max(0, Math.min(2, startStep));
  const name = h('input', { type: 'text', id: 'profile-name', maxlength: '12', placeholder: '填選', value: v.name || '' });
  const age = h('input', { type: 'number', id: 'profile-age', inputmode: 'numeric', min: '2', max: '110', placeholder: '歲', value: v.age ?? '' });
  const height = h('input', { type: 'number', id: 'profile-height', inputmode: 'decimal', step: '0.1', min: '50', max: '230', placeholder: '公分', value: v.heightCm ?? '' });
  const weight = h('input', { type: 'number', id: 'profile-weight', inputmode: 'decimal', step: '0.1', min: '10', max: '250', placeholder: '公斤', value: v.weightKg ?? '' });
  const label = (forId, title) => h('label', { for: forId }, title);
  const wake = h('input', { type: 'time', id: 'habit-wake', value: habits.wakeTime });
  const bed = h('input', { type: 'time', id: 'habit-bed', value: habits.bedTime });
  const select = (id, options, chosen) => h('select', { id }, h('option', { value: '', selected: !chosen }, '請選擇（填選）'),
    Object.entries(options).map(([key, title]) => h('option', { value: key, selected: chosen === key }, title)));
  const sleep = select('habit-sleep', SLEEP, habits.sleepQuality);
  const meals = select('habit-meals', MEALS, habits.mealRegularity);
  const share = h('input', { type: 'checkbox', id: 'habit-share' });
  share.checked = Number(v.age) >= 18 && v.shareHabitsWithAI === true;
  const shareChoice = h('div', {},
    h('label', { for: 'habit-share' }, share, h('span', {}, '同意在連線 AI 對話時分享新增的生活習慣（填選）')),
    h('p', { class: 'fine' }, '不勾選也能完成設定；新增生活習慣會只在此裝置使用。可隨時變更。'));
  const shareLocalNote = h('p', { class: 'fine', role: 'status' }, '🔒 新增的生活習慣只在這支裝置使用，不會傳給外部 AI。不需要勾選，可以直接完成或儲存設定。');
  const shareBox = h('div', { class: 'habit-share' },
    h('strong', {}, '生活習慣隱私設定'), shareChoice, shareLocalNote);
  const toTop = () => { const view = document.getElementById('view'); if (view) view.scrollTop = 0; window.scrollTo(0, 0); };
  const segment = (key, options, after, title) => h('div', { class: 'segment', role: 'group', 'aria-label': title || key },
    Object.entries(options).map(([val, text]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(state[key] === val),
        class: state[key] === val ? 'on' : '', onclick: () => {
          state[key] = val;
          b.parentElement.querySelectorAll('button').forEach((c) => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', String(c === b)); });
          after?.();
        } }, text);
      return b;
    }));
  const chips = (options, values, title, exclusiveNone = false) => {
    const box = h('div', { class: 'chip-wrap', role: 'group', 'aria-label': title });
    const buttons = new Map();
    Object.entries(options).forEach(([k, text]) => {
      const b = h('button', { type: 'button', class: 'chip' + (values.has(k) ? ' on' : ''), 'aria-pressed': String(values.has(k)), onclick: () => {
        if (values.has(k)) values.delete(k);
        else { if (exclusiveNone && k === 'none') values.clear(); else if (exclusiveNone) values.delete('none'); values.add(k); }
        buttons.forEach((c, key) => { c.classList.toggle('on', values.has(key)); c.setAttribute('aria-pressed', String(values.has(key))); });
      } }, text);
      buttons.set(k, b); box.append(b);
    });
    return box;
  };
  const goalBox = h('div', {});
  const paceBox = h('div', {});
  const drawPace = () => {
    paceBox.replaceChildren();
    if (Number(age.value) < 18 || state.goal !== 'lose') return;
    paceBox.append(h('label', {}, '減脂速度'),
      segment('pace', Object.fromEntries(Object.entries(PACES).map(([k, x]) => [k, x.label])), drawPace, '減脂速度'),
      h('p', { class: 'fine' }, (PACES[state.pace] || PACES.gentle).hint));
  };
  const drawGoals = () => {
    const a = Number(age.value);
    const validAge = a >= 2 && a <= 110;
    const safeAge = validAge ? a : 12;
    const opts = goalsFor({ age: safeAge });
    if (!opts[state.goal]) state.goal = 'keep';
    const m = ageMode({ age: safeAge });
    goalBox.replaceChildren(segment('goal', Object.fromEntries(Object.entries(opts).map(([k, g]) => [k, g.label])), drawPace, '健康目標'),
      m === 'child' || m === 'teen' ? h('p', { class: 'fine' }, '🌱 成長期以健康成長、體能及生活習慣為主。') : '');
    const canShare = validAge && a >= 18;
    shareChoice.hidden = !canShare;
    shareLocalNote.hidden = canShare;
    share.disabled = !canShare;
    if (!canShare) share.checked = false;
    drawPace();
  };
  // 初次顯示不因空白或尚未確認的年齡而預選成人目標。
  age.addEventListener('input', drawGoals);
  drawGoals();

  const conditions = Object.fromEntries(Object.entries(CONDITIONS).map(([k, c]) => [k, c.emoji + ' ' + c.label]));
  const activityList = h('div', { class: 'option-list', role: 'group', 'aria-label': '平常活動量' },
    Object.entries(ACTIVITY).map(([k, a]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(state.activity === k), class: 'option' + (state.activity === k ? ' on' : ''), onclick: () => {
        state.activity = k;
        b.parentElement.querySelectorAll('.option').forEach((c) => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', String(c === b)); });
      } }, h('span', { class: 'option-text' }, h('b', {}, a.label), h('span', { class: 'muted small' }, a.hint)), icon('check', 'option-check'));
      return b;
    }));
  const panels = [
    h('section', { class: 'profile-step' }, h('h2', {}, '👋 基本資料'),
      h('p', { class: 'muted small' }, '用暱稱就好，不必填真名。'),
      label('profile-name', '暱稱（填選）'), name,
      h('div', { class: 'grid2' },
        h('div', {}, label('profile-age', '年齡'), age),
        h('div', {}, h('label', {}, '性別'), segment('sex', { M: '男', F: '女' }, null, '性別'))),
      h('div', { class: 'grid2' },
        h('div', {}, label('profile-height', '身高（公分）'), height),
        h('div', {}, label('profile-weight', '體重（公斤）'), weight))),
    h('section', { class: 'profile-step' }, h('h2', {}, '🌱 生活習慣'),
      h('p', { class: 'muted small' }, '生活習慣可以填選，之後隨時修改。'),
      h('div', { class: 'grid2' }, h('div', {}, label('habit-wake', '起床時間'), wake), h('div', {}, label('habit-bed', '睡覺時間'), bed)),
      label('habit-sleep', '睡醒後的感受'), sleep,
      h('label', {}, '平常活動量'), activityList,
      h('label', {}, '喜歡的運動（可複選）'), chips(SPORTS, state.favoriteSports, '喜歡的運動'),
      label('habit-meals', '三餐是否規律'), meals),
    h('section', { class: 'profile-step' }, h('h2', {}, '🎯 健康目標'),
      h('p', { class: 'muted small' }, '一起找到適合自己的習慣，不必和別人比較。'),
      h('label', {}, '目標'), goalBox, paceBox,
      h('label', {}, '建立健康習慣時遇到的困難（填選，可複選）'), chips(BARRIERS, state.barriers, '建立健康習慣的困難', true),
      h('label', {}, '健康狀況（填選，可複選）'), chips(conditions, state.conditions, '健康狀況'),
      shareBox,
      h('p', { class: 'fine' }, '新增生活習慣用於個人化提示，不作為診斷、身體評分或體重目標計算。'))];
  const error = h('p', { class: 'profile-error', role: 'alert', hidden: true });
  const steps = h('div', { class: 'profile-stepper', 'aria-label': '設定進度' });
  const progress = h('progress', { class: 'profile-progress', max: 3, value: 1, 'aria-label': '設定進度' });
  const back = h('button', { class: 'btn ghost', type: 'button', onclick: () => { step--; displayStep(); } }, '上一步');
  const next = h('button', { class: 'btn', type: 'submit' }, '');
  function displayStep() {
    panels.forEach((p, j) => { p.hidden = j !== step; });
    steps.replaceChildren(...['基本資料', '生活習慣', '健康目標'].map((title, j) =>
      h('span', { class: j === step ? 'current' : j < step ? 'complete' : '', 'aria-current': j === step ? 'step' : null }, picture(['body','habit','goal'][j]), (j + 1) + ' ' + title)));
    progress.value = step + 1;
    back.hidden = step === 0;
    next.textContent = step < 2 ? '下一步 →' : old ? '儲存設定' : '完成設定';
    error.hidden = true; toTop();
  }
  function invalid(message, field) {
    error.textContent = message; error.hidden = false; toast(message); field?.focus();
    return false;
  }
  function validBasic() {
    if (!age.value || !age.checkValidity() || !(Number(age.value) >= 2 && Number(age.value) <= 110)) return invalid('請輸入有效年齡（2–110 歲）', age);
    if (!['M','F'].includes(state.sex)) return invalid('請選擇性別');
    if (!height.value || !height.checkValidity() || !(Number(height.value) >= 50 && Number(height.value) <= 230)) return invalid('請輸入有效的身高', height);
    if (!weight.value || !weight.checkValidity() || !(Number(weight.value) >= 10 && Number(weight.value) <= 250)) return invalid('請輸入有效的體重', weight);
    return true;
  }
  const form = h('form', { class: 'card profile-wizard', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    if (step === 0 && !validBasic()) return;
    if (step < 2) { step++; if (step === 2) drawGoals(); displayStep(); return; }
    // 從編輯生活習慣直接進入時，也要重新驗證基本資料。
    if (!validBasic()) { step = 0; displayStep(); validBasic(); return; }
    const p = {
      ...(old || {}), name: name.value.trim(), age: Number(age.value), sex: state.sex,
      heightCm: Math.round(Number(height.value) * 10) / 10,
      weightKg: Math.round(Number(weight.value) * 10) / 10,
      goal: state.goal, activity: state.activity, pace: state.goal === 'lose' ? state.pace : undefined,
      conditions: [...state.conditions],
      habits: normalizeHabits({ wakeTime: wake.value, bedTime: bed.value, sleepQuality: sleep.value, mealRegularity: meals.value,
        favoriteSports: [...state.favoriteSports], barriers: [...state.barriers] }),
      shareHabitsWithAI: Number(age.value) >= 18 && share.checked,
    };
    if (!goalsFor(p)[p.goal]) p.goal = 'keep';
    if (p.goal !== 'lose' || p.age < 18) delete p.pace;
    if (p.age < 18) delete p.goalWeightKg;
    setProfile(p);
    if (!old || old.weightKg !== p.weightKg) {
      addWeight(p.weightKg); updateDay((d) => { d.weightKg = p.weightKg; });
    }
    toast(old ? '資料已更新' : '資料已建立');
    if (old) { showInfo(p); toTop(); } else location.hash = '#coach';
  } },
    h('h2', {}, old ? '編輯個人設定' : '讓教練更認識你'),
    steps, progress, panels, error,
    h('div', { class: 'profile-actions' }, back, next),
    old ? h('button', { class: 'btn ghost block mt', type: 'button', onclick: () => {
      if (old.age >= 2 && old.heightCm >= 50 && old.weightKg >= 10 && ['M','F'].includes(old.sex)) showInfo(old);
      else location.hash = '#coach';
      toTop();
    } }, '取消') : '');
  root.replaceChildren(form);
  displayStep();
}

