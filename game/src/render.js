// Dawnwater's painter: everything on the canvas, from the dawn sky to the
// shop panel. The world never draws; this file never simulates.
import { ANGLER, DAY_END_HOUR, DAY_LENGTH, DAY_START_HOUR, FIELD, FONT, PALETTE, SHOP, SPOTS } from './config.js';
import {
  PHASE_BITE, PHASE_CASTING, PHASE_CAUGHT, PHASE_DAYEND, PHASE_FIGHT,
  PHASE_IDLE, PHASE_SHOP, PHASE_WAITING, daylight, spotAt,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function lerp(a, b, t) { return a + (b - a) * t; }
function mixColor(c1, c2, t) {
  const a = [parseInt(c1.slice(1, 3), 16), parseInt(c1.slice(3, 5), 16), parseInt(c1.slice(5, 7), 16)];
  const b = [parseInt(c2.slice(1, 3), 16), parseInt(c2.slice(3, 5), 16), parseInt(c2.slice(5, 7), 16)];
  return `rgb(${Math.round(lerp(a[0], b[0], t))}, ${Math.round(lerp(a[1], b[1], t))}, ${Math.round(lerp(a[2], b[2], t))})`;
}

function hourLabel(time) {
  const h = DAY_START_HOUR + (time / DAY_LENGTH) * (DAY_END_HOUR - DAY_START_HOUR);
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.fillStyle = '#0e1a22';
    ctx.fillRect(-ox / scale, -oy / scale, canvas.width / scale, canvas.height / scale);
  }

  function drawSky(state, t) {
    const day = daylight(state.time);
    const dusk = state.time > DAY_LENGTH * 0.92;
    const top = dusk ? '#3a2a52' : mixColor('#31406b', '#6fa8d8', day);
    const mid = dusk ? '#c65f43' : mixColor('#e8907c', '#a8d0e8', day);
    const low = dusk ? '#f7b267' : mixColor('#f7c489', '#dff0f7', day);
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.waterY);
    g.addColorStop(0, top);
    g.addColorStop(0.62, mid);
    g.addColorStop(1, low);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.waterY);

    // The sun rides an arc from the left horizon at dawn to the right at dusk.
    const frac = state.time / DAY_LENGTH;
    const sx = lerp(120, 1160, frac);
    const sy = FIELD.waterY - 60 - Math.sin(frac * Math.PI) * 240;
    const sunR = 34;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, sunR * 3.4);
    glow.addColorStop(0, 'rgba(255, 214, 140, 0.85)');
    glow.addColorStop(1, 'rgba(255, 214, 140, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - sunR * 3.4, sy - sunR * 3.4, sunR * 6.8, sunR * 6.8);
    ctx.fillStyle = dusk ? '#ff9a5c' : '#ffdf9e';
    ctx.beginPath();
    ctx.arc(sx, sy, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Slow clouds, drifting with the clock.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 5; i += 1) {
      const cx = ((i * 271 + t * (6 + i * 2)) % 1400) - 60;
      const cy = 52 + i * 34;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62 + i * 8, 15, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34, cy + 5, 44, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // The far shore: low hills and a pine treeline behind the water.
    ctx.fillStyle = '#2c4636';
    ctx.beginPath();
    ctx.moveTo(0, FIELD.waterY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.lineTo(x, FIELD.waterY - 46 - Math.sin(x * 0.006 + 1.2) * 22);
    }
    ctx.lineTo(FIELD.width, FIELD.waterY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#223628';
    for (let x = 24; x < FIELD.width; x += 46) {
      const hgt = 26 + ((x * 37) % 23);
      ctx.beginPath();
      ctx.moveTo(x, FIELD.waterY - 44);
      ctx.lineTo(x + 11, FIELD.waterY - 44 - hgt);
      ctx.lineTo(x + 22, FIELD.waterY - 44);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawWater(state, t) {
    const g = ctx.createLinearGradient(0, FIELD.waterY, 0, FIELD.bankY);
    g.addColorStop(0, PALETTE.waterShallow);
    g.addColorStop(1, PALETTE.waterDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, FIELD.waterY, FIELD.width, FIELD.bankY - FIELD.waterY);

    // The surface: a bright sine line that never sits still.
    ctx.strokeStyle = 'rgba(220, 240, 245, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= FIELD.width; x += 8) {
      const y = FIELD.waterY + Math.sin(x * 0.02 + t * 1.6) * 2.2 + Math.sin(x * 0.045 - t * 0.9) * 1.4;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Sunlight glints on the water.
    ctx.fillStyle = 'rgba(255, 230, 170, 0.35)';
    for (let i = 0; i < 26; i += 1) {
      const gx = ((i * 173 + t * 14) % 1280);
      const gy = FIELD.waterY + 12 + ((i * 61) % 180);
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
      ctx.fillRect(gx, gy, 14 * tw + 4, 2);
    }

    // Lily pads over the lily spot, reeds over the reed bed.
    ctx.fillStyle = '#3f7a44';
    for (const [px, py, r] of [[920, 480, 26], [990, 520, 30], [1075, 470, 24], [1140, 530, 28], [880, 545, 22]]) {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * 0.55, 0, 0.4, Math.PI * 2 - 0.7);
      ctx.fill();
      ctx.fillStyle = '#e8f2d8';
      ctx.beginPath();
      ctx.arc(px - 6, py - 4, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f7a44';
    }
    ctx.strokeStyle = '#5d8a4a';
    ctx.lineWidth = 3;
    for (let x = 110; x < 400; x += 26) {
      const sway = Math.sin(t + x * 0.05) * 5;
      ctx.beginPath();
      ctx.moveTo(x, FIELD.waterY + 6);
      ctx.quadraticCurveTo(x + sway, FIELD.waterY - 26, x + sway * 1.6, FIELD.waterY - 52 - ((x * 13) % 18));
      ctx.stroke();
    }

    // Ripples where the bobber sits.
    const b = state.bobber;
    if (b.visible || b.ripple > 0) {
      ctx.strokeStyle = `rgba(230, 245, 250, ${0.25 + b.ripple * 0.5})`;
      ctx.lineWidth = 2;
      for (let r = 1; r <= 3; r += 1) {
        const rr = (1 - b.ripple + r * 0.22) * 26;
        ctx.beginPath();
        ctx.ellipse(b.x, FIELD.waterY + 2, rr, rr * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawBank(state) {
    ctx.fillStyle = PALETTE.bank;
    ctx.fillRect(0, FIELD.bankY, FIELD.width, FIELD.height - FIELD.bankY);
    ctx.fillStyle = PALETTE.bankDirt;
    ctx.fillRect(0, FIELD.bankY, FIELD.width, 10);
    ctx.fillStyle = '#5d7a3e';
    for (let x = 8; x < FIELD.width; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.height);
      ctx.lineTo(x + 4, FIELD.bankY + 26);
      ctx.lineTo(x + 8, FIELD.height);
      ctx.closePath();
      ctx.fill();
    }
    // The spot's name, painted on a little wooden sign at the water's edge.
    const spot = spotAt(state.aimX);
    ctx.fillStyle = PALETTE.wood;
    ctx.fillRect(28, FIELD.bankY + 18, 150, 34);
    ctx.fillStyle = '#2c2016';
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(spot.name, 40, FIELD.bankY + 36);
  }

  function rodTip(state, t) {
    const baseX = state.anglerX + 6;
    const baseY = FIELD.bankY - 58;
    let angle = -0.85;
    if (state.phase === PHASE_CASTING) angle = lerp(-1.9, -0.5, Math.min(1, state.castT));
    else if (state.phase === PHASE_FIGHT) angle = -0.7 + Math.sin(t * 3) * 0.06 - state.tension * 0.002;
    else if (state.phase === PHASE_WAITING || state.phase === PHASE_BITE) angle = -0.62;
    return {
      baseX, baseY, angle,
      tipX: baseX + Math.cos(angle) * ANGLER.rodLength,
      tipY: baseY + Math.sin(angle) * ANGLER.rodLength,
    };
  }

  function drawAngler(state, t) {
    const x = state.anglerX;
    const feetY = FIELD.bankY + 4;
    const rod = rodTip(state, t);
    // Rod first, so the hands land on it.
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rod.baseX, rod.baseY);
    ctx.lineTo(rod.tipX, rod.tipY);
    ctx.stroke();
    ctx.strokeStyle = '#6b4e2e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rod.baseX + 18, rod.baseY - 16);
    ctx.lineTo(rod.tipX, rod.tipY);
    ctx.stroke();

    // The angler: waders, jacket, hat, facing the lake.
    ctx.fillStyle = '#3d4a2f';
    ctx.fillRect(x - 9, feetY - 34, 18, 34); // waders
    ctx.fillStyle = '#5c6e46';
    ctx.fillRect(x - 11, feetY - 62, 22, 30); // jacket
    ctx.fillStyle = '#d9a066';
    ctx.beginPath();
    ctx.arc(x + 2, feetY - 70, 9, 0, Math.PI * 2);
    ctx.fill(); // head
    ctx.fillStyle = '#7a5a38';
    ctx.beginPath();
    ctx.ellipse(x + 2, feetY - 76, 13, 4, 0, 0, Math.PI * 2);
    ctx.fill(); // hat brim
    ctx.fillRect(x - 4, feetY - 88, 12, 10); // hat crown
    // Arms reaching to the rod.
    ctx.strokeStyle = '#5c6e46';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x + 8, feetY - 56);
    ctx.lineTo(rod.baseX + 8, rod.baseY - 4);
    ctx.stroke();
    // A creel and a tackle box at his feet.
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(x - 34, feetY - 12, 18, 12);
    ctx.fillStyle = '#a8b8c8';
    ctx.fillRect(x + 18, feetY - 10, 20, 10);
  }

  function drawFish(ctx2, species, x, y, size, dir, alpha, depth) {
    ctx2.save();
    ctx2.globalAlpha = alpha;
    ctx2.translate(x, y);
    ctx2.scale(dir * size, size);
    const len = 46;
    const hgt = 17;
    // Tail.
    ctx2.fillStyle = species.body;
    ctx2.beginPath();
    ctx2.moveTo(-len / 2 + 4, 0);
    ctx2.lineTo(-len / 2 - 14, -hgt * 0.8);
    ctx2.lineTo(-len / 2 - 14, hgt * 0.8);
    ctx2.closePath();
    ctx2.fill();
    // Body.
    const bodyGrad = ctx2.createLinearGradient(0, -hgt, 0, hgt);
    bodyGrad.addColorStop(0, species.body);
    bodyGrad.addColorStop(1, species.belly);
    ctx2.fillStyle = bodyGrad;
    ctx2.beginPath();
    ctx2.ellipse(0, 0, len / 2, hgt, 0, 0, Math.PI * 2);
    ctx2.fill();
    // Lateral stripe, where the species has one.
    if (species.stripe) {
      ctx2.strokeStyle = species.stripe;
      ctx2.lineWidth = 4;
      ctx2.beginPath();
      ctx2.moveTo(-len / 2 + 8, 0);
      ctx2.quadraticCurveTo(0, -2, len / 2 - 8, -1);
      ctx2.stroke();
    }
    // Koi carry white patches; carp a brassy sheen line.
    if (species.id === 'koi') {
      ctx2.fillStyle = 'rgba(255,255,255,0.85)';
      ctx2.beginPath();
      ctx2.ellipse(-6, -6, 9, 5, -0.4, 0, Math.PI * 2);
      ctx2.ellipse(10, 4, 7, 4, 0.3, 0, Math.PI * 2);
      ctx2.fill();
    }
    // Dorsal fin.
    ctx2.fillStyle = species.body;
    ctx2.beginPath();
    ctx2.moveTo(-8, -hgt + 3);
    ctx2.quadraticCurveTo(2, -hgt - 9, 12, -hgt + 4);
    ctx2.closePath();
    ctx2.fill();
    // Whiskers on the catfish and the koi.
    if (species.id === 'catfish' || species.id === 'koi') {
      ctx2.strokeStyle = 'rgba(40,40,40,0.8)';
      ctx2.lineWidth = 1.5;
      ctx2.beginPath();
      ctx2.moveTo(len / 2 - 2, 3);
      ctx2.quadraticCurveTo(len / 2 + 10, 8, len / 2 + 14, 14);
      ctx2.moveTo(len / 2 - 2, -2);
      ctx2.quadraticCurveTo(len / 2 + 10, -8, len / 2 + 14, -12);
      ctx2.stroke();
    }
    // Eye.
    ctx2.fillStyle = '#101418';
    ctx2.beginPath();
    ctx2.arc(len / 2 - 12, -3, 2.4, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.restore();
    // A soft shadow on the lake bed, so the fish reads as underwater.
    if (depth) {
      ctx2.fillStyle = 'rgba(10, 25, 35, 0.25)';
      ctx2.beginPath();
      ctx2.ellipse(x, y + 26, 30 * size, 6, 0, 0, Math.PI * 2);
      ctx2.fill();
    }
  }

  function drawLine(state, t) {
    const rod = rodTip(state, t);
    const b = state.bobber;
    ctx.strokeStyle = 'rgba(240, 244, 238, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (state.phase === PHASE_CASTING) {
      const p = Math.min(1, state.castT);
      const bx = lerp(state.castFrom.x, state.castTo.x, p);
      const by = lerp(state.castFrom.y, state.castTo.y, p) - Math.sin(p * Math.PI) * 120;
      ctx.moveTo(rod.tipX, rod.tipY);
      ctx.quadraticCurveTo((rod.tipX + bx) / 2, Math.min(rod.tipY, by) - 30, bx, by);
      ctx.stroke();
      drawBobberAt(bx, by, 0);
    } else if ((state.phase === PHASE_WAITING || state.phase === PHASE_BITE) && b.visible) {
      const dipY = b.y + b.dip * 10;
      const midX = (rod.tipX + b.x) / 2;
      const midY = Math.min(rod.tipY, dipY) + 26;
      ctx.moveTo(rod.tipX, rod.tipY);
      ctx.quadraticCurveTo(midX, midY, b.x, dipY);
      ctx.stroke();
      drawBobberAt(b.x, dipY, b.dip);
    } else if (state.phase === PHASE_FIGHT && state.fish) {
      const f = state.fish;
      const fx = f.x;
      const fy = FIELD.waterY + 2;
      const taut = state.tension / 100;
      const midX = (rod.tipX + fx) / 2;
      const midY = lerp(Math.min(rod.tipY, fy) + 30, (rod.tipY + fy) / 2, taut);
      // A taut, bright line: the fight must read at a glance.
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(rod.tipX, rod.tipY);
      ctx.quadraticCurveTo(midX, midY, fx, fy);
      ctx.stroke();
      // The line kisses the surface where it enters the water.
      ctx.strokeStyle = 'rgba(230, 245, 250, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(fx, FIELD.waterY + 2, 16 + taut * 10, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (state.phase === PHASE_IDLE) {
      // A faint dotted aim line: where the cast will land.
      ctx.setLineDash([4, 7]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.moveTo(rod.tipX, rod.tipY);
      ctx.quadraticCurveTo((rod.tipX + state.aimX) / 2, rod.tipY - 40, state.aimX, FIELD.waterY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.beginPath();
      ctx.ellipse(state.aimX, FIELD.waterY + 2, 14, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBobberAt(x, y, dip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#e5534b';
    ctx.beginPath();
    ctx.arc(0, -3 - dip * 4, 7, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f2ede2';
    ctx.beginPath();
    ctx.arc(0, 3 - dip * 4, 7, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#7a2a22';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -dip * 4, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function drawHud(state, best) {
    panel(0, 0, FIELD.width, 46);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 19px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Day ${state.day}  ·  ${hourLabel(state.time)}`, 18, 24);
    const spot = spotAt(state.aimX);
    ctx.font = '16px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(spot.name, 220, 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillText(`Catches ${state.catches.length}   ·   $${state.money}`, FIELD.width - 18, 24);
    if (best > 0) {
      ctx.font = '14px ' + FONT;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Best catch ${best.toFixed(1)} lb`, FIELD.width - 18, 40);
    }
    // The day's progress: a thin sun arc under the bar.
    const frac = state.time / DAY_LENGTH;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, 46, FIELD.width, 3);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(0, 46, FIELD.width * frac, 3);
  }

  function drawLog(state) {
    if (state.catches.length === 0 && state.phase !== PHASE_SHOP && state.phase !== PHASE_DAYEND) return;
    const x = FIELD.width - 268;
    const y = 58;
    const rows = Math.min(state.catches.length, 6);
    const h = 34 + rows * 24 + 30;
    panel(x, y, 250, h);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText("Today's catch", x + 14, y + 20);
    ctx.font = '14px ' + FONT;
    const recent = state.catches.slice(-6);
    recent.forEach((c, i) => {
      const cy = y + 44 + i * 24;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`${c.species} ${c.weight.toFixed(1)} lb`, x + 14, cy);
      ctx.fillStyle = PALETTE.gold;
      ctx.textAlign = 'right';
      ctx.fillText(`$${c.value}`, x + 236, cy);
      ctx.textAlign = 'left';
    });
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 14px ' + FONT;
    ctx.fillText(`Day's worth  $${state.dayTotal}`, x + 14, y + h - 16);
  }

  function drawTension(state) {
    if (state.phase !== PHASE_FIGHT || !state.fish) return;
    const w = 460;
    const x = (FIELD.width - w) / 2;
    const y = 62;
    panel(x, y, w, 58);
    const fish = state.fish;
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 16px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(`${fish.species.name}  ·  ${fish.weight.toFixed(1)} lb  ·  ${Math.max(0, Math.round(state.distance))} ft out`, FIELD.width / 2, y + 16);
    const barX = x + 16;
    const barY = y + 32;
    const barW = w - 32;
    const band = { low: 34 - (state.owned.line ? 12 : 0), high: 72 + (state.owned.line ? 12 : 0) };
    ctx.fillStyle = '#a03a34';
    ctx.fillRect(barX, barY, barW, 12);
    ctx.fillStyle = '#4e8a4a';
    ctx.fillRect(barX + (band.low / 100) * barW, barY, ((band.high - band.low) / 100) * barW, 12);
    ctx.fillStyle = '#f2ede2';
    const nx = barX + (Math.min(100, state.tension) / 100) * barW;
    ctx.fillRect(nx - 2, barY - 4, 4, 20);
    ctx.font = '13px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Hold SPACE or CLICK to reel — keep the line in the green', FIELD.width / 2, y + 52);
    ctx.textAlign = 'left';
    // Splash where the fish fights.
    if (fish.run > 0.7) {
      ctx.strokeStyle = 'rgba(235, 248, 252, 0.8)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const a = -Math.PI / 2 + (i - 1.5) * 0.5;
        ctx.beginPath();
        ctx.moveTo(fish.x, FIELD.waterY);
        ctx.lineTo(fish.x + Math.cos(a) * 26, FIELD.waterY - 20 - Math.abs(Math.sin(a)) * 14);
        ctx.stroke();
      }
    }
  }

  function drawBite(state, t) {
    if (state.phase !== PHASE_BITE) return;
    const b = state.bobber;
    const pulse = 1 + 0.15 * Math.sin(t * 14);
    ctx.fillStyle = '#e5534b';
    ctx.font = `bold ${Math.round(44 * pulse)}px ` + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('!', b.x, FIELD.waterY - 44);
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('STRIKE!  Space / Click', FIELD.width / 2, 150);
  }

  function drawHints(state, screen) {
    if (state.phase !== PHASE_IDLE || screen === SCREEN_TITLE) return;
    ctx.fillStyle = 'rgba(16, 24, 30, 0.72)';
    ctx.font = '15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const msg = 'A / D or ← → to walk the bank  ·  move the mouse to aim  ·  CLICK or SPACE to cast  ·  B for the tackle shop';
    const w = ctx.measureText(msg).width + 28;
    ctx.fillRect((FIELD.width - w) / 2, FIELD.height - 34, w, 26);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(msg, FIELD.width / 2, FIELD.height - 20);
  }

  function drawToast(state) {
    if (state.toastTime <= 0 || !state.toast) return;
    ctx.font = 'bold 18px ' + FONT;
    ctx.textAlign = 'center';
    const w = ctx.measureText(state.toast).width + 30;
    ctx.fillStyle = 'rgba(16, 24, 30, 0.8)';
    ctx.fillRect((FIELD.width - w) / 2, 128, w, 34);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(state.toast, FIELD.width / 2, 146);
  }

  function drawCatchCard(state) {
    if (state.phase !== PHASE_CAUGHT || !state.lastCatch) return;
    const c = state.lastCatch;
    const w = 420;
    const x = (FIELD.width - w) / 2;
    const y = 170;
    panel(x, y, w, 150);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText('Caught!', FIELD.width / 2, y + 36);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText(`${c.species} — ${c.weight.toFixed(1)} lb`, FIELD.width / 2, y + 74);
    ctx.font = '18px ' + FONT;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`Worth $${c.value}   ·   Day total $${state.dayTotal}`, FIELD.width / 2, y + 106);
    ctx.font = '14px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press SPACE to cast again', FIELD.width / 2, y + 132);
    ctx.textAlign = 'left';
  }

  function drawShop(state) {
    if (state.phase !== PHASE_SHOP) return;
    ctx.fillStyle = 'rgba(8, 14, 20, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 560;
    const x = (FIELD.width - w) / 2;
    const y = 110;
    const h = 150 + SHOP.length * 74;
    panel(x, y, w, h);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText('Tackle Shop', x + 24, y + 36);
    ctx.font = '16px ' + FONT;
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'right';
    ctx.fillText(`Your money: $${state.money}`, x + w - 24, y + 36);
    ctx.textAlign = 'left';
    SHOP.forEach((item, i) => {
      const iy = y + 58 + i * 74;
      const owned = state.owned[item.id];
      const afford = state.money >= item.price;
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(x + 16, iy, w - 32, 62);
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 17px ' + FONT;
      ctx.fillText(`[${i + 1}]  ${item.name}`, x + 28, iy + 20);
      ctx.font = '14px ' + FONT;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(item.desc, x + 28, iy + 44);
      ctx.font = 'bold 17px ' + FONT;
      ctx.textAlign = 'right';
      ctx.fillStyle = owned ? PALETTE.green : afford ? PALETTE.gold : PALETTE.red;
      ctx.fillText(owned ? 'OWNED' : `$${item.price}`, x + w - 28, iy + 32);
      ctx.textAlign = 'left';
    });
    ctx.font = '14px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press 1 / 2 / 3 to buy  ·  ESC or B to go back to the lake', x + 24, y + h - 18);
  }

  function drawDayEnd(state, best) {
    if (state.phase !== PHASE_DAYEND) return;
    ctx.fillStyle = 'rgba(10, 12, 26, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 520;
    const x = (FIELD.width - w) / 2;
    const rows = state.catches.length;
    const y = 96;
    const h = 150 + rows * 26 + 66;
    panel(x, y, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText('Dusk on Misty Lake', FIELD.width / 2, y + 38);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '17px ' + FONT;
    ctx.fillText(`Day ${state.day} is done — ${state.catches.length} fish, and the buyer pays:`, FIELD.width / 2, y + 68);
    ctx.textAlign = 'left';
    ctx.font = '15px ' + FONT;
    state.catches.forEach((c, i) => {
      const cy = y + 100 + i * 26;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`${c.species}  ${c.weight.toFixed(1)} lb`, x + 28, cy);
      ctx.fillStyle = PALETTE.gold;
      ctx.textAlign = 'right';
      ctx.fillText(`$${c.value}`, x + w - 28, cy);
      ctx.textAlign = 'left';
    });
    const ty = y + 104 + rows * 26;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(x + 24, ty);
    ctx.lineTo(x + w - 24, ty);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 19px ' + FONT;
    ctx.fillText(`The day was worth  $${state.dayTotal}`, x + 28, ty + 30);
    if (best > 0) {
      ctx.font = '15px ' + FONT;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Best catch so far: ${best.toFixed(1)} lb`, x + 28, ty + 54);
    }
    ctx.textAlign = 'center';
    ctx.font = '15px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press SPACE for Day 2 — your money and tackle carry over', FIELD.width / 2, y + h - 16);
    ctx.textAlign = 'left';
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(8, 14, 20, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f7e8c8';
    ctx.font = 'bold 64px ' + FONT;
    ctx.fillText('Dawnwater', FIELD.width / 2, 210);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '21px ' + FONT;
    ctx.fillText('A morning on Misty Lake — cast, read the bite, land the fish,', FIELD.width / 2, 258);
    ctx.fillText('and see what the day was worth by dusk.', FIELD.width / 2, 288);
    ctx.font = '17px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Walk with A / D  ·  Aim with the mouse  ·  Click or SPACE to cast and reel', FIELD.width / 2, 340);
    ctx.fillText('Keep the line in the green while you fight  ·  B opens the tackle shop', FIELD.width / 2, 368);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(`Best catch so far: ${best.toFixed(1)} lb`, FIELD.width / 2, 404);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText('Press SPACE or CLICK to begin', FIELD.width / 2, 452);
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best, t) {
    fit();
    drawSky(state, t);
    drawWater(state, t);
    // The lake's own fish, as shadows under the surface.
    for (const d of state.drifters) {
      drawFish(ctx, d.species, d.x, d.y, d.size * 0.9, d.dir, 0.5, true);
    }
    if (state.visitor) {
      drawFish(ctx, state.visitor.species, state.visitor.x, state.visitor.y, state.visitor.species.size, state.visitor.dir, 0.85, true);
    }
    drawBank(state);
    drawAngler(state, t);
    if (state.fish && state.phase === PHASE_FIGHT) {
      const f = state.fish;
      const dir = f.x > state.bobber.x ? -1 : 1;
      // The hooked fish breaks the surface, thrashing: drawn half out of the
      // water with spray, so the fight reads at a glance.
      ctx.save();
      ctx.translate(f.x, FIELD.waterY + 4);
      ctx.rotate(dir * -0.32);
      ctx.translate(-f.x, -(FIELD.waterY + 4));
      drawFish(ctx, f.species, f.x, FIELD.waterY + 2, f.species.size * 1.3, dir, 1, false);
      ctx.restore();
      ctx.strokeStyle = 'rgba(235, 248, 252, 0.9)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 5; i += 1) {
        const a = -Math.PI / 2 + (i - 2) * 0.45;
        ctx.beginPath();
        ctx.moveTo(f.x, FIELD.waterY);
        ctx.lineTo(f.x + Math.cos(a) * 34, FIELD.waterY - 26 - Math.abs(Math.sin(a)) * 18);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(230, 245, 250, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(f.x, FIELD.waterY + 2, 48, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawLine(state, t);
    drawHud(state, best);
    drawLog(state);
    drawTension(state);
    drawBite(state, t);
    drawToast(state);
    drawCatchCard(state);
    drawShop(state);
    drawDayEnd(state, best);
    drawHints(state, screen);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
  }

  return { draw };
}
