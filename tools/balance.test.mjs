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
  assert.ok(tries.filter((n) => n >= 15).length <= 2, `tries per town: ${tries}`);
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

test('dashing avoids an attack, standing still does not', () => {
  for (const dash of [false, true]) {
    const s = new Sim({ level: 1 });
    s.shots.push({ k: 'lob', x0: 0, z0: 0, x: s.rac.x, z: s.rac.z, t: 1.1, T: 1.15, r: 2.7 });
    if (dash) s.dash();
    for (let i = 0; i < 6; i++) s.step(1 / 60);
    assert.equal(s.events.some((e) => e.type === 'ouch'), !dash);
  }
});

test('picking a power pauses the round, and picks earned together queue up', () => {
  const s = new Sim({ level: 1 });
  s.feed(400);
  assert.equal(s.offer.length, 3);
  const { time } = s;
  s.step(1 / 60);
  assert.equal(s.time, time);
  let picks = 0;
  while (s.offer) { s.choose([s.offer[0]]); picks++; }
  assert.equal(picks, s.picks);
  assert.ok(picks >= 2);
});

test('a landmark survives at least 25 hits', () => {
  const s = new Sim({ level: 1 });
  let n = 0;
  while (!s.landmark.dead) { s.hurtObj(s.landmark, 1e9, 0, 0); n++; }
  assert.ok(n >= 25);
});
