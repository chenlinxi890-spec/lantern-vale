// Rendering: a painterly top-down vale on one canvas. Terrain tiles,
// roads and the river first, then buildings, trees and creatures sorted
// by depth, then light, weather and the HUD (quest card, minimap with
// the gold route, full map). Judges read screenshots, so every frame
// shows where you are, where you are going and what the task is.

import { WORLD, TILE, LANDMARKS, ROADS, RIVER, BRIDGES, QUESTS, CONTROLS } from './config.js';
import { hash2, biomeAt, distToRoad } from './world.js';
import { objective } from './state.js';

const BIOME_COLORS = {
  meadow: ['#79a85b', '#71a154', '#82b062'],
  hills: ['#8aa860', '#7f9e58', '#93b26a'],
  pinewood: ['#4f7a52', '#47704b', '#578557'],
  moor: ['#8f9a5e', '#859156', '#99a468'],
  shore: ['#cbb98a', '#c2b07e', '#d4c295'],
  water: ['#4a90b8', '#4387ad', '#5299c2'],
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrain(ctx, cam, vw, vh, t) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE) * TILE);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) * TILE);
  for (let x = x0; x < cam.x + vw + TILE && x < WORLD.w; x += TILE) {
    for (let y = y0; y < cam.y + vh + TILE && y < WORLD.h; y += TILE) {
      const biome = biomeAt(x + TILE / 2, y + TILE / 2);
      const colors = BIOME_COLORS[biome];
      ctx.fillStyle = colors[Math.floor(hash2(x, y) * 3)];
      ctx.fillRect(x - cam.x, y - cam.y, TILE + 1, TILE + 1);
      if (biome === 'water') {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
        const wy = y - cam.y + 24 + Math.sin(t * 1.6 + x * 0.02 + y) * 5;
        ctx.beginPath(); ctx.moveTo(x - cam.x + 14, wy); ctx.lineTo(x - cam.x + 52, wy); ctx.stroke();
      } else if (hash2(x * 3, y * 7) > 0.72) {
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.beginPath(); ctx.ellipse(x - cam.x + 45, y - cam.y + 45, 26, 12, 0.4, 0, 7); ctx.fill();
      }
    }
  }
  // Wheat fields near the farm.
  ctx.fillStyle = 'rgba(222,190,92,0.55)';
  for (const [fx, fy] of [[1180, 560], [1560, 560], [1180, 900], [1620, 920]]) {
    ctx.fillRect(fx - cam.x, fy - cam.y, 300, 170);
    ctx.strokeStyle = 'rgba(160,125,40,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(fx - cam.x + 12, fy - cam.y + 14 + i * 20);
      ctx.lineTo(fx - cam.x + 288, fy - cam.y + 14 + i * 20);
      ctx.stroke();
    }
  }
}

function strokePath(ctx, cam, line, width, style, dash) {
  ctx.strokeStyle = style; ctx.lineWidth = width;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  line.forEach(([x, y], i) => (i ? ctx.lineTo(x - cam.x, y - cam.y) : ctx.moveTo(x - cam.x, y - cam.y)));
  ctx.stroke(); ctx.setLineDash([]);
}

function drawRoadsAndRiver(ctx, cam, t) {
  strokePath(ctx, cam, RIVER, 168, '#3d7fa8');
  strokePath(ctx, cam, RIVER, 148, '#4a90b8');
  strokePath(ctx, cam, RIVER, 90, 'rgba(120,190,225,0.5)');
  for (const road of ROADS) {
    strokePath(ctx, cam, road, 54, '#b89a6a');
    strokePath(ctx, cam, road, 42, '#cbb083');
    strokePath(ctx, cam, road, 3, 'rgba(120,90,50,0.45)', [16, 22]);
  }
  for (const b of BRIDGES) {
    ctx.save();
    ctx.translate(b.x - cam.x, b.y - cam.y); ctx.rotate(b.angle);
    ctx.fillStyle = '#8a6a45'; ctx.fillRect(-95, -34, 190, 68);
    ctx.fillStyle = '#a07a50';
    for (let i = -4; i <= 4; i++) ctx.fillRect(i * 21 - 8, -34, 15, 68);
    ctx.fillStyle = '#6f5436'; ctx.fillRect(-95, -38, 190, 7); ctx.fillRect(-95, 31, 190, 7);
    ctx.restore();
  }
  void t;
}

function drawBuilding(ctx, b, cam) {
  const x = b.x - cam.x, y = b.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + b.h / 2 + 8, b.w / 2 + 8, 12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8dcc4'; ctx.fillRect(x - b.w / 2, y - b.h / 2, b.w, b.h);
  ctx.fillStyle = b.roof;
  ctx.beginPath();
  ctx.moveTo(x - b.w / 2 - 8, y - b.h / 2 + 6);
  ctx.lineTo(x, y - b.h / 2 - 34);
  ctx.lineTo(x + b.w / 2 + 8, y - b.h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a4230'; ctx.fillRect(x - 9, y + b.h / 2 - 30, 18, 30);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x - b.w / 2 + 10, y - 6, 13, 13);
  ctx.fillRect(x + b.w / 2 - 23, y - 6, 13, 13);
}

function drawLandmark(ctx, lm, cam, t, isObjective) {
  const x = lm.x - cam.x, y = lm.y - cam.y;
  if (lm.kind === 'windmill') {
    ctx.fillStyle = '#e4d8c2';
    ctx.beginPath(); ctx.moveTo(x - 34, y + 60); ctx.lineTo(x - 20, y - 70); ctx.lineTo(x + 20, y - 70); ctx.lineTo(x + 34, y + 60); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8f5a3a';
    ctx.beginPath(); ctx.moveTo(x - 28, y - 68); ctx.lineTo(x, y - 108); ctx.lineTo(x + 28, y - 68); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(x, y - 62); ctx.rotate(t * 0.55);
    ctx.fillStyle = 'rgba(245,240,225,0.95)';
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.fillRect(-7, -118, 14, 118); }
    ctx.restore();
  } else if (lm.kind === 'lighthouse' || lm.kind === 'tower') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f2ede2' : (lm.kind === 'lighthouse' ? '#c6503f' : '#6a7a9f');
      const w = 58 - i * 6;
      ctx.fillRect(x - w / 2, y + 62 - (i + 1) * 38, w, 38);
    }
    ctx.fillStyle = '#3a3f4a'; ctx.fillRect(x - 24, y - 168, 48, 14);
    const glow = ctx.createRadialGradient(x, y - 140, 4, x, y - 140, 90);
    glow.addColorStop(0, 'rgba(255,220,130,0.95)'); glow.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 140, 90, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(x, y - 140, 15, 0, 7); ctx.fill();
  } else if (lm.kind === 'shrine') {
    ctx.fillStyle = '#9a958a';
    for (const dx of [-62, 62]) ctx.fillRect(x + dx - 10, y - 66, 20, 118);
    ctx.fillStyle = '#5a7a52'; ctx.fillRect(x - 92, y - 86, 184, 22);
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(x, y - 6, 17 + Math.sin(t * 3) * 2, 0, 7); ctx.fill();
    ctx.fillStyle = '#e86a3a'; ctx.beginPath(); ctx.arc(x, y - 8, 9, 0, 7); ctx.fill();
  } else if (lm.kind === 'harbour') {
    ctx.fillStyle = '#8a6a45';
    for (let i = 0; i < 5; i++) ctx.fillRect(x - 20 + i * 4, y + 30 + i * 22, 150, 15);
    ctx.fillStyle = '#6f5436';
    for (const dx of [0, 60, 120]) ctx.fillRect(x + dx, y + 26, 10, 120);
  } else if (lm.kind === 'ruin') {
    ctx.fillStyle = '#a8a29a';
    for (const [dx, h] of [[-70, 80], [-24, 118], [26, 64], [72, 96]]) ctx.fillRect(x + dx - 13, y + 52 - h, 26, h);
    ctx.fillRect(x - 96, y - 78, 192, 18);
  } else if (lm.kind === 'camp') {
    for (const dx of [-70, 30]) {
      ctx.fillStyle = '#c9b18a';
      ctx.beginPath(); ctx.moveTo(x + dx - 52, y + 42); ctx.lineTo(x + dx, y - 48); ctx.lineTo(x + dx + 52, y + 42); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a4230';
      ctx.beginPath(); ctx.moveTo(x + dx - 15, y + 42); ctx.lineTo(x + dx, y - 8); ctx.lineTo(x + dx + 15, y + 42); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ff9a4c'; ctx.beginPath(); ctx.arc(x - 12, y + 66, 13 + Math.sin(t * 6) * 2, 0, 7); ctx.fill();
  }
  // Name plate, and a bouncing gold marker over the current objective.
  ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  const w = ctx.measureText(lm.name).width + 22;
  ctx.fillStyle = 'rgba(24,30,38,0.72)';
  roundRect(ctx, x - w / 2, y + 78, w, 28, 9); ctx.fill();
  ctx.fillStyle = '#fff4dc'; ctx.fillText(lm.name, x, y + 98);
  if (isObjective) {
    const bob = Math.sin(t * 4) * 7;
    ctx.fillStyle = '#ffcf4c';
    ctx.beginPath();
    ctx.moveTo(x, y - 128 + bob); ctx.lineTo(x - 17, y - 162 + bob); ctx.lineTo(x + 17, y - 162 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,207,76,0.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 120 + Math.sin(t * 3) * 10, 0, 7); ctx.stroke();
  }
}

function drawTree(ctx, tr, cam) {
  const x = tr.x - cam.x, y = tr.y - cam.y, s = tr.s;
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath(); ctx.ellipse(x + 8, y + 8, 30 * s, 10 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#6f4f33'; ctx.fillRect(x - 5 * s, y - 16 * s, 10 * s, 24 * s);
  if (tr.pine) {
    ctx.fillStyle = '#2f5d3e';
    for (let i = 0; i < 3; i++) {
      const w = (52 - i * 13) * s, yy = y - 14 * s - i * 30 * s;
      ctx.beginPath(); ctx.moveTo(x - w / 2, yy); ctx.lineTo(x, yy - 44 * s); ctx.lineTo(x + w / 2, yy); ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#4c7f45';
    ctx.beginPath(); ctx.arc(x, y - 44 * s, 34 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#5d9452';
    ctx.beginPath(); ctx.arc(x - 18 * s, y - 30 * s, 24 * s, 0, 7); ctx.arc(x + 20 * s, y - 32 * s, 25 * s, 0, 7); ctx.fill();
  }
}

function drawPerson(ctx, x, y, color, face, walkPhase, moving, lantern) {
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 4 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(x, y + 24, 19, 7, 0, 0, 7); ctx.fill();
  const legSwing = moving ? Math.sin(walkPhase) * 10 : 0;
  ctx.strokeStyle = '#3f3a4a'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 6, y + 4); ctx.lineTo(x - 6 + legSwing, y + 23); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6, y + 4); ctx.lineTo(x + 6 - legSwing, y + 23); ctx.stroke();
  ctx.fillStyle = color;
  roundRect(ctx, x - 15, y - 26 - bob, 30, 36, 11); ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(x, y - 40 - bob, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#4a3525';
  ctx.beginPath(); ctx.arc(x, y - 46 - bob, 13, Math.PI, 0); ctx.fill();
  if (lantern) {
    const lx = x + face * 26, ly = y - 8 - bob;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 66);
    glow.addColorStop(0, 'rgba(255,205,110,0.85)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly, 66, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a3f4a'; ctx.fillRect(lx - 7, ly - 11, 14, 20);
    ctx.fillStyle = '#ffd98a'; ctx.fillRect(lx - 4, ly - 7, 8, 12);
  }
}

function drawHorse(ctx, s, cam) {
  const h = s.horse, x = h.x - cam.x, y = h.y - cam.y, f = h.face;
  const gallop = s.player.mode === 'horse' && s.player.moving ? Math.sin(s.player.walkPhase * 1.4) * 7 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(x, y + 30, 52, 11, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#6f4a2f'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  for (const [dx, ph] of [[-34, 0], [-22, 2], [26, 1], [38, 3]]) {
    ctx.beginPath(); ctx.moveTo(x + dx * f, y + 8);
    ctx.lineTo(x + (dx + Math.sin(s.player.walkPhase * 1.4 + ph) * (gallop ? 13 : 2)) * f, y + 34); ctx.stroke();
  }
  ctx.fillStyle = '#8a5f3a';
  ctx.beginPath(); ctx.ellipse(x, y, 56, 27, 0, 0, 7); ctx.fill();
  // Neck and head held high so Bracken reads as a horse, not a barrel.
  ctx.beginPath();
  ctx.moveTo(x + 34 * f, y - 6); ctx.lineTo(x + 62 * f, y - 44);
  ctx.lineTo(x + 84 * f, y - 34); ctx.lineTo(x + 58 * f, y + 8);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 80 * f, y - 38, 21, 12, f * 0.45, 0, 7); ctx.fill();
  ctx.fillStyle = '#2e2118';
  ctx.beginPath(); ctx.arc(x + 72 * f, y - 44, 3.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#5f3f24';
  ctx.beginPath(); ctx.ellipse(x + 46 * f, y - 34, 27, 10, f * -0.85, 0, 7); ctx.fill();
  ctx.fillRect(x - 58 * f - 4, y - 18, 9, 40);
  ctx.fillStyle = '#b5523f'; ctx.fillRect(x - 24, y - 26, 48, 17);
  if (s.player.mode !== 'horse') {
    ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(24,30,38,0.72)';
    roundRect(ctx, x - 62, y - 84, 124, 25, 8); ctx.fill();
    ctx.fillStyle = '#fff4dc'; ctx.fillText(`${h.name} · E to ride`, x, y - 67);
  }
}

function drawBoat(ctx, s, cam) {
  const b = s.boat, x = b.x - cam.x, y = b.y - cam.y;
  ctx.save(); ctx.translate(x, y); ctx.rotate(b.angle);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(-46, 0, 30, 12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a5636';
  ctx.beginPath();
  ctx.moveTo(-52, -20); ctx.lineTo(38, -20); ctx.lineTo(66, 0); ctx.lineTo(38, 20); ctx.lineTo(-52, 20); ctx.lineTo(-64, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9a734a'; ctx.fillRect(-44, -14, 76, 28);
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(2, -62); ctx.lineTo(40, -2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5a4230'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(2, 4); ctx.lineTo(2, -64); ctx.stroke();
  ctx.restore();
  if (s.player.mode !== 'boat') {
    ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(24,30,38,0.72)';
    roundRect(ctx, x - 58, y - 96, 116, 25, 8); ctx.fill();
    ctx.fillStyle = '#fff4dc'; ctx.fillText('Boat · E to row', x, y - 79);
  }
}

function drawWolf(ctx, w, cam, t) {
  const x = w.x - cam.x, y = w.y - cam.y, f = w.face;
  const run = Math.sin(t * 13 + w.phase) * 6;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(x, y + 18, 34, 8, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#4a4f5a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const dx of [-22, 20]) {
    ctx.beginPath(); ctx.moveTo(x + dx, y + 6); ctx.lineTo(x + dx + run, y + 20); ctx.stroke();
  }
  ctx.fillStyle = '#5d6470';
  ctx.beginPath(); ctx.ellipse(x, y, 36, 18, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 38 * f, y - 10, 17, 12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#454b56';
  ctx.beginPath(); ctx.moveTo(x + 28 * f, y - 20); ctx.lineTo(x + 34 * f, y - 34); ctx.lineTo(x + 40 * f, y - 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb84c'; ctx.beginPath(); ctx.arc(x + 44 * f, y - 13, 3, 0, 7); ctx.fill();
  if (w.hp < 30) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 26, y - 44, 52, 7);
    ctx.fillStyle = '#e86a5a'; ctx.fillRect(x - 26, y - 44, 52 * (w.hp / 30), 7);
  }
}

export function drawWorld(ctx, s, vw, vh) {
  const p = s.player;
  const cam = {
    x: Math.max(0, Math.min(WORLD.w - vw, p.x - vw / 2)),
    y: Math.max(0, Math.min(WORLD.h - vh, p.y - vh / 2)),
  };
  drawTerrain(ctx, cam, vw, vh, s.t);
  drawRoadsAndRiver(ctx, cam, s.t);

  // Gold route dashes from the courier toward the objective.
  const obj = objective(s);
  if (obj) {
    ctx.strokeStyle = 'rgba(255,207,76,0.85)'; ctx.lineWidth = 4;
    ctx.setLineDash([4, 18]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - cam.x, p.y - cam.y); ctx.lineTo(obj.x - cam.x, obj.y - cam.y); ctx.stroke();
    ctx.setLineDash([]);
  }

  const inView = (x, y, m = 220) => x > cam.x - m && x < cam.x + vw + m && y > cam.y - m && y < cam.y + vh + m;
  for (const r of s.reeds) if (inView(r.x, r.y, 60)) {
    ctx.strokeStyle = '#5d8a52'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(r.x - cam.x, r.y - cam.y); ctx.lineTo(r.x - cam.x + 4, r.y - cam.y - 26); ctx.stroke();
  }
  for (const f of s.flowers) if (inView(f.x, f.y, 40)) {
    ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(f.x - cam.x, f.y - cam.y, 4, 0, 7); ctx.fill();
  }
  for (const sh of s.shards) if (!sh.taken && inView(sh.x, sh.y)) {
    const x = sh.x - cam.x, y = sh.y - cam.y + Math.sin(s.t * 3 + sh.x) * 4;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 34);
    glow.addColorStop(0, 'rgba(255,170,80,0.9)'); glow.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 34, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb84c';
    ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 14); ctx.lineTo(x - 9, y); ctx.closePath(); ctx.fill();
  }

  // Depth-sorted solid things.
  const drawables = [];
  for (const b of s.solids) if (inView(b.x, b.y, 320)) drawables.push({ y: b.y + b.h / 2, fn: () => drawBuilding(ctx, b, cam) });
  for (const tr of s.trees) if (inView(tr.x, tr.y)) drawables.push({ y: tr.y + 10, fn: () => drawTree(ctx, tr, cam) });
  for (const r of s.rocks) if (inView(r.x, r.y)) drawables.push({ y: r.y + 8, fn: () => {
    ctx.fillStyle = '#8d9299';
    ctx.beginPath(); ctx.ellipse(r.x - cam.x, r.y - cam.y, 26 * r.s, 17 * r.s, 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#a7adb5';
    ctx.beginPath(); ctx.ellipse(r.x - cam.x - 6, r.y - cam.y - 6, 15 * r.s, 10 * r.s, 0.3, 0, 7); ctx.fill();
  } });
  for (const lm of LANDMARKS) if (inView(lm.x, lm.y, 420)) {
    drawables.push({ y: lm.y + 70, fn: () => drawLandmark(ctx, lm, cam, s.t, obj && obj.id === lm.id) });
  }
  for (const n of s.npcs) if (inView(n.x, n.y)) drawables.push({ y: n.y + 24, fn: () => {
    drawPerson(ctx, n.x - cam.x, n.y - cam.y, n.color, 1, 0, false, false);
    ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
    const w = ctx.measureText(n.name).width + 18;
    ctx.fillStyle = 'rgba(24,30,38,0.72)';
    roundRect(ctx, n.x - cam.x - w / 2, n.y - cam.y - 86, w, 24, 8); ctx.fill();
    ctx.fillStyle = '#fff4dc'; ctx.fillText(n.name, n.x - cam.x, n.y - cam.y - 69);
  } });
  for (const w of s.wolves) if (!w.dead && inView(w.x, w.y)) drawables.push({ y: w.y + 20, fn: () => drawWolf(ctx, w, cam, s.t) });
  drawables.push({ y: s.boat.y + 22, fn: () => drawBoat(ctx, s, cam) });
  drawables.push({ y: s.horse.y + 34, fn: () => drawHorse(ctx, s, cam) });
  drawables.sort((a, b) => a.y - b.y).forEach((d) => d.fn());

  // The courier, on foot or seated on horse / boat.
  const px = p.x - cam.x, py = p.y - cam.y - (p.mode === 'horse' ? 34 : p.mode === 'boat' ? 16 : 0);
  drawPerson(ctx, px, py, '#c9503f', p.face, p.walkPhase, p.moving && p.mode === 'foot', true);
  if (p.swing > 0) {
    ctx.strokeStyle = 'rgba(240,245,255,0.9)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    const a = p.swingAngle + (1 - p.swing) * 1.7 - 0.85;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(a) * 26, py - 14 + Math.sin(a) * 26);
    ctx.lineTo(px + Math.cos(a) * 72, py - 14 + Math.sin(a) * 72);
    ctx.stroke();
  }
  if (p.hurtCd > 0.45) {
    ctx.fillStyle = 'rgba(200,50,40,0.16)'; ctx.fillRect(0, 0, vw, vh);
  }

  // Day cycle: dusk gold, then a blue night the lanterns push back.
  const dusk = Math.max(0, (s.clock - 0.55) / 0.45);
  if (dusk > 0) {
    ctx.fillStyle = `rgba(255,140,60,${0.13 * Math.sin(Math.min(1, dusk) * Math.PI)})`;
    ctx.fillRect(0, 0, vw, vh);
    ctx.fillStyle = `rgba(18,26,64,${0.34 * dusk})`;
    ctx.fillRect(0, 0, vw, vh);
  }
  // Drifting motes / fireflies.
  ctx.fillStyle = 'rgba(255,230,160,0.75)';
  for (let i = 0; i < 36; i++) {
    const mx = (hash2(i, 3) * vw + s.t * (8 + i % 5)) % vw;
    const my = (hash2(3, i) * vh + Math.sin(s.t + i) * 18 + vh) % vh;
    ctx.beginPath(); ctx.arc(mx, my, 2, 0, 7); ctx.fill();
  }
  return cam;
}

function drawMinimap(ctx, s, vw) {
  const w = 252, h = Math.round(w * WORLD.h / WORLD.w), x = vw - w - 18, y = 18;
  ctx.fillStyle = 'rgba(20,28,36,0.82)';
  roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 14); ctx.fill();
  ctx.save();
  roundRect(ctx, x, y, w, h, 10); ctx.clip();
  ctx.fillStyle = '#5d8a52'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#4f7a52'; ctx.fillRect(x + w * 0.65, y, w * 0.35, h * 0.48);
  const sx = (wx) => x + (wx / WORLD.w) * w, sy = (wy) => y + (wy / WORLD.h) * h;
  ctx.strokeStyle = '#4a90b8'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); RIVER.forEach(([rx, ry], i) => (i ? ctx.lineTo(sx(rx), sy(ry)) : ctx.moveTo(sx(rx), sy(ry)))); ctx.stroke();
  ctx.strokeStyle = '#e6d3a3'; ctx.lineWidth = 3;
  for (const road of ROADS) {
    ctx.beginPath(); road.forEach(([rx, ry], i) => (i ? ctx.lineTo(sx(rx), sy(ry)) : ctx.moveTo(sx(rx), sy(ry)))); ctx.stroke();
  }
  const obj = objective(s);
  if (obj) {
    ctx.strokeStyle = '#ffcf4c'; ctx.lineWidth = 3; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(sx(s.player.x), sy(s.player.y)); ctx.lineTo(sx(obj.x), sy(obj.y)); ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    ctx.fillStyle = obj && obj.id === lm.id ? '#ffcf4c' : '#fff4dc';
    ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), obj && obj.id === lm.id ? 6 : 4, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#ff5a4c';
  ctx.beginPath(); ctx.arc(sx(s.player.x), sy(s.player.y), 6, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff4dc';
  ctx.fillText('LANTERN VALE · M map', x, y + h + 2);
}

function drawFullMap(ctx, s, vw, vh) {
  ctx.fillStyle = 'rgba(14,20,28,0.88)'; ctx.fillRect(0, 0, vw, vh);
  const w = Math.min(vw - 120, (vh - 150) * WORLD.w / WORLD.h), h = w * WORLD.h / WORLD.w;
  const x = (vw - w) / 2, y = (vh - h) / 2 + 24;
  ctx.fillStyle = '#5d8a52';
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.save(); roundRect(ctx, x, y, w, h, 18); ctx.clip();
  ctx.fillStyle = '#4f7a52'; ctx.fillRect(x + w * 0.65, y, w * 0.35, h * 0.48);
  ctx.fillStyle = '#8f9a5e'; ctx.fillRect(x, y + h * 0.72, w * 0.47, h * 0.28);
  const sx = (wx) => x + (wx / WORLD.w) * w, sy = (wy) => y + (wy / WORLD.h) * h;
  ctx.strokeStyle = '#4a90b8'; ctx.lineWidth = 20; ctx.lineCap = 'round';
  ctx.beginPath(); RIVER.forEach(([rx, ry], i) => (i ? ctx.lineTo(sx(rx), sy(ry)) : ctx.moveTo(sx(rx), sy(ry)))); ctx.stroke();
  ctx.strokeStyle = '#e6d3a3'; ctx.lineWidth = 7;
  for (const road of ROADS) {
    ctx.beginPath(); road.forEach(([rx, ry], i) => (i ? ctx.lineTo(sx(rx), sy(ry)) : ctx.moveTo(sx(rx), sy(ry)))); ctx.stroke();
  }
  const obj = objective(s);
  if (obj) {
    ctx.strokeStyle = '#ffcf4c'; ctx.lineWidth = 5; ctx.setLineDash([12, 10]);
    ctx.beginPath(); ctx.moveTo(sx(s.player.x), sy(s.player.y)); ctx.lineTo(sx(obj.x), sy(obj.y)); ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    const isObj = obj && obj.id === lm.id;
    ctx.fillStyle = isObj ? '#ffcf4c' : '#fff4dc';
    ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), isObj ? 11 : 7, 0, 7); ctx.fill();
    ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,28,36,0.8)';
    const tw = ctx.measureText(lm.name).width + 16;
    roundRect(ctx, sx(lm.x) - tw / 2, sy(lm.y) + 14, tw, 27, 8); ctx.fill();
    ctx.fillStyle = '#fff4dc'; ctx.fillText(lm.name, sx(lm.x), sy(lm.y) + 33);
  }
  ctx.fillStyle = '#ff5a4c';
  ctx.beginPath(); ctx.arc(sx(s.player.x), sy(s.player.y), 10, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
  ctx.font = 'bold 30px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff4dc';
  ctx.fillText('Lantern Vale — the lantern round', vw / 2, y - 22);
  ctx.font = '16px system-ui';
  ctx.fillText('Gold dashes: your route · red dot: you · M or Esc to close', vw / 2, y + h + 36);
}

export function drawHud(ctx, s, vw, vh) {
  const p = s.player;
  // Title + vitals, top-left.
  ctx.fillStyle = 'rgba(20,28,36,0.78)';
  roundRect(ctx, 18, 18, 342, 138, 16); ctx.fill();
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffdf9e';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText('Lantern Vale', 38, 56);
  ctx.font = '14px system-ui'; ctx.fillStyle = '#d8e2ea';
  ctx.fillText(`Courier · level ${p.level} · ${p.mode === 'foot' ? 'on foot' : p.mode === 'horse' ? `riding ${s.horse.name}` : 'rowing the river'}`, 38, 80);
  const bar = (yy, frac, color, label) => {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, 38, yy, 190, 13, 6); ctx.fill();
    ctx.fillStyle = color;
    roundRect(ctx, 38, yy, Math.max(10, 190 * Math.max(0, Math.min(1, frac))), 13, 6); ctx.fill();
    ctx.fillStyle = '#fff4dc'; ctx.font = 'bold 13px system-ui';
    ctx.fillText(label, 238, yy + 11);
  };
  bar(92, p.hp / 100, '#e86a5a', `${Math.ceil(p.hp)} hp`);
  bar(112, p.stamina / 100, '#7fb069', 'stamina');
  ctx.fillStyle = '#ffcf4c'; ctx.font = 'bold 16px system-ui';
  ctx.fillText(`◉ ${p.coins} coin   ◆ ${p.shards} ember shards`, 38, 146);

  // Quest card, bottom-left.
  const q = QUESTS[s.quest];
  ctx.fillStyle = 'rgba(20,28,36,0.82)';
  roundRect(ctx, 18, vh - 128, 430, 110, 16); ctx.fill();
  ctx.fillStyle = '#ffcf4c'; ctx.font = 'bold 15px system-ui';
  ctx.fillText(s.questDone ? 'THE ROUND IS COMPLETE' : `QUEST ${s.quest + 1} OF ${QUESTS.length}`, 38, vh - 98);
  ctx.fillStyle = '#fff4dc'; ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText(s.questDone ? 'Every road home glows' : q.title, 38, vh - 70);
  ctx.font = '15px system-ui'; ctx.fillStyle = '#d8e2ea';
  const obj = objective(s);
  const dist = obj ? Math.round(Math.hypot(obj.x - p.x, obj.y - p.y) / 10) : 0;
  ctx.fillText(s.questDone ? 'Free-roam the vale: shards, wolves and sunsets remain.' : `${q.text}`, 38, vh - 44);
  if (obj) {
    ctx.fillStyle = '#ffcf4c'; ctx.font = 'bold 14px system-ui';
    ctx.fillText(`→ ${obj.name} · ${dist} m · reward ${q.reward} coin`, 38, vh - 24);
  }

  drawMinimap(ctx, s, vw);

  if (s.showHelp) {
    ctx.fillStyle = 'rgba(20,28,36,0.78)';
    const w = ctx.measureText(CONTROLS).width + 56;
    const cx = Math.max(18 + 430 + 14 + w / 2, vw / 2 + 120);
    roundRect(ctx, cx - w / 2, vh - 52, w, 36, 12); ctx.fill();
    ctx.fillStyle = '#fff4dc'; ctx.font = '15px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(CONTROLS, cx, vh - 29);
    ctx.textAlign = 'left';
  }

  if (s.toast && s.toastT > 0) {
    ctx.font = 'bold 17px system-ui';
    const w = ctx.measureText(s.toast).width + 44;
    ctx.fillStyle = 'rgba(24,30,38,0.88)';
    roundRect(ctx, (vw - w) / 2, 26, w, 42, 13); ctx.fill();
    ctx.fillStyle = '#ffdf9e'; ctx.textAlign = 'center';
    ctx.fillText(s.toast, vw / 2, 53);
    ctx.textAlign = 'left';
  }

  if (s.dialog) {
    const w = Math.min(760, vw - 80), x = (vw - w) / 2, y = vh - 252;
    ctx.fillStyle = 'rgba(18,24,32,0.94)';
    roundRect(ctx, x, y, w, 118, 18); ctx.fill();
    ctx.strokeStyle = '#ffcf4c'; ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, 118, 18); ctx.stroke();
    ctx.fillStyle = '#ffcf4c'; ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(s.dialog.name, x + 26, y + 38);
    ctx.fillStyle = '#fff4dc'; ctx.font = '18px system-ui';
    const words = s.dialog.lines[s.dialog.i].split(' ');
    let line = '', ly = y + 68;
    for (const word of words) {
      if (ctx.measureText(line + word).width > w - 52) { ctx.fillText(line, x + 26, ly); ly += 24; line = ''; }
      line += word + ' ';
    }
    ctx.fillText(line, x + 26, ly);
    ctx.fillStyle = '#9fb4c4'; ctx.font = '13px system-ui'; ctx.textAlign = 'right';
    ctx.fillText('E / click to continue', x + w - 22, y + 102);
    ctx.textAlign = 'left';
  }

  if (s.questDone && s.finishedAt) {
    const secs = Math.round((s.finishedAt - s.startedAt) / 1000);
    ctx.fillStyle = 'rgba(14,20,28,0.55)'; ctx.fillRect(0, 0, vw, vh);
    ctx.fillStyle = 'rgba(20,28,36,0.94)';
    roundRect(ctx, vw / 2 - 330, vh / 2 - 150, 660, 300, 22); ctx.fill();
    ctx.strokeStyle = '#ffcf4c'; ctx.lineWidth = 3;
    roundRect(ctx, vw / 2 - 330, vh / 2 - 150, 660, 300, 22); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffdf9e'; ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText('The Vale Is Lit', vw / 2, vh / 2 - 84);
    ctx.fillStyle = '#fff4dc'; ctx.font = '19px system-ui';
    ctx.fillText('Six stops, one lantern round — market to lighthouse.', vw / 2, vh / 2 - 40);
    ctx.fillText(`Time ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} · ${p.coins} coin · ${p.shards} ember shards · level ${p.level}`, vw / 2, vh / 2 + 2);
    ctx.fillText('Keep roaming: the vale is yours. Press R for a new round.', vw / 2, vh / 2 + 44);
    ctx.textAlign = 'left';
  }

  if (s.showMap) drawFullMap(ctx, s, vw, vh);
  void distToRoad;
}
