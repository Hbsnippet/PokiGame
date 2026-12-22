// Plays the game without graphics to check difficulty. Usage: node tools/bot.mjs [levels]
import { Sim } from '../src/sim.js';
import { UPGRADES, upgradeCost } from '../src/config.js';

// skill 0..1: how much time the bot spends swinging on purpose instead of wandering.
export function play(sim, skill = 0.6, seed = 1) {
  let t = 0, target = null, retarget = 0, swing = 0;
  let r = seed;
  const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
  while (!sim.over && t < 200) {
    const a = sim.rac;
    if ((retarget -= 1 / 60) <= 0 || !target || target.dead) {
      retarget = 1.6;
      const cap = sim.damage(17) * 3;
      let best = -1;
      for (const o of sim.objs) {
        if (o.dead) continue;
        const d = Math.hypot(o.x - a.x, o.z - a.z) + 3;
        let s = (o.type === 'landmark' ? (o.hp < cap * 8 || sim.time < 22 ? 9999 : 0) : o.hp <= cap ? o.p.xp + 1 : 0) / d;
        s *= 1 - (1 - skill) * rand();
        if (s > best) { best = s; target = o; }
      }
      swing = rand() * 6;
    }
    const dx = target.x - a.x, dz = target.z - a.z, d = Math.hypot(dx, dz) || 1;
    const reach = sim.chain + Math.max(target.hx, target.hz);
    if (d < reach) {
      swing += (1 / 60) * 5.5;
      sim.input.x = Math.sin(swing) * (0.4 + skill * 0.6) + (dx / d) * 0.35;
      sim.input.z = Math.cos(swing) * (0.4 + skill * 0.6) + (dz / d) * 0.35;
    } else {
      sim.input.x = dx / d;
      sim.input.z = dz / d;
    }
    if (sim.offer) sim.choose([sim.offer[Math.floor(rand() * sim.offer.length)]]);
    if (rand() < 0.012 * skill) sim.dash();
    sim.step(1 / 60);
    sim.events.length = 0;
    t += 1 / 60;
  }
  return sim;
}

export function career(skill, levels, log) {
  const up = { size: 0, power: 0, speed: 0, value: 0 };
  let coins = 0, runs = 0;
  const tries = [];
  for (let level = 1; level <= levels; level++) {
    let n = 0, s;
    do {
      n++; runs++;
      s = play(new Sim({ level, upgrades: up, seed: runs * 977 + level }), skill, runs * 31 + 7);
      coins += s.coins;
      if (log) console.log(`L${level} try ${n} ${s.over} ball ${s.ballLvl} left ${(s.landmark.hp / s.landmark.max * 100).toFixed(0)}% t ${s.time.toFixed(0)} coins ${s.coins} smashed ${s.smashed} up ${Object.values(up)}`);
      for (;;) {
        const id = Object.keys(up).filter((k) => up[k] < UPGRADES[k].max).sort((a, b) => upgradeCost(a, up[a]) - upgradeCost(b, up[b]))[0];
        if (!id || upgradeCost(id, up[id]) > coins) break;
        coins -= upgradeCost(id, up[id]);
        up[id]++;
      }
    } while (s.over !== 'win' && n < 15);
    tries.push(n);
  }
  return { tries, runs, up, coins };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const levels = +process.argv[2] || 12;
  career(0.6, levels, true);
  for (const s of [0.1, 0.5, 0.9]) console.log('skill', s, JSON.stringify(career(s, levels)));
}
