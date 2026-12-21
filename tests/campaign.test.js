const test=require('node:test');
const assert=require('node:assert/strict');
const sim=require('../js/simulation.js'),D=sim.D;

test('new games wait for a deliberate activity selection',()=>{
  const s=sim.fresh(42),hp=s.hp;
  assert.equal(s.activity.type,'idle');
  sim.advance(s,3600);
  assert.equal(s.kills,0);assert.equal(s.hp,hp);assert.equal(s.viewers,0);
  sim.selectCombat(s,0,0);sim.advance(s,20,()=>.5);
  assert.equal(s.activity.type,'combat');
  sim.pause(s);const timer=s.timers.player;sim.advance(s,20);assert.equal(s.timers.player,timer);
});

test('all eight skills, five floors, rooms and loot definitions are connected',()=>{
  assert.equal(D.skills.length,8);assert.equal(D.floors.length,5);assert.equal(D.slots.filter(x=>x.startsWith('Ring')).length,10);
  for(const f of D.floors){
    assert.equal(f.rooms.length,3);
    for(const id of [...f.rooms.map(r=>r.monster),f.boss,f.mini]){
      const m=D.monsters[id];assert.ok(m.hp>0);for(const [item] of m.loot)assert.ok(D.items[item]);
    }
  }
  for(const r of Object.values(D.recipes)){
    assert.ok(D.skills.includes(r.skill));assert.ok(D.items[r.output]);
    for(const id of Object.keys(r.input||{}))assert.ok(D.items[id]);
  }
});

test('bosses unlock floors and viewer milestones grant mini-boss challenges',()=>{
  const s=sim.fresh(1);
  assert.equal(sim.selectCombat(s,1,0),false);
  assert.equal(sim.selectCombat(s,0,0,'boss'),false);
  s.progress[0].kills=[sim.bossTarget(0),0,0];
  assert.equal(sim.selectCombat(s,0,0,'boss'),true);
  s.enemyHp=1;s.timers.player=.1;s.timers.enemy=2;
  sim.advance(s,.1,()=>0);
  assert.equal(s.unlocked,1);assert.equal(s.progress[0].boss,true);
  sim.advance(s,21,()=>.99);
  assert.ok(s.progress[0].tokens>=1);
  assert.equal(sim.selectCombat(s,0,0,'mini'),true);
  const tokens=s.progress[0].tokens;
  assert.equal(sim.selectCombat(s,0,0,'mini'),true);
  assert.equal(s.progress[0].tokens,tokens);
});

test('gathering and production run alone and stop when inputs run out',()=>{
  const s=sim.fresh(2);
  assert.equal(sim.startSkill(s,'fish0'),true);
  sim.advance(s,6);
  assert.equal(sim.count(s.bag,'f0_fish'),2);assert.equal(s.kills,0);
  assert.equal(sim.startSkill(s,'cook0'),true);
  sim.advance(s,10);
  assert.equal(sim.count(s.bag,'f0_fish'),0);
  assert.equal(sim.count(s.bag,'f0_food'),7);
  assert.equal(s.activity.type,'idle');assert.ok(s.skills.cooking.xp>0);
});

test('storage, capacity, equipment requirements and upgrades work',()=>{
  const s=sim.fresh(3);
  assert.equal(sim.moveStack(s,'bag',0),true);assert.equal(s.bag.length,0);
  assert.equal(sim.moveStack(s,'storage',0),true);
  s.gold=1000;assert.equal(sim.buyUpgrade(s,'storage'),true);assert.equal(sim.capacity(s,'storage'),36);
  assert.equal(sim.buy(s,'f4_sword'),true);
  assert.equal(sim.equip(s,s.bag.findIndex(e=>e.id==='f4_sword'),'Main hand'),false);
  assert.equal(sim.buy(s,'f0_dagger'),true);
  assert.equal(sim.equip(s,s.bag.findIndex(e=>e.id==='f0_dagger'),'Main hand'),true);
  assert.equal(sim.speed(s),1.2);
});

test('food, death, equipment loss and respawning follow combat rules',()=>{
  const s=sim.fresh(4);sim.selectCombat(s,0,0);
  s.hp=26;s.timers.enemy=.1;s.timers.player=2;
  sim.advance(s,.1,()=>0);
  assert.equal(sim.count(s.bag,'f0_food'),4);assert.ok(s.hp>25);
  s.hp=1;s.foodId='none';s.timers.enemy=.1;s.timers.player=2;
  sim.advance(s,.1,()=>0);
  assert.equal(s.deaths,1);assert.equal(s.hp,0);assert.equal(Object.keys(s.equipped).length,1);
  sim.advance(s,5,()=>0);assert.equal(s.hp,sim.maxHp(s));
});

test('sponsors, sales and charging use gold and preserve individual charges',()=>{
  const s=sim.fresh(5);s.gold=10000;
  const offers=sim.stock(s,'lantern');assert.equal(offers.length,4);
  assert.equal(sim.buySponsor(s,'lantern',0),true);assert.equal(sim.buySponsor(s,'lantern',0),false);
  assert.equal(sim.buy(s,'f0_enchanted',100),true);
  const index=s.bag.findIndex(e=>e.id==='f0_enchanted');s.bag[index].charges=2;
  assert.equal(sim.recharge(s,index),true);assert.equal(s.bag[index].charges,30);
  assert.equal(sim.sell(s,index),true);
});

test('offline simulation is capped and matches event-based active progression',()=>{
  const a=sim.fresh(6);sim.selectCombat(a,0,0);const b=JSON.parse(JSON.stringify(a));
  const report=sim.offline(a,1000000);
  assert.equal(report.seconds,86400);assert.ok(report.kills>0);
  sim.advance(b,86400);
  assert.equal(a.kills,b.kills);assert.equal(a.gold,b.gold);assert.equal(a.seed,b.seed);
  assert.deepEqual(a.skills,b.skills);assert.equal(a.hp,b.hp);
});

test('previous idle saves retain progression and selected activity',()=>{
  const s=sim.hydrate({version:2,activity:'mining',gold:88,kills:4,skills:{attack:{level:3,xp:4}},
    bag:{bread:3,ore:2},equipped:{'Main hand':'sword'},roomKills:{gallery:4}});
  assert.equal(s.version,3);assert.equal(s.gold,88);assert.equal(s.skills.attack.level,3);
  assert.equal(s.activity.recipe,'mine0');assert.equal(sim.count(s.bag,'f0_food'),3);
});

test('quests track work and award gold only once',()=>{
  const s=sim.fresh(9),gold=s.gold;
  assert.equal(sim.questStatus(s,'miner').ready,false);
  sim.startSkill(s,'mine0');sim.advance(s,13);
  assert.equal(sim.questStatus(s,'miner').ready,true);
  assert.equal(sim.claimQuest(s,'miner'),true);
  assert.equal(s.gold,gold+35);assert.equal(sim.claimQuest(s,'miner'),false);
  s.progress[0].boss=true;
  assert.equal(sim.questStatus(s,'boss0').locked,true);
  s.progress[0].kills[0]=10;
  assert.equal(sim.claimQuest(s,'hunt0'),true);
  assert.equal(sim.questStatus(s,'boss0').ready,true);
  assert.equal(sim.questStatus(s,'hunt1').locked,true);
});

test('existing campaign saves gain quest tracking without losing progress',()=>{
  const old=sim.fresh(10);delete old.questClaims;delete old.workCounts;old.kills=12;
  const s=sim.hydrate(old);
  assert.equal(sim.questStatus(s,'first').ready,true);
  assert.deepEqual(s.workCounts,{});assert.equal(s.kills,12);
});
test('achievements track milestones and pay out once',()=>{
  const s=sim.fresh(17);
  assert.equal(sim.achievementStatus(s,'debut').ready,false);
  s.kills=1;
  assert.equal(sim.claimAchievement(s,'debut'),true);
  assert.equal(s.gold,85);
  assert.equal(sim.claimAchievement(s,'debut'),false);
  s.workCounts={mine0:30,fish0:20};
  assert.equal(sim.achievementStatus(s,'artisan').ready,true);
});
test('spells spend mana, buff successful hits and expire defensive effects',()=>{
  const s=sim.fresh(23);
  assert.equal(sim.castSpell(s,'empower'),false);
  sim.selectCombat(s,0,0);
  const defence=sim.stats(s).defence;
  assert.equal(sim.castSpell(s,'ward'),true);
  assert.equal(sim.stats(s).defence,defence+5);
  assert.equal(sim.castSpell(s,'ward'),false);
  assert.equal(sim.castSpell(s,'empower'),true);
  assert.equal(sim.castSpell(s,'spark'),false);
  s.timers.enemy=100;
  sim.advance(s,s.timers.player,()=>.999);
  assert.equal(s.spellBuffs.bonus,8);
  sim.advance(s,s.timers.player,()=>0);
  assert.equal(s.spellBuffs.bonus,0);
  sim.advance(s,12,()=>.999);
  assert.equal(sim.stats(s).defence,defence);
});

test('automatic spells, healing and mana recovery work offline',()=>{
  const s=sim.fresh(24);
  sim.selectCombat(s,0,0);s.hp=40;
  sim.toggleAutoSpell(s,'mend');sim.toggleAutoSpell(s,'ward');
  sim.advance(s,s.timers.player,()=>.999);
  assert.equal(s.hp,60);
  assert.ok(s.mp<40);
  sim.pause(s);const mp=s.mp;sim.offline(s,30);
  assert.ok(s.mp>mp);
  const old=sim.fresh(25);delete old.spellAuto;delete old.spellBuffs;old.autoCast=true;
  assert.deepEqual(sim.hydrate(old).spellAuto,['spark']);
});
