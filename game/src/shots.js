// Moonpetal Garden — staged screenshot scenes. One job: play the REAL
// rules forward from a fresh world with a simple autopilot, so each
// screenshot is exactly what real play looks like. Same seed, same frame.

import { CROPS, WATER_PER_BED } from './config.js';
import {
  tillBed, plantBed, waterBed, harvestBed, buySeed, refillWater,
  sellHarvest, endDay, isRipe,
} from './world.js';

const PLANT_ORDER = ['moonpetal', 'tomato', 'pumpkin', 'starfruit'];

// Water a bed, refilling the can at the well first when it runs low —
// a real player does the same, and it keeps every bed moist (moisture
// carries into tomorrow) instead of leaving dry beds to sprout weeds.
function waterWell(world, i) {
  if (world.water < WATER_PER_BED) refillWater(world);
  waterBed(world, i);
}

// One autopilot day: harvest what is ripe, sell it, restock seeds,
// till, plant a rotating mix, water everything, then sleep.
function autopilotDay(world) {
  for (let i = 0; i < 12; i++) if (isRipe(world.beds[i])) harvestBed(world, i);
  sellHarvest(world);
  // Restock: favour quick moonpetals, keep one slow crop in the mix.
  const want = { moonpetal: 4, tomato: 3, pumpkin: 2, starfruit: 1 };
  for (const c of CROPS) {
    while (world.seeds[c.id] < want[c.id] && world.coins >= c.cost) buySeed(world, c.id);
  }
  refillWater(world);
  for (let i = 0; i < 12; i++) {
    const bed = world.beds[i];
    if (!bed.tilled && !bed.cropId) tillBed(world, i);
    if (bed.tilled && !bed.cropId && !bed.weed) {
      world.selectedSeed = PLANT_ORDER[i % 4];
      if (world.seeds[world.selectedSeed] > 0) plantBed(world, i);
    }
    if (bed.cropId || bed.tilled) waterWell(world, i);
  }
  refillWater(world);
  return endDay(world);
}

// A partial day with no sleep yet: beds at several stages, can in hand.
function partialDay(world) {
  // Harvest only every third ripe bed: the rest stay ripe on screen,
  // and the basket still holds something to sell.
  for (let i = 0; i < 12; i++) if (isRipe(world.beds[i]) && i % 3 === 0) harvestBed(world, i);
  refillWater(world);
  for (let i = 0; i < 12; i++) {
    const bed = world.beds[i];
    if (!bed.tilled && !bed.cropId) tillBed(world, i);
    if (bed.tilled && !bed.cropId && !bed.weed) {
      world.selectedSeed = PLANT_ORDER[(i + 1) % 4];
      if (world.seeds[world.selectedSeed] > 0) plantBed(world, i);
    }
    if (bed.cropId || bed.tilled) waterWell(world, i);
  }
  refillWater(world);
  // Restock the seed pouch so the inventory reads stocked, not empty.
  while (world.seeds.moonpetal < 3 && world.coins >= 5) buySeed(world, 'moonpetal');
  world.selectedTool = 'water';
  world.selectedSeed = 'moonpetal';
}

export function applyShot(world, ui, mode) {
  if (mode === 'start') {
    // Fresh garden under the title screen.
    ui.screen = 'title';
    ui.paused = false;
    return;
  }
  if (mode === 'play') {
    // Three full days, then a fourth day in progress: beds hold crops at
    // several stages at once, can in hand, both inventories stocked.
    autopilotDay(world);
    autopilotDay(world);
    autopilotDay(world);
    partialDay(world);
    ui.screen = 'play';
    ui.paused = false;
    // Park the cursor over a bed so the watering can in hand is visible.
    ui.mouse = { x: 690, y: 300, inside: true };
    return;
  }
  // 'end': a week of gardening, then the day summary with full beds
  // and a rich harvest basket.
  for (let d = 0; d < 7; d++) autopilotDay(world);
  for (let i = 0; i < 12; i++) if (isRipe(world.beds[i])) harvestBed(world, i);
  refillWater(world);
  for (let i = 0; i < 12; i++) {
    const bed = world.beds[i];
    if (!bed.tilled && !bed.cropId) tillBed(world, i);
    if (bed.tilled && !bed.cropId && !bed.weed) {
      world.selectedSeed = PLANT_ORDER[i % 4];
      if (world.seeds[world.selectedSeed] > 0) plantBed(world, i);
    }
    if (bed.cropId || bed.tilled) waterWell(world, i);
  }
  endDay(world);
  ui.screen = 'summary';
  ui.paused = false;
}
