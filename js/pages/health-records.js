// 健康紀錄介面：獨立於原本的每週目標／積分功能。
import { h, toast } from '../ui.js';
import { todayKey, getDay, setViewDate } from '../store.js';
import { byId } from '../sensor/exercises.js';
import { workoutLabel } from '../activities.js';
import { SLEEP_QUALITY, MOODS, ENERGY, MEAL_RHYTHM, sleepHours, saveDailyHealth, hasRecord, dayHealth, weekHealth, METRICS, formatMetric, trendHealth } from '../daily-health.js?v=20270101-6';

const short = d => d.slice(5).replace('-', '/');
const dateObj = d => new Date(d+'T12:00:00');
const keyOf = d => todayKey(d);
const titleDate = d => d.replaceAll('-','/')+'（'+'日一二三四五六'[dateObj(d).getDay()]+'）';
const monthOf = d => d.slice(0,7);
const monthShift = (m,n) => { const d=dateObj(m+'-01'); d.setMonth(d.getMonth()+n); return monthOf(keyOf(d)); };
const field = (title,control) => h('label',{class:'record-field'},h('span',{},title),control);
const optionSelect = (label,options,selected) => h('select',{'aria-label':label},h('option',{value:'',selected:!selected},'未填寫'),Object.entries(options).map(([v,l])=>h('option',{value:v,selected:v===selected},l)));
const stat = (label,value,unit,detail) => h('div',{class:'health-stat'},h('div',{class:'fine'},label),h('div',{class:'health-value'},value,h('span',{class:'small muted'},unit?' '+unit:'')),detail?h('div',{class:'fine'},detail):'');
// 主分頁只負責導覽，不再重複顯示目標與積分。
export function recordTabs(tab,change) {
  return h('div',{class:'record-nav-card'},
    h('nav',{class:'record-tabs primary-record-tabs','aria-label':'健康紀錄分頁'},[['daily','今日紀錄'],['weekly','本週回顧'],['history','歷史紀錄']].map(([id,label])=>h('button',{type:'button',class:tab===id?'active':'','aria-pressed':String(tab===id),onclick:()=>change(id)},label))));
}
export function historyTabs(section,change) {
  return h('nav',{class:'record-tabs history-record-tabs','aria-label':'歷史紀錄分類'},[['calendar','日曆'],['trend','趨勢圖'],['weeks','歷週回顧']].map(([id,label])=>h('button',{type:'button',class:section===id?'active':'','aria-pressed':String(section===id),onclick:()=>change(id)},label)));
}
export function calendarCard(state,draw,onSelect) {
  const month=state.month, today=todayKey(), first=dateObj(month+'-01');
  const offset=(first.getDay()+6)%7, last=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
  const cells=Array.from({length:offset},()=>h('span',{'aria-hidden':'true'}));
  for(let i=1;i<=last;i++) {
    const d=month+'-'+String(i).padStart(2,'0'), logged=hasRecord(getDay(d)), selected=state.date===d;
    cells.push(h('button',{type:'button',class:'record-date'+(logged?' logged':'')+(selected?' selected':'')+(d===today?' today':''),disabled:d>today,
      'aria-label':d+(logged?' 有健康紀錄':' 未記錄'), 'aria-pressed':String(selected),onclick:()=>onSelect(d)},h('span',{},String(i)),h('span',{class:'record-dot','aria-hidden':'true'})));
  }
  return h('section',{class:'card history-calendar'},
    h('h2',{},'健康日曆'),h('p',{class:'fine'},'選擇日期，即可查看或補記當天資料。'),
    h('div',{class:'row between calendar-head'},h('button',{class:'btn ghost',type:'button','aria-label':'上一個月',onclick:()=>{state.month=monthShift(month,-1);draw();}},'‹'),
      h('strong',{},month.slice(0,4)+' 年 '+Number(month.slice(5))+' 月'),
      h('button',{class:'btn ghost',type:'button','aria-label':'下一個月',disabled:month>=monthOf(today),onclick:()=>{state.month=monthShift(month,1);draw();}},'›')),
    h('div',{class:'record-calendar'},Array.from('一二三四五六日',d=>h('span',{class:'fine record-weekday'},d)),cells),
    h('div',{class:'row between'},h('p',{class:'fine'},h('span',{class:'calendar-legend'}),' 有健康紀錄'),h('button',{class:'btn ghost calendar-today',type:'button',onclick:()=>onSelect(today)},'回到今天')));
}
export function dailyCard(state,draw,actions) {
  const d=state.date, data=dayHealth(d), v=data.v, isToday=d===todayKey();
  const bed=h('input',{type:'time',value:v.bed,'aria-label':'前一晚入睡時間'});
  const wake=h('input',{type:'time',value:v.wake,'aria-label':'當天起床時間'});
  const duration=h('p',{class:'fine',role:'status'},'');
  const updateDuration=()=>{const val=sleepHours(bed.value,wake.value); duration.textContent=val==null?'填寫兩個時間即可估計睡眠時段。':'睡眠時段約 '+formatMetric(val,1)+' 小時（未扣除夜間清醒）';};
  bed.addEventListener('input',updateDuration);wake.addEventListener('input',updateDuration);updateDuration();
  const quality=optionSelect('睡眠品質',SLEEP_QUALITY,v.sleepQuality);
  const mood=optionSelect('今日心情',MOODS,v.mood);
  const energy=optionSelect('今日精神',ENERGY,v.energy);
  const meals=optionSelect('用餐規律',MEAL_RHYTHM,v.mealRhythm);
  const water=h('input',{type:'number',inputmode:'numeric',min:0,step:1,value:v.waterMl??'',placeholder:'毫升（選填）','aria-label':'飲水量（毫升）'});
  const note=h('textarea',{rows:3,maxlength:240,placeholder:'例如：今天課業比較忙、和朋友去散步','aria-label':'今日備註'},v.note);
  const rest=h('input',{type:'checkbox',checked:v.restDay && !data.workouts.length,disabled:!!data.workouts.length,'aria-label':'今天沒有運動，安排休息'});
  // 所有欄位保留於同一個表單，一次只展開一組；切換類別不會丟失輸入。
  const groups=[];
  function openGroup(key,scroll=false) {
    state.activeGroup=key;
    for(const group of groups) {
      const open=group.key===key;
      group.button.setAttribute('aria-expanded',String(open));
      group.panel.hidden=!open;
      group.arrow.textContent=open?'⌃':'⌄';
      if(open&&scroll) group.button.scrollIntoView?.({block:'nearest',behavior:'smooth'});
    }
  }
  function group(key,title,summary,content,next) {
    const sub=h('span',{class:'record-group-summary'},summary());
    const arrow=h('span',{class:'record-group-arrow','aria-hidden':'true'},'⌄');
    const button=h('button',{type:'button',class:'record-group-button','aria-expanded':'false','aria-controls':'record-panel-'+key,onclick:()=>openGroup(state.activeGroup===key?null:key)},
      h('span',{class:'record-group-label'},h('strong',{},title),sub),arrow);
    const panel=h('div',{class:'record-group-panel',id:'record-panel-'+key,hidden:true},content,
      next?h('button',{type:'button',class:'record-next',onclick:()=>openGroup(next,true)},'下一項 →'):'');
    groups.push({key,button,panel,arrow,sub,summary});
    return h('div',{class:'record-group'},button,panel);
  }
  const sleepGroup=group('sleep','🌙 睡眠與作息',()=>{
    const val=sleepHours(bed.value,wake.value);
    return [val!=null?formatMetric(val,1)+' 小時':(bed.value||wake.value?'已填時間':''),SLEEP_QUALITY[quality.value]].filter(Boolean).join('・')||'未填寫';
  },[h('div',{class:'grid2'},field('前一晚入睡',bed),field('當天起床',wake)),duration,field('睡眠品質',quality)],'meals');
  const mealsGroup=group('meals','🍱 飲食與飲水',()=>[MEAL_RHYTHM[meals.value],water.value!==''?water.value+' 毫升':''].filter(Boolean).join('・')||'未填寫',
    [h('div',{class:'grid2'},field('用餐規律',meals),field('飲水量（毫升）',water))],'mood');
  const moodGroup=group('mood','😊 心情與精神',()=>[MOODS[mood.value],ENERGY[energy.value]].filter(Boolean).join('・')||'未填寫',
    [h('div',{class:'grid2'},field('心情',mood),field('精神狀態',energy))],'other');
  const otherGroup=group('other','💚 休息與備註',()=>[rest.checked?'休息日':'',note.value.trim()?'已有備註':''].filter(Boolean).join('・')||'選填',
    [h('label',{class:'health-rest'},rest,'今天沒有運動，安排休息'),field('備註（僅本機）',note)],null);
  const filled=!!(v.bed||v.wake||v.sleepQuality||v.mealRhythm||v.waterMl!=null||v.mood||v.energy||v.restDay||v.note);
  if(state.activeGroup===undefined) state.activeGroup=filled?null:'sleep';
  openGroup(state.activeGroup);
  const status=h('span',{class:'record-status'+(filled?' saved':'')},filled?'已有生活紀錄':'尚未填寫');
  const form=h('form',{class:'health-form ordered-health-form',novalidate:true,onsubmit:e=>{
    e.preventDefault();
    if(water.validity?.badInput){openGroup('meals',true);return toast('請輸入有效的飲水量。');}
    const result=saveDailyHealth(d,{bed:bed.value,wake:wake.value,sleepQuality:quality.value,mood:mood.value,energy:energy.value,mealRhythm:meals.value,waterMl:water.value,restDay:rest.checked,note:note.value});
    if(!result.ok){if(result.reason.includes('飲水'))openGroup('meals',true);else if(result.reason.includes('時間'))openGroup('sleep',true);return toast(result.reason);}
    state.dirty=false;state.activeGroup=null;toast('已儲存 '+short(d)+' 的健康紀錄');draw();
  }},sleepGroup,mealsGroup,moodGroup,otherGroup,
    h('p',{class:'fine record-privacy-note'},'所有項目皆選填。備註不傳給 AI，生活紀錄也不影響積分。'),
    h('button',{type:'submit',class:'btn block'},'儲存每日紀錄'));
  const refresh=()=>{state.dirty=true;status.textContent='尚未儲存';status.className='record-status pending';groups.forEach(g=>{g.sub.textContent=g.summary();});};
  form.addEventListener('input',refresh);form.addEventListener('change',refresh);
  const dateActions=h('div',{class:'record-date-actions'},!isToday?h('button',{type:'button',class:'record-text-button',onclick:actions.today},'回到今天'):'',h('button',{type:'button',class:'record-text-button',onclick:actions.calendar},'查看日曆 ›'));
  return h('section',{class:'card daily-record-card'},h('div',{class:'row between record-date-head'},h('div',{},h('h2',{},isToday?'今日生活紀錄':'歷史生活紀錄'),h('p',{class:'small muted'},titleDate(d))),
    status),
    dateActions,h('p',{class:'fine daily-guide'},'點選想填寫的項目，填好後儲存。'),form);
}
export function linkedRecordsCard(state,canLeave) {
  const d=state.date, data=dayHealth(d);
  const go=route=>{if(!canLeave()) return;setViewDate(d);location.hash='#'+route;};
  const exercises=data.workouts.map(w=>h('li',{class:'health-list-row'},h('div',{},h('strong',{},workoutLabel(w,byId)),h('div',{class:'fine'},(w.time||'')+(w.sensor?'　感測器':'　手動紀錄')))));
  const foods=data.meals.map(m=>h('li',{class:'health-list-row'},h('strong',{},m.name||'餐點'),h('span',{class:'fine'},m.time||'')));
  return h('section',{class:'card linked-records-card'},h('h2',{},'同步紀錄'),
    h('p',{class:'fine'},'由飲食、運動頁自動帶入，不必重複輸入。'),
    h('div',{class:'health-stats'},stat('活動時間',formatMetric(data.minutes),'分鐘',data.estimated?'含估計':''),stat('跳繩次數',formatMetric(data.rope),'下',data.ropeSessions?'感測器 '+data.sensorRope+' 下':'')),
    h('div',{class:'record-link-row'},h('span',{},'運動 '+data.workouts.length+' 筆'),h('button',{type:'button',class:'record-text-button',onclick:()=>go('exercise')},'新增／修改 ›')),
    h('div',{class:'record-link-row'},h('span',{},'餐點 '+data.meals.length+' 筆'),h('button',{type:'button',class:'record-text-button',onclick:()=>go('food')},'新增／修改 ›')),
    h('details',{class:'record-details'},h('summary',{},'查看飲食與運動明細'),
      h('div',{class:'health-section'},h('h3',{},'運動'),exercises.length?h('ul',{class:'health-list'},exercises):h('p',{class:'fine'},data.minutes===0?'已記錄休息日':'尚無運動紀錄')),
      h('div',{class:'health-section'},h('h3',{},'飲食'),foods.length?h('ul',{class:'health-list'},foods):h('p',{class:'fine'},'尚無飲食紀錄'))));
}
function compareText(c,p,key) {
  const m=METRICS[key]; if(c[key]==null) return '本週尚無資料';
  if(p[key]==null) return '上週同期未填';
  const delta=c[key]-p[key];
  if(c[m.samples]!==p[m.samples]) return '上週同期 '+formatMetric(p[key],m.digits)+' '+m.unit+'（'+p[m.samples]+' 天）';
  return '較上週同期 '+(delta>0?'+':'')+formatMetric(delta,m.digits)+' '+m.unit;
}
export function weeklyReportCard(openDaily) {
  const {current:c,previous:p}=weekHealth();
  const one=(key)=>{
    const m=METRICS[key];
    return h('div',{class:'weekly-metric-row'},h('div',{class:'weekly-metric-label'},h('strong',{},m.label),h('span',{class:'fine'},(c[key]!=null?c[m.samples]+' 天有資料・':'')+compareText(c,p,key))),
      h('span',{class:'weekly-metric-value'},formatMetric(c[key],m.digits),h('small',{},' '+m.unit)));
  };
  return h('section',{class:'card health-report'},h('div',{class:'row between'},h('h2',{},'本週健康摘要'),h('span',{class:'record-status saved'},c.recorded+'/'+c.days+' 天')),
    h('p',{class:'fine'},short(c.start)+' – '+short(c.end)+'（截至今天）'),
    c.recorded ? [h('div',{class:'weekly-metric-list'},one('sleep'),one('minutes'),one('mealRegular')),
      h('details',{class:'record-details'},h('summary',{},'更多健康數據與心情'),
        one('rope'),one('water'),h('div',{class:'weekly-metric-row'},h('strong',{},'餐點紀錄'),h('span',{class:'weekly-metric-value'},String(c.foodLogged),h('small',{},' 天'))),
        h('div',{class:'health-section'},h('h3',{},'心情與休息'),
          c.moodDays?h('div',{class:'health-moods'},Object.entries(c.moodCounts).filter(([,n])=>n).map(([k,n])=>h('span',{},MOODS[k]+' '+n+' 天'))):h('p',{class:'fine'},'尚未記錄心情。'),
          c.sleepQualityDays?h('p',{class:'small'},'睡得不太好的日子：'+c.poorSleep+'/'+c.sleepQualityDays+' 天'):'',
          c.energyDays?h('p',{class:'small'},'精神比較疲倦：'+c.lowEnergy+'/'+c.energyDays+' 天'):''),
        h('p',{class:'fine'},'比較上週相同經過天數；紀錄天數可能不同。運動時間可能含估算，不作為評分依據。'))]
      : h('div',{class:'health-empty weekly-empty'},h('p',{},'這週還沒有每日健康資料。'),h('button',{type:'button',class:'record-text-button',onclick:openDaily},'前往今日紀錄 ›')));
}
export function trendsCard(state,draw) {
  const groups=trendHealth(state.days), m=METRICS[state.metric];
  const values=groups.map(g=>g[state.metric]), max=Math.max(1,...values.filter(x=>x!=null));
  return h('section',{class:'card'},h('h2',{},'長期健康趨勢'),
    h('div',{class:'record-tabs trend-range-tabs','aria-label':'趨勢時間範圍'},[[7,'近一週'],[30,'近一月'],[90,'近三月']].map(([v,l])=>h('button',{type:'button',class:state.days===v?'active':'','aria-pressed':String(state.days===v),onclick:()=>{state.days=v;draw();}},l))),
    h('div',{class:'trend-select'},field('查看項目',h('select',{'aria-label':'趨勢項目',onchange:e=>{state.metric=e.target.value;draw();}},Object.entries(METRICS).map(([k,v])=>h('option',{value:k,selected:k===state.metric},v.label))))),
    h('p',{class:'fine'},state.days===7?'每一天':state.days===30?'每 5 天彙整':'每 10 天彙整','・',m.label+'（'+m.unit+'）'),
    values.every(v=>v==null)?h('div',{class:'health-empty'},'這段時間還沒有此項資料，開始記錄後就能查看趨勢。'):'',
    h('div',{class:'health-chart',role:'img','aria-label':m.label+' '+groups.map(g=>short(g.start)+' '+formatMetric(g[state.metric],m.digits)).join('、')},
      groups.map(g=>{const val=g[state.metric];return h('div',{class:'health-chart-row'},h('span',{class:'health-chart-label'},g.start===g.end?short(g.start):short(g.start)+'–'+short(g.end)),h('div',{class:'health-chart-track'},val==null?'':h('div',{class:'health-chart-bar',style:{width:(val/max*100)+'%'}})),h('span',{class:'health-chart-value'},formatMetric(val,m.digits)),h('span',{class:'health-chart-count'},g[m.samples]+'天'));})),
    h('p',{class:'fine'},'— 代表沒有資料。每個區間標示實際紀錄天數；平均值只計已填日期，總量只計已記錄數值。運動時間可能含估算。'));
}
