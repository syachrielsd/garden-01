// Moonpetal Garden — world state and rules. One job: the garden itself:
// beds, growth, water, weeds, days, seasons, coins. No drawing here.

// Deterministic RNG so staged screenshots replay the same garden.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

import {
  BED_COLS, BED_ROWS, CROPS, START_COINS, WATER_MAX, WATER_PER_BED,
  MOISTURE_DECAY_PER_DAY, MOISTURE_GROWTH_FLOOR, WEED_CHANCE_DRY,
  DAYS_PER_SEASON, TOTAL_DAYS, COIN_GOAL, cropById, sellPrice,
} from './config.js';

export function emptyBed() {
  return { tilled: false, cropId: null, progress: 0, moisture: 0, weed: false };
}

export function createWorld(seed = 1) {
  const beds = [];
  for (let i = 0; i < BED_COLS * BED_ROWS; i++) beds.push(emptyBed());
  return {
    seed,
    rng: mulberry32(seed),
    day: 1,
    coins: START_COINS,
    water: WATER_MAX,
    seeds: { moonpetal: 3, tomato: 1, pumpkin: 0, starfruit: 0 },
    harvest: { moonpetal: 0, tomato: 0, pumpkin: 0, starfruit: 0 },
    beds,
    selectedTool: 'water', // 'trowel' | 'water' | 'harvest'
    selectedSeed: 'moonpetal',
    message: 'Welcome to Moonpetal Garden! Till a bed, plant a seed, water it.',
    messageAt: 0,
    totalEarned: 0,
    totalHarvested: 0,
    daysPlayed: 0,
    lastSummary: null,
    won: false,
    over: false,
  };
}

// Growth stage 0..4 from progress in days vs the crop's schedule.
export function stageOf(bed) {
  if (!bed.cropId) return -1;
  const crop = cropById(bed.cropId);
  if (bed.progress >= crop.days) return 4;
  return Math.min(3, Math.floor((bed.progress / crop.days) * 4));
}

export function isRipe(bed) {
  return bed.cropId !== null && stageOf(bed) === 4;
}

export function setMessage(world, text) {
  world.message = text;
  world.messageAt = Date.now();
}

export function tillBed(world, i) {
  const bed = world.beds[i];
  if (!bed) return false;
  if (bed.weed) { bed.weed = false; bed.tilled = true; setMessage(world, 'Weeds cleared — the bed is ready again.'); return 'weed'; }
  if (bed.cropId) { setMessage(world, 'That bed already has a crop growing.'); return false; }
  if (bed.tilled) { setMessage(world, 'That bed is already tilled.'); return false; }
  bed.tilled = true;
  bed.moisture = Math.max(bed.moisture, 20);
  setMessage(world, 'Bed tilled. Now plant a seed!');
  return true;
}

export function plantBed(world, i) {
  const bed = world.beds[i];
  if (!bed) return false;
  if (!bed.tilled) { setMessage(world, 'Till the bed first (trowel tool).'); return false; }
  if (bed.cropId) { setMessage(world, 'Something is already growing here.'); return false; }
  if (bed.weed) { setMessage(world, 'Clear the weeds first (trowel tool).'); return false; }
  const seedId = world.selectedSeed;
  if ((world.seeds[seedId] || 0) <= 0) {
    setMessage(world, `No ${cropById(seedId).name} seeds left — buy more in the shop.`);
    return false;
  }
  world.seeds[seedId]--;
  bed.cropId = seedId;
  bed.progress = 0;
  setMessage(world, `${cropById(seedId).name} planted. Water it to help it grow!`);
  return true;
}

export function waterBed(world, i) {
  const bed = world.beds[i];
  if (!bed) return false;
  if (!bed.tilled && !bed.cropId) { setMessage(world, 'Nothing to water — till the bed first.'); return false; }
  if (world.water < WATER_PER_BED) { setMessage(world, 'The can is empty — press Refill at the well.'); return false; }
  if (bed.moisture >= 95) { setMessage(world, 'This soil is already soaked.'); return false; }
  world.water -= WATER_PER_BED;
  bed.moisture = 100;
  setMessage(world, 'Splish! Soil watered — moisture carries into tomorrow.');
  return true;
}

export function harvestBed(world, i) {
  const bed = world.beds[i];
  if (!bed) return false;
  if (!bed.cropId) { setMessage(world, 'Nothing to harvest here.'); return false; }
  if (!isRipe(bed)) {
    setMessage(world, `${cropById(bed.cropId).name} is ${['a seed', 'a sprout', 'still growing', 'flowering'][stageOf(bed)]} — not ripe yet.`);
    return false;
  }
  world.harvest[bed.cropId]++;
  world.totalHarvested++;
  const crop = cropById(bed.cropId);
  setMessage(world, `Harvested a ripe ${crop.name}! Sell it from the harvest basket.`);
  world.beds[i] = { ...emptyBed(), tilled: true, moisture: Math.max(30, bed.moisture - 20) };
  return true;
}

export function buySeed(world, cropId) {
  const crop = cropById(cropId);
  if (!crop) return false;
  if (world.coins < crop.cost) { setMessage(world, `Not enough coins for ${crop.name} seeds (${crop.cost}c).`); return false; }
  world.coins -= crop.cost;
  world.seeds[cropId]++;
  setMessage(world, `Bought 1 ${crop.name} seed for ${crop.cost} coins.`);
  return true;
}

export function refillWater(world) {
  if (world.water >= WATER_MAX) { setMessage(world, 'The watering can is already full.'); return false; }
  world.water = WATER_MAX;
  setMessage(world, 'Can refilled at the moonwell — fresh and full.');
  return true;
}

export function harvestValue(world) {
  return CROPS.reduce((sum, c) => sum + world.harvest[c.id] * sellPrice(c, world.day), 0);
}

export function totalWealth(world) {
  return world.coins + harvestValue(world);
}

export function sellHarvest(world) {
  const value = harvestValue(world);
  if (value <= 0) { setMessage(world, 'Nothing in the harvest basket to sell yet.'); return 0; }
  world.coins += value;
  world.totalEarned += value;
  for (const c of CROPS) world.harvest[c.id] = 0;
  setMessage(world, `Sold the harvest for ${value} coins!`);
  return value;
}

// One day passes: moist beds grow, soil dries, dry beds may sprout weeds.
// Water and soil moisture CARRY between days — that is the depth.
export function endDay(world) {
  if (world.over || world.won) return null;
  let grew = 0;
  let weeds = 0;
  let ripened = 0;
  for (const bed of world.beds) {
    if (bed.cropId && !bed.weed && bed.moisture >= MOISTURE_GROWTH_FLOOR) {
      const before = stageOf(bed);
      bed.progress += 1;
      grew++;
      if (stageOf(bed) === 4 && before !== 4) ripened++;
    }
    bed.moisture = Math.max(0, bed.moisture - MOISTURE_DECAY_PER_DAY);
    if (bed.cropId && !bed.weed && bed.moisture < MOISTURE_GROWTH_FLOOR && world.rng() < WEED_CHANCE_DRY) {
      bed.weed = true;
      weeds++;
    }
  }
  world.day += 1;
  world.daysPlayed += 1;
  const summary = { grew, weeds, ripened, day: world.day, seasonDone: (world.day - 1) % DAYS_PER_SEASON === 0 };
  world.lastSummary = summary;
  if (world.day > TOTAL_DAYS) {
    world.over = totalWealth(world) < COIN_GOAL;
    world.won = !world.over;
  } else if (totalWealth(world) >= COIN_GOAL) {
    world.won = true;
  }
  return summary;
}

export function resetWorld(world, seed = 1) {
  const fresh = createWorld(seed);
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
}
