const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');

test('map draws every floor and exposes five room markers',()=>{
  const context=vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(root,'js/map.js'),'utf8'),context);
  let fills=0;
  const ctx={fillRect(){fills++;},clearRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},
    stroke(){},fill(){},quadraticCurveTo(){},save(){},restore(){},translate(){},scale(){},
    createRadialGradient(){return {addColorStop(){}};}};
  const canvas={getContext:()=>ctx};
  assert.equal(context.CrawlerMap.points.length,5);
  for(let floor=0;floor<5;floor++)context.CrawlerMap.draw(canvas,floor);
  assert.ok(fills>3000);
});

test('dashboard artwork and styles are included in the project',()=>{
  for(const file of ['dashboard.css','assets/crawler-portrait.webp','assets/stone-floor.webp','assets/stone-wall.webp',
    'assets/crest.svg',...['tl','tr','bl','br'].map(x=>'assets/corner-'+x+'.svg'),
    ...['sword.svg','shield.svg','helmet.svg','bar.svg','ring.webp','chest.webp','legs.webp','gloves.webp',
      'boots.webp','amulet.webp','food.webp','ore.webp','fish.webp'].map(x=>'assets/icon-'+x)]){
    assert.ok(fs.statSync(path.join(root,file)).size>0,file);
  }
});

test('floor one portraits match their named monsters and are cached',()=>{
  const D=require('../js/data.js'),worker=fs.readFileSync(path.join(root,'service-worker.js'),'utf8');
  const names=['crypt_rat','bone_watcher','lantern_wisp','bell_warden','the_knell'];
  names.forEach((name,i)=>{
    const file='assets/monsters/'+name+'.webp';
    assert.equal(D.monsters['f0m'+i].portrait,file);
    assert.ok(fs.statSync(path.join(root,file)).size>0);
    assert.ok(worker.includes(name));
  });
  assert.equal(D.monsters.f1m0.portrait,null);
});
