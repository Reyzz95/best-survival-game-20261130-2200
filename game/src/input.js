import { VIEW } from './config.js';
import { unlockAudio, toggleAudio } from './audio.js';

export function connectInput(canvas, getWorld, toWorld, restart) {
  const keys = new Set();
  const mouse = { x: VIEW.width/2+70,y:VIEW.height/2,down:false };
  let edges = {}, hidden = false;
  const pointer = event => {
    const box = canvas.getBoundingClientRect();
    // The backing canvas always matches the viewport aspect through letterboxing.
    const scale = Math.min(box.width/VIEW.width,box.height/VIEW.height);
    mouse.x = (event.clientX-box.left-(box.width-VIEW.width*scale)/2)/scale;
    mouse.y = (event.clientY-box.top-(box.height-VIEW.height*scale)/2)/scale;
  };
  window.addEventListener('keydown', event => {
    if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(event.code)) event.preventDefault();
    if (!event.repeat) {
      if (event.code === 'KeyE') edges.build = true;
      if (event.code === 'KeyQ') edges.recipe = true;
      if (event.code === 'KeyF') edges.eat = true;
      if (event.code === 'KeyR') { if (getWorld().result) restart(); else edges.refuel = true; }
      if (event.code === 'Space') edges.dodge = true;
      if (event.code === 'Escape') edges.cancel = true;
      if (event.code === 'KeyM') toggleAudio();
      if (event.code === 'KeyP') hidden = !hidden;
      if (/^Digit[1-5]$/.test(event.code)) edges.slot = Number(event.code.slice(-1))-1;
    }
    keys.add(event.code); unlockAudio();
  });
  window.addEventListener('keyup',event => keys.delete(event.code));
  canvas.addEventListener('pointermove',pointer);
  canvas.addEventListener('pointerdown',event => { pointer(event); mouse.down = true; unlockAudio(); canvas.focus(); });
  window.addEventListener('pointerup',() => { mouse.down = false; });
  window.addEventListener('blur',() => { keys.clear(); mouse.down=false; });
  document.addEventListener('visibilitychange',() => { keys.clear(); mouse.down=false; });
  canvas.addEventListener('contextmenu',e => { e.preventDefault(); edges.cancel=true; });
  return {
    mouse,
    sample() {
      const result = { ...edges, dx: Number(keys.has('KeyD') || keys.has('ArrowRight'))-Number(keys.has('KeyA') || keys.has('ArrowLeft')), dy: Number(keys.has('KeyS') || keys.has('ArrowDown'))-Number(keys.has('KeyW') || keys.has('ArrowUp')), action: mouse.down, aim: toWorld(mouse), paused:hidden || document.hidden };
      edges = {}; return result;
    },
  };
}
