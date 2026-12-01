// Still scenes are saved-game moments: a seeded pilot uses the public movement,
// gathering, crafting, eating and combat inputs at fixed simulation steps.
import { HOME, CYCLE, DAY_END, NIGHT_START, STEP, distance } from './config.js';

export function createAutopilot() {
  let target=null;
  function walk(world,point,stop=12) {
    const p=world.player,dx=point.x-p.x,dy=point.y-p.y,d=Math.hypot(dx,dy);
    if(d<stop)return {dx:0,dy:0};
    let angle=Math.atan2(dy,dx);
    // Probe a short arc to go around trunks without teleporting or ignoring collisions.
    for(const offset of [0,.55,-.55,1.1,-1.1,1.6,-1.6]){
      const a=angle+offset;
      if(!world.blocked(p.x+Math.cos(a)*32,p.y+Math.sin(a)*32,15))return {dx:Math.cos(a),dy:Math.sin(a)};
    }
    return {dx:0,dy:0};
  }
  return function pilot(world) {
    const p=world.player,t=world.time%CYCLE;
    const input={slot:0,eat:p.hunger<65,refuel:false,action:false};
    const fire=world.structures.find(s=>s.kind==='fire');
    const closeWolf=world.wolves.filter(w=>distance(w,p)<100).sort((a,b)=>distance(a,p)-distance(b,p))[0];
    if(closeWolf){input.action=true;input.aim=closeWolf;}
    if(fire&&distance(fire,p)<150&&fire.fuel<65&&p.wood>0)input.refuel=true;
    if(world.phase==='night'||t>DAY_END-8){
      target=null;
      const haven=fire?{x:fire.x-65,y:fire.y+5}:{x:HOME.x-62,y:HOME.y+48};
      Object.assign(input,walk(world,haven,8));
      if(!fire&&t>DAY_END+2&&distance(p,haven)<18){
        input.aim={x:HOME.x+12,y:HOME.y+48};
        if(world.buildMode===null)input.build=true;
        else input.action=true;
      }
      // Two defensive walls cost resources gathered by the same pilot.
      if(fire&&world.phase==='dusk'&&world.structures.filter(s=>s.kind==='wall').length<2&&p.wood>=10){
        const count=world.structures.filter(s=>s.kind==='wall').length;
        const wall={x:fire.x-24-count*72,y:fire.y-96};
        if(world.buildMode===null)input.recipe=true;
        else {input.aim=wall;input.action=true;}
      }
      return input;
    }
    if(world.buildMode!==null)input.cancel=true;
    let needed=p.wood<26?'tree':p.stone<8?'stone':p.berry<13?'berry':p.wood<42?'tree':null;
    if(!needed){Object.assign(input,walk(world,{x:HOME.x-50,y:HOME.y+35},12));return input;}
    if(!target||target.kind!==needed||target.amount<=0)target=world.nodes.filter(n=>n.kind===needed&&n.amount>0).sort((a,b)=>distance(a,p)-distance(b,p))[0];
    if(target){
      input.aim=target;
      if(distance(p,target)>65)Object.assign(input,walk(world,target,63));
      else input.action=true;
    }
    return input;
  };
}
export function stageShot(name,world) {
  const pilot=createAutopilot();
  const limits={day:12.4,dusk:99,night:165,dawn:CYCLE*3+.1};
  const limit=limits[name]??limits.day;
  let steps=0;
  while(world.time<limit&&!world.result&&steps<20000){
    world.step(STEP,pilot(world));steps++;
    if(name==='dusk'&&world.structures.some(s=>s.kind==='fire'))break;
    if(name==='night'&&world.time>=132&&world.player.swing>.16&&world.wolves.length>=2)break;
  }
  return {scene:name,steps,time:world.time,result:world.result};
}
