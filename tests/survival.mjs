// Behavior checks run the actual game modules without a browser or a mock game.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createWorld } from '../game/src/world.js';
import { stageShot, createAutopilot } from '../game/src/shots.js';
import { STEP, CYCLE, HOME } from '../game/src/config.js';
import { eatFood, placeStructure, refuelCampfire, swingAxe } from '../game/src/player.js';

for (const scene of ['day', 'dusk', 'night', 'dawn']) {
  const first = createWorld(1), second = createWorld(1);
  stageShot(scene, first); stageShot(scene, second);
  const state = JSON.stringify(first);
  assert.equal(state, JSON.stringify(second), `${scene} must be deterministic`);
  if (scene === 'day') assert.ok(first.player.wood > 0 && first.player.swing > 0);
  if (scene === 'dusk') assert.ok(first.structures.some(s => s.kind === 'fire'));
  if (scene === 'night') {
    assert.ok(first.wolves.length > 0);
    assert.ok(first.structures.some(s => s.kind === 'fire' && s.fuel > 0));
  }
  if (scene === 'dawn') assert.equal(first.result, 'victory');
  console.log(`PASS ${scene}: t=${first.time.toFixed(2)}, nights=${first.nights}, hash=${createHash('sha256').update(state).digest('hex')}`);
}
for (const seed of [2, 7, 42]) {
  const world = createWorld(seed), pilot = createAutopilot();
  for (let i = 0; i < CYCLE * 3 / STEP + 2 && !world.result; i++) world.step(STEP, pilot(world));
  assert.equal(world.result, 'victory', `pilot should survive seed ${seed}`);
  console.log(`PASS three-night survival, seed ${seed}`);
}
const food = createWorld(1);
food.player.hunger = 20;
assert.ok(eatFood(food, 'berry'));
assert.equal(food.player.hunger, 44); assert.equal(food.player.berry, 2);
console.log('PASS berries restore 24 hunger and consume one berry');
const craft = createWorld(1);
craft.player.wood = 9; craft.player.stone = 3; craft.buildMode = 0;
assert.ok(placeStructure(craft, { x: HOME.x, y: HOME.y + 60 }));
assert.equal(craft.player.wood, 4); assert.equal(craft.player.stone, 0);
assert.equal(craft.structures[0].fuel, 95);
assert.ok(refuelCampfire(craft));
assert.equal(craft.player.wood, 3); assert.equal(craft.structures[0].fuel, 133);
console.log('PASS campfire recipe and one-wood refueling');
const combat = createWorld(1);
const wolf = { x: HOME.x + 35, y: HOME.y, hp: 72, stun: 0, bite: 0, facing: 0, pace: 0 };
combat.wolves.push(wolf); swingAxe(combat, wolf); swingAxe(combat, wolf);
assert.equal(wolf.hp, 0); assert.equal(combat.player.meat, 2); assert.equal(combat.kills, 1);
console.log('PASS two axe hits kill a wolf and drop two meat');
const starve = createWorld(1); starve.player.hunger = 0;
for (let i = 0; i < 1100 && !starve.result; i++) starve.step(STEP, {});
assert.equal(starve.result, 'over'); assert.equal(starve.player.hp, 0);
console.log('PASS starvation ends the run');
