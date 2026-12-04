// STARWARD input: keyboard flight plus mouse waypoints.
// Keys: W/Up thrust, A/D or Left/Right turn, S/Down brake, E or click SCAN to
// survey, P pause, M mute, Enter confirm, Esc cancel the waypoint.
// The mouse never needs the keyboard and the keyboard never needs the mouse:
// clicking a planet sets it as the target and flies the ship there, clicking
// empty space drops a waypoint, and the on-screen SCAN button surveys too.
import { WORLD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas, world, toWorldPoint) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, down: false };
  let clicked = null;
  let scanHeld = false;

  function keyName(event) {
    return event.key.toLowerCase();
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === 'enter' || key === ' ') actions |= ACTION_CONFIRM;
    if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
    if (key === 'm') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => keys.delete(keyName(event)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top, down: mouse.down };
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top, down: true };
  });
  window.addEventListener('mouseup', (event) => {
    if (!mouse.down) return;
    mouse.down = false;
    const rect = canvas.getBoundingClientRect();
    clicked = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  // The SCAN button lives in the renderer's HUD; the renderer asks here whether
  // this frame's click landed on it, so input stays the one place clicks are read.
  let scanButtonRect = null;

  return {
    /** Read the flight controls for this fixed step. */
    controls() {
      const left = keys.has('a') || keys.has('arrowleft');
      const right = keys.has('d') || keys.has('arrowright');
      return {
        thrust: keys.has('w') || keys.has('arrowup'),
        turn: (left ? -1 : 0) + (right ? 1 : 0),
        brake: keys.has('s') || keys.has('arrowdown'),
        scan: keys.has('e') || scanHeld,
        manual: keys.has('w') || keys.has('a') || keys.has('d') || keys.has('arrowup')
          || keys.has('arrowleft') || keys.has('arrowright'),
      };
    },
    /** One-shot actions (confirm / pause / mute) since the last read. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A click this frame, in canvas pixels, or null. */
    takeClick() {
      const click = clicked;
      clicked = null;
      return click;
    },
    /** The mouse position in canvas pixels, for hover hints. */
    mouse() {
      return mouse;
    },
    /** The renderer registers where it drew the SCAN button this frame. */
    setScanButton(rect) {
      scanButtonRect = rect;
    },
    /** True when the given canvas point is on the SCAN button. */
    onScanButton(point) {
      if (!scanButtonRect || !point) return false;
      return point.x >= scanButtonRect.x && point.x <= scanButtonRect.x + scanButtonRect.w
        && point.y >= scanButtonRect.y && point.y <= scanButtonRect.y + scanButtonRect.h;
    },
    /** Hold the scan channel while the SCAN button is pressed. */
    setScanHeld(value) {
      scanHeld = value;
    },
    /** Convert a canvas click into a world point and set the waypoint/target. */
    applyClick(click) {
      if (!click || !world) return null;
      const state = world.state;
      const worldPoint = toWorldPoint(click.x, click.y);
      // Clicking a planet (or Haven) targets it; anything else is a waypoint.
      let hit = null;
      for (const planet of state.planets) {
        const d = Math.hypot(worldPoint.x - planet.x, worldPoint.y - planet.y);
        if (d < planet.radius + 26) { hit = planet; break; }
      }
      if (hit) {
        state.targetId = hit.id;
        // Stop at the scan ring, not at the planet's centre: flying into a
        // world is how hulls get scraped.
        state.waypoint = { x: hit.x, y: hit.y };
        state.waypointStop = hit.radius + 120;
        state.waypointKind = 'planet';
        return { kind: 'planet', id: hit.id, name: hit.name };
      }
      const havenD = Math.hypot(worldPoint.x - 500, worldPoint.y - 1300);
      if (havenD < 90) {
        state.targetId = null;
        state.waypoint = { x: 500, y: 1300 };
        state.waypointStop = 60;
        state.waypointKind = 'haven';
        return { kind: 'haven', name: 'Haven Station' };
      }
      state.targetId = null;
      state.waypoint = { x: worldPoint.x, y: worldPoint.y };
      state.waypointStop = 60;
      state.waypointKind = 'waypoint';
      return { kind: 'waypoint', x: Math.round(worldPoint.x), y: Math.round(worldPoint.y) };
    },
    cancelWaypoint() {
      if (world) {
        world.state.waypoint = null;
        world.state.targetId = null;
        world.state.waypointKind = null;
      }
    },
  };
}
