// The screenshot scenes behind ?shot=title|play|graze|over. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (chase the nearest spore, keep clear of embers), so the frame is what a
// short game really looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { createWorld, EVENT_OVER, resetWorld, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, stepWorld } from './world.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 28;
const GRAZE_LIMIT_SECONDS = 120;
const OVER_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
const HORIZON_PLAY = 0.7;
const HORIZON_OVER = 0.22;
const MARGIN = 12;

/** Steer the moth toward a point, keeping the field's edges in mind. */
function steerToward(world, targetX, targetY) {
  const moth = world.moth;
  const dx = targetX - moth.x;
  const dy = targetY - moth.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 10) return { mouse: false, x: 0, y: 0 };
  return { mouse: false, x: dx / distance, y: dy / distance };
}

/** Seconds until the moth, moving in `direction`, meets an ember; Infinity when safe. */
function timeToHit(world, direction, horizon) {
  const moth = world.moth;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - moth.radius, Math.max(moth.radius, moth.x + direction.x * 460 * t));
    const y = Math.min(FIELD.height - moth.radius, Math.max(moth.radius, moth.y + direction.y * 460 * t));
    for (const ember of world.embers) {
      if (!ember.active) continue;
      const ey = ember.y + ember.vy * t;
      const ex = ember.x + ember.vx * t;
      if (Math.hypot(ex - x, ey - y) < ember.radius + moth.radius + MARGIN) return t;
    }
  }
  return Infinity;
}

/**
 * The autopilot: chase the nearest spore, but only along a way that stays clear of
 * embers for the horizon ahead; when every way is doomed, take the one hit last.
 */
function autopilot(world, horizon) {
  let spore = null;
  for (const candidate of world.spores) {
    if (spore === null || candidate.y > spore.y) spore = candidate;
  }
  const targetX = spore === null ? FIELD.width / 2 : spore.x;
  const targetY = spore === null ? FIELD.height / 2 : spore.y;
  const wanted = steerToward(world, targetX, targetY);
  const candidates = [wanted, { mouse: false, x: -1, y: 0 }, { mouse: false, x: 1, y: 0 }, { mouse: false, x: 0, y: -1 }, { mouse: false, x: 0, y: 1 }, { mouse: false, x: 0, y: 0 }];
  let best = wanted;
  let bestTime = timeToHit(world, wanted, horizon);
  for (const candidate of candidates) {
    const time = timeToHit(world, candidate, horizon);
    if (time > bestTime) {
      bestTime = time;
      best = candidate;
    }
  }
  return best;
}

/** A reckless pilot: the same autopilot with a blinkered horizon, so it gets caught. */
function recklessPilot(world) {
  return autopilot(world, HORIZON_OVER);
}

/**
 * Set `world` to the named scene (title, play, graze or over; any other name is title)
 * and return the screen to draw over it.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  const silent = { context: null, master: null, muted: true, pad: null };
  if (name === 'play' || name === 'graze' || name === 'over') {
    resetWorld(world);
  }
  if (name === 'title') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
      world.time += STEP;
      for (const mote of world.motes) {
        mote.y += mote.speed * STEP;
        mote.twinkle += STEP * 2;
        if (mote.y > FIELD.height + 4) mote.y = -4;
      }
    }
    // A few spores drift across the title so the moth has company.
    world.spores.push(
      { x: 300, y: 420, vy: 55, phase: 0.5, kind: null, radius: 11 },
      { x: 980, y: 380, vy: 55, phase: 2.1, kind: null, radius: 11 },
      { x: 700, y: 500, vy: 55, phase: 4.0, kind: 'shield', radius: 11 },
    );
    world.moth.x = FIELD.width / 2;
    world.moth.y = 560;
    world.screen = SCREEN_TITLE;
    return world;
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      stepWorld(world, STEP, autopilot(world, HORIZON_PLAY), silent);
      if (world.screen === SCREEN_OVER) break;
    }
    return world;
  }
  if (name === 'graze') {
    const startGrazes = world.grazed;
    for (let i = 0; i < GRAZE_LIMIT_SECONDS / STEP; i += 1) {
      stepWorld(world, STEP, autopilot(world, HORIZON_PLAY), silent);
      if (world.grazed > startGrazes && world.floaters.length > 0) break;
      if (world.screen === SCREEN_OVER) break;
    }
    // Keep the GRAZE popup on screen for the shot.
    for (const floater of world.floaters) floater.life = Math.max(floater.life, 0.9);
    return world;
  }
  // over: fly recklessly until the lives run out, as a hurried player would.
  for (let i = 0; i < OVER_LIMIT_SECONDS / STEP; i += 1) {
    const events = stepWorld(world, STEP, recklessPilot(world), silent);
    if (events & EVENT_OVER) break;
  }
  world.screen = SCREEN_OVER;
  return world;
}
