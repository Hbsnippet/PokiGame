import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim.js';
import { career, play } from './bot.mjs';

test('a clumsy new player beats the first three towns quickly', () => {
  const { tries } = career(0.1, 3);
  assert.ok(tries.every((n) => n <= 3), `tries per town: ${tries}`);
});

test('later towns push back but stay beatable', () => {
  const { tries } = career(0.5, 20);
  assert.ok(tries.every((n) => n < 15), `tries per town: ${tries}`);
});

test('the town is worth smashing from the first seconds', () => {
  const s = new Sim({ level: 1 });
  play(s, 0.5);
  assert.ok(s.smashed > 30 && s.ballLvl >= 6, `smashed ${s.smashed}, ball ${s.ballLvl}`);
});

test('standing still loses and earns nothing', () => {
  const s = new Sim({ level: 1 });
  for (let i = 0; i < 61 * 60; i++) s.step(1 / 60);
  assert.equal(s.over, 'lose');
  assert.equal(s.coins, 0);
});

test('extra time resumes a lost round', () => {
  const s = new Sim({ level: 1 });
  while (!s.over) s.step(1 / 60);
  s.extend(15);
  s.step(1 / 60);
  assert.equal(s.over, null);
  assert.ok(s.time > 14);
});
