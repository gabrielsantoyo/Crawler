const CACHE='crawler-dashboard-shell-v8';
const FILES=['./','./index.html','./style.css','./dashboard.css','./js/data.js','./js/simulation.js','./js/map.js','./js/game.js',
  './manifest.webmanifest','./legacy.html','./legacy.css','./js/legacy-game.js',
  './assets/crawler-portrait.webp','./assets/stone-floor.webp','./assets/stone-wall.webp','./assets/crest.svg',
  ...['crypt_rat','bone_watcher','lantern_wisp','bell_warden','the_knell'].map(x=>'./assets/monsters/'+x+'.webp'),
  ...['tl','tr','bl','br'].map(x=>'./assets/corner-'+x+'.svg'),
  ...['main-hand','offhand','helmet','chest','legs','gloves','boots','amulet','ring','food','fish','ore','bar','item','person']
    .map(x=>'./assets/slots/'+x+'.svg')];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES))));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  event.respondWith(caches.open(CACHE).then(cache=>cache.match(event.request)).then(cached=>cached||fetch(event.request)));
});
