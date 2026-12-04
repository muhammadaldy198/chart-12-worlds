// The simulation: ship physics with thrust and drift, scanning, landing and
// sampling, docking and upgrades, missions, hazards, win and lose. Rendering
// and input live elsewhere; this file only moves the world forward.
import { MISSIONS, PLANETS, RANGES, SHIP, SITES, STATIONS, UPGRADES, WORLD } from './config.js';
import { makeRng, rngRange } from './random.js';

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class World {
  constructor(seed = 12) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.rng = makeRng(this.seed * 7919 + 13);
    this.time = 0;
    this.mode = 'fly'; // fly | surface | dock | won | lost
    this.ship = {
      x: SHIP.startX, y: SHIP.startY, vx: 46, vy: -18,
      angle: SHIP.startAngle, thrusting: false, braking: false, invulnerable: 0,
    };
    this.fuel = SHIP.fuelMax;
    this.fuelMax = SHIP.fuelMax;
    this.oxygen = SHIP.oxygenMax;
    this.hull = SHIP.hullMax;
    this.hullMax = SHIP.hullMax;
    this.credits = 80;
    this.data = 0;
    this.planets = PLANETS.map((p) => ({ ...p, charted: false, sampled: false, harvested: false }));
    this.stations = STATIONS.map((s) => ({ ...s, visited: false }));
    this.sites = SITES.map((s) => ({ ...s, done: false }));
    this.asteroids = this.makeAsteroids();
    this.particles = [];
    this.log = [];
    this.banner = null;
    this.toast = '';
    this.toastUntil = 0;
    this.scanTarget = null;
    this.scanProgress = 0;
    this.landed = null;
    this.docked = null;
    this.targetId = 'cinder';
    this.navAssist = false;
    this.upgrades = new Set();
    this.missionIndex = 0;
    this.dockedKestrel = 0;
    this.rimSample = 0;
    this.flareAt = 78;
    this.flarePhase = 'calm'; // calm | warning | flare
    this.strandedFor = 0;
    this.warned = new Set();
    this.stats = { scans: 0, landings: 0, docks: 0, rescues: 0, samples: 0 };
    this.loseReason = '';
    this.addLog('Left Haven Dock. Twelve worlds wait to be charted.', 'mission');
    this.addLog('Scan a world with F, land with E, dock with E.', 'info');
  }

  makeAsteroids() {
    const rocks = [];
    const belts = [
      { x: 1500, y: 1080, spreadX: 420, spreadY: 260, count: 26 },
      { x: 2920, y: 1500, spreadX: 520, spreadY: 380, count: 34 },
      { x: 3680, y: 2060, spreadX: 460, spreadY: 320, count: 26 },
    ];
    for (const belt of belts) {
      for (let i = 0; i < belt.count; i += 1) {
        rocks.push({
          x: belt.x + rngRange(this.rng, -belt.spreadX, belt.spreadX),
          y: belt.y + rngRange(this.rng, -belt.spreadY, belt.spreadY),
          vx: rngRange(this.rng, -14, 14), vy: rngRange(this.rng, -10, 10),
          r: rngRange(this.rng, 9, 30), spin: rngRange(this.rng, -0.7, 0.7),
          angle: rngRange(this.rng, 0, Math.PI * 2), seed: Math.floor(this.rng() * 1e9),
        });
      }
    }
    return rocks;
  }

  get sol() { return Math.floor(this.time / 45) + 1; }
  get charted() { return this.planets.filter((p) => p.charted).length; }
  get samples() { return this.planets.filter((p) => p.sampled).length; }
  get speed() { return Math.hypot(this.ship.vx, this.ship.vy); }
  get scanRange() { return RANGES.scan * (this.upgrades.has('scanner') ? 1.45 : 1); }

  mission() { return MISSIONS[this.missionIndex] || null; }

  missionProgress() {
    const m = this.mission();
    if (!m) return 0;
    if (m.metric === 'charted') return this.charted;
    if (m.metric === 'samples') return this.samples;
    if (m.metric === 'dockedKestrel') return this.dockedKestrel;
    if (m.metric === 'rimSample') return this.rimSample;
    return 0;
  }

  target() {
    return this.planets.find((p) => p.id === this.targetId)
      || this.stations.find((s) => s.id === this.targetId)
      || this.sites.find((s) => s.id === this.targetId)
      || this.planets[0];
  }

  cycleTarget() {
    const ids = [...this.planets.map((p) => p.id), ...this.stations.map((s) => s.id)];
    const next = ids[(ids.indexOf(this.targetId) + 1) % ids.length];
    this.targetId = next;
    this.say('Course set: ' + this.target().name);
  }

  addLog(text, kind = 'info') {
    this.log.unshift({ sol: this.sol, text, kind });
    this.log = this.log.slice(0, 7);
  }

  say(text) {
    this.toast = text;
    this.toastUntil = this.time + 3.2;
  }

  showBanner(title, sub) {
    this.banner = { title, sub, until: this.time + 3.6 };
  }

  burst(x, y, color, count = 26, speed = 130) {
    for (let i = 0; i < count; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const v = rngRange(this.rng, speed * 0.25, speed);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: rngRange(this.rng, 0.5, 1.4), maxLife: 1.4, color, size: rngRange(this.rng, 1.6, 3.6),
      });
    }
  }

  nearestPlanet(maxDist = Infinity) {
    let best = null;
    for (const p of this.planets) {
      const d = distance(this.ship.x, this.ship.y, p.x, p.y) - p.r;
      if (d < maxDist && (!best || d < best.d)) best = { planet: p, d };
    }
    return best;
  }

  nearestStation(maxDist = Infinity) {
    let best = null;
    for (const s of this.stations) {
      const d = distance(this.ship.x, this.ship.y, s.x, s.y);
      if (d < maxDist && (!best || d < best.d)) best = { station: s, d };
    }
    return best;
  }

  nearestSite(maxDist = Infinity) {
    let best = null;
    for (const s of this.sites) {
      if (s.done) continue;
      const d = distance(this.ship.x, this.ship.y, s.x, s.y) - s.r;
      if (d < maxDist && (!best || d < best.d)) best = { site: s, d };
    }
    return best;
  }

  // What the action key would do right now, for the prompt line.
  proximity() {
    const station = this.nearestStation(RANGES.dock);
    if (station) return { kind: 'dock', name: station.station.name, d: station.d };
    const planet = this.nearestPlanet(RANGES.land);
    if (planet) return { kind: 'land', name: planet.planet.name, d: planet.d };
    const site = this.nearestSite(RANGES.collect);
    if (site) return { kind: 'site', name: site.site.name, d: site.d };
    const scan = this.nearestPlanet(this.scanRange);
    if (scan && !scan.planet.charted) return { kind: 'scan', name: scan.planet.name, d: scan.d };
    return null;
  }

  step(dt, input) {
    if (this.mode === 'won' || this.mode === 'lost') return;
    this.time += dt;
    this.updateParticles(dt);
    this.updateAsteroids(dt);
    if (this.mode !== 'fly') {
      // Landed or docked: life support is topped up slowly, the clock runs.
      this.oxygen = Math.min(SHIP.oxygenMax, this.oxygen + dt * 2.4);
      return;
    }
    this.flyShip(dt, input);
    this.updateScan(dt, input);
    this.updateHazards(dt);
    this.checkMissions();
    this.checkLose(dt);
  }

  flyShip(dt, input) {
    const ship = this.ship;
    ship.invulnerable = Math.max(0, ship.invulnerable - dt);
    let turn = input.turn;
    let thrust = input.thrust;
    if (this.navAssist && this.fuel > 0) {
      const t = this.target();
      const wanted = Math.atan2(t.y - ship.y, t.x - ship.x);
      const diff = angleDiff(ship.angle, wanted);
      turn = Math.max(-1, Math.min(1, diff * 2.2));
      thrust = Math.abs(diff) < 0.55 && this.speed < 250;
    }
    ship.angle += turn * SHIP.turn * dt;
    ship.thrusting = Boolean(thrust && this.fuel > 0);
    ship.braking = Boolean(input.brake && this.fuel > 0);
    if (ship.thrusting) {
      const power = SHIP.thrust * (this.upgrades.has('engine') ? 1.3 : 1);
      ship.vx += Math.cos(ship.angle) * power * dt;
      ship.vy += Math.sin(ship.angle) * power * dt;
      const burn = SHIP.fuelPerSecond * (this.upgrades.has('engine') ? 0.72 : 1);
      this.fuel = Math.max(0, this.fuel - burn * dt);
      if (this.rng() < 0.85) {
        this.particles.push({
          x: ship.x - Math.cos(ship.angle) * 20, y: ship.y - Math.sin(ship.angle) * 20,
          vx: -Math.cos(ship.angle) * rngRange(this.rng, 90, 170) + rngRange(this.rng, -22, 22),
          vy: -Math.sin(ship.angle) * rngRange(this.rng, 90, 170) + rngRange(this.rng, -22, 22),
          life: rngRange(this.rng, 0.25, 0.6), maxLife: 0.6,
          color: this.rng() < 0.5 ? '#ffc857' : '#62dcff', size: rngRange(this.rng, 2, 4.4),
        });
      }
    }
    if (ship.braking) {
      const damp = Math.exp(-SHIP.brakeDamp * dt);
      ship.vx *= damp;
      ship.vy *= damp;
      this.fuel = Math.max(0, this.fuel - 1.1 * dt);
    }
    // Gentle gravity near a world makes orbits and landings feel real.
    const near = this.nearestPlanet(560);
    if (near) {
      const p = near.planet;
      const d = Math.max(70, distance(ship.x, ship.y, p.x, p.y));
      const pull = Math.min(46, (p.r * 2600) / (d * d));
      ship.vx += ((p.x - ship.x) / d) * pull * dt;
      ship.vy += ((p.y - ship.y) / d) * pull * dt;
      if (d < p.r + SHIP.radius) {
        // Skimming the atmosphere: push out, scrub speed, warn once.
        const push = (p.r + SHIP.radius + 2) / d;
        ship.x = p.x + (ship.x - p.x) * push;
        ship.y = p.y + (ship.y - p.y) * push;
        if (this.speed > 150 && ship.invulnerable <= 0) {
          this.damage(7, 'Atmosphere scrape over ' + p.name + '. Slow down to land.');
          ship.invulnerable = 1.2;
        }
        ship.vx *= 0.72;
        ship.vy *= 0.72;
      }
    }
    const drift = Math.exp(-SHIP.driftDamp * dt);
    ship.vx *= drift;
    ship.vy *= drift;
    const speed = this.speed;
    if (speed > SHIP.maxSpeed) {
      ship.vx *= SHIP.maxSpeed / speed;
      ship.vy *= SHIP.maxSpeed / speed;
    }
    ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x + ship.vx * dt));
    ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y + ship.vy * dt));
    this.oxygen = Math.max(0, this.oxygen - SHIP.oxygenPerSecond * dt);
    this.warnOnce('fuel25', this.fuel < 26 && this.fuel > 0, 'Fuel under a quarter. Plan a dock or harvest comet ice.');
    this.warnOnce('oxygen25', this.oxygen < 26, 'Oxygen low. Land or dock to refill life support.');
    this.warnOnce('hull35', this.hull < 36, 'Hull critical. A station can plate the damage.');
  }

  warnOnce(key, condition, text) {
    if (condition && !this.warned.has(key)) {
      this.warned.add(key);
      this.addLog(text, 'warn');
      this.say(text);
    }
    if (!condition) this.warned.delete(key);
  }

  updateScan(dt, input) {
    const near = this.nearestPlanet(this.scanRange);
    const site = this.nearestSite(this.scanRange);
    let candidate = null;
    if (near && !near.planet.charted) candidate = { kind: 'planet', ref: near.planet, d: near.d };
    else if (site) candidate = { kind: 'site', ref: site.site, d: site.d };
    if (!input.scan || !candidate) {
      this.scanProgress = Math.max(0, this.scanProgress - dt * 0.7);
      if (this.scanProgress === 0) this.scanTarget = null;
      return;
    }
    if (this.scanTarget !== candidate.ref.id) {
      this.scanTarget = candidate.ref.id;
      this.scanProgress = 0;
    }
    const rate = (this.upgrades.has('scanner') ? 0.62 : 0.42);
    this.scanProgress += dt * rate;
    if (this.rng() < 0.4) {
      this.burst(candidate.ref.x, candidate.ref.y, '#62dcff', 2, 60);
    }
    if (this.scanProgress >= 1) {
      this.scanProgress = 0;
      this.scanTarget = null;
      if (candidate.kind === 'planet') this.finishPlanetScan(candidate.ref);
      else this.finishSiteScan(candidate.ref);
    }
  }

  finishPlanetScan(planet) {
    planet.charted = true;
    this.stats.scans += 1;
    const dataGain = 40 + planet.tier * 35;
    const creditGain = 25 + planet.tier * 20;
    this.data += dataGain;
    this.credits += creditGain;
    this.addLog('Charted ' + planet.name + ' — ' + planet.kind.toLowerCase() + ', ' + planet.sample.toLowerCase() + ' below.', 'discovery');
    this.showBanner(planet.name.toUpperCase() + ' CHARTED', planet.kind + ' · +' + dataGain + ' data · +' + creditGain + ' credits');
    this.burst(planet.x, planet.y, planet.colors[3], 42, 190);
    this.checkMissions();
  }

  finishSiteScan(site) {
    site.done = true;
    this.stats.scans += 1;
    if (site.reward === 'fuel') {
      this.fuel = Math.min(this.fuelMax, this.fuel + 55);
      this.addLog('Harvested comet ice: +55 fuel.', 'discovery');
      this.showBanner('COMET ICE HARVESTED', '+55 fuel from ' + site.name);
    } else if (site.reward === 'credits') {
      this.credits += 150;
      this.stats.rescues += 1;
      this.addLog('Rescued the stranded skiff: +150 credits.', 'discovery');
      this.showBanner('SKIFF RESCUED', 'The crew waves you on · +150 credits');
    } else {
      this.data += 220;
      this.credits += 80;
      this.addLog('Recovered ark star charts: +220 data.', 'discovery');
      this.showBanner('ARK CHARTS RECOVERED', '+220 data · +80 credits');
    }
    this.burst(site.x, site.y, '#ffc857', 36, 160);
  }

  updateAsteroids(dt) {
    for (const rock of this.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < 20 || rock.x > WORLD.width - 20) rock.vx *= -1;
      if (rock.y < 20 || rock.y > WORLD.height - 20) rock.vy *= -1;
      rock.x = Math.max(20, Math.min(WORLD.width - 20, rock.x));
      rock.y = Math.max(20, Math.min(WORLD.height - 20, rock.y));
    }
    if (this.mode !== 'fly' || this.ship.invulnerable > 0) return;
    for (const rock of this.asteroids) {
      const d = distance(this.ship.x, this.ship.y, rock.x, rock.y);
      if (d < rock.r + SHIP.radius - 4) {
        const base = 6 + this.speed * 0.045;
        this.damage(this.upgrades.has('hull') ? base / 2 : base, 'Asteroid strike! Hull plating groans.');
        const push = (rock.r + SHIP.radius + 4) / Math.max(1, d);
        this.ship.x = rock.x + (this.ship.x - rock.x) * push;
        this.ship.y = rock.y + (this.ship.y - rock.y) * push;
        this.ship.vx = (this.ship.x - rock.x) * 2.4;
        this.ship.vy = (this.ship.y - rock.y) * 2.4;
        this.ship.invulnerable = 1.4;
        this.burst(this.ship.x, this.ship.y, '#ff7a66', 24, 150);
        break;
      }
    }
  }

  updateHazards(dt) {
    if (this.flarePhase === 'calm' && this.time >= this.flareAt) {
      this.flarePhase = 'warning';
      this.addLog('Solar flare inbound. Shelter near a world or dock.', 'warn');
      this.say('SOLAR FLARE INBOUND — shelter near a planet');
    } else if (this.flarePhase === 'warning' && this.time >= this.flareAt + 7) {
      this.flarePhase = 'flare';
      this.showBanner('SOLAR FLARE', 'Radiation washing over the system');
    } else if (this.flarePhase === 'flare') {
      const sheltered = this.nearestPlanet(240) !== null;
      if (!sheltered) this.hull = Math.max(0, this.hull - dt * 2.6);
      if (this.time >= this.flareAt + 12) {
        this.flarePhase = 'calm';
        this.flareAt = this.time + rngRange(this.rng, 85, 130);
        this.addLog('The flare passes. Instruments settle.', 'info');
      }
    }
  }

  damage(amount, text) {
    this.hull = Math.max(0, this.hull - amount);
    this.addLog(text + ' Hull ' + Math.round(this.hull) + '.', 'warn');
    this.say(text);
  }

  // The E key: dock, land, or work a site, whichever is nearest.
  action() {
    if (this.mode !== 'fly') return null;
    const station = this.nearestStation(RANGES.dock);
    if (station) {
      if (this.speed > SHIP.safeLandingSpeed + 40) {
        this.say('Too fast to dock — brake with S / ↓');
        return 'too-fast';
      }
      this.dock(station.station);
      return 'dock';
    }
    const planet = this.nearestPlanet(RANGES.land);
    if (planet) {
      if (this.speed > SHIP.safeLandingSpeed) {
        this.say('Too fast to land on ' + planet.planet.name + ' — brake with S / ↓');
        return 'too-fast';
      }
      this.land(planet.planet);
      return 'land';
    }
    const site = this.nearestSite(RANGES.collect);
    if (site) {
      this.say('Hold F to scan ' + site.site.name);
      return 'scan-hint';
    }
    this.say('Nothing in reach. Fly to a world, then scan (F) or land (E).');
    return null;
  }

  land(planet) {
    this.mode = 'surface';
    this.landed = planet;
    this.stats.landings += 1;
    this.ship.vx = 0;
    this.ship.vy = 0;
    if (!planet.charted) {
      planet.charted = true;
      this.data += 30 + planet.tier * 25;
      this.addLog('Touched down on uncharted ' + planet.name + ' and charted it from the surface.', 'discovery');
    } else {
      this.addLog('Landed on ' + planet.name + '. ' + planet.note, 'info');
    }
    this.showBanner('LANDED — ' + planet.name.toUpperCase(), planet.kind + ' · ' + planet.temp + ' · ' + planet.gravity);
    this.checkMissions();
  }

  collectSample() {
    const planet = this.landed;
    if (!planet || planet.sampled) return false;
    planet.sampled = true;
    this.stats.samples += 1;
    if (planet.id === 'aurora') this.rimSample = 1;
    const creditGain = 45 + planet.tier * 35;
    const dataGain = 60 + planet.tier * 45;
    this.credits += creditGain;
    this.data += dataGain;
    this.addLog('Sample secured: ' + planet.sample + ' from ' + planet.name + ' (' + this.samples + '/12).', 'discovery');
    this.showBanner('SAMPLE ' + this.samples + ' OF 12', planet.sample + ' · +' + creditGain + ' credits · +' + dataGain + ' data');
    // Surface hazards bite sometimes; the log says exactly what it cost.
    if (this.rng() < 0.34) {
      const cost = 4 + planet.tier * 2;
      this.hull = Math.max(1, this.hull - cost);
      this.addLog(planet.hazard + ' scoured the hull for ' + cost + ' on ' + planet.name + '.', 'warn');
    }
    if (this.samples >= 12) this.addLog('All 12 samples aboard. Bring the chart home to Haven Dock.', 'mission');
    this.checkMissions();
    return true;
  }

  harvest() {
    const planet = this.landed;
    if (!planet || planet.harvested) return false;
    planet.harvested = true;
    if (planet.resource.includes('ice') || planet.resource.includes('water') || planet.resource.includes('Helium')) {
      this.fuel = Math.min(this.fuelMax, this.fuel + 34);
      this.addLog('Refined ' + planet.resource.toLowerCase() + ' into +34 fuel.', 'discovery');
    } else {
      this.credits += 55;
      this.addLog('Sold a hold of ' + planet.resource.toLowerCase() + ': +55 credits.', 'discovery');
    }
    this.oxygen = Math.min(SHIP.oxygenMax, this.oxygen + 30);
    return true;
  }

  launch() {
    if (this.mode !== 'surface' || !this.landed) return;
    const planet = this.landed;
    const away = Math.atan2(this.ship.y - planet.y, this.ship.x - planet.x);
    this.ship.x = planet.x + Math.cos(away) * (planet.r + 70);
    this.ship.y = planet.y + Math.sin(away) * (planet.r + 70);
    this.ship.angle = away;
    this.ship.vx = Math.cos(away) * 85;
    this.ship.vy = Math.sin(away) * 85;
    this.landed = null;
    this.mode = 'fly';
    this.addLog('Launched from ' + planet.name + '.', 'info');
  }

  dock(station) {
    this.mode = 'dock';
    this.docked = station;
    station.visited = true;
    this.stats.docks += 1;
    this.ship.vx = 0;
    this.ship.vy = 0;
    if (station.id === 'kestrel') this.dockedKestrel = 1;
    this.addLog('Docked at ' + station.name + '. ' + station.note, 'info');
    this.showBanner('DOCKED — ' + station.name.toUpperCase(), station.note);
    if (station.home && this.samples >= 12) {
      this.mode = 'won';
      this.addLog('The completed chart of 12 worlds is handed in at Haven Dock.', 'mission');
      return;
    }
    this.checkMissions();
  }

  undock() {
    if (this.mode !== 'dock' || !this.docked) return;
    this.ship.x = this.docked.x + 90;
    this.ship.y = this.docked.y + 46;
    this.ship.angle = -0.4;
    this.ship.vx = 40;
    this.ship.vy = -14;
    this.addLog('Cast off from ' + this.docked.name + '.', 'info');
    this.docked = null;
    this.mode = 'fly';
  }

  // Station services, priced so a route is a real decision.
  service(kind) {
    if (this.mode !== 'dock') return false;
    const prices = { fuel: 40, oxygen: 25, hull: 55 };
    const price = this.docked && this.docked.home ? 0 : prices[kind];
    if (this.credits < price) {
      this.say('Not enough credits (' + price + ' needed). Scan and sample worlds to earn.');
      return false;
    }
    if (kind === 'fuel') {
      if (this.fuel >= this.fuelMax - 1) { this.say('Fuel tank already full.'); return false; }
      this.fuel = this.fuelMax;
    } else if (kind === 'oxygen') {
      if (this.oxygen >= SHIP.oxygenMax - 1) { this.say('Oxygen already full.'); return false; }
      this.oxygen = SHIP.oxygenMax;
    } else if (kind === 'hull') {
      if (this.hull >= this.hullMax - 1) { this.say('Hull already sound.'); return false; }
      this.hull = this.hullMax;
    }
    this.credits -= price;
    this.addLog('Station service: ' + kind + ' restored' + (price ? ' for ' + price + ' credits.' : ' free at home port.'), 'info');
    return true;
  }

  buyUpgrade(id) {
    const upgrade = UPGRADES.find((u) => u.id === id);
    if (!upgrade || this.upgrades.has(id) || this.mode !== 'dock') return false;
    if (this.credits < upgrade.cost) {
      this.say(upgrade.name + ' costs ' + upgrade.cost + ' credits.');
      return false;
    }
    this.credits -= upgrade.cost;
    this.upgrades.add(id);
    if (id === 'tank') { this.fuelMax += 35; this.fuel += 35; }
    if (id === 'hull') { this.hullMax += 40; this.hull += 40; }
    this.addLog('Fitted ' + upgrade.name + ': ' + upgrade.desc + '.', 'discovery');
    this.showBanner(upgrade.name.toUpperCase() + ' FITTED', upgrade.desc);
    return true;
  }

  checkMissions() {
    let mission = this.mission();
    while (mission && this.missionProgress() >= mission.goal) {
      this.credits += mission.pay;
      this.addLog('Mission complete: ' + mission.title + ' (+' + mission.pay + ' credits).', 'mission');
      this.showBanner('MISSION COMPLETE', mission.title + ' · +' + mission.pay + ' credits');
      this.missionIndex += 1;
      mission = this.mission();
      if (mission) this.addLog('New mission: ' + mission.title + '. ' + mission.hint, 'mission');
    }
  }

  checkLose(dt) {
    if (this.hull <= 0) return this.lose('The hull gave way among the stars.');
    if (this.oxygen <= 0) return this.lose('Oxygen ran out far from any dock.');
    if (this.fuel <= 0 && this.speed < 28 && !this.nearestStation(RANGES.dock + 160)) {
      this.strandedFor += dt;
      if (this.strandedFor > 4 && this.strandedFor < 4.1) {
        this.say('No fuel and no drift — stranded unless a dock is near.');
      }
      if (this.strandedFor > 16) return this.lose('Stranded with empty tanks, the chart unfinished.');
    } else {
      this.strandedFor = 0;
    }
    return null;
  }

  lose(reason) {
    this.mode = 'lost';
    this.loseReason = reason;
    this.addLog(reason, 'warn');
  }

  score() {
    const base = this.samples * 1000 + this.charted * 350 + this.data * 2 + this.credits;
    const timeBonus = this.mode === 'won' ? Math.max(0, 2400 - Math.floor(this.time) * 2) : 0;
    return base + timeBonus + Math.round(this.hull) * 4;
  }

  rating() {
    if (this.mode !== 'won') return '';
    if (this.hull > 70 && this.time < 900) return 'S — Master Cartographer';
    if (this.hull > 45) return 'A — Rim Runner';
    if (this.hull > 22) return 'B — Steady Surveyor';
    return 'C — Lucky Drifter';
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
}
