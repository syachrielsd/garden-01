// Moonpetal Garden — input. One job: turn mouse and keyboard into game
// actions. Hit-testing reuses render.js hotspots so clicks land where drawn.

import { CROPS, cropById } from './config.js';
import { computeHotspots } from './render.js';
import {
  tillBed, plantBed, waterBed, harvestBed, buySeed, refillWater,
  sellHarvest, endDay, resetWorld,
} from './world.js';
import { unlockAudio, toggleMute, sfxClick, sfxPlant, sfxWater, sfxHarvest, sfxCoins, sfxDayEnd, sfxDenied, sfxWeed } from './audio.js';

function inside(r, x, y) {
  return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function applyTool(world, i) {
  const tool = world.selectedTool;
  if (tool === 'trowel') {
    const bed = world.beds[i];
    if (bed.weed) { if (tillBed(world, i) === 'weed') sfxWeed(); return; }
    if (tillBed(world, i)) sfxPlant(); else sfxDenied();
  } else if (tool === 'water') {
    if (waterBed(world, i)) sfxWater(); else sfxDenied();
  } else {
    if (harvestBed(world, i)) sfxHarvest(); else sfxDenied();
  }
}

export function attachInput(canvas, world, ui) {
  const mouse = ui.mouse;

  function toGame(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 800,
    };
  }

  canvas.addEventListener('pointermove', (e) => {
    const p = toGame(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => { mouse.inside = false; });

  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio();
    const p = toGame(e);
    mouse.x = p.x;
    mouse.y = p.y;
    handleClick(world, ui, p.x, p.y);
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    unlockAudio();
    handleKey(world, ui, e);
  });
}

export function handleClick(world, ui, x, y) {
  const hot = computeHotspots(world, ui.screen);
  if (inside(hot.mute, x, y)) { toggleMute(); ui.muted = !ui.muted; sfxClick(); return; }
  if (inside(hot.pause, x, y)) { ui.paused = !ui.paused; sfxClick(); return; }

  if (ui.screen === 'title') {
    if (inside(hot.start, x, y)) { ui.screen = 'play'; sfxClick(); }
    return;
  }
  if (ui.screen === 'summary') {
    if (inside(hot.nextDay, x, y)) {
      sfxClick();
      ui.screen = world.day > 28 || world.won || world.over ? 'end' : 'play';
      if (ui.screen === 'end') ui.saveBest();
    }
    return;
  }
  if (ui.screen === 'end') {
    if (inside(hot.playAgain, x, y)) { resetWorld(world, (Math.random() * 1e9) | 0); ui.screen = 'title'; sfxClick(); }
    return;
  }
  if (ui.paused) return;

  // Beds first: the garden is the hero.
  for (let i = 0; i < hot.beds.length; i++) {
    if (inside(hot.beds[i], x, y)) { applyTool(world, i); return; }
  }
  // Tool buttons.
  for (const t of ['trowel', 'water', 'harvest']) {
    if (inside(hot.tools[t], x, y)) { world.selectedTool = t; sfxClick(); return; }
  }
  if (inside(hot.refill, x, y)) { if (refillWater(world)) sfxWater(); else sfxDenied(); return; }
  // Seed rows select; Buy buttons buy.
  for (let k = 0; k < hot.buys.length; k++) {
    if (inside(hot.buys[k], x, y)) { if (buySeed(world, CROPS[k].id)) sfxCoins(); else sfxDenied(); return; }
  }
  for (let k = 0; k < hot.seeds.length; k++) {
    if (inside(hot.seeds[k], x, y)) { world.selectedSeed = CROPS[k].id; sfxClick(); return; }
  }
  if (inside(hot.sellAll, x, y)) { if (sellHarvest(world) > 0) sfxCoins(); else sfxDenied(); return; }
  if (inside(hot.endDay, x, y)) { finishDay(world, ui); }
}

export function finishDay(world, ui) {
  const summary = endDay(world);
  if (!summary) return;
  sfxDayEnd();
  ui.screen = 'summary';
  if (world.won || world.over) ui.saveBest();
}

export function handleKey(world, ui, e) {
  const k = e.key.toLowerCase();
  if (k === 'm') { toggleMute(); ui.muted = !ui.muted; return; }
  if (k === 'p' || k === 'escape') {
    if (ui.screen === 'play') { ui.paused = !ui.paused; sfxClick(); }
    return;
  }
  if (ui.screen === 'title') {
    if (k === 'enter' || k === ' ') { ui.screen = 'play'; sfxClick(); e.preventDefault(); }
    return;
  }
  if (ui.screen === 'summary') {
    if (k === 'enter' || k === ' ') {
      ui.screen = world.day > 28 || world.won || world.over ? 'end' : 'play';
      if (ui.screen === 'end') ui.saveBest();
      sfxClick();
      e.preventDefault();
    }
    return;
  }
  if (ui.screen === 'end') {
    if (k === 'enter' || k === ' ') { resetWorld(world, (Math.random() * 1e9) | 0); ui.screen = 'title'; sfxClick(); }
    return;
  }
  if (ui.paused) return;
  if (k === '1') { world.selectedTool = 'trowel'; sfxClick(); }
  else if (k === '2') { world.selectedTool = 'water'; sfxClick(); }
  else if (k === '3') { world.selectedTool = 'harvest'; sfxClick(); }
  else if (k >= '4' && k <= '7') {
    const crop = CROPS[Number(k) - 4];
    if (crop) { world.selectedSeed = crop.id; sfxClick(); }
  }
  else if (k === 'b') { if (buySeed(world, world.selectedSeed)) sfxCoins(); else sfxDenied(); }
  else if (k === ' ' || k === 'enter') { finishDay(world, ui); e.preventDefault(); }
}
