// Moonpetal Garden — rendering. One job: everything the player sees,
// drawn procedurally on one canvas. Dusk-purple palette, glowing moonpetals.

import {
  CANVAS_W, CANVAS_H, CROPS, SEASONS, COIN_GOAL, DAYS_PER_SEASON, TOTAL_DAYS,
  WATER_MAX, LAYOUT, STAGE_NAMES, cropById, seasonOfDay, dayInSeason, sellPrice,
} from './config.js';
import { stageOf, isRipe, harvestValue, totalWealth } from './world.js';

const G = LAYOUT.garden;
const P = LAYOUT.panel;

export function bedRect(i) {
  const col = i % 4;
  const row = Math.floor(i / 4);
  return {
    x: G.x + col * (G.w + G.gapX),
    y: G.y + row * (G.h + G.gapY),
    w: G.w,
    h: G.h,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', bold = true) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? '700' : '400'} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

// Every clickable region, computed from the same layout the drawing uses,
// so input hit-testing can never drift from what is on screen.
export function computeHotspots(world, screen) {
  const hot = { beds: [], tools: {}, seeds: [], buys: [], sellAll: null, refill: null,
    endDay: null, nextDay: null, playAgain: null, start: null, mute: null, pause: null };
  for (let i = 0; i < 12; i++) hot.beds.push(bedRect(i));
  const toolY = LAYOUT.tools.y + 30;
  ['trowel', 'water', 'harvest'].forEach((t, k) => {
    hot.tools[t] = { x: P.x + 8 + k * 122, y: toolY, w: 114, h: 46 };
  });
  CROPS.forEach((c, k) => {
    const y = LAYOUT.seeds.y + 34 + k * 44;
    hot.seeds.push({ x: P.x + 8, y, w: 268, h: 40, crop: c.id });
    hot.buys.push({ x: P.x + 284, y: y + 4, w: 84, h: 32, crop: c.id });
  });
  hot.sellAll = { x: P.x + P.w - 168, y: LAYOUT.harvest.y + 70, w: 160, h: 30 };
  hot.refill = { x: P.x + 268, y: toolY, w: 100, h: 46 };
  hot.endDay = { x: P.x + 8, y: LAYOUT.endDay.y, w: 360, h: 56 };
  hot.nextDay = { x: CANVAS_W / 2 - 110, y: 520, w: 220, h: 52 };
  hot.playAgain = { x: CANVAS_W / 2 - 110, y: 540, w: 220, h: 52 };
  hot.start = { x: CANVAS_W / 2 - 150, y: 600, w: 300, h: 56 };
  hot.mute = { x: CANVAS_W - 96, y: 10, w: 38, h: 36 };
  hot.pause = { x: CANVAS_W - 52, y: 10, w: 38, h: 36 };
  return hot;
}

function drawSky(ctx, world, time) {
  const season = seasonOfDay(world.day);
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, season.sky[0]);
  grad.addColorStop(0.6, season.sky[1]);
  grad.addColorStop(1, '#1c1033');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Stars.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173.3) % CANVAS_W;
    const sy = (i * 97.7) % 300;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time / 900 + i));
    ctx.globalAlpha = tw * 0.7;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // The moon.
  ctx.beginPath();
  ctx.arc(1180, 60, 30, 0, Math.PI * 2);
  ctx.fillStyle = '#fde68a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1170, 54, 26, 0, Math.PI * 2);
  ctx.fillStyle = season.sky[0];
  ctx.fill();
  // Drifting fireflies over the garden.
  for (let i = 0; i < 14; i++) {
    const fx = (i * 211.7 + Math.sin(time / 1400 + i * 2) * 30 + 120) % 860;
    const fy = 120 + ((i * 131.3) % 520) + Math.cos(time / 1100 + i) * 14;
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(time / 500 + i * 3));
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlant(ctx, crop, stage, cx, baseY, s, time) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  if (stage === 0) {
    // Seeds tucked into a little mound.
    ctx.fillStyle = '#4a2c1a';
    ctx.beginPath();
    ctx.ellipse(0, -2, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.color;
    [[-8, -4], [0, -7], [8, -4]].forEach(([x, y]) => {
      ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
    });
  } else {
    const sway = Math.sin(time / 700 + cx) * 2;
    const h = stage === 1 ? 22 : stage === 2 ? 40 : stage === 3 ? 52 : 58;
    // Stem.
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(sway, -h * 0.6, sway, -h);
    ctx.stroke();
    // Leaves.
    ctx.fillStyle = '#22c55e';
    const leaves = stage === 1 ? 2 : stage === 2 ? 4 : 5;
    for (let i = 0; i < leaves; i++) {
      const ly = -8 - i * ((h - 10) / leaves);
      const side = i % 2 === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.ellipse(side * 10, ly, 11, 5, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage === 3) {
      // Flowering buds in the crop's colour.
      ctx.fillStyle = crop.color;
      [[-10, -h - 2], [8, -h - 6], [0, -h - 12]].forEach(([x, y]) => {
        ctx.beginPath(); ctx.arc(x + sway * 0.5, y, 5, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (stage === 4) {
      if (crop.id === 'moonpetal') {
        // Glowing five-petal moon flower.
        const glow = ctx.createRadialGradient(sway, -h - 8, 2, sway, -h - 8, 34);
        glow.addColorStop(0, 'rgba(192,132,252,0.55)');
        glow.addColorStop(1, 'rgba(192,132,252,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(sway, -h - 8, 34, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e9d5ff';
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
          ctx.beginPath();
          ctx.ellipse(sway + Math.cos(a) * 11, -h - 8 + Math.sin(a) * 11, 9, 6, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fde68a';
        ctx.beginPath(); ctx.arc(sway, -h - 8, 5, 0, Math.PI * 2); ctx.fill();
      } else if (crop.id === 'tomato') {
        ctx.fillStyle = '#ef4444';
        [[-13, -h - 4], [10, -h - 10], [0, -h - 18]].forEach(([x, y]) => {
          ctx.beginPath(); ctx.arc(x + sway * 0.5, y, 9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fca5a5';
          ctx.beginPath(); ctx.arc(x + sway * 0.5 - 3, y - 3, 3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ef4444';
        });
      } else if (crop.id === 'pumpkin') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.ellipse(sway, -h - 2, 26, 20, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 2;
        [-12, 0, 12].forEach((x) => {
          ctx.beginPath(); ctx.ellipse(sway + x * 0.4, -h - 2, 6, 19, 0, 0, Math.PI); ctx.stroke();
        });
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(sway, -h - 20); ctx.quadraticCurveTo(sway + 6, -h - 28, sway + 12, -h - 26); ctx.stroke();
      } else {
        // Starfruit: a golden five-point star.
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let p = 0; p < 10; p++) {
          const r = p % 2 === 0 ? 20 : 8;
          const a = (p / 10) * Math.PI * 2 - Math.PI / 2;
          const x = sway + Math.cos(a) * r;
          const y = -h - 6 + Math.sin(a) * r;
          if (p === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawBed(ctx, world, i, time) {
  const bed = world.beds[i];
  const r = bedRect(i);
  // Grass rim.
  roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 14);
  ctx.fillStyle = bed.weed ? '#3f6212' : '#166534';
  ctx.fill();
  // Soil: wet soil is darker and glossier.
  const wet = bed.moisture / 100;
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  const soil = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  soil.addColorStop(0, bed.tilled ? '#6b4226' : '#7c5a3a');
  soil.addColorStop(1, bed.tilled ? '#4a2c1a' : '#5d4128');
  ctx.fillStyle = soil;
  ctx.fill();
  if (wet > 0.15) {
    ctx.fillStyle = `rgba(30,64,175,${(wet * 0.22).toFixed(2)})`;
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
  }
  if (bed.tilled) {
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let f = 1; f <= 3; f++) {
      ctx.beginPath();
      ctx.moveTo(r.x + 14, r.y + (r.h / 4) * f);
      ctx.lineTo(r.x + r.w - 14, r.y + (r.h / 4) * f);
      ctx.stroke();
    }
  }
  const cx = r.x + r.w / 2;
  const baseY = r.y + r.h - 42;
  if (bed.cropId) {
    const crop = cropById(bed.cropId);
    drawPlant(ctx, crop, stageOf(bed), cx, baseY, 1.15, time);
    // Stage label + progress bar.
    text(ctx, `${crop.name} · ${STAGE_NAMES[stageOf(bed)]}`, cx, r.y + 20, 14, '#fef3c7', 'center');
    const frac = Math.min(1, bed.progress / crop.days);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, r.x + 18, r.y + r.h - 26, r.w - 36, 8, 4); ctx.fill();
    ctx.fillStyle = isRipe(bed) ? '#facc15' : '#4ade80';
    roundRect(ctx, r.x + 18, r.y + r.h - 26, (r.w - 36) * frac, 8, 4); ctx.fill();
    if (isRipe(bed)) {
      text(ctx, '✦ RIPE — harvest! ✦', cx, r.y + r.h - 38, 13, '#fde68a', 'center');
    }
  } else if (bed.tilled) {
    text(ctx, 'tilled — plant a seed', cx, r.y + r.h / 2, 14, 'rgba(255,255,255,0.55)', 'center', false);
  } else {
    text(ctx, 'wild grass — till me', cx, r.y + r.h / 2, 14, 'rgba(255,255,255,0.45)', 'center', false);
  }
  // Moisture meter (bottom-left) and weed warning.
  text(ctx, `💧 ${Math.round(bed.moisture)}%`, r.x + 10, r.y + r.h - 12, 12, '#bfdbfe', 'left', false);
  if (bed.weed) {
    ctx.fillStyle = '#84cc16';
    for (let w = 0; w < 5; w++) {
      const wx = r.x + 24 + w * 16;
      ctx.beginPath();
      ctx.moveTo(wx, r.y + 34);
      ctx.lineTo(wx + 4, r.y + 14 + (w % 2) * 4);
      ctx.lineTo(wx + 8, r.y + 34);
      ctx.fill();
    }
    text(ctx, 'WEEDS! trowel to clear', r.x + r.w - 10, r.y + r.h - 12, 12, '#fca5a5', 'right');
  }
}

function drawTopBar(ctx, world, muted) {
  ctx.fillStyle = 'rgba(10,6,28,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, LAYOUT.topH);
  ctx.fillStyle = '#c084fc';
  ctx.fillRect(0, LAYOUT.topH - 2, CANVAS_W, 2);
  text(ctx, '☾ MOONPETAL GARDEN', 24, 29, 24, '#e9d5ff');
  const season = seasonOfDay(world.day);
  text(ctx, `Day ${world.day} / ${TOTAL_DAYS}  ·  ${season.name} ${dayInSeason(world.day)}/7`, 330, 29, 17, '#fef3c7');
  text(ctx, `🪙 ${world.coins} coins`, 620, 29, 19, '#fde68a');
  // Goal progress bar.
  const frac = Math.min(1, totalWealth(world) / COIN_GOAL);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 790, 18, 180, 20, 10); ctx.fill();
  ctx.fillStyle = '#4ade80';
  roundRect(ctx, 790, 18, 180 * frac, 20, 10); ctx.fill();
  text(ctx, `Goal ${totalWealth(world)}/${COIN_GOAL}`, 980, 29, 14, '#d1fae5');
  text(ctx, muted ? '🔇 M' : '🔊 M', CANVAS_W - 78, 29, 15, '#e9d5ff', 'center');
  text(ctx, '⏸ P', CANVAS_W - 34, 29, 15, '#e9d5ff', 'center');
}

function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(12,8,32,0.78)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(192,132,252,0.45)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  text(ctx, title, x + 14, y + 15, 14, '#c084fc');
}

function drawCalendar(ctx, world) {
  const y = LAYOUT.calendar.y;
  panelBox(ctx, P.x, y, P.w, LAYOUT.calendar.h, 'SEASON CALENDAR');
  const season = seasonOfDay(world.day);
  text(ctx, `${season.name} — bonus crop: ${cropById(season.bonus).name} (+50% sell)`, P.x + 14, y + 38, 14, '#fef3c7', 'left', false);
  for (let d = 0; d < DAYS_PER_SEASON; d++) {
    const bx = P.x + 14 + d * 50;
    const by = y + 56;
    const isToday = d + 1 === dayInSeason(world.day);
    const isPast = d + 1 < dayInSeason(world.day);
    roundRect(ctx, bx, by, 42, 52, 8);
    ctx.fillStyle = isToday ? '#c084fc' : isPast ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.07)';
    ctx.fill();
    text(ctx, `${d + 1}`, bx + 21, by + 18, 16, isToday ? '#1e1033' : '#e9d5ff', 'center');
    text(ctx, isToday ? 'today' : isPast ? 'done' : '·', bx + 21, by + 38, 11, isToday ? '#1e1033' : '#a78bfa', 'center', false);
  }
}

function drawTools(ctx, world) {
  const y = LAYOUT.tools.y;
  panelBox(ctx, P.x, y, P.w, LAYOUT.tools.h, 'TOOLS  (1/2/3)');
  const labels = { trowel: '⛏ Trowel', water: '💧 Water', harvest: '✋ Harvest' };
  const hot = computeHotspots(world, 'play');
  for (const t of ['trowel', 'water', 'harvest']) {
    const r = hot.tools[t];
    const sel = world.selectedTool === t;
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fillStyle = sel ? '#c084fc' : 'rgba(255,255,255,0.1)';
    ctx.fill();
    text(ctx, labels[t], r.x + r.w / 2, r.y + r.h / 2, 14, sel ? '#1e1033' : '#e9d5ff', 'center');
  }
  const rr = hot.refill;
  roundRect(ctx, rr.x, rr.y, rr.w, rr.h, 10);
  ctx.fillStyle = '#0ea5e9';
  ctx.fill();
  text(ctx, '🚰 Refill', rr.x + rr.w / 2, rr.y + 16, 13, '#fff', 'center');
  text(ctx, `can ${world.water}%`, rr.x + rr.w / 2, rr.y + 33, 12, '#e0f2fe', 'center', false);
}

function drawSeeds(ctx, world) {
  const y = LAYOUT.seeds.y;
  panelBox(ctx, P.x, y, P.w, LAYOUT.seeds.h, 'SEED SHOP & INVENTORY  (4–7 select, B buy)');
  const hot = computeHotspots(world, 'play');
  const season = seasonOfDay(world.day);
  CROPS.forEach((c, k) => {
    const row = hot.seeds[k];
    const sel = world.selectedSeed === c.id;
    roundRect(ctx, row.x, row.y, row.w, row.h, 8);
    ctx.fillStyle = sel ? 'rgba(192,132,252,0.35)' : 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(row.x + 16, row.y + 20, 8, 0, Math.PI * 2); ctx.fill();
    const bonus = season.bonus === c.id ? ' ★BONUS' : '';
    text(ctx, `${c.name}${bonus}`, row.x + 32, row.y + 13, 14, '#fff');
    text(ctx, `${c.days}d · ${c.cost}c → ${sellPrice(c, world.day)}c · owned ${world.seeds[c.id]}`, row.x + 32, row.y + 30, 12, '#d1d5db', 'left', false);
    const b = hot.buys[k];
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fillStyle = world.coins >= c.cost ? '#16a34a' : 'rgba(255,255,255,0.15)';
    ctx.fill();
    text(ctx, `Buy ${c.cost}c`, b.x + b.w / 2, b.y + b.h / 2, 13, '#fff', 'center');
  });
}

function drawHarvest(ctx, world) {
  const y = LAYOUT.harvest.y;
  panelBox(ctx, P.x, y, P.w, LAYOUT.harvest.h, 'HARVEST BASKET');
  let x = P.x + 14;
  for (const c of CROPS) {
    text(ctx, `${c.name}`, x, y + 40, 13, c.color);
    text(ctx, `× ${world.harvest[c.id]}`, x, y + 60, 16, '#fff');
    x += 88;
  }
  const value = harvestValue(world);
  text(ctx, `Basket value: ${value} coins`, P.x + 14, y + 86, 13, '#fde68a', 'left', false);
  const hot = computeHotspots(world, 'play');
  const s = hot.sellAll;
  roundRect(ctx, s.x, s.y, s.w, s.h, 8);
  ctx.fillStyle = value > 0 ? '#f59e0b' : 'rgba(255,255,255,0.15)';
  ctx.fill();
  text(ctx, '💰 Sell all harvest', s.x + s.w / 2, s.y + s.h / 2, 13, '#1e1033', 'center');
}

function drawEndDay(ctx, world) {
  const hot = computeHotspots(world, 'play');
  const r = hot.endDay;
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fillStyle = '#7c3aed';
  ctx.fill();
  ctx.strokeStyle = '#e9d5ff';
  ctx.lineWidth = 2;
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.stroke();
  text(ctx, '🌙 END DAY  (Space)', r.x + r.w / 2, r.y + r.h / 2, 20, '#fff', 'center');
  text(ctx, 'Seeds cost coins · water carries over · season crop pays +50%', P.x + 14, LAYOUT.help.y + 14, 12, '#a78bfa', 'left', false);
  text(ctx, 'Click a bed to use the selected tool. 1/2/3 tools · 4–7 seeds.', P.x + 14, LAYOUT.help.y + 34, 12, '#a78bfa', 'left', false);
}

function drawBottomBar(ctx, world) {
  ctx.fillStyle = 'rgba(10,6,28,0.72)';
  ctx.fillRect(G.x, LAYOUT.bottom.y, 832, LAYOUT.bottom.h);
  roundRect(ctx, G.x, LAYOUT.bottom.y, 832, LAYOUT.bottom.h, 12);
  ctx.strokeStyle = 'rgba(192,132,252,0.4)';
  ctx.stroke();
  const toolName = { trowel: 'Trowel — till beds & clear weeds', water: 'Watering can — click a bed to water it', harvest: 'Harvest hand — click ripe crops' }[world.selectedTool];
  text(ctx, `Tool: ${toolName}`, G.x + 16, LAYOUT.bottom.y + 24, 15, '#e9d5ff');
  text(ctx, `Seed: ${cropById(world.selectedSeed).name} (${world.seeds[world.selectedSeed]} owned)`, G.x + 16, LAYOUT.bottom.y + 48, 14, '#fef3c7', 'left', false);
  text(ctx, world.message, G.x + 16, LAYOUT.bottom.y + 82, 14, '#fde68a', 'left', false);
  const season = seasonOfDay(world.day);
  text(ctx, `Tip: ${season.name}'s bonus crop is ${cropById(season.bonus).name} — it sells for +50% all season.`, G.x + 16, LAYOUT.bottom.y + 108, 13, '#a78bfa', 'left', false);
}

function drawWateringCanCursor(ctx, world, mouse) {
  if (world.selectedTool !== 'water' || !mouse.inside) return;
  const x = mouse.x;
  const y = mouse.y;
  ctx.save();
  ctx.translate(x + 18, y - 6);
  // Can body.
  ctx.fillStyle = '#38bdf8';
  roundRect(ctx, -16, -12, 34, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(-4, -20, 12, 10);
  // Spout.
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(16, -4);
  ctx.lineTo(34, 6);
  ctx.stroke();
  // Handle.
  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-18, 1, 9, Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();
  // Water level in the can.
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(-12, 8 - (world.water / WATER_MAX) * 16, 26, (world.water / WATER_MAX) * 16);
  ctx.restore();
}

function overlay(ctx, alpha = 0.82) {
  ctx.fillStyle = `rgba(8,4,24,${alpha})`;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function drawTitle(ctx, world, best) {
  drawSky(ctx, world, 1200);
  // A sleepy garden behind the title: tilled beds with a few crops
  // already growing, so the cover shows the game, not flat blocks.
  const showcase = [
    { crop: CROPS[0], stage: 4 }, { crop: CROPS[1], stage: 2 }, { crop: CROPS[2], stage: 3 },
    { crop: CROPS[3], stage: 4 }, { crop: CROPS[0], stage: 3 }, { crop: CROPS[1], stage: 4 },
  ];
  for (let i = 0; i < 12; i++) {
    const r = bedRect(i);
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fillStyle = i % 3 === 0 ? '#4a2c1a' : '#166534';
    ctx.fill();
    const show = showcase[i % showcase.length];
    if (i % 2 === 0) drawPlant(ctx, show.crop, show.stage, r.x + r.w / 2, r.y + r.h - 42, 1.15, 1200);
  }
  overlay(ctx, 0.55);
  text(ctx, '☾', CANVAS_W / 2, 130, 64, '#fde68a', 'center');
  text(ctx, 'MOONPETAL GARDEN', CANVAS_W / 2, 210, 58, '#e9d5ff', 'center');
  text(ctx, 'Till · Plant · Water · Harvest — under a glowing dusk moon', CANVAS_W / 2, 258, 20, '#fef3c7', 'center', false);
  text(ctx, 'Grow Moonpetals overnight or wait six days for a Starfruit fortune.', CANVAS_W / 2, 292, 16, '#c4b5fd', 'center', false);
  text(ctx, 'Reach 400 coins by the end of Winter (Day 28) to win.', CANVAS_W / 2, 318, 16, '#fde68a', 'center', false);
  const lines = [
    '1 / 2 / 3 — Trowel · Watering can · Harvest hand      4–7 — pick a seed',
    'Click a bed to use the tool · B — buy the selected seed · Space — end the day',
    'Watered soil stays moist into tomorrow · the season crop sells for +50%',
  ];
  lines.forEach((l, i) => text(ctx, l, CANVAS_W / 2, 380 + i * 28, 15, '#d1d5db', 'center', false));
  const hot = computeHotspots(world, 'title');
  const r = hot.start;
  roundRect(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.fillStyle = '#c084fc';
  ctx.fill();
  text(ctx, '▶  START GARDENING', r.x + r.w / 2, r.y + r.h / 2, 20, '#1e1033', 'center');
  text(ctx, 'Click the button or press Enter', CANVAS_W / 2, 676, 14, '#a78bfa', 'center', false);
  if (best > 0) text(ctx, `Best fortune so far: ${best} coins`, CANVAS_W / 2, 706, 14, '#fde68a', 'center', false);
}

function drawSummary(ctx, world) {
  overlay(ctx, 0.72);
  const s = world.lastSummary || { grew: 0, weeds: 0, ripened: 0, day: world.day };
  const cx = CANVAS_W / 2;
  text(ctx, world.day > TOTAL_DAYS ? 'THE SEASON ENDS' : `DAY ${s.day - 1} COMPLETE`, cx, 180, 34, '#e9d5ff', 'center');
  text(ctx, `${s.grew} beds grew · ${s.ripened} crops ripened · ${s.weeds} weed${s.weeds === 1 ? '' : 's'} sprouted`, cx, 232, 18, '#fef3c7', 'center', false);
  text(ctx, `Coins: ${world.coins}  ·  Harvest basket: ${harvestValue(world)} coins  ·  Wealth: ${totalWealth(world)} / ${COIN_GOAL}`, cx, 272, 18, '#fde68a', 'center', false);
  const season = seasonOfDay(Math.min(world.day, TOTAL_DAYS));
  text(ctx, `Tomorrow is Day ${world.day} — ${season.name}, bonus crop ${cropById(season.bonus).name} (+50%).`, cx, 312, 16, '#c4b5fd', 'center', false);
  text(ctx, 'Moisture carries over: beds you watered stay damp and keep growing.', cx, 342, 15, '#a78bfa', 'center', false);
  const hot = computeHotspots(world, 'summary');
  const r = hot.nextDay;
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fillStyle = '#c084fc';
  ctx.fill();
  text(ctx, world.day > TOTAL_DAYS ? 'SEE RESULTS →' : 'NEXT DAY →', r.x + r.w / 2, r.y + r.h / 2, 18, '#1e1033', 'center');
}

function drawEndScreen(ctx, world, best) {
  overlay(ctx, 0.8);
  const cx = CANVAS_W / 2;
  if (world.won) {
    text(ctx, '🌙 YOU DID IT!', cx, 190, 44, '#fde68a', 'center');
    text(ctx, `Your garden earned ${totalWealth(world)} coins — the ${COIN_GOAL}-coin goal is beaten!`, cx, 250, 20, '#fef3c7', 'center', false);
  } else {
    text(ctx, 'WINTER HAS COME', cx, 190, 44, '#e9d5ff', 'center');
    text(ctx, `Your garden earned ${totalWealth(world)} of the ${COIN_GOAL} coins needed.`, cx, 250, 20, '#fef3c7', 'center', false);
  }
  text(ctx, `Crops harvested: ${world.totalHarvested}  ·  Coins earned from sales: ${world.totalEarned}`, cx, 300, 17, '#c4b5fd', 'center', false);
  text(ctx, `Best fortune: ${Math.max(best, totalWealth(world))} coins`, cx, 334, 16, '#fde68a', 'center', false);
  text(ctx, 'Tip: plant the season bonus crop and keep beds watered — moisture carries over.', cx, 380, 15, '#a78bfa', 'center', false);
  const hot = computeHotspots(world, 'end');
  const r = hot.playAgain;
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fillStyle = '#c084fc';
  ctx.fill();
  text(ctx, '↻  PLAY AGAIN', r.x + r.w / 2, r.y + r.h / 2, 18, '#1e1033', 'center');
}

export function drawGame(ctx, world, ui) {
  const time = ui.time;
  if (ui.screen === 'title') { drawTitle(ctx, world, ui.best); return; }
  drawSky(ctx, world, time);
  drawTopBar(ctx, world, ui.muted);
  for (let i = 0; i < 12; i++) drawBed(ctx, world, i, time);
  drawCalendar(ctx, world);
  drawTools(ctx, world);
  drawSeeds(ctx, world);
  drawHarvest(ctx, world);
  drawEndDay(ctx, world);
  drawBottomBar(ctx, world);
  drawWateringCanCursor(ctx, world, ui.mouse);
  if (ui.paused) {
    overlay(ctx, 0.6);
    text(ctx, 'PAUSED', CANVAS_W / 2, CANVAS_H / 2 - 10, 44, '#e9d5ff', 'center');
    text(ctx, 'Press P or click ⏸ to resume', CANVAS_W / 2, CANVAS_H / 2 + 40, 16, '#c4b5fd', 'center', false);
  }
  if (ui.screen === 'summary') drawSummary(ctx, world);
  if (ui.screen === 'end') drawEndScreen(ctx, world, ui.best);
}

// Exported for the input layer and for tests.
export { SEASONS };
