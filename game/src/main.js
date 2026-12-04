// Main loop: fixed-step simulation, screen state (title, pause, help),
// commands and clicks routed into the world, sound cues on discoveries.
import { SoundBank } from './audio.js';
import { BEST_KEY, FIELD, STEP, WORLD } from './config.js';
import { Input } from './input.js';
import { clickZones, draw } from './render.js';
import { stageShot } from './shots.js';
import { World, distance } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 12;
const world = new World(seed);
const sound = new SoundBank();
const input = new Input(canvas, () => sound.ensure());

let screen = 'title';
let best = readBest();
const shot = params.get('shot');
if (shot) screen = stageShot(shot, world);

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest() {
  const score = world.score();
  if (score > best) {
    best = score;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Storage can be unavailable; the voyage still counts.
    }
  }
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.style.width = Math.floor(FIELD.width * scale) + 'px';
  canvas.style.height = Math.floor(FIELD.height * scale) + 'px';
  canvas.width = FIELD.width * dpr;
  canvas.height = FIELD.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function restart() {
  world.reset();
  screen = 'play';
  sound.click();
  announce('New voyage. Chart twelve worlds and bring the samples home.');
}

function announce(message) {
  if (status) status.textContent = message;
}

function handleCommand(command) {
  sound.ensure();
  if (command === 'mute') {
    announce(sound.toggleMute() ? 'Sound muted.' : 'Sound on.');
    return;
  }
  if (command === 'restart') {
    restart();
    return;
  }
  if (screen === 'title') {
    if (command === 'action') {
      screen = 'play';
      sound.discovery();
      announce('Launched. Scan worlds with F, land with E.');
    } else if (command === 'help') screen = 'help';
    return;
  }
  if (command === 'help') {
    screen = screen === 'help' ? 'play' : 'help';
    return;
  }
  if (screen === 'help') return;
  if (command === 'pause') {
    if (world.mode === 'fly') screen = screen === 'pause' ? 'play' : 'pause';
    return;
  }
  if (screen === 'pause') return;
  if (world.mode === 'won' || world.mode === 'lost') return;

  if (world.mode === 'surface') {
    if (command === 'choice1' && world.collectSample()) sound.sample();
    else if (command === 'choice2' && world.harvest()) sound.click();
    else if (command === 'choice3' || command === 'action') {
      world.launch();
      sound.dock();
    }
    return;
  }
  if (world.mode === 'dock') {
    const services = { choice1: 'fuel', choice2: 'oxygen', choice3: 'hull' };
    const upgrades = { choice4: 'tank', choice5: 'scanner', choice6: 'hull', choice7: 'engine' };
    if (services[command]) {
      if (world.service(services[command])) sound.click();
    } else if (command in upgrades) {
      if (world.buyUpgrade(upgrades[command])) sound.discovery();
    } else if (command === 'action') {
      world.undock();
      sound.dock();
    }
    return;
  }
  if (command === 'action') {
    const result = world.action();
    if (result === 'land' || result === 'dock') sound.dock();
    else if (result === 'too-fast') sound.alarm();
  } else if (command === 'target') {
    world.cycleTarget();
    sound.click();
  } else if (command === 'nav') {
    world.navAssist = !world.navAssist;
    world.say('Nav assist ' + (world.navAssist ? 'ON — steering to ' + world.target().name : 'off'));
    sound.click();
  }
}

function handleClick(click) {
  if (!click) return;
  for (let i = clickZones.length - 1; i >= 0; i -= 1) {
    const zone = clickZones[i];
    if (click.x < zone.x || click.x > zone.x + zone.w || click.y < zone.y || click.y > zone.y + zone.h) continue;
    if (zone.action === 'minimap') {
      setTargetFromChart(click, zone);
    } else if (zone.action === 'start') {
      handleCommand('action');
    } else {
      handleCommand(zone.action);
    }
    return;
  }
  // Clicking a world in the main view sets the course target.
  if (screen === 'play' && world.mode === 'fly' && click.x > 276 && click.x < 1004 && click.y > 80 && click.y < 640) {
    const camX = Math.max(0, Math.min(WORLD.width - FIELD.width, world.ship.x - FIELD.width / 2));
    const camY = Math.max(0, Math.min(WORLD.height - FIELD.height, world.ship.y - FIELD.height / 2));
    const wx = click.x + camX;
    const wy = click.y + camY;
    let nearest = null;
    for (const body of [...world.planets, ...world.stations]) {
      const d = distance(wx, wy, body.x, body.y);
      if (d < 260 && (!nearest || d < nearest.d)) nearest = { body, d };
    }
    if (nearest) {
      world.targetId = nearest.body.id;
      world.say('Course set: ' + nearest.body.name);
      sound.click();
    }
  }
}

function setTargetFromChart(click, zone) {
  const wx = ((click.x - zone.x) / zone.w) * WORLD.width;
  const wy = ((click.y - zone.y) / zone.h) * WORLD.height;
  let nearest = null;
  for (const body of [...world.planets, ...world.stations]) {
    const d = distance(wx, wy, body.x, body.y);
    if (!nearest || d < nearest.d) nearest = { body, d };
  }
  if (nearest) {
    world.targetId = nearest.body.id;
    world.say('Course set: ' + nearest.body.name);
    sound.click();
  }
}

let last = performance.now();
let accumulator = 0;
let previous = snapshot();
let announcedEnd = false;

function snapshot() {
  return {
    charted: world.charted, samples: world.samples, hull: world.hull,
    mode: world.mode, scanProgress: world.scanProgress,
  };
}

function soundCues(now) {
  if (now.charted > previous.charted) sound.discovery();
  if (now.samples > previous.samples) sound.sample();
  if (previous.hull - now.hull > 3) sound.alarm();
  if (now.mode === 'won' && previous.mode !== 'won') {
    sound.win();
    saveBest();
    announce('Chart complete. Score ' + world.score() + '.');
  }
  if (now.mode === 'lost' && previous.mode !== 'lost') {
    sound.lose();
    saveBest();
    announce(world.loseReason);
  }
  if (world.scanTarget && Math.floor(now.scanProgress * 8) !== Math.floor(previous.scanProgress * 8)) {
    sound.scanPing(now.scanProgress);
  }
  previous = now;
}

function frame(nowMs) {
  const elapsed = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  for (const command of input.takeCommands()) handleCommand(command);
  handleClick(input.takeClick());
  if (!shot && screen === 'play') {
    accumulator += elapsed;
    const steering = input.steering();
    while (accumulator >= STEP) {
      world.step(STEP, steering);
      accumulator -= STEP;
    }
    sound.setEngine(world.ship.thrusting && world.mode === 'fly');
    soundCues(snapshot());
    if ((world.mode === 'won' || world.mode === 'lost') && !announcedEnd) announcedEnd = true;
    if (world.mode === 'fly') announcedEnd = false;
  }
  draw(ctx, world, { screen, best, time: nowMs / 1000 });
  window.requestAnimationFrame(frame);
}

announce('Chart 12 Worlds. Press Enter to launch, H for help.');
window.requestAnimationFrame(frame);
