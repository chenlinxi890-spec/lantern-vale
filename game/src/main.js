// Lantern Vale entry point: canvas, keyboard + mouse input, the frame
// loop. The world, rules and painting live in world.js, state.js and
// render.js; this file only wires them to the browser.

import { newGame, update, interact, swingSword } from './state.js';
import { drawWorld, drawHud } from './render.js';
import { applyShot } from './shots.js';
import { wakeAudio, sfx } from './audio.js';
import { QUESTS } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

let state = newGame();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) applyShot(state, shot);

const input = { left: false, right: false, up: false, down: false, sprint: false };
const KEYMAP = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

function advanceDialog() {
  if (!state.dialog) return false;
  state.dialog.i++;
  if (state.dialog.i >= state.dialog.lines.length) state.dialog = null;
  else sfx.talk();
  return true;
}

addEventListener('keydown', (e) => {
  wakeAudio();
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'KeyE' && !e.repeat) { if (!advanceDialog()) interact(state, sfx); }
  if (e.code === 'KeyM' && !e.repeat) state.showMap = !state.showMap;
  if (e.code === 'KeyH' && !e.repeat) state.showHelp = !state.showHelp;
  if (e.code === 'Escape') { state.showMap = false; state.dialog = null; }
  if (e.code === 'KeyR' && state.questDone) { state = newGame(); }
});

addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
});

canvas.addEventListener('pointerdown', (e) => {
  wakeAudio();
  if (advanceDialog()) return;
  if (state.showMap) { state.showMap = false; return; }
  const angle = Math.atan2(e.clientY - innerHeight / 2, e.clientX - innerWidth / 2);
  swingSword(state, angle, sfx);
});

// Touch: drag to walk toward the finger, tap to swing.
let touchStart = null;
canvas.addEventListener('touchstart', (e) => { wakeAudio(); touchStart = e.touches[0]; }, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (!touchStart) return;
  const dx = e.touches[0].clientX - touchStart.clientX;
  const dy = e.touches[0].clientY - touchStart.clientY;
  input.left = dx < -18; input.right = dx > 18;
  input.up = dy < -18; input.down = dy > 18;
}, { passive: true });
canvas.addEventListener('touchend', () => {
  input.left = input.right = input.up = input.down = false;
  touchStart = null;
});

let last = performance.now();
let announced = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(state, input, dt, sfx);
  else state.t += dt; // screenshot poses still breathe: sails, water, markers
  drawWorld(ctx, state, innerWidth, innerHeight);
  drawHud(ctx, state, innerWidth, innerHeight);
  const line = state.questDone
    ? 'The lantern round is complete.'
    : `Quest ${state.quest + 1} of ${QUESTS.length}: ${QUESTS[state.quest].text}`;
  if (line !== announced) { announced = line; status.textContent = line; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
