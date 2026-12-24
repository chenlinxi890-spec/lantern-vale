// Screenshot presets (?shot=cover|ride|harbour|map). Each one poses the
// real game — same world, same renderer — at a moment that shows the
// open world whole: village and quest, horseback route, river harbour
// at dusk, and the full map with the gold route across the vale.

import { landmarkById } from './config.js';

export function applyShot(s, name) {
  const p = s.player;
  s.showHelp = true;
  if (name === 'cover') {
    const m = landmarkById('market');
    p.x = m.x - 30; p.y = m.y + 170; p.coins = 25; p.shards = 2;
    s.clock = 0.34;
    s.toast = 'The lantern round begins in Ember Market.';
    s.toastT = 99;
  } else if (name === 'ride') {
    s.quest = 2; s.talked = { 0: true, 1: true };
    p.x = 1760; p.y = 620; p.mode = 'horse'; p.face = 1;
    s.horse.x = p.x; s.horse.y = p.y + 6; s.horse.face = 1;
    p.coins = 70; p.shards = 4; p.level = 2;
    s.clock = 0.42;
    s.toast = 'Riding Bracken up the windmill road.';
    s.toastT = 99;
  } else if (name === 'harbour') {
    s.quest = 5; s.talked = { 0: true, 1: true, 2: true, 3: true, 4: true };
    p.x = 2680; p.y = 1960; p.mode = 'boat'; p.face = 1;
    s.boat.x = p.x; s.boat.y = p.y; s.boat.angle = 0.72;
    p.coins = 140; p.shards = 7; p.level = 3;
    s.clock = 0.78;
    s.toast = 'Dusk on the river — the lighthouse is waiting.';
    s.toastT = 99;
  } else if (name === 'map') {
    s.quest = 3; s.talked = { 0: true, 1: true, 2: true };
    p.x = 2050; p.y = 620; p.coins = 95; p.shards = 5; p.level = 2;
    s.clock = 0.45;
    s.showMap = true;
  }
  return !!name;
}
