// STARWARD boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// Screens: title, play, paused, win, lose. A click or Enter launches;
// docking home with the mission complete wins; running dry adrift loses.
//
// ?seed=N fixes the starfield and ore drift. ?shot=cover|flight|scan|win|title
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DISCOVERY, EVENT_DOCKED, EVENT_LOSE, EVENT_ORE, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_LOSE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

/** The live game, exposed for play-testing: state and screen. */
window.__game = {
  state: world.state,
  screen: SCREEN_TITLE,
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__game.screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.state.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, world, (x, y) => renderer.screenToWorld(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let scanSoundAt = 0;

  window.__game.screen = screen;
  // Play-test hook: screen coordinates of a named body, for scripted play.
  window.__game.bodyScreen = (id) => {
    const state = world.state;
    const bodies = [...state.planets, { id: 'haven', x: 500, y: 1300, radius: 46 }];
    const body = bodies.find((b) => b.id === id);
    if (!body) return null;
    // Reuse the renderer's camera by inverting screenToWorld at the canvas origin.
    const origin = renderer.screenToWorld(0, 0);
    return { x: body.x - origin.x, y: body.y - origin.y, radius: body.radius };
  };
  window.__game.clickAt = (x, y) => {
    canvas.dispatchEvent(new MouseEvent('mousedown', { clientX: x, clientY: y, bubbles: true }));
    window.dispatchEvent(new MouseEvent('mouseup', { clientX: x, clientY: y, bubbles: true }));
  };

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    window.__game.screen = screen;
    audio.unlock();
    announce('Playing. Survey 6 worlds, mine 40 ore, return to Haven Station.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_LOSE;
    window.__game.screen = screen;
    if (won) {
      if (best === 0 || world.state.time < best) {
        best = Math.round(world.state.time);
        saveBest(best);
      }
      audio.win();
      announce(`Mission complete in ${Math.round(world.state.time)} seconds.`);
    } else {
      audio.lose();
      announce(`Mission lost. ${world.state.outcomeReason}`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_LOSE)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      window.__game.screen = screen;
      audio.setThrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      window.__game.screen = screen;
      announce('Playing.');
    }
  }

  function handleClicks() {
    const click = input.takeClick();
    if (!click) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_LOSE) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (input.onScanButton(click)) {
      const state = world.state;
      const near = state.planets.find((p) => !p.surveyed
        && Math.hypot(state.ship.x - p.x, state.ship.y - p.y) < p.radius + 150);
      if (near) {
        state.scanningId = near.id;
        input.setScanHeld(true);
        setTimeout(() => input.setScanHeld(false), 2000);
      }
      return;
    }
    const result = input.applyClick(click);
    if (result && result.kind === 'planet') announce(`Flying to ${result.name}.`);
    else if (result && result.kind === 'haven') announce('Flying home to Haven Station.');
    else if (result) announce('Waypoint set.');
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen drifts the ship gently so the Reach feels alive.
      world.state.ship.angle += 0.05 * STEP;
      return;
    }
    const controls = input.controls();
    const events = world.step(STEP, controls);
    audio.setThrust(world.state.ship.thrusting);
    if (events & EVENT_ORE) audio.ore();
    if (events & EVENT_DISCOVERY) audio.discovery();
    if (events & EVENT_DOCKED) audio.dock();
    if (events & EVENT_LOSE) {
      audio.alarm();
      endGame(false);
    } else if (events & EVENT_WIN) {
      endGame(true);
    }
    const scanning = world.state.planets.find((p) => p.id === world.state.scanningId);
    if (scanning && scanning.progress > 0 && world.state.time - scanSoundAt > 0.4) {
      scanSoundAt = world.state.time;
      audio.scanTick(scanning.progress);
    }
    if (world.state.ship.fuel < 15 && Math.floor(world.state.time * 2) !== Math.floor((world.state.time - STEP) * 2)) {
      announce('Warning: fuel low.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.state.time);
    input.setScanButton(renderer.scanButtonRect());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      window.__game.screen = screen;
      audio.setThrust(false);
      announce('Paused.');
    }
  });

  announce('STARWARD. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
