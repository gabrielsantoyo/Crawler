const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');

function boot(saved){
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),ids=new Map(),nav=[],pages=[],inv=[],progress=[];
  class Element{
    constructor(id=''){this.id=id;this.children=[];this.style={setProperty(){}};this.dataset={};this.classList={toggle(){},add(){}};this.clientHeight=180;this.clientWidth=400;this.textContent='';this.hidden=false;}
    append(...nodes){this.children.push(...nodes);}
    replaceChildren(...nodes){this.children=nodes;}
    setAttribute(k,v){this[k]=v;}
    get options(){return this.children;}
    querySelector(){return this.panel||(this.panel=new Element());}
  }
  for(const m of html.matchAll(/\bid="([^"]+)"/g))ids.set(m[1],new Element(m[1]));
  for(const name of ['dungeon','skills','spells','inventory','quests','shop','upgrades','progress'])pages.push(ids.get(name));
  for(const m of html.matchAll(/data-page="([^"]+)"/g)){const e=new Element();e.dataset.page=m[1];nav.push(e);}
  for(const m of html.matchAll(/data-inv="([^"]+)"/g)){const e=new Element();e.dataset.inv=m[1];inv.push(e);}
  for(const m of html.matchAll(/data-progress="([^"]+)"/g)){const e=new Element();e.dataset.progress=m[1];progress.push(e);}
  const document={
    hidden:false,getElementById(id){assert.ok(ids.has(id),'Missing '+id);return ids.get(id);},
    createElement(){return new Element();},createTextNode(text){return {textContent:text};},
    querySelectorAll(sel){return ({'.page':pages,'[data-page]':nav,'[data-inv]':inv,'[data-progress]':progress,'.list':[]})[sel]||[];},
    addEventListener(){}
  };
  let now=1000000,tick;
  class FakeDate extends Date{static now(){return now;}}
  const storage=new Map();if(saved)storage.set('crawler-idle-prototype-v1',JSON.stringify(saved));
  const window={addEventListener(){}};
  const context=vm.createContext({window,document,Date:FakeDate,navigator:{},location:{protocol:'file:'},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    getComputedStyle:()=>({getPropertyValue:k=>k==='--row-h'?'52px':'6px'}),
    requestAnimationFrame:fn=>fn(),setInterval:fn=>{tick=fn;},console});
  for(const f of ['js/data.js','js/simulation.js','js/game.js']){
    vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),context,{filename:f});
    if(f==='js/data.js')window.CrawlerData=context.CrawlerData;
    if(f==='js/simulation.js')window.CrawlerSim=context.CrawlerSim;
  }
  return {ids,nav,inv,progress,storage,document,step(ms){now+=ms;tick();},
    state(){return JSON.parse(storage.get('crawler-idle-prototype-v1'));}};
}

test('interface starts paused and keeps Shop separate from Inventory',()=>{
  const ui=boot();
  assert.equal(ui.state().activity.type,'idle');
  ui.step(5000);assert.equal(ui.state().activity.type,'idle');
  ui.nav.find(b=>b.dataset.page==='shop').onclick();
  assert.ok(ui.ids.get('shopList').children.length>0);
  ui.nav.find(b=>b.dataset.page==='inventory').onclick();
  assert.ok(ui.ids.get('invList').children.length>0);
  ui.nav.find(b=>b.dataset.page==='skills').onclick();
  assert.ok(ui.ids.get('skillList').children.length>0);
  ui.nav.find(b=>b.dataset.page==='progress').onclick();
  assert.ok(ui.ids.get('progressList').children.length>0);
  ui.nav.find(b=>b.dataset.page==='dungeon').onclick();
  ui.ids.get('fightBtn').onclick();assert.equal(ui.state().activity.type,'combat');
  ui.ids.get('globalPause').onclick();assert.equal(ui.state().activity.type,'idle');
});

test('returning game resumes only the saved activity and shows recap',()=>{
  const sim=require('../js/simulation.js'),s=sim.fresh(8);
  sim.startSkill(s,'mine0');s.savedAt=1000000-120000;
  const ui=boot(s);
  assert.equal(ui.state().activity.type,'skill');
  assert.ok(ui.state().bag.some(e=>e.id==='f0_ore'));
  assert.equal(ui.state().lastRecap.seconds,120);
  assert.equal(ui.ids.get('recapBtn').hidden,false);
});

test('shop purchases, inventory details and training controls work',()=>{
  const ui=boot(),open=name=>ui.nav.find(b=>b.dataset.page===name).onclick();
  open('shop');
  ui.ids.get('shopList').children[0].children[1].onclick();
  assert.ok(ui.state().gold<60);
  open('inventory');
  ui.ids.get('invList').children[0].onclick();
  assert.equal(ui.ids.get('itemDetail').hidden,false);
  open('skills');
  ui.ids.get('skillList').children[0].children[1].onclick();
  assert.equal(ui.state().activity.type,'skill');
  ui.ids.get('globalPause').onclick();
  assert.equal(ui.state().activity.type,'idle');
});

test('map markers select an encounter without starting combat',()=>{
  const ui=boot(),markers=ui.ids.get('mapMarkers').children;
  assert.equal(markers.length,5);
  markers[1].onclick();assert.equal(ui.state().activity.type,'idle');
  assert.equal(ui.ids.get('enemyPortrait').src,'assets/monsters/bone_watcher.webp');
  assert.equal(ui.ids.get('encounterLabel').textContent,'PREVIEW');
  ui.ids.get('mapFight').onclick();
  assert.equal(ui.state().activity.type,'combat');
  assert.equal(ui.state().target.room,1);
});

test('equipment shows every slot and quests can be claimed',()=>{
  const sim=require('../js/simulation.js'),saved=sim.fresh(11);saved.kills=5;
  const ui=boot(saved);
  ui.nav.find(b=>b.dataset.page==='inventory').onclick();
  ui.inv.find(b=>b.dataset.inv==='equipped').onclick();
  const board=ui.ids.get('equipmentBoard');
  assert.equal(board.hidden,false);
  assert.equal(board.children[0].children[1].children.length,4);
  assert.equal(board.children[1].children.length,10);
  ui.nav.find(b=>b.dataset.page==='quests').onclick();
  ui.ids.get('questList').children[0].children[1].onclick();
  assert.equal(ui.ids.get('questDetail').hidden,false);
  ui.ids.get('questDetail').children[4].children[1].onclick();
  assert.equal(ui.state().questClaims.first,true);
});

test('progress exposes achievements, journal, guide and persistent settings',()=>{
  const sim=require('../js/simulation.js'),saved=sim.fresh(19);saved.kills=1;
  const ui=boot(saved);
  ui.nav.find(b=>b.dataset.page==='progress').onclick();
  const tab=name=>ui.progress.find(b=>b.dataset.progress===name).onclick();
  tab('achievements');
  ui.ids.get('progressList').children[0].children[1].onclick();
  assert.equal(ui.state().achievementClaims.debut,true);
  tab('lore');
  ui.ids.get('progressList').children[0].children[1].onclick();
  assert.equal(ui.ids.get('progressDetail').hidden,false);
  ui.ids.get('progressDetail').children[2].onclick();
  tab('guide');
  ui.ids.get('progressList').children[0].children[1].onclick();
  assert.equal(ui.ids.get('progressDetail').hidden,false);
  tab('settings');
  ui.ids.get('progressList').children[0].children[1].onclick();
  assert.equal(ui.state().settings.tooltips,false);
});

test('spellbook supports manual and automatic casting',()=>{
  const ui=boot();
  ui.ids.get('fightBtn').onclick();
  ui.nav.find(b=>b.dataset.page==='spells').onclick();
  const cards=ui.ids.get('spellCards').children;
  assert.equal(cards.length,4);
  cards[0].children[3].children[0].onclick();
  assert.equal(ui.state().spellBuffs.bonus,8);
  cards[1].children[3].children[1].onclick();
  assert.deepEqual(ui.state().spellAuto,['ward']);
});
