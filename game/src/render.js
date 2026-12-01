import { VIEW, MAP, CYCLE, DAY_END, NIGHT_START, GOAL, RECIPES, SLOT_NAMES, clamp, distance } from './config.js';

const C = { cream:'#f4e6c8', muted:'#b9bda5', gold:'#e7b76c', ink:'#132521', panel:'#142c27', line:'#5e7160' };
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha:false });
  const light = document.createElement('canvas'); light.width=VIEW.width; light.height=VIEW.height;
  const lc=light.getContext('2d');
  let camera={x:0,y:0};
  function text(value,x,y,size=14,color=C.cream,align='left',font='sans-serif') {
    ctx.font=`${size}px ${font}`; ctx.textAlign=align; ctx.textBaseline='alphabetic'; ctx.fillStyle=color; ctx.fillText(value,x,y);
  }
  function rect(x,y,w,h,fill,stroke,r=8) {
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
  }
  function ellipse(x,y,rx,ry,fill) {ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();}
  function poly(points,fill,stroke) {
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function line(x1,y1,x2,y2,color,width=1) {ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
  function glow(x,y,r,color) {const gradient=ctx.createRadialGradient(x,y,0,x,y,r);gradient.addColorStop(0,color);gradient.addColorStop(1,'transparent');ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,r*2,r*2);}
  function drawAxe(x,y,scale=1) {ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);line(-10,13,7,-12,'#c4a16b',5);poly([[0,-16],[13,-16],[17,-5],[6,-2]],'#c0ccc2','#52675c');ctx.restore();}
  function drawResourceIcon(kind,x,y,scale=1) {
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    if(kind==='wood'){poly([[-13,3],[7,-9],[16,-2],[-4,12]],'#a88550');ellipse(-6,7,6,5,'#e0bc7d');line(-5,5,-5,9,'#8c683c',1.5);line(0,-2,10,-7,'#c8a66c',2);}
    if(kind==='stone')poly([[-14,8],[-9,-8],[5,-12],[15,0],[10,11],[-3,14]],'#a7b8b0','#d0d8c4');
    if(kind==='berry'){line(-1,-1,3,-12,'#9fae74',3);ellipse(5,-10,7,3,'#a1b375');ellipse(-7,4,7,7,'#b85d70');ellipse(5,6,7,7,'#d16c78');ellipse(0,-3,7,7,'#e18886');ellipse(-2,-6,2,1,'#f2c0a3');}
    if(kind==='meat'){ctx.rotate(-.5);rect(-12,-8,23,17,'#bc6e61','#e6a184',7);line(10,0,19,0,'#dedac0',5);ellipse(20,-3,4,4,'#eee1bf');ellipse(20,3,4,4,'#eee1bf');}
    if(kind==='axe')drawAxe(0,0);
    ctx.restore();
  }
  function drawPine(n,time) {
    const x=n.x+(n.shake>0?Math.sin(time*65)*4:0),y=n.y;
    if(n.amount<=0){ellipse(x,y+3,18,8,'#314936');rect(x-9,y-12,18,15,'#7a5c3d',null,2);ellipse(x,y-12,10,5,'#c5a36c');return;}
    const size=.88+n.variant*.31;
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);
    ellipse(14,12,47,18,'#172f254f');
    poly([[-9,0],[-7,-65],[6,-65],[9,0]],'#715237');line(1,-4,1,-54,'#a27a4c',2);
    for(let i=0;i<3;i++){
      const yy=-30-i*29,ww=44-i*10;
      poly([[-ww,yy+8],[-ww*.55,yy-18],[-ww*.67,yy-17],[0,yy-67],[ww*.68,yy-17],[ww*.53,yy-18],[ww,yy+8],[ww*.3,yy+5],[0,yy+13],[-ww*.4,yy+5]],i===0?'#285443':i===1?'#32654a':'#427b54','#244a39');
      poly([[0,yy-67],[ww*.12,yy-10],[ww,yy+8],[ww*.3,yy+5],[0,yy+13]],i===2?'#396c49':'#244d3b');
      line(-ww*.49,yy-5,-5,yy-45,'#72926151',2);
    }
    ctx.restore();
  }
  function drawStone(n) {
    if(n.amount<=0){ellipse(n.x,n.y,15,5,'#55705b');return;}
    const x=n.x,y=n.y;
    ellipse(x+5,y+5,31,12,'#1c342950');
    poly([[x-27,y],[x-17,y-28],[x+5,y-37],[x+28,y-17],[x+25,y+8],[x-5,y+12]],'#879d94','#405c50');
    poly([[x-17,y-28],[x+5,y-37],[x+28,y-17],[x+4,y-13]],'#bdc6b1');
    poly([[x+4,y-13],[x+28,y-17],[x+25,y+8],[x-5,y+12]],'#617e75');
    line(x-14,y-16,x-6,y-21,'#d2d4b7',2);
  }
  function drawBerry(n) {
    const x=n.x,y=n.y;ellipse(x,y+5,30,10,'#213b2d66');
    ellipse(x-14,y-9,17,18,'#456a43');ellipse(x+13,y-10,20,20,'#53784a');ellipse(x,y-23,22,19,'#608750');
    for(let j=0;j<7;j++){
      const a=j*2.4+n.variant*7,xx=x+Math.sin(a)*20,yy=y-15+Math.cos(a)*13;
      if(n.amount>0){ellipse(xx,yy,4.5,4.5,j%2?'#df9583':'#c66b76');ellipse(xx-1,yy-2,1.4,1,'#f6cfab');}
      else line(xx-3,yy,xx+2,yy-5,'#85a168',2);
    }
  }
  function drawFire(s,time) {
    const x=s.x,y=s.y;
    ellipse(x,y+7,38,16,'#172b2470');ellipse(x,y,32,19,'#302f24');
    for(let i=0;i<8;i++){const a=i*Math.PI/4;ellipse(x+Math.cos(a)*28,y+Math.sin(a)*15,8,6,i%2?'#8e9680':'#b2af91');}
    line(x-18,y-6,x+18,y+8,'#84603b',8);line(x-17,y+8,x+17,y-6,'#9e7140',8);
    if(s.fuel<=0){ellipse(x,y,14,6,'#4e493b');return;}
    glow(x,y-18,100,'#ffd07044');
    for(let j=0;j<3;j++){
      const a=time*7+j*2.1,xx=x+(j-1)*9,h=35+Math.sin(a)*8;
      ctx.beginPath();ctx.moveTo(xx-13,y);ctx.bezierCurveTo(xx-21,y-h*.65,xx+9,y-h*.52,xx+Math.sin(a)*8,y-h);ctx.bezierCurveTo(xx+29,y-h*.2,xx+12,y+8,xx-13,y);ctx.fillStyle=j===1?'#ffd77b':'#e78b46';ctx.fill();
    }
    poly([[x-7,y],[x+2,y-31],[x+9,y],[x,y+6]],'#fff0ae');
    for(let j=0;j<9;j++){
      const life=(time*.63+j*.113)%1,xx=x+Math.sin(j*8+life*5)*22*life;
      ellipse(xx,y-30-life*78,1.5*(1-life)+.5,2,'#ffcf83');
    }
  }
  function drawWall(s) {
    const x=s.x,y=s.y;
    ellipse(x,y+5,40,13,'#142e2555');
    for(let j=-2;j<=2;j++){poly([[x+j*13-6,y+5],[x+j*13-6,y-29],[x+j*13,y-38],[x+j*13+6,y-29],[x+j*13+6,y+5]],j%2?'#997548':'#ac8654','#604c32');}
    line(x-33,y-6,x+33,y-6,'#5f5136',4);line(x-33,y-23,x+33,y-23,'#5f5136',4);
    if(s.hp<80){rect(x-26,y-46,52,3,'#162b23');rect(x-26,y-46,52*s.hp/110,3,'#dca978');}
  }
  function drawWolf(w) {
    const x=w.x,y=w.y,flip=Math.cos(w.facing)<0?-1:1;
    ctx.save();ctx.translate(x,y);ctx.scale(flip,1);
    ellipse(1,9,30,10,'#081d2380');
    const gait=Math.sin(w.pace)*4;
    line(-13,-2,-18+gait,15,'#455c68',6);line(9,-3,14-gait,14,'#526d78',6);
    poly([[-16,-7],[-32,-18],[-27,-2],[-15,4]],'#73898b');
    ellipse(-1,-7,23,13,w.stun>0?'#c2c0ae':'#7f979a');
    poly([[9,-15],[18,-30],[22,-16],[30,-24],[29,-7],[36,-1],[31,5],[13,1]],'#91a7a3','#405966');
    poly([[17,-22],[18,-29],[22,-18]],'#304953');
    line(29,-3,36,-1,'#1b303b',3);ellipse(25,-9,3,2,'#ffb883');
    line(-16,-11,5,-17,'#c2cbb6',2);
    ctx.restore();
    if(w.hp<72){rect(x-21,y-39,42,3,'#23353b');rect(x-21,y-39,42*w.hp/72,3,'#e19370');}
  }
  function drawPlayer(p,time) {
    const x=p.x,y=p.y,bob=Math.sin(p.steps)*1.8;
    ctx.save();ctx.translate(x,y);
    if(p.hurt>0&&Math.floor(time*20)%2===0)ctx.globalAlpha=.6;
    ellipse(0,10,19,8,'#182f2777');
    line(-6,1,-7+Math.sin(p.steps)*3,11,'#302f2a',7);line(6,1,7-Math.sin(p.steps)*3,11,'#302f2a',7);
    poly([[-12,0],[-11,-22],[0,-28],[12,-21],[15,1],[0,6]],'#aa6c42','#583e2c');
    poly([[-10,-22],[0,-30],[9,-24],[5,0],[-6,2]],'#d0a364');
    rect(-16,-22,9,21,'#51684b','#bec299',3);
    ellipse(1,-33+bob,11,13,'#e4be8b');
    poly([[-11,-34+bob],[-9,-43+bob],[4,-48+bob],[13,-38+bob],[7,-36+bob],[5,-39+bob],[-2,-36+bob]],'#393e32');
    line(-7,-23,7,-23,'#df7f4d',6);
    const a=p.facing+(p.swing>0?Math.sin(p.swing/.22*Math.PI)*1.8-.9:0);
    const ax=Math.cos(a)*22,ay=Math.sin(a)*16-12;
    line(8,-15,ax,ay,'#deb987',6);
    ctx.save();ctx.translate(ax,ay);ctx.rotate(a+.65);drawAxe(0,-6,.8);ctx.restore();
    if(p.swing>0){ctx.beginPath();ctx.arc(0,-11,51,p.facing-.7,p.facing+.9);ctx.strokeStyle=`rgba(255,231,179,${p.swing*2.4})`;ctx.lineWidth=4;ctx.stroke();}
    ctx.restore();
  }
  function drawGround(world) {
    ctx.fillStyle='#50694b';ctx.fillRect(camera.x,camera.y,VIEW.width,VIEW.height);
    const minX=Math.floor(camera.x/MAP.tile)-1,minY=Math.floor(camera.y/MAP.tile)-1;
    for(let gy=minY;gy<minY+18;gy++)for(let gx=minX;gx<minX+29;gx++){
      const hash=((gx*374761393+gy*668265263)^(gx*gy*13))>>>0;
      const x=gx*MAP.tile,y=gy*MAP.tile;
      ctx.fillStyle=['#526c4d','#50694b','#4d674b','#536d4c'][hash%4];ctx.fillRect(x,y,MAP.tile,MAP.tile);
      for(let k=0;k<3;k++){
        const xx=x+(hash>>k*3)%43,yy=y+(hash>>k*4)%43;
        line(xx,yy,xx-2,yy-5,'#8190644b',1);line(xx,yy,xx+3,yy-4,'#8b9b6b4a',1);
      }
      if(hash%11===0){ellipse(x+20,y+31,3,2,'#c5ba795b');ellipse(x+26,y+20,2,2,'#dcba6d66');}
    }
    // Winding deer trails, drawn with a seeded shape rather than an image.
    ctx.beginPath();ctx.moveTo(850,1500);ctx.bezierCurveTo(1250,1300,1070,980,1580,940);ctx.bezierCurveTo(1800,920,1980,600,2150,500);ctx.strokeStyle='#a8996d25';ctx.lineWidth=58;ctx.stroke();
    for(const p of world.ponds){
      ellipse(p.x,p.y,p.rx+18,p.ry+12,'#819277');ellipse(p.x,p.y,p.rx+6,p.ry+4,'#adb08a');
      ellipse(p.x,p.y,p.rx,p.ry,'#436f70');ellipse(p.x+10,p.y-8,p.rx-15,p.ry-13,'#527f7a');
      for(let i=0;i<5;i++){const yy=p.y-35+i*17;line(p.x-65+i*8+Math.sin(world.time*.7+i)*5,yy,p.x+35+i*8,yy,'#99b6a155',2);}
      for(let i=0;i<9;i++){const a=i*2.1;const x=p.x+Math.cos(a)*(p.rx+8),y=p.y+Math.sin(a)*(p.ry+5);line(x,y,x-4,y-17,'#64784b',3);line(x+3,y,x+5,y-22,'#83915d',2);}
    }
  }
  function drawLighting(world) {
    const phase=world.phase, time=world.time%CYCLE;
    let darkness=phase==='night'?.76:phase==='dusk'?.12+(time-DAY_END)/(NIGHT_START-DAY_END)*.5:0;
    if(phase==='day'&&world.nights>0)darkness=Math.max(0,.35-time*.025);
    lc.clearRect(0,0,VIEW.width,VIEW.height);
    lc.globalCompositeOperation='source-over';lc.fillStyle=`rgba(6,17,36,${darkness})`;lc.fillRect(0,0,VIEW.width,VIEW.height);
    if(darkness>0){
      lc.globalCompositeOperation='destination-out';
      const hole=(x,y,r,strength)=>{const g=lc.createRadialGradient(x,y,5,x,y,r);g.addColorStop(0,`rgba(0,0,0,${strength})`);g.addColorStop(.45,`rgba(0,0,0,${strength*.87})`);g.addColorStop(1,'transparent');lc.fillStyle=g;lc.fillRect(x-r,y-r,r*2,r*2);};
      hole(world.player.x-camera.x,world.player.y-camera.y,122,.55);
      for(const s of world.structures)if(s.kind==='fire'&&s.fuel>0)hole(s.x-camera.x,s.y-camera.y,260+Math.sin(world.time*6)*7,1);
      lc.globalCompositeOperation='source-over';
    }
    ctx.drawImage(light,0,0);
    if(phase==='dusk'){ctx.fillStyle='#dba15a16';ctx.fillRect(0,0,VIEW.width,VIEW.height);}
    if(phase==='dawn'){
      const g=ctx.createLinearGradient(0,0,VIEW.width,VIEW.height);g.addColorStop(0,'#fcd69158');g.addColorStop(1,'#f6b77c0a');ctx.fillStyle=g;ctx.fillRect(0,0,VIEW.width,VIEW.height);
      for(let i=0;i<6;i++){ctx.save();ctx.translate(930,-50);ctx.rotate(.7+i*.14);ctx.fillStyle='#ffdc9c0b';ctx.fillRect(-20,0,50,1100);ctx.restore();}
    }
    if(phase==='night'){
      for(const s of world.structures)if(s.kind==='fire'&&s.fuel>0)glow(s.x-camera.x,s.y-camera.y-15,180,'#ffc17020');
      for(const w of world.wolves){const x=w.x-camera.x+(Math.cos(w.facing)<0?-25:25),y=w.y-camera.y-9;glow(x,y,12,'#ff995b30');ellipse(x,y,2.5,1.7,'#ffc082');}
    }
    // A drifting ground fog and motes share the simulation clock, including still captures.
    for(let i=0;i<12;i++){
      const x=((i*177+world.time*(phase==='night'?5:2))%(VIEW.width+250))-125,y=175+(i*137)%440;
      glow(x,y,100+i%3*25,phase==='night'?'#a0c3b008':'#e3dfb709');
    }
    const v=ctx.createRadialGradient(640,360,240,640,360,790);v.addColorStop(0,'transparent');v.addColorStop(1,'#081e265a');ctx.fillStyle=v;ctx.fillRect(0,0,1280,720);
  }
  function drawBar(x,y,w,label,value,color,symbol) {
    text(symbol,x,y+2,17,color);text(label,x+25,y,10,C.muted);
    text(`${Math.ceil(value)} / 100`,x+w,y,11,C.cream,'right');
    rect(x+25,y+8,w-25,7,'#061c18',null,3);rect(x+25,y+8,(w-25)*Math.max(.001,value)/100,7,color,null,3);
  }
  function drawHUD(world,mouse) {
    const p=world.player,phase=world.phase,day=world.nights+1;
    const banner=ctx.createLinearGradient(0,0,0,108);banner.addColorStop(0,'#0d231ff7');banner.addColorStop(.8,'#102a24ed');banner.addColorStop(1,'#102a2400');ctx.fillStyle=banner;ctx.fillRect(0,0,1280,108);
    // The emblem and restrained serif title keep the interface in the world's material palette.
    poly([[34,26],[43,7],[46,24],[54,17],[55,34],[44,42]],C.gold);poly([[42,33],[46,23],[49,35]],'#ffe2a3');
    text('EMBERFALL',72,36,27,C.cream,'left','Georgia');
    text('S U R V I V E   T H E   L O N G   N I G H T',74,55,8,C.gold);
    line(329,21,329,64,'#52665080');
    drawBar(353,31,204,'HEALTH',p.hp,'#d59073','♥');
    drawBar(585,31,204,'HUNGER',p.hunger,'#d4b567','◈');
    line(820,21,820,64,'#52665080');
    const symbol=phase==='night'?'☾':'☀';
    text(symbol,850,48,29,C.gold);
    text(phase==='dawn'?'DAWN':`${phase.toUpperCase()} ${String(Math.min(day,3)).padStart(2,'0')}`,889,32,12,C.gold);
    const remaining=phase==='night'?CYCLE-world.time%CYCLE:phase==='dusk'?NIGHT_START-world.time%CYCLE:DAY_END-world.time%CYCLE;
    text(phase==='dawn'?'THE LONG NIGHT IS OVER':`${Math.max(0,Math.ceil(remaining))}s until ${phase==='night'?'dawn':phase==='dusk'?'nightfall':'dusk'}`,889,53,11,C.muted);
    for(let i=0;i<3;i++){const xx=1122+i*43;rect(xx,23,30,30,i<world.nights?'#d7b16a':'#243c32',i<world.nights?'#f4cd85':'#647260',15);text(i<world.nights?'✓':String(i+1),xx+15,43,14,i<world.nights?'#263b2c':C.muted,'center');}
    text('NIGHTS SURVIVED',1170,70,8,C.muted,'center');
    // Compact field journal; it remains readable when the cover is reduced by the dossier.
    rect(26,112,222,148,'#132d26de','#73846755',6);
    text('FIELD NOTES',44,137,10,C.gold);line(44,146,230,146,'#80907145');
    const goals=[['Gather supplies',world.gathered>=8],['Build a campfire',world.structures.some(s=>s.kind==='fire')],['Outlast three nights',world.nights>=3]];
    goals.forEach(([label,done],i)=>{text(done?'✓':'○',44,171+i*26,15,done?C.gold:C.muted);text(label,68,170+i*26,12,done?C.cream:C.muted);});
    text('THE HOLLOW WOOD',29,294,9,'#dfd8af9a');
    // Phase strip: current position is computed from the same clock that spawns wolves.
    const sx=1020,sy=118,sw=230;
    rect(sx,sy,sw,66,'#132d26dd','#73846755',6);
    text('THE DAY TURNS',sx+15,sy+20,9,C.muted);
    rect(sx+15,sy+32,100,4,'#bdab70',null,1);rect(sx+115,sy+32,28,4,'#c18462',null,0);rect(sx+143,sy+32,72,4,'#596f8e',null,1);
    ellipse(sx+15+(world.time%CYCLE)/CYCLE*200,sy+34,5,5,C.cream);
    text('GATHER',sx+15,sy+55,8,C.muted);text('HOLD THE FIRE',sx+215,sy+55,8,C.muted,'right');
    // Readable crafting / contextual guidance above the five native inventory slots.
    if(world.buildMode!==null){
      const r=RECIPES[world.buildMode],can=p.wood>=r.wood&&p.stone>=r.stone;
      rect(366,484,548,74,'#163028f5',C.gold,7);
      text(`BUILD  /  ${r.name.toUpperCase()}`,389,508,12,C.gold);
      text(`${r.wood} wood${r.stone?' + '+r.stone+' stone':''}   ·   ${r.hint}`,389,530,12,can?C.cream:'#dc977c');
      text('CLICK place     Q switch     E cancel',891,546,10,C.muted,'right');
    }
    const nearFire=world.structures.find(s=>s.kind==='fire'&&distance(s,p)<190);
    if(nearFire&&world.buildMode===null){
      rect(477,535,326,34,'#172e26df','#9f945e70',5);
      text(nearFire.fuel>0?`FIRE  ${Math.ceil(nearFire.fuel)}s  ·  R add wood (+38s)`:'EMBERS COLD  ·  R rekindle with 1 wood',640,557,11,nearFire.fuel>0?C.gold:'#d29a7e','center');
    }
    const hotX=395,hotY=581,slotW=88;
    const counts=['TOOL',p.wood,p.stone,p.berry,p.meat];
    for(let i=0;i<5;i++){
      const x=hotX+i*(slotW+10),chosen=p.slot===i;
      rect(x,hotY,slotW,80,chosen?'#374b36f5':'#162e27ef',chosen?C.gold:'#7584697a',7);
      text(String(i+1),x+9,hotY+15,10,chosen?C.gold:C.muted);
      drawResourceIcon(['axe','wood','stone','berry','meat'][i],x+42,hotY+31,1.07);
      text(SLOT_NAMES[i],x+44,hotY+58,8,C.muted,'center');
      text(String(counts[i]),x+44,hotY+73,12,C.cream,'center');
    }
    rect(26,598,335,60,'#152d25e8','#74816455',6);
    text('A LITTLE LIGHT AGAINST THE DARK',42,619,9,C.gold);
    const notice=world.notice.length>49?world.notice.slice(0,47)+'…':world.notice;
    text(notice,42,640,10,C.cream);
    text('WASD move    CLICK gather / attack    E build    Q recipe    F eat    R refuel    SPACE dodge    P pause    M mute',640,695,11,'#dddcc0','center');
    // Small compass rather than a minimap keeps the playfield open.
    const cx=1200,cy=592;
    ellipse(cx,cy,31,31,'#162d27c9');ctx.beginPath();ctx.arc(cx,cy,31,0,Math.PI*2);ctx.strokeStyle='#c0ad7955';ctx.stroke();
    poly([[cx,cy-22],[cx-7,cy+11],[cx,cy+5],[cx+7,cy+11]],'#c9b477');text('N',cx,cy-38,10,C.muted,'center');text('SEED '+world.seed,cx,cy+52,8,C.muted,'center');
    if(mouse){
      line(mouse.x-7,mouse.y,mouse.x-3,mouse.y,'#ffe3ac',1.5);line(mouse.x+3,mouse.y,mouse.x+7,mouse.y,'#ffe3ac',1.5);
      line(mouse.x,mouse.y-7,mouse.x,mouse.y-3,'#ffe3ac',1.5);line(mouse.x,mouse.y+3,mouse.x,mouse.y+7,'#ffe3ac',1.5);
    }
  }
  function drawOutcome(world) {
    const win=world.result==='victory';
    rect(342,185,596,290,'#122d27ef',C.gold,12);
    text(win?'✦  THE FIRST LIGHT  ✦':'THE EMBERS FADE',640,224,12,C.gold,'center');
    text(win?'You kept the fire.':'The forest keeps you.',640,278,38,C.cream,'center','Georgia');
    text(win?'Three nights. One small flame. Still here.':'Every dawn begins with another try.',640,313,16,C.muted,'center','Georgia');
    line(400,338,880,338,'#a4986655');
    const stats=[['NIGHTS',`${world.nights} / ${GOAL}`],['GATHERED',world.gathered],['WOLVES FELLED',world.kills]];
    stats.forEach(([label,value],i)=>{const x=470+i*170;text(String(value),x,379,27,C.gold,'center','Georgia');text(label,x,400,9,C.muted,'center');});
    text('PRESS R TO WALK INTO THE WOODS AGAIN',640,447,11,C.cream,'center');
  }
  return {
    toWorld(point){return {x:point.x+camera.x,y:point.y+camera.y};},
    draw(world,mouse=null){
      camera={x:clamp(world.player.x-640,0,MAP.width-VIEW.width),y:clamp(world.player.y-386,0,MAP.height-VIEW.height)};
      ctx.save();ctx.translate(-camera.x,-camera.y);drawGround(world);
      const actors=[...world.nodes.map(n=>({y:n.y,type:n.kind,obj:n})),...world.structures.map(s=>({y:s.y,type:s.kind,obj:s})),...world.wolves.map(w=>({y:w.y,type:'wolf',obj:w})),{y:world.player.y,type:'player',obj:world.player}].sort((a,b)=>a.y-b.y);
      for(const a of actors){if(a.obj.x<camera.x-130||a.obj.x>camera.x+1410||a.y<camera.y-10||a.y>camera.y+860)continue;
        if(a.type==='tree')drawPine(a.obj,world.time);else if(a.type==='stone')drawStone(a.obj);else if(a.type==='berry')drawBerry(a.obj);else if(a.type==='fire')drawFire(a.obj,world.time);else if(a.type==='wall')drawWall(a.obj);else if(a.type==='wolf')drawWolf(a.obj);else drawPlayer(a.obj,world.time);
      }
      if(world.buildMode!==null&&mouse){const aim=this.toWorld(mouse);ctx.globalAlpha=.6;const r=RECIPES[world.buildMode];if(r.kind==='fire')drawFire({...aim,fuel:10},world.time);else drawWall({...aim,hp:110});ctx.globalAlpha=1;ctx.beginPath();ctx.arc(world.player.x,world.player.y,132,0,Math.PI*2);ctx.strokeStyle='#eac98a77';ctx.setLineDash([5,8]);ctx.stroke();ctx.setLineDash([]);}
      for(const p of world.particles){ctx.globalAlpha=Math.min(1,p.life*3);rect(p.x,p.y,3,3,p.color,null,0);}ctx.globalAlpha=1;
      ctx.restore();drawLighting(world);
      for(const f of world.floats){ctx.globalAlpha=Math.min(1,f.life*3);text(f.text,f.x-camera.x,f.y-camera.y,15,f.color,'center');}ctx.globalAlpha=1;
      drawHUD(world,mouse);if(world.result)drawOutcome(world);
    }
  };
}
