// 每週健康習慣：週一至週日，以本機日期計算。身體觀察與積分完全分開。
import { todayKey, getRewards, setRewards } from './store.js';

export const REWARD_COST = 5;
export const HABITS = {
  movement: { label: '適量活動', detail: '做適合自己的活動，累了就休息', tip: '找一個喜歡又舒服的活動，例如散步或和家人一起動一動。' },
  sleep: { label: '規律作息', detail: '按照自己的作息計畫，留足休息時間', tip: '試著每天安排固定的睡前準備時間，讓自己有充足休息。' },
  meals: { label: '規律均衡飲食', detail: '正常吃三餐，嘗試多樣食物，不需計算熱量', tip: '和家人安排規律的餐點，依飢餓和飽足感吃足、吃多樣。' },
  relax: { label: '放鬆與照顧自己', detail: '安排休息、放鬆或和信任的人聊聊天', tip: '每天找一點時間做喜歡的事，累了可以休息或請人幫忙。' },
};
const dateFrom = (key) => new Date(key + 'T12:00:00');
export function shiftDay(key, n) {
  const d = dateFrom(key); d.setDate(d.getDate() + n); return todayKey(d);
}
export function weekKey(date = todayKey()) {
  const d = dateFrom(date); return shiftDay(date, -((d.getDay() + 6) % 7));
}
export function weekDays(key = weekKey()) {
  return Array.from({ length: 7 }, (_, i) => shiftDay(key, i));
}
export const weekLabel = (key) => key.replaceAll('-', '/') + ' – ' + shiftDay(key, 6).replaceAll('-', '/');
export function getWeeks() { return getRewards().weeks || {}; }
export function getWeek(key = weekKey()) {
  return getWeeks()[key] || { key, goal: null, checked: [], measurement: null, earned: false };
}
export function weekProgress(w) {
  const done = new Set(w.checked || []).size;
  const target = w.goal?.days || 0;
  return { done, target, reached: target > 0 && done >= target, earned: !!w.earned };
}
export function previousWeek(key = weekKey()) { return getWeeks()[shiftDay(key, -7)] || null; }
export function lastMeasurement(key = weekKey()) {
  const all = getWeeks();
  const prev = Object.keys(all).filter((k) => k < key && all[k].measurement).sort().pop();
  return prev ? { key: prev, ...all[prev].measurement } : null;
}
function currentRecord(r, key) {
  r.weeks ||= {};
  return r.weeks[key] ||= { key, goal: null, checked: [], measurement: null, earned: false };
}
export function setWeeklyGoal(habit, days, date = todayKey()) {
  const key = weekKey(date), r = getRewards(), w = currentRecord(r, key);
  if (!Object.hasOwn(HABITS, habit) || !Number.isInteger(days) || days < 1 || days > 7) return { ok: false, reason: '請選擇健康習慣與 1–7 天的目標。' };
  if (w.earned || w.checked.length) return { ok: false, reason: '已開始本週目標，下週可以重新選擇。' };
  w.goal = { habit, days };
  setRewards(r);
  return { ok: true };
}
// 完成的日期是使用者如實勾選；不可選未來日期，不以體重、熱量或運動量計分。
// 點數與已達標狀態在同一次 localStorage 寫入，重新整理也不能重複領取。
export function setHabitDay(day, completed, date = todayKey()) {
  const key = weekKey(date), r = getRewards(), w = currentRecord(r, key);
  if (!w.goal || !weekDays(key).includes(day) || day > date || w.earned) return { ok: false, reason: '這一天不能修改，或本週已經領取積分。' };
  const checked = new Set(w.checked || []);
  if (completed) checked.add(day); else checked.delete(day);
  w.checked = [...checked].sort();
  const earned = weekProgress(w).reached;
  if (earned) {
    w.earned = true; w.earnedOn = date;
    r.points += 1;
  }
  setRewards(r);
  return { ok: true, earned };
}
export function saveWeeklyMeasurement({ heightCm, weightKg }, date = todayKey()) {
  const number = (v, min, max) => v === '' || v == null ? null :
    Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max ? Math.round(Number(v) * 10) / 10 : NaN;
  const height = number(heightCm, 50, 230), weight = number(weightKg, 10, 250);
  if (Number.isNaN(height) || Number.isNaN(weight) || (height == null && weight == null)) return { ok: false, reason: '至少填寫一項有效的身體數據。' };
  const key = weekKey(date), r = getRewards(), w = currentRecord(r, key);
  // 同週只保留一筆；更正資料沿用原測量日期。
  w.measurement = { date: w.measurement?.date || date, heightCm: height, weightKg: weight };
  setRewards(r);
  return { ok: true, measurement: w.measurement };
}
export function setRewardName(name) {
  name = String(name || '').trim().slice(0, 32);
  if (!name) return false;
  const r = getRewards();
  r.reward = { name, cost: REWARD_COST, custom: true };
  setRewards(r); return true;
}
export function redeemReward(expectedName) {
  const r = getRewards();
  if (r.points < REWARD_COST || r.reward.name !== expectedName) return false;
  r.points -= REWARD_COST;
  r.redemptions ||= [];
  r.redemptions.unshift({ name: r.reward.name, date: todayKey(), cost: REWARD_COST });
  setRewards(r); return true;
}
export function weeklyAdvice(key = weekKey()) {
  const w = getWeek(key), last = previousWeek(key);
  const p = weekProgress(w);
  if (!w.goal) return last?.goal && !last.earned
    ? '上週的目標還沒有完成也沒關係。這週可以先選較少的天數，讓習慣更容易持續。'
    : '選一個自己想培養的健康習慣，從容易做到的天數開始。';
  const tip = HABITS[w.goal.habit]?.tip || '';
  if (p.earned) return '你已完成本週目標！照原本舒服的節奏繼續，下週再選一個合適的目標。' + (w.measurement ? ' 身體紀錄已保存，數字的變動不代表成敗。' : '');
  const prev = last?.goal?.habit === w.goal.habit ? '上週完成 ' + weekProgress(last).done + '/' + last.goal.days + ' 天；' : '';
  return prev + '本週已完成 ' + p.done + '/' + p.target + ' 天。' + tip + (w.measurement ? ' 本週身體觀察已記錄。' : '');
}
// 只傳實際填寫的週資料，沒有測量就明確標記；不推測漏填數據。
export function weeklySummary(key = weekKey()) {
  const all = getWeeks();
  const keys = [...new Set([...Object.keys(all).filter((k) => k <= key), key])].sort().slice(-4);
  return keys.map((k) => {
    const w = all[k] || getWeek(k), m = w.measurement, p = weekProgress(w);
    const result = w.goal ? `${HABITS[w.goal.habit]?.label || '健康習慣'} ${p.done}/${p.target} 天，${w.earned ? '已獲1積分' : '尚未達標'}` : '未設定目標';
    const measure = m ? `測量日期 ${m.date}，身高 ${m.heightCm ?? '未填'} 公分，體重 ${m.weightKg ?? '未填'} 公斤` : '沒有身體測量紀錄';
    return `${weekLabel(k)}：${result}；${measure}。`;
  }).join('\n');
}
