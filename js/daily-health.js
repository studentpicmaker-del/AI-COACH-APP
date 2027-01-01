// 每日健康紀錄 2.0：沿用既有 day 資料，沒有填寫不等於 0。
// 新增欄位與備註預設只存在此裝置；積分仍由 weekly.js 獨立管理。
import { getDay, updateDay, todayKey } from './store.js';
import { workoutMinutes } from './health.js';
import { byId } from './sensor/exercises.js';
import { shiftDay, weekKey, weekDays, getWeek, weekProgress, HABITS } from './weekly.js';

export const SLEEP_QUALITY = { good: '睡得好', fair: '普通', poor: '睡得不太好' };
export const MOODS = { happy: '😊 開心', calm: '😌 平靜', neutral: '😐 普通', tired: '😴 疲倦', stressed: '😟 有壓力', sad: '😢 心情低落' };
export const ENERGY = { good: '有精神', fair: '普通', low: '比較疲倦' };
export const MEAL_RHYTHM = { regular: '規律用餐', irregular: '不太規律', unsure: '不確定' };
const isTime = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && todayKey(new Date(v + 'T12:00:00')) === v;
const enumValue = (map,v) => Object.hasOwn(map,v) ? v : '';
const numberOrNull = v => v == null || v === '' ? null : Number(v);
const nonnegative = v => Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : 0;
export function sleepHours(bed, wake) {
  if (!isTime(bed) || !isTime(wake)) return null;
  const toMin = t => Number(t.slice(0,2))*60 + Number(t.slice(3));
  const min = (toMin(wake) - toMin(bed) + 1440) % 1440;
  return min ? min / 60 : null;
}
export function diary(day) {
  const d = day?.wellness || {};
  const water = numberOrNull(d.waterMl);
  return {
    bed: isTime(d.bed) ? d.bed : '', wake: isTime(d.wake) ? d.wake : '',
    sleepQuality: enumValue(SLEEP_QUALITY,d.sleepQuality), mood: enumValue(MOODS,d.mood),
    energy: enumValue(ENERGY,d.energy), mealRhythm: enumValue(MEAL_RHYTHM,d.mealRhythm),
    waterMl: water != null && Number.isFinite(water) && water >= 0 ? water : null,
    restDay: d.restDay === true, note: typeof d.note === 'string' ? d.note : '',
  };
}
export function saveDailyHealth(date, values) {
  if (!isDate(date) || date > todayKey()) return { ok:false, reason:'請選擇已經到來的日期。' };
  if ((values.bed && !isTime(values.bed)) || (values.wake && !isTime(values.wake))) return { ok:false, reason:'請輸入有效的時間。' };
  if (values.bed && values.wake && values.bed === values.wake) return { ok:false, reason:'入睡和起床時間相同，請確認時間或留空。' };
  const water = numberOrNull(values.waterMl);
  if (water != null && (!Number.isInteger(water) || water < 0)) return { ok:false, reason:'飲水量請填非負整數（毫升）或留空。' };
  const clean = diary({ wellness: { ...values, waterMl:water, note:String(values.note || '').trim().slice(0,240) } });
  updateDay(d => { d.wellness = clean; }, date);
  return JSON.stringify(diary(getDay(date))) === JSON.stringify(clean) ? { ok:true } : { ok:false, reason:'無法儲存，請檢查瀏覽器的儲存空間。' };
}
export function hasDiary(day) {
  const v = diary(day);
  return Object.entries(v).some(([k,x]) => k === 'waterMl' ? x != null : !!x);
}
export function hasRecord(day) {
  return hasDiary(day) || !!day?.meals?.length || !!day?.workouts?.length;
}
export function isRope(w) { return w.exerciseId === 0 || w.exerciseId === '0' || w.activity === 'jump_rope' || w.activity === 'rope'; }
// 舊版手動表單的 reps 是每組次數，而聊天記錄的 reps 已是總次數。
export function totalReps(w) {
  const reps=nonnegative(w.reps), sets=nonnegative(w.sets);
  if(sets<=1) return reps;
  if(w.repsPerSet===true) return reps*sets;
  if(w.repsPerSet===false) return reps;
  const rate=byId(w.exerciseId)?.kcalPerRep;
  const scaled=rate ? Math.round(reps*sets*rate*10)/10 : null;
  const unscaled=rate ? Math.round(reps*rate*10)/10 : null;
  // 舊資料只在原有熱量換算能辨別時還原組數，否則保留已記錄次數。
  return scaled!=null && scaled!==unscaled && Math.abs(Number(w.kcal)-scaled)<0.001 ? reps*sets : reps;
}
export function dayHealth(date) {
  const day = getDay(date), v = diary(day), workouts = day.workouts || [], meals = day.meals || [];
  const rope = workouts.filter(w=>isRope(w) && w.reps!=null && w.reps!=='' && Number.isFinite(Number(w.reps)));
  const minutes = workouts.length ? workouts.reduce((s,w)=>s+nonnegative(workoutMinutes({...w,reps:totalReps(w)})),0) : v.restDay ? 0 : null;
  return { date, day, v, workouts, meals, hasRecord:hasRecord(day), sleep:sleepHours(v.bed,v.wake), minutes,
    rope: rope.length ? rope.reduce((s,w)=>s+totalReps(w),0) : v.restDay && !workouts.length ? 0 : null,
    sensorRope:rope.filter(w=>w.sensor).reduce((s,w)=>s+totalReps(w),0),
    ropeSessions:rope.length, estimated:workouts.some(w=>!Number(w.minutes) && Number(w.reps)>0) };
}
export function dateRange(start,end) {
  const out=[];
  for(let d=start;d<=end;d=shiftDay(d,1)) out.push(d);
  return out;
}
const sum = xs => xs.length ? xs.reduce((a,b)=>a+b,0) : null;
const mean = xs => xs.length ? sum(xs)/xs.length : null;
const known = (rows,field) => rows.map(r=>r[field]).filter(x=>x!=null);
export function periodHealth(start,end) {
  const rows = dateRange(start,end).map(dayHealth);
  const sleeps=known(rows,'sleep'), minutes=known(rows,'minutes'), ropes=known(rows,'rope');
  const waters=rows.map(r=>r.v.waterMl).filter(x=>x!=null);
  const m=rows.filter(r=>r.v.mealRhythm && r.v.mealRhythm!=='unsure');
  const moodDays=rows.filter(r=>r.v.mood);
  const moodCounts=Object.fromEntries(Object.keys(MOODS).map(k=>[k,moodDays.filter(r=>r.v.mood===k).length]));
  return { start,end,days:rows.length,recorded:rows.filter(r=>r.hasRecord).length,sleep:mean(sleeps), sleepDays:sleeps.length,
    poorSleep:rows.filter(r=>r.v.sleepQuality==='poor').length, sleepQualityDays:rows.filter(r=>r.v.sleepQuality).length,
    minutes:sum(minutes), activityDays:minutes.length, rope:sum(ropes), ropeDays:ropes.length, sensorRope:rows.reduce((s,r)=>s+r.sensorRope,0),
    estimated:rows.some(r=>r.estimated), water:mean(waters), waterDays:waters.length,
    mealRegular:m.length ? m.filter(r=>r.v.mealRhythm==='regular').length:null, mealDays:m.length,
    foodLogged:rows.filter(r=>r.meals.length).length, moodDays:moodDays.length,moodCounts,
    lowEnergy:rows.filter(r=>r.v.energy==='low').length,energyDays:rows.filter(r=>r.v.energy).length };
}
export function weekHealth(key=weekKey(), date=todayKey()) {
  const end=weekDays(key)[6];
  const last = end>date ? date : end;
  const current=periodHealth(key,last);
  // 比較相同經過天數，例如週三只和上週一到三相比。
  const previous=periodHealth(shiftDay(key,-7),shiftDay(last,-7));
  return {current,previous,goal:weekProgress(getWeek(key))};
}
export const METRICS = {
  sleep:{label:'平均睡眠',unit:'小時',samples:'sleepDays',digits:1},
  minutes:{label:'運動時間',unit:'分鐘',samples:'activityDays',digits:0},
  rope:{label:'跳繩次數',unit:'下',samples:'ropeDays',digits:0},
  water:{label:'平均飲水',unit:'毫升',samples:'waterDays',digits:0},
  mealRegular:{label:'規律用餐',unit:'天',samples:'mealDays',digits:0},
};
export function formatMetric(value,digits=0) { return value==null?'—':Number(value.toFixed(digits)).toLocaleString('zh-TW'); }
export function trendHealth(days=7,date=todayKey()) {
  const total=[7,30,90].includes(days)?days:7;
  const start=shiftDay(date,1-total), step=total===7?1:total===30?5:10;
  const groups=[];
  for(let d=start;d<=date;d=shiftDay(d,step)) {
    const cap=shiftDay(d,step-1);
    groups.push(periodHealth(d,cap>date?date:cap));
  }
  return groups;
}
export function dailyAdvice(key=weekKey()) {
  const {current:c,previous:p}=weekHealth(key);
  if(!c.recorded) return '這週還沒有每日紀錄。可以先從一兩項自己想了解的生活習慣開始。';
  const parts=[];
  if(c.poorSleep || c.lowEnergy) parts.push('你有記錄到睡眠不佳或疲倦的日子，可以留些休息時間，觀察哪些作息讓你感覺比較舒服。');
  if(c.mealDays && c.mealRegular<c.mealDays) parts.push('有幾天用餐不太規律，可以想想是否有行程或其他原因，提前安排用餐時間。');
  if(c.moodCounts.stressed || c.moodCounts.sad) parts.push('你記錄過壓力或心情低落，照顧自己的感受很重要，也可以和信任的人聊聊。');
  if(c.minutes!=null && p.minutes!=null && c.minutes>p.minutes && c.activityDays===p.activityDays) parts.push('在紀錄天數相同的區間，本週已記錄的活動時間比上週多；依自己的感受安排活動和休息就好。');
  return parts.slice(0,2).join('') || '你已經開始觀察自己的生活，做得很好！下週可以延續讓你感覺舒服、容易維持的習慣。';
}
// 此資料只在週報按下分析、明確確認後使用；不含備註、餐點名稱或每日明細。
export function dailyAnalysisSummary(key=weekKey()) {
  const {current,previous}=weekHealth(key);
  const line = (s) => {
    const metrics=Object.entries(METRICS).map(([k,m])=>s[k]==null?m.label+'未填':m.label+' '+formatMetric(s[k],m.digits)+' '+m.unit+'（'+s[m.samples]+'天有資料）').join('；');
    return s.start+'～'+s.end+'：'+s.recorded+'/'+s.days+'天有紀錄；'+metrics+'；睡眠品質較差 '+s.poorSleep+'/'+s.sleepQualityDays+' 天；精神疲倦 '+s.lowEnergy+'/'+s.energyDays+' 天；心情紀錄 '+(s.moodDays?Object.entries(s.moodCounts).filter(([,n])=>n).map(([k,n])=>MOODS[k]+' '+n+' 天').join('、'):'未填')+'。';
  };
  return '每日健康摘要（比較相同天數；缺資料不代表沒有活動；運動時間含估算；不要推測病症、飲食熱量或體重目標）：\n本週 '+line(current)+'\n上週同期 '+line(previous);
}
