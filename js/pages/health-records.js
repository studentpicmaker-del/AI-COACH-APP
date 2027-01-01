// 健康紀錄介面：獨立於原本的每週目標／積分功能。
import { h, toast } from '../ui.js';
import { todayKey, getDay, setViewDate, getRewards } from '../store.js';
import { byId } from '../sensor/exercises.js';
import { workoutLabel } from '../activities.js';
import { getWeek, weekProgress, HABITS, weekLabel, shiftDay } from '../weekly.js';
import { SLEEP_QUALITY, MOODS, ENERGY, MEAL_RHYTHM, diary, sleepHours, saveDailyHealth, hasRecord, dayHealth, weekHealth, METRICS, formatMetric, trendHealth } from '../daily-health.js?v=20270101-5';

const short = d => d.slice(5).replace('-', '/');
const dateObj = d => new Date(d+'T12:00:00');
const keyOf = d => todayKey(d);
const titleDate = d => d.replaceAll('-','/')+'（'+'日一二三四五六'[dateObj(d).getDay()]+'）';
const monthOf = d => d.slice(0,7);
const monthShift = (m,n) => { const d=dateObj(m+'-01'); d.setMonth(d.getMonth()+n); return monthOf(keyOf(d)); };
const field = (title,control) => h('label',{class:'record-field'},h('span',{},title),control);
const optionSelect = (label,options,selected) => h('select',{'aria-label':label},h('option',{value:'',selected:!selected},'未填寫'),Object.entries(options).map(([v,l])=>h('option',{value:v,selected:v===selected},l)));
const stat = (label,value,unit,detail) => h('div',{class:'health-stat'},h('div',{class:'fine'},label),h('div',{class:'health-value'},value,h('span',{class:'small muted'},unit?' '+unit:'')),detail?h('div',{class:'fine'},detail):'');
export function recordTabs(tab,change) {
  const w=getWeek(), p=weekProgress(w), rw=getRewards();
  return h('section',{class:'card health-home'},
    h('div',{class:'row between'},h('div',{},h('h2',{},'🌱 我的健康紀錄'),h('p',{class:'fine'},weekLabel(w.key))),h('span',{class:'health-points'},'⭐ '+rw.points+' 分')),
    h('p',{class:'small'},w.goal?HABITS[w.goal.habit].label+'　'+p.done+'/'+p.target+' 天':'設定一個容易開始的每週健康習慣。'),
    h('nav',{class:'record-tabs','aria-label':'健康紀錄分頁'},[['daily','每日紀錄'],['weekly','週報・積分'],['trend','健康趨勢']].map(([id,label])=>h('button',{type:'button',class:tab===id?'active':'','aria-pressed':String(tab===id),onclick:()=>change(id)},label))));
}
export function calendarCard(state,draw) {
  const month=state.month, today=todayKey(), first=dateObj(month+'-01');
  const offset=(first.getDay()+6)%7, last=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
  const cells=Array.from({length:offset},()=>h('span',{'aria-hidden':'true'}));
  for(let i=1;i<=last;i++) {
    const d=month+'-'+String(i).padStart(2,'0'), logged=hasRecord(getDay(d)), selected=state.date===d;
    cells.push(h('button',{type:'button',class:'record-date'+(logged?' logged':'')+(selected?' selected':'')+(d===today?' today':''),disabled:d>today,
      'aria-label':d+(logged?' 有健康紀錄':' 未記錄'), 'aria-pressed':String(selected),onclick:()=>{state.date=d;draw();}},h('span',{},String(i)),h('span',{class:'record-dot','aria-hidden':'true'})));
  }
  return h('section',{class:'card'},
    h('div',{class:'row between calendar-head'},h('button',{class:'btn ghost',type:'button','aria-label':'上一個月',onclick:()=>{state.month=monthShift(month,-1);draw();}},'‹'),
      h('h2',{},month.slice(0,4)+' 年 '+Number(month.slice(5))+' 月'),
      h('button',{class:'btn ghost',type:'button','aria-label':'下一個月',disabled:month>=monthOf(today),onclick:()=>{state.month=monthShift(month,1);draw();}},'›')),
    h('div',{class:'record-calendar'},Array.from('一二三四五六日',d=>h('span',{class:'fine record-weekday'},d)),cells),
    h('div',{class:'row between'},h('p',{class:'fine'},h('span',{class:'calendar-legend'}),' 有健康紀錄'),h('button',{class:'btn ghost calendar-today',type:'button',onclick:()=>{state.date=today;state.month=monthOf(today);draw();}},'回到今天')));
}
export function dailyCard(state,draw) {
  const d=state.date, data=dayHealth(d), v=data.v;
  const bed=h('input',{type:'time',value:v.bed,'aria-label':'前一晚入睡時間'});
  const wake=h('input',{type:'time',value:v.wake,'aria-label':'當天起床時間'});
  const duration=h('p',{class:'fine',role:'status'},'');
  const updateDuration=()=>{const val=sleepHours(bed.value,wake.value); duration.textContent=val==null?'兩個時間都填寫時才會估計睡眠長度。':'睡眠時段約 '+formatMetric(val,1)+' 小時（不含夜間清醒的扣除）';};
  bed.addEventListener('input',updateDuration);wake.addEventListener('input',updateDuration);updateDuration();
  const quality=optionSelect('睡眠品質',SLEEP_QUALITY,v.sleepQuality);
  const mood=optionSelect('今日心情',MOODS,v.mood);
  const energy=optionSelect('今日精神',ENERGY,v.energy);
  const meals=optionSelect('用餐規律',MEAL_RHYTHM,v.mealRhythm);
  const water=h('input',{type:'number',inputmode:'numeric',min:0,step:1,value:v.waterMl??'',placeholder:'毫升（選填）','aria-label':'飲水量（毫升）'});
  const note=h('textarea',{rows:3,maxlength:240,placeholder:'例如：今天課業比較忙、和朋友去散步','aria-label':'今日備註'},v.note);
  const rest=h('input',{type:'checkbox',checked:v.restDay && !data.workouts.length,disabled:!!data.workouts.length,'aria-label':'今天沒有運動，安排休息'});
  const save=h('button',{type:'submit',class:'btn block'},'儲存每日紀錄');
  const form=h('form',{class:'health-form',onsubmit:e=>{
    e.preventDefault();
    const result=saveDailyHealth(d,{bed:bed.value,wake:wake.value,sleepQuality:quality.value,mood:mood.value,energy:energy.value,mealRhythm:meals.value,waterMl:water.value,restDay:rest.checked,note:note.value});
    if(!result.ok) return toast(result.reason);
    toast('已儲存 '+short(d)+' 的健康紀錄');draw();
  }},
    h('div',{class:'health-section'},h('h3',{},'🌙 睡眠與作息'),h('div',{class:'grid2'},field('前一晚入睡',bed),field('當天起床',wake)),duration,field('睡眠品質',quality)),
    h('div',{class:'health-section'},h('h3',{},'🍱 飲食與飲水'),h('div',{class:'grid2'},field('用餐規律',meals),field('飲水量（毫升）',water))),
    h('div',{class:'health-section'},h('h3',{},'😊 今日感受'),h('div',{class:'grid2'},field('心情',mood),field('精神狀態',energy)),
      h('label',{class:'health-rest'},rest,'今天沒有運動，安排休息'),field('備註（選填，僅本機）',note)),
    h('p',{class:'fine'},'全部選填，沒填的項目不會當作 0。備註不會傳送給 AI；紀錄不另給分或扣分。'),save);
  return h('section',{class:'card'},h('div',{class:'row between'},h('h2',{},d===todayKey()?'📝 今日健康紀錄':'📝 歷史健康紀錄'),h('span',{class:'small muted'},data.hasRecord?'有紀錄':'未記錄')),
    h('p',{class:'small muted'},titleDate(d)),form);
}
export function linkedRecordsCard(state) {
  const d=state.date, data=dayHealth(d);
  const go=route=>{setViewDate(d);location.hash='#'+route;};
  const exercises=data.workouts.map(w=>h('li',{class:'health-list-row'},h('div',{},h('strong',{},workoutLabel(w,byId)),h('div',{class:'fine'},(w.time||'')+(w.sensor?'　感測器':'　手動紀錄')))));
  const foods=data.meals.map(m=>h('li',{class:'health-list-row'},h('strong',{},m.name||'餐點'),h('span',{class:'fine'},m.time||'')));
  return h('section',{class:'card'},h('h2',{},'🔗 飲食與運動紀錄'),
    h('p',{class:'fine'},'自動整合飲食、運動頁同一天的資料，無需再輸入一次。'),
    h('div',{class:'health-stats'},stat('活動時間',formatMetric(data.minutes),'分鐘',data.estimated?'含次數換算估計':''),stat('跳繩次數',formatMetric(data.rope),'下',data.ropeSessions?'感測器 '+data.sensorRope+' 下':'')),
    h('div',{class:'health-section'},h('div',{class:'row between'},h('h3',{},'💪 運動明細'),h('button',{type:'button',class:'btn ghost',onclick:()=>go('exercise')},'新增／修改')),
      exercises.length?h('ul',{class:'health-list'},exercises):h('p',{class:'fine'},data.minutes===0?'已記錄休息日':'尚無運動紀錄')),
    h('div',{class:'health-section'},h('div',{class:'row between'},h('h3',{},'🍱 飲食明細'),h('button',{type:'button',class:'btn ghost',onclick:()=>go('food')},'新增／修改')),
      foods.length?h('ul',{class:'health-list'},foods):h('p',{class:'fine'},'尚無飲食紀錄')));
}
function compareText(c,p,key) {
  const m=METRICS[key]; if(c[key]==null) return '本週尚無資料';
  if(p[key]==null) return '上週同期未填';
  const delta=c[key]-p[key];
  if(c[m.samples]!==p[m.samples]) return '上週同期 '+formatMetric(p[key],m.digits)+' '+m.unit+'（'+p[m.samples]+' 天）';
  return '較上週同期 '+(delta>0?'+':'')+formatMetric(delta,m.digits)+' '+m.unit;
}
export function weeklyReportCard() {
  const {current:c,previous:p}=weekHealth();
  const one=(key)=>{const m=METRICS[key];return stat(m.label,formatMetric(c[key],m.digits),m.unit,(c[key]!=null?c[m.samples]+' 天有資料 · ':'')+compareText(c,p,key));};
  return h('section',{class:'card health-report'},h('h2',{},'📊 每週健康回顧'),
    h('p',{class:'small muted'},short(c.start)+' – '+short(c.end)+' · '+c.recorded+'/'+c.days+' 天有紀錄'),
    h('div',{class:'health-stats'},one('sleep'),one('minutes'),one('rope'),one('water'),one('mealRegular'),stat('餐點紀錄',String(c.foodLogged),'天','依飲食頁實際紀錄')),
    h('p',{class:'fine'},'比較上週相同經過天數；有紀錄的天數可能不同。運動時間可能含估算。這些數字不評分。'),
    h('div',{class:'health-section'},h('h3',{},'💚 心情與休息回顧'),c.moodDays?h('div',{class:'health-moods'},Object.entries(c.moodCounts).filter(([,n])=>n).map(([k,n])=>h('span',{},MOODS[k]+' '+n+' 天'))):h('p',{class:'fine'},'尚未記錄心情。'),
      c.sleepQualityDays?h('p',{class:'small'},'睡得不太好的日子：'+c.poorSleep+'/'+c.sleepQualityDays+' 天'):'',
      c.energyDays?h('p',{class:'small'},'精神比較疲倦：'+c.lowEnergy+'/'+c.energyDays+' 天'):''));
}
export function trendsCard(state,draw) {
  const groups=trendHealth(state.days), m=METRICS[state.metric];
  const values=groups.map(g=>g[state.metric]), max=Math.max(1,...values.filter(x=>x!=null));
  return h('section',{class:'card'},h('h2',{},'📈 長期健康趨勢'),
    h('div',{class:'record-tabs','aria-label':'趨勢時間範圍'},[[7,'近一週'],[30,'近一月'],[90,'近三月']].map(([v,l])=>h('button',{type:'button',class:state.days===v?'active':'','aria-pressed':String(state.days===v),onclick:()=>{state.days=v;draw();}},l))),
    h('div',{class:'trend-select'},field('查看項目',h('select',{'aria-label':'趨勢項目',onchange:e=>{state.metric=e.target.value;draw();}},Object.entries(METRICS).map(([k,v])=>h('option',{value:k,selected:k===state.metric},v.label))))),
    h('p',{class:'fine'},state.days===7?'每一天':state.days===30?'每 5 天彙整':'每 10 天彙整','・',m.label+'（'+m.unit+'）'),
    values.every(v=>v==null)?h('div',{class:'health-empty'},'這段時間還沒有此項資料，開始記錄後就能查看趨勢。'):'',
    h('div',{class:'health-chart',role:'img','aria-label':m.label+' '+groups.map(g=>short(g.start)+' '+formatMetric(g[state.metric],m.digits)).join('、')},
      groups.map(g=>{const val=g[state.metric];return h('div',{class:'health-chart-row'},h('span',{class:'health-chart-label'},g.start===g.end?short(g.start):short(g.start)+'–'+short(g.end)),h('div',{class:'health-chart-track'},val==null?'':h('div',{class:'health-chart-bar',style:{width:(val/max*100)+'%'}})),h('span',{class:'health-chart-value'},formatMetric(val,m.digits)),h('span',{class:'health-chart-count'},g[m.samples]+'天'));})),
    h('p',{class:'fine'},'— 代表沒有資料。每個區間標示實際紀錄天數；平均值只計已填日期，總量只計已記錄數值。運動時間可能含估算。'));
}
