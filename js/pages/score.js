// 「健康紀錄」：每週一個健康習慣目標、每週一分、固定五分兌換。
import { h, toast, askAdmin } from '../ui.js';
import { getProfile, getRewards, todayKey, getDay, listDays } from '../store.js';
import { isMinor, workoutMinutes } from '../health.js';
import { HABITS, REWARD_COST, weekKey, weekDays, weekLabel, getWeek, getWeeks, previousWeek, weekProgress, setWeeklyGoal, setHabitDay, setRewardName, redeemReward, weeklyAdvice } from '../weekly.js';
import * as ai from '../ai/index.js';

let root, active = false, controller, advice = null, adviceKey = '';
export function render(r) { root = r; active = true; advice = null; draw(); }
export function leave() { active = false; controller?.abort(); controller = null; }
function redraw() { if (active) draw(); }
function draw() {
  const key = weekKey(), w = getWeek(key), p = getProfile();
  root.replaceChildren(
    h('div', { class: 'card weekly-intro' },
      h('h2', {}, '🌱 每週健康挑戰'),
      h('p', { class: 'small muted' }, weekLabel(key)),
      h('div', { class: 'weekly-steps' },
        h('div', {}, h('b', {}, '1'), ' 選一個健康習慣'),
        h('div', {}, h('b', {}, '2'), ' 完成當週目標得 1 分'),
        h('div', {}, h('b', {}, '3'), ' 累積 5 分換獎勵')),
      h('p', { class: 'fine' }, '每週一到週日計算。身體測量只用來觀察，不會影響積分。')),
    goalCard(w), measurementCard(w), adviceCard(w, p), rewardCard(p), historyCard(), monthCard(),
  );
}
function goalCard(w) {
  const p = weekProgress(w), today = todayKey(), previous = previousWeek(w.key);
  const habit = h('select', { 'aria-label': '健康習慣' }, Object.entries(HABITS).map(([k, item]) =>
    h('option', { value: k, selected: k === (w.goal?.habit || previous?.goal?.habit || 'movement') }, item.label)));
  const days = h('input', { type: 'number', inputmode: 'numeric', min: 1, max: 7, step: 1,
    value: w.goal?.days || (previous?.goal ? Math.max(1, previous.goal.days - (previous.earned ? 0 : 1)) : 3), 'aria-label': '目標天數' });
  const detail = h('p', { class: 'small muted' }, HABITS[habit.value].detail);
  habit.addEventListener('change', () => { detail.textContent = HABITS[habit.value].detail; });
  const canEdit = !w.earned && !w.checked.length;
  const form = h('form', { onsubmit: (e) => {
    e.preventDefault();
    const result = setWeeklyGoal(habit.value, Number(days.value));
    if (!result.ok) return toast(result.reason);
    advice = null; toast('已設定本週目標'); redraw();
  } }, h('div', { class: 'grid2' },
    h('div', {}, h('label', {}, '健康習慣'), habit),
    h('div', {}, h('label', {}, '本週完成幾天'), days)),
    detail,
    h('button', { class: 'btn block', type: 'submit' }, w.goal ? '更新目標' : '設定本週目標'));
  const grid = h('div', { class: 'habit-days' }, weekDays(w.key).map((d, i) => {
    const checked = w.checked.includes(d);
    return h('button', { type: 'button', class: 'habit-day' + (checked ? ' checked' : ''),
      disabled: d > today || w.earned, 'aria-pressed': String(checked),
      'aria-label': d + (checked ? ' 已完成' : ' 未完成'),
      onclick: () => {
        const r = setHabitDay(d, !checked);
        if (!r.ok) return toast(r.reason);
        advice = null;
        if (r.earned) toast('⭐ 本週目標達成！自動獲得 1 積分');
        redraw();
      } }, h('span', {}, '一二三四五六日'[i]), h('b', {}, checked ? '✓' : '○'), h('span', {}, d.slice(5).replace('-', '/')));
  }));
  return h('div', { class: 'card' },
    h('h2', {}, '🎯 本週健康目標'),
    !w.goal ? form : [
      h('div', { class: 'row between' }, h('strong', {}, HABITS[w.goal.habit].label), h('span', { class: 'bold' }, p.done + ' / ' + p.target + ' 天')),
      h('div', { class: 'progress thin' }, h('div', { class: 'progress-bar', style: { width: Math.min(100, p.done / p.target * 100) + '%' } })),
      h('p', { class: 'small muted' }, HABITS[w.goal.habit].detail),
      grid,
      h('p', { class: 'small' }, w.earned ? '⭐ 本週已達標，已自動獲得 1 積分；本週不會再重複給分。' : '有做到才勾選（可補記本週已過的日期），達標前可更正。未來日期不能勾選。'),
      canEdit ? h('details', { class: 'weekly-edit' }, h('summary', {}, '調整本週目標'), form)
        : h('p', { class: 'fine' }, '開始打卡後，本週目標固定。下週可以重新設定。'),
    ]);
}
function measurementCard(w) {
  const m = w.measurement;
  return h('div', { class: 'card' },
    h('div', { class: 'row between' }, h('h2', {}, '📏 每週身體觀察'), h('span', { class: 'small muted' }, m ? '已記錄' : '未記錄')),
    m ? h('p', {}, [m.heightCm != null ? '身高 ' + m.heightCm + ' 公分' : '', m.weightKg != null ? '體重 ' + m.weightKg + ' 公斤' : ''].filter(Boolean).join(' ・ ')) : h('p', { class: 'small muted' }, '每週選一天量測並記下身高或體重（選填），在身體頁查看與上次的差異。'),
    h('a', { class: 'btn ghost block', href: '#body' }, m ? '查看本週測量與比較' : '前往身體頁記錄'));
}
function adviceCard(w, profile) {
  const key = JSON.stringify([w, getWeeks(), profile]);
  if (key !== adviceKey) { advice = null; adviceKey = key; }
  const local = weeklyAdvice(w.key);
  const out = h('p', { class: 'weekly-advice', role: 'status' }, advice?.text || local);
  const status = h('p', { class: 'fine' }, advice?.label || '本機建議（依本週及上週目標紀錄更新）');
  const btn = h('button', { class: 'btn secondary block', type: 'button', disabled: !profile || !!controller, onclick: async () => {
    if (ai.isDemo()) { out.textContent = local; status.textContent = '示範模式：未設定 AI 連線或沒有網路，使用本機建議。'; return; }
    if (isMinor(profile) || !(Number(profile?.age) >= 18)) { if (!await askAdmin('未成年或年齡未確認：若同意將近期週紀錄與健康摘要傳送給 AI 服務，請家長輸入管理密碼。')) return; }
    if (!active || key !== adviceKey || controller || !confirm('將近期週紀錄（含實際填寫的身高、體重）與健康摘要傳送給設定的 AI 服務，產生建議？')) return;
    controller = new AbortController(); const signal = controller.signal;
    btn.disabled = true; out.textContent = '正在分析最近的週紀錄…';
    try {
      const answer = await ai.chat([{ role: 'user', content: '請依實際的每週健康習慣與身體觀察紀錄，提供下一步適合的健康習慣建議。不要依體重變化評估成敗，不提供減重或熱量目標。' }], { signal, includeWeekly: true });
      if (signal.aborted || !active || key !== adviceKey) return;
      const result = ai.lastStatus();
      advice = { text: result.demo ? local : (answer || local), label: result.demo ? '本機建議：' + (result.reason || 'AI 暫時無法使用') : 'AI 依最近週紀錄提供的建議' };
      out.textContent = advice.text; status.textContent = advice.label;
    } catch { if (!signal.aborted && active) { out.textContent = local; status.textContent = 'AI 暫時無法使用，顯示本機建議。'; } }
    finally { if (controller?.signal === signal) { controller = null; if (active) redraw(); } }
  } }, '請 AI 分析週紀錄');
  return h('div', { class: 'card' }, h('h2', {}, '💬 教練的每週建議'), out, status, btn,
    h('p', { class: 'fine' }, !profile ? '先建立基本資料即可使用 AI 分析。' : '週紀錄預設保留在此裝置。線上分析需本人確認，未成年另需家長確認。'));
}
function rewardCard(profile) {
  const rw = getRewards(), left = Math.max(0, REWARD_COST - rw.points);
  const name = h('input', { type: 'text', maxlength: 32, value: rw.reward.name, 'aria-label': '自訂獎勵名稱' });
  const needsGuardian = !profile || !(Number(profile.age) >= 2) || isMinor(profile);
  const guard = async (text) => !needsGuardian || askAdmin(text);
  const editor = h('form', { class: 'weekly-edit', onsubmit: async (e) => {
    e.preventDefault(); const value = name.value.trim(); if (!value) return toast('請輸入獎勵名稱');
    if (!await guard('更改獎勵前，請家長輸入管理密碼確認。')) return;
    if (setRewardName(value)) { toast('已更新獎勵'); redraw(); }
  } }, h('label', {}, '自訂想要的獎勵'), name, h('button', { class: 'btn ghost block mt', type: 'submit' }, '儲存獎勵'));
  return h('div', { class: 'card' },
    h('div', { class: 'row between' }, h('h2', {}, '🎁 我的積分與獎勵'), h('span', { class: 'weekly-points' }, rw.points + ' 分')),
    h('p', {}, '獎勵：', h('strong', {}, rw.reward.name)),
    h('div', { class: 'reward-stars', 'aria-label': `${Math.min(rw.points, REWARD_COST)} / 5 積分` }, Array.from({ length: REWARD_COST }, (_, i) => h('span', { class: i < rw.points ? 'filled' : '' }, i < rw.points ? '★' : '☆'))),
    h('p', { class: 'small muted' }, left ? '還差 ' + left + ' 分即可兌換。' : '已達 5 分，可以兌換！', ' 每次兌換固定扣 5 分。'),
    h('button', { class: 'btn block', disabled: !!left, onclick: async () => {
      const current = getRewards();
      if (current.points < REWARD_COST) return;
      if (needsGuardian) { if (!await guard('兌換「' + current.reward.name + '」請家長確認。')) return; }
      else if (!confirm('使用 5 積分兌換「' + current.reward.name + '」？')) return;
      if (!redeemReward(current.reward.name)) { toast('積分或獎勵已變更，請再確認'); redraw(); return; }
      toast('🎉 已兌換：' + current.reward.name); redraw();
    } }, '用 5 分兌換'),
    h('details', { class: 'weekly-edit' }, h('summary', {}, '自訂獎勵'), editor,
      needsGuardian ? h('p', { class: 'fine' }, '未成年或未填年齡者更改及兌換獎勵需家長確認。') : ''),
    rw.redemptions.length ? h('details', { class: 'weekly-edit' }, h('summary', {}, '兌換紀錄'), rw.redemptions.map((r) =>
      h('p', { class: 'small' }, r.date + '　' + r.name + '（−5 分）'))) : '',
    h('p', { class: 'fine' }, '先前已獲得但尚未使用的點數仍然保留。獎勵由自己與家人約定，App 不提供實物。'));
}
function historyCard() {
  const records = Object.values(getWeeks()).sort((a, b) => b.key.localeCompare(a.key));
  return h('div', { class: 'card' }, h('h2', {}, '📅 歷週紀錄'),
    records.length ? records.map(w => {
      const p = weekProgress(w);
      return h('div', { class: 'weekly-history' }, h('p', { class: 'small bold' }, weekLabel(w.key)),
        h('div', { class: 'row between small' }, h('span', {}, w.goal ? HABITS[w.goal.habit].label + '　' + p.done + '/' + p.target + ' 天' : '尚未設定目標'),
          h('span', { class: 'muted' }, w.earned ? '⭐ +1 分' : '未獲積分')),
        h('p', { class: 'fine' }, w.measurement ? '已記錄身體觀察' : '無身體觀察紀錄'));
    }) : h('p', { class: 'muted small' }, '開始設定本週目標，這裡會累積每週紀錄。'));
}
function monthCard() {
  const month = todayKey().slice(0, 7);
  const days = listDays().filter(k => k.startsWith(month)).map(k => getDay(k));
  const logged = days.filter(d => d.meals.length || d.workouts.length).length;
  const mins = days.reduce((s,d) => s + d.workouts.reduce((a,w) => a + workoutMinutes(w), 0), 0);
  return h('div', { class: 'card' }, h('h2', {}, '📈 本月活動回顧'),
    h('div', { class: 'stat-row' },
      h('div', { class: 'mini' }, h('div', { class: 'mini-num' }, mins), h('div', { class: 'fine' }, '活動分鐘')),
      h('div', { class: 'mini' }, h('div', { class: 'mini-num' }, logged), h('div', { class: 'fine' }, '飲食／運動記錄天數'))),
    h('p', { class: 'fine' }, '這些紀錄只供回顧，不另計分。'));
}
