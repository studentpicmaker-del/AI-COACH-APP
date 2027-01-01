// 純前端教學遊戲。遊戲狀態只存在本頁，完全獨立於餐點、週目標與積分。
import { h } from './ui.js';
import { mascot } from './mascot.js?v=20270101-7';

const source = 'https://www.hpa.gov.tw/Pages/Detail.aspx?nodeid=543&pid=8382';
// 每類含「圖示、食物、解說」，同一類隨機選一個主角。
export const picnicGroups = [
  ['全穀雜糧類', [
    ['🍠','地瓜','地瓜和米飯、麵條是同一類。地瓜葉則是蔬菜，吃的部位不同，分類也會不同。'],
    ['🌽','玉米','玉米和馬鈴薯都屬於全穀雜糧類。下次在便當裡看到玉米，就知道它跟飯是同一組了。']
  ]],
  ['豆魚蛋肉類', [
    ['🫛','毛豆','毛豆雖然是綠色的，卻和黃豆、豆腐一樣屬於豆魚蛋肉類。顏色只能提供一點線索。'],
    ['🥚','雞蛋','雞蛋和魚、豆腐都屬於豆魚蛋肉類。早餐的水煮蛋和豆漿，其實是同一類的食物。']
  ]],
  ['蔬菜類', [
    ['🥦','青花菜','青花菜屬於蔬菜類。吃蔬菜也能吃到花，青花菜上密密麻麻的小點就是花蕾。'],
    ['🥬','地瓜葉','地瓜葉是蔬菜。長在地下的地瓜則和米飯一樣，屬於全穀雜糧類。']
  ]],
  ['乳品類', [
    ['🧀','起司','起司是牛奶等乳汁製成的乳品。鮮奶、優格和起司的模樣不同，卻是同一組。'],
    ['🥛','鮮奶','鮮奶是乳品。豆漿看起來也白白的，但原料是黃豆，屬於豆魚蛋肉類。']
  ]],
  ['水果類', [
    ['🍌','香蕉','香蕉是水果。挑選野餐點心時，可以想想還有哪些當季水果方便帶出門。'],
    ['🍎','蘋果','蘋果和香蕉都是水果。下次打開便當，試著找找看裡面有哪些不同種類的食物。']
  ]],
  ['油脂與堅果種子類', [
    ['🥜','花生仁','花生仁和杏仁果、腰果在飲食指南裡分在同一組。毛豆則是豆魚蛋肉類。'],
    ['🌻','葵花子','葵花子是向日葵的種子。它和芝麻、南瓜子都屬於油脂與堅果種子類。']
  ]]
];
function shuffle(items,random) {
  const copy=[...items];
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
export function picnicRound(random=Math.random) {
  const pick=items=>items[Math.floor(random()*items.length)];
  return shuffle(picnicGroups,random).map(([target,items])=>{
    const [emoji,name,why]=pick(items);
    const others=shuffle(picnicGroups.filter(([key])=>key!==target),random).slice(0,2);
    return {target,emoji,name,why,choices:shuffle([target,...others.map(([key])=>key)],random)};
  });
}
export function picnicGame() {
  const root=h('section',{class:'picnic card','aria-label':'小健的野餐籃'});
  const header=h('div',{class:'picnic-header'},mascot('cheer','picnic-bear'),
    h('div',{},h('h2',{},'小健的野餐籃'),h('p',{},'幫我把 6 樣食物分好類吧！')));
  const stage=h('div',{class:'picnic-stage'});
  const sourceLink=h('a',{class:'picnic-source',href:source,target:'_blank',rel:'noopener noreferrer'},'資料來源｜國民健康署・六大類食物 ↗');
  root.append(header,stage,sourceLink);
  let questions=picnicRound(), index=0, answers=[];
  function draw(moveFocus=false) {
    const done=index===questions.length;
    const tray=h('div',{class:'picnic-tray','aria-label':'已完成 '+index+' 題，共 '+questions.length+' 題'},
      questions.map((q,i)=>h('span',{class:i<index?'packed':i===index?'current':'','aria-hidden':'true'},i<index?q.emoji:i===index?'?':'·')));
    if(done){
      const title=h('h3',{tabindex:'-1'},'野餐籃裝好囉！');
      stage.replaceChildren(tray,title,
        h('p',{class:'picnic-result'},'答對 '+answers.filter(Boolean).length+' / '+questions.length+' 題，一起看看籃子裡有什麼。'),
        h('div',{class:'picnic-recap'},questions.map((q,i)=>h('details',{},
          h('summary',{},h('span',{},q.emoji+' '+q.name),h('span',{},q.target)),
          h('p',{},answers[i]?'答對了！':'再看一次就好。',q.why)))),
        h('button',{type:'button',class:'btn block',onclick:()=>{questions=picnicRound();index=0;answers=[];draw(true);}},'再玩一輪'));
      if(moveFocus) title.focus();
      return;
    }
    const q=questions[index];
    const title=h('h3',{tabindex:'-1'},q.name+' 屬於哪一類？');
    const message=h('div',{role:'status',class:'picnic-feedback'});
    const next=h('button',{type:'button',class:'btn block picnic-next',hidden:true,onclick:()=>{
      if(answers.length!==index+1)return;
      index++;draw(true);
    }},index+1===questions.length?'打開野餐籃':'下一題 →');
    const buttons=q.choices.map(label=>h('button',{type:'button',class:'picnic-choice',onclick:()=>{
      if(answers.length!==index)return;
      const correct=label===q.target;
      answers.push(correct);
      buttons.forEach((button,i)=>{
        button.disabled=true;
        if(q.choices[i]===q.target){button.classList.add('right');button.append(' ✓');}
        else if(q.choices[i]===label)button.classList.add('picked');
      });
      message.replaceChildren(h('strong',{},correct?'答對了！':'這題是「'+q.target+'」喔！'),h('p',{},q.why));
      next.hidden=false;
      next.focus({preventScroll:true});
      next.scrollIntoView?.({block:'nearest'});
    }},label));
    stage.replaceChildren(tray,h('div',{class:'picnic-plate','aria-hidden':'true'},q.emoji),
      h('p',{class:'picnic-count'},'第 '+(index+1)+' 題，共 '+questions.length+' 題'),title,
      h('div',{class:'picnic-choices'},buttons),message,next);
    if(moveFocus) title.focus();
  }
  draw();
  return root;
}
