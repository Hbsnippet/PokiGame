import * as THREE from 'three';
import * as C from './config.js';
import * as M from './models.js';

const V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), MX = new THREE.Matrix4(), COL = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const CHUNKS = 420, PUFFS = 48, LINKS = 16, JUNK = 44, TRAIL = 16;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

const PROP_COLORS = {
  flower: ['#ff5d8f', '#3f9a45'], can: ['#8d99ae', '#5f6b82'], cone: ['#ff7a1a', '#ffffff'], hydrant: ['#f03e3e', '#ffd43b'],
  tnt: ['#f0372f', '#ffc22e', '#ffffff', '#ff7a1a'],
  mailbox: ['#3b82f6', '#ff5d5d'], fence: ['#ffffff'], bench: ['#c47a3c'], lamp: ['#fff3a6', '#3a3550'], van: ['#ffffff', '#ff5d3a', '#3a3550'],
};
const LANDMARK_COLORS = {
  duck: ['#ffd21f', '#ff8a1f', '#43b9ee'], donut: ['#ff6fae', '#d9924e', '#ffffff', '#4bd6f0'], snowman: ['#ffffff', '#e2404c', '#a9c6ea'],
  castle: ['#f1e4cf', '#6c4bb0', '#ff4d6d'], robot: ['#e9edff', '#ff4f9a', '#29f0e6'], rocket: ['#ffffff', '#ff5a3d', '#4bd6c0'],
};

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(42, 1, 4, 260);
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.hemi = new THREE.HemisphereLight('#ffffff', '#c9b8a8', 1.9);
    this.sun = new THREE.DirectionalLight('#fff3d6', 2.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.06;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.town = new THREE.Group();
    this.scene.add(this.town);

    this.hero = M.raccoon(this.mat);
    this.scene.add(this.hero);

    this.ballSpin = new THREE.Group();
    this.ballMat = new THREE.MeshLambertMaterial();
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), this.ballMat);
    sphere.castShadow = true;
    this.ballSpin.add(sphere);
    this.scene.add(this.ballSpin);
    const cube = new THREE.BoxGeometry(1, 1, 1);
    this.junk = this.inst(cube, new THREE.MeshLambertMaterial(), JUNK, this.ballSpin);
    for (let i = 0; i < JUNK; i++) {
      const y = 1 - ((i + 0.5) / JUNK) * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y);
      V.set(Math.cos(a) * q, y, Math.sin(a) * q);
      this.junk.setMatrixAt(i, MX.compose(V, Q.setFromEuler(new THREE.Euler(i, i * 2, i * 3)), S.set(0.3, 0.17, 0.24)));
      this.junk.setColorAt(i, COL.set('#8d99ae'));
    }
    this.junk.count = 0;
    this.junkNext = 0;

    this.links = this.inst(M.torus(0.17, 0.06, 6, 10), new THREE.MeshLambertMaterial({ color: '#4a4d66' }), LINKS);
    this.chunks = this.inst(cube, new THREE.MeshLambertMaterial(), CHUNKS);
    this.chunks.castShadow = false;
    this.bits = Array.from({ length: CHUNKS }, () => ({ on: false }));
    this.bitNext = 0;
    this.puffs = this.inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.55, depthWrite: false }), PUFFS);
    this.puffs.castShadow = false;
    this.puffBits = Array.from({ length: PUFFS }, () => ({ on: false }));
    this.puffNext = 0;
    for (const m of [this.chunks, this.puffs]) for (let i = 0; i < m.count; i++) { m.setMatrixAt(i, ZERO); m.setColorAt(i, COL.set('#fff')); }

    this.trailPts = [];
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * 8), 4));
    const ix = [];
    for (let i = 0; i < TRAIL - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    tg.setIndex(ix);
    this.trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.trail.frustumCulled = false;
    this.scene.add(this.trail);

    const arrow = new THREE.Shape();
    arrow.moveTo(0, 1.1); arrow.lineTo(0.8, -0.5); arrow.lineTo(0, -0.15); arrow.lineTo(-0.8, -0.5);
    this.arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrow).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3d6e', side: THREE.DoubleSide, depthTest: false, transparent: true }));
    this.arrow.renderOrder = 5;
    this.scene.add(this.arrow);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.2, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthTest: false }));
    this.ring.renderOrder = 4;
    this.scene.add(this.ring);

    this.vanGeo = M.vanModel();
    this.goldGeo = M.goldModel();

    // second ball and its chain
    this.twin = new THREE.Group();
    const small = new THREE.Mesh(sphere.geometry, this.ballMat);
    small.castShadow = true;
    this.twinRod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 6).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#4a4d66' }));
    this.twin.add(small);
    this.scene.add(this.twin, this.twinRod);

    // landmark attacks: thrown models, warning circles on the ground, one laser
    const flat = (g, o) => new THREE.Mesh(g.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o }));
    this.shotGeo = M.shotModels();
    this.shotPool = Array.from({ length: 18 }, () => {
      const m = new THREE.Mesh(this.shotGeo.lob, this.mat);
      m.castShadow = true;
      const warn = new THREE.Group();
      warn.add(flat(new THREE.RingGeometry(0.9, 1, 32), { color: '#ff2d4a' }), flat(new THREE.CircleGeometry(0.95, 32), { color: '#ff2d4a', opacity: 0.45 }));
      warn.position.y = 0.12;
      this.scene.add(m, warn);
      return { m, warn };
    });
    this.beam = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: '#ff2d6a', transparent: true, opacity: 0.8 }));
    this.scene.add(this.beam);
    this.bolt = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: '#fff36b' }));
    this.scene.add(this.bolt);
    this.boltT = 0;
    // shockwave rings
    this.waves = Array.from({ length: 10 }, () => {
      const m = flat(new THREE.RingGeometry(0.8, 1, 36), { color: '#ffb02e', opacity: 0 });
      m.position.y = 0.4;
      this.scene.add(m);
      return { m, t: 1, r: 1 };
    });
    this.waveNext = 0;
    this.shake = 0;
    this.look = new THREE.Vector3();
    this.quality = 2;
    this.slow = 0;
    this.skins = {};
    this.resize();
  }

  inst(geo, mat, n, parent = this.scene) {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.frustumCulled = false;
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  setSkin(id) {
    this.skins[id] ||= M.ballTexture(id);
    this.ballMat.map = this.skins[id];
    this.ballMat.needsUpdate = true;
  }

  load(sim) {
    this.sim = sim;
    const t = C.townFor(sim.level);
    if (this.townId !== t.id) {
      this.models && Object.values(this.models).flat().forEach((g) => g.dispose());
      this.ground?.material.map.dispose();
      this.models = M.propModels(t);
      this.townId = t.id;
      this.groundTex = M.groundTexture(t, C);
    }
    this.town.children.slice().forEach((m) => { this.town.remove(m); m.dispose?.(); });
    this.scene.background = new THREE.Color(t.sky);
    this.scene.fog = new THREE.Fog(t.sky, 70, 170);
    this.sun.color.set(t.sun);
    this.hemi.groundColor.set(t.grass).lerp(COL.set('#ffffff'), 0.4);
    const W = C.HALF * 2;
    const ground = (this.ground = new THREE.Mesh(new THREE.PlaneGeometry(W, W).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: this.groundTex })));
    ground.receiveShadow = true;
    const slab = new THREE.Mesh(M.merge([
      M.part(M.box(W + 2, 1.4, W + 2, 0.4), t.walk, 0, -0.75, 0), M.part(M.box(W, 7, W, 0), new THREE.Color(t.road).multiplyScalar(0.75), 0, -4.8, 0),
    ]), this.mat);
    slab.position.y = -0.3; // well below the ground so the two never flicker
    this.town.add(ground, slab);

    // One instanced mesh per model variant.
    const groups = new Map();
    for (const o of sim.objs) {
      if (o.dead) continue;
      const list = this.models[o.type];
      const g = list[Math.floor(o.tint * list.length)];
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(o);
    }
    for (const [g, list] of groups) {
      const m = this.inst(g, this.mat, list.length, this.town);
      m.receiveShadow = true;
      list.forEach((o, i) => {
        o.mesh = m;
        o.idx = i;
        o.shakeT = 0;
        this.place(o);
        m.setColorAt(i, COL.set('#fff'));
      });
    }
    this.shaking = new Set();
    this.vanMeshes = sim.vans.map((v) => {
      const m = new THREE.Mesh(v.gold ? this.goldGeo : this.vanGeo, this.mat);
      m.castShadow = true;
      this.town.add(m);
      return m;
    });
    this.pickupMeshes = sim.pickups.map((p) => {
      const g = new THREE.Group();
      const s = M.iconSprite(p.kind);
      s.scale.setScalar(2.6);
      const r = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.8 }));
      r.position.y = 0.06;
      g.add(s, r);
      g.position.set(p.x, 0, p.z);
      g.userData.s = s;
      this.town.add(g);
      return g;
    });
    this.bits.forEach((b, i) => { b.on = false; this.chunks.setMatrixAt(i, ZERO); });
    this.puffBits.forEach((b, i) => { b.on = false; this.puffs.setMatrixAt(i, ZERO); });
    this.trailPts.length = 0;
    this.junk.count = 0;
    this.junkNext = 0;
    this.winT = 0;
    this.boltT = 0;
    this.bossHop = 0;
    this.waves.forEach((w) => { w.t = 1; });
    this.camReady = false;
    this.waiting = true;
    this.intro = 1;
    this.lastBall = { x: sim.ball.x, z: sim.ball.z };
  }

  place(o, wob = 0) {
    const f = 0.62 + 0.38 * (o.hp / o.max);
    Q.setFromEuler(new THREE.Euler(Math.sin(wob * 31) * wob * 0.12, o === this.sim.landmark ? this.sim.boss.a : (o.rot * Math.PI) / 2, Math.cos(wob * 37) * wob * 0.12));
    V.set(o.x, 0, o.z);
    const hop = o === this.sim.landmark ? Math.sin((this.bossHop || 0) * Math.PI) * 0.16 : 0;
    S.set(1 + (1 - f) * 0.18 + wob * 0.05 + hop, f - hop * 1.3, 1 + (1 - f) * 0.18 + wob * 0.05 + hop);
    o.mesh.setMatrixAt(o.idx, MX.compose(V, Q, S));
    o.mesh.instanceMatrix.needsUpdate = true;
  }

  colorsOf(o) {
    if (o.type === 'landmark') return LANDMARK_COLORS[this.townId];
    if (PROP_COLORS[o.type]) return PROP_COLORS[o.type];
    const t = C.townFor(this.sim.level), i = Math.floor(o.tint * 3);
    if (o.type === 'tree') return [t.leaf, '#8a5a3a'];
    if (o.type === 'car') return [['#ff4d4d', '#ffc531', '#3fb8ff'][i], '#7fd4ff', '#3a3550'];
    return [t.walls[i], t.roofs[i], '#7fd4ff', t.walls[i]];
  }

  burst(x, z, h, spread, n, colors, vx = 0, vz = 0, size = 0.4) {
    if (this.quality === 0) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const b = this.bits[this.bitNext];
      const k = this.bitNext;
      this.bitNext = (this.bitNext + 1) % CHUNKS;
      const a = Math.random() * 6.28, p = Math.random();
      Object.assign(b, {
        on: true, t: 0, x: x + (Math.random() - 0.5) * spread * 2, y: 0.3 + Math.random() * h, z: z + (Math.random() - 0.5) * spread * 2,
        vx: Math.cos(a) * (2 + p * 7) + vx * 0.4, vy: 4 + Math.random() * 9, vz: Math.sin(a) * (2 + p * 7) + vz * 0.4,
        s: size * (0.5 + Math.random()), rx: Math.random() * 6, ry: Math.random() * 6, w: (Math.random() - 0.5) * 16, home: 0.45 + Math.random() * 0.5,
      });
      b.c = colors[i % colors.length];
      this.chunks.setColorAt(k, COL.set(b.c));
    }
    this.chunks.instanceColor.needsUpdate = true;
  }

  wave(x, z, r, color) {
    const w = this.waves[this.waveNext];
    this.waveNext = (this.waveNext + 1) % this.waves.length;
    Object.assign(w, { t: 0, r });
    w.m.position.set(x, 0.4, z);
    w.m.material.color.set(color);
  }

  puff(x, y, z, s, color = '#fff') {
    const k = this.puffNext;
    this.puffNext = (k + 1) % PUFFS;
    Object.assign(this.puffBits[k], { on: true, t: 0, x, y, z, s, vx: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3 });
    this.puffs.setColorAt(k, COL.set(color));
    this.puffs.instanceColor.needsUpdate = true;
  }

  event(e) {
    if (e.type === 'smash') {
      const o = e.o, big = o.p.tier;
      o.mesh.setMatrixAt(o.idx, ZERO);
      o.mesh.instanceMatrix.needsUpdate = true;
      this.shaking.delete(o);
      const n = [5, 9, 24, 36, 50, 64, 200][big];
      this.burst(o.x, o.z, o.p.h, Math.min(o.hx, 4), n, this.colorsOf(o), e.vx, e.vz, [0.28, 0.4, 0.6, 0.75, 0.85, 0.95, 1.1][big]);
      for (let i = 0; i < [0, 2, 6, 7, 8, 9, 18][big]; i++) this.puff(o.x + (Math.random() - 0.5) * o.hx * 2, Math.random() * o.p.h * 0.4 + 0.5, o.z + (Math.random() - 0.5) * o.hz * 2, 0.8 + big * 0.35);
      this.shake = Math.max(this.shake, [0.05, 0.15, 0.45, 0.6, 0.75, 0.9, 2][big]);
    } else if (e.type === 'hit') {
      e.o.shakeT = 1;
      this.shaking.add(e.o);
      this.burst(e.x, e.z, this.sim.ball.r * 1.5, 0.5, Math.min(12, 4 + e.o.p.tier * 2), this.colorsOf(e.o), 0, 0, 0.35);
      this.shake = Math.max(this.shake, Math.min(0.5, e.speed * 0.012));
    } else if (e.type === 'van') {
      this.burst(e.x, e.z, 2, 1, 26, e.gold ? ['#ffc926', '#ffe27a', '#ffffff'] : PROP_COLORS.van, e.vx, e.vz, 0.5);
      for (let i = 0; i < 6; i++) this.puff(e.x, 1, e.z, 1.3, '#ffd9a0');
      this.shake = Math.max(this.shake, 0.6);
    } else if (e.type === 'caught') {
      this.burst(e.x, e.z, 1.5, 0.5, 10, ['#ffe03d', '#ffffff'], 0, 0, 0.3);
      this.shake = Math.max(this.shake, 0.5);
    } else if (e.type === 'blast') {
      this.wave(e.x, e.z, e.r, e.quake ? '#8fe9ff' : '#ffb02e');
      if (!e.quake) for (let i = 0; i < 7; i++) this.puff(e.x + (Math.random() - 0.5) * 4, 0.6 + Math.random() * 2, e.z + (Math.random() - 0.5) * 4, 1.5, ['#ff7a1a', '#ffc22e', '#fff3a6'][i % 3]);
      this.shake = Math.max(this.shake, 0.5);
    } else if (e.type === 'land') {
      this.wave(e.x, e.z, e.r * 1.2, e.ice ? '#9fdcff' : '#ff5a6e');
      this.burst(e.x, e.z, 0.8, 0.8, 10, e.ice ? ['#d9f1ff', '#9fdcff'] : ['#fff6da', '#ff8a1f'], 0, 0, 0.4);
      this.shake = Math.max(this.shake, 0.3);
    } else if (e.type === 'parry' || e.type === 'fizz') {
      this.burst(e.x, e.z, 1.5, 0.5, 12, ['#ff6fae', '#ffffff', '#ffc926'], 0, 0, 0.35);
    } else if (e.type === 'ouch') {
      this.burst(e.x, e.z, 1.5, 0.4, 12, e.ice ? ['#9fdcff', '#ffffff'] : ['#ffe03d', '#ff5a6e'], 0, 0, 0.3);
      this.shake = 0.9;
    } else if (e.type === 'dash') {
      for (let i = 0; i < 5; i++) this.puff(e.x + (Math.random() - 0.5), 0.5, e.z + (Math.random() - 0.5), 0.9);
    } else if (e.type === 'zap') {
      const a = this.sim.rac;
      V.set(e.o.x, Math.min(4, e.o.p.h * 0.6), e.o.z);
      this.bolt.position.set(a.x, 3, a.z);
      this.bolt.lookAt(V);
      this.bolt.scale.set(0.22, 0.22, this.bolt.position.distanceTo(V));
      this.boltT = 0.13;
    } else if (e.type === 'attack') this.bossHop = 1;
    else if (e.type === 'grow') {
      this.pop = 1;
      for (let i = 0; i < 5; i++) this.puff(this.sim.ball.x, 0.8, this.sim.ball.z, 1, '#fff3a6');
    }
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    const cap = [1, 1.4, 2][this.quality ?? 2];
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, cap));
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    // Keep a similar amount of town in view on tall and wide screens.
    this.cam.fov = w / h < 1 ? 56 : 42;
    this.cam.updateProjectionMatrix();
  }

  // Drop quality when the device can't keep up.
  watch(dt) {
    if (this.quality === 0) return;
    this.slow = dt > 1 / 42 ? this.slow + dt : Math.max(0, this.slow - dt * 0.7);
    if (this.slow < 1.5) return;
    this.slow = 0;
    this.quality--;
    if (this.quality === 0) {
      this.r.shadowMap.enabled = false;
      this.sun.castShadow = false;
      this.scene.traverse((o) => o.material && (o.material.needsUpdate = true));
    }
    this.resize();
  }

  project(x, y, z) {
    V.set(x, y, z).project(this.cam);
    return [((V.x + 1) / 2) * innerWidth, ((1 - V.y) / 2) * innerHeight];
  }

  draw(dt, now) {
    const { sim } = this, a = sim.rac, b = sim.ball;

    // hero
    const h = this.hero, u = h.userData, sp = Math.hypot(a.vx, a.vz);
    const size = 1.15 + 0.045 * (sim.ballLvl - 1);
    h.position.set(a.x, 0, a.z);
    h.rotation.y = a.a;
    h.scale.setScalar(size);
    this.walk = (this.walk || 0) + sp * dt * 1.7;
    const sw = Math.sin(this.walk) * Math.min(1, sp / 5);
    u.legs[0].rotation.x = sw * 1.1;
    u.legs[1].rotation.x = -sw * 1.1;
    const win = sim.over === 'win';
    u.arms[0].rotation.set(win ? 3 : -0.5 - sw * 0.7, 0, -0.5);
    u.arms[1].rotation.set(win ? 3 : -0.5 + sw * 0.7, 0, 0.5);
    u.body.rotation.x = Math.min(0.25, sp * 0.02) + (sim.dashT > 0 ? 0.6 : 0);
    h.visible = sim.safeT <= 0 || sim.over || Math.sin(now * 40) > -0.3;
    if (sp > 8 && (this.dustT = (this.dustT || 0) + dt) > 0.16) { this.dustT = 0; this.puff(a.x, 0.25, a.z, 0.45); }
    u.head.rotation.set(0, sim.stunT > 0 ? Math.sin(now * 30) * 0.6 : 0, Math.sin(this.walk * 0.5) * 0.07);
    u.head.position.y = 1.5 + Math.abs(sw) * 0.07;
    u.tail.rotation.set(-0.5 - Math.min(0.5, sp * 0.04), Math.sin(now * 6) * 0.35, 0);
    if (this.waiting) u.head.rotation.set(0, Math.sin(now * 1.5) * 0.3, Math.sin(now * 2.2) * 0.1);
    if (win) h.position.y = Math.abs(Math.sin(now * 8)) * 0.9;

    // ball rolls along the ground
    this.pop = Math.max(0, (this.pop || 0) - dt * 3.5);
    const mx = b.x - this.lastBall.x, mz = b.z - this.lastBall.z, moved = Math.hypot(mx, mz);
    if (moved > 1e-4) this.ballSpin.quaternion.premultiply(Q.setFromAxisAngle(V.set(mz / moved, 0, -mx / moved), moved / b.r));
    this.lastBall.x = b.x;
    this.lastBall.z = b.z;
    const br = b.r * (1 + Math.sin(this.pop * Math.PI) * 0.3);
    this.ballSpin.position.set(b.x, br, b.z);
    this.ballSpin.scale.setScalar(br);

    this.ballMat.emissive.set(sim.feverT > 0 ? '#ff5a1f' : '#000000').multiplyScalar(sim.feverT > 0 ? 0.55 + Math.sin(now * 18) * 0.2 : 0);
    if (sim.feverT > 0 && Math.random() < dt * 30) this.puff(b.x, b.r * 1.4, b.z, b.r * 0.6, Math.random() < 0.5 ? '#ff7a1a' : '#ffc22e');

    const tw = sim.twin;
    this.twin.visible = this.twinRod.visible = !!sim.perks.twin && tw.on;
    if (this.twin.visible) {
      this.twin.position.set(tw.x, tw.r, tw.z);
      this.twin.scale.setScalar(tw.r);
      this.twin.rotation.x += dt * 9;
      this.twinRod.position.set((tw.x + a.x) / 2, 1, (tw.z + a.z) / 2);
      this.twinRod.rotation.y = Math.atan2(tw.x - a.x, tw.z - a.z);
      this.twinRod.scale.z = Math.hypot(tw.x - a.x, tw.z - a.z);
    }

    this.drawShots(dt, now);

    // chain
    const y0 = 1.1 * size, y1 = b.r;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, len = Math.max(0.1, d - b.r * 0.85);
    const sag = Math.max(0, sim.chain - d) * 0.35;
    const yaw = Math.atan2(dx, dz);
    for (let i = 0; i < LINKS; i++) {
      const t = i / (LINKS - 1);
      V.set(a.x + (dx / d) * len * t, Math.max(0.12, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag), a.z + (dz / d) * len * t);
      Q.setFromEuler(new THREE.Euler(0, yaw + Math.PI / 2, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(V.clone().set(1, 0, 0), i % 2 ? Math.PI / 2 : 0));
      const s = Math.min(2.2, Math.max(1, (len / LINKS) * 3.1));
      this.links.setMatrixAt(i, MX.compose(V, Q, S.set(s, Math.min(s, 1.4), Math.min(s, 1.4))));
    }
    this.links.instanceMatrix.needsUpdate = true;

    // swoosh behind the ball
    const bs = Math.hypot(b.vx, b.vz);
    this.trailT = (this.trailT || 0) + dt;
    if (this.trailT > 1 / 60 || !this.trailPts.length) {
      this.trailT = 0;
      this.trailPts.unshift({ x: b.x, z: b.z, p: Math.min(1, Math.max(0, bs - 9) / 14), r: b.r });
      if (this.trailPts.length > TRAIL) this.trailPts.pop();
    }
    const tp = this.trail.geometry.attributes.position, tc = this.trail.geometry.attributes.color;
    COL.set(sim.feverT > 0 ? '#ff8a1f' : sim.whipT > 0 ? '#8fe9ff' : sim.spinT > 0 ? '#ff4f8b' : sim.giantT > 0 ? '#a46bff' : '#ffffff');
    for (let i = 0; i < TRAIL; i++) {
      const p = this.trailPts[Math.min(i, this.trailPts.length - 1)];
      const f = 1 - i / (TRAIL - 1);
      tp.setXYZ(i * 2, p.x, p.r + p.r * 0.75 * f, p.z);
      tp.setXYZ(i * 2 + 1, p.x, p.r - p.r * 0.75 * f, p.z);
      tc.setXYZW(i * 2, COL.r, COL.g, COL.b, f * p.p * 0.6);
      tc.setXYZW(i * 2 + 1, COL.r, COL.g, COL.b, f * p.p * 0.6);
    }
    tp.needsUpdate = tc.needsUpdate = true;

    // the landmark turns to face you
    this.bossHop = Math.max(0, (this.bossHop || 0) - dt * 2.6);
    if (sim.boss.awake && !sim.landmark.dead) this.place(sim.landmark, sim.landmark.shakeT || 0);

    // damaged buildings wobble
    for (const o of this.shaking) {
      o.shakeT = Math.max(0, o.shakeT - dt * 4);
      this.place(o, o.shakeT);
      o.mesh.setColorAt(o.idx, COL.setScalar(1 + o.shakeT * 0.9));
      o.mesh.instanceColor.needsUpdate = true;
      if (!o.shakeT) this.shaking.delete(o);
    }

    // rubble flies out, then gets sucked onto the ball
    let dirty = false;
    for (let i = 0; i < CHUNKS; i++) {
      const c = this.bits[i];
      if (!c.on) continue;
      dirty = true;
      c.t += dt;
      if (c.t < c.home || win) {
        c.vy -= 30 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        if (c.y < c.s / 2) { c.y = c.s / 2; c.vy *= -0.35; c.vx *= 0.7; c.vz *= 0.7; }
      } else {
        const k = Math.min(1, dt * (5 + (c.t - c.home) * 22));
        c.x += (b.x - c.x) * k; c.y += (b.r - c.y) * k; c.z += (b.z - c.z) * k;
        if (Math.hypot(b.x - c.x, b.z - c.z) < b.r * 0.9) {
          c.on = false;
          this.chunks.setMatrixAt(i, ZERO);
          this.stick(c.c);
          continue;
        }
      }
      if (win && c.t > 4) { c.on = false; this.chunks.setMatrixAt(i, ZERO); continue; }
      c.rx += c.w * dt; c.ry += c.w * dt * 0.7;
      V.set(c.x, c.y, c.z);
      this.chunks.setMatrixAt(i, MX.compose(V, Q.setFromEuler(new THREE.Euler(c.rx, c.ry, 0)), S.set(c.s, c.s * 0.7, c.s * 0.85)));
    }
    if (dirty) this.chunks.instanceMatrix.needsUpdate = true;
    dirty = false;
    for (let i = 0; i < PUFFS; i++) {
      const p = this.puffBits[i];
      if (!p.on) continue;
      dirty = true;
      p.t += dt * 1.8;
      if (p.t >= 1) { p.on = false; this.puffs.setMatrixAt(i, ZERO); continue; }
      p.x += p.vx * dt; p.z += p.vz * dt; p.y += dt * 1.6;
      this.puffs.setMatrixAt(i, MX.compose(V.set(p.x, p.y, p.z), Q.identity(), S.setScalar(p.s * Math.sin(Math.sqrt(p.t) * Math.PI))));
    }
    if (dirty) this.puffs.instanceMatrix.needsUpdate = true;

    sim.vans.forEach((v, i) => {
      const m = this.vanMeshes[i];
      m.visible = !v.dead && v.wait <= 0;
      m.position.set(v.x, Math.abs(Math.sin(now * 14 + i)) * 0.08, v.z);
      m.rotation.y = v.a;
    });
    sim.pickups.forEach((p, i) => {
      const g = this.pickupMeshes[i];
      g.visible = !p.taken;
      g.userData.s.position.y = 1.9 + Math.sin(now * 3 + i) * 0.25;
    });

    // guide to the landmark
    const lm = sim.landmark, far = Math.hypot(lm.x - a.x, lm.z - a.z);
    this.arrow.visible = far > 15 && !sim.over && !this.waiting;
    const la = Math.atan2(lm.x - a.x, lm.z - a.z), ar = 3 + Math.sin(now * 5) * 0.2;
    this.arrow.position.set(a.x + Math.sin(la) * ar, 0.15, a.z + Math.cos(la) * ar);
    this.arrow.rotation.y = la;
    this.ring.position.set(a.x, 0.1, a.z);
    this.ring.visible = !this.waiting;

    // camera
    if (win) this.winT = Math.min(1, this.winT + dt * 0.8);
    const tall = this.cam.aspect < 1;
    // Before the first input the camera sits low, showing the raccoon and the landmark.
    const intro = (this.intro += ((this.waiting ? 1 : 0) - this.intro) * (1 - Math.exp(-4 * dt)));
    const dist = (tall ? 23 : 24) + (b.r - 0.72) * (tall ? 9.5 : 7.5) + this.winT * 8 - intro * 7;
    const ahead = win ? 0 : 0.18;
    V.set(a.x + (b.x - a.x) * 0.25 + a.vx * ahead, 1 + intro * (tall ? 3.4 : 2.4), a.z + (b.z - a.z) * 0.25 + a.vz * ahead);
    if (win) V.lerp(S.set(lm.x, 1, lm.z), 0.5 * this.winT);
    if (!this.camReady) { this.look.copy(V); this.dist = dist; this.camReady = true; }
    this.look.lerp(V, 1 - Math.exp(-6 * dt));
    this.dist += (dist - this.dist) * (1 - Math.exp(-3 * dt));
    this.shake = Math.max(0, this.shake - this.shake * dt * 6 - dt * 0.2);
    const k = this.shake * 0.55;
    const pitch = 0.98 - intro * (tall ? 0.5 : 0.62);
    this.cam.position.set(this.look.x + (Math.random() - 0.5) * k, this.look.y + Math.sin(pitch) * this.dist + (Math.random() - 0.5) * k, this.look.z + Math.cos(pitch) * this.dist);
    this.cam.up.copy(UP);
    this.cam.lookAt(this.look.x, this.look.y, this.look.z);

    const ext = this.dist * 0.95;
    const sc = this.sun.shadow.camera;
    if (Math.abs(sc.right - ext) > 1) {
      sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.near = 1; sc.far = 120;
      sc.updateProjectionMatrix();
    }
    // Snap to the shadow grid so edges don't shimmer as the camera moves.
    const g = (ext * 2) / 1024 * 4;
    const sx = Math.round(this.look.x / g) * g, sz = Math.round(this.look.z / g) * g;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx - 22, 48, sz + 16);

    this.r.render(this.scene, this.cam);
  }

  drawShots(dt, now) {
    const { sim } = this;
    let beam = null;
    this.shotPool.forEach(({ m, warn }, i) => {
      const s = sim.shots[i];
      m.visible = warn.visible = false;
      if (!s) return;
      if (s.k === 'beam') { beam = s; return; }
      if (s.k === 'lob') {
        const f = Math.max(0, s.t / s.T);
        m.geometry = s.ice ? this.shotGeo.ice : this.shotGeo.lob;
        m.visible = s.t > 0;
        m.position.set(s.x0 + (s.x - s.x0) * f, 9 * (1 - f) + Math.sin(f * Math.PI) * 9 + 0.6, s.z0 + (s.z - s.z0) * f);
        m.rotation.set(now * 7, now * 5, 0);
        m.scale.setScalar(1);
        warn.visible = true;
        warn.position.set(s.x, 0.12, s.z);
        warn.scale.set(s.r, 1, s.r);
        warn.children[1].scale.setScalar(Math.max(0.02, f));
      } else {
        m.geometry = this.shotGeo[s.k];
        m.visible = true;
        m.position.set(s.x, s.k === 'roll' ? 1.35 : 1.3, s.z);
        m.rotation.set(s.k === 'roll' ? s.t * 9 : 0, s.a, 0, 'YXZ');
        m.scale.setScalar(s.k === 'homing' ? 1.25 : 1);
        if (s.k === 'homing' && Math.random() < dt * 14) this.puff(s.x - Math.sin(s.a), 1.2, s.z - Math.cos(s.a), 0.5, '#ffd9a0');
      }
    });
    beam ||= sim.shots.find((s) => s.k === 'beam');
    this.beam.visible = !!beam;
    if (beam) {
      const hot = beam.t > beam.warn;
      this.beam.position.set(beam.x, 1.1, beam.z);
      this.beam.rotation.y = beam.a;
      this.beam.scale.set(hot ? 1.1 + Math.sin(now * 50) * 0.25 : 0.12, hot ? 0.7 : 0.12, beam.len);
      this.beam.material.opacity = hot ? 0.85 : 0.5 + Math.sin(now * 30) * 0.3;
    }
    this.boltT -= dt;
    this.bolt.visible = this.boltT > 0;
    for (const w of this.waves) {
      w.t = Math.min(1, w.t + dt * 2.8);
      w.m.visible = w.t < 1;
      w.m.scale.setScalar(Math.max(0.01, w.r * Math.sqrt(w.t)));
      w.m.material.opacity = 0.9 * (1 - w.t);
    }
  }

  stick(color) {
    this.junkNext = (this.junkNext + 1) % JUNK;
    const show = Math.min(JUNK, 2 + (this.sim.ballLvl - 1 - this.sim.up.size) * 4);
    this.junk.count = Math.max(0, show);
    this.junk.setColorAt((this.junkNext * 7) % JUNK, COL.set(color));
    this.junk.instanceColor.needsUpdate = true;
  }
}
