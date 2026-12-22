// All the numbers that decide how the game feels. Shared by the game and the balance bot.

export const ROUND_TIME = 60;
export const EXTRA_TIME = 15;
export const BLOCK = 16;
export const ROAD = 7;
export const PITCH = BLOCK + ROAD;
export const BLOCKS = 5;
export const HALF = (BLOCKS * PITCH + ROAD) / 2; // half the width of the walkable town

export const RACCOON_SPEED = 10;
export const RACCOON_R = 0.55;

export const MAX_BALL = 14;
export const ballRadius = (lvl) => 0.72 + 0.2 * (lvl - 1);
export const chainLength = (lvl) => 3.2 + 0.36 * (lvl - 1);
// Trash needed to go from ball size lvl to lvl + 1.
export const xpNeed = (lvl) => Math.round(8 * Math.pow(1.5, lvl - 1));

// hx/hz: half footprint, h: height, solid: blocks the raccoon.
export const PROPS = {
  flower:   { hx: 0.3, hz: 0.3, h: 0.7, hp: 0.3, xp: 1, coins: 0, tier: 0 },
  can:      { hx: 0.4, hz: 0.4, h: 1.1, hp: 0.4, xp: 2, coins: 1, tier: 0 },
  cone:     { hx: 0.35, hz: 0.35, h: 0.8, hp: 0.3, xp: 1, coins: 0, tier: 0 },
  hydrant:  { hx: 0.35, hz: 0.35, h: 1.0, hp: 0.6, xp: 2, coins: 1, tier: 0 },
  mailbox:  { hx: 0.35, hz: 0.35, h: 1.2, hp: 0.5, xp: 2, coins: 1, tier: 0 },
  fence:    { hx: 1.5, hz: 0.15, h: 0.9, hp: 0.6, xp: 2, coins: 0, tier: 0 },
  bench:    { hx: 0.9, hz: 0.4, h: 0.8, hp: 0.9, xp: 3, coins: 1, tier: 0 },
  lamp:     { hx: 0.25, hz: 0.25, h: 3.4, hp: 1.2, xp: 3, coins: 1, tier: 1 },
  tree:     { hx: 0.6, hz: 0.6, h: 3.4, hp: 2, xp: 4, coins: 1, tier: 1, solid: true },
  car:      { hx: 1.8, hz: 0.9, h: 1.5, hp: 4, xp: 8, coins: 3, tier: 1, solid: true },
  house:    { hx: 2.5, hz: 2.3, h: 4.2, hp: 11, xp: 20, coins: 6, tier: 2, solid: true },
  shop:     { hx: 3.4, hz: 2.6, h: 4.2, hp: 30, xp: 42, coins: 12, tier: 3, solid: true },
  flats:    { hx: 2.9, hz: 2.9, h: 7.5, hp: 70, xp: 80, coins: 20, tier: 4, solid: true },
  tower:    { hx: 3.2, hz: 3.2, h: 11, hp: 140, xp: 140, coins: 35, tier: 5, solid: true },
  landmark: { hx: 5, hz: 5, h: 13, hp: 420, xp: 0, coins: 100, tier: 6, solid: true },
};

export const landmarkHp = (level) => Math.round(480 * Math.pow(1.27, Math.min(level, 8) - 1) * Math.pow(1.075, Math.max(0, Math.min(level, 60) - 8)));
export const townToughness = (level) => 1 + 0.07 * Math.min(level - 1, 20);
export const vanCount = (level) => (level < 2 ? 0 : Math.min(1 + Math.floor(level / 2), 6));

export const UPGRADES = {
  size:  { max: 7, base: 60, grow: 1.75 },
  power: { max: 50, base: 40, grow: 1.27 },
  speed: { max: 8, base: 50, grow: 1.6 },
  value: { max: 10, base: 45, grow: 1.6 },
};
export const upgradeCost = (id, owned) =>
  Math.round((UPGRADES[id].base * Math.pow(UPGRADES[id].grow, owned)) / 5) * 5;

export const SKINS = [
  { id: 'steel', cost: 0 },
  { id: 'melon', cost: 400 },
  { id: 'hoops', cost: 900 },
  { id: 'donut', cost: 1800 },
  { id: 'eye', cost: 3500 },
  { id: 'lava', cost: 6000 },
  { id: 'planet', cost: 9000 },
  { id: 'disco', cost: 15000 },
];

// Six towns, then they repeat with tougher buildings.
export const TOWNS = [
  { id: 'duck',    grass: '#7ccf4f', road: '#6b7488', walk: '#e6dcc4', sky: '#8fdcf5', leaf: '#3fa34d', sun: '#fff3d6', roofs: ['#ff6b5e', '#ffb02e', '#3fa7f0'], walls: ['#fff4dc', '#ffe0b8', '#d8f0ff'] },
  { id: 'donut',   grass: '#f6d58a', road: '#c98f6b', walk: '#fff0d0', sky: '#6fd6e8', leaf: '#2fb58a', sun: '#fff0cf', roofs: ['#ff7bac', '#36c2c9', '#ff9a4d'], walls: ['#ffffff', '#ffe3ee', '#d9fbf4'] },
  { id: 'snowman', grass: '#dbe9fa', road: '#8fa3c4', walk: '#f7fbff', sky: '#b9d8fb', leaf: '#2f7f6d', sun: '#ffffff', roofs: ['#e2504c', '#3c6fd1', '#ffffff'], walls: ['#c98b62', '#e0aa7a', '#a8683f'] },
  { id: 'castle',  grass: '#d98e3b', road: '#7a5b6d', walk: '#e7c9a0', sky: '#ffc98a', leaf: '#e0532f', sun: '#ffe0ad', roofs: ['#6c4bb0', '#b23a48', '#2f7f86'], walls: ['#f3dfc1', '#d9c3ab', '#efc9a0'] },
  { id: 'robot',   grass: '#3c4a86', road: '#262b52', walk: '#5a68b0', sky: '#2a2f66', leaf: '#25c5b0', sun: '#cfd6ff', roofs: ['#ff4f9a', '#29e0e6', '#ffd23f'], walls: ['#6674c9', '#7d6be0', '#4c8fe0'] },
  { id: 'rocket',  grass: '#b9b3cf', road: '#77709a', walk: '#dcd7ec', sky: '#3b2a63', leaf: '#ff8f6b', sun: '#fff6ff', roofs: ['#ff6a3d', '#4bd6c0', '#f4f1ff'], walls: ['#f4f1ff', '#cfc8ea', '#ffd9c7'] },
];
export const townFor = (level) => TOWNS[(level - 1) % TOWNS.length];
