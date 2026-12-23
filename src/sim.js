// The whole game simulation with no rendering in it, so a bot can play it in Node.
import * as C from './config.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CELL = 6;
const key = (x, z) => (Math.floor(x / CELL) + 500) * 1000 + Math.floor(z / CELL) + 500;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Sim {
  constructor({ level = 1, upgrades = {}, seed = level * 7919 } = {}) {
    this.level = level;
    this.up = { size: 0, power: 0, speed: 0, value: 0, ...upgrades };
    this.rand = rng(seed);
    this.events = [];
    this.time = C.ROUND_TIME;
    this.over = null; // 'win' | 'lose'
    this.coins = 0;
    this.smashed = 0;
    this.combo = 0;
    this.comboT = 0;
    this.bestCombo = 0;
    this.ballLvl = 1 + this.up.size;
    this.xp = 0;
    this.spinT = 0;
    this.giantT = 0;
    this.stunT = 0;
    this.twirl = 0;
    this.dashT = 0;
    this.dashCool = 0;
    this.whipT = 0;
    this.slowT = 0;
    this.safeT = 0;
    this.feverT = 0;
    this.nextFever = C.FEVER_AT;
    this.perks = {};
    this.offer = null; // three perks to choose from; the game waits while this is set
    this.picks = 0;
    this.nextPickAt = 0;
    this.zapT = 1;
    this.blasts = [];
    this.shots = [];
    this.boss = { awake: false, cool: 2, n: 0, a: 0 };
    this.clock = 0;
    this.input = { x: 0, z: 0 };
    const startZ = C.HALF - C.ROAD / 2;
    this.rac = { x: 0, z: startZ, vx: 0, vz: 0, a: 0.35 };
    this.ball = { x: 1.6, z: startZ + 1.5, vx: 0, vz: 0, r: C.ballRadius(this.ballLvl) };
    this.objs = [];
    this.grid = new Map();
    this.pickups = [];
    this.vans = [];
    this.twin = { x: 0, z: 0, r: 0.5, on: false };
    this.buildTown();
    const m = C.MISSIONS[(level * 3 + Math.floor(this.rand() * 3)) % C.MISSIONS.length];
    this.mission = { ...m, have: 0, done: false, pay: C.missionPay(level) };
  }

  emit(type, data) {
    this.events.push({ type, ...data });
  }

  // ---------- town ----------
  add(type, x, z, rot = 0) {
    const p = C.PROPS[type];
    const swap = rot % 2 === 1;
    const tough = type === 'landmark' ? 1 : C.townToughness(this.level);
    const hp = type === 'landmark' ? C.landmarkHp(this.level) : p.hp * tough;
    const o = {
      id: this.objs.length, type, p, x, z, rot,
      hx: swap ? p.hz : p.hx, hz: swap ? p.hx : p.hz,
      hp, max: hp, dead: false, hitT: -1, tint: this.rand(),
    };
    this.objs.push(o);
    for (let i = Math.floor((x - o.hx) / CELL); i <= Math.floor((x + o.hx) / CELL); i++)
      for (let j = Math.floor((z - o.hz) / CELL); j <= Math.floor((z + o.hz) / CELL); j++) {
        const k = key(i * CELL, j * CELL);
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(o);
      }
    return o;
  }

  buildTown() {
    const r = this.rand;
    const pick = (list) => list[Math.floor(r() * list.length)];
    const mid = (C.BLOCKS - 1) / 2;
    for (let bx = 0; bx < C.BLOCKS; bx++)
      for (let bz = 0; bz < C.BLOCKS; bz++) {
        const cx = (bx - mid) * C.PITCH;
        const cz = (bz - mid) * C.PITCH;
        const ring = Math.max(Math.abs(bx - mid), Math.abs(bz - mid));
        if (ring === 0) {
          this.landmark = this.add('landmark', cx, cz);
          for (let i = 0; i < 4; i++) {
            const sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1;
            this.add('tree', cx + sx * 6.7, cz + sz * 6.7);
            this.add('flower', cx + sx * 6.9, cz + sz * 4);
            this.add('flower', cx + sx * 4, cz + sz * 6.9);
          }
        } else {
          for (let i = 0; i < 4; i++) {
            const lx = cx + (i & 1 ? 4 : -4), lz = cz + (i & 2 ? 4 : -4);
            this.addLot(lx, lz, ring, r, pick);
          }
        }
        // Little things along the pavement.
        for (let s = 0; s < 4; s++)
          for (let t = -6; t <= 6; t += 4) {
            if (r() < 0.3) continue;
            const e = 8.6;
            const [x, z] = s === 0 ? [t, e] : s === 1 ? [t, -e] : s === 2 ? [e, t] : [-e, t];
            this.add(pick(['can', 'hydrant', 'mailbox', 'lamp', 'cone', 'can', 'bench', 'mailbox', r() < 0.5 ? 'tnt' : 'can']), cx + x + (r() - 0.5), cz + z, s >> 1);
          }
      }
    // Parked cars and cones on the roads, clear of the spot where the player starts.
    for (let i = 0; i <= C.BLOCKS; i++)
      for (let j = 0; j < C.BLOCKS; j++) {
        const road = (i - C.BLOCKS / 2) * C.PITCH;
        const along = (j - mid) * C.PITCH;
        if (r() < 0.6) this.add('car', along + (r() - 0.5) * 8, road + 1.7, 0);
        if (r() < 0.6) this.add('car', road + 1.7, along + (r() - 0.5) * 8, 1);
        for (let k = 0; k < 2; k++) this.add('cone', along + (r() - 0.5) * 13, road - 1.5 - r());
      }
    this.objs.forEach((o) => {
      if (!o.dead && Math.hypot(o.x - this.rac.x, o.z - this.rac.z) < 6.5) o.dead = true;
    });
    // A warm welcome: things to smash in the first second.
    for (let i = -4; i <= 4; i++) if (i) this.add('can', i * 1.6, this.rac.z - 4.6 - (i & 1) * 1.1);

    const spots = [];
    for (let i = 0; i <= C.BLOCKS; i++) for (let j = 0; j <= C.BLOCKS; j++) spots.push([i, j]);
    const kinds = ['spin', 'giant', 'clock', 'spin', 'giant', 'clock'];
    for (const kind of kinds) {
      const [i, j] = spots.splice(Math.floor(r() * spots.length), 1)[0];
      this.pickups.push({
        kind, taken: false,
        x: clamp((i - C.BLOCKS / 2) * C.PITCH, -C.HALF + 3, C.HALF - 3),
        z: clamp((j - C.BLOCKS / 2) * C.PITCH, -C.HALF + 3, C.HALF - 3),
      });
    }
    for (let i = 0; i < C.vanCount(this.level); i++) this.vans.push(this.placeVan({ dead: false, wait: 3 + i * 2 }));
    // A golden car that runs away from you.
    this.vans.push(this.placeVan({ dead: false, wait: 6, gold: true }));
  }

  addLot(x, z, ring, r, pick) {
    const roll = r();
    if (ring === 2) {
      if (roll < 0.52) {
        this.add('house', x, z, Math.floor(r() * 4));
        this.add('fence', x - 1.8, z + 3.3);
        this.add('fence', x + 1.8, z + 3.3);
        this.add('flower', x - 3.2, z - 3);
        this.add('can', x + 3.2, z - 3);
      } else {
        for (let i = 0; i < 3; i++) this.add('tree', x + (r() - 0.5) * 5.5, z + (r() - 0.5) * 5.5);
        for (let i = 0; i < 5; i++) this.add('flower', x + (r() - 0.5) * 6.5, z + (r() - 0.5) * 6.5);
        this.add('bench', x, z + 3);
      }
    } else {
      const big = Math.min(0.12 + this.level * 0.03, 0.4);
      const type = roll < big ? 'tower' : roll < 0.45 ? 'flats' : roll < 0.85 ? 'shop' : 'house';
      this.add(type, x, z, type === 'shop' ? pick([0, 2]) : 0);
      this.add(r() < 0.35 ? 'tnt' : 'can', x + 3.5, z + 3.5);
      if (type === 'house') this.add('tree', x - 3.2, z - 3);
    }
  }

  placeVan(v) {
    // Come in from a corner that is far from the raccoon.
    const e = C.HALF - C.ROAD / 2;
    v.x = this.rac.x > 0 ? -e : e;
    v.z = this.rand() < 0.5 ? -e : this.rac.z > 0 ? -e : e;
    v.a = 0;
    v.cool = 0;
    return v;
  }

  // ---------- step ----------
  get radius() {
    return C.ballRadius(this.ballLvl) * (this.giantT > 0 ? 1.7 : 1);
  }
  get chain() {
    return C.chainLength(this.ballLvl) * (this.perks.chain ? 1.35 : 1) + (this.giantT > 0 ? 1.5 : 0);
  }

  step(dt) {
    if (this.over || this.offer) return;
    this.clock += dt;
    this.time -= dt;
    this.spinT = Math.max(0, this.spinT - dt);
    this.giantT = Math.max(0, this.giantT - dt);
    for (const k of ['stunT', 'dashT', 'dashCool', 'whipT', 'slowT', 'safeT', 'feverT']) this[k] = Math.max(0, this[k] - dt);
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    this.ball.r += (this.radius - this.ball.r) * Math.min(1, dt * 10);

    this.moveRaccoon(dt);
    this.moveBall(dt / 2);
    this.moveBall(dt / 2);
    this.moveVans(dt);
    this.moveTwin(dt);
    this.runPerks(dt);
    this.runBoss(dt);

    for (const p of this.pickups) {
      if (p.taken) continue;
      const near = Math.hypot(p.x - this.rac.x, p.z - this.rac.z) < 1.9 || Math.hypot(p.x - this.ball.x, p.z - this.ball.z) < this.ball.r + 1.2;
      if (!near) continue;
      p.taken = true;
      if (p.kind === 'spin') this.spinT = 5;
      if (p.kind === 'giant') this.giantT = 7;
      if (p.kind === 'clock') this.time += 8;
      this.emit('pickup', { kind: p.kind, x: p.x, z: p.z });
    }

    if (this.landmark.dead) {
      this.over = 'win';
      this.offer = null;
      const bonus = Math.max(0, Math.ceil(this.time));
      this.coins += bonus;
      this.emit('win', { bonus });
    } else if (this.time <= 0) {
      this.time = 0;
      this.over = 'lose';
      this.offer = null;
      this.emit('lose', { left: this.landmark.hp / this.landmark.max });
    } else this.checkPowerPick();
  }

  extend(seconds) {
    this.time = seconds;
    this.over = null;
  }

  near(x, z, r, fn) {
    const seen = new Set();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        const list = this.grid.get(key(i * CELL, j * CELL));
        if (!list) continue;
        for (const o of list) {
          if (o.dead || seen.has(o.id)) continue;
          seen.add(o.id);
          const dx = x - clamp(x, o.x - o.hx, o.x + o.hx);
          const dz = z - clamp(z, o.z - o.hz, o.z + o.hz);
          if (dx * dx + dz * dz < r * r) fn(o, dx, dz);
        }
      }
  }

  // Push a circle out of a box. Returns the outward normal.
  pushOut(b, r, o, dx, dz) {
    let d = Math.hypot(dx, dz);
    if (d > 1e-5) {
      const nx = dx / d, nz = dz / d;
      b.x += nx * (r - d);
      b.z += nz * (r - d);
      return [nx, nz];
    }
    const px = o.hx + r - Math.abs(b.x - o.x), pz = o.hz + r - Math.abs(b.z - o.z);
    if (px < pz) {
      const s = b.x >= o.x ? 1 : -1;
      b.x += s * px;
      return [s, 0];
    }
    const s = b.z >= o.z ? 1 : -1;
    b.z += s * pz;
    return [0, s];
  }

  moveRaccoon(dt) {
    const a = this.rac;
    const len = Math.hypot(this.input.x, this.input.z);
    const go = this.stunT > 0 ? 0 : Math.min(1, len);
    const sp = C.RACCOON_SPEED * (1 + 0.05 * this.up.speed + 0.02 * (this.ballLvl - 1)) * (this.slowT > 0 ? 0.5 : 1);
    const tx = len > 0.01 ? (this.input.x / len) * go * sp : 0;
    const tz = len > 0.01 ? (this.input.z / len) * go * sp : 0;
    // How fast the input direction is turning, in radians per second.
    if (len > 0.2) {
      const dir = Math.atan2(this.input.x, this.input.z);
      const turn = this.lastDir === undefined ? 0 : Math.atan2(Math.sin(dir - this.lastDir), Math.cos(dir - this.lastDir));
      this.lastDir = dir;
      this.twirl += (clamp(turn / dt, -12, 12) - this.twirl) * Math.min(1, dt * 7);
    } else {
      this.lastDir = undefined;
      this.twirl *= Math.exp(-5 * dt);
    }
    if (this.dashT > 0) {
      a.vx = this.dashX * C.DASH.speed;
      a.vz = this.dashZ * C.DASH.speed;
    } else {
      const k = 1 - Math.exp(-20 * dt);
      a.vx += (tx - a.vx) * k;
      a.vz += (tz - a.vz) * k;
    }
    a.x += a.vx * dt;
    a.z += a.vz * dt;
    if (Math.hypot(a.vx, a.vz) > 0.6) {
      let d = Math.atan2(a.vx, a.vz) - a.a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      a.a += d * Math.min(1, dt * 16);
    }
    this.near(a.x, a.z, C.RACCOON_R, (o, dx, dz) => {
      if (o.p.solid) this.pushOut(a, C.RACCOON_R, o, dx, dz);
      else if ((o.p.tier === 0 && len > 0.2) || this.dashT > 0) this.smash(o, a.vx, a.vz);
    });
    const e = C.HALF - 0.8;
    a.x = clamp(a.x, -e, e);
    a.z = clamp(a.z, -e, e);
  }

  moveBall(dt) {
    const b = this.ball, a = this.rac, L = this.chain;
    const sp = C.RACCOON_SPEED * (1 + 0.05 * this.up.speed + 0.02 * (this.ballLvl - 1));
    if (this.spinT > 0) {
      // Turbo spin: the ball orbits on its own and ploughs through what it can break.
      const R = L * 1.25;
      this.spinA = (this.spinA ?? Math.atan2(b.x - a.x, b.z - a.z)) + dt * 9;
      const x = a.x + Math.sin(this.spinA) * R, z = a.z + Math.cos(this.spinA) * R;
      const vx = Math.cos(this.spinA) * 9 * R, vz = -Math.sin(this.spinA) * 9 * R;
      b.x += (x - b.x) * Math.min(1, dt * 20);
      b.z += (z - b.z) * Math.min(1, dt * 20);
      const cap = Math.min(1, 34 / Math.hypot(vx, vz));
      b.vx = vx * cap;
      b.vz = vz * cap;
      this.near(b.x, b.z, b.r, (o) => this.hit(o, 34));
      return;
    }
    this.spinA = undefined;
    const drag = Math.exp(-0.7 * dt);
    b.vx *= drag;
    b.vz *= drag;
    b.x += b.vx * dt;
    b.z += b.vz * dt;

    let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-4;
    if (Math.abs(this.twirl) > 2) {
      // The player is drawing circles: wind the ball up in that direction, however
      // small or fast the circles are.
      const nx = dx / d, nz = dz / d;
      const side = (b.vx - a.vx) * nz - (b.vz - a.vz) * nx;
      const want = Math.sign(this.twirl) * sp * 2.3;
      const f = clamp((want - side) * 6, -75, 75) * dt;
      b.vx += nz * f;
      b.vz -= nx * f;
      if (d < L * 0.95) {
        b.vx += nx * 40 * dt;
        b.vz += nz * 40 * dt;
      }
    }
    if (d > L) {
      const nx = dx / d, nz = dz / d;
      const out = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (out > 0) {
        b.vx -= nx * out;
        b.vz -= nz * out;
      }
      const pull = Math.min(d - L, (this.whipT > 0 ? 70 : 30) * dt);
      b.x -= nx * pull;
      b.z -= nz * pull;
      // Swinging helps itself along, so circling winds the ball up fast.
      const side = (b.vx - a.vx) * nz - (b.vz - a.vz) * nx;
      if (Math.abs(side) > 1.5 && Math.hypot(this.input.x, this.input.z) > 0.3) {
        const s = Math.sign(side) * 26 * dt;
        b.vx += nz * s;
        b.vz -= nx * s;
      }
    }
    const max = sp * (this.whipT > 0 ? 3.6 : 2.9);
    const v = Math.hypot(b.vx, b.vz);
    if (v > max) {
      b.vx *= max / v;
      b.vz *= max / v;
    }

    this.near(b.x, b.z, b.r, (o, ox, oz) => {
      const speed = Math.hypot(b.vx, b.vz);
      this.hit(o, speed);
      if (o.dead) {
        const keep = 1 - Math.min(0.3, o.p.tier * 0.05);
        b.vx *= keep;
        b.vz *= keep;
        return;
      }
      const [nx, nz] = this.pushOut(b, b.r, o, ox, oz);
      const into = b.vx * nx + b.vz * nz;
      if (into < 0) {
        b.vx -= nx * into * 1.6;
        b.vz -= nz * into * 1.6;
      }
    });

    // A ball stuck behind a wall holds the raccoon back instead of passing through.
    dx = b.x - a.x;
    dz = b.z - a.z;
    d = Math.hypot(dx, dz);
    if (d > L * 1.12) {
      const f = (d - L * 1.12) / d;
      a.x += dx * f;
      a.z += dz * f;
    }
    const e = C.HALF - b.r * 0.6;
    if (Math.abs(b.x) > e) { b.x = clamp(b.x, -e, e); b.vx *= -0.5; }
    if (Math.abs(b.z) > e) { b.z = clamp(b.z, -e, e); b.vz *= -0.5; }
  }

  damage(speed) {
    const r = this.radius / 0.72;
    return Math.pow(r, 1.9) * (Math.max(speed, 5) / 11) * (1 + 0.15 * this.up.power) * (this.perks.heavy ? 1.4 : 1) * (this.whipT > 0 ? C.DASH.bonus : 1) * (this.feverT > 0 ? 1.6 : 1);
  }

  // ---------- dash ----------
  dash() {
    if (this.over || this.offer || this.dashCool > 0 || this.stunT > 0) return false;
    const len = Math.hypot(this.input.x, this.input.z);
    this.dashX = len > 0.1 ? this.input.x / len : Math.sin(this.rac.a);
    this.dashZ = len > 0.1 ? this.input.z / len : Math.cos(this.rac.a);
    this.dashT = C.DASH.time;
    this.dashCool = C.DASH.cool;
    this.whipT = C.DASH.whip;
    this.ball.vx += this.dashX * 20;
    this.ball.vz += this.dashZ * 20;
    this.emit('dash', { x: this.rac.x, z: this.rac.z });
    if (this.perks.quake) this.blast(this.rac.x, this.rac.z, 5 + this.ball.r, this.damage(16), true);
    return true;
  }

  // ---------- perks ----------
  checkPowerPick() {
    const gained = this.ballLvl - 1 - this.up.size;
    if (this.offer || this.over || this.landmark.dead || this.picks >= C.MAX_POWER_PICKS) return;
    if (gained < 3 * (this.picks + 1) || this.clock < this.nextPickAt) return;
    this.picks++;
    const left = C.PERKS.filter((p) => !this.perks[p]);
    const three = [];
    while (three.length < 3 && left.length) three.push(left.splice(Math.floor(this.rand() * left.length), 1)[0]);
    this.offer = three;
    this.emit('offer', { list: three });
  }
  choose(list) {
    for (const p of list) {
      if (p === 'time') this.time += 12;
      this.perks[p] = 1;
    }
    this.offer = null;
    this.nextPickAt = this.clock + C.POWER_PICK_GAP;
  }

  runPerks(dt) {
    if (this.perks.zap && (this.zapT -= dt) <= 0) {
      this.zapT = 0.9;
      const a = this.rac;
      let best = null, bd = 13;
      for (const o of this.objs) {
        if (o.dead || o.p.tier === 0) continue;
        const d = Math.hypot(o.x - a.x, o.z - a.z) - o.hx;
        if (d < bd) { bd = d; best = o; }
      }
      if (best) {
        this.emit('zap', { o: best });
        this.hurtObj(best, this.damage(14), 0, 0);
      }
    }
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      if ((b.t -= dt) > 0) continue;
      this.blasts.splice(i, 1);
      this.blast(b.x, b.z, 5, 8 + this.damage(16));
    }
  }

  blast(x, z, r, dmg, quake) {
    this.emit('blast', { x, z, r, quake });
    const list = [];
    this.near(x, z, r, (o) => list.push(o));
    for (const o of list) if (!o.dead) this.hurtObj(o, dmg, (o.x - x) * 2, (o.z - z) * 2);
    for (const v of this.vans) if (!v.dead && v.wait <= 0 && Math.hypot(v.x - x, v.z - z) < r) this.wreckVan(v);
  }

  // A second, smaller ball that mirrors the first.
  moveTwin(dt) {
    const t = this.twin;
    if (!this.perks.twin) return;
    const a = this.rac, b = this.ball;
    if (!t.on) Object.assign(t, { on: true, x: a.x, z: a.z });
    const k = 1 - Math.exp(-14 * dt), ox = t.x, oz = t.z;
    t.r = b.r * 0.62;
    t.x += (a.x - (b.x - a.x) * 0.85 - t.x) * k;
    t.z += (a.z - (b.z - a.z) * 0.85 - t.z) * k;
    const speed = Math.min(34, Math.hypot(t.x - ox, t.z - oz) / dt);
    if (speed > 4) this.near(t.x, t.z, t.r, (o) => this.hit(o, speed, 0.5, 'hitT2'));
  }

  // ---------- the landmark fights back ----------
  runBoss(dt) {
    const l = this.landmark, a = this.rac, s = this.boss;
    const dist = Math.hypot(l.x - a.x, l.z - a.z);
    if (!s.awake && (dist < 26 || l.hp < l.max)) {
      s.awake = true;
      this.emit('awake', {});
    }
    const want = Math.atan2(a.x - l.x, a.z - l.z) - s.a;
    if (s.awake) s.a += Math.atan2(Math.sin(want), Math.cos(want)) * Math.min(1, dt * 3);
    if (s.awake && !l.dead && dist < 40 && (s.cool -= dt) <= 0) {
      s.cool = C.attackGap(this.level) * (0.55 + 0.45 * (l.hp / l.max));
      const kinds = C.ATTACKS[C.townFor(this.level).id];
      this.attack(kinds[s.n++ % kinds.length]);
      if (this.level > 6 && s.n % 2) this.attack('lob');
    }
    for (let i = this.shots.length - 1; i >= 0; i--) if (this.moveShot(this.shots[i], dt)) this.shots.splice(i, 1);
  }

  attack(kind) {
    const l = this.landmark, a = this.rac, r = this.rand;
    const aim = Math.atan2(a.x - l.x, a.z - l.z);
    const more = Math.min(3, Math.floor((this.level - 1) / 4));
    const lob = (ox, oz, ice, wait = 0) => this.shots.push({ k: 'lob', ice, x0: l.x, z0: l.z, x: a.x + a.vx * 0.55 + ox, z: a.z + a.vz * 0.55 + oz, t: -wait, T: 1.15, r: 2.7 });
    this.emit('attack', { kind });
    if (kind === 'lob') for (let i = 0; i <= more; i++) lob(i ? (r() - 0.5) * 9 : 0, i ? (r() - 0.5) * 9 : 0, false, i * 0.15);
    if (kind === 'ice') for (let i = 0; i < 2 + more; i++) lob(i ? (r() - 0.5) * 9 : 0, i ? (r() - 0.5) * 9 : 0, true, i * 0.2);
    if (kind === 'volley') for (let i = -1; i <= 1 + more; i++) lob(Math.cos(aim) * i * 4.6, -Math.sin(aim) * i * 4.6, false, (i + 1) * 0.12);
    if (kind === 'roll') for (let i = 0; i < 2 + more; i++) {
      const d = aim + (i - (1 + more) / 2) * 0.34;
      this.shots.push({ k: 'roll', x: l.x + Math.sin(d) * 6, z: l.z + Math.cos(d) * 6, a: d, v: 13, t: 0, T: 3, r: 1.3 });
    }
    if (kind === 'homing') for (let i = 0; i < Math.min(2, 1 + more); i++) this.shots.push({ k: 'homing', x: l.x, z: l.z, a: i ? aim - 0.9 : aim + 0.7, v: 12, t: 0, T: 3.6, r: 1 });
    if (kind === 'beam') this.shots.push({ k: 'beam', x: l.x, z: l.z, a: aim - 0.9, w: 0.8 + more * 0.15, t: 0, warn: 0.8, T: 3.2, len: 19 });
  }

  moveShot(s, dt) {
    const a = this.rac, b = this.ball;
    s.t += dt;
    if (s.k === 'lob') {
      if (s.t < s.T) return false;
      this.emit('land', { x: s.x, z: s.z, r: s.r, ice: s.ice });
      if (Math.hypot(a.x - s.x, a.z - s.z) < s.r) this.hurt(s.ice);
      return true;
    }
    if (s.k === 'beam') {
      if (s.t > s.warn) {
        s.a += s.w * dt;
        const dx = a.x - s.x, dz = a.z - s.z, along = dx * Math.sin(s.a) + dz * Math.cos(s.a);
        if (along > 0 && along < s.len && Math.abs(dx * Math.cos(s.a) - dz * Math.sin(s.a)) < 0.9) this.hurt();
      }
      return s.t > s.T || this.landmark.dead;
    }
    if (s.k === 'homing') {
      const w = Math.atan2(a.x - s.x, a.z - s.z) - s.a;
      s.a += clamp(Math.atan2(Math.sin(w), Math.cos(w)), -1.9 * dt, 1.9 * dt);
    }
    s.x += Math.sin(s.a) * s.v * dt;
    s.z += Math.cos(s.a) * s.v * dt;
    if (Math.hypot(b.x - s.x, b.z - s.z) < b.r + s.r) {
      const coins = Math.round(3 * (1 + 0.1 * this.up.value));
      this.coins += coins;
      this.addCombo();
      this.emit('parry', { x: s.x, z: s.z, coins });
      return true;
    }
    if (Math.hypot(a.x - s.x, a.z - s.z) < s.r + 0.5 && this.hurt()) return true;
    if (s.t > s.T) {
      this.emit('fizz', { x: s.x, z: s.z });
      return true;
    }
    return false;
  }

  // Dashing or spinning through an attack is safe.
  hurt(ice) {
    if (this.safeT > 0 || this.dashT > 0 || this.spinT > 0) return false;
    this.safeT = 1.4;
    this.time = Math.max(0.5, this.time - C.HIT_COST);
    this.combo = 0;
    if (ice) this.slowT = 2;
    else this.stunT = 0.45;
    this.emit('ouch', { x: this.rac.x, z: this.rac.z, ice });
    return true;
  }

  addCombo() {
    this.combo++;
    this.comboT = 1.6;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    // Each fire ball needs a longer streak than the last.
    if (this.feverT <= 0 && this.combo >= this.nextFever) {
      this.nextFever += C.FEVER_AT * 2;
      this.feverT = 6;
      this.emit('fever', {});
    }
    this.progress('combo', this.combo, true);
  }

  progress(id, n = 1, set) {
    const m = this.mission;
    if (m.done || m.id !== id) return;
    m.have = Math.min(m.n, set ? Math.max(m.have, n) : m.have + n);
    if (m.have < m.n) return;
    m.done = true;
    this.coins += m.pay;
    this.emit('mission', { pay: m.pay });
  }

  hit(o, speed, scale = 1, timer = 'hitT') {
    if (this.clock - (o[timer] ?? -1) < 0.28) return;
    o[timer] = this.clock;
    const from = scale < 1 ? this.twin : this.ball;
    if (this.dashT > 0 || this.whipT > 0) this.progress('dash');
    this.hurtObj(o, this.damage(speed) * scale, this.ball.vx, this.ball.vz, from, speed);
  }

  hurtObj(o, dmg, vx, vz, from = o, speed = 14) {
    // No single hit takes more than 4% off a landmark, so there is always a fight.
    o.hp -= o === this.landmark ? Math.min(dmg, o.max * 0.04) : dmg;
    if (o.hp > 0) this.emit('hit', { o, dmg, speed, x: from.x, z: from.z });
    else this.smash(o, vx, vz);
  }

  smash(o, vx, vz) {
    o.hp = 0;
    o.dead = true;
    this.smashed++;
    this.addCombo();
    this.progress(o.type);
    if (o.type === 'tnt' || (this.perks.boom && this.smashed % 10 === 0)) this.blasts.push({ x: o.x, z: o.z, t: 0.09 });
    const mult = 1 + Math.min(Math.floor(this.combo / 10), 4) * 0.25;
    const coins = Math.round(o.p.coins * mult * (1 + 0.1 * this.up.value) * (this.feverT > 0 ? 2 : 1));
    this.coins += coins;
    this.emit('smash', { o, coins, combo: this.combo, vx, vz });
    this.feed(o.p.xp * mult);
  }

  feed(xp) {
    this.xp += xp;
    while (this.ballLvl < C.MAX_BALL && this.xp >= C.xpNeed(this.ballLvl)) {
      this.xp -= C.xpNeed(this.ballLvl);
      this.ballLvl++;
      this.emit('grow', { lvl: this.ballLvl });
    }
    this.checkPowerPick();
    if (this.ballLvl >= C.MAX_BALL) this.xp = 0;
  }

  moveVans(dt) {
    for (const v of this.vans) {
      if (v.wait > 0) {
        if ((v.wait -= dt) <= 0 && v.dead) {
          this.placeVan(v);
          v.dead = false;
        }
        continue;
      }
      v.cool = Math.max(0, v.cool - dt);
      const away = v.gold || v.cool > 0 ? -1 : 1;
      const want = Math.atan2((this.rac.x - v.x) * away, (this.rac.z - v.z) * away);
      let d = want - v.a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      v.a += clamp(d, -2.6 * dt, 2.6 * dt);
      const sp = 7.4 + Math.min(this.level, 12) * 0.12;
      v.x += Math.sin(v.a) * sp * dt;
      v.z += Math.cos(v.a) * sp * dt;
      this.near(v.x, v.z, 1.1, (o, dx, dz) => {
        if (o.p.solid) this.pushOut(v, 1.1, o, dx, dz);
      });
      v.x = clamp(v.x, -C.HALF + 1, C.HALF - 1);
      v.z = clamp(v.z, -C.HALF + 1, C.HALF - 1);
      const bs = Math.hypot(this.ball.vx, this.ball.vz);
      if (bs > 5 && Math.hypot(v.x - this.ball.x, v.z - this.ball.z) < this.ball.r + 1.2) {
        this.wreckVan(v);
      } else if (!v.gold && this.dashT <= 0 && v.cool <= 0 && this.stunT <= 0 && Math.hypot(v.x - this.rac.x, v.z - this.rac.z) < 1.7) {
        v.cool = 3;
        this.stunT = 0.7;
        this.time = Math.max(0.5, this.time - 3);
        this.combo = 0;
        this.emit('caught', { x: this.rac.x, z: this.rac.z });
      }
    }
  }

  wreckVan(v) {
    v.dead = true;
    v.wait = v.gold ? 1e9 : 7;
    const coins = Math.round((v.gold ? 60 : 10) * (1 + 0.1 * this.up.value));
    this.coins += coins;
    this.addCombo();
    this.emit('van', { x: v.x, z: v.z, coins, gold: v.gold, vx: this.ball.vx, vz: this.ball.vz });
    this.feed(15);
  }
}
