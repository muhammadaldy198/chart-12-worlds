// Screenshot scenes behind ?shot=start|surface|dock|end. Each one puts the
// real world into a state a player reaches — charted worlds, samples aboard,
// a scan in progress, a landing, a refit, a finished chart — so the frame is
// the game's own render of its own rules, the same every time.

function chartAndSample(world, chartedIds, sampledIds) {
  for (const planet of world.planets) {
    planet.charted = chartedIds.includes(planet.id);
    planet.sampled = sampledIds.includes(planet.id);
    if (planet.sampled) planet.charted = true;
  }
}

function stageMidVoyage(world) {
  chartAndSample(world,
    ['lumen', 'cinder', 'brine', 'frost', 'dune'],
    ['lumen', 'cinder', 'brine']);
  world.credits = 265;
  world.data = 640;
  world.fuel = 68;
  world.oxygen = 82;
  world.hull = 91;
  world.time = 412;
  world.missionIndex = 3;
  world.log = [
    { sol: 10, text: 'Charted Duneharbor — desert world, singing sand below.', kind: 'discovery' },
    { sol: 9, text: 'Sample secured: Glow plankton from Brineveil (3/12).', kind: 'discovery' },
    { sol: 8, text: 'Harvested comet ice: +55 fuel.', kind: 'discovery' },
    { sol: 7, text: 'Mission complete: Collect 3 samples (+90 credits).', kind: 'mission' },
    { sol: 6, text: 'Charted Frostmere — ice world, ancient ice core below.', kind: 'discovery' },
  ];
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'surface') {
    stageMidVoyage(world);
    chartAndSample(world,
      ['lumen', 'cinder', 'brine', 'frost', 'dune', 'moss', 'ring', 'violet', 'crystal'],
      ['lumen', 'cinder', 'brine', 'frost', 'dune', 'moss', 'ring']);
    world.credits = 390;
    world.data = 1480;
    world.fuel = 54;
    world.oxygen = 76;
    world.hull = 84;
    const crystal = world.planets.find((p) => p.id === 'crystal');
    world.ship.x = crystal.x - 180;
    world.ship.y = crystal.y + 120;
    world.targetId = 'crystal';
    world.land(crystal);
    world.banner = null;
    return 'play';
  }
  if (name === 'dock') {
    stageMidVoyage(world);
    chartAndSample(world,
      ['lumen', 'cinder', 'brine', 'frost', 'dune', 'moss', 'ring', 'violet'],
      ['lumen', 'cinder', 'brine', 'frost', 'dune', 'moss']);
    world.credits = 430;
    world.data = 1290;
    world.fuel = 31;
    world.oxygen = 64;
    world.hull = 72;
    world.upgrades.add('tank');
    world.fuelMax = 135;
    world.upgrades.add('scanner');
    const farlight = world.stations.find((s) => s.id === 'farlight');
    world.ship.x = farlight.x;
    world.ship.y = farlight.y;
    world.targetId = 'aurora';
    world.dock(farlight);
    world.banner = null;
    return 'play';
  }
  if (name === 'end') {
    chartAndSample(world,
      world.planets.map((p) => p.id),
      world.planets.map((p) => p.id));
    world.credits = 612;
    world.data = 2840;
    world.fuel = 47;
    world.oxygen = 88;
    world.hull = 79;
    world.time = 1745;
    world.missionIndex = 6;
    world.rimSample = 1;
    world.dockedKestrel = 1;
    world.upgrades.add('tank');
    world.upgrades.add('scanner');
    world.upgrades.add('engine');
    world.log = [
      { sol: 38, text: 'Sample secured: Aurora filaments from Aurorath (12/12).', kind: 'discovery' },
      { sol: 35, text: 'Recovered ark star charts: +220 data.', kind: 'discovery' },
      { sol: 31, text: 'Rescued the stranded skiff: +150 credits.', kind: 'discovery' },
    ];
    const haven = world.stations.find((s) => s.id === 'haven');
    world.ship.x = haven.x;
    world.ship.y = haven.y;
    world.dock(haven);
    world.banner = null;
    return 'play';
  }
  // start: mid-voyage, thrusting toward the ringed giant with a scan running
  // and Kestrel Relay astern. The whole game is visible in this one frame.
  stageMidVoyage(world);
  const ring = world.planets.find((p) => p.id === 'ring');
  world.ship.x = ring.x - 240;
  world.ship.y = ring.y + 60;
  world.ship.angle = Math.atan2(ring.y - world.ship.y, ring.x - world.ship.x);
  world.ship.vx = Math.cos(world.ship.angle) * 118;
  world.ship.vy = Math.sin(world.ship.angle) * 118;
  world.ship.thrusting = true;
  world.targetId = 'ring';
  world.scanTarget = 'ring';
  world.scanProgress = 0.62;
  world.asteroids = world.asteroids.filter(
    (rock) => Math.hypot(rock.x - ring.x, rock.y - ring.y) > 330
      && Math.hypot(rock.x - world.ship.x, rock.y - world.ship.y) > 260,
  );
  world.burst(ring.x, ring.y, ring.colors[3], 30, 170);
  return 'play';
}
