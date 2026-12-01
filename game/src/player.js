import { HOME, MAP, RECIPES, clamp, distance } from './config.js';

export function createPlayer() {
  return { ...HOME, hp: 100, hunger: 100, wood: 0, stone: 0, berry: 3, meat: 0, slot: 0, facing: 0, swing: 0, cooldown: 0, hurt: 0, dash: 0, dashCooldown: 0, steps: 0 };
}
export function moveSurvivor(world, input, dt) {
  const p = world.player;
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.swing = Math.max(0, p.swing - dt);
  p.hurt = Math.max(0, p.hurt - dt);
  p.dash = Math.max(0, p.dash - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.hunger = Math.max(0, p.hunger - dt * .43);
  if (p.hunger <= 0) p.hp -= dt * 3;
  let dx = input.dx || 0, dy = input.dy || 0;
  const length = Math.hypot(dx, dy);
  if (length > 0) { dx /= length; dy /= length; }
  if (input.dodge && p.dashCooldown <= 0 && length) {
    p.dash = .2; p.dashCooldown = 2.3; p.hunger = Math.max(0, p.hunger - 1.2);
    world.burst(p.x, p.y + 12, '#b0bb9b', 6);
  }
  const speed = p.dash > 0 ? 430 : 164;
  const nx = clamp(p.x + dx * speed * dt, 35, MAP.width - 35);
  const ny = clamp(p.y + dy * speed * dt, 35, MAP.height - 35);
  if (!world.blocked(nx, p.y, 13)) p.x = nx;
  if (!world.blocked(p.x, ny, 13)) p.y = ny;
  p.steps += length ? dt * 10 : dt;
  if (input.aim) p.facing = Math.atan2(input.aim.y - p.y, input.aim.x - p.x);
  else if (length) p.facing = Math.atan2(dy, dx);
  if (input.slot !== undefined) p.slot = input.slot;
  if (input.build) world.buildMode = world.buildMode === null ? 0 : null;
  if (input.recipe) world.buildMode = world.buildMode === null ? 1 : 1 - world.buildMode;
  if (input.cancel) world.buildMode = null;
  if (input.eat) eatFood(world);
  if (input.refuel) refuelCampfire(world);
  if (input.action && p.cooldown <= 0) {
    if (world.buildMode !== null) placeStructure(world, input.aim || p);
    else if (p.slot === 3 || p.slot === 4) eatFood(world, p.slot === 4 ? 'meat' : 'berry');
    else swingAxe(world, input.aim || { x: p.x + Math.cos(p.facing) * 64, y: p.y + Math.sin(p.facing) * 64 });
  }
}
export function eatFood(world, choice) {
  const p = world.player;
  const food = choice || (p.meat > 0 ? 'meat' : 'berry');
  if (p[food] <= 0 || p.hunger > 96 || p.cooldown > 0) return false;
  p[food]--; p.hunger = Math.min(100, p.hunger + (food === 'meat' ? 42 : 24));
  if (food === 'meat') p.hp = Math.min(100, p.hp + 5);
  p.cooldown = .35;
  world.float(p.x, p.y - 30, food === 'meat' ? '+42 nourishment' : '+24 nourishment', '#eed78c');
  world.sound('eat'); return true;
}
export function swingAxe(world, aim) {
  const p = world.player;
  p.cooldown = .38; p.swing = .22;
  const wolf = world.wolves.filter(w => w.hp > 0 && distance(w, p) < 100).sort((a,b) => distance(a, aim) - distance(b, aim))[0];
  if (wolf && distance(wolf, aim) < 105) {
    wolf.hp -= 36; wolf.stun = .32;
    const angle = Math.atan2(wolf.y - p.y, wolf.x - p.x);
    const nx = wolf.x + Math.cos(angle) * 22, ny = wolf.y + Math.sin(angle) * 22;
    if (!world.blocked(nx, ny, 15)) { wolf.x = nx; wolf.y = ny; }
    world.burst(wolf.x, wolf.y, '#de9c79', 9); world.sound('hit');
    if (wolf.hp <= 0) { p.meat += 2; world.kills++; world.float(wolf.x, wolf.y - 30, '+2 meat', '#f4c9a5'); }
    return;
  }
  const node = world.nodes.filter(n => n.amount > 0 && distance(n,p) < 91 && distance(n,aim) < 75).sort((a,b) => distance(a,aim)-distance(b,aim))[0];
  if (!node) return;
  node.hp--; node.shake = .2;
  world.burst(node.x, node.y - 20, node.kind === 'stone' ? '#a4b0a5' : node.kind === 'berry' ? '#e29783' : '#d6b477', 7);
  world.sound(node.kind === 'tree' ? 'chop' : node.kind);
  if (node.hp <= 0) {
    const resource = node.kind === 'tree' ? 'wood' : node.kind;
    const yieldCount = node.kind === 'tree' ? 5 : node.kind === 'stone' ? 4 : 4;
    p[resource] += yieldCount; node.amount--; node.hp = node.kind === 'tree' ? 3 : 2;
    world.gathered += yieldCount;
    world.float(node.x, node.y - 65, `+${yieldCount} ${resource === 'berry' ? 'berries' : resource}`, '#f6dba0');
  }
}
export function placeStructure(world, aim) {
  const p = world.player, recipe = RECIPES[world.buildMode];
  const spot = { x: Math.round(aim.x / 24) * 24, y: Math.round(aim.y / 24) * 24 };
  if (p.wood < recipe.wood || p.stone < recipe.stone) { world.notice = 'Gather more wood and stone first.'; return false; }
  if (distance(p,spot) > 132 || distance(p,spot) < 28 || world.blocked(spot.x,spot.y,23) || world.structures.some(s => distance(s,spot) < 47)) {
    world.notice = 'Place on clear ground, close to you.'; return false;
  }
  p.wood -= recipe.wood; p.stone -= recipe.stone;
  world.structures.push({ ...spot, kind: recipe.kind, fuel: recipe.kind === 'fire' ? 95 : 0, hp: 110 });
  p.cooldown = .4; world.buildMode = null;
  world.burst(spot.x,spot.y,'#ffd18b',18); world.sound('build');
  world.float(spot.x,spot.y-45,recipe.name+' built','#ffe0a0');
  world.notice = recipe.kind === 'fire' ? 'A little light against the dark. R adds wood to the fire.' : 'Timber holds. For a while.';
  return true;
}
export function refuelCampfire(world) {
  const p = world.player;
  const fire = world.structures.find(s => s.kind === 'fire' && distance(s,p) < 155);
  if (!fire || p.wood < 1 || fire.fuel > 140) return false;
  p.wood--; fire.fuel += 38; world.sound('fire');
  world.float(fire.x,fire.y - 35,'+38s warmth','#f5cc81'); return true;
}
