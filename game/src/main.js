// Browser entrypoint: fixed-step simulation, input, deterministic scenes and rendering.
import { STEP } from './config.js';
import { createWorld } from './world.js';
import { createRenderer } from './render.js';
import { connectInput } from './input.js';
import { playSound } from './audio.js';
import { stageShot } from './shots.js';

const canvas=document.getElementById('game');
const params=new URLSearchParams(location.search);
const seed=Number(params.get('seed')||1)>>>0;
const shot=params.get('shot');
const renderer=createRenderer(canvas);
let world=createWorld(seed,playSound);
const input=connectInput(canvas,()=>world,p=>renderer.toWorld(p),()=>{world=createWorld(seed,playSound);});
// A compact read-only diagnostics surface supports browser smoke tests.
window.emberfall={get world(){return world;},get snapshot(){return {time:world.time,phase:world.phase,result:world.result,hp:world.player.hp,nights:world.nights,nodes:world.nodes.length};}};
if(shot){
  const capture=stageShot(shot,world);renderer.draw(world);
  document.documentElement.dataset.ready='true';
  document.documentElement.dataset.scene=JSON.stringify(capture);
}else{
  let last=performance.now(),accumulator=0;
  function frame(now){
    accumulator+=Math.min((now-last)/1000,.1);last=now;
    while(accumulator>=STEP){const controls=input.sample();if(!controls.paused)world.step(STEP,controls);accumulator-=STEP;}
    renderer.draw(world,input.mouse);requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);canvas.focus();
  document.documentElement.dataset.ready='true';
}
