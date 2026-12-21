/* Campaign simulation. UI and offline progress use the same event clock. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./data.js'));
  else root.CrawlerSim=factory(root.CrawlerData);
})(globalThis,function(D){
  const BAG=18,STORE=24,MAX_STACK=9999,MAX_OFFLINE=86400,MAX_MP=40;
  const clone=x=>JSON.parse(JSON.stringify(x));
  function roll(s,random){
    if(random)return random();
    let x=s.seed|0;x^=x<<13;x^=x>>>17;x^=x<<5;s.seed=x>>>0;return s.seed/4294967296;
  }
  function fresh(seed=Date.now()>>>0){
    const s={version:3,seed:seed||1234567,activity:{type:'idle'},target:{floor:0,room:0,kind:'room'},
      unlocked:0,progress:D.floors.map(()=>({kills:[0,0,0],boss:false,milestones:[false,false,false],tokens:0,miniKills:0})),
      hp:100,mp:MAX_MP,enemyHp:0,enemyMp:0,viewers:0,style:'Balanced',autoCast:false,
      spellAuto:[],spellBuffs:{ward:0,bonus:0},foodId:'f0_food',
      timers:{player:1.8,enemy:2.4,respawn:0},work:{},regen:0,gold:60,kills:0,deaths:0,
      skills:Object.fromEntries(D.skills.map(k=>[k,{level:1,xp:0}])),
      bag:[{id:'f0_food',qty:5}],storage:[],
      equipped:{'Main hand':{id:'f0_sword',qty:1},Offhand:{id:'f0_offhand',qty:1}},
      upgrades:Object.fromEntries(Object.keys(D.upgrades).map(k=>[k,0])),
      stock:{},questClaims:{},workCounts:{},achievementClaims:{},settings:{tooltips:true,reduceMotion:false},log:['Broadcast ready. Choose an activity when you are ready.'],logTimes:[0],elapsed:0,savedAt:0};
    resetEnemy(s);return s;
  }
  function hydrate(old){
    if(!old)return fresh();
    if(old.version===3){old.questClaims=old.questClaims||{};old.workCounts=old.workCounts||{};
      old.achievementClaims=old.achievementClaims||{};
      old.spellAuto=Array.isArray(old.spellAuto)?old.spellAuto:(old.autoCast?['spark']:[]);
      old.spellBuffs=old.spellBuffs||{ward:0,bonus:0};
      old.settings={tooltips:old.settings?.tooltips!==false,reduceMotion:old.settings?.reduceMotion===true};return old;}
    if(![1,2].includes(old.version))return fresh();
    const s=fresh(),aliases={sword:'f0_sword',shield:'f0_offhand',blade:'f0_blade',dagger:'f0_dagger',
      hammer:'f0_boss',ring:'f0_ring',ward:'f0_offhand',charm:'f0_amulet',bread:'f0_food',ore:'f0_ore'};
    s.gold=old.gold||0;s.kills=old.kills||0;s.deaths=old.deaths||0;s.style=D.styles[old.style]?old.style:'Balanced';
    s.autoCast=!!old.autoCast;s.spellAuto=s.autoCast?['spark']:[];
    for(const k of D.skills)if(old.skills?.[k])s.skills[k]=clone(old.skills[k]);
    s.bag=[];s.equipped={};
    for(const [id,n] of Object.entries(old.bag||{}))if(aliases[id]&&Number.isInteger(n)&&n>0)
      add(s.bag,{...make(aliases[id]),qty:n},Infinity);
    for(const [slot,id] of Object.entries(old.equipped||{}))if(aliases[id]&&D.slots.includes(slot))s.equipped[slot]=make(aliases[id]);
    const ri=['gallery','foundry','vault','bell'].indexOf(old.room);
    const r=Math.max(0,Math.min(2,ri));s.target.room=r;
    const oldKills=old.roomKills||{gallery:old.kills||0};
    s.progress[0].kills=[oldKills.gallery||0,oldKills.foundry||0,oldKills.vault||0];
    s.hp=Math.min(maxHp(s),Math.max(1,old.hp||maxHp(s)));
    s.activity={type:old.activity==='combat'?'combat':'idle'};
    if(old.activity==='mining')s.activity={type:'skill',recipe:'mine0'};
    resetEnemy(s);s.timers.player=speed(s);
    s.log=['Previous idle save migrated. Current encounter restarted.'];return s;
  }
  function make(id){const i=D.items[id];return {id,qty:1,...(i?.chargeMax?{charges:i.chargeMax}:{})};}
  function note(s,msg){
    if(s.log[0]!==msg){
      s.logTimes=s.logTimes||s.log.map(()=>s.elapsed);
      s.log.unshift(msg);s.logTimes.unshift(s.elapsed);s.logTimes.length=Math.min(24,s.logTimes.length);
    }
    s.log.length=Math.min(24,s.log.length);
  }
  function capacity(s,where){return where==='storage'?STORE+12*s.upgrades.storage:BAG;}
  function add(list,entry,cap){
    const item=D.items[entry.id];if(!item)return 0;
    let left=entry.qty||1;
    if(item.resource){
      for(const stack of list)if(stack.id===entry.id && stack.qty<MAX_STACK){
        const n=Math.min(left,MAX_STACK-stack.qty);stack.qty+=n;left-=n;if(!left)return entry.qty;
      }
      while(left>0&&list.length<cap){const n=Math.min(left,MAX_STACK);list.push({id:entry.id,qty:n});left-=n;}
    }else{
      while(left>0&&list.length<cap){list.push({...entry,qty:1});left--;}
    }
    return (entry.qty||1)-left;
  }
  function count(list,id){return list.filter(e=>e.id===id).reduce((n,e)=>n+e.qty,0);}
  function remove(list,id,qty){
    if(count(list,id)<qty)return false;
    for(let i=list.length-1;i>=0&&qty>0;i--)if(list[i].id===id){
      const n=Math.min(qty,list[i].qty);list[i].qty-=n;qty-=n;if(!list[i].qty)list.splice(i,1);
    }
    return true;
  }
  function record(map,id,n){if(map&&n)map[id]=(map[id]||0)+n;}
  function receive(s,id,qty=1,report){
    const entry={...make(id),qty},n=add(s.bag,entry,capacity(s,'bag'));
    record(report?.items,id,n);record(report?.discarded,id,qty-n);
    if(n<qty)note(s,'Backpack full. Excess drops were discarded.');
    return n;
  }
  function moveStack(s,from,index,qty){
    if(!['bag','storage'].includes(from))return false;
    const to=from==='bag'?'storage':'bag',entry=s[from][index];
    if(!entry)return false;
    qty=Math.min(entry.qty,Math.max(1,Math.floor(qty||entry.qty)));
    const moved=add(s[to],{...entry,qty},capacity(s,to));
    entry.qty-=moved;if(!entry.qty)s[from].splice(index,1);
    return moved>0;
  }
  function maxHp(s){return 100+(s.skills.hitpoints.level-1)*5+s.upgrades.health*10;}
  function speed(s){return D.items[s.equipped['Main hand']?.id]?.speed||2;}
  function stats(s){
    const v={attack:s.skills.attack.level+5,strength:s.skills.strength.level+5,defence:s.skills.defence.level+5,maxHp:maxHp(s)};
    for(const e of Object.values(s.equipped)){
      const i=D.items[e.id];if(!i)continue;
      for(const k of ['attack','strength','defence'])v[k]+=i[k]||0;
      if(i.chargeMax&&e.charges>0)v.attack+=i.chargeBonus||0;
      if(i.unique&&i.slot==='Main hand')v.strength+=2;
    }
    if(s.spellBuffs?.ward>0)v.defence+=D.spells.ward.defence;
    return v;
  }
  function canCast(s,id){
    const spell=D.spells[id];if(!spell||s.activity.type!=='combat'||s.hp<=0||s.timers.respawn>0||s.mp<spell.cost)return false;
    if(id==='ward')return !(s.spellBuffs?.ward>0);
    if(id==='mend')return s.hp<maxHp(s);
    return !(s.spellBuffs?.bonus>0);
  }
  function castSpell(s,id){
    if(!canCast(s,id))return false;
    const spell=D.spells[id];s.spellBuffs=s.spellBuffs||{ward:0,bonus:0};s.mp-=spell.cost;
    if(id==='ward')s.spellBuffs.ward=spell.duration;
    else if(id==='mend')s.hp=Math.min(maxHp(s),s.hp+spell.heal);
    else s.spellBuffs.bonus=spell.bonus;
    note(s,'Cast '+spell.name+'.');return true;
  }
  function toggleAutoSpell(s,id){
    if(!D.spells[id])return false;
    s.spellAuto=s.spellAuto||[];
    if(s.spellAuto.includes(id))s.spellAuto=s.spellAuto.filter(k=>k!==id);
    else s.spellAuto.push(id);
    return true;
  }
  function autoSpell(s){
    const enabled=s.spellAuto||[];
    for(const id of ['mend','ward','empower','spark']){
      if(!enabled.includes(id))continue;
      if(id==='mend'&&s.hp>maxHp(s)*.55)continue;
      if(castSpell(s,id))break;
    }
  }
  function adjustSpeed(s,old){s.timers.player=Math.min(speed(s),s.timers.player/old*speed(s));}
  function equip(s,index,slot){
    const entry=s.bag[index],i=D.items[entry?.id];
    if(!i||!D.slots.includes(slot)||(i.slot!==slot&&!(i.slot==='Ring'&&slot.startsWith('Ring '))))return false;
    if(i.req&&s.skills[i.req[0]].level<i.req[1])return false;
    const old=s.equipped[slot],sp=speed(s),newEntry={...entry,qty:1};
    if(--entry.qty===0)s.bag.splice(index,1);
    if(old&&add(s.bag,old,capacity(s,'bag'))!==1){add(s.bag,newEntry,capacity(s,'bag'));return false;}
    s.equipped[slot]=newEntry;adjustSpeed(s,sp);note(s,'Equipped '+i.name+'.');return true;
  }
  function unequip(s,slot){
    const e=s.equipped[slot];if(!e||add(s.bag,e,capacity(s,'bag'))!==1)return false;
    const old=speed(s);delete s.equipped[slot];adjustSpeed(s,old);return true;
  }
  function need(level){return 60+level*20;}
  function xp(s,k,n,report){
    const skill=s.skills[k];skill.xp+=n;record(report?.xp,k,n);
    while(skill.xp>=need(skill.level)){
      skill.xp-=need(skill.level);skill.level++;if(k==='hitpoints')s.hp+=5;
      note(s,k[0].toUpperCase()+k.slice(1)+' reached level '+skill.level+'.');
      if(report)report.levels[k]=(report.levels[k]||0)+1;
    }
  }
  function monster(s){
    const t=s.target,f=D.floors[t.floor];
    return D.monsters[t.kind==='boss'?f.boss:t.kind==='mini'?f.mini:f.rooms[t.room].monster];
  }
  function resetEnemy(s){
    const m=monster(s);s.enemyHp=m.hp;s.enemyMp=m.mp;s.timers.enemy=m.interval;s.timers.respawn=0;
  }
  function bossTarget(f){return 30+15*f;}
  function bossReady(s,f){return s.progress[f].kills.reduce((a,b)=>a+b,0)>=bossTarget(f);}
  function selectCombat(s,f,r,kind='room'){
    if(!Number.isInteger(f)||f<0||f>s.unlocked||!Number.isInteger(r)||r<0||r>2||!['room','boss','mini'].includes(kind))return false;
    if(kind==='boss'&&!bossReady(s,f))return false;
    const same=s.target.floor===f&&s.target.room===r&&s.target.kind===kind;
    if(kind==='mini'&&!same&&s.progress[f].tokens<1)return false;
    if(!same&&s.hp<=0&&s.timers.respawn>0)return false;
    if(!same){
      if(kind==='mini')s.progress[f].tokens--;
      s.target={floor:f,room:r,kind};resetEnemy(s);
      note(s,'Entered '+(kind==='room'?D.floors[f].rooms[r].name:monster(s).name)+'.');
    }
    s.activity={type:'combat'};return true;
  }
  function pause(s){s.activity={type:'idle'};}
  function recipeTime(s,recipe){
    const key=['mining','fishing'].includes(recipe.skill)?'gathering':'production';
    return recipe.seconds*(1-.05*s.upgrades[key]);
  }
  function startSkill(s,id){
    const r=D.recipes[id];if(!r||s.skills[r.skill].level<r.level)return false;
    if(r.input&&Object.entries(r.input).some(([k,n])=>count(s.bag,k)<n))return false;
    s.activity={type:'skill',recipe:id};return true;
  }
  function canWork(s,r){
    if(!r.input)return true;
    if(Object.entries(r.input).some(([id,n])=>count(s.bag,id)<n))return false;
    const bag=clone(s.bag);
    for(const [id,n] of Object.entries(r.input))remove(bag,id,n);
    return add(bag,{...make(r.output),qty:r.qty},capacity(s,'bag'))===r.qty;
  }
  function finishWork(s,r,report){
    if(r.input)for(const [id,n] of Object.entries(r.input))remove(s.bag,id,n);
    s.workCounts=s.workCounts||{};s.workCounts[r.id]=(s.workCounts[r.id]||0)+r.qty;
    receive(s,r.output,r.qty,report);xp(s,r.skill,r.xp,report);
  }
  function questStatus(s,id){
    const q=D.quests.find(x=>x.id===id);if(!q)return null;
    const g=q.goal,p=s.progress[g.floor];
    const value=g.type==='kills'?s.kills:g.type==='work'?(s.workCounts?.[g.id]||0):
      g.type==='upgrade'?Object.values(s.upgrades).reduce((a,b)=>a+b,0):
      g.type==='floorKills'?p.kills.reduce((a,b)=>a+b,0):
      g.type==='boss'?(p.boss?1:0):g.type==='mini'?p.miniKills:0;
    const claimed=!!s.questClaims?.[id],locked=q.floor>s.unlocked||(q.requires||[]).some(k=>!s.questClaims?.[k]);
    return {quest:q,value:Math.min(value,g.count),total:g.count,claimed,locked,ready:!claimed&&!locked&&value>=g.count};
  }
  function claimQuest(s,id){
    const status=questStatus(s,id);if(!status?.ready)return false;
    s.questClaims=s.questClaims||{};s.questClaims[id]=true;s.gold+=status.quest.gold;
    note(s,'Quest complete: '+status.quest.name+'. +'+status.quest.gold+' gold.');return true;
  }
  function achievementStatus(s,id){
    const a=D.achievements.find(x=>x.id===id);if(!a)return null;
    const metrics={kills:s.kills,work:Object.values(s.workCounts||{}).reduce((n,v)=>n+v,0),
      level:Math.max(...D.skills.map(k=>s.skills[k].level)),upgrades:Object.values(s.upgrades).reduce((n,v)=>n+v,0),
      bosses:s.progress.filter(p=>p.boss).length,minis:s.progress.reduce((n,p)=>n+(p.miniKills||0),0)};
    const value=Math.min(metrics[a.metric]||0,a.count),claimed=!!s.achievementClaims?.[id];
    return {achievement:a,value,total:a.count,claimed,ready:!claimed&&value>=a.count};
  }
  function claimAchievement(s,id){
    const a=achievementStatus(s,id);if(!a?.ready)return false;
    s.achievementClaims=s.achievementClaims||{};s.achievementClaims[id]=true;s.gold+=a.achievement.gold;
    note(s,'Achievement earned: '+a.achievement.name+'.');return true;
  }
  function accuracy(a,d){return Math.max(.1,Math.min(.95,(a+1)/(a+d+2)));}
  function thresholds(f){return [40+f*20,80+f*40,120+f*60];}
  function viewerCap(s){return thresholds(s.unlocked)[2];}
  function tickTime(s,dt,report){
    s.elapsed+=dt;
    const before=s.viewers;
    if(s.activity.type==='combat'){
      if(s.spellBuffs)s.spellBuffs.ward=Math.max(0,(s.spellBuffs.ward||0)-dt);
      s.mp=Math.min(MAX_MP,s.mp+.75*dt);s.viewers=Math.min(viewerCap(s),s.viewers+2*dt);
      const f=s.target.floor,p=s.progress[f];
      thresholds(f).forEach((n,i)=>{
        if(s.viewers>=n&&!p.milestones[i]){
          p.milestones[i]=true;p.tokens++;note(s,'Viewer milestone! A mini-boss challenge is available.');
          if(report)report.unlocks.push('Mini-boss on floor '+(f+1));
        }
      });
    }else{
      s.mp=Math.min(MAX_MP,s.mp+.5*dt);
      s.viewers=Math.max(0,s.viewers-.4*dt);
      if(s.hp>0&&s.hp<maxHp(s)){
        s.regen+=dt;const heal=Math.floor(s.regen/5);s.regen%=5;s.hp=Math.min(maxHp(s),s.hp+heal);
      }
    }
    if(report)report.viewerChange+=s.viewers-before;
  }
  function heal(s){
    const threshold=s.upgrades.healing? .5:.25;
    if(s.hp>0&&s.hp<=maxHp(s)*threshold){
      const id=s.foodId,i=D.items[id];
      if(i?.food&&remove(s.bag,id,1)){s.hp=Math.min(maxHp(s),s.hp+i.food);note(s,'The crawler ate '+i.name+'.');}
    }
  }
  function hitPlayer(s,random,report){
    autoSpell(s);
    const m=monster(s),v=stats(s);
    const hand=s.equipped['Main hand'];if(hand?.charges>0)hand.charges--;
    if(roll(s,random)>=accuracy(v.attack,m.defence))return;
    const bonus=s.spellBuffs?.bonus||0;
    if(s.spellBuffs)s.spellBuffs.bonus=0;
    const damage=1+Math.floor(roll(s,random)*Math.max(1,Math.floor(v.strength/2)+2))+bonus;
    s.enemyHp=Math.max(0,s.enemyHp-damage);if(s.enemyHp>0)return;
    s.kills++;s.gold+=m.gold;if(report){report.kills++;report.gold+=m.gold;}
    const t=s.target,p=s.progress[t.floor];
    if(t.kind==='room')p.kills[t.room]++;
    if(t.kind==='mini')p.miniKills++;
    if(t.kind==='boss'){
      const first=!p.boss;p.boss=true;
      if(t.floor<4&&s.unlocked===t.floor){s.unlocked++;note(s,'Host: Floor '+(s.unlocked+1)+' unlocked. The audience requests an encore.');if(report)report.unlocks.push('Floor '+(s.unlocked+1));}
      if(t.floor===4&&first){note(s,'Host: The crown falls. Our champion takes the final bow.');if(report)report.unlocks.push('Campaign complete');}
    }
    const selected=D.styles[s.style]||D.styles.Balanced;
    for(const k of selected)xp(s,k,m.xp/selected.length,report);
    xp(s,'hitpoints',m.xp/3,report);
    for(const [id,chance] of m.loot)if(roll(s,random)<chance)receive(s,id,1,report);
    const quips=['A flawless performance, if we ignore the bruises.','The audience loves a turnaround.','And that concludes our guest appearance.'];
    note(s,'Host: '+quips[(s.kills-1)%3]+' '+m.name+' defeated. +'+m.gold+' gold.');
    s.timers.respawn=2;
  }
  function hitEnemy(s,random,report){
    const m=monster(s),v=stats(s),spell=m.spellCost>0&&s.enemyMp>=m.spellCost;
    if(spell)s.enemyMp-=m.spellCost;
    if(roll(s,random)>=accuracy(m.attack,v.defence))return;
    s.hp=Math.max(0,s.hp-1-Math.floor(roll(s,random)*m.maxHit)-(spell?m.spellBonus:0));heal(s);
    if(s.hp>0)return;
    s.deaths++;if(report)report.deaths++;
    s.spellBuffs={ward:0,bonus:0};
    const slots=Object.keys(s.equipped);
    if(slots.length&&roll(s,random)<.1){
      const slot=slots[Math.floor(roll(s,random)*slots.length)],id=s.equipped[slot].id;
      delete s.equipped[slot];record(report?.lost,id,1);note(s,'Lost '+D.items[id].name+'.');
    }
    const lines=['A spectacular demonstration of gravity.','The floor has won this round.','A brief commercial break, courtesy of mortality.'];
    s.timers.respawn=5;note(s,'Host: '+lines[(s.deaths-1)%lines.length]+' Respawning.');
  }
  function finishRespawn(s){
    if(s.hp<=0){
      s.hp=maxHp(s);
      if(s.target.kind!=='room')s.target.kind='room';
      s.timers.player=speed(s);
    }else if(s.target.kind!=='room')s.target.kind='room';
    resetEnemy(s);
  }
  function newReport(){return {seconds:0,kills:0,deaths:0,gold:0,xp:{},levels:{},items:{},discarded:{},lost:{},unlocks:[],viewerChange:0};}
  // Advance to the next attack, respawn or completed recipe. Idle time is handled in one step.
  function advance(s,seconds,random,report){
    let left=Math.max(0,seconds);if(!Number.isFinite(left))return;
    if(report)report.seconds+=left;
    const pass=dt=>{tickTime(s,dt,report);left-=dt;};
    while(left>.000001){
      if(s.hp<=0&&s.timers.respawn>0){
        const dt=Math.min(left,s.timers.respawn);s.timers.respawn-=dt;pass(dt);
        if(s.timers.respawn<=.000001)finishRespawn(s);continue;
      }
      if(s.activity.type==='idle'){pass(left);break;}
      if(s.activity.type==='skill'){
        const r=D.recipes[s.activity.recipe];
        if(!r||!canWork(s,r)){pause(s);note(s,'Workshop paused. Check materials and backpack space.');continue;}
        const duration=recipeTime(s,r),done=s.work[r.id]||0,dt=Math.min(left,Math.max(0,duration-done));
        s.work[r.id]=done+dt;pass(dt);
        if(s.work[r.id]>=duration-.000001){s.work[r.id]=0;finishWork(s,r,report);}
        continue;
      }
      if(s.timers.respawn>0){
        const dt=Math.min(left,s.timers.respawn);s.timers.respawn-=dt;pass(dt);
        if(s.timers.respawn<=.000001)finishRespawn(s);continue;
      }
      const dt=Math.min(left,s.timers.player,s.timers.enemy);
      s.timers.player-=dt;s.timers.enemy-=dt;pass(dt);
      if(s.timers.player<=.000001){s.timers.player=speed(s);hitPlayer(s,random,report);}
      if(s.timers.enemy<=.000001&&s.timers.respawn===0){s.timers.enemy=monster(s).interval;hitEnemy(s,random,report);}
    }
  }
  function offline(s,seconds){
    const report=newReport();advance(s,Math.min(MAX_OFFLINE,Math.max(0,seconds)),undefined,report);return report;
  }
  function buyUpgrade(s,id){
    const u=D.upgrades[id],rank=s.upgrades[id],cost=u?.costs[rank];
    if(!cost||s.gold<cost)return false;
    s.gold-=cost;s.upgrades[id]++;if(id==='health')s.hp+=10;note(s,'Purchased '+u.name+'.');return true;
  }
  function itemPrice(id){const i=D.items[id];return i?.price||((Number(id?.match(/^f(\d+)_/)?.[1])+1)||1)*120;}
  function buy(s,id,price=itemPrice(id)){
    if(!D.items[id]||!Number.isFinite(price)||price<0||s.gold<price)return false;
    if(add(s.bag,make(id),capacity(s,'bag'))!==1)return false;
    s.gold-=price;note(s,'Purchased '+D.items[id].name+'.');return true;
  }
  function sell(s,index){
    const e=s.bag[index];if(!e)return false;
    const value=Math.max(1,Math.floor(itemPrice(e.id)*.45*(1+.05*s.upgrades.economy)));
    s.gold+=value*e.qty;s.bag.splice(index,1);return true;
  }
  function recharge(s,index){
    const e=s.bag[index],i=D.items[e?.id];if(!i?.chargeMax||e.charges>=i.chargeMax)return false;
    const cost=Math.ceil((i.chargeMax-e.charges)*2*(1-.1*s.upgrades.recharge));
    if(s.gold<cost)return false;s.gold-=cost;e.charges=i.chargeMax;return true;
  }
  function stock(s,id,refresh=false){
    const sponsor=D.sponsors.find(x=>x.id===id);if(!sponsor||sponsor.floor>s.unlocked)return [];
    if(s.stock[id]&&!refresh)return s.stock[id];
    if(refresh){if(s.gold<25)return s.stock[id]||[];s.gold-=25;}
    const pool=Object.values(D.items).filter(i=>{
      const f=Number(i.id.match(/^f(\d+)_/)?.[1]);if(f>s.unlocked)return false;
      return sponsor.types.some(t=>t==='food'?!!i.food:t==='resource'?i.resource&&!i.food:t==='ring'?i.slot==='Ring':
        t==='weapon'?i.slot==='Main hand'&&!i.unique:t==='armor'?['Helmet','Chest','Legs','Gloves','Boots','Offhand'].includes(i.slot):
        t==='bar'?i.id.endsWith('_bar'):t==='enchanted'?!!i.chargeMax:false);
    });
    const chosen=[];
    while(pool.length&&chosen.length<4){const n=Math.floor(roll(s)*pool.length),i=pool.splice(n,1)[0];chosen.push({id:i.id,price:Math.ceil(itemPrice(i.id)*.85),qty:1});}
    s.stock[id]=chosen;return chosen;
  }
  function buySponsor(s,id,index){
    const offer=stock(s,id)[index];if(!offer||!offer.qty)return false;
    if(!buy(s,offer.id,offer.price))return false;offer.qty--;return true;
  }
  return {D,BAG,STORE,MAX_OFFLINE,MAX_MP,fresh,hydrate,make,capacity,count,moveStack,equip,unequip,
    stats,maxHp,speed,need,monster,bossTarget,bossReady,selectCombat,pause,startSkill,recipeTime,advance,offline,
    newReport,thresholds,viewerCap,buyUpgrade,itemPrice,buy,sell,recharge,stock,buySponsor,accuracy,questStatus,claimQuest,achievementStatus,claimAchievement,
    canCast,castSpell,toggleAutoSpell};
});
