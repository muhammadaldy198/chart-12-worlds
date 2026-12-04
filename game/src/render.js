// Rendering: the star system, ship, stations and every HUD panel, drawn on one
// 1280x720 canvas. Layout is a fixed grid — top gauges, mission left, star
// chart and discovery log right, controls along the bottom — so the first
// frame already shows the whole game: ship, worlds, resources and log.
import { FIELD, FONT, PALETTE, RANGES, UPGRADES, WORLD } from './config.js';
import { TOUCH_PADS } from './input.js';
import { hashString, makeRng, rngRange } from './random.js';
import { angleDiff, distance } from './world.js';

export const clickZones = [];

const STARS = makeStars();
const NEBULAE = makeNebulae();

function makeStars() {
  const rng = makeRng(12012);
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: rng() * FIELD.width, y: rng() * FIELD.height,
      r: rngRange(rng, 0.6, 2.1), depth: [0.12, 0.3, 0.55][i % 3],
      tw: rng() * Math.PI * 2, warm: rng() < 0.22,
    });
  }
  return stars;
}

function makeNebulae() {
  const rng = makeRng(777);
  const colors = ['rgba(64,90,220,', 'rgba(150,70,200,', 'rgba(20,160,180,', 'rgba(220,110,90,'];
  const blobs = [];
  for (let i = 0; i < 16; i += 1) {
    blobs.push({
      x: rng() * WORLD.width, y: rng() * WORLD.height,
      r: rngRange(rng, 260, 620), color: colors[i % colors.length],
    });
  }
  return blobs;
}

function panel(ctx, x, y, w, h, radius = 12) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.2;
  roundRect(ctx, x, y, w, h, radius);
  ctx.stroke();
  ctx.fillStyle = 'rgba(98,220,255,0.75)';
  ctx.fillRect(x + 14, y, 42, 2.5);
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

function text(ctx, value, x, y, size = 14, color = PALETTE.ink, weight = 600, align = 'left') {
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function wrapText(ctx, value, x, y, maxWidth, size, color, lineHeight, maxLines = 3, weight = 500) {
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  const words = String(value).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((entry, i) => {
    text(ctx, entry, x, y + i * lineHeight, size, color, weight);
  });
  return Math.min(lines.length, maxLines) * lineHeight;
}

function gauge(ctx, x, y, w, label, value, max, color) {
  const ratio = Math.max(0, Math.min(1, value / max));
  const shown = ratio < 0.26 ? PALETTE.coral : ratio < 0.45 ? PALETTE.amber : color;
  text(ctx, label, x, y, 11, PALETTE.muted, 700);
  text(ctx, Math.round(value) + '', x + w, y, 15, PALETTE.ink, 800, 'right');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y + 6, w, 10, 5);
  ctx.fill();
  if (ratio > 0) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, shown);
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    roundRect(ctx, x, y + 6, Math.max(10, w * ratio), 10, 5);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(4,9,20,0.65)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + (w / 5) * i, y + 6);
    ctx.lineTo(x + (w / 5) * i, y + 16);
    ctx.stroke();
  }
}

function button(ctx, x, y, w, h, label, action, accent = PALETTE.cyan, enabled = true) {
  ctx.fillStyle = enabled ? 'rgba(18,52,86,0.92)' : 'rgba(30,42,60,0.72)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = enabled ? accent : 'rgba(147,169,196,0.4)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 9);
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 5, 14, enabled ? PALETTE.ink : PALETTE.faint, 750, 'center');
  if (enabled) clickZones.push({ x, y, w, h, action });
}

export function draw(ctx, world, ui) {
  clickZones.length = 0;
  const cam = cameraFor(world);
  drawSpace(ctx, world, cam, ui.time);
  const modalOpen = ui.screen !== 'play' || ['surface', 'dock', 'won', 'lost'].includes(world.mode);
  drawWorldObjects(ctx, world, cam, ui.time, !modalOpen);
  drawShip(ctx, world, cam, ui.time);
  drawParticles(ctx, world, cam);
  if (world.flarePhase !== 'calm') drawFlare(ctx, world, ui.time);
  drawTopBar(ctx, world, ui);
  drawMissionPanel(ctx, world);
  drawChartPanel(ctx, world, ui.time);
  drawLogPanel(ctx, world);
  drawShipPanel(ctx, world);
  drawBottomBar(ctx, world, ui);
  if (world.banner && world.time < world.banner.until && world.mode === 'fly') drawBanner(ctx, world);
  if (world.mode === 'surface') drawSurfacePanel(ctx, world, ui.time);
  if (world.mode === 'dock') drawDockPanel(ctx, world, ui.time);
  if (ui.screen === 'title') drawTitleCard(ctx, ui);
  if (ui.screen === 'pause') drawPauseCard(ctx);
  if (ui.screen === 'help') drawHelpCard(ctx);
  if (world.mode === 'won') drawEndCard(ctx, world, true);
  if (world.mode === 'lost') drawEndCard(ctx, world, false);
  const vignette = ctx.createRadialGradient(640, 360, 420, 640, 360, 860);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function cameraFor(world) {
  return {
    x: Math.max(0, Math.min(WORLD.width - FIELD.width, world.ship.x - FIELD.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - FIELD.height, world.ship.y - FIELD.height / 2)),
  };
}

function toScreen(cam, x, y) {
  return { x: x - cam.x, y: y - cam.y };
}

function onScreen(pos, margin = 220) {
  return pos.x > -margin && pos.x < FIELD.width + margin && pos.y > -margin && pos.y < FIELD.height + margin;
}

function drawSpace(ctx, world, cam, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, '#071228');
  sky.addColorStop(0.55, '#040914');
  sky.addColorStop(1, '#0a1026');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const blob of NEBULAE) {
    const pos = toScreen({ x: cam.x * 0.45, y: cam.y * 0.45 }, blob.x * 0.55, blob.y * 0.55);
    if (!onScreen(pos, blob.r)) continue;
    const grad = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, blob.r);
    grad.addColorStop(0, blob.color + '0.20)');
    grad.addColorStop(1, blob.color + '0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, blob.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const star of STARS) {
    const x = ((star.x - cam.x * star.depth) % FIELD.width + FIELD.width) % FIELD.width;
    const y = ((star.y - cam.y * star.depth) % FIELD.height + FIELD.height) % FIELD.height;
    const twinkle = 0.55 + 0.45 * Math.sin(time * 2.2 + star.tw);
    ctx.fillStyle = star.warm
      ? 'rgba(255,226,170,' + (0.85 * twinkle) + ')'
      : 'rgba(210,235,255,' + (0.9 * twinkle) + ')';
    ctx.beginPath();
    ctx.arc(x, y, star.r, 0, Math.PI * 2);
    ctx.fill();
    if (star.r > 1.75) {
      ctx.strokeStyle = 'rgba(190,230,255,' + (0.35 * twinkle) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y);
      ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7);
      ctx.stroke();
    }
  }
  // Faint chart grid with sector coordinates, like a navigator's table.
  ctx.strokeStyle = 'rgba(98,220,255,0.07)';
  ctx.lineWidth = 1;
  const grid = 320;
  for (let gx = Math.floor(cam.x / grid) * grid; gx < cam.x + FIELD.width + grid; gx += grid) {
    const x = gx - cam.x;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FIELD.height); ctx.stroke();
    text(ctx, 'S' + Math.floor(gx / grid), x + 6, 84, 10, 'rgba(147,169,196,0.55)', 600);
  }
  for (let gy = Math.floor(cam.y / grid) * grid; gy < cam.y + FIELD.height + grid; gy += grid) {
    const y = gy - cam.y;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); ctx.stroke();
  }
}

function drawWorldObjects(ctx, world, cam, time, showLabels = true) {
  const target = world.target();
  const shipPos = toScreen(cam, world.ship.x, world.ship.y);
  const targetPos = toScreen(cam, target.x, target.y);
  // Dashed course line to the selected target.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,200,87,0.5)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 8]);
  ctx.lineDashOffset = -time * 26;
  ctx.beginPath();
  ctx.moveTo(shipPos.x, shipPos.y);
  ctx.lineTo(targetPos.x, targetPos.y);
  ctx.stroke();
  ctx.restore();

  for (const planet of world.planets) drawPlanet(ctx, world, planet, cam, time, showLabels);
  for (const station of world.stations) drawStation(ctx, station, cam, time, world, showLabels);
  for (const site of world.sites) if (!site.done) drawSite(ctx, site, cam, time, showLabels);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock, cam);
  if (showLabels) drawTargetReticle(ctx, world, target, targetPos, time);
  if (world.scanTarget) drawScanRing(ctx, world, cam, time);
}

function drawPlanet(ctx, world, planet, cam, time, showLabel = true) {
  const pos = toScreen(cam, planet.x, planet.y);
  if (!onScreen(pos, planet.r * 2.4)) return;
  const r = planet.r;
  const [light, mid, dark, accent] = planet.colors;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(pos.x, pos.y, r * 0.7, pos.x, pos.y, r * 1.65);
  glow.addColorStop(0, accent + '55');
  glow.addColorStop(1, accent + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r * 1.65, 0, Math.PI * 2);
  ctx.fill();
  if (planet.ring) drawRingHalf(ctx, pos, r, accent, false);
  // Sphere with light from the upper left.
  const sphere = ctx.createRadialGradient(pos.x - r * 0.42, pos.y - r * 0.46, r * 0.1, pos.x, pos.y, r * 1.08);
  sphere.addColorStop(0, light);
  sphere.addColorStop(0.48, mid);
  sphere.addColorStop(1, dark);
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
  ctx.clip();
  const rng = makeRng(hashString(planet.id));
  if (planet.ring || planet.id === 'violet') {
    // Gas bands.
    for (let i = 0; i < 7; i += 1) {
      const by = pos.y - r + (i + 0.5) * ((r * 2) / 7);
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.14)';
      ctx.beginPath();
      ctx.ellipse(pos.x, by, r * 1.02, r * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(pos.x + r * 0.3, pos.y + r * 0.18, r * 0.24, r * 0.13, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Continents, craters and weather, seeded per world so each reads as a place.
    for (let i = 0; i < 16; i += 1) {
      const a = rng() * Math.PI * 2;
      const d = rng() * r * 0.78;
      const bx = pos.x + Math.cos(a) * d;
      const by = pos.y + Math.sin(a) * d * 0.92;
      const br = rngRange(rng, r * 0.08, r * 0.3);
      ctx.fillStyle = i % 3 === 0 ? accent + '66' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(bx, by, br, br * rngRange(rng, 0.45, 0.8), rng() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 7; i += 1) {
      const a = rng() * Math.PI * 2;
      const d = rng() * r * 0.7;
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pos.x + Math.cos(a) * d, pos.y + Math.sin(a) * d, rngRange(rng, 4, r * 0.13), 0, Math.PI * 2);
      ctx.stroke();
    }
    // Polar caps.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y - r * 0.93, r * 0.42, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Terminator shadow on the night side.
  const shade = ctx.createLinearGradient(pos.x - r, pos.y, pos.x + r, pos.y);
  shade.addColorStop(0.52, 'rgba(0,0,10,0)');
  shade.addColorStop(1, 'rgba(0,0,16,0.62)');
  ctx.fillStyle = shade;
  ctx.fillRect(pos.x - r, pos.y - r, r * 2, r * 2);
  ctx.restore();
  // Rim light.
  ctx.strokeStyle = accent + 'aa';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r - 1, Math.PI * 0.72, Math.PI * 1.62);
  ctx.stroke();
  if (planet.ring) drawRingHalf(ctx, pos, r, accent, true);
  if (planet.moon) {
    const ma = time * 0.14 + hashString(planet.id) % 6;
    const mx = pos.x + Math.cos(ma) * r * 1.85;
    const my = pos.y + Math.sin(ma) * r * 0.72;
    ctx.strokeStyle = 'rgba(190,225,255,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, r * 1.85, r * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    const moonGrad = ctx.createRadialGradient(mx - 4, my - 5, 2, mx, my, 15);
    moonGrad.addColorStop(0, '#f4f7fb');
    moonGrad.addColorStop(1, '#7d8aa0');
    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(mx, my, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  // Landing ring when close enough to matter.
  const shipDist = distance(world.ship.x, world.ship.y, planet.x, planet.y) - r;
  if (shipDist < RANGES.land + 160) {
    ctx.save();
    ctx.strokeStyle = shipDist < RANGES.land ? 'rgba(126,231,135,0.85)' : 'rgba(98,220,255,0.45)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([10, 9]);
    ctx.lineDashOffset = time * 18;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r + 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Name plate.
  const labelY = pos.y + r + (planet.ring ? 52 : 30);
  if (showLabel && labelY > 76 && labelY < 648) {
    const name = planet.charted ? planet.name : 'UNCHARTED SIGNAL';
    const sub = planet.charted
      ? planet.kind + (planet.sampled ? ' · sample aboard ✓' : ' · ' + planet.sample)
      : 'hold F to scan · ' + Math.round(shipDist) + ' m';
    ctx.font = '800 16px ' + FONT;
    const w = Math.max(ctx.measureText(name).width, 150) + 26;
    ctx.fillStyle = 'rgba(5,14,28,0.78)';
    roundRect(ctx, pos.x - w / 2, labelY - 17, w, 40, 8);
    ctx.fill();
    ctx.strokeStyle = planet.sampled ? 'rgba(126,231,135,0.7)' : 'rgba(110,205,255,0.4)';
    ctx.lineWidth = 1;
    roundRect(ctx, pos.x - w / 2, labelY - 17, w, 40, 8);
    ctx.stroke();
    text(ctx, name, pos.x, labelY, 16, planet.charted ? PALETTE.ink : PALETTE.amber, 800, 'center');
    text(ctx, sub, pos.x, labelY + 16, 11.5, PALETTE.muted, 600, 'center');
  }
}

function drawRingHalf(ctx, pos, r, accent, front) {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(-0.32);
  for (let i = 0; i < 4; i += 1) {
    ctx.strokeStyle = accent + ['66', '99', '55', 'bb'][i];
    ctx.lineWidth = 7 - i;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * (1.42 + i * 0.17), r * (0.4 + i * 0.05), 0,
      front ? 0.08 : Math.PI + 0.08, front ? Math.PI - 0.08 : Math.PI * 2 - 0.08);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStation(ctx, station, cam, time, world, showLabel = true) {
  const pos = toScreen(cam, station.x, station.y);
  if (!onScreen(pos, 260)) return;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  // Solar wings.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#1d4e89';
    ctx.fillRect(side > 0 ? 34 : -118, -17, 84, 34);
    ctx.strokeStyle = 'rgba(140,210,255,0.75)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo((side > 0 ? 34 : -118) + i * 21, -17);
      ctx.lineTo((side > 0 ? 34 : -118) + i * 21, 17);
      ctx.stroke();
    }
    ctx.strokeRect(side > 0 ? 34 : -118, -17, 84, 34);
  }
  ctx.fillStyle = '#8fa6bd';
  ctx.fillRect(-38, -5, 76, 10);
  // Docking ring with turning guide lights.
  ctx.strokeStyle = '#d7e6f5';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(98,220,255,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 43, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = time * 0.7 + (i * Math.PI) / 4;
    ctx.fillStyle = i % 2 ? PALETTE.amber : PALETTE.cyan;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 34, Math.sin(a) * 34, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const hub = ctx.createRadialGradient(-7, -8, 3, 0, 0, 24);
  hub.addColorStop(0, '#ffffff');
  hub.addColorStop(0.55, '#b9cadd');
  hub.addColorStop(1, '#5d718c');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#123a5e';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d7e6f5';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.lineTo(0, -52);
  ctx.stroke();
  ctx.fillStyle = Math.sin(time * 4) > 0 ? PALETTE.coral : '#5e2a24';
  ctx.beginPath();
  ctx.arc(0, -56, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (!showLabel) return;
  const d = Math.round(distance(world.ship.x, world.ship.y, station.x, station.y));
  ctx.fillStyle = 'rgba(5,14,28,0.78)';
  roundRect(ctx, pos.x - 92, pos.y + 54, 184, 38, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,87,0.55)';
  roundRect(ctx, pos.x - 92, pos.y + 54, 184, 38, 8);
  ctx.stroke();
  text(ctx, '⚓ ' + station.name, pos.x, pos.y + 71, 15, PALETTE.ink, 800, 'center');
  text(ctx, (station.home ? 'home port' : 'dock · refuel · upgrade') + ' · ' + d + ' m', pos.x, pos.y + 87, 11, PALETTE.muted, 600, 'center');
}

function drawSite(ctx, site, cam, time, showLabel = true) {
  const pos = toScreen(cam, site.x, site.y);
  if (!onScreen(pos, 240)) return;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  if (site.id === 'comet') {
    const tail = ctx.createLinearGradient(0, 0, 150, -70);
    tail.addColorStop(0, 'rgba(160,235,255,0.75)');
    tail.addColorStop(1, 'rgba(160,235,255,0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -16); ctx.lineTo(170, -86); ctx.lineTo(150, -18); ctx.lineTo(6, 18);
    ctx.closePath();
    ctx.fill();
    const head = ctx.createRadialGradient(-8, -9, 3, 0, 0, 30);
    head.addColorStop(0, '#ffffff');
    head.addColorStop(1, '#5fb6d9');
    ctx.fillStyle = head;
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.id === 'beacon') {
    ctx.rotate(0.5 + Math.sin(time * 0.8) * 0.08);
    ctx.fillStyle = '#c8d6e6';
    ctx.beginPath();
    ctx.moveTo(26, 0); ctx.lineTo(-16, -11); ctx.lineTo(-8, 0); ctx.lineTo(-16, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#33506e';
    ctx.beginPath();
    ctx.arc(4, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(-0.5);
    const blink = (Math.sin(time * 5) + 1) / 2;
    ctx.strokeStyle = 'rgba(255,122,102,' + (0.25 + blink * 0.7) + ')';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + blink * 22, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.rotate(-0.24);
    ctx.fillStyle = '#6d7d94';
    roundRect(ctx, -58, -15, 116, 30, 13);
    ctx.fill();
    ctx.fillStyle = '#43536b';
    for (let i = 0; i < 5; i += 1) ctx.fillRect(-44 + i * 21, -8, 12, 16);
    ctx.fillStyle = Math.sin(time * 2) > 0.4 ? PALETTE.amber : '#4d4230';
    ctx.beginPath();
    ctx.arc(44, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (!showLabel) return;
  text(ctx, site.name, pos.x, pos.y + 58, 13.5, PALETTE.amber, 800, 'center');
  text(ctx, site.kind + ' · hold F to scan', pos.x, pos.y + 75, 11, PALETTE.muted, 600, 'center');
}

function drawAsteroid(ctx, rock, cam) {
  const pos = toScreen(cam, rock.x, rock.y);
  if (!onScreen(pos, 80)) return;
  const rng = makeRng(rock.seed);
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(rock.angle);
  ctx.beginPath();
  const points = 9;
  for (let i = 0; i < points; i += 1) {
    const a = (i / points) * Math.PI * 2;
    const rr = rock.r * rngRange(rng, 0.68, 1.08);
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const grad = ctx.createRadialGradient(-rock.r * 0.4, -rock.r * 0.4, 2, 0, 0, rock.r * 1.15);
  grad.addColorStop(0, '#a99f92');
  grad.addColorStop(0.6, '#6e6459');
  grad.addColorStop(1, '#38312b');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(230,220,200,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.arc(rock.r * 0.2, rock.r * 0.16, rock.r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTargetReticle(ctx, world, target, pos, time) {
  if (!onScreen(pos, 60)) {
    // Edge arrow pointing at an off-screen target.
    const ship = { x: world.ship.x, y: world.ship.y };
    const a = Math.atan2(target.y - ship.y, target.x - ship.x);
    const ex = Math.max(292, Math.min(988, 640 + Math.cos(a) * 330));
    const ey = Math.max(96, Math.min(624, 360 + Math.sin(a) * 250));
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(a);
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.moveTo(16, 0); ctx.lineTo(-9, -9); ctx.lineTo(-4, 0); ctx.lineTo(-9, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(ctx, target.name + ' ' + Math.round(distance(ship.x, ship.y, target.x, target.y)) + ' m',
      ex, ey + 28, 12, PALETTE.amber, 750, 'center');
    return;
  }
  const r = (target.r || 44) + 52 + Math.sin(time * 3) * 4;
  ctx.strokeStyle = 'rgba(255,200,87,0.9)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + time * 0.5;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, a, a + 0.62);
    ctx.stroke();
  }
}

function drawScanRing(ctx, world, cam, time) {
  const ref = world.planets.find((p) => p.id === world.scanTarget)
    || world.sites.find((s) => s.id === world.scanTarget);
  if (!ref) return;
  const pos = toScreen(cam, ref.x, ref.y);
  const shipPos = toScreen(cam, world.ship.x, world.ship.y);
  const r = (ref.r || 30) + 22;
  ctx.strokeStyle = 'rgba(98,220,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r, -Math.PI / 2, -Math.PI / 2 + world.scanProgress * Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.strokeStyle = 'rgba(98,220,255,0.55)';
  ctx.setLineDash([4, 7]);
  ctx.lineDashOffset = -time * 40;
  ctx.beginPath();
  ctx.moveTo(shipPos.x, shipPos.y);
  ctx.lineTo(pos.x, pos.y);
  ctx.stroke();
  ctx.restore();
  text(ctx, 'SCANNING ' + Math.round(world.scanProgress * 100) + '%', pos.x, pos.y - r - 14, 15, PALETTE.cyan, 850, 'center');
}

function drawShip(ctx, world, cam, time) {
  if (world.mode === 'surface' || world.mode === 'dock') return;
  const pos = toScreen(cam, world.ship.x, world.ship.y);
  const ship = world.ship;
  // Velocity vector: drift you can see.
  if (world.speed > 24) {
    ctx.strokeStyle = 'rgba(147,169,196,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineTo(pos.x + ship.vx * 0.42, pos.y + ship.vy * 0.42);
    ctx.stroke();
    ctx.fillStyle = 'rgba(147,169,196,0.8)';
    ctx.beginPath();
    ctx.arc(pos.x + ship.vx * 0.42, pos.y + ship.vy * 0.42, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.32, 1.32);
  if (ship.thrusting) {
    const flicker = 34 + Math.sin(time * 42) * 9 + Math.sin(time * 71) * 5;
    const flame = ctx.createLinearGradient(-16, 0, -16 - flicker, 0);
    flame.addColorStop(0, 'rgba(255,255,255,0.95)');
    flame.addColorStop(0.35, 'rgba(255,200,87,0.9)');
    flame.addColorStop(1, 'rgba(255,110,60,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-15, -7);
    ctx.lineTo(-16 - flicker, 0);
    ctx.lineTo(-15, 7);
    ctx.closePath();
    ctx.fill();
  }
  if (ship.braking) {
    ctx.fillStyle = 'rgba(98,220,255,0.85)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(12, side * 9);
      ctx.lineTo(30, side * 17);
      ctx.lineTo(13, side * 15);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Wings, then hull, then canopy: a silhouette you know at a glance.
  ctx.fillStyle = '#2b6ea8';
  ctx.beginPath();
  ctx.moveTo(-2, -8); ctx.lineTo(-20, -27); ctx.lineTo(-24, -12); ctx.lineTo(-13, -5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2, 8); ctx.lineTo(-20, 27); ctx.lineTo(-24, 12); ctx.lineTo(-13, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(-23, -27, 5, 8);
  ctx.fillRect(-23, 19, 5, 8);
  const hull = ctx.createLinearGradient(0, -13, 0, 13);
  hull.addColorStop(0, '#ffffff');
  hull.addColorStop(0.5, '#c9d9ea');
  hull.addColorStop(1, '#71879f');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(14, -12, -8, -11);
  ctx.lineTo(-18, -6);
  ctx.lineTo(-18, 6);
  ctx.lineTo(-8, 11);
  ctx.quadraticCurveTo(14, 12, 30, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,30,55,0.65)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#e0642f';
  ctx.beginPath();
  ctx.moveTo(30, 0); ctx.lineTo(14, -6); ctx.lineTo(14, 6);
  ctx.closePath();
  ctx.fill();
  const canopy = ctx.createRadialGradient(9, -3, 1, 7, 0, 11);
  canopy.addColorStop(0, '#d9fbff');
  canopy.addColorStop(1, '#146b96');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(7, 0, 10, 6.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33506e';
  ctx.fillRect(-19, -5, 5, 10);
  ctx.fillStyle = Math.sin(time * 5) > 0 ? '#7ee787' : '#2c5e35';
  ctx.beginPath();
  ctx.arc(-19, -24, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = Math.sin(time * 5) > 0 ? '#5e2a24' : PALETTE.coral;
  ctx.beginPath();
  ctx.arc(-19, 24, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (ship.invulnerable > 0) {
    ctx.strokeStyle = 'rgba(98,220,255,' + (0.35 + ship.invulnerable * 0.3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 40, 0, Math.PI * 2);
    ctx.stroke();
  }
  text(ctx, 'SS CARTOGRAPHER', pos.x, pos.y + 52, 11, 'rgba(234,246,255,0.85)', 750, 'center');
}

function drawParticles(ctx, world, cam) {
  for (const p of world.particles) {
    const pos = toScreen(cam, p.x, p.y);
    if (!onScreen(pos, 30)) continue;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFlare(ctx, world, time) {
  const active = world.flarePhase === 'flare';
  ctx.fillStyle = active ? 'rgba(255,150,60,0.13)' : 'rgba(255,180,80,0.05)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.strokeStyle = 'rgba(255,205,120,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const x = ((i * 173 + time * 420) % 1500) - 120;
    ctx.beginPath();
    ctx.moveTo(x, 60);
    ctx.lineTo(x - 90, 300);
    ctx.stroke();
  }
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function drawTopBar(ctx, world, ui) {
  panel(ctx, 12, 10, 1256, 58);
  text(ctx, 'CHART 12 WORLDS', 28, 38, 25, PALETTE.ink, 900);
  text(ctx, 'SPACE EXPLORATION · SOL ' + world.sol + ' · ' + formatTime(world.time)
    + (ui.best ? ' · BEST ' + ui.best : ''), 29, 58, 11, PALETTE.cyan, 700);
  gauge(ctx, 348, 30, 138, '⛽ FUEL', world.fuel, world.fuelMax, PALETTE.amber);
  gauge(ctx, 502, 30, 138, '◉ OXYGEN', world.oxygen, 100, PALETTE.teal);
  gauge(ctx, 656, 30, 138, '⛨ HULL', world.hull, world.hullMax, PALETTE.green);
  const stats = [
    ['SAMPLES', world.samples + '/12', PALETTE.green],
    ['CHARTED', world.charted + '/12', PALETTE.cyan],
    ['CREDITS', String(world.credits), PALETTE.amber],
    ['DATA', String(world.data), PALETTE.violet],
  ];
  stats.forEach((stat, i) => {
    const x = 826 + i * 108;
    text(ctx, stat[0], x, 30, 10.5, PALETTE.muted, 750);
    text(ctx, stat[1], x, 56, 21, stat[2], 900);
    if (i > 0) {
      ctx.fillStyle = 'rgba(110,205,255,0.25)';
      ctx.fillRect(x - 14, 22, 1.5, 34);
    }
  });
}

function drawMissionPanel(ctx, world) {
  panel(ctx, 12, 80, 252, 252);
  text(ctx, '◆ MISSION', 28, 108, 13, PALETTE.amber, 850);
  const mission = world.mission();
  if (mission) {
    wrapText(ctx, mission.title, 28, 136, 220, 19, PALETTE.ink, 23, 2, 850);
    const progress = Math.min(world.missionProgress(), mission.goal);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, 28, 172, 220, 11, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.amber;
    if (progress > 0) {
      roundRect(ctx, 28, 172, Math.max(11, 220 * (progress / mission.goal)), 11, 5);
      ctx.fill();
    }
    text(ctx, progress + ' / ' + mission.goal + ' · pays ' + mission.pay + ' cr', 28, 202, 12.5, PALETTE.muted, 700);
    wrapText(ctx, mission.hint, 28, 224, 220, 13, PALETTE.muted, 17, 2, 550);
  } else {
    wrapText(ctx, world.mode === 'won' ? 'Chart complete — handed in.' : 'Chart complete. Bring it home.',
      28, 136, 220, 19, PALETTE.green, 23, 2, 850);
  }
  ctx.fillStyle = 'rgba(110,205,255,0.25)';
  ctx.fillRect(28, 258, 220, 1.5);
  const target = world.target();
  const d = Math.round(distance(world.ship.x, world.ship.y, target.x, target.y));
  text(ctx, '◎ COURSE TARGET  (Tab)', 28, 280, 11, PALETTE.muted, 750);
  text(ctx, target.name, 28, 303, 17, PALETTE.ink, 850);
  const bearing = Math.atan2(target.y - world.ship.y, target.x - world.ship.x);
  const rel = angleDiff(world.ship.angle, bearing);
  ctx.save();
  ctx.translate(228, 296);
  ctx.rotate(rel);
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-3, 0); ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  text(ctx, d + ' m · nav assist ' + (world.navAssist ? 'ON (N)' : 'off (N)'), 28, 322, 12.5,
    world.navAssist ? PALETTE.teal : PALETTE.muted, 700);
}

function drawChartPanel(ctx, world, time) {
  panel(ctx, 1016, 80, 252, 252);
  text(ctx, '✦ STAR CHART', 1032, 108, 13, PALETTE.cyan, 850);
  text(ctx, world.charted + '/12 charted', 1252, 108, 12, PALETTE.muted, 700, 'right');
  const mx = 1032;
  const my = 120;
  const mw = 220;
  const mh = 152;
  ctx.fillStyle = 'rgba(4,12,26,0.92)';
  roundRect(ctx, mx, my, mw, mh, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,205,255,0.35)';
  roundRect(ctx, mx, my, mw, mh, 8);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110,205,255,0.12)';
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath(); ctx.moveTo(mx + (mw / 4) * i, my); ctx.lineTo(mx + (mw / 4) * i, my + mh); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx, my + (mh / 3) * i); ctx.lineTo(mx + mw, my + (mh / 3) * i); ctx.stroke();
  }
  const px = (x) => mx + (x / WORLD.width) * mw;
  const py = (y) => my + (y / WORLD.height) * mh;
  // Route through the twelve worlds, west to rim.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,200,87,0.4)';
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  world.planets.forEach((p, i) => {
    if (i === 0) ctx.moveTo(px(p.x), py(p.y));
    else ctx.lineTo(px(p.x), py(p.y));
  });
  ctx.stroke();
  ctx.restore();
  for (const station of world.stations) {
    ctx.fillStyle = PALETTE.amber;
    ctx.fillRect(px(station.x) - 4, py(station.y) - 4, 8, 8);
  }
  for (const site of world.sites) {
    if (site.done) continue;
    ctx.fillStyle = PALETTE.coral;
    ctx.beginPath();
    ctx.arc(px(site.x), py(site.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const planet of world.planets) {
    const x = px(planet.x);
    const y = py(planet.y);
    ctx.fillStyle = planet.charted ? planet.colors[1] : '#43536b';
    ctx.beginPath();
    ctx.arc(x, y, planet.charted ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = planet.sampled ? PALETTE.green : 'rgba(234,246,255,0.65)';
    ctx.lineWidth = planet.sampled ? 2.2 : 1;
    ctx.beginPath();
    ctx.arc(x, y, planet.charted ? 6 : 4.5, 0, Math.PI * 2);
    ctx.stroke();
    if (planet.id === world.targetId) {
      ctx.strokeStyle = PALETTE.amber;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x, y, 10 + Math.sin(time * 4) * 1.6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Ship marker.
  ctx.save();
  ctx.translate(px(world.ship.x), py(world.ship.y));
  ctx.rotate(world.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(8, 0); ctx.lineTo(-6, -5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  clickZones.push({ x: mx, y: my, w: mw, h: mh, action: 'minimap' });
  text(ctx, '● world   ■ station   ● site   ▸ you', 1032, 294, 11.5, PALETTE.muted, 650);
  text(ctx, 'Click chart to set course', 1032, 314, 11.5, PALETTE.faint, 600);
}

function drawLogPanel(ctx, world) {
  panel(ctx, 1016, 344, 252, 196);
  text(ctx, '▤ DISCOVERY LOG', 1032, 372, 13, PALETTE.teal, 850);
  let y = 396;
  for (const entry of world.log.slice(0, 5)) {
    const color = entry.kind === 'discovery' ? PALETTE.green
      : entry.kind === 'warn' ? PALETTE.coral
        : entry.kind === 'mission' ? PALETTE.amber : PALETTE.muted;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(1038, y - 4, 3.4, 0, Math.PI * 2);
    ctx.fill();
    const used = wrapText(ctx, 'Sol ' + entry.sol + ' · ' + entry.text, 1050, y, 202, 12, PALETTE.ink, 15, 2, 550);
    y += used + 7;
    if (y > 526) break;
  }
}

function drawShipPanel(ctx, world) {
  panel(ctx, 12, 344, 252, 196);
  text(ctx, '⬢ SAMPLE HOLD', 28, 372, 13, PALETTE.green, 850);
  world.planets.forEach((planet, i) => {
    const x = 42 + (i % 6) * 38;
    const y = 398 + Math.floor(i / 6) * 38;
    ctx.fillStyle = planet.sampled ? planet.colors[1] : 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = planet.sampled ? PALETTE.green : 'rgba(147,169,196,0.5)';
    ctx.lineWidth = planet.sampled ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, planet.sampled ? '✓' : String(i + 1), x, y + 4.5, 12,
      planet.sampled ? '#ffffff' : PALETTE.faint, 850, 'center');
  });
  ctx.fillStyle = 'rgba(110,205,255,0.25)';
  ctx.fillRect(28, 448, 220, 1.5);
  text(ctx, 'Speed ' + Math.round(world.speed) + ' m/s', 28, 472, 13, PALETTE.ink, 750);
  text(ctx, world.speed <= 92 ? 'landing-safe ✓' : 'too fast to land', 248, 472, 12,
    world.speed <= 92 ? PALETTE.green : PALETTE.amber, 700, 'right');
  const fitted = UPGRADES.filter((u) => world.upgrades.has(u.id)).map((u) => u.name);
  wrapText(ctx, fitted.length ? 'Fitted: ' + fitted.join(' · ') : 'No upgrades fitted — dock to refit.',
    28, 496, 220, 12.5, PALETTE.muted, 16, 2, 600);
  if (world.flarePhase !== 'calm') {
    text(ctx, world.flarePhase === 'flare' ? '☀ FLARE — shelter!' : '☀ Flare inbound…',
      28, 530, 13, PALETTE.coral, 850);
  }
}

function drawBottomBar(ctx, world, ui) {
  panel(ctx, 12, 652, 1256, 58);
  text(ctx, 'W thrust · A/D turn · S brake', 28, 678, 13.5, PALETTE.ink, 750);
  text(ctx, 'F scan · E land/dock · Tab target · H help', 28, 698, 12.5, PALETTE.muted, 650);
  for (const pad of TOUCH_PADS) {
    const active = (pad.id === 'thrust' && world.ship.thrusting)
      || (pad.id === 'brake' && world.ship.braking)
      || (pad.id === 'scan' && world.scanTarget);
    ctx.fillStyle = active ? 'rgba(53,224,194,0.4)' : 'rgba(18,52,86,0.85)';
    roundRect(ctx, pad.x, pad.y, pad.w, pad.h, 9);
    ctx.fill();
    ctx.strokeStyle = active ? PALETTE.teal : 'rgba(110,205,255,0.5)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, pad.x, pad.y, pad.w, pad.h, 9);
    ctx.stroke();
    text(ctx, pad.label, pad.x + pad.w / 2, pad.y + 29, pad.label.length > 1 ? 13 : 17, PALETTE.ink, 850, 'center');
  }
  const near = world.mode === 'fly' ? world.proximity() : null;
  let prompt = 'Explore east — outer worlds pay more.';
  if (world.mode === 'won') prompt = 'Chart handed in. New voyage with R.';
  else if (world.mode === 'lost') prompt = 'Voyage lost. New voyage with R.';
  else if (world.scanTarget) prompt = 'Scanning… hold F until the ring closes';
  else if (world.toast && world.time < world.toastUntil) prompt = world.toast;
  else if (near && near.kind === 'dock') prompt = 'E — Dock at ' + near.name;
  else if (near && near.kind === 'land') {
    prompt = world.speed <= 92 ? 'E — Land on ' + near.name : 'Brake (S) to land on ' + near.name;
  } else if (near && near.kind === 'site') prompt = 'Hold F — Scan ' + near.name;
  else if (near && near.kind === 'scan') prompt = 'Hold F — Scan ' + near.name;
  else if (world.mode === 'surface') prompt = 'Surface ops: choose 1 · 2 · 3';
  else if (world.mode === 'dock') prompt = 'Docked: refuel, repair, upgrade, cast off';
  wrapText(ctx, prompt, 756, 680, 372, 14.5, PALETTE.amber, 18, 2, 800);
  button(ctx, 1144, 662, 52, 38, ui.screen === 'pause' ? '▶' : '❚❚', 'pause');
  button(ctx, 1204, 662, 52, 38, '?', 'help');
}

function drawBanner(ctx, world) {
  const banner = world.banner;
  ctx.font = '900 27px ' + FONT;
  const w = Math.max(ctx.measureText(banner.title).width, 420) + 56;
  const x = 640 - w / 2;
  panel(ctx, x, 84, w, 66, 14);
  text(ctx, banner.title, 640, 116, 27, PALETTE.ink, 900, 'center');
  text(ctx, banner.sub, 640, 139, 13.5, PALETTE.cyan, 700, 'center');
}

function drawSurfacePanel(ctx, world, time) {
  const planet = world.landed;
  if (!planet) return;
  panel(ctx, 330, 84, 620, 556, 16);
  text(ctx, 'SURFACE OPS — ' + planet.name.toUpperCase(), 640, 122, 24, PALETTE.ink, 900, 'center');
  text(ctx, planet.kind + ' · ' + planet.temp + ' · ' + planet.gravity + ' · hazard: ' + planet.hazard,
    640, 146, 13.5, PALETTE.muted, 650, 'center');
  // Surface scene: sky, ranges, ground, landed ship, sample crystals.
  const sx = 362;
  const sy = 162;
  const sw = 556;
  const sh = 238;
  ctx.save();
  roundRect(ctx, sx, sy, sw, sh, 12);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, sy, 0, sy + sh);
  sky.addColorStop(0, planet.colors[2]);
  sky.addColorStop(0.62, planet.colors[1]);
  sky.addColorStop(1, planet.colors[0]);
  ctx.fillStyle = sky;
  ctx.fillRect(sx, sy, sw, sh);
  const rng = makeRng(hashString(planet.id + '-surface'));
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 46; i += 1) {
    ctx.globalAlpha = rngRange(rng, 0.25, 0.9);
    ctx.beginPath();
    ctx.arc(sx + rng() * sw, sy + rng() * sh * 0.5, rngRange(rng, 0.7, 1.9), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // A sister world hanging in the sky.
  const sister = ctx.createRadialGradient(sx + 452, sy + 44, 4, sx + 462, sy + 54, 34);
  sister.addColorStop(0, '#ffffff');
  sister.addColorStop(1, planet.colors[3]);
  ctx.fillStyle = sister;
  ctx.beginPath();
  ctx.arc(sx + 462, sy + 54, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = planet.colors[3] + '99';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(sx + 462, sy + 54, 52, 14, -0.3, 0, Math.PI * 2);
  ctx.stroke();
  // Mountain ranges, far then near.
  for (const layer of [0, 1]) {
    ctx.fillStyle = layer ? planet.colors[2] : planet.colors[1];
    ctx.globalAlpha = layer ? 0.96 : 0.72;
    ctx.beginPath();
    ctx.moveTo(sx, sy + sh);
    let x = sx;
    while (x < sx + sw) {
      const peak = sy + sh - (layer ? rngRange(rng, 52, 118) : rngRange(rng, 92, 168));
      ctx.lineTo(x + rngRange(rng, 26, 58), peak);
      x += rngRange(rng, 52, 96);
      ctx.lineTo(x, sy + sh - (layer ? 38 : 70));
    }
    ctx.lineTo(sx + sw, sy + sh);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Ground with a landing pad.
  ctx.fillStyle = planet.colors[2];
  ctx.fillRect(sx, sy + sh - 44, sw, 44);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(sx, sy + sh - 44, sw, 3);
  ctx.fillStyle = '#22344c';
  ctx.beginPath();
  ctx.ellipse(sx + 190, sy + sh - 34, 104, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(sx + 190, sy + sh - 34, 104, 15, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Landed ship on legs.
  ctx.save();
  ctx.translate(sx + 190, sy + sh - 66);
  ctx.strokeStyle = '#c9d9ea';
  ctx.lineWidth = 4;
  for (const leg of [-34, 0, 34]) {
    ctx.beginPath();
    ctx.moveTo(leg * 0.5, 12);
    ctx.lineTo(leg, 32);
    ctx.stroke();
  }
  const hull = ctx.createLinearGradient(0, -24, 0, 16);
  hull.addColorStop(0, '#ffffff');
  hull.addColorStop(1, '#71879f');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(56, 0);
  ctx.quadraticCurveTo(26, -24, -22, -20);
  ctx.lineTo(-40, -8);
  ctx.lineTo(-40, 10);
  ctx.quadraticCurveTo(20, 18, 56, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#146b96';
  ctx.beginPath();
  ctx.ellipse(16, -6, 17, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e0642f';
  ctx.beginPath();
  ctx.moveTo(56, 0); ctx.lineTo(34, -11); ctx.lineTo(34, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = Math.sin(time * 5) > 0 ? PALETTE.coral : '#5e2a24';
  ctx.beginPath();
  ctx.arc(-30, -18, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Sample crystals and a drill rig.
  for (let i = 0; i < 6; i += 1) {
    const cx = sx + 372 + i * 26;
    const ch = 26 + ((i * 37) % 30);
    ctx.fillStyle = planet.sampled ? 'rgba(255,255,255,0.35)' : planet.colors[3];
    ctx.beginPath();
    ctx.moveTo(cx, sy + sh - 40 - ch);
    ctx.lineTo(cx + 9, sy + sh - 40);
    ctx.lineTo(cx - 9, sy + sh - 40);
    ctx.closePath();
    ctx.fill();
  }
  text(ctx, planet.sampled ? 'sample aboard ✓' : 'sample site: ' + planet.sample,
    sx + 436, sy + sh - 16, 13, planet.sampled ? PALETTE.green : PALETTE.amber, 800, 'center');
  ctx.restore();
  ctx.strokeStyle = 'rgba(110,205,255,0.4)';
  roundRect(ctx, sx, sy, sw, sh, 12);
  ctx.stroke();
  wrapText(ctx, planet.note + ' Resource: ' + planet.resource + '.',
    362, 428, 556, 14.5, PALETTE.ink, 19, 2, 600);
  button(ctx, 362, 470, 176, 52, planet.sampled ? '✓ Sample aboard' : '1 · Collect sample',
    'choice1', PALETTE.green, !planet.sampled);
  button(ctx, 552, 470, 176, 52, planet.harvested ? '✓ Harvested' : '2 · Harvest ' + planet.resource.split(' ')[0],
    'choice2', PALETTE.cyan, !planet.harvested);
  button(ctx, 742, 470, 176, 52, '3 · Launch ↑', 'choice3', PALETTE.amber, true);
  text(ctx, 'Samples ' + world.samples + '/12 · Fuel ' + Math.round(world.fuel) + ' · Oxygen '
    + Math.round(world.oxygen) + ' · Hull ' + Math.round(world.hull) + ' · Credits ' + world.credits,
    640, 556, 14, PALETTE.muted, 750, 'center');
  text(ctx, 'Collecting can stir the hazard: ' + planet.hazard.toLowerCase() + '.',
    640, 582, 12.5, PALETTE.faint, 600, 'center');
  text(ctx, 'Keys 1 · 2 · 3 or click', 640, 616, 12, PALETTE.faint, 600, 'center');
}

function drawDockPanel(ctx, world, time) {
  const station = world.docked;
  if (!station) return;
  panel(ctx, 330, 84, 620, 556, 16);
  text(ctx, 'DOCKED — ' + station.name.toUpperCase(), 640, 122, 24, PALETTE.ink, 900, 'center');
  text(ctx, station.note + '  Credits: ' + world.credits, 640, 146, 13.5, PALETTE.muted, 650, 'center');
  // Station schematic strip.
  const sx = 362;
  const sy = 162;
  const sw = 556;
  const sh = 128;
  ctx.fillStyle = 'rgba(4,12,26,0.92)';
  roundRect(ctx, sx, sy, sw, sh, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,205,255,0.4)';
  roundRect(ctx, sx, sy, sw, sh, 12);
  ctx.stroke();
  const rng = makeRng(4242);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 60; i += 1) {
    ctx.globalAlpha = rngRange(rng, 0.2, 0.9);
    ctx.beginPath();
    ctx.arc(sx + rng() * sw, sy + rng() * sh, rngRange(rng, 0.6, 1.7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(640, sy + 64);
  ctx.scale(1.25, 1.25);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#1d4e89';
    ctx.fillRect(side > 0 ? 40 : -150, -20, 110, 40);
    ctx.strokeStyle = 'rgba(140,210,255,0.75)';
    for (let i = 0; i <= 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo((side > 0 ? 40 : -150) + i * 22, -20);
      ctx.lineTo((side > 0 ? 40 : -150) + i * 22, 20);
      ctx.stroke();
    }
    ctx.strokeRect(side > 0 ? 40 : -150, -20, 110, 40);
  }
  ctx.fillStyle = '#8fa6bd';
  ctx.fillRect(-46, -6, 92, 12);
  ctx.strokeStyle = '#d7e6f5';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = time * 0.7 + (i * Math.PI) / 4;
    ctx.fillStyle = i % 2 ? PALETTE.amber : PALETTE.cyan;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 38, Math.sin(a) * 38, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const hub = ctx.createRadialGradient(-8, -9, 3, 0, 0, 26);
  hub.addColorStop(0, '#ffffff');
  hub.addColorStop(1, '#5d718c');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(0, 0, 23, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#123a5e';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const free = station.home;
  button(ctx, 362, 308, 176, 48, '1 · Refuel ' + (free ? '(free)' : '40 cr'), 'choice1', PALETTE.amber);
  button(ctx, 552, 308, 176, 48, '2 · Oxygen ' + (free ? '(free)' : '25 cr'), 'choice2', PALETTE.teal);
  button(ctx, 742, 308, 176, 48, '3 · Repair ' + (free ? '(free)' : '55 cr'), 'choice3', PALETTE.green);
  text(ctx, 'REFIT BAY — permanent upgrades', 362, 392, 13, PALETTE.cyan, 850);
  UPGRADES.forEach((upgrade, i) => {
    const x = 362 + (i % 2) * 286;
    const y = 406 + Math.floor(i / 2) * 74;
    const owned = world.upgrades.has(upgrade.id);
    button(ctx, x, y, 270, 62,
      (i + 4) + ' · ' + upgrade.name + (owned ? ' ✓ fitted' : ' — ' + upgrade.cost + ' cr'),
      'choice' + (i + 4), PALETTE.violet, !owned);
    text(ctx, upgrade.desc, x + 135, y + 80 - 26, 11.5, PALETTE.muted, 650, 'center');
  });
  button(ctx, 512, 566, 256, 52, 'E · Cast off →', 'action', PALETTE.amber);
}

function drawTitleCard(ctx, ui) {
  panel(ctx, 376, 452, 528, 178, 16);
  text(ctx, 'CHART 12 WORLDS', 640, 502, 38, PALETTE.ink, 900, 'center');
  text(ctx, 'Scan, land and sample twelve worlds — then bring the chart home.',
    640, 528, 14.5, PALETTE.muted, 650, 'center');
  text(ctx, 'Fuel, oxygen and hull make every route a decision.',
    640, 550, 13.5, PALETTE.cyan, 650, 'center');
  button(ctx, 492, 566, 296, 48, '▶  LAUNCH  (Enter)', 'start', PALETTE.green);
  if (ui.best) text(ctx, 'Best score ' + ui.best, 640, 448, 12.5, PALETTE.amber, 750, 'center');
}

function drawPauseCard(ctx) {
  panel(ctx, 440, 238, 400, 216, 16);
  text(ctx, '❚❚ PAUSED', 640, 300, 34, PALETTE.ink, 900, 'center');
  text(ctx, 'The Cartographer drifts, waiting.', 640, 330, 14.5, PALETTE.muted, 650, 'center');
  button(ctx, 512, 352, 256, 48, '▶ Resume (P)', 'pause', PALETTE.green);
  button(ctx, 512, 408, 256, 40, 'Restart voyage (R)', 'restart', PALETTE.amber);
}

function drawHelpCard(ctx) {
  panel(ctx, 356, 84, 568, 552, 16);
  text(ctx, 'HOW TO CHART 12 WORLDS', 640, 128, 26, PALETTE.ink, 900, 'center');
  const rows = [
    ['W / ↑', 'Thrust — burns fuel, drift carries you'],
    ['A D / ← →', 'Turn the ship'],
    ['S / ↓', 'Brake — needed to land and dock safely'],
    ['Hold F', 'Scan a world or site inside scan range'],
    ['E', 'Land on a world · dock at a station'],
    ['1 – 7', 'Surface and dock choices'],
    ['Tab', 'Cycle course target (or click the star chart)'],
    ['N', 'Nav assist: steer and thrust toward target'],
    ['P / Esc', 'Pause'],
    ['M', 'Mute sound'],
    ['R', 'Restart the voyage'],
  ];
  rows.forEach((row, i) => {
    const y = 170 + i * 33;
    text(ctx, row[0], 404, y, 15, PALETTE.amber, 850);
    text(ctx, row[1], 532, y, 14.5, PALETTE.ink, 600);
  });
  wrapText(ctx, 'Win: sample all 12 worlds and dock home at Haven Dock. Lose: hull, oxygen or fuel runs out. '
    + 'Outer worlds pay more. Stations refuel, repair and fit upgrades. Touch pads work too.',
    404, 540, 472, 13.5, PALETTE.muted, 18, 3, 600);
  button(ctx, 552, 592, 176, 36, 'Close (H)', 'help', PALETTE.cyan);
}

function drawEndCard(ctx, world, won) {
  panel(ctx, 356, 118, 568, 492, 16);
  text(ctx, won ? '★ CHART COMPLETE ★' : 'VOYAGE LOST', 640, 184, 36,
    won ? PALETTE.green : PALETTE.coral, 900, 'center');
  wrapText(ctx, won
    ? 'All twelve worlds sampled and the chart handed in at Haven Dock. The rim has a map now — yours.'
    : world.loseReason + ' The log keeps what you found.',
  420, 220, 440, 15.5, PALETTE.ink, 21, 3, 600);
  const rows = [
    ['Samples', world.samples + ' / 12'],
    ['Worlds charted', world.charted + ' / 12'],
    ['Data gathered', String(world.data)],
    ['Credits', String(world.credits)],
    ['Time', formatTime(world.time) + ' · Sol ' + world.sol],
    ['Hull remaining', Math.round(world.hull) + ''],
  ];
  rows.forEach((row, i) => {
    const y = 298 + i * 30;
    text(ctx, row[0], 452, y, 14.5, PALETTE.muted, 700);
    text(ctx, row[1], 828, y, 15.5, PALETTE.ink, 850, 'right');
  });
  if (won) text(ctx, world.rating(), 640, 492, 17, PALETTE.amber, 900, 'center');
  text(ctx, 'SCORE ' + world.score(), 640, won ? 520 : 492, 22, PALETTE.cyan, 900, 'center');
  button(ctx, 512, 540, 256, 48, '↻ New voyage (R)', 'restart', PALETTE.green);
}
