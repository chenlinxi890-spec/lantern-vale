// Game state and rules: the courier, the quest chain, wolves, mounts.
// Movement and combat live here as pure updates; main.js feeds input in
// and render.js draws whatever this state says.

import { LANDMARKS, NPCS, QUESTS, landmarkById } from './config.js';
import { buildings, scatter, blocked, inWater, hash2 } from './world.js';

export function newGame() {
  const market = landmarkById('market');
  const state = {
    t: 0, clock: 0.32, // 0 dawn … 0.5 noon … 1 night, advances slowly
    player: {
      x: market.x - 40, y: market.y + 150, vx: 0, vy: 0, face: 1, moving: false,
      hp: 100, stamina: 100, coins: 0, shards: 0, level: 1, xp: 0,
      mode: 'foot', swing: 0, swingAngle: 0, hurtCd: 0, walkPhase: 0,
    },
    horse: { x: 1540, y: 880, face: 1, name: 'Bracken' }, // hitched by the farm road, clear of Bram
    boat: { x: 2300, y: 1700, angle: 0.6 },
    npcs: NPCS.map((n) => {
      const lm = landmarkById(n.at);
      return { ...n, x: lm.x + n.dx, y: lm.y + n.dy, homeX: lm.x + n.dx, homeY: lm.y + n.dy, phase: hash2(lm.x, lm.y) * 9 };
    }),
    wolves: Array.from({ length: 9 }, (_, i) => ({
      x: 2500 + hash2(i, 7) * 800, y: 600 + hash2(7, i) * 900,
      hp: 30, face: 1, biteCd: 0, phase: i * 1.7, dead: false,
    })),
    solids: buildings(),
    ...scatter(),
    quest: 0, questDone: false, talked: {},
    dialog: null, toast: null, toastT: 0, showMap: false, showHelp: true,
    startedAt: performance.now(), finishedAt: null,
  };
  return state;
}

export const objective = (s) => (s.questDone ? null : landmarkById(QUESTS[s.quest].at));

export function toast(s, text) { s.toast = text; s.toastT = 4.2; }

function gainXp(s, n) {
  const p = s.player;
  p.xp += n;
  while (p.xp >= p.level * 60) { p.xp -= p.level * 60; p.level++; p.hp = 100; toast(s, `Level ${p.level}! The vale feels smaller already.`); }
}

export function advanceQuest(s, sfx) {
  const q = QUESTS[s.quest];
  s.player.coins += q.reward;
  gainXp(s, 30);
  sfx.quest(); sfx.coin();
  if (s.quest === QUESTS.length - 1) {
    s.questDone = true;
    s.finishedAt = performance.now();
    sfx.bell();
    toast(s, 'The great lamp is lit. Every road home glows tonight.');
  } else {
    s.quest++;
    toast(s, `Quest complete (+${q.reward} coin). Next: ${QUESTS[s.quest].title}`);
  }
}

// E-key interaction: nearest of NPC talk, horse, boat, quest landmark.
export function interact(s, sfx) {
  const p = s.player;
  if (p.mode !== 'foot') {
    if (p.mode === 'boat' && inWater(p.x, p.y)) { toast(s, 'Row to a bank or harbour to step ashore.'); return; }
    p.mode = 'foot'; sfx.mount(); toast(s, 'You step down and stretch your legs.');
    return;
  }
  const npc = s.npcs.find((n) => Math.hypot(n.x - p.x, n.y - p.y) < 86);
  if (npc) {
    s.dialog = { name: npc.name, lines: npc.lines, i: 0 };
    sfx.talk();
    const q = QUESTS[s.quest];
    const here = LANDMARKS.find((l) => Math.hypot(l.x - p.x, l.y - p.y) < 300);
    if (!s.questDone && here && here.id === q.at && !s.talked[s.quest]) {
      s.talked[s.quest] = true;
      advanceQuest(s, sfx);
    }
    return;
  }
  if (Math.hypot(s.horse.x - p.x, s.horse.y - p.y) < 90) {
    p.mode = 'horse'; sfx.mount();
    toast(s, `You ride ${s.horse.name}. Roads fly by now. E to dismount.`);
    return;
  }
  if (Math.hypot(s.boat.x - p.x, s.boat.y - p.y) < 110) {
    p.mode = 'boat'; p.x = s.boat.x; p.y = s.boat.y; sfx.splash();
    toast(s, 'You push off. The river carries you faster than feet. E at a bank to land.');
    return;
  }
  const lm = LANDMARKS.find((l) => Math.hypot(l.x - p.x, l.y - p.y) < 190);
  if (lm) {
    if (!s.questDone && lm.id === QUESTS[s.quest].at && s.quest === QUESTS.length - 1) {
      advanceQuest(s, sfx);
    } else {
      toast(s, `${lm.name}. ${QUESTS[s.quest] && lm.id === QUESTS[s.quest].at ? 'Someone here is expecting you — look for a name.' : 'A fine place to catch your breath.'}`);
    }
    return;
  }
  toast(s, 'Nothing to do here but enjoy the view.');
}

export function update(s, input, dt, sfx) {
  s.t += dt;
  s.clock = Math.min(1, s.clock + dt / 900); // a slow day; dusk by the lighthouse
  if (s.toastT > 0) s.toastT -= dt;
  const p = s.player;
  p.hurtCd = Math.max(0, p.hurtCd - dt);
  p.swing = Math.max(0, p.swing - dt * 3.2);

  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mag = Math.hypot(mx, my) || 1;
  mx /= mag; my /= mag;
  const sprinting = input.sprint && p.stamina > 1 && p.mode === 'foot';
  const speed = p.mode === 'horse' ? 430 : p.mode === 'boat' ? 330 : sprinting ? 330 : 215;
  p.moving = !!(input.left || input.right || input.up || input.down);
  if (p.moving) {
    if (mx) p.face = mx > 0 ? 1 : -1;
    p.walkPhase += dt * (p.mode === 'foot' ? 11 : 7);
    const nx = p.x + mx * speed * dt, ny = p.y + my * speed * dt;
    const tryMove = (x, y) => {
      if (p.mode === 'boat') return inWater(x, y) || Math.hypot(x - s.boat.x, y - s.boat.y) < 4 ? (inWater(x, y)) : false;
      if (inWater(x, y)) return false;
      return !blocked(x, y, s.solids);
    };
    if (tryMove(nx, p.y)) p.x = nx;
    if (tryMove(p.x, ny)) p.y = ny;
    if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 26);
  }
  if (!sprinting) p.stamina = Math.min(100, p.stamina + dt * 16);
  if (p.mode === 'horse') { s.horse.x = p.x; s.horse.y = p.y + 6; s.horse.face = p.face; }
  if (p.mode === 'boat') { s.boat.x = p.x; s.boat.y = p.y; if (p.moving) s.boat.angle = Math.atan2(my, mx); }

  // Ember shards: the vale's loose change.
  for (const sh of s.shards) {
    if (!sh.taken && Math.hypot(sh.x - p.x, sh.y - p.y) < 42) {
      sh.taken = true; p.shards++; p.coins += 5; gainXp(s, 6); sfx.coin();
      toast(s, `Ember shard! +5 coin (${p.shards} found)`);
    }
  }

  // NPCs amble around their doorsteps.
  for (const n of s.npcs) {
    n.x = n.homeX + Math.sin(s.t * 0.24 + n.phase) * 46;
    n.y = n.homeY + Math.cos(s.t * 0.19 + n.phase) * 30;
  }

  // Wolves guard the pinewood; a sword swing settles arguments.
  for (const w of s.wolves) {
    if (w.dead) continue;
    w.biteCd = Math.max(0, w.biteCd - dt);
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    if (d < 340 && p.mode !== 'boat') {
      const sp = d > 54 ? 168 : 0;
      w.x += ((p.x - w.x) / (d || 1)) * sp * dt;
      w.y += ((p.y - w.y) / (d || 1)) * sp * dt;
      w.face = p.x > w.x ? 1 : -1;
      if (d < 58 && w.biteCd === 0 && p.hurtCd === 0) {
        w.biteCd = 1.1; p.hurtCd = 0.8; p.hp -= 9; sfx.hurt();
        toast(s, 'A wolf snaps at your heels! Click to swing your sword.');
        if (p.hp <= 0) {
          p.hp = 100; p.x = landmarkById('market').x; p.y = landmarkById('market').y + 150; p.mode = 'foot';
          toast(s, 'You wake in Ember Market, lantern still lit. The round goes on.');
        }
      }
    } else {
      w.x += Math.sin(s.t * 0.5 + w.phase) * 22 * dt;
      w.y += Math.cos(s.t * 0.4 + w.phase) * 22 * dt;
    }
  }
}

export function swingSword(s, angle, sfx) {
  const p = s.player;
  p.swing = 1; p.swingAngle = angle; p.face = Math.cos(angle) >= 0 ? 1 : -1;
  sfx.swing();
  for (const w of s.wolves) {
    if (w.dead) continue;
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    const a = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(a - angle); if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (d < 108 && diff < 1.15) {
      w.hp -= 16;
      w.x += Math.cos(a) * 34; w.y += Math.sin(a) * 34;
      if (w.hp <= 0) {
        w.dead = true; p.coins += 12; gainXp(s, 18); sfx.coin();
        toast(s, 'Wolf driven off! +12 coin. The pines are quieter.');
      }
    }
  }
}
