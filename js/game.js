(function(){
  const sim=window.CrawlerSim,D=window.CrawlerData,KEY='crawler-idle-prototype-v1';
  const $=id=>document.getElementById(id);
  let state,storageOK=true,lastTick=Date.now(),lastSave=lastTick,page='dungeon',inv='bag',progressTab='campaign';
  let skill='mining',shop='supplies',detail=null,invFilter=null,questFilter='active',questDetail=null,journalEntry=null,pending='',lastTarget='',recapVisible=false;
  const pages={},signatures={},spellCards={};
  let displayedPortrait=null,displayedMonster='';
  try{
    const raw=JSON.parse(localStorage.getItem(KEY)||'null');
    state=sim.hydrate(raw);
    if(raw?.version===3&&raw.savedAt>0){
      const away=Math.max(0,Date.now()-raw.savedAt);
      if(away>=60_000){
        state.lastRecap={...sim.offline(state,away/1000),away:away/1000};recapVisible=true;
      }else sim.advance(state,away/1000);
    }
  }catch(e){state=sim.fresh();storageOK=false;}
  function save(){
    try{state.savedAt=Date.now();localStorage.setItem(KEY,JSON.stringify(state));lastSave=state.savedAt;}
    catch(e){storageOK=false;}
  }
  function text(id,v){const el=$(id);if(el.textContent!==String(v))el.textContent=v;}
  function list(id,signature,build){
    const key=JSON.stringify(signature);
    if(signatures[id]!==key){signatures[id]=key;$(id).replaceChildren(...build());}
  }
  function bar(id,v,max){$(id).style.width=(max?Math.max(0,Math.min(100,100*v/max)):0)+'%';}
  const title=s=>s[0].toUpperCase()+s.slice(1);
  const duration=t=>{t=Math.floor(t);return Math.floor(t/3600)+'h '+Math.floor(t%3600/60)+'m '+t%60+'s';};
  const targetKey=t=>[t.floor,t.room,t.kind].join(':');
  function change(fn){
    const result=fn();save();render();return result;
  }
  function show(name){
    hideTooltip();page=name;detail=null;questDetail=null;journalEntry=null;
    document.querySelectorAll('.page').forEach(p=>p.hidden=p.id!==name);
    document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('selected',b.dataset.page===name));
    render();requestAnimationFrame(()=>renderPage());
  }
  function makeButton(label,fn,disabled=false){
    const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.onclick=fn;return b;
  }
  function row(title,sub,label,action,disabled=false,itemId){
    const el=document.createElement('div');el.className='row';
    if(itemId){el.dataset.item=itemId;el.tabIndex=0;}
    const copy=document.createElement('div');copy.className='copy';
    const b=document.createElement('b'),small=document.createElement('small');b.textContent=title;small.textContent=sub;
    copy.append(b,small);el.append(copy);
    if(label)el.append(makeButton(label,action,disabled));return el;
  }
  function paginate(key,entries){
    const list=$(key+'List'),pager=$(key+'Pager');
    const css=getComputedStyle(document.documentElement),height=parseFloat(css.getPropertyValue('--row-h'))||52,gap=parseFloat(css.getPropertyValue('--gap'))||6;
    const size=Math.max(1,Math.floor((list.clientHeight+gap)/(height+gap)));
    const total=Math.max(1,Math.ceil(entries.length/size));
    pages[key]=Math.max(0,Math.min(total-1,pages[key]||0));
    const p=pages[key],slice=entries.slice(p*size,(p+1)*size);
    const sig=JSON.stringify([p,total,slice.map(e=>[e.title,e.sub,e.label,e.disabled,e.key,e.itemId])]);
    if(signatures[key]!==sig){
      signatures[key]=sig;
      list.replaceChildren(...(slice.length?slice.map(e=>row(e.title,e.sub,e.label,e.action,e.disabled,e.itemId)):[row('Nothing here yet','Choose another option or continue playing.')]));
      pager.replaceChildren(makeButton('‹ Prev',()=>{pages[key]--;renderPage();},p===0),
        document.createTextNode((p+1)+' / '+total),makeButton('Next ›',()=>{pages[key]++;renderPage();},p===total-1));
    }
  }
  function resetList(key){pages[key]=0;delete signatures[key];}
  function info(i){
    if(!i)return '';
    const parts=[i.rarity,i.slot];
    for(const k of ['attack','strength','defence'])if(i[k])parts.push('+'+i[k]+' '+k);
    if(i.speed)parts.push(i.speed.toFixed(1)+'s/hit');
    if(i.food)parts.push('Heals '+i.food+' HP');
    if(i.req)parts.push(title(i.req[0])+' '+i.req[1]);
    if(i.unique)parts.push(i.slot==='Main hand'?'Unique · +2 Strength effect':'Unique');
    if(i.chargeMax)parts.push('Charged: +'+i.chargeBonus+' Attack');
    return parts.filter(Boolean).join(' · ');
  }
  function updateTimer(prefix,left,interval,paused,respawn){
    bar(prefix+'Fill',1-left/interval,1);
    text(prefix+'Time',respawn?'—':Math.max(0,left).toFixed(1)+'s');
    text(prefix+'Speed',interval.toFixed(1)+'s'+(paused?' · paused':''));
    const t=$(prefix+'Timer');t.classList.toggle('paused',paused||respawn);
    t.setAttribute('aria-valuenow',String(Math.round(Math.max(0,Math.min(1,1-left/interval))*100)));
    t.setAttribute('aria-valuetext',respawn?'Waiting for respawn':left.toFixed(1)+' seconds remaining');
  }
  function roomOptions(){
    const signature=JSON.stringify([state.unlocked,state.progress.map(p=>[p.kills,p.tokens]),state.target]);
    if(signatures.rooms===signature)return;signatures.rooms=signature;
    const select=$('roomSelect'),options=[];
    for(const f of D.floors){
      const group=document.createElement('optgroup');group.label='Floor '+(f.id+1)+' · '+f.name;
      for(const [kind,r,name] of [...f.rooms.map((x,i)=>['room',i,x.name]),['boss',0,'Floor boss'],['mini',0,'Mini-boss']]){
        const o=document.createElement('option');o.value=[f.id,r,kind].join(':');
        const current=o.value===targetKey(state.target);
        o.disabled=f.id>state.unlocked||(kind==='boss'&&!sim.bossReady(state,f.id))||
          (kind==='mini'&&!state.progress[f.id].tokens&&!current);
        const defeats=state.progress[f.id].kills.reduce((a,b)=>a+b,0);
        o.textContent=name+(kind==='boss'?' · '+Math.min(defeats,sim.bossTarget(f.id))+'/'+sim.bossTarget(f.id):
          kind==='mini'?' · '+state.progress[f.id].tokens+' available':'')+(o.disabled?' · Locked':'');group.append(o);
      }
      options.push(group);
    }
    select.replaceChildren(...options);select.value=pending;
  }
  function openInventory(where,entry,slot){
    inv=where;invFilter=null;
    document.querySelectorAll('[data-inv]').forEach(b=>b.classList.toggle('selected',b.dataset.inv===where));
    resetList('inv');show('inventory');
    if(entry){detail={where,entry,slot};delete signatures.detail;renderPage();}
  }
  function slotShape(slot){
    if(slot?.startsWith('Ring'))return 'ring';
    return ({'Main hand':'main-hand',Offhand:'offhand',Helmet:'helmet',Chest:'chest',Legs:'legs',
      Gloves:'gloves',Boots:'boots',Amulet:'amulet'})[slot]||'item';
  }
  function iconFile(id,slot){
    const i=D.items[id];let shape=slotShape(i?.slot||slot);
    if(i&&!i.slot)shape=i.food?'food':id.endsWith('_ore')?'ore':id.endsWith('_fish')?'fish':id.endsWith('_bar')?'bar':'item';
    return 'assets/slots/'+shape+'.svg';
  }
  function tile(entry,where,slot){
    const button=document.createElement('button'),i=entry&&D.items[entry.id],src=entry||slot?iconFile(entry?.id,slot):null;
    button.className='icon-tile'+(entry?'':' empty');
    const label=i?i.name+(slot?' · '+slot:''):slot||'Empty backpack slot';
    button.setAttribute('aria-label',label);
    if(entry)button.dataset.item=entry.id;
    if(slot)button.dataset.slot=slot;
    if(entry?.charges!==undefined)button.dataset.charges=entry.charges;
    if(src){const image=document.createElement('img');image.src=src;image.alt='';button.append(image);}
    if(entry?.qty>1){const qty=document.createElement('span');qty.className='qty';qty.textContent=entry.qty;button.append(qty);}
    button.onclick=()=>{
      if(where==='equipped'&&slot&&!entry){openInventory('bag');invFilter=slot;renderPage();}
      else if(page==='inventory'&&entry){detail={where,entry,slot};delete signatures.detail;renderPage();}
      else if(where==='bag'||where==='storage'){
        openInventory(where,entry,slot);
      }else openInventory(where,entry,slot);
    };return button;
  }
  function dashboardPreviews(){
    const slots=D.slots.slice(0,8);
    list('equippedPreview',state.equipped,()=>slots.map(slot=>tile(state.equipped[slot],'equipped',slot)));
    list('bagPreview',state.bag.slice(0,12),()=>Array.from({length:12},(_,i)=>tile(state.bag[i],'bag')));
    const minute=Math.floor(state.elapsed/60);
    list('recentEvents',[state.log.slice(0,4),state.logTimes,minute],()=>state.log.slice(0,4).map((msg,i)=>{
      const row=document.createElement('div'),time=document.createElement('small'),line=document.createElement('span');
      const type=/unlock|floor|milestone/i.test(msg)?'unlock':/defeat|death|respawn/i.test(msg)?'combat':/gold|purchased|equipped/i.test(msg)?'loot':'';
      row.className='recent-event '+type;
      const ago=Math.max(0,Math.floor((state.elapsed-(state.logTimes?.[i]??state.elapsed))/60));
      time.textContent=ago?ago+'m ago':'Now';
      line.textContent=msg;row.append(time,line);return row;
    }));
  }
  function renderMap(){
    const [floor]=pending.split(':').map(Number),f=D.floors[floor]||D.floors[state.target.floor];
    text('floorLabel','FLOOR '+(f.id+1)+' · '+f.name.toUpperCase());text('mapFloor','Floor '+(f.id+1));$('mapFight').setAttribute('title','Fight the selected encounter');
    if(signatures.mapFloor!==f.id){signatures.mapFloor=f.id;window.CrawlerMap?.draw($('dungeonMap'),f.id);}
    const sig=JSON.stringify([f.id,pending,state.target,state.unlocked,state.progress[f.id]]);
    if(signatures.markers===sig)return;signatures.markers=sig;
    const points=window.CrawlerMap?.points||[{x:5,y:4},{x:16,y:4},{x:26,y:7},{x:23,y:15},{x:7,y:15}];
    const markers=[];
    for(let n=0;n<5;n++){
      const kind=n<3?'room':n===3?'boss':'mini',room=n<3?n:0,key=[f.id,room,kind].join(':');
      const name=n<3?f.rooms[n].name:D.monsters[n===3?f.boss:f.mini].name;
      const current=key===targetKey(state.target),b=document.createElement('button');
      b.className='map-marker '+kind+(current?' current':'')+(key===pending?' chosen':'');
      b.style.left=(points[n].x+.5)/32*100+'%';b.style.top=(points[n].y+.5)/20*100+'%';
      b.disabled=f.id>state.unlocked||(kind==='boss'&&!sim.bossReady(state,f.id))||
        (kind==='mini'&&!state.progress[f.id].tokens&&!current);
      b.title=name+(b.disabled?' · Locked':'');b.setAttribute('aria-label',b.title);
      if(current){const img=document.createElement('img');img.src='assets/crawler-portrait.webp';img.alt='';b.append(img);}
      else b.textContent=kind==='boss'?'♜':kind==='mini'?'✦':'☠';
      b.onclick=()=>{pending=key;$('roomSelect').value=key;renderBattle();};
      markers.push(b);
    }
    $('mapMarkers').replaceChildren(...markers);
    const [,r,k]=pending.split(':');
    text('mapSelection',k==='room'?f.rooms[+r].name:k==='boss'?D.monsters[f.boss].name:D.monsters[f.mini].name);
  }
  function renderBattle(){
    const key=targetKey(state.target);
    if(lastTarget!==key){lastTarget=key;pending=key;delete signatures.rooms;}
    roomOptions();
    const f=D.floors[state.target.floor],m=sim.monster(state),resp=state.timers.respawn>0;
    text('roomTitle',state.target.kind==='room'?f.rooms[state.target.room].name:m.name);
    text('activity',state.activity.type==='skill'?title(D.recipes[state.activity.recipe].skill).toUpperCase():state.activity.type.toUpperCase());
    const status=state.activity.type==='skill'?'Training '+D.recipes[state.activity.recipe].name:
      state.activity.type==='idle'?'Paused · choose an encounter or skill to begin.':
      resp?'Respawning in '+state.timers.respawn.toFixed(1)+'s · '+state.kills+' defeats':
      'Combat active · '+state.kills+' defeats · '+state.deaths+' deaths';
    const activeEffects=[];
    if(state.spellBuffs?.ward>0)activeEffects.push('Ward '+Math.ceil(state.spellBuffs.ward)+'s');
    if(state.spellBuffs?.bonus>0)activeEffects.push('Next hit +'+state.spellBuffs.bonus);
    text('combatStatus',status+(activeEffects.length?' · '+activeEffects.join(' · '):''));
    text('hpText',Math.ceil(state.hp)+' / '+sim.maxHp(state));bar('hpBar',state.hp,sim.maxHp(state));
    const stats=sim.stats(state);
    text('attackValue',stats.attack);text('strengthValue',stats.strength);text('defenceValue',stats.defence);
    const level=Math.floor(['attack','strength','defence','hitpoints'].reduce((n,k)=>n+state.skills[k].level,0)/4);
    text('combatLevel','Combat level '+level);
    text('mpText',Math.floor(state.mp)+' / '+sim.MAX_MP);bar('mpBar',state.mp,sim.MAX_MP);
    const [pf,pr,pk]=pending.split(':'),selectedFloor=D.floors[+pf];
    const preview=pending!==key&&selectedFloor&&['room','boss','mini'].includes(pk);
    const shown=preview?D.monsters[pk==='boss'?selectedFloor.boss:pk==='mini'?selectedFloor.mini:selectedFloor.rooms[+pr]?.monster]||m:m;
    const enemyHp=preview?shown.hp:state.enemyHp,enemyMp=preview?shown.mp:state.enemyMp;
    text('enemyName',shown.name);text('encounterLabel',preview?'PREVIEW':'ENCOUNTER');
    $('enemyArt').setAttribute('href','#'+shown.art);
    displayedMonster=shown.name;
    if(displayedPortrait!==shown.portrait){
      displayedPortrait=shown.portrait;
      if(displayedPortrait)$('enemyPortrait').src=displayedPortrait;
    }
    $('enemyPortraitButton').hidden=!shown.portrait;$('enemyFallback').style.display=shown.portrait?'none':'';
    $('enemyPortraitButton').setAttribute('aria-label','Enlarge portrait of '+shown.name);
    text('enemyText',enemyHp+' / '+shown.hp);bar('enemyBar',enemyHp,shown.hp);
    text('enemyMpText',enemyMp+' / '+shown.mp);bar('enemyMpBar',enemyMp,shown.mp);
    const paused=state.activity.type!=='combat';
    updateTimer('player',state.timers.player,sim.speed(state),paused,resp);
    updateTimer('enemy',preview?shown.interval:state.timers.enemy,shown.interval,paused||!!preview,resp&&!preview);
    $('styleSelect').value=state.style;
    renderMap();dashboardPreviews();
  }
  function spellPage(){
    text('spellMana',Math.floor(state.mp)+' / '+sim.MAX_MP+' MP');bar('spellManaBar',state.mp,sim.MAX_MP);
    const effects=[];
    if(state.spellBuffs?.ward>0)effects.push('Arcane Ward · '+state.spellBuffs.ward.toFixed(1)+'s');
    if(state.spellBuffs?.bonus>0)effects.push('Next hit · +'+state.spellBuffs.bonus+' damage');
    text('spellEffects',effects.length?'Active effects · '+effects.join(' · '):'No active spell effects');
    if(!Object.keys(spellCards).length){
      const cards=Object.entries(D.spells).map(([id,spell])=>{
        const card=document.createElement('article'),h=document.createElement('h2'),cost=document.createElement('small');
        const desc=document.createElement('p'),actions=document.createElement('div');
        card.className='spell-card';actions.className='spell-actions';
        h.textContent=spell.name;cost.textContent=spell.cost+' MP';desc.textContent=spell.description;
        const cast=makeButton('Cast',()=>change(()=>sim.castSpell(state,id)));
        const auto=makeButton('Auto',()=>change(()=>sim.toggleAutoSpell(state,id)));
        actions.append(cast,auto);card.append(h,cost,desc,actions);spellCards[id]={cast,auto};return card;
      });
      $('spellCards').replaceChildren(...cards);
    }
    for(const [id,{cast,auto}] of Object.entries(spellCards)){
      cast.disabled=!sim.canCast(state,id);
      const enabled=state.spellAuto.includes(id);
      auto.textContent='Auto '+(enabled?'On':'Off');auto.setAttribute('aria-pressed',String(enabled));
      auto.classList.toggle('selected',enabled);
    }
  }
  function skillPage(){
    const combat=D.styles && ['attack','strength','defence','hitpoints'].includes(skill);
    const k=state.skills[skill];
    const activeRecipe=state.activity.type==='skill'?D.recipes[state.activity.recipe]:null;
    const work=activeRecipe&&activeRecipe.skill===skill?
      ' · '+(state.work[activeRecipe.id]||0).toFixed(1)+' / '+sim.recipeTime(state,activeRecipe).toFixed(1)+'s':'';
    text('skillBadge','LEVEL '+k.level);text('skillInfo',Math.floor(k.xp)+' / '+sim.need(k.level)+' XP'+work+' · '+(combat?'Earned through combat.':'Select a recipe to train.'));
    let rows;
    if(combat)rows=[{title:title(skill)+' training',sub:'Choose a combat style in the dungeon.',label:'Dungeon',action:()=>show('dungeon')}];
    else rows=Object.values(D.recipes).filter(r=>r.skill===skill).map(r=>{
      const cost=Object.entries(r.input||{}).map(([id,n])=>n+' '+D.items[id].name).join(', ');
      const missing=Object.entries(r.input||{}).some(([id,n])=>sim.count(state.bag,id)<n);
      const locked=k.level<r.level,active=state.activity.type==='skill'&&state.activity.recipe===r.id;
      return {title:r.name,sub:'Lv '+r.level+' · '+sim.recipeTime(state,r).toFixed(1)+'s'+(cost?' · '+cost:''),
        label:active?'Active':locked?'Locked':'Train',disabled:locked||missing||active,key:r.id,itemId:r.output,
        action:()=>change(()=>sim.startSkill(state,r.id))};
    });
    paginate('skill',rows);
  }
  function inventoryPage(){
    const capacity=inv==='equipped'?Object.keys(state.equipped).length:state[inv].length;
    text('capacity',inv==='equipped'?capacity+' equipped':capacity+' / '+sim.capacity(state,inv)+' slots');
    if(detail){renderDetail();return;}
    $('itemDetail').hidden=true;
    const equipped=inv==='equipped';
    $('invList').hidden=equipped;$('invPager').hidden=equipped;$('equipmentBoard').hidden=!equipped;
    $('inventoryFilter').hidden=!invFilter||inv!=='bag';
    if(invFilter)text('filterText','Items for '+invFilter);
    if(equipped){equipmentBoard();return;}
    let entries=state[inv].map((entry,index)=>({entry,index}));
    if(invFilter&&inv==='bag')entries=entries.filter(({entry})=>{
      const slot=D.items[entry.id]?.slot;
      return slot===invFilter||(slot==='Ring'&&invFilter.startsWith('Ring '));
    });
    else while(entries.length<sim.capacity(state,inv))entries.push({entry:null,index:entries.length});
    paginateGrid(entries);
  }
  function equipmentBoard(){
    list('equipmentBoard',state.equipped,()=>{
      const core=document.createElement('div'),left=document.createElement('div'),right=document.createElement('div');
      core.className='paper-core';left.className='paper-side';right.className='paper-side';
      const figure=document.createElement('img');figure.src='assets/slots/person.svg';figure.alt='Equipment layout';figure.className='paper-person';
      const slotButton=slot=>{
        const b=tile(state.equipped[slot],'equipped',slot);b.classList.add('paper-slot');
        const label=document.createElement('span');label.className='slot-label';label.textContent=slot; b.append(label);return b;
      };
      for(const slot of ['Helmet','Chest','Legs','Gloves'])left.append(slotButton(slot));
      for(const slot of ['Main hand','Offhand','Boots','Amulet'])right.append(slotButton(slot));
      core.append(figure,left,right);
      const rings=document.createElement('div');rings.className='paper-rings';
      for(const slot of D.slots.filter(x=>x.startsWith('Ring ')))rings.append(slotButton(slot));
      return [core,rings];
    });
  }
  function paginateGrid(entries){
    const grid=$('invList'),pager=$('invPager'),width=grid.clientWidth||400,height=grid.clientHeight||180,gap=6;
    const cols=Math.max(1,Math.min(12,Math.floor((width+gap)/74)));
    const size=Math.min(96,Math.floor((width-gap*(cols-1))/cols));
    const rows=Math.max(1,Math.floor((height+gap)/(size+gap))),count=cols*rows;
    grid.style.setProperty('--grid-cols',cols);grid.style.setProperty('--tile-size',size+'px');
    const total=Math.max(1,Math.ceil(entries.length/count));
    pages.inv=Math.max(0,Math.min(total-1,pages.inv||0));const p=pages.inv,slice=entries.slice(p*count,(p+1)*count);
    const sig=JSON.stringify([p,total,cols,size,inv,slice.map(x=>x.entry)]);
    if(signatures.invGrid===sig)return;signatures.invGrid=sig;
    grid.replaceChildren(...slice.map(({entry})=>{
      const b=tile(entry,inv);if(!entry)b.classList.add('vacant');return b;
    }));
    if(!slice.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='No matching items in the backpack.';grid.append(empty);}
    pager.replaceChildren(makeButton('‹ Prev',()=>{pages.inv--;renderPage();},p===0),
      document.createTextNode((p+1)+' / '+total),makeButton('Next ›',()=>{pages.inv++;renderPage();},p===total-1));
  }
  function renderDetail(){
    const d=detail,collection=d.where==='equipped'?state.equipped:state[d.where];
    const index=d.where==='equipped'?d.slot:collection.indexOf(d.entry);
    if(index===-1||!d.entry){detail=null;inventoryPage();return;}
    const i=D.items[d.entry.id],panel=$('itemDetail');
    $('inventory').querySelector('.list-panel').hidden=true;panel.hidden=false;
    const sig=JSON.stringify([d.entry,d.where,d.slot,state.gold,state.foodId,state.upgrades,state.equipped,
      state.bag.length,state.storage.length,D.skills.map(k=>state.skills[k].level)]);
    if(signatures.detail===sig)return;
    signatures.detail=sig;
    panel.replaceChildren();
    const heading=document.createElement('h1');heading.textContent=i.name;
    const description=document.createElement('p');description.textContent=i.description;
    const stats=document.createElement('p');stats.textContent=info(i)+(i.chargeMax?' · '+d.entry.charges+'/'+i.chargeMax+' charges':'');
    const actions=document.createElement('div');actions.className='actions';
    const close=()=>{detail=null;$('inventory').querySelector('.list-panel').hidden=false;panel.hidden=true;renderPage();};
    const act=fn=>()=>{const ok=change(fn);if(ok!==false)close();else{message.textContent='Action unavailable. Check space, level or gold.';}};
    const message=document.createElement('p');
    actions.append(makeButton('Back',close));
    if(d.where==='bag'){
      if(i.slot){
        let slot=i.slot;
        if(slot==='Ring'){
          const select=document.createElement('select');
          for(const name of D.slots.filter(s=>s.startsWith('Ring '))){const o=document.createElement('option');o.value=name;o.textContent=name;select.append(o);}
          select.value=invFilter?.startsWith('Ring ')?invFilter:(D.slots.find(s=>s.startsWith('Ring ')&&!state.equipped[s])||'Ring 1');actions.append(select);
          actions.append(makeButton('Equip',act(()=>sim.equip(state,collection.indexOf(d.entry),select.value))));
        }else actions.append(makeButton('Equip',act(()=>sim.equip(state,collection.indexOf(d.entry),slot))));
      }
      if(i.food)actions.append(makeButton(state.foodId===i.id?'Selected food':'Use food',act(()=>{state.foodId=i.id;return true;})));
      actions.append(makeButton('Store',act(()=>sim.moveStack(state,'bag',collection.indexOf(d.entry)))));
      actions.append(makeButton('Sell stack',act(()=>sim.sell(state,collection.indexOf(d.entry)))));
      if(i.chargeMax)actions.append(makeButton('Recharge',act(()=>sim.recharge(state,collection.indexOf(d.entry))),d.entry.charges>=i.chargeMax));
    }else if(d.where==='storage')actions.append(makeButton('Withdraw',act(()=>sim.moveStack(state,'storage',collection.indexOf(d.entry)))));
    else actions.append(makeButton('Unequip',act(()=>sim.unequip(state,d.slot))));
    panel.append(heading,description,stats,actions,message);
  }
  function shopPage(){
    const options=[['supplies','Supplies'],['equipment','Equipment'],...D.sponsors.map(x=>[x.id,x.name])];
    if(!signatures.shopOptions){
      $('shopSelect').replaceChildren(...options.map(([id,name])=>{const o=document.createElement('option');o.value=id;o.textContent=name;return o;}));
      signatures.shopOptions=true;
    }
    for(const o of $('shopSelect').options){const sp=D.sponsors.find(x=>x.id===o.value);o.disabled=!!sp&&sp.floor>state.unlocked;}
    $('shopSelect').value=shop;
    const sp=D.sponsors.find(x=>x.id===shop);$('refreshShop').hidden=!sp;$('refreshShop').disabled=state.gold<25;
    text('shopInfo',sp?sp.description+' · Limited offers':'Stock expands as floors unlock.');
    let rows;
    if(sp)rows=sim.stock(state,sp.id).map((offer,index)=>({title:D.items[offer.id].name,sub:info(D.items[offer.id])+' · '+offer.price+' gold',
      label:offer.qty?'Buy':'Sold',disabled:!offer.qty||state.gold<offer.price,key:offer.id,itemId:offer.id,
      action:()=>change(()=>sim.buySponsor(state,sp.id,index))}));
    else rows=Object.values(D.items).filter(i=>{
      const floor=Number(i.id.match(/^f(\d+)_/)?.[1]);
      return i.price&&floor<=state.unlocked&&(shop==='supplies'?i.resource:!!i.slot);
    }).map(i=>({title:i.name,sub:info(i)+' · '+i.price+' gold',label:'Buy',disabled:state.gold<i.price,key:i.id,itemId:i.id,
      action:()=>change(()=>sim.buy(state,i.id))}));
    paginate('shop',rows);
  }
  function upgradesPage(){
    paginate('upgrade',Object.entries(D.upgrades).map(([id,u])=>{
      const rank=state.upgrades[id],cost=u.costs[rank];
      return {title:u.name+' · '+rank+'/'+u.costs.length,sub:u.description+(cost?' · '+cost+' gold':''),
        label:cost?'Buy':'Complete',disabled:!cost||state.gold<cost,key:id+':'+rank,action:()=>change(()=>sim.buyUpgrade(state,id))};
    }));
  }
  function questsPage(){
    const panel=$('quests').querySelector('.list-panel'),detailPanel=$('questDetail');
    panel.hidden=!!questDetail;detailPanel.hidden=!questDetail;
    const statuses=D.quests.map(q=>sim.questStatus(state,q.id));
    text('questBadge',statuses.filter(q=>q.ready).length+' READY');
    if(questDetail){
      const q=sim.questStatus(state,questDetail),sig=JSON.stringify(q);
      if(signatures.questDetail===sig)return;signatures.questDetail=sig;
      const h=document.createElement('h1'),desc=document.createElement('p'),progress=document.createElement('p');
      h.textContent=q.quest.name;desc.textContent=q.quest.description;
      progress.textContent=q.value+' / '+q.total+' · Reward '+q.quest.gold+' gold'+(q.locked?' · Locked':'');
      const track=document.createElement('div'),fill=document.createElement('i');track.className='track quest-track';
      fill.style.width=100*q.value/q.total+'%';track.append(fill);
      const actions=document.createElement('div');actions.className='actions';
      actions.append(makeButton('Back',()=>{questDetail=null;renderPage();}));
      actions.append(makeButton(q.claimed?'Claimed':'Claim reward',()=>change(()=>sim.claimQuest(state,q.quest.id)),!q.ready));
      detailPanel.replaceChildren(h,desc,progress,track,actions);return;
    }
    const filtered=statuses.filter(q=>questFilter==='all'||(questFilter==='ready'?q.ready:
      questFilter==='complete'?q.claimed:!q.claimed&&!q.locked));
    paginate('quest',filtered.map(q=>({
      title:q.quest.name,sub:q.value+' / '+q.total+' · '+q.quest.gold+' gold'+(q.claimed?' · Claimed':q.locked?' · Locked':q.ready?' · Ready':''),
      label:'View',key:q.quest.id,action:()=>{questDetail=q.quest.id;delete signatures.questDetail;renderPage();}
    })));
  }
  function progressPage(){
    let rows=[];
    $('progressList').hidden=journalEntry!==null;
    $('progressPager').hidden=journalEntry!==null;
    $('progressDetail').hidden=journalEntry===null;
    if(journalEntry!==null){
      const h=document.createElement('h2'),p=document.createElement('p');
      const entry=journalEntry<0?D.guide[-journalEntry-1]:{name:D.floors[journalEntry].name,text:D.lore[journalEntry]};
      h.textContent=entry.name;p.textContent=entry.text;
      $('progressDetail').replaceChildren(h,p,makeButton('Back',()=>{journalEntry=null;renderPage();}));return;
    }
    $('saveMessage').hidden=progressTab!=='saves'||!$('saveMessage').textContent;
    if(progressTab==='campaign')rows=D.floors.map(f=>{
      const p=state.progress[f.id],locked=f.id>state.unlocked;
      return {title:'Floor '+(f.id+1)+' · '+f.name,sub:locked?'Locked':p.kills.reduce((a,b)=>a+b,0)+' / '+sim.bossTarget(f.id)+' defeats · '+(p.boss?'Boss cleared':'Boss pending')+' · '+p.tokens+' challenges',
        label:locked?'Locked':'View',disabled:locked,key:f.id,action:()=>{pending=[f.id,0,'room'].join(':');$('roomSelect').value=pending;show('dungeon');}};
    });
    if(progressTab==='achievements')rows=D.achievements.map(a=>{
      const st=sim.achievementStatus(state,a.id);
      return {title:a.name,sub:a.description+' · '+st.value+'/'+st.total+' · '+a.gold+' gold',
        label:st.claimed?'Earned':st.ready?'Claim':'Locked',disabled:!st.ready,key:a.id,
        action:()=>change(()=>sim.claimAchievement(state,a.id))};
    });
    if(progressTab==='lore')rows=D.floors.map(f=>({title:'Floor '+(f.id+1)+' · '+f.name,
      sub:f.id<=state.unlocked?'Journal entry available':'Discover this floor to read the entry.',
      label:'Read',disabled:f.id>state.unlocked,key:f.id,action:()=>{journalEntry=f.id;renderPage();}}));
    if(progressTab==='guide')rows=D.guide.map((g,i)=>({title:g.name,sub:'Player guide',
      label:'Read',key:i,action:()=>{journalEntry=-i-1;renderPage();}}));
    if(progressTab==='settings')rows=[
      {title:'Item tooltips',sub:'Show item descriptions and stats on hover or keyboard focus.',
        label:state.settings.tooltips?'On':'Off',action:()=>change(()=>{state.settings.tooltips=!state.settings.tooltips;})},
      {title:'Reduce motion',sub:'Turn off interface transitions.',
        label:state.settings.reduceMotion?'On':'Off',action:()=>change(()=>{state.settings.reduceMotion=!state.settings.reduceMotion;})}
    ];
    if(progressTab==='broadcast')rows=[{title:'Live audience · '+Math.floor(state.viewers),sub:'Cap '+sim.viewerCap(state)+' · grows in combat and decays while training.'},
      ...D.floors.filter(f=>f.id<=state.unlocked).map(f=>({title:'Floor '+(f.id+1)+' · Milestones',sub:sim.thresholds(f.id).map((v,i)=>v+(state.progress[f.id].milestones[i]?' ✓':'')).join(' · ')+' viewers'})),
      ...state.log.map(msg=>({title:msg,sub:'Broadcast log'}))];
    if(progressTab==='recap'){
      const r=state.lastRecap;
      if(!r)rows=[{title:'No offline recap yet',sub:'Return after at least one minute away to see a summary.'}];
      else rows=[{title:'Time away · '+duration(r.away),sub:'Simulated '+duration(r.seconds)+' (24-hour cap)'},
        {title:r.kills+' defeats · '+r.deaths+' deaths',sub:r.gold+' gold · '+Math.round(r.viewerChange)+' viewers change'},
        ...Object.entries(r.xp).map(([k,n])=>({title:title(k)+' XP',sub:Math.floor(n)+' XP · '+(r.levels[k]||0)+' levels gained'})),
        ...Object.entries(r.items).map(([id,n])=>({title:D.items[id]?.name||id,sub:'Collected ×'+n})),
        ...Object.entries(r.discarded).map(([id,n])=>({title:D.items[id]?.name||id,sub:'Discarded ×'+n})),
        ...Object.entries(r.lost).map(([id,n])=>({title:D.items[id]?.name||id,sub:'Lost ×'+n})),
        ...r.unlocks.map(x=>({title:x,sub:'Unlocked'}))];
    }
    if(progressTab==='saves')rows=[
      {title:'Export save',sub:'Download a JSON backup of your progress.',label:'Export',action:exportSave},
      {title:'Import save',sub:'Restore a previously exported backup.',label:'Import',action:()=>$('importSave').click()},
      {title:'Reset game',sub:'Start a new paused game on this device.',label:'Reset',action:()=>{
        if(confirm('Reset this game? Export a backup first if you want to keep it.'))replaceState(sim.fresh(),'New game created.');
      }}
    ];
    paginate('progress',rows);
  }
  function replaceState(next,message){
    state=sim.hydrate(next);state.savedAt=Date.now();lastTick=Date.now();recapVisible=false;journalEntry=null;
    pending='';lastTarget='';detail=null;
    for(const k of Object.keys(signatures))delete signatures[k];
    $('saveMessage').textContent=message;save();render();
  }
  function exportSave(){
    save();
    const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download='crawler-save.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function validSave(s){
    return !!(s&&s.version===3&&s.skills&&D.skills.every(k=>Number.isFinite(s.skills[k]?.level)&&Number.isFinite(s.skills[k]?.xp))&&
      s.upgrades&&Object.keys(D.upgrades).every(k=>Number.isFinite(s.upgrades[k]))&&
      Number.isInteger(s.unlocked)&&s.unlocked>=0&&s.unlocked<5&&
      Array.isArray(s.progress)&&s.progress.length===5&&s.progress.every(p=>Array.isArray(p.kills)&&Array.isArray(p.milestones))&&
      s.target&&Number.isInteger(s.target.floor)&&s.target.floor>=0&&s.target.floor<5&&Number.isInteger(s.target.room)&&s.target.room>=0&&s.target.room<3&&
      ['room','boss','mini'].includes(s.target.kind)&&s.activity&&['idle','combat','skill'].includes(s.activity.type)&&
      (s.activity.type!=='skill'||D.recipes[s.activity.recipe])&&D.styles[s.style]&&
      Array.isArray(s.bag)&&Array.isArray(s.storage)&&[...s.bag,...s.storage].every(e=>D.items[e.id]&&Number.isFinite(e.qty)&&e.qty>0)&&
      s.equipped&&Object.values(s.equipped).every(e=>D.items[e.id])&&s.timers&&
      ['player','enemy','respawn'].every(k=>Number.isFinite(s.timers[k])&&s.timers[k]>=0)&&
      Number.isFinite(s.hp)&&Number.isFinite(s.mp)&&Number.isFinite(s.gold)&&s.work&&s.stock&&Array.isArray(s.log));
  }
  $('importSave').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      const next=JSON.parse(await file.text());
      if(!validSave(next))throw Error('Invalid save');
      if(confirm('Replace this game with the imported save?'))replaceState(next,'Save imported.');
    }catch(error){$('saveMessage').textContent='Could not read that Crawler save.';renderPage();}
    e.target.value='';
  };
  function renderPage(){
    if(page==='skills')skillPage();
    if(page==='spells')spellPage();
    if(page==='inventory'){
      $('inventory').querySelector('.list-panel').hidden=!!detail;
      if(!detail)$('itemDetail').hidden=true;
      inventoryPage();
    }
    if(page==='shop')shopPage();
    if(page==='upgrades')upgradesPage();
    if(page==='progress')progressPage();
    if(page==='quests')questsPage();
  }
  function render(){
    document.body?.classList.toggle('reduce-motion',state.settings.reduceMotion);
    if(!state.settings.tooltips&&tooltipTarget)hideTooltip();
    text('gold',state.gold.toLocaleString());text('viewers',Math.floor(state.viewers).toLocaleString());
    $('globalPause').hidden=state.activity.type==='idle';
    text('hostLine',storageOK?state.log[0]:'Saving is unavailable in this browser.');
    $('recapBtn').hidden=!recapVisible;
    const ready=D.quests.filter(q=>sim.questStatus(state,q.id)?.ready).length;
    $('questReady').hidden=!ready;text('questReady',ready);
    renderBattle();renderPage();
  }
  document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>show(b.dataset.page));
  document.querySelectorAll('[data-dash]').forEach(b=>b.onclick=()=>{
    $('dungeon').dataset.dashView=b.dataset.dash;
    document.querySelectorAll('[data-dash]').forEach(x=>x.classList.toggle('selected',x===b));
  });
  document.querySelectorAll('[data-open-inv]').forEach(b=>b.onclick=()=>openInventory(b.dataset.openInv));
  document.querySelectorAll('[data-open-progress]').forEach(b=>b.onclick=()=>{
    progressTab=b.dataset.openProgress;resetList('progress');
    document.querySelectorAll('[data-progress]').forEach(x=>x.classList.toggle('selected',x.dataset.progress===progressTab));
    show('progress');
  });
  $('roomSelect').onchange=e=>{pending=e.target.value;renderBattle();};
  const fightSelected=()=>change(()=>{const [f,r,k]=pending.split(':');return sim.selectCombat(state,+f,+r,k);});
  $('fightBtn').onclick=fightSelected;$('mapFight').onclick=fightSelected;
  $('pauseBtn').onclick=()=>change(()=>sim.pause(state));
  $('globalPause').onclick=()=>change(()=>sim.pause(state));
  $('enemyPortraitButton').onclick=()=>{
    if(!displayedPortrait)return;
    text('portraitTitle',displayedMonster);$('portraitLarge').src=displayedPortrait;
    $('portraitLarge').alt=displayedMonster+' portrait';$('portraitDialog').showModal();
  };
  $('styleSelect').onchange=e=>change(()=>{state.style=e.target.value;});
  $('skillSelect').replaceChildren(...D.skills.map(k=>{const o=document.createElement('option');o.value=k;o.textContent=title(k);return o;}));
  $('skillSelect').value=skill;$('skillSelect').onchange=e=>{skill=e.target.value;resetList('skill');renderPage();};
  document.querySelectorAll('[data-inv]').forEach(b=>b.onclick=()=>{
    inv=b.dataset.inv;detail=null;invFilter=null;document.querySelectorAll('[data-inv]').forEach(x=>x.classList.toggle('selected',x===b));
    resetList('inv');renderPage();
  });
  $('clearFilter').onclick=()=>{invFilter=null;pages.inv=0;delete signatures.invGrid;renderPage();};
  $('questFilter').onchange=e=>{questFilter=e.target.value;resetList('quest');renderPage();};
  $('shopSelect').onchange=e=>{shop=e.target.value;resetList('shop');renderPage();};
  $('refreshShop').onclick=()=>change(()=>sim.stock(state,shop,true));
  document.querySelectorAll('[data-progress]').forEach(b=>b.onclick=()=>{
    progressTab=b.dataset.progress;journalEntry=null;document.querySelectorAll('[data-progress]').forEach(x=>x.classList.toggle('selected',x===b));
    resetList('progress');renderPage();
  });
  $('recapBtn').onclick=()=>{
    recapVisible=false;progressTab='recap';document.querySelectorAll('[data-progress]').forEach(b=>b.classList.toggle('selected',b.dataset.progress==='recap'));
    resetList('progress');show('progress');
  };
  let tooltipTarget=null;
  function hideTooltip(){
    if(tooltipTarget)tooltipTarget.removeAttribute('aria-describedby');
    tooltipTarget=null;$('itemTooltip').hidden=true;
  }
  function placeTooltip(x,y){
    const tip=$('itemTooltip'),r=tip.getBoundingClientRect(),pad=8;
    tip.style.left=Math.max(pad,Math.min(window.innerWidth-r.width-pad,x+14))+'px';
    tip.style.top=Math.max(pad,Math.min(window.innerHeight-r.height-pad,y+14))+'px';
  }
  function showTooltip(target,x,y){
    if(!target||!state.settings.tooltips)return;
    const item=D.items[target.dataset.item],slot=target.dataset.slot;
    if(!item&&!slot)return;
    if(tooltipTarget!==target){
      hideTooltip();tooltipTarget=target;
      const tip=$('itemTooltip'),h=document.createElement('b'),sub=document.createElement('small'),p=document.createElement('p'),stats=document.createElement('p');
      h.textContent=item?item.name:slot+' · Empty';
      sub.textContent=item?(item.rarity||'Resource')+(slot?' · '+slot:(item.slot?' · '+item.slot:'')):'Equipment slot';
      p.textContent=item?item.description:'Choose this slot to find compatible equipment in your backpack.';
      stats.textContent=item?info(item)+(target.dataset.charges!==undefined?' · '+target.dataset.charges+'/'+item.chargeMax+' charges':''):'';
      tip.replaceChildren(h,sub,p,stats);target.setAttribute('aria-describedby','itemTooltip');tip.hidden=false;
    }
    placeTooltip(x,y);
  }
  document.addEventListener('pointerover',e=>{
    if(e.pointerType==='touch')return;
    const target=e.target.closest('[data-item], [data-slot]');
    if(target)showTooltip(target,e.clientX,e.clientY);
  });
  document.addEventListener('pointermove',e=>{if(tooltipTarget&&e.pointerType!=='touch')placeTooltip(e.clientX,e.clientY);});
  document.addEventListener('pointerout',e=>{
    if(tooltipTarget&&(!e.relatedTarget||!tooltipTarget.contains(e.relatedTarget)))hideTooltip();
  });
  document.addEventListener('focusin',e=>{
    const target=e.target.closest('[data-item], [data-slot]');
    if(target){const r=target.getBoundingClientRect();showTooltip(target,r.left,r.bottom);}
  });
  document.addEventListener('focusout',e=>{if(tooltipTarget&&!tooltipTarget.contains(e.relatedTarget))hideTooltip();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTooltip();});
  document.addEventListener('click',e=>{
    const target=e.target.closest('[data-item], [data-slot]');
    if(!target){hideTooltip();return;}
    if(e.pointerType==='touch'&&!e.target.closest('button')){
      const r=target.getBoundingClientRect();showTooltip(target,r.left,r.bottom);
    }
  });
  function resume(){
    const now=Date.now(),dt=Math.max(0,(now-lastTick)/1000);lastTick=now;
    if(dt>=60){state.lastRecap={...sim.offline(state,dt),away:dt};recapVisible=true;save();}
    else sim.advance(state,dt);
  }
  setInterval(()=>{
    if(document.hidden)return;
    resume();if(Date.now()-lastSave>=3000)save();render();
  },100);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){resume();save();}
    else{resume();save();render();}
  });
  window.addEventListener('pagehide',()=>{if(!document.hidden)resume();save();});
  if(typeof ResizeObserver!=='undefined'){
    const observer=new ResizeObserver(()=>renderPage());
    document.querySelectorAll('.list').forEach(el=>observer.observe(el));
  }
  render();save();
  if('serviceWorker' in navigator&&location.protocol!=='file:')window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(()=>{}));
})();
