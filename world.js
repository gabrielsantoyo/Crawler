export const SIZE = 25;
export const ROOM_DEFS = [
  {id:'arrival',name:'Arrival Chamber',type:'safe',cx:12,cy:12,w:3,h:3,desc:'Your first safe room. A modest stone chamber with a sealed gate leading into the dungeon.',resource:null,threat:0},
  {id:'banquet',name:'Grand Banquet Hall',type:'banquet',cx:7,cy:12,w:5,h:3,desc:'A long-abandoned feast hall. Crates, cookware and old provisions remain beneath the dust.',resource:'scavenge',threat:1},
  {id:'prison',name:'Prison Block',type:'prison',cx:17,cy:12,w:4,h:3,desc:'Rows of rusted cells. Cloth, scrap metal and a few sealed lockers may still be useful.',resource:'scavenge',threat:2},
  {id:'sewer',name:'Sewer Channel',type:'water',cx:12,cy:6,w:3,h:4,desc:'A shallow channel carries questionable water beneath the dungeon. Collect it and purify it back at base.',resource:'collect-water',threat:2},
  {id:'armory',name:'Forgotten Armory',type:'armory',cx:12,cy:18,w:4,h:3,desc:'Weapon racks and supply lockers line this chamber. Most are damaged, but salvage remains.',resource:'scavenge',threat:1},
  {id:'library',name:'Sealed Library',type:'library',cx:6,cy:6,w:4,h:3,desc:'A quiet chamber filled with damaged tomes, spell notes and strange old mechanisms.',resource:'scavenge',threat:2},
  {id:'mine',name:'Collapsed Ore Vault',type:'mine',cx:19,cy:19,w:4,h:3,desc:'An exposed seam of iron and copper runs through the broken stone. The ceiling is unstable.',resource:'mine',threat:2},
  {id:'crypt',name:'Lower Crypt',type:'crypt',cx:4,cy:20,w:4,h:3,desc:'Ancient burial alcoves and bone-filled niches. Something still moves among the tombs.',resource:'hunt',threat:3},
  {id:'boss',name:'Warden Sanctum',type:'boss',cx:4,cy:3,w:5,h:3,desc:'A sealed sanctum beyond the oldest halls. The stairwell guardian waits beyond its doors.',resource:'hunt',threat:5}
];
const key=(x,y)=>`${x},${y}`;
function line(grid,x1,y1,x2,y2){let x=x1,y=y1;grid[y][x].walk=true;while(x!==x2){x+=Math.sign(x2-x);grid[y][x].walk=true;grid[y][x].corridor=true;}while(y!==y2){y+=Math.sign(y2-y);grid[y][x].walk=true;grid[y][x].corridor=true;}}
export function createWorld(){
  const grid=Array.from({length:SIZE},(_,y)=>Array.from({length:SIZE},(_,x)=>({x,y,walk:false,corridor:false,roomId:null,discovered:false,secured:false,visited:false,installations:[]})));
  const roomCenters=ROOM_DEFS.map(r=>({x:r.cx,y:r.cy,id:r.id}));
  // Hand-authored landmark rooms and a reliable central route skeleton.
  for(const r of ROOM_DEFS){for(let y=r.cy-Math.floor(r.h/2);y<=r.cy+Math.floor(r.h/2);y++)for(let x=r.cx-Math.floor(r.w/2);x<=r.cx+Math.floor(r.w/2);x++){if(grid[y]?.[x]){grid[y][x].walk=true;grid[y][x].roomId=r.id;}}}
  const links=[['arrival','banquet'],['arrival','prison'],['arrival','sewer'],['arrival','armory'],['banquet','library'],['armory','mine'],['armory','crypt'],['library','boss']];
  for(const [a,b] of links){const A=roomCenters.find(r=>r.id===a),B=roomCenters.find(r=>r.id===b);if((a==='banquet'&&b==='library')||(a==='library'&&b==='boss'))line(grid,A.x,A.y,B.x,B.y);else if((a==='armory'&&b==='mine')||(a==='armory'&&b==='crypt'))line(grid,A.x,A.y,B.x,B.y);else {line(grid,A.x,A.y,B.x,A.y);line(grid,B.x,A.y,B.x,B.y);}}
  // Add small procedural side alcoves along established corridors.
  let seed=38191;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<18;i++){const x=2+Math.floor(rand()*21),y=2+Math.floor(rand()*21);if(!grid[y][x].walk)continue;const dir=Math.floor(rand()*4),dx=[1,-1,0,0][dir],dy=[0,0,1,-1][dir];const len=2+Math.floor(rand()*3);for(let n=1;n<=len;n++){const xx=x+dx*n,yy=y+dy*n;if(xx<1||yy<1||xx>=SIZE-1||yy>=SIZE-1)break;grid[yy][xx].walk=true;grid[yy][xx].corridor=true;}}
  const start=grid[12][12];start.discovered=true;start.visited=true;
  for(let y=10;y<=14;y++)for(let x=10;x<=14;x++)if(grid[y][x].walk)grid[y][x].discovered=true;
  return {grid,rooms:ROOM_DEFS.map(r=>({...r,discovered:r.id==='arrival',secured:r.id==='arrival'})),start:{x:12,y:12}};
}
export function roomAt(world,x,y){const t=world.grid[y]?.[x];return t?.roomId?world.rooms.find(r=>r.id===t.roomId):null;}
export function neighbors(world,x,y){return [[x+1,y],[x-1,y],[x,y+1],[x,y-1]].map(([a,b])=>world.grid[b]?.[a]).filter(t=>t?.walk);}
export function pathfind(world,start,end){const q=[start],prev=new Map([[key(start.x,start.y),null]]);while(q.length){const p=q.shift();if(p.x===end.x&&p.y===end.y)break;for(const n of neighbors(world,p.x,p.y)){const k=key(n.x,n.y);if(!prev.has(k)){prev.set(k,p);q.push(n);}}}const endKey=key(end.x,end.y);if(!prev.has(endKey))return [];const out=[];let cur=end;while(cur){out.push(cur);cur=prev.get(key(cur.x,cur.y));}return out.reverse();}
export function revealAround(world,x,y,r=2){for(let yy=Math.max(0,y-r);yy<=Math.min(SIZE-1,y+r);yy++)for(let xx=Math.max(0,x-r);xx<=Math.min(SIZE-1,x+r);xx++){const t=world.grid[yy][xx];if(t.walk&&Math.abs(xx-x)+Math.abs(yy-y)<=r+1)t.discovered=true;}const room=roomAt(world,x,y);if(room)room.discovered=true;}
