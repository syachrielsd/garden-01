// Moonpetal Garden — tuning, crops, seasons and layout.
// One job: every number the rest of the game reads lives here.

export const GAME_TITLE = 'Moonpetal Garden';
export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// Coins the player must hold (coins + harvest value) by the end of day 28.
export const COIN_GOAL = 400;
export const START_COINS = 40;
export const DAYS_PER_SEASON = 7;
export const TOTAL_DAYS = 28;
export const BED_COLS = 4;
export const BED_ROWS = 3;
export const WATER_MAX = 100;
export const WATER_PER_BED = 12;
export const MOISTURE_DECAY_PER_DAY = 30;
export const MOISTURE_GROWTH_FLOOR = 25;
export const WEED_CHANCE_DRY = 0.25;

// Crops pay off on different schedules: quick small wins vs slow big ones.
export const CROPS = [
  { id: 'moonpetal', name: 'Moonpetal', days: 1, cost: 5, sell: 12,
    color: '#c084fc', dark: '#7e22ce', desc: 'Blooms overnight, glows at dusk' },
  { id: 'tomato', name: 'Tomato', days: 2, cost: 8, sell: 22,
    color: '#f87171', dark: '#b91c1c', desc: 'Steady red fruit in two days' },
  { id: 'pumpkin', name: 'Pumpkin', days: 4, cost: 15, sell: 48,
    color: '#fb923c', dark: '#c2410c', desc: 'Big and slow, worth the wait' },
  { id: 'starfruit', name: 'Starfruit', days: 6, cost: 30, sell: 95,
    color: '#facc15', dark: '#a16207', desc: 'Six days for a starry payout' },
];

export const SEASONS = [
  { id: 'spring', name: 'Spring', bonus: 'moonpetal', sky: ['#2e1a5e', '#6d28a8'], leaf: '#4ade80' },
  { id: 'summer', name: 'Summer', bonus: 'tomato', sky: ['#3b1d5e', '#9333a8'], leaf: '#22c55e' },
  { id: 'autumn', name: 'Autumn', bonus: 'pumpkin', sky: ['#3a1650', '#7c2d6e'], leaf: '#f59e0b' },
  { id: 'winter', name: 'Winter', bonus: 'starfruit', sky: ['#1a1440', '#4c1d95'], leaf: '#93c5fd' },
];

// The season bonus crop sells for +50%: planting it is the real choice
// between quick cash now and the season's bigger reward.
export const SEASON_BONUS_MULT = 1.5;

export const STAGE_NAMES = ['Seed', 'Sprout', 'Growing', 'Flowering', 'Ripe'];

// Fixed layout so input hit-testing and rendering always agree.
export const LAYOUT = {
  topH: 56,
  garden: { x: 24, y: 72, w: 196, h: 170, gapX: 16, gapY: 14 },
  panel: { x: 880, y: 72, w: 376 },
  calendar: { y: 72, h: 128 },
  tools: { y: 212, h: 88 },
  seeds: { y: 312, h: 208 },
  harvest: { y: 532, h: 108 },
  endDay: { y: 652, h: 64 },
  help: { y: 728, h: 56 },
  bottom: { y: 624, h: 136 },
};

export function cropById(id) {
  return CROPS.find((c) => c.id === id) || null;
}

export function seasonOfDay(day) {
  const idx = Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
  return SEASONS[idx];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function sellPrice(crop, day) {
  const bonus = seasonOfDay(day).bonus === crop.id;
  return Math.round(crop.sell * (bonus ? SEASON_BONUS_MULT : 1));
}
