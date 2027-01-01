import assert from 'node:assert/strict';
const data = new Map();
globalThis.localStorage = { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k), key: i => [...data.keys()][i], get length(){return data.size;} };
const s = await import('../js/store.js');
const w = await import('../js/weekly.js');
const {weekKey, weekDays, setWeeklyGoal, setHabitDay, saveWeeklyMeasurement, getWeek, getWeeks, lastMeasurement, redeemReward, setRewardName, weeklySummary, weeklyAdvice} = w;
assert.equal(weekKey('2027-01-01'),'2026-12-28');
assert.equal(weekKey('2027-01-03'),'2026-12-28');
assert.equal(weekKey('2027-01-04'),'2027-01-04');
assert.equal(weekDays('2026-12-28')[6],'2027-01-03');
s.setRewards({points:2, awarded:{'2026-12-20':true}, reward:{name:'家庭旅行',cost:10,custom:true}});
assert.equal(s.getRewards().points,2);
assert.equal(s.getRewards().reward.cost,5);
assert.equal(s.getRewards().reward.name,'家庭旅行');
assert.equal(setWeeklyGoal('lose',3,'2027-01-01').ok,false);
assert.equal(setWeeklyGoal('sleep',0,'2027-01-01').ok,false);
assert.equal(setWeeklyGoal('sleep',3,'2027-01-01').ok,true);
assert.equal(setHabitDay('2027-01-02',true,'2027-01-01').ok,false);
assert.equal(setHabitDay('2026-12-27',true,'2027-01-01').ok,false);
assert.equal(setHabitDay('2026-12-28',true,'2027-01-01').earned,false);
assert.equal(setWeeklyGoal('sleep',1,'2027-01-01').ok,false);
assert.equal(setHabitDay('2026-12-28',true,'2027-01-01').earned,false);
assert.equal(setHabitDay('2026-12-29',true,'2027-01-01').earned,false);
assert.equal(setHabitDay('2026-12-29',false,'2027-01-01').ok,true);
assert.equal(setHabitDay('2026-12-30',true,'2027-01-01').earned,false);
assert.equal(setHabitDay('2026-12-31',true,'2027-01-01').earned,true);
assert.equal(s.getRewards().points,3);
assert.equal(setHabitDay('2027-01-01',true,'2027-01-01').ok,false);
assert.equal(s.getRewards().points,3);
assert.equal(saveWeeklyMeasurement({heightCm:140,weightKg:38},'2027-01-01').ok,true);
assert.equal(saveWeeklyMeasurement({heightCm:140.2,weightKg:38.1},'2027-01-02').ok,true);
assert.equal(getWeek('2026-12-28').measurement.date,'2027-01-01');
assert.equal(getWeek('2026-12-28').measurement.heightCm,140.2);
assert.equal(Object.keys(getWeeks()).length,1);
assert.equal(saveWeeklyMeasurement({heightCm:'',weightKg:''},'2027-01-04').ok,false);
assert.equal(saveWeeklyMeasurement({heightCm:140.4,weightKg:''},'2027-01-04').ok,true);
assert.equal(lastMeasurement('2027-01-04').heightCm,140.2);
assert.equal(s.getRewards().points,3);
assert.equal(getWeek('2027-01-04').goal,null);
assert.equal(setWeeklyGoal('movement',1,'2027-01-04').ok,true);
assert.equal(setHabitDay('2027-01-04',true,'2027-01-04').earned,true);
assert.equal(s.getRewards().points,4);
assert.equal(redeemReward('家庭旅行'),false);
assert.equal(setWeeklyGoal('relax',1,'2027-01-11').ok,true);
assert.equal(setHabitDay('2027-01-11',true,'2027-01-11').earned,true);
assert.equal(s.getRewards().points,5);
assert.equal(setRewardName('看電影'),true);
assert.equal(redeemReward('家庭旅行'),false);
assert.equal(redeemReward('看電影'),true);
assert.equal(s.getRewards().points,0);
assert.equal(s.getRewards().redemptions.length,1);
assert.equal(redeemReward('看電影'),false);
assert.match(weeklySummary('2027-01-11'),/身高 140.4 公分，體重 未填/);
assert.match(weeklyAdvice('2027-01-11'),/已完成本週目標/);
assert.equal(s.getRewards().awarded['2026-12-20'],true);
console.log('Weekly goal tests passed: rollover, repeated check/correction, fixed redemption, legacy points, measurement and summary.');
// AI 不連外：攔截 API 請求，驗證週紀錄有加入 prompt。
const ai = await import('../js/ai/index.js');
s.setRewards({ points: 0, weeks: {} });
s.setProfile({name:'Test',age:30,sex:'M',heightCm:160,weightKg:55,goal:'keep',activity:'mid'});
setWeeklyGoal('sleep',1);
const today=s.todayKey();
setHabitDay(today,true);
saveWeeklyMeasurement({heightCm:160.3,weightKg:55});
ai.setConfig({provider:'claude',keys:{claude:'fake-test-key'}});
let payload;
globalThis.fetch=async (url, options) => {
  assert.equal(url,'https://api.anthropic.com/v1/messages');
  payload=JSON.parse(options.body);
  return {ok:true,status:200,json:async()=>({content:[{type:'text',text:'保持規律作息。'}]})};
};
assert.equal(await ai.chat([{role:'user',content:'本週目標建議'}],{includeWeekly:true}),'保持規律作息。');
assert.match(payload.system,/規律作息 1\/1 天/);
assert.match(payload.system,/身高 160.3 公分/);
assert.match(payload.system,/身高、體重變動不給分或扣分/);
console.log('Mocked AI integration passed.');

assert.doesNotMatch(ai.summary(),/每週健康紀錄/);
// Minimal DOM smoke checks catch missing imports and render-time exceptions.
class Element {
  constructor(tag, text='') { this.tagName=tag; this.children=[]; this.attrs={}; this.classList={add(){},remove(){},toggle(){}}; this.style={}; this.text=text; }
  addEventListener() {}
  setAttribute(k,v) { this.attrs[k]=String(v); if(k==='value') this._value=String(v); }
  get value() { return this._value ?? (this.tagName==='select' ? (this.children.find(x=>'selected' in x.attrs) || this.children[0])?.value ?? '' : ''); }
  set value(v) { this._value=String(v); }
  append(...children){this.children.push(...children); for(const c of children)if(c instanceof Element)c.parentElement=this;}
  replaceChildren(...children){this.children=[];this.append(...children);}
  get textContent(){return this.text+this.children.map(c=>c.textContent??String(c)).join('');}
  set textContent(v){this.children=[];this.text=String(v);}
}
globalThis.Node=Element;
globalThis.document={createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t),createTextNode:t=>new Element('#text',t),getElementById:()=>null};
const score=await import('../js/pages/score.js');
const body=await import('../js/pages/body.js');
s.setRewards({points:0,weeks:{}});
const root=new Element('main');
globalThis.location={hash:'#score?tab=weekly'};
score.render(root);
assert.match(root.textContent,/設定本週目標/);
score.leave();
globalThis.location.hash='#score';
score.render(root);
assert.match(root.textContent,/儲存每日紀錄/);
score.leave();
body.render(root);
assert.match(root.textContent,/我的生活習慣/);
assert.match(root.textContent,/每週身體觀察/);
assert.match(root.textContent,/儲存本週測量資料/);
console.log('Merged score/body DOM smoke tests passed.');
