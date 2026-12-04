// STARWARD renderer: everything the eye sees, drawn on one canvas.
// The camera follows the ship across the Reach; the HUD is fixed to the screen:
// resources and mission progress top-left, minimap top-right, the discovery log
// bottom-left, the SCAN button bottom-right. Title, pause, win and lose are
// full-screen panels painted over the same living world.
import { WORLD, HAVEN, PLANETS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(8, 14, 24, 0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(frac, 0, 1)), h - 2);
  ctx.strokeStyle = 'rgba(180, 210, 235, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = '#dfeefc';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let viewW = 0;
  let viewH = 0;
  let camX = 0;
  let camY = 0;
  let scanRect = null;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    viewW = canvas.clientWidth || window.innerWidth;
    viewH = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function cameraFor(state) {
    camX = clamp(state.ship.x - viewW / 2, -80, WORLD.width - viewW + 80);
    camY = clamp(state.ship.y - viewH / 2, -80, WORLD.height - viewH + 80);
  }

  function toScreen(x, y) {
    return { x: x - camX, y: y - camY };
  }

  function drawStars(state, time) {
    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, 0, viewW, viewH);
    // A faint nebula wash so the black never reads as empty.
    const neb = ctx.createRadialGradient(viewW * 0.72, viewH * 0.3, 40, viewW * 0.72, viewH * 0.3, 520);
    neb.addColorStop(0, 'rgba(64, 48, 120, 0.20)');
    neb.addColorStop(1, 'rgba(64, 48, 120, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, viewW, viewH);
    const neb2 = ctx.createRadialGradient(viewW * 0.18, viewH * 0.8, 30, viewW * 0.18, viewH * 0.8, 460);
    neb2.addColorStop(0, 'rgba(24, 96, 110, 0.16)');
    neb2.addColorStop(1, 'rgba(24, 96, 110, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, viewW, viewH);
    for (const star of state.stars) {
      const sx = star.x - camX * star.layer;
      const sy = star.y - camY * star.layer;
      const wrappedX = ((sx % (WORLD.width + 200)) + WORLD.width + 200) % (WORLD.width + 200) - 100;
      const wrappedY = ((sy % (WORLD.height + 200)) + WORLD.height + 200) % (WORLD.height + 200) - 100;
      if (wrappedX < -4 || wrappedX > viewW + 4 || wrappedY < -4 || wrappedY > viewH + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#cfe4ff';
      ctx.beginPath();
      ctx.arc(wrappedX, wrappedY, star.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(planet, time) {
    const p = toScreen(planet.x, planet.y);
    if (p.x < -planet.radius - 60 || p.x > viewW + planet.radius + 60
      || p.y < -planet.radius - 60 || p.y > viewH + planet.radius + 60) return;
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(p.x, p.y, planet.radius * 0.8, p.x, p.y, planet.radius * 1.7);
    glow.addColorStop(0, planet.color + '44');
    glow.addColorStop(1, planet.color + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, planet.radius * 1.7, 0, TAU);
    ctx.fill();
    // Body with a terminator: lit on the star side, dark on the far side.
    const body = ctx.createRadialGradient(
      p.x - planet.radius * 0.45, p.y - planet.radius * 0.45, planet.radius * 0.15,
      p.x, p.y, planet.radius,
    );
    body.addColorStop(0, planet.accent);
    body.addColorStop(0.55, planet.color);
    body.addColorStop(1, planet.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, planet.radius, 0, TAU);
    ctx.fill();
    // Surface markings: a few darker patches and a polar cap for the ice world.
    ctx.fillStyle = planet.dark + 'aa';
    ctx.beginPath();
    ctx.ellipse(p.x - planet.radius * 0.3, p.y + planet.radius * 0.25, planet.radius * 0.34, planet.radius * 0.16, 0.5, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x + planet.radius * 0.35, p.y - planet.radius * 0.3, planet.radius * 0.22, planet.radius * 0.12, -0.4, 0, TAU);
    ctx.fill();
    if (planet.id === 'brumal') {
      ctx.strokeStyle = 'rgba(255, 220, 180, 0.55)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, planet.radius * 1.05, planet.radius * 0.28, -0.18, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120, 60, 30, 0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 8, planet.radius * 0.95, planet.radius * 0.2, -0.18, 0, TAU);
      ctx.stroke();
    }
    if (planet.id === 'ossuary') {
      ctx.strokeStyle = 'rgba(200, 180, 160, 0.6)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 9; i += 1) {
        const a = time * 0.05 + (i / 9) * TAU;
        const rx = p.x + Math.cos(a) * planet.radius * 1.55;
        const ry = p.y + Math.sin(a) * planet.radius * 0.5;
        ctx.fillStyle = '#b8a89a';
        ctx.beginPath();
        ctx.arc(rx, ry, 2.5, 0, TAU);
        ctx.fill();
      }
    }
    // Survey ring: a dashed orbit line while unsurveyed, a gold ring once charted.
    ctx.beginPath();
    ctx.arc(p.x, p.y, planet.radius + 16, 0, TAU);
    if (planet.surveyed) {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2.5;
    } else {
      ctx.strokeStyle = 'rgba(160, 200, 240, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 8]);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    // Name tag and survey state.
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = planet.surveyed ? '#ffd76a' : '#e8f2ff';
    ctx.fillText(planet.surveyed ? `✓ ${planet.name}` : planet.name, p.x, p.y + planet.radius + 22);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#9fb8cc';
    ctx.fillText(planet.surveyed ? 'SURVEYED' : planet.kind, p.x, p.y + planet.radius + 40);
    // Scan channel progress arc while a survey runs.
    if (planet.progress > 0 && !planet.surveyed) {
      ctx.strokeStyle = '#7ee2a8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, planet.radius + 26, -Math.PI / 2, -Math.PI / 2 + planet.progress * TAU);
      ctx.stroke();
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillStyle = '#7ee2a8';
      ctx.fillText(`SCANNING ${Math.round(planet.progress * 100)}%`, p.x, p.y - planet.radius - 34);
    }
  }

  function drawHaven(state, time) {
    const p = toScreen(HAVEN.x, HAVEN.y);
    const pulse = 1 + 0.06 * Math.sin(time * 2);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = '#8fd0ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, HAVEN.radius, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#16283e';
    ctx.beginPath();
    ctx.arc(0, 0, HAVEN.radius - 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#8fd0ff';
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * TAU + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (HAVEN.radius - 6), Math.sin(a) * (HAVEN.radius - 6));
      ctx.lineTo(Math.cos(a) * (HAVEN.radius + 14), Math.sin(a) * (HAVEN.radius + 14));
      ctx.stroke();
    }
    ctx.restore();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe6ff';
    ctx.fillText('HAVEN STATION', p.x, p.y + HAVEN.radius + 24);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#9fb8cc';
    ctx.fillText(state.docked ? 'DOCKED — REFUELLING' : 'Dock slow to refuel', p.x, p.y + HAVEN.radius + 42);
  }

  function drawDepot(depot) {
    if (depot.used) return;
    const p = toScreen(depot.x, depot.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#3a2f1a';
    ctx.strokeStyle = '#e8b45a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(-16, -8, 32, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8b45a';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FUEL', 0, 3);
    ctx.restore();
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#e8c98a';
    ctx.textAlign = 'center';
    ctx.fillText(depot.name, p.x, p.y + 22);
  }

  function drawOreRock(rock) {
    const p = toScreen(rock.x, rock.y);
    if (p.x < -30 || p.x > viewW + 30 || p.y < -30 || p.y > viewH + 30) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#8a7a5e';
    ctx.strokeStyle = '#d8c89a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU;
      const r = rock.radius * (0.8 + 0.25 * Math.sin(i * 2.7));
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, 3, 0, TAU);
    ctx.arc(rock.radius * 0.3, rock.radius * 0.25, 2.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(state, time) {
    const ship = state.ship;
    const p = toScreen(ship.x, ship.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle + Math.PI / 2);
    // Engine flame while thrusting.
    if (ship.thrusting) {
      const flicker = 14 + Math.sin(time * 42) * 5 + Math.random() * 4;
      const flame = ctx.createLinearGradient(0, 10, 0, 10 + flicker + 14);
      flame.addColorStop(0, '#ffe9a8');
      flame.addColorStop(0.5, '#ff9a3d');
      flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-6, 10);
      ctx.lineTo(0, 10 + flicker + 12);
      ctx.lineTo(6, 10);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a swept dart with a gold spine and cyan cockpit.
    ctx.fillStyle = '#dfe9f2';
    ctx.strokeStyle = '#7fa8c8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(10, 10);
    ctx.lineTo(4, 6);
    ctx.lineTo(0, 9);
    ctx.lineTo(-4, 6);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(3, -2);
    ctx.lineTo(-3, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#58c8e8';
    ctx.beginPath();
    ctx.arc(0, -4, 3.2, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Waypoint line and marker.
    if (state.waypoint) {
      const w = toScreen(state.waypoint.x, state.waypoint.y);
      ctx.strokeStyle = 'rgba(126, 226, 168, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(w.x, w.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#7ee2a8';
      ctx.beginPath();
      ctx.arc(w.x, w.y, 9, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w.x - 14, w.y);
      ctx.lineTo(w.x + 14, w.y);
      ctx.moveTo(w.x, w.y - 14);
      ctx.lineTo(w.x, w.y + 14);
      ctx.stroke();
    }
    // Off-screen arrows toward unsurveyed planets and Haven.
    const targets = [
      ...state.planets.filter((pl) => !pl.surveyed).map((pl) => ({ x: pl.x, y: pl.y, color: '#9fc4e8', label: pl.name })),
      { x: HAVEN.x, y: HAVEN.y, color: '#ffd76a', label: 'HAVEN' },
    ];
    for (const target of targets) {
      const s = toScreen(target.x, target.y);
      if (s.x > 30 && s.x < viewW - 30 && s.y > 30 && s.y < viewH - 30) continue;
      const cx = clamp(s.x, 40, viewW - 40);
      const cy = clamp(s.y, 60, viewH - 150);
      const ang = Math.atan2(s.y - cy, s.x - cx);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = target.color;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-8, -7);
      ctx.lineTo(-8, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.font = '10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = target.color;
      ctx.fillText(target.label, cx, cy + 20);
    }
  }

  function drawHud(state, screen) {
    const ship = state.ship;
    const pad = 14;
    // Top-left resource panel.
    const pw = 248;
    const ph = 132;
    ctx.fillStyle = 'rgba(6, 12, 20, 0.78)';
    ctx.fillRect(pad, pad, pw, ph);
    ctx.strokeStyle = 'rgba(140, 180, 215, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad + 0.5, pad + 0.5, pw - 1, ph - 1);
    ctx.fillStyle = '#e8f2ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('SS VENTURE  •  VIRELLAN REACH', pad + 10, pad + 20);
    bar(ctx, pad + 10, pad + 30, pw - 20, 15, ship.fuel / WORLD.maxFuel, ship.fuel < 25 ? '#e85a4a' : '#e8a13d', `FUEL ${Math.round(ship.fuel)}`);
    bar(ctx, pad + 10, pad + 50, pw - 20, 15, ship.hull / WORLD.maxHull, '#58c8e8', `HULL ${Math.round(ship.hull)}%`);
    ctx.fillStyle = '#dfeefc';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`ORE  ${ship.ore} / ${WORLD.oreGoal}      SURVEY  ${state.surveysDone} / 6`, pad + 10, pad + 84);
    ctx.fillText(`TIME  ${formatTime(state.time)}      SPEED  ${Math.round(Math.hypot(ship.vx, ship.vy))}`, pad + 10, pad + 103);
    const next = state.planets.find((p) => !p.surveyed);
    ctx.fillStyle = state.surveysDone >= 6 && ship.ore >= WORLD.oreGoal ? '#ffd76a' : '#9fc4e8';
    ctx.fillText(
      state.surveysDone >= 6 && ship.ore >= WORLD.oreGoal
        ? '▶ MISSION COMPLETE — RETURN TO HAVEN'
        : next ? `▶ NEXT: survey ${next.name}` : '▶ Mine ore, then return home',
      pad + 10, pad + 122,
    );
    if (state.flareSeconds > 0) {
      ctx.fillStyle = '#ff8a6a';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(`⚠ SOLAR FLARE — thrust ×2 fuel (${Math.ceil(state.flareSeconds)}s)`, pad + 10, pad + 152);
    }

    // Top-right minimap.
    const mw = 190;
    const mh = Math.round((190 * WORLD.height) / WORLD.width);
    const mx = viewW - pad - mw;
    const my = pad;
    ctx.fillStyle = 'rgba(6, 12, 20, 0.78)';
    ctx.fillRect(mx, my, mw, mh + 18);
    ctx.strokeStyle = 'rgba(140, 180, 215, 0.45)';
    ctx.strokeRect(mx + 0.5, my + 0.5, mw - 1, mh + 17);
    const sx = (x) => mx + (x / WORLD.width) * mw;
    const sy = (y) => my + (y / WORLD.height) * mh;
    for (const planet of state.planets) {
      ctx.fillStyle = planet.surveyed ? '#ffd76a' : planet.color;
      ctx.beginPath();
      ctx.arc(sx(planet.x), sy(planet.y), planet.surveyed ? 4 : 3.5, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#8fd0ff';
    ctx.fillRect(sx(HAVEN.x) - 3, sy(HAVEN.y) - 3, 6, 6);
    for (const depot of state.depots) {
      if (depot.used) continue;
      ctx.fillStyle = '#e8b45a';
      ctx.fillRect(sx(depot.x) - 2, sy(depot.y) - 2, 4, 4);
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx(ship.x), sy(ship.y), 3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx(ship.x), sy(ship.y), 6, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#9fb8cc';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE REACH — 6 WORLDS', mx + mw / 2, my + mh + 13);

    // Bottom-left discovery log.
    const lw = 430;
    const logLines = state.log.slice(0, 5);
    const lh = 24 + logLines.length * 16;
    const ly = viewH - pad - lh;
    ctx.fillStyle = 'rgba(6, 12, 20, 0.78)';
    ctx.fillRect(pad, ly, lw, lh);
    ctx.strokeStyle = 'rgba(140, 180, 215, 0.35)';
    ctx.strokeRect(pad + 0.5, ly + 0.5, lw - 1, lh - 1);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DISCOVERY LOG', pad + 10, ly + 16);
    ctx.font = '12px system-ui, sans-serif';
    logLines.forEach((line, i) => {
      ctx.fillStyle = i === 0 ? '#ffffff' : '#b8ccd9';
      ctx.fillText(line.slice(0, 60), pad + 10, ly + 34 + i * 16);
    });

    // Bottom-right SCAN button (only meaningful while playing).
    if (screen === SCREEN_PLAY) {
      const bw = 150;
      const bh = 44;
      const bx = viewW - pad - bw;
      const by = viewH - pad - bh;
      const target = state.planets.find((p) => p.id === state.scanningId)
        || state.planets.find((p) => !p.surveyed && Math.hypot(ship.x - p.x, ship.y - p.y) < p.radius + WORLD.scanRangeExtra);
      const canScan = !!target;
      ctx.fillStyle = canScan ? '#1d5c38' : 'rgba(40, 52, 66, 0.85)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = canScan ? '#7ee2a8' : 'rgba(140, 180, 215, 0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
      ctx.fillStyle = canScan ? '#d8ffe9' : '#8aa0b0';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(canScan ? `SCAN ${target.name.toUpperCase()}` : 'SCAN  [E]', bx + bw / 2, by + bh / 2 + 1);
      ctx.textBaseline = 'alphabetic';
      scanRect = { x: bx, y: by, w: bw, h: bh };
    }
    // Controls hint, top-centre where no panel or planet label sits.
    ctx.fillStyle = 'rgba(180, 200, 220, 0.85)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('W thrust · A/D steer · S brake · E scan · click: fly there · P pause · M mute', viewW / 2, pad + 12);
  }

  function panel(title, lines, accent) {
    const w = 620;
    const h = 120 + lines.length * 24;
    const x = (viewW - w) / 2;
    const y = (viewH - h) / 2;
    ctx.fillStyle = 'rgba(5, 10, 18, 0.92)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = accent;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, viewW / 2, y + 48);
    ctx.fillStyle = '#dfeefc';
    ctx.font = '15px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, viewW / 2, y + 86 + i * 24));
    return { x, y, w, h };
  }

  function drawTitle(state, best) {
    const w = 640;
    const h = 300;
    const x = (viewW - w) / 2;
    const y = (viewH - h) / 2;
    ctx.fillStyle = 'rgba(5, 10, 18, 0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#8fd0ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fd0ff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('STARWARD', viewW / 2, y + 52);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#9fc4e8';
    ctx.fillText('Survey of the Virellan Reach — six worlds, one small ship, forty ore.', viewW / 2, y + 82);
    ctx.fillStyle = '#dfeefc';
    ctx.font = '14px system-ui, sans-serif';
    const lines = [
      'Survey all 6 planets, mine 40 ore, and dock back at Haven Station.',
      'Fuel is life: thrust burns it, depots and Haven restore it, ice worlds share theirs.',
      'W / ↑ thrust    A D steer    S brake    E scan    Click a planet to fly there',
      'Each discovery changes the trip — a beacon, an ore field, a solar flare.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, viewW / 2, y + 116 + i * 24));
    if (best > 0) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(`Best survey time: ${formatTime(best)}`, viewW / 2, y + 224);
    }
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('— Press ENTER or click to launch —', viewW / 2, y + 258);
  }

  function drawEnd(state, won, best) {
    if (won) {
      panel('MISSION COMPLETE', [
        `All 6 worlds surveyed · ${state.ship.ore} ore delivered · ${formatTime(state.time)}`,
        `Fuel left: ${Math.round(state.ship.fuel)} · Hull: ${Math.round(state.ship.hull)}%`,
        state.outcomeReason,
        best > 0 && state.time <= best ? '★ New best survey time! ★' : '',
        'Press ENTER to fly again.',
      ].filter(Boolean), '#ffd76a');
    } else {
      panel('MISSION LOST', [
        state.outcomeReason,
        `Surveyed ${state.surveysDone}/6 · Ore ${state.ship.ore}/${WORLD.oreGoal} · Time ${formatTime(state.time)}`,
        'Fuel is life. Fly gentle, use depots, come home before the tanks run dry.',
        'Press ENTER to try again.',
      ], '#e85a4a');
    }
  }

  function draw(state, screen, best, time) {
    resize();
    cameraFor(state);
    drawStars(state, time);
    drawHaven(state, time);
    for (const depot of state.depots) drawDepot(depot);
    for (const rock of state.oreAsteroids) {
      if (rock.active) drawOreRock(rock);
    }
    for (const planet of state.planets) drawPlanet(planet, time);
    drawShip(state, time);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else drawHud(state, screen);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(4, 8, 14, 0.55)';
      ctx.fillRect(0, 0, viewW, viewH);
      panel('PAUSED', ['Press P or ENTER to keep flying.', 'M mutes the ship.'], '#8fd0ff');
    }
    if (screen === SCREEN_WIN) drawEnd(state, true, best);
    if (screen === SCREEN_LOSE) drawEnd(state, false, best);
  }

  return {
    draw,
    /** Canvas point → world point, for clicks and hover. */
    screenToWorld(x, y) {
      return { x: x + camX, y: y + camY };
    },
    /** Where the SCAN button was drawn this frame (canvas pixels). */
    scanButtonRect() {
      return scanRect;
    },
  };
}
