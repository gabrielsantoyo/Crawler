/* Illustrated dungeon map. Room markers are interactive in game.js. */
(function(root){
  const points=[{x:5,y:4},{x:16,y:4},{x:26,y:7},{x:23,y:15},{x:7,y:15}];
  let last=null;
  const textures={};
  if(typeof Image!=='undefined'){
    for(const [key,file] of [['floor','stone-floor'],['wall','stone-wall']]){
      const img=new Image();textures[key]=img;
      img.onload=()=>{if(last)draw(last.canvas,last.floor);};img.src='assets/'+file+'.webp';
    }
  }
  function draw(canvas,floor=0){
    if(!canvas||!canvas.getContext)return;
    last={canvas,floor};
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const cols=32,rows=20,tile=32,walk=new Set();
    let seed=3901+floor*917;
    const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const mark=(x,y)=>{if(x>=1&&x<cols-1&&y>=1&&y<rows-1)walk.add(x+','+y);};
    function room(x,y,w,h){for(let yy=y-h;yy<=y+h;yy++)for(let xx=x-w;xx<=x+w;xx++)mark(xx,yy);}
    function path(a,b,bend){
      let x=a.x,y=a.y;
      const stamp=()=>{for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)mark(x+dx,y+dy);};
      stamp();
      const line=(tx,ty)=>{while(x!==tx||y!==ty){if(x!==tx)x+=Math.sign(tx-x);else y+=Math.sign(ty-y);stamp();}};
      if(bend){line(x,b.y);line(b.x,b.y);}else{line(b.x,y);line(b.x,b.y);}
    }
    points.forEach((p,i)=>room(p.x,p.y,i===3?3:2,i===3?2:1));
    path(points[0],points[1],floor%2===1);path(points[1],points[2],false);
    path(points[2],points[3],true);path(points[3],points[4],false);path(points[4],points[0],true);
    path({x:12,y:4},{x:12,y:15},true);path({x:16,y:10},{x:23,y:10},false);
    const tint=[[116,86,63],[139,76,48],[50,93,110],[77,99,58],[97,71,118]][floor]||[116,86,63];
    ctx.clearRect(0,0,1024,640);
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      const on=walk.has(x+','+y),px=x*tile,py=y*tile,img=textures[on?'floor':'wall'];
      ctx.fillStyle=on?'#45403a':'#171719';ctx.fillRect(px,py,tile,tile);
      if(img&&img.complete&&img.naturalWidth){
        ctx.save();ctx.translate(px+16,py+16);
        if(rand()<.5)ctx.scale(-1,1);
        if(rand()<.5)ctx.scale(1,-1);
        ctx.globalAlpha=on?.94:.75;ctx.drawImage(img,-16,-16,32,32);ctx.restore();
      }
      const shade=rand()*(on?.24:.45);
      ctx.fillStyle='rgba(0,0,0,'+shade+')';ctx.fillRect(px,py,32,32);
      ctx.strokeStyle=on?'rgba(13,12,11,.66)':'rgba(0,0,0,.72)';
      ctx.lineWidth=1.6;ctx.strokeRect(px+.8,py+.8,30.4,30.4);
      ctx.strokeStyle=on?'rgba(164,141,112,.16)':'rgba(107,98,87,.12)';
      ctx.beginPath();ctx.moveTo(px+2,py+29);ctx.lineTo(px+2,py+2);ctx.lineTo(px+29,py+2);ctx.stroke();
      ctx.strokeStyle=on?'rgba(13,11,9,.38)':'rgba(0,0,0,.46)';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(px+1,py+16);ctx.lineTo(px+31,py+16);
      ctx.moveTo(px+10+(y%2)*5,py+1);ctx.lineTo(px+10+(y%2)*5,py+16);
      ctx.moveTo(px+21-(y%2)*5,py+16);ctx.lineTo(px+21-(y%2)*5,py+31);ctx.stroke();
      if(rand()<.17){
        const cx=px+5+rand()*20,cy=py+4+rand()*20;
        ctx.strokeStyle='rgba(0,0,0,.48)';ctx.lineWidth=1;
        ctx.beginPath();ctx.moveTo(cx-4,cy-5);ctx.lineTo(cx,cy);ctx.lineTo(cx-2,cy+5);ctx.lineTo(cx+3,cy+9);ctx.stroke();
      }
    }
    ctx.fillStyle='rgba('+tint.join(',')+',.09)';ctx.fillRect(0,0,1024,640);
    const torches=[[3,7],[10,4],[18,6],[25,11],[18,15],[8,12],[29,7]];
    for(const [x,y] of torches){
      const px=x*32+16,py=y*32+16;
      const g=ctx.createRadialGradient(px,py,2,px,py,62);
      g.addColorStop(0,'rgba(255,177,81,.68)');g.addColorStop(.22,'rgba(240,126,45,.31)');g.addColorStop(1,'rgba(177,79,30,0)');
      ctx.fillStyle=g;ctx.fillRect(px-62,py-62,124,124);
      ctx.fillStyle='#6f4a2b';ctx.fillRect(px-2,py+2,4,10);
      ctx.fillStyle='#ffae52';ctx.beginPath();ctx.moveTo(px,py-10);ctx.quadraticCurveTo(px+9,py-1,px+2,py+4);ctx.quadraticCurveTo(px-7,py+4,px-4,py-3);ctx.fill();
      ctx.fillStyle='#ffe6a4';ctx.fillRect(px-1,py-3,2,5);
    }
    const vignette=ctx.createRadialGradient(512,320,180,512,320,620);
    vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(0,0,0,.58)');
    ctx.fillStyle=vignette;ctx.fillRect(0,0,1024,640);
  }
  root.CrawlerMap={points,draw};
})(globalThis);

