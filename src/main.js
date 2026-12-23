import * as C from './config.js';
import { Sim } from './sim.js';
import { View } from './render.js';
import { ballTexture } from './models.js';
import * as audio from './audio.js';
import * as sdk from './sdk.js';
import { t } from './i18n.js';

const $ = (id) => document.getElementById(id);
const touchy = matchMedia('(pointer: coarse)').matches;

// ---------- save ----------
const KEY = 'wreckoon1';
const save = { level: 1, coins: 0, up: { size: 0, power: 0, speed: 0, value: 0 }, skins: ['steel'], skin: 'steel', muted: false };
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s) Object.assign(save, s, { up: { ...save.up, ...s.up } });
} catch { /* private mode: play without saving */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* same */ } };

// ---------- state ----------
let view, sim;
let state = 'ready'; // ready | play | paused | ending | panel | busy
let speed = 1, freeze = 0, lastTick = 0, usedExtra = false, endT = 0;

// The first touch round starts when the finger lifts. A round started by a held thumb would be silent.
const needTap = () => !save.muted && !audio.running();

function loadLevel() {
  // A new layout every try, so a retry is never the same round.
  sim = new Sim({ level: save.level, upgrades: save.up, seed: DEBUG && window.__seed ? window.__seed : (Math.random() * 1e9) | 0 });
  view.load(sim);
  usedExtra = false;
  speed = 1;
  const x = t(C.townFor(save.level).id);
  $('bossname').textContent = `${t('town')} ${save.level}: ${x}`;
  $('goal').textContent = t('goal', { x });
  $('how').textContent = t(!touchy ? 'mouse' : needTap() ? 'tap' : 'touch');
  $('keys').textContent = save.level > 1 || touchy ? t(touchy ? 'how2' : 'how2k') : `${t('keys')} · ${t('how2k')}`;
  $('dash').hidden = !touchy;
  $('hint').classList.remove('off');
  $('panel').hidden = true;
  document.body.classList.remove('hush');
  document.body.classList.add('intro');
  state = 'ready';
  hud(true);
}

function begin() {
  if (state !== 'ready') return;
  state = 'play';
  view.waiting = false;
  document.body.classList.remove('intro');
  $('hint').classList.add('off');
  sdk.start();
}

// ---------- input ----------
const keys = new Set();
const ptr = { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0, mouse: false };
const KEYMAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };

addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && !(e.code === 'Space' && e.target.tagName === 'BUTTON')) e.preventDefault();
  audio.unlock();
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
    if (state === 'play') return pause();
    if (state === 'paused') return resume();
  }
  if (e.code === 'Space' && !e.repeat && state === 'play') return dash();
  if (!KEYMAP[e.code]) return;
  keys.add(KEYMAP[e.code]);
  ptr.mouse = false;
  begin();
});
addEventListener('keyup', (e) => keys.delete(KEYMAP[e.code]));
addEventListener('blur', () => keys.clear());
addEventListener('wheel', (e) => { if (!e.target.closest?.('#panel')) e.preventDefault(); }, { passive: false });
addEventListener('touchmove', (e) => { if (!e.target.closest?.('#panel')) e.preventDefault(); }, { passive: false });
addEventListener('contextmenu', (e) => e.preventDefault());

const canvas = $('game');
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (state === 'play' && (e.pointerType === 'mouse' || ptr.on)) dash(); // click, or tap with a second finger
  if (e.pointerType === 'mouse' || !needTap()) begin();
  if (e.pointerType === 'mouse') {
    Object.assign(ptr, { mouse: true, x: e.clientX, y: e.clientY });
    return;
  }
  if (ptr.on) return;
  Object.assign(ptr, { on: true, mouse: false, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY });
  stick();
});
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    if (state === 'play' && !keys.size && (ptr.mouse || Math.hypot(e.movementX, e.movementY) > 2)) ptr.mouse = true;
    ptr.x = ptr.on ? ptr.x : e.clientX;
    ptr.y = ptr.on ? ptr.y : e.clientY;
    return;
  }
  if (!ptr.on || e.pointerId !== ptr.id) return;
  ptr.x = e.clientX;
  ptr.y = e.clientY;
  // The stick follows the thumb so it never runs out of room.
  const dx = ptr.x - ptr.ox, dy = ptr.y - ptr.oy, d = Math.hypot(dx, dy);
  if (d > 46) { ptr.ox += (dx / d) * (d - 46); ptr.oy += (dy / d) * (d - 46); }
  stick();
});
const dash = () => { if (state === 'play') sim.dash(); };
$('dash').addEventListener('pointerdown', (e) => { e.preventDefault(); audio.unlock(); dash(); });
const lift = (e) => { if (e.pointerId === ptr.id) { ptr.on = false; ptr.id = null; stick(); } };
addEventListener('pointerup', (e) => {
  audio.unlock();
  if (e.pointerId === ptr.id) begin();
  lift(e);
});
addEventListener('pointercancel', lift);

function stick() {
  const s = $('stick');
  s.classList.toggle('on', ptr.on);
  s.style.transform = `translate(${ptr.ox}px,${ptr.oy}px)`;
  s.firstElementChild.style.transform = `translate(${ptr.x - ptr.ox}px,${ptr.y - ptr.oy}px)`;
}

function readInput() {
  const i = sim.input;
  i.x = i.z = 0;
  if (keys.size) {
    i.x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
    i.z = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0);
  } else if (ptr.on) {
    const dx = ptr.x - ptr.ox, dy = ptr.y - ptr.oy, d = Math.hypot(dx, dy);
    if (d > 6) { const m = Math.min(1, d / 34) / d; i.x = dx * m; i.z = dy * m; }
  } else if (ptr.mouse) {
    const [rx, ry] = view.project(sim.rac.x, 1, sim.rac.z);
    const dx = ptr.x - rx, dy = (ptr.y - ry) * 1.2, d = Math.hypot(dx, dy);
    if (d > 22) { const m = Math.min(1, d / 90) / d; i.x = dx * m; i.z = dy * m; }
  }
}

// ---------- hud ----------
const popEls = Array.from({ length: 14 }, () => $('pops').appendChild(document.createElement('span')));
let popNext = 0;
function pop(text, x, y, z, color = '', size = 24) {
  const [px, py] = view.project(x, y, z);
  const el = popEls[popNext];
  popNext = (popNext + 1) % popEls.length;
  el.textContent = text;
  el.style.color = color;
  el.style.fontSize = size + 'px';
  el.getAnimations().forEach((a) => a.cancel());
  el.animate([
    { transform: `translate(${px}px,${py}px) translate(-50%,-50%) scale(.4)`, opacity: 1 },
    { transform: `translate(${px}px,${py - 34}px) translate(-50%,-50%) scale(1.15)`, opacity: 1, offset: 0.25 },
    { transform: `translate(${px}px,${py - 72}px) translate(-50%,-50%) scale(1)`, opacity: 0 },
  ], { duration: 800, easing: 'ease-out' });
}
const now = () => performance.now() / 1000;
let grewAt = 0;
function shout(text, color = '#fff') {
  const b = $('big');
  b.textContent = text;
  b.style.color = color;
  b.classList.remove('go');
  void b.offsetWidth;
  b.classList.add('go');
}
const shown = {};
function set(id, v, f) { if (shown[id] !== v) { shown[id] = v; f(v); } }
function hud(force) {
  if (force) for (const k in shown) delete shown[k];
  const s = Math.ceil(sim.time);
  set('time', s, (v) => { $('time').textContent = v; $('time').classList.toggle('low', v <= 10); });
  set('coins', save.coins + sim.coins, (v) => ($('coins').textContent = v));
  set('boss', Math.round((sim.landmark.hp / sim.landmark.max) * 100), (v) => ($('bosshp').style.transform = `scaleX(${v / 100})`));
  set('lvl', sim.ballLvl, (v) => ($('balllvl').textContent = `${t('ball')} ${v >= C.MAX_BALL ? t('max') : v}`));
  const m = sim.mission;
  set('task', m.done ? 'done' : m.have, () => { $('task').textContent = `${t('m_' + m.id, { n: m.n })}  ${m.done ? '✓' : `${m.have}/${m.n}`}`; $('task').classList.toggle('done', m.done); });
  set('dash', Math.round((1 - sim.dashCool / C.DASH.cool) * 20) * 5, (v) => { $('dash').style.setProperty('--p', v + '%'); $('dash').classList.toggle('up', v === 100); });
  set('xp', Math.round((sim.ballLvl >= C.MAX_BALL ? 1 : sim.xp / C.xpNeed(sim.ballLvl)) * 100), (v) => ($('ballxp').style.transform = `scaleX(${v / 100})`));
}

// ---------- events from the simulation ----------
function handle(e) {
  view.event(e);
  if (e.type === 'smash') {
    audio.sfx.smash(e.o.p.tier, e.combo);
    if (e.o.p.tier > 1) pop(`+${e.coins}`, e.o.x, e.o.p.h * 0.6, e.o.z, '', 18 + e.o.p.tier * 5);
    if (e.combo === 10 || e.combo === 25 || (e.combo % 50 === 0 && !sim.feverT)) shout(`${t('combo')} x${e.combo}`, '#ffc926');
    if (e.o.p.tier >= 2) freeze = 0.03 + e.o.p.tier * 0.008;
  } else if (e.type === 'hit') audio.sfx.hit();
  else if (e.type === 'grow') { audio.sfx.grow(); if (now() - grewAt > 0.9) { grewAt = now(); pop(t('bigger'), sim.ball.x, sim.ball.r * 2 + 1, sim.ball.z, '#fff', 34); } }
  else if (e.type === 'pickup') { audio.sfx.pickup(); shout(t(e.kind), { spin: '#ff7fb0', giant: '#c79bff', clock: '#5ff0dc' }[e.kind]); }
  else if (e.type === 'van') { audio.sfx.smash(2, 10); if (e.gold) shout(t('gold'), '#ffc926'); pop(`+${e.coins}`, e.x, 2, e.z, '', e.gold ? 52 : 32); }
  else if (e.type === 'dash') audio.sfx.dash();
  else if (e.type === 'blast') audio.sfx.blast();
  else if (e.type === 'zap') audio.sfx.zap();
  else if (e.type === 'attack') audio.sfx.throw();
  else if (e.type === 'parry') { audio.sfx.pickup(); pop(`+${e.coins}`, e.x, 2, e.z, '', 28); }
  else if (e.type === 'ouch') { audio.sfx.caught(); pop(t('ouch'), e.x, 3, e.z, '#ff6257', 40); }
  else if (e.type === 'awake') { audio.sfx.caught(); shout(t('awake'), '#ff6257'); }
  else if (e.type === 'fever') { audio.sfx.pickup(); shout(t('fever'), '#ff8a1f'); }
  else if (e.type === 'mission') { audio.sfx.pickup(); shout(`${t('done')} +${e.pay}`, '#8df08a'); }
  else if (e.type === 'offer' && !sim.over) pickPower(e.list);
  else if (e.type === 'caught') { audio.sfx.caught(); pop(t('caught'), e.x, 3, e.z, '#ff6257', 36); }
  else if (e.type === 'win') {
    audio.sfx.win();
    speed = 0.25;
    endT = 2.4;
    state = 'ending';
    sdk.stop();
    shout(t('win', { x: t(C.townFor(sim.level).id) }), '#ffc926');
    // Bank it at once, so closing the tab here loses nothing.
    save.coins += sim.coins;
    save.level = sim.level + 1;
    store();
    sim.banked = true;
  } else if (e.type === 'lose') {
    audio.sfx.lose();
    endT = 0.7;
    state = 'ending';
    sdk.stop();
    shout(t('timeup'), '#ff6257');
  }
}

// ---------- panels ----------
const ICONS = {
  size: '<svg viewBox="0 0 34 34"><circle cx="20" cy="20" r="12" fill="#565d78" stroke="#2b2344" stroke-width="3"/><circle cx="7" cy="8" r="5" fill="#8b93ad" stroke="#2b2344" stroke-width="3"/></svg>',
  power: '<svg viewBox="0 0 34 34"><path d="M17 1l4 9 10-4-5 9 7 5-9 2 1 10-8-6-8 6 1-10-9-2 7-5-5-9 10 4z" fill="#ff5b4d" stroke="#2b2344" stroke-width="3" stroke-linejoin="round"/></svg>',
  speed: '<svg viewBox="0 0 34 34"><path d="M20 2L6 19h9l-3 13 16-19h-9z" fill="#3fb8ff" stroke="#2b2344" stroke-width="3" stroke-linejoin="round"/></svg>',
  value: '<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="13" fill="#ffc926" stroke="#2b2344" stroke-width="3"/><path d="M17 10v14M10 17h14" stroke="#2b2344" stroke-width="4" stroke-linecap="round"/></svg>',
};
const skinPics = {};
const skinPic = (id) => (skinPics[id] ||= ballTexture(id).userData.canvas.toDataURL('image/jpeg', 0.7));

function panel(html, wide) {
  state = 'panel';
  document.body.classList.add('hush');
  $('panel').innerHTML = `<div class="card ${wide ? 'wide' : ''}">${html}</div>`;
  $('panel').hidden = false;
}
const once = (id, fn) => {
  const b = $(id);
  if (b) b.onclick = async () => { if (state === 'busy') return; audio.unlock(); await fn(b); };
};

const PICS = {
  twin: '<circle cx="15" cy="27" r="11" fill="#565d78"/><circle cx="36" cy="17" r="8" fill="#8b93ad"/><path d="M23 20l6-2" fill="none"/>',
  boom: '<path d="M25 3l5 11 12-5-5 12 11 6-12 3 2 13-13-8-11 8 1-13L3 27l11-6-5-12 12 5z" fill="#ff7a1a"/><circle cx="25" cy="25" r="7" fill="#ffe03d"/>',
  chain: '<rect x="4" y="19" width="19" height="12" rx="6" fill="none" stroke-width="5"/><rect x="27" y="19" width="19" height="12" rx="6" fill="none" stroke-width="5"/><path d="M18 25h14" stroke-width="5"/>',
  zap: '<path d="M29 3L10 28h12l-5 19 23-27H27z" fill="#ffe03d"/>',
  quake: '<path d="M3 30h11l5-14 8 25 7-18 4 7h9" fill="none" stroke-width="5"/>',
  heavy: '<path d="M16 17h18l9 27H7z" fill="#565d78"/><circle cx="25" cy="11" r="7" fill="#fff"/>',
  time: '<circle cx="25" cy="26" r="19" fill="#5ff0dc"/><path d="M25 14v13l8 5M20 4h10" fill="none" stroke-width="4"/>',
};
function pickPower(list) {
  sdk.stop();
  panel(`<h1>${t('pick')}</h1><div class="perks">${list.map((p) => `<button class="perk" data-perk="${p}"><svg viewBox="0 0 50 50" stroke="#2b2344" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${PICS[p]}</svg>${t(p)}<small>${t(p + '_')}</small></button>`).join('')}</div>
    ${sdk.hasVideos ? `<button class="btn ad" id="all">🎬 ${t('all3')}</button>` : ''}`);
  keys.clear();
  ptr.on = false;
  ptr.id = null;
  stick();
  // Ignore taps for a moment: the player's thumb is still busy steering.
  const from = performance.now();
  const take = (got) => {
    sim.choose(got);
    audio.sfx.buy();
    if (sim.offer) return; // another pick was waiting; its event reopens the panel
    $('panel').hidden = true;
    document.body.classList.remove('hush');
    state = 'play';
    sdk.start();
  };
  document.querySelectorAll('[data-perk]').forEach((b) => (b.onclick = () => { if (state === 'panel' && performance.now() - from > 350) take([b.dataset.perk]); }));
  once('all', async (b) => {
    if (performance.now() - from < 350) return;
    state = 'busy';
    const ok = await sdk.rewarded();
    state = 'panel';
    if (ok) take(list);
    else b.disabled = true;
  });
}

function offerTime() {
  const left = Math.max(1, Math.ceil((sim.landmark.hp / sim.landmark.max) * 100));
  panel(`<h1>${t(left < 50 ? 'close' : 'timeup')}</h1>
    <div class="sum">${t(C.townFor(sim.level).id)}: ${t('left', { n: left })}</div>
    <div class="bar"><i style="transform:scaleX(${left / 100})"></i></div>
    <div class="acts"><button class="btn go" id="skip">${t('finish')}</button><button class="btn ad" id="more">🎬 ${t('more')}</button></div>`);
  once('skip', result);
  once('more', async (b) => {
    state = 'busy';
    const ok = await sdk.rewarded();
    state = 'panel';
    if (!ok) { b.disabled = true; return; }
    usedExtra = true;
    sim.extend(C.EXTRA_TIME);
    $('panel').hidden = true;
    document.body.classList.remove('hush');
    state = 'play';
    shout(t('more'), '#5ff0dc');
    sdk.start();
  });
}

function result() {
  const win = sim.over === 'win';
  if (!sim.banked) { save.coins += sim.coins; sim.banked = true; store(); }
  const x = t(C.townFor(sim.level).id);
  const left = Math.max(1, Math.ceil((sim.landmark.hp / sim.landmark.max) * 100));
  panel(`<h1>${win ? t('win', { x }) : t(left < 50 ? 'close' : 'timeup')}</h1>
    <div class="sum"><span><b class="coin"></b>+<em id="got" style="font-style:normal">${sim.coins}</em></span>${win ? '' : `<span>${t('left', { n: left })}</span>`}<span>= <b class="coin"></b><em id="bank" style="font-style:normal"></em></span></div>
    <div class="ups" id="ups"></div><div class="skins" id="skins"></div>
    <div class="acts"><button class="btn go" id="next">${t(win ? 'next' : 'retry')}</button>${sim.coins && sdk.hasVideos ? `<button class="btn ad" id="dbl">🎬 ${t('double')}</button>` : ''}</div>`, true);
  shop();
  once('next', async () => {
    state = 'busy';
    await sdk.commercial();
    loadLevel();
  });
  once('dbl', async (b) => {
    state = 'busy';
    const ok = await sdk.rewarded();
    state = 'panel';
    b.disabled = true;
    if (!ok) return;
    save.coins += sim.coins;
    store();
    $('got').textContent = sim.coins * 2;
    b.textContent = `+${sim.coins}`;
    audio.sfx.win();
    shop();
  });
}

function shop() {
  $('bank').textContent = save.coins;
  $('ups').innerHTML = Object.keys(C.UPGRADES).map((id) => {
    const n = save.up[id], full = n >= C.UPGRADES[id].max, cost = C.upgradeCost(id, n);
    return `<button class="up ${!full && cost <= save.coins ? 'can' : ''}" data-up="${id}">${ICONS[id]}<span>${t(id)}</span><b>${full ? t('max') : `<i class="coin"></i>${cost}`}</b></button>`;
  }).join('');
  const at = $('skins').scrollLeft;
  $('skins').innerHTML = C.SKINS.map(({ id, cost }) => {
    const own = save.skins.includes(id);
    return `<button class="skin ${save.skin === id ? 'on' : ''} ${own ? '' : 'lock'}" data-skin="${id}" aria-label="${t('ball')} ${id}"><i style="background-image:url(${skinPic(id)})"></i><span>${own ? '✓' : `<b class="coin"></b>${cost}`}</span></button>`;
  }).join('');
  $('skins').scrollLeft = at;
}
$('panel').addEventListener('click', (e) => {
  if (state !== 'panel') return;
  const up = e.target.closest('[data-up]')?.dataset.up, skin = e.target.closest('[data-skin]')?.dataset.skin;
  if (up) {
    const cost = C.upgradeCost(up, save.up[up]);
    if (save.up[up] >= C.UPGRADES[up].max || cost > save.coins) return;
    save.coins -= cost;
    save.up[up]++;
  } else if (skin) {
    if (!save.skins.includes(skin)) {
      const { cost } = C.SKINS.find((s) => s.id === skin);
      if (cost > save.coins) return;
      save.coins -= cost;
      save.skins.push(skin);
    }
    save.skin = skin;
    view.setSkin(skin);
  } else return;
  audio.sfx.buy();
  store();
  shop();
});

function pause() {
  if (state !== 'play') return;
  sdk.stop();
  panel(`<h1>${t('paused')}</h1><div class="acts"><button class="btn go" id="res">${t('resume')}</button></div>`);
  state = 'paused';
  once('res', resume);
}
function resume() {
  $('panel').hidden = true;
  document.body.classList.remove('hush');
  state = 'play';
  sdk.start();
}
$('pause').onclick = () => { audio.unlock(); pause(); $('pause').blur(); };
const muteIcon = () => ($('mute').innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z"/>${save.muted ? '<path d="M16 9l6 6M22 9l-6 6" fill="none" stroke-width="2.5"/>' : '<path d="M16 8q4 4 0 8M19 5q6 7 0 14" fill="none" stroke-width="2.5"/>'}</svg>`);
$('mute').onclick = () => { audio.unlock(); save.muted = !save.muted; audio.setMuted(save.muted); muteIcon(); store(); $('mute').blur(); };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pause(); if (state !== 'busy') audio.hold(true); } else if (state !== 'busy') audio.hold(false);
});

// ---------- loop ----------
let last = 0, lastIn = { x: 0, z: 0 };
function tick(ms) {
  if (!(DEBUG && window.__manual)) requestAnimationFrame(tick);
  const now = ms / 1000, raw = Math.min(0.25, now - last || 0), real = Math.min(0.05, raw);
  last = now;
  if (state === 'paused') return;
  let dt = real * speed;
  if (freeze > 0) { freeze -= real; dt *= 0.12; }
  if (state === 'play') {
    view.watch(raw);
    if (DEBUG && window.__bot) window.__bot(sim);
    else readInput();
    const n = Math.ceil(dt / (1 / 60) - 0.01) || 1;
    // Spread the change in input over the sub-steps, so circles read the same at 30 and 120 fps.
    const { x, z } = sim.input;
    for (let i = 1; i <= n && !sim.over; i++) {
      sim.input.x = lastIn.x + ((x - lastIn.x) * i) / n;
      sim.input.z = lastIn.z + ((z - lastIn.z) * i) / n;
      sim.step(dt / n);
    }
    lastIn = { x, z };
    const s = Math.ceil(sim.time);
    if (s <= 5 && s > 0 && s !== lastTick) audio.sfx.tick();
    lastTick = s;
    const ev = sim.events;
    sim.events = [];
    ev.forEach(handle);
    hud();
  } else if (state === 'ending') {
    speed = Math.min(1, speed + real * 0.5);
    if ((endT -= real) <= 0) sim.over === 'lose' && !usedExtra && sdk.hasVideos ? offerTime() : result();
  }
  view.draw(dt, now);
}

async function boot() {
  view = new View(canvas);
  addEventListener('resize', () => view.resize());
  audio.setMuted(save.muted);
  muteIcon();
  view.setSkin(save.skin);
  await Promise.all([sdk.init(), document.fonts?.load('20px "Lilita One"').catch(() => {})]);
  loadLevel();
  sdk.loaded();
  requestAnimationFrame(tick);
  if (DEBUG) window.__game = { get sim() { return sim; }, get state() { return state; }, save, view, tick, begin, loadLevel };
}
boot();
