import { picture } from '../pictures.js?v=20270101-10';
// 「健康紀錄」：每週一個健康習慣目標、每週一分、固定五分兌換。
import { h, toast, askAdmin } from '../ui.js';
import { getProfile, getRewards, todayKey, getViewDate, getDay, listDays } from '../store.js';
import { isMinor } from '../health.js';
import { dailyAdvice, dailyAnalysisSummary, weekHealth, formatMetric, hasRecord } from '../daily-health.js?v=20270101-6';
import { recordTabs, historyTabs, calendarCard, dailyCard, linkedRecordsCard, weeklyReportCard, trendsCard } from './health-records.js?v=20270101-10';
import { HABITS, REWARD_COST, weekKey, weekDays, weekLabel, getWeek, getWeeks, previousWeek, weekProgress, setWeeklyGoal, setHabitDay, setRewardName, redeemReward, weeklyAdvice } from '../weekly.js';
import * as ai from '../ai/index.js';

let root, active = false, controller, advice = null, adviceKey = '', tab = 'daily';
let recordState = null;
export function render(r) {
  root = r; root.classList.add('records-view'); active = true; advice = null;
  tab = location.hash.includes('tab=weekly') ? 'weekly' : location.hash.includes('tab=history') || location.hash.includes('tab=trend') ? 'history' : 'daily';
  const date = getViewDate() <= todayKey() ? getViewDate() : todayKey();
  recordState = { date, month:date.slice(0,7), days:7, metric:'sleep',history:location.hash.includes('tab=trend')?'trend':'calendar',dirty:false };
  draw();
}
export function leave() { active = false; root?.classList.remove('records-view'); controller?.abort(); controller = null; }
function redraw() { if (active) draw(); }
function scrollTop() { if(root) root.scrollTop=0; }
function canLeave() {
  if(!recordState.dirty) return true;
  if(!confirm('這次修改尚未儲存。要放棄未儲存的修改並繼續嗎？')) return false;
  recordState.dirty=false;recordState.activeGroup=undefined;return true;
}
function selectDate(date) {
  if(!canLeave()) return;
  recordState.date=date;recordState.month=date.slice(0,7);recordState.activeGroup=undefined;
  if(tab==='weekly'){controller?.abort();controller=null;}
  tab='daily';redraw();scrollTop();
}
function selectTab(next) {
  if(next==='daily') { if(tab==='daily'&&recordState.date===todayKey()) return;selectDate(todayKey());return; }
  if(tab===next||!canLeave()) return;
  if(next!=='weekly') { controller?.abort(); controller=null; }
  tab=next; redraw();scrollTop();
}
function selectHistory(next) { if(recordState.history!==next){recordState.history=next;redraw();scrollTop();} }
function openCalendar() {
  if(!canLeave()) return;
  recordState.month=recordState.date.slice(0,7);recordState.history='calendar';tab='history';redraw();scrollTop();
}
function draw() {
  const key=weekKey(), w=getWeek(key), p=getProfile();
  const content=tab==='daily' ? [
    dailyCard(recordState,redraw,{today:()=>selectDate(todayKey()),calendar:openCalendar,trend:()=>{if(!canLeave())return;recordState.history='trend';tab='history';redraw();scrollTop();}}),
    linkedRecordsCard(recordState,canLeave),
  ] : tab==='history' ? [
    historyTabs(recordState.history,selectHistory),
    recordState.history==='calendar'?calendarCard(recordState,redraw,selectDate):recordState.history==='trend'?trendsCard(recordState,redraw):historyCard(),
  ] : [
    goalCard(w),weeklyReportCard(()=>selectDate(todayKey())),measurementCard(w),adviceCard(w,p),rewardCard(p),
  ];
  root.replaceChildren(recordTabs(tab,selectTab),...content);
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
    h('div',{class:'row between'},h('h2', {},picture('goal'),'本週健康目標'),h('span',{class:'record-status'},w.earned?'已達標':'每週最多 1 分')),
    h('p',{class:'fine week-period'},weekLabel(w.key)),
    !w.goal ? form : [
      h('div', { class: 'row between' }, h('strong', {}, HABITS[w.goal.habit].label), h('span', { class: 'bold' }, p.done + ' / ' + p.target + ' 天')),
      h('div', { class: 'progress thin' }, h('div', { class: 'progress-bar', style: { width: Math.min(100, p.done / p.target * 100) + '%' } })),
      h('p', { class: 'small muted' }, HABITS[w.goal.habit].detail),
      grid,
      h('p', { class: 'fine' }, w.earned ? '本週已獲得 1 積分，不重複給分。' : '有做到才勾選；達標前可補記或更正。'),
      canEdit ? h('details', { class: 'weekly-edit' }, h('summary', {}, '調整本週目標'), form)
        : h('p', { class: 'fine' }, '開始打卡後，本週目標固定。下週可以重新設定。'),
    ]);
}
function measurementCard(w) {
  const m=w.measurement;
  return h('details',{class:'card record-body-details'},
    h('summary',{},h('span',{},'每週身體觀察（選填）'),h('span',{class:'fine'},m?'已記錄':'未記錄')),
    h('div',{class:'record-body-content'},
      m?h('p',{class:'small'},[m.heightCm!=null?'身高 '+m.heightCm+' 公分':'',m.weightKg!=null?'體重 '+m.weightKg+' 公斤':''].filter(Boolean).join(' ・ ')):h('p',{class:'small muted'},'每週可選擇一天記錄身高或體重，不影響積分。'),
      h('a',{class:'btn ghost block',href:'#body'},m?'查看本週測量與比較':'前往身體頁記錄')));
}
function adviceCard(w, profile) {
  const aggregate = dailyAnalysisSummary(w.key);
  const key = JSON.stringify([w, getWeeks(), profile, aggregate]);
  if (key !== adviceKey) { advice = null; adviceKey = key; }
  const local = weeklyAdvice(w.key) + ' ' + dailyAdvice(w.key);
  const out = h('p', { class: 'weekly-advice', role: 'status' }, advice?.text || local);
  const status = h('p', { class: 'fine' }, advice?.label || '本機建議（依實際每日與每週紀錄更新）');
  const btn = h('button', { class: 'btn secondary block', type: 'button', disabled: !profile || !!controller, onclick: async () => {
    if (ai.isDemo()) { out.textContent = local; status.textContent = '示範模式：未設定 AI 連線或沒有網路，使用本機建議。'; return; }
    if (isMinor(profile) || !(Number(profile?.age) >= 18)) { if (!await askAdmin('未成年或年齡未確認：若同意將近期週紀錄、每日統計摘要及健康摘要傳送給 AI 服務，請家長輸入管理密碼。')) return; }
    if (!active || tab!=='weekly' || key !== adviceKey || controller || !confirm('將近期週紀錄（含已填寫的身高、體重）、本週與上週的每日統計（睡眠、運動、飲食規律、飲水、心情與精神）及既有健康摘要傳給設定的 AI 服務？備註不會傳送。')) return;
    controller = new AbortController(); const signal = controller.signal;
    btn.disabled = true; out.textContent = '正在分析最近的週紀錄…';
    try {
      const answer = await ai.chat([{ role: 'user', content: '請依實際的每週目標與下方每日健康統計，提供下一週溫和、可執行的習慣建議。根據資料天數描述，不要把未填寫當作零，不推測疾病，不依體重變化評估成敗，不提供減重、熱量目標或補償性運動。若紀錄不足請說明。\n' + aggregate }], { signal, includeWeekly: true });
      if (signal.aborted || !active || key !== adviceKey) return;
      const result = ai.lastStatus();
      advice = { text: result.demo ? local : (answer || local), label: result.demo ? '本機建議：' + (result.reason || 'AI 暫時無法使用') : 'AI 依最近週紀錄提供的建議' };
      out.textContent = advice.text; status.textContent = advice.label;
    } catch { if (!signal.aborted && active) { out.textContent = local; status.textContent = 'AI 暫時無法使用，顯示本機建議。'; } }
    finally { if (controller?.signal === signal) { controller = null; if (active) redraw(); } }
  } }, '請 AI 分析週紀錄');
  return h('div', { class: 'card' }, h('h2', {},picture('coach'),'教練的每週建議'), out, status, btn,
    h('p', { class: 'fine' }, !profile ? '先建立基本資料即可使用 AI 分析。' : '線上分析需本人確認，未成年另需家長確認。備註不上傳。'));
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
    h('div', { class: 'row between' }, h('h2', {},picture('weekly'),'積分與獎勵'), h('span', { class: 'weekly-points' }, rw.points + ' 分')),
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
    h('p', { class: 'fine' }, '獎勵由自己與家人約定，App 不提供實物。'));
}
function historyCard() {
  const keys = [...new Set([...Object.keys(getWeeks()), ...listDays().filter(d=>d<=todayKey() && hasRecord(getDay(d))).map(weekKey)])].filter(d=>d<=todayKey()).sort().reverse();
  const records=keys.map(getWeek);
  return h('section',{class:'card history-weeks-card'},h('h2',{},'歷週回顧'),
    records.length?records.map(w=>{
      const p=weekProgress(w), c=weekHealth(w.key).current;
      return h('details',{class:'record-week-item'},h('summary',{},h('span',{},h('strong',{},weekLabel(w.key)),h('span',{class:'fine'},w.goal?HABITS[w.goal.habit].label+' '+p.done+'/'+p.target+' 天':'尚未設定目標')),
        h('span',{class:'record-status'+(w.earned?' saved':'')},w.earned?'+1 分':'未獲積分')),
        h('div',{class:'health-history-details'},
          h('p',{class:'small'},'健康紀錄 '+c.recorded+'/'+c.days+' 天'),
          h('p',{class:'small'},'平均睡眠 '+formatMetric(c.sleep,1)+' 小時・活動 '+formatMetric(c.minutes)+' 分鐘'),
          h('p',{class:'small'},'跳繩 '+formatMetric(c.rope)+' 下・平均飲水 '+formatMetric(c.water)+' 毫升'),
          h('p',{class:'small'},'規律用餐 '+formatMetric(c.mealRegular)+' 天・心情紀錄 '+c.moodDays+' 天'),
          h('p',{class:'fine'},w.measurement?'已記錄身體觀察':'無身體觀察紀錄')));
    }):h('p',{class:'muted small'},'儲存每日紀錄或設定本週目標後，這裡會累積每週紀錄。'));
}
