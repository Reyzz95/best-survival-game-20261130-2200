import { MAP, HOME, CYCLE, NIGHT_START, GOAL, clamp, distance, randomSeed, phaseAt } from './config.js';
import { createPlayer, moveSurvivor } from './player.js';

export function createWorld(seed = 1, sound = () => {}) { return new SurvivalWorld(seed, sound); }
export class SurvivalWorld {
  constructor(seed, sound) {
    this.seed = seed; this.random = randomSeed(seed); this.sound = sound;
    this.player = createPlayer(); this.nodes = []; this.ponds = []; this.structures = []; this.wolves = [];
    this.particles = []; this.floats = []; this.time = 0; this.nights = 0; this.kills = 0; this.gathered = 0;
    this.result = null; this.buildMode = null; this.spawnClock = 2; this.phase = 'day';
    this.notice = 'The woods are quiet. Gather supplies before sundown.';
    this.generateWoodland();
  }
  generateWoodland() {
    // A guaranteed starting grove prevents unlucky seeds from blocking the first fire.
    const grove = [
      ['tree', 92, 8], ['stone', -115, -5], ['berry', -66, 98], ['tree', 148, 100],
      ['tree', -178, 130], ['stone', 202, -90], ['berry', 35, -142], ['tree', -214, -98],
      ['tree', 262, 72], ['berry', -240, 36], ['tree', 70, 210], ['stone', -130, 235],
    ];
    for (const [kind, dx, dy] of grove) this.addNode(kind, HOME.x + dx, HOME.y + dy);
    this.ponds.push({ x: HOME.x + 357, y: HOME.y - 120, rx: 126, ry: 77 });
    for (let y = 100; y < MAP.height - 90; y += 103) for (let x = 100; x < MAP.width - 90; x += 109) {
      const point = { x: x + this.random() * 73, y: y + this.random() * 65 };
      if (distance(point, HOME) < 310 || this.ponds.some(p => Math.hypot((point.x-p.x)/p.rx,(point.y-p.y)/p.ry) < 1.45)) continue;
      if (this.random() < .19) continue;
      this.addNode(this.random() < .75 ? 'tree' : this.random() < .52 ? 'stone' : 'berry', point.x, point.y);
    }
  }
  addNode(kind, x, y) {
    this.nodes.push({ kind, x, y, hp: kind === 'tree' ? 3 : 2, amount: kind === 'berry' ? 3 : 2, variant: this.random(), shake: 0 });
  }
  blocked(x, y, radius = 12) {
    if (x < radius || y < radius || x > MAP.width-radius || y > MAP.height-radius) return true;
    if (this.ponds.some(p => Math.hypot((x-p.x)/(p.rx+radius), (y-p.y)/(p.ry+radius)) < .86)) return true;
    if (this.nodes.some(n => n.amount > 0 && n.kind !== 'berry' && Math.hypot(n.x-x,n.y-y) < radius+(n.kind === 'tree' ? 14 : 21))) return true;
    return this.structures.some(s => s.kind === 'wall' && s.hp > 0 && Math.abs(s.x-x) < 31+radius && Math.abs(s.y-y) < 12+radius);
  }
  step(dt, input = {}) {
    if (this.result) return;
    this.time += dt;
    const previousPhase = this.phase;
    this.phase = phaseAt(this.time);
    this.nights = Math.floor((this.time + .00001) / CYCLE);
    if (this.nights >= GOAL) { this.result = 'victory'; this.phase = 'dawn'; this.sound('dawn'); }
    if (previousPhase !== this.phase) {
      this.notice = this.phase === 'night' ? 'They found your scent. Keep the embers alive.' : this.phase === 'day' ? 'Another dawn. Repair, eat, prepare.' : 'Dusk is falling. Make a fire.';
      if (this.phase === 'night') this.spawnClock = .2;
    }
    moveSurvivor(this, input, dt);
    for (const n of this.nodes) n.shake = Math.max(0,n.shake-dt);
    for (const s of this.structures) if (s.kind === 'fire' && s.fuel > 0) {
      s.fuel = Math.max(0,s.fuel-dt);
      if (distance(s,this.player) < 130 && this.player.hunger > 25) this.player.hp = Math.min(100,this.player.hp+dt*.8);
    }
    if (this.phase === 'night') {
      this.spawnClock -= dt;
      if (this.spawnClock <= 0 && this.wolves.filter(w => w.hp > 0).length < 6) {
        this.spawnWolf(); this.spawnClock = 8 - this.nights;
      }
    }
    this.updateWolves(dt);
    this.wolves = this.wolves.filter(w => w.hp > 0 && distance(w,this.player) < 950);
    this.structures = this.structures.filter(s => s.hp > 0);
    for (const part of this.particles) { part.x += part.vx*dt; part.y += part.vy*dt; part.vy += 70*dt; part.life -= dt; }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const item of this.floats) { item.y -= dt*23; item.life -= dt; }
    this.floats = this.floats.filter(f => f.life > 0);
    if (this.player.hp <= 0) { this.player.hp = 0; this.result = 'over'; }
  }
  spawnWolf() {
    const angle = this.random()*Math.PI*2;
    const p = this.player;
    let x = clamp(p.x+Math.cos(angle)*475,40,MAP.width-40);
    let y = clamp(p.y+Math.sin(angle)*350,40,MAP.height-40);
    if (this.blocked(x,y,15)) { x = p.x+310; y = p.y+190; }
    this.wolves.push({ x,y,hp:72,stun:0,bite:0,pace:this.random()*6, variant:this.random(), facing:angle+Math.PI });
  }
  updateWolves(dt) {
    const p = this.player;
    for (const w of this.wolves) {
      if (w.hp <= 0) continue;
      w.stun = Math.max(0,w.stun-dt); w.bite = Math.max(0,w.bite-dt); w.pace += dt*8;
      const toPlayer = Math.atan2(p.y-w.y,p.x-w.x);
      const fire = this.structures.find(s => s.kind === 'fire' && s.fuel > 0 && distance(s,w) < 166-this.nights*8);
      let angle = toPlayer, speed = 63+this.nights*9;
      if (this.phase !== 'night') { angle = toPlayer+Math.PI; speed = 110; }
      else if (fire) {
        const away = Math.atan2(w.y-fire.y,w.x-fire.x);
        angle = away+Math.sin(w.pace*.22)*.85; speed = 42;
      }
      w.facing = angle;
      if (w.stun <= 0) {
        const nx = w.x+Math.cos(angle)*speed*dt, ny = w.y+Math.sin(angle)*speed*dt;
        if (!this.blocked(nx,w.y,14)) w.x = nx;
        else w.y += Math.sin(angle+.9)*speed*dt;
        if (!this.blocked(w.x,ny,14)) w.y = ny;
        else w.x += Math.cos(angle+.9)*speed*dt;
      }
      for (const wall of this.structures) if (wall.kind === 'wall' && distance(w,wall) < 57 && w.bite <= 0) {
        wall.hp -= 14; w.bite = 1; this.burst(wall.x,wall.y,'#bd9d6c',4);
      }
      if (this.phase === 'night' && distance(w,p) < 32 && w.bite <= 0 && p.dash <= 0 && p.hurt <= 0) {
        p.hp -= 11; p.hurt = .75; w.bite = 1.25; this.sound('hurt'); this.burst(p.x,p.y,'#ec977b',10);
      }
    }
  }
  burst(x,y,color,count) {
    for (let i=0;i<count;i++) {
      const a = this.random()*Math.PI*2, speed = 20+this.random()*55;
      this.particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-25,color,life:.3+this.random()*.4});
    }
  }
  float(x,y,text,color) { this.floats.push({x,y,text,color,life:1.8}); }
  get nightProgress() { return Math.max(0, (this.time%CYCLE-NIGHT_START)/(CYCLE-NIGHT_START)); }
}
