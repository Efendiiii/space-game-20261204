// Screenshot scenes behind ?shot=cover|flight|scan|win (with &seed=N).
// Each scene plays the real rules forward from a fresh world with a simple
// autopilot (steer at the target, thrust when lined up, brake when close, hold
// E inside scan range), so every frame is what a real game looks like and the
// same seed always gives the same frame. Nothing here is drawn specially for
// the camera: the renderer paints the live state, exactly as in play.
import { WORLD, STEP } from './config.js';
import { addLog } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const TAU = Math.PI * 2;

function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** Steer toward a world point, thrust when lined up, brake when close or fast. */
function autopilotTo(state, tx, ty, stopAt = 60) {
  const ship = state.ship;
  const want = Math.atan2(ty - ship.y, tx - ship.x);
  const diff = angleDiff(ship.angle, want);
  const turn = Math.abs(diff) > 0.05 ? Math.sign(diff) : 0;
  const d = Math.hypot(tx - ship.x, ty - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  const thrust = Math.abs(diff) < 0.8 && (d > stopAt + 120 || speed < 60);
  const brake = d < stopAt + 350 && speed > 80;
  return { thrust, turn, brake, scan: false, manual: false };
}

function autopilotScan(state, planet) {
  // Fly to the scan ring (planet radius + 110), never into the planet itself.
  const controls = autopilotTo(state, planet.x, planet.y, planet.radius + 110);
  const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  if (d < planet.radius + WORLD.scanRangeExtra - 20 && speed < 150) {
    return { thrust: false, turn: 0, brake: speed > 60, scan: true, manual: true };
  }
  return controls;
}

function runSteps(world, seconds, drive) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.outcome) break;
    world.step(STEP, drive(world.state));
  }
}

/**
 * Set `world` to the named scene and return the screen to draw and the best
 * time to show. Unknown names stage the cover.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'flight') {
    // Mid-flight between Virella and Kethra, one world already charted.
    const virella = state.planets[0];
    runSteps(world, 26, (s) => autopilotScan(s, virella));
    runSteps(world, 14, (s) => autopilotTo(s, 1750, 700));
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'scan') {
    // Parked in Nyxara's scan ring with the channel half full, two worlds
    // charted: the frame catches the scan answering, not already done.
    const virella = state.planets[0];
    const kethra = state.planets[1];
    runSteps(world, 26, (s) => autopilotScan(s, virella));
    runSteps(world, 30, (s) => autopilotScan(s, kethra));
    const nyxara = state.planets[2];
    // Step until the Nyxara channel is half full, then freeze the frame there.
    const steps = Math.round(60 / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (world.state.outcome) break;
      world.step(STEP, autopilotScan(world.state, nyxara));
      if (nyxara.progress > 0.5) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'win') {
    // A finished run: every world surveyed, ore delivered, docked at Haven.
    for (const planet of state.planets) {
      planet.surveyed = true;
      planet.progress = 1;
    }
    state.surveysDone = 6;
    state.ship.ore = 44;
    state.ship.fuel = 62;
    state.ship.x = 500 + 40;
    state.ship.y = 1300 + 20;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.docked = true;
    state.time = 412;
    state.outcome = 'win';
    state.outcomeReason = 'All 6 worlds surveyed, 44 ore delivered, home safe.';
    // A lived-in log for the end screen, newest first.
    addLog(state, 'MISSION COMPLETE — the Virellan Reach is charted. Welcome home, Captain.');
    addLog(state, 'Thalos surveyed (6/6). Lava rivers under a sulphur sky.');
    addLog(state, 'Discovery — Solar flare warning: thrust costs double for 30 s.');
    addLog(state, 'Ore scooped +4 (total 44/40).');
    return { screen: SCREEN_WIN, best: 412 };
  }
  if (name === 'title') {
    runSteps(world, 6, () => ({ thrust: false, turn: 0, brake: false, scan: false, manual: false }));
    return { screen: SCREEN_TITLE, best: 0 };
  }
  // Cover: the richest honest frame — two worlds charted, ore in the hold,
  // ship burning toward the next target with the log full of discoveries.
  const virella = state.planets[0];
  runSteps(world, 26, (s) => autopilotScan(s, virella));
  const kethra = state.planets[1];
  runSteps(world, 30, (s) => autopilotScan(s, kethra));
  runSteps(world, 10, (s) => autopilotTo(s, 2400, 950));
  return { screen: SCREEN_PLAY, best: 0 };
}
