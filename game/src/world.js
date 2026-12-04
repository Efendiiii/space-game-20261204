// STARWARD world: the ship, the Reach, and the rules that move them.
// One fixed step (1/60 s) advances everything: thrust and drift, gravity near
// planets, ore pickups, depot refuels, survey channels, docking, and the win
// and lose conditions. The renderer only reads `state`; it never mutates it.
import { WORLD, PLANETS, DEPOTS, ORE_SEEDS, HAVEN, SHIP_START, LOG_CAP } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_DISCOVERY = 1;
export const EVENT_WIN = 2;
export const EVENT_LOSE = 4;
export const EVENT_DOCKED = 8;
export const EVENT_ORE = 16;

const TAU = Math.PI * 2;

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function makeStars(random) {
  const stars = [];
  for (let i = 0; i < 520; i += 1) {
    stars.push({
      x: random.range(0, WORLD.width),
      y: random.range(0, WORLD.height),
      r: random.range(0.6, 2.1),
      twinkle: random.range(0, TAU),
      layer: random.next() < 0.5 ? 0.35 : 0.7,
    });
  }
  return stars;
}

function makeOreAsteroids(random) {
  return ORE_SEEDS.map((seed, i) => ({
    id: `ore-${i}`,
    x: seed.x, y: seed.y,
    vx: random.range(-6, 6), vy: random.range(-5, 5),
    radius: random.range(13, 19),
    spin: random.range(-0.4, 0.4), rot: random.range(0, TAU),
    active: true,
  }));
}

/** A fresh run: ship beside Haven Station, full tanks, nothing surveyed yet. */
export function createWorld(random) {
  const state = {
    time: 0,
    ship: {
      x: SHIP_START.x, y: SHIP_START.y,
      vx: 0, vy: 0, angle: SHIP_START.angle,
      fuel: WORLD.startFuel, hull: WORLD.maxHull,
      ore: 0, thrusting: false, braking: false,
    },
    planets: PLANETS.map((p) => ({ ...p, surveyed: false, progress: 0 })),
    depots: DEPOTS.map((d) => ({ ...d, used: false })),
    oreAsteroids: makeOreAsteroids(random),
    stars: makeStars(random),
    log: [],
    waypoint: null,
    targetId: null,
    scanningId: null,
    flareSeconds: 0,
    beaconId: null,
    docked: false,
    outcome: null,
    outcomeReason: '',
    oreCollected: 0,
    surveysDone: 0,
  };
  addLog(state, 'Launch from Haven Station. Survey 6 worlds, mine 40 ore, come home.');
  addLog(state, 'Tip: click a planet to fly there, or click empty space for a waypoint.');

  function addLogEntry(message) {
    addLog(state, message);
  }

  return { state, reset, step, addLog: addLogEntry };

  function reset() {
    const fresh = createWorld(random);
    // Keep the same object identity so the renderer and main loop keep working.
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, fresh.state);
  }

  function step(dt, controls) {
    if (state.outcome) return EVENT_NONE;
    let events = EVENT_NONE;
    state.time += dt;
    if (state.flareSeconds > 0) state.flareSeconds = Math.max(0, state.flareSeconds - dt);
    const ship = state.ship;

    // --- Autopilot: a clicked waypoint or planet steers and thrusts for the pilot.
    let thrust = controls.thrust;
    let turn = controls.turn;
    if (state.waypoint && !controls.manual) {
      const want = angleTo(ship.x, ship.y, state.waypoint.x, state.waypoint.y);
      const diff = angleDiff(ship.angle, want);
      turn = Math.abs(diff) > 0.06 ? Math.sign(diff) : 0;
      const d = dist(ship.x, ship.y, state.waypoint.x, state.waypoint.y);
      const speed = Math.hypot(ship.vx, ship.vy);
      const stopAt = state.waypointStop ?? 60;
      thrust = Math.abs(diff) < 0.9 && (d > stopAt + 120 || speed < 40);
      // Brake into the stop: arrive slow enough to scan or dock, not to scrape.
      // Only call the arrival when close AND slow: a fast fly-past keeps the
      // waypoint, so the ship swings around and comes back instead of
      // drifting off into the dark.
      if (d < stopAt + 350 && speed > 80) controls.brake = true;
      if (d < stopAt && speed < 120) {
        // A Haven waypoint stays until the ship is actually docked: clearing
        // it on a fast fly-past would let the ship drift out of dock range
        // with no brake left, and never come back.
        if (state.waypointKind === 'haven' && !state.docked) {
          // Keep steering home; the brake above keeps slowing the approach.
        } else {
          state.waypoint = null;
          if (state.targetId) addLog(state, `Arrived at ${planetById(state.targetId).name}. Press E or click SCAN.`);
        }
      }
    }

    // --- Steering, thrust, brake, drag.
    ship.angle += turn * WORLD.turnSpeed * dt;
    const fuelCost = state.flareSeconds > 0 ? 2 : 1;
    if (thrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * WORLD.thrustAccel * dt;
      ship.vy += Math.sin(ship.angle) * WORLD.thrustAccel * dt;
      ship.fuel = Math.max(0, ship.fuel - WORLD.thrustFuelPerSecond * fuelCost * dt);
      ship.thrusting = true;
    } else {
      ship.thrusting = false;
    }
    if (controls.brake && ship.fuel > 0) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 1) {
        const cut = Math.min(speed, WORLD.brakeAccel * dt);
        ship.vx -= (ship.vx / speed) * cut;
        ship.vy -= (ship.vy / speed) * cut;
        ship.fuel = Math.max(0, ship.fuel - WORLD.brakeFuelPerSecond * fuelCost * dt);
      }
      ship.braking = true;
    } else {
      ship.braking = false;
    }
    const dragFactor = Math.max(0, 1 - WORLD.drag * dt);
    ship.vx *= dragFactor;
    ship.vy *= dragFactor;
    const speedNow = Math.hypot(ship.vx, ship.vy);
    if (speedNow > WORLD.maxSpeed) {
      ship.vx = (ship.vx / speedNow) * WORLD.maxSpeed;
      ship.vy = (ship.vy / speedNow) * WORLD.maxSpeed;
    }

    // --- Gentle gravity near planets: flying close is fast, and risky.
    for (const planet of state.planets) {
      const d = dist(ship.x, ship.y, planet.x, planet.y);
      const reach = planet.radius * WORLD.gravityRadius;
      if (d > planet.radius + 8 && d < reach) {
        const pull = WORLD.gravityPull * (1 - d / reach) * dt;
        ship.vx += ((planet.x - ship.x) / d) * pull;
        ship.vy += ((planet.y - ship.y) / d) * pull;
      }
      // A hard brush with a planet's surface costs hull (with a short cooldown
      // so one scrape is one lesson, not a log full of them).
      if (d < planet.radius + 10) {
        const impact = Math.hypot(ship.vx, ship.vy);
        if (impact > 180 && state.time - (state.lastScrapeAt || -99) > 3) {
          state.lastScrapeAt = state.time;
          const damage = Math.min(22, (impact - 180) * 0.12);
          ship.hull = Math.max(0, ship.hull - damage);
          if (damage >= 1) addLog(state, `Hull scrape on ${planet.name}! Hull ${Math.round(ship.hull)}%. Slow down near worlds.`);
          // Bounce the ship away from the surface.
          const nx = (ship.x - planet.x) / d, ny = (ship.y - planet.y) / d;
          ship.x = planet.x + nx * (planet.radius + 12);
          ship.y = planet.y + ny * (planet.radius + 12);
          const dot = ship.vx * nx + ship.vy * ny;
          if (dot < 0) { ship.vx -= 1.6 * dot * nx; ship.vy -= 1.6 * dot * ny; }
          if (ship.hull <= 0) return lose(state, 'Hull torn apart on a planetary surface.');
        }
      }
    }

    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.max(30, Math.min(WORLD.width - 30, ship.x));
    ship.y = Math.max(30, Math.min(WORLD.height - 30, ship.y));

    // --- Ore asteroids drift, spin, and are scooped up on a slow pass.
    for (const rock of state.oreAsteroids) {
      if (!rock.active) continue;
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      if (rock.x < 20 || rock.x > WORLD.width - 20) rock.vx *= -1;
      if (rock.y < 20 || rock.y > WORLD.height - 20) rock.vy *= -1;
      if (dist(ship.x, ship.y, rock.x, rock.y) < WORLD.oreCollectRange + rock.radius * 0.4) {
        rock.active = false;
        ship.ore += 4;
        state.oreCollected += 4;
        addLog(state, `Ore scooped +4 (total ${ship.ore}/${WORLD.oreGoal}).`);
        events |= EVENT_ORE;
      }
    }

    // --- Fuel depots: one free top-up each, then the tanker is dry.
    for (const depot of state.depots) {
      if (depot.used) continue;
      if (dist(ship.x, ship.y, depot.x, depot.y) < depot.radius + 42) {
        depot.used = true;
        const gained = Math.min(30, WORLD.maxFuel - ship.fuel);
        ship.fuel += gained;
        addLog(state, `${depot.name} siphoned: +${Math.round(gained)} fuel. Tanker dry.`);
        events |= EVENT_DISCOVERY;
      }
    }

    // --- Surveying: hold E (or the SCAN button) inside range and the channel fills.
    // Pressing scan with no target yet locks onto the nearest unsurveyed world in range.
    if (controls.scan && !state.scanningId) {
      const near = state.planets.find((p) => !p.surveyed
        && dist(ship.x, ship.y, p.x, p.y) < p.radius + WORLD.scanRangeExtra);
      if (near) state.scanningId = near.id;
    }
    const scanTarget = state.planets.find((p) => p.id === state.scanningId);
    if (scanTarget && !scanTarget.surveyed) {
      const inRange = dist(ship.x, ship.y, scanTarget.x, scanTarget.y) < scanTarget.radius + WORLD.scanRangeExtra;
      const slowEnough = Math.hypot(ship.vx, ship.vy) < 150;
      if (inRange && slowEnough && controls.scan) {
        scanTarget.progress = Math.min(1, scanTarget.progress + dt / WORLD.scanSeconds);
        if (scanTarget.progress >= 1) {
          surveyPlanet(scanTarget);
          events |= EVENT_DISCOVERY;
        }
      } else if (!inRange) {
        state.scanningId = null;
        scanTarget.progress = Math.max(0, scanTarget.progress - dt * 0.4);
      }
    }

    // --- Docking at Haven: refuel, and win when the mission is complete.
    const home = dist(ship.x, ship.y, HAVEN.x, HAVEN.y);
    const slow = Math.hypot(ship.vx, ship.vy) < WORLD.dockSpeed;
    if (home < HAVEN.radius + WORLD.dockRange && slow) {
      if (!state.docked) {
        state.docked = true;
        state.waypoint = null;
        events |= EVENT_DOCKED;
      }
      ship.fuel = Math.min(WORLD.maxFuel, ship.fuel + 40 * dt);
      if (state.surveysDone >= PLANETS.length && ship.ore >= WORLD.oreGoal) {
        return win(state);
      }
    } else {
      state.docked = false;
    }

    // --- Stranded: out of fuel and barely moving, far from help.
    if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 6 && home > HAVEN.radius + 160) {
      return lose(state, 'Out of fuel, adrift in the dark. The Reach keeps its silence.');
    }
    return events;
  }

  function surveyPlanet(planet) {
    planet.surveyed = true;
    planet.progress = 1;
    state.scanningId = null;
    state.surveysDone += 1;
    const ship = state.ship;
    addLog(state, `${planet.name} surveyed (${state.surveysDone}/6). ${planet.blurb}`);
    addLog(state, `Discovery — ${planet.bonus.text}`);
    const bonus = planet.bonus;
    if (bonus.kind === 'ore') ship.ore += bonus.amount;
    if (bonus.kind === 'fuel') ship.fuel = Math.min(WORLD.maxFuel, ship.fuel + bonus.amount);
    if (bonus.kind === 'beacon') {
      const next = state.planets.find((p) => !p.surveyed);
      state.beaconId = next ? next.id : null;
    }
    if (bonus.kind === 'orefield') {
      for (let i = 0; i < 5; i += 1) {
        state.oreAsteroids.push({
          id: `ore-bonus-${i}`,
          x: planet.x + 220 + i * 55, y: planet.y - 140 + (i % 2) * 90,
          vx: -4 + i, vy: 3 - i * 0.5, radius: 15, spin: 0.3, rot: i, active: true,
        });
      }
    }
    if (bonus.kind === 'flare') state.flareSeconds = 30;
  }

  function win(stateRef) {
    stateRef.outcome = 'win';
    stateRef.outcomeReason = `All 6 worlds surveyed, ${stateRef.ship.ore} ore delivered, home safe.`;
    addLog(stateRef, 'MISSION COMPLETE — the Virellan Reach is charted. Welcome home, Captain.');
    return EVENT_WIN;
  }

  function lose(stateRef, reason) {
    stateRef.outcome = 'lose';
    stateRef.outcomeReason = reason;
    addLog(stateRef, `Mission lost: ${reason}`);
    return EVENT_LOSE;
  }

  function planetById(id) {
    return state.planets.find((p) => p.id === id) || state.planets[0];
  }
}

/** Append a timestamped line to the discovery log, newest first, capped. */
export function addLog(state, message) {
  const minutes = Math.floor(state.time / 60);
  const seconds = Math.floor(state.time % 60);
  const stamp = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  state.log.unshift(`[${stamp}] ${message}`);
  if (state.log.length > LOG_CAP) state.log.length = LOG_CAP;
}
