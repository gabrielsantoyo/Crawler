/* Campaign definitions. All balance values are provisional. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CrawlerData=factory();})(globalThis,function(){
  const slots=['Main hand','Offhand','Helmet','Chest','Legs','Gloves','Boots','Amulet',...Array.from({length:10},(_,i)=>'Ring '+(i+1))];
  const skills=['attack','strength','defence','hitpoints','mining','fishing','cooking','smithing'];
  const styles={Attack:['attack'],Strength:['strength'],Defence:['defence'],Balanced:['attack','strength','defence']};
  const items={}, floors=[], monsters={}, recipes={};
  const tiers=['Common','Uncommon','Rare','Epic','Legendary'];
  const themes=[
    ['Crypt Gallery','Dust','Copper','Cave','Crypt rat','Bone watcher','Lantern wisp','The Bell Warden','The Knell'],
    ['Ash Foundry','Ash','Iron','Cinder','Ash sentry','Furnace crawler','Ember wisp','The Furnace King','The Coal Herald'],
    ['Sunken Archive','Tide','Silver','Reef','Drowned scholar','Ink stalker','Pearl wisp','The Drowned Curator','The Index Keeper'],
    ['Thorn Reliquary','Thorn','Obsidian','Briar','Briar knight','Thorn crawler','Spore wisp','The Briar Regent','The Root Caller'],
    ['Crown of Ruin','Crown','Astral','Star','Crown sentinel','Rift stalker','Astral wisp','The Hollow Sovereign','The Last Herald']
  ];
  function item(id,def){
    const descriptions={
      'Main hand':'A weapon for automatic combat. Its attack speed determines the time between strikes.',
      Offhand:'A guard worn in the offhand to reduce incoming hits.',
      Helmet:'Head protection that adds to Defence.',
      Chest:'Body armour that adds to Defence.',
      Legs:'Leg armour that adds to Defence.',
      Gloves:'Hand armour that adds to Defence.',
      Boots:'Foot armour that adds to Defence.',
      Amulet:'A worn charm that grants equipment bonuses.',
      Ring:'A small accessory. Up to ten rings can be worn together.'
    };
    const description=def.description||(def.food?'Provisions eaten automatically when health falls below the healing threshold.':
      def.chargeMax?'A blade whose charged bonus can be restored with gold.':
      def.unique?'A distinctive reward from a special encounter.':
      descriptions[def.slot]||(id.endsWith('_ore')?'Raw metal used in Smithing.':
      id.endsWith('_bar')?'Refined metal used to forge equipment.':'A raw ingredient used in Cooking.'));
    items[id]={id,...def,description};return id;
  }
  for(let f=0;f<5;f++){
    const [name,prefix,metal,fish,a,b,c,boss,mini]=themes[f],p='f'+f+'_';
    const level=1+f*5,rarity=tiers[f],power=f*2;
    const gear={};
    gear.sword=item(p+'sword',{name:metal+' sword',slot:'Main hand',attack:3+power,strength:2+power,speed:1.8,req:['attack',level],rarity,price:45*(f+1)});
    gear.blade=item(p+'blade',{name:metal+' greatblade',slot:'Main hand',attack:4+power,strength:4+power,speed:2.3,req:['attack',level],rarity,price:60*(f+1)});
    gear.dagger=item(p+'dagger',{name:metal+' knife',slot:'Main hand',attack:4+power,strength:1+power,speed:1.2,req:['attack',level],rarity,price:65*(f+1)});
    gear.offhand=item(p+'offhand',{name:metal+' guard',slot:'Offhand',defence:2+power,req:['defence',level],rarity,price:40*(f+1)});
    for(const [key,slot] of [['helmet','Helmet'],['chest','Chest'],['legs','Legs'],['gloves','Gloves'],['boots','Boots'],['amulet','Amulet']]){
      gear[key]=item(p+key,{name:metal+' '+slot.toLowerCase(),slot,defence:1+f,strength:slot==='Amulet'?1:0,req:['defence',level],rarity,price:(slot==='Chest'?48:28)*(f+1)});
    }
    gear.ring=item(p+'ring',{name:metal+' ring',slot:'Ring',attack:1+Math.floor(f/2),req:['attack',level],rarity,price:35*(f+1)});
    gear.enchanted=item(p+'enchanted',{name:prefix+' charged blade',slot:'Main hand',attack:4+power,strength:3+power,speed:1.9,chargeMax:30,chargeBonus:3,req:['attack',level],rarity:f>2?'Epic':'Rare'});
    gear.boss=item(p+'boss',{name:prefix+' sovereign maul',slot:'Main hand',attack:4+power,strength:7+power,speed:2.5,unique:true,req:['strength',level],rarity:f===4?'Legendary':'Epic'});
    gear.mini=item(p+'mini',{name:prefix+' herald ring',slot:'Ring',attack:1,strength:1,unique:true,req:['attack',level],rarity:'Rare'});
    const ore=item(p+'ore',{name:metal+' ore',resource:true,price:6*(f+1)});
    const fishId=item(p+'fish',{name:fish+' fish',resource:true,price:5*(f+1)});
    const bar=item(p+'bar',{name:metal+' bar',resource:true,price:15*(f+1)});
    const food=item(p+'food',{name:fish+' provisions',resource:true,food:20+f*8,price:12*(f+1)});
    const roomNames=f===0?['Crypt Gallery','Bone Passage','Lantern Vault']:[name,prefix+' Passage',prefix+' Vault'];
    const roomIds=[];
    const monsterNames=[a,b,c,boss,mini],arts=['rat','sentry','wisp','warden','warden'];
    const portraits=['crypt_rat','bone_watcher','lantern_wisp','bell_warden','the_knell'];
    for(let j=0;j<5;j++){
      const id='f'+f+'m'+j;
      monsters[id]={id,name:monsterNames[j],art:arts[j],portrait:f===0?'assets/monsters/'+portraits[j]+'.webp':null,hp:j===3?105+f*65:j===4?70+f*40:32+f*22+j*7,
        attack:8+f*3+j,defence:4+f*3+j,maxHit:5+f*2+(j===3?4:j===4?2:j),
        interval:[2.4,2.8,1.65,2.2,1.9][j],mp:j>=2?24+f*8:0,spellCost:j>=2?8:0,spellBonus:j>=2?3+f:0,
        gold:[8,14,17,45,28][j]*(f+1),xp:[24,34,40,80,55][j]+f*16,
        loot:j===3?[[gear.boss,.35],[gear.enchanted,.25],[food,.7]]:j===4?[[gear.mini,.4],[gear.enchanted,.15],[food,.5]]:
          [[food,.3],[j===0?gear.sword:j===1?gear.offhand:gear.ring,.12],[ore,.25],[gear.dagger,.06]]};
    }
    for(let j=0;j<3;j++)roomIds.push({id:'f'+f+'r'+j,name:roomNames[j],monster:'f'+f+'m'+j});
    floors.push({id:f,name,rooms:roomIds,boss:'f'+f+'m3',mini:'f'+f+'m4',gear,ore,fish:fishId,bar,food,level});
    recipes['mine'+f]={id:'mine'+f,skill:'mining',name:'Mine '+items[ore].name,output:ore,qty:1,seconds:2.4+f*.3,xp:8+f*3,level};
    recipes['fish'+f]={id:'fish'+f,skill:'fishing',name:'Catch '+items[fishId].name,output:fishId,qty:1,seconds:2.7+f*.3,xp:8+f*3,level};
    recipes['cook'+f]={id:'cook'+f,skill:'cooking',name:'Cook '+items[food].name,input:{[fishId]:1},output:food,qty:1,seconds:2.2+f*.2,xp:10+f*3,level};
    recipes['smelt'+f]={id:'smelt'+f,skill:'smithing',name:'Smelt '+items[bar].name,input:{[ore]:2},output:bar,qty:1,seconds:2.6+f*.2,xp:12+f*3,level};
    for(const key of ['sword','blade','dagger','offhand','helmet','chest','legs','gloves','boots','amulet','ring']){
      recipes['make'+f+key]={id:'make'+f+key,skill:'smithing',name:'Make '+items[gear[key]].name,input:{[bar]:key==='blade'||key==='chest'?3:2},output:gear[key],qty:1,seconds:4+f*.3,xp:16+f*4,level};
    }
  }
  const upgrades={
    healing:{name:'Quick provisions',description:'Raise automatic healing threshold to 50% HP.',costs:[180]},
    health:{name:'Vitality training',description:'Add 10 maximum HP per rank.',costs:[120,300,650]},
    gathering:{name:'Gathering tools',description:'Gather 5% faster per rank.',costs:[100,260,550]},
    production:{name:'Workshop tools',description:'Produce 5% faster per rank.',costs:[100,260,550]},
    storage:{name:'Storage crate',description:'Add 12 storage slots per rank.',costs:[90,220,450,850]},
    economy:{name:'Trade contacts',description:'Increase sale value by 5% per rank.',costs:[110,280,600]},
    recharge:{name:'Charging bench',description:'Reduce enchanted item recharge costs by 10% per rank.',costs:[140,350,700]}
  };
  const sponsors=[
    {id:'lantern',name:'Lantern Guild',floor:0,types:['food','resource','ring'],description:'Supplies for a long expedition.'},
    {id:'forge',name:'Iron Exchange',floor:1,types:['weapon','armor','bar'],description:'Metalwork from the foundries.'},
    {id:'veil',name:'Veil Syndicate',floor:3,types:['enchanted','ring','food'],description:'Unusual equipment and provisions.'}
  ];
  const quests=[
    {id:'first',name:'First Blood',description:'Defeat five dungeon enemies to prove the broadcast can begin.',floor:0,goal:{type:'kills',count:5},gold:40},
    {id:'miner',name:'Under the Stone',description:'Mine five Copper ore for the workshop.',floor:0,goal:{type:'work',id:'mine0',count:5},gold:35},
    {id:'angler',name:'A Fisher’s Catch',description:'Catch five Cave fish in the depths.',floor:0,goal:{type:'work',id:'fish0',count:5},gold:35},
    {id:'cook',name:'Hot Provisions',description:'Cook three Cave provisions from raw fish.',floor:0,goal:{type:'work',id:'cook0',count:3},gold:45},
    {id:'smith',name:'Forge Apprentice',description:'Smelt three Copper bars.',floor:0,goal:{type:'work',id:'smelt0',count:3},gold:55},
    {id:'upgrade',name:'A Better Expedition',description:'Purchase any permanent upgrade.',floor:0,goal:{type:'upgrade',count:1},gold:50}
  ];
  for(const f of floors){
    quests.push({id:'hunt'+f.id,name:'Patrol: '+f.name,description:'Defeat ten regular enemies anywhere on this floor.',
      floor:f.id,goal:{type:'floorKills',floor:f.id,count:10},gold:60*(f.id+1)});
    quests.push({id:'boss'+f.id,name:'The Fall of '+monsters[f.boss].name,description:'Defeat the floor boss and mark this chapter complete.',
      floor:f.id,goal:{type:'boss',floor:f.id,count:1},gold:120*(f.id+1),requires:['hunt'+f.id]});
    quests.push({id:'mini'+f.id,name:'Audience Favourite · '+(f.id+1),description:'Win a viewer-unlocked mini-boss challenge on this floor.',
      floor:f.id,goal:{type:'mini',floor:f.id,count:1},gold:85*(f.id+1)});
  }
  const lore=[
    'The first lanterns were lit by the guilds that buried the city. Their glass still glows when a broadcast begins.',
    'The foundry once supplied every district above. Its furnaces continue to burn, fed by a mechanism nobody remembers building.',
    'The archive sank beneath the reservoir. Scholars sealed their records in pearl cases before the water arrived.',
    'A garden grew through the reliquary walls. Its roots now hold the chambers together.',
    'The crown was never worn. It rests at the deepest point of the city, waiting for the final bell.'
  ];
  const achievements=[
    {id:'debut',name:'First Steps',description:'Complete your first encounter.',metric:'kills',count:1,gold:25},
    {id:'veteran',name:'Seasoned Crawler',description:'Complete 100 encounters.',metric:'kills',count:100,gold:150},
    {id:'legend',name:'A Hundred Stories',description:'Complete 500 encounters.',metric:'kills',count:500,gold:500},
    {id:'artisan',name:'Workshop Regular',description:'Complete 50 gathering or production actions.',metric:'work',count:50,gold:100},
    {id:'expert',name:'Master of the Workshop',description:'Complete 500 gathering or production actions.',metric:'work',count:500,gold:400},
    {id:'training',name:'Dedicated Student',description:'Reach level 10 in any skill.',metric:'level',count:10,gold:125},
    {id:'upgrades',name:'Well Prepared',description:'Purchase three permanent upgrade ranks.',metric:'upgrades',count:3,gold:150},
    {id:'chapters',name:'Dungeon Historian',description:'Clear all five floor bosses.',metric:'bosses',count:5,gold:750},
    {id:'audience',name:'Crowd Favourite',description:'Complete three mini-boss challenges.',metric:'minis',count:3,gold:200}
  ];
  const guide=[
    {name:'Getting started',text:'Choose a room on the Character map and start an activity when ready. New games begin paused. The activity continues while you browse other tabs, and Pause stops it.'},
    {name:'Training and crafting',text:'Open Skills, choose a skill and select a recipe. Gathering supplies materials for Cooking and Smithing. Production pauses when ingredients or backpack space run out.'},
    {name:'Managing supplies',text:'Inventory contains your backpack, equipped slots and storage. Select an item to see its available actions. Move resources to storage when space gets tight.'},
    {name:'Campaign and rewards',text:'Complete the floor objectives to unlock the next chapter. Quests and achievements offer gold when claimed. The Journal reveals background as you discover new floors.'},
    {name:'Returning later',text:'Your game saves automatically in this browser. The selected activity can progress for up to 24 hours while you are away. Visit Progress, then Recap for the results.'},
    {name:'Save backups',text:'Use Progress, then Saves to export a JSON backup. Browser data can be cleared, so keep a backup if you want to move your progress or protect it.'}
  ];
  const spells={
    empower:{name:'Empower',cost:12,description:'Add 8 damage to your next successful hit. The effect remains until it lands.',bonus:8},
    ward:{name:'Arcane Ward',cost:10,description:'Gain 5 Defence for 12 seconds of combat.',defence:5,duration:12},
    mend:{name:'Mend',cost:10,description:'Restore up to 20 HP immediately.',heal:20},
    spark:{name:'Ember Spark',cost:8,description:'Add 4 damage to your next successful hit. The effect remains until it lands.',bonus:4}
  };
  return {slots,skills,styles,items,floors,monsters,recipes,upgrades,sponsors,tiers,quests,lore,achievements,guide,spells};
});
