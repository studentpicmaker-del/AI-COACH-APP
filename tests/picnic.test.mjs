import assert from 'node:assert/strict';
import {picnicGroups,picnicRound,picnicGame} from '../js/picnic.js';
import {mascotSVG} from '../js/mascot.js';
import * as food from '../js/pages/food.js';

for(let i=0;i<100;i++){
  const qs=picnicRound();
  assert.equal(qs.length,6);
  assert.equal(new Set(qs.map(q=>q.target)).size,6);
  for(const q of qs){
    assert.equal(q.choices.length,3);
    assert.equal(new Set(q.choices).size,3);
    assert.ok(q.choices.includes(q.target));
    assert.ok(q.why.length>10);
  }
}
for(const m of ['good','low','ok','great','think','cheer']){
  assert.match(mascotSVG(m),/小熊教練小健/);
  assert.doesNotMatch(mascotSVG(m),/undefined/);
}
class Element {
  constructor(tag,text=''){this.tag=tag;this.text=text;this.children=[];this.attrs={};this.classList={add(){}};this.style={};}
  get firstChild(){return this.children[0];}
  get textContent(){return this.text+this.children.map(c=>c.textContent??c).join('');}
  append(...c){this.children.push(...c);}
  replaceChildren(...c){this.children=c;}
  setAttribute(k,v){this.attrs[k]=v;if(k==='hidden')this.hidden=true;}
  addEventListener(k,v){this[k]=v;}
  focus(){}
  all(){return [this,...this.children.filter(x=>x instanceof Element).flatMap(x=>x.all())];}
  find(cls){return this.all().find(x=>x.className===cls);}
  button(label){return this.all().find(x=>x.tag==='button'&&x.textContent===label);}
}
globalThis.Node=Element;
globalThis.document={createElement:tag=>new Element(tag),createTextNode:t=>new Element('#text',t)};
globalThis.location={hash:'#food'};
let writes=0;
globalThis.localStorage={getItem:()=>null,setItem:()=>writes++};
const root=new Element('main');
await food.render(root);
assert.ok(root.find('meal-play').hidden);
root.button('野餐小遊戲').click();
const game=root.find('picnic card');
assert.ok(game);
assert.ok(root.find('meal-log').hidden);
for(let i=0;i<6;i++){
  const title=game.all().find(x=>x.tag==='h3').textContent;
  const target=picnicGroups.find(([,items])=>items.some(([,name])=>title.startsWith(name+' ')))[0];
  const choices=game.all().filter(x=>x.className==='picnic-choice');
  assert.equal(choices.length,3);
  const pick=choices.find(x=>(x.textContent===target)===(i%2===0));
  pick.click();pick.click();
  assert.ok(choices.every(x=>x.disabled));
  assert.ok(game.find('picnic-feedback').textContent.includes(i%2===0?'答對了':target));
  root.button('餐點紀錄').click();root.button('野餐小遊戲').click();
  assert.equal(root.find('picnic card'),game);
  game.find('btn block picnic-next').click();
}
assert.match(game.textContent,/答對 3 \/ 6/);
assert.equal(game.all().filter(x=>x.tag==='details').length,6);
game.button('再玩一輪').click();
assert.match(game.textContent,/第 1 題/);
assert.equal(writes,0);
food.leave();
console.log('Passed: six food groups, unique options, feedback, replay, no profile, switching food tabs, no saved data.');
