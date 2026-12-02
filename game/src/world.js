// The whole game state and its rules: the moth, the spores it eats, the embers it
// dodges, the waves that escalate, and the score that pays for risk. Everything here
// is pure simulation over a fixed step, so the live game and the staged screenshot
// scenes play by exactly the same rules.

import { EMBER, FIELD, LIVES, MOTH, POWERUP, SPORE, STEP, WAVE } from './config.js';
import { makeRandom, pick, range, rangeInt } from './random.js';
import { soundCollect, soundGameOver, soundGraze, soundHit, soundPowerup, soundWave } from './audio.js';

/** The three screens the game can show. */
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Event bits a step can report to the loop: a life lost ends the run. */
export const EVENT_OVER = 1;
export const EVENT_HIT = 2;
export const EVENT_GRAZE = 4;
export const EVENT_WAVE = 8;

const PATTERNS = ['rain', 'stream', 'fan', 'spiral'];

/** A fresh world: title screen, three lives, wave one, nothing spawned yet. */
export function createWorld(seed) {
  const rng = makeRandom(seed >>> 0);
  return {
    rng,
    seed: seed >>> 0,
    screen: SCREEN_TITLE,
    time: 0,
    score: 0,
    best: 0,
    lives: LIVES,
    wave: 1,
    waveTimer: 0,
    pattern: 'rain',
    patternTimer: 0,
    combo: 0,
    comboChain: 0,
    comboTimer: 0,
    spores: [],
    embers: [],
    powerups: [],
    particles: [],
    floaters: [],
    banner: null,
    bannerTimer: 0,
    shake: 0,
    slowUntil: 0,
    magnetUntil: 0,
    sporeTimer: 0.4,
    emberTimer: 1.2,
    powerupTimer: 14,
    collected: 0,
    grazed: 0,
    grazeChain: 0,
    motes: seedMotes(rng),
    moth: {
      x: FIELD.width / 2,
      y: FIELD.height - 130,
      vx: 0,
      vy: 0,
      radius: MOTH.radius,
      invulnerable: 0,
      shield: false,
      wing: 0,
      tilt: 0,
    },
  };
}

/** The slow background dust: eighty motes with a fixed drift each. */
function seedMotes(rng) {
  const motes = [];
  for (let i = 0; i < 80; i += 1) {
    motes.push({
      x: range(rng, 0, FIELD.width),
      y: range(rng, 0, FIELD.height),
      size: range(rng, 1, 3.2),
      speed: range(rng, 6, 22),
      twinkle: range(rng, 0, Math.PI * 2),
    });
  }
  return motes;
}

/** Start a run: clear the field, deal three lives, open wave one. */
export function resetWorld(world) {
  const keepBest = world.best;
  const keepSeed = world.seed;
  const fresh = createWorld(keepSeed);
  fresh.best = keepBest;
  Object.keys(fresh).forEach((key) => {
    world[key] = fresh[key];
  });
  world.screen = SCREEN_PLAY;
  world.banner = 'WAVE 1 — THE DRIFT BEGINS';
  world.bannerTimer = 2.2;
}

/** The combo multiplier: one per five spores in a streak, capped at eight. */
export function comboMultiplier(world) {
  return 1 + Math.min(Math.floor(world.comboChain / SPORE.comboStep), SPORE.maxCombo - 1);
}

/** Spawn one spore at a random x along the top, drifting down. */
function spawnSpore(world) {
  const kind = world.rng() < POWERUP.chance ? pick(world.rng, ['shield', 'magnet', 'slow']) : null;
  world.spores.push({
    x: range(world.rng, 30, FIELD.width - 30),
    y: -20,
    vy: SPORE.fallSpeed * range(world.rng, 0.8, 1.25),
    phase: range(world.rng, 0, Math.PI * 2),
    kind,
    radius: SPORE.radius,
  });
}

/** Spawn one ember above the field, following the wave's current pattern. */
function spawnEmber(world) {
  const speed = Math.min(
    EMBER.baseSpeed + (world.wave - 1) * EMBER.speedPerWave,
    EMBER.maxSpeed,
  ) * range(world.rng, 0.85, 1.15);
  const ember = {
    x: range(world.rng, 30, FIELD.width - 30),
    y: -24,
    vy: speed,
    vx: 0,
    phase: range(world.rng, 0, Math.PI * 2),
    spin: range(world.rng, -2.4, 2.4),
    angle: range(world.rng, 0, Math.PI * 2),
    radius: EMBER.radius * range(world.rng, 0.85, 1.25),
    grazed: false,
    active: true,
  };
  if (world.pattern === 'stream') {
    ember.x = world.moth.x + range(world.rng, -140, 140);
    ember.vy = speed * 1.15;
  } else if (world.pattern === 'fan') {
    ember.x = FIELD.width / 2 + range(world.rng, -320, 320);
    ember.vx = (ember.x - FIELD.width / 2) * 0.35;
  } else if (world.pattern === 'spiral') {
    ember.x = range(world.rng, 60, FIELD.width - 60);
    ember.vx = range(world.rng, -90, 90);
  }
  ember.x = Math.max(20, Math.min(FIELD.width - 20, ember.x));
  world.embers.push(ember);
}

/** A floating score popup that rises and fades where it was earned. */
function addFloater(world, x, y, text, colour) {
  world.floaters.push({ x, y, text, colour, life: 1.1 });
}

/** A burst of sparks at a point, in a colour, for hits and pickups. */
function burst(world, x, y, colour, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const velocity = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: range(world.rng, 0.35, 0.8),
      maxLife: 0.8,
      size: range(world.rng, 2, 4.5),
      colour,
    });
  }
}

/** Collect a spore: points times the combo, a longer streak, a brighter sound. */
function collectSpore(world, spore, audio) {
  world.collected += 1;
  world.comboChain += 1;
  world.comboTimer = SPORE.comboWindow;
  world.combo = comboMultiplier(world);
  const points = SPORE.basePoints * world.combo;
  world.score += points;
  addFloater(world, spore.x, spore.y, `+${points}`, '#ffe9a3');
  burst(world, spore.x, spore.y, '#ffb52e', 8, 120);
  if (spore.kind === 'shield') {
    world.moth.shield = true;
    addFloater(world, spore.x, spore.y - 24, 'WARD!', '#9be8ff');
    soundPowerup(audio);
  } else if (spore.kind === 'magnet') {
    world.magnetUntil = world.time + POWERUP.magnetSeconds;
    addFloater(world, spore.x, spore.y - 24, 'MAGNET!', '#c9a7ff');
    soundPowerup(audio);
  } else if (spore.kind === 'slow') {
    world.slowUntil = world.time + POWERUP.slowSeconds;
    addFloater(world, spore.x, spore.y - 24, 'SLOW TIME!', '#8affc1');
    soundPowerup(audio);
  } else {
    soundCollect(audio, world.combo);
  }
}

/** Lose a life (or the shield that saves it) and shake the field. */
function hitMoth(world, audio) {
  if (world.moth.shield) {
    world.moth.shield = false;
    world.moth.invulnerable = MOTH.invulnerableSeconds;
    world.shake = 10;
    burst(world, world.moth.x, world.moth.y, '#9be8ff', 22, 260);
    addFloater(world, world.moth.x, world.moth.y - 30, 'WARD HELD!', '#9be8ff');
    soundHit(audio);
    return EVENT_HIT;
  }
  world.lives -= 1;
  world.comboChain = 0;
  world.combo = 1;
  world.comboTimer = 0;
  world.grazeChain = 0;
  world.moth.invulnerable = MOTH.invulnerableSeconds;
  world.shake = 16;
  burst(world, world.moth.x, world.moth.y, '#ff5a2a', 26, 300);
  soundHit(audio);
  if (world.lives <= 0) {
    world.screen = SCREEN_OVER;
    world.best = Math.max(world.best, world.score);
    soundGameOver(audio);
    return EVENT_OVER;
  }
  return EVENT_HIT;
}

/** Move the moth: keys accelerate it, the mouse pulls it toward the cursor. */
function moveMoth(world, dt, direction) {
  const moth = world.moth;
  if (direction.mouse) {
    const dx = direction.x - moth.x;
    const dy = direction.y - moth.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 6) {
      const speed = Math.min(MOTH.maxSpeed, distance * 6);
      moth.vx = (dx / distance) * speed;
      moth.vy = (dy / distance) * speed;
    } else {
      moth.vx *= 1 - MOTH.drag * dt;
      moth.vy *= 1 - MOTH.drag * dt;
    }
  } else {
    moth.vx += direction.x * MOTH.accel * dt;
    moth.vy += direction.y * MOTH.accel * dt;
    const speed = Math.hypot(moth.vx, moth.vy);
    if (speed > MOTH.maxSpeed) {
      moth.vx = (moth.vx / speed) * MOTH.maxSpeed;
      moth.vy = (moth.vy / speed) * MOTH.maxSpeed;
    }
    if (direction.x === 0 && direction.y === 0) {
      moth.vx *= 1 - MOTH.drag * dt;
      moth.vy *= 1 - MOTH.drag * dt;
    }
  }
  moth.x = Math.max(moth.radius, Math.min(FIELD.width - moth.radius, moth.x + moth.vx * dt));
  moth.y = Math.max(moth.radius, Math.min(FIELD.height - moth.radius, moth.y + moth.vy * dt));
  moth.wing += dt * (10 + Math.hypot(moth.vx, moth.vy) / 60);
  moth.tilt = Math.max(-0.35, Math.min(0.35, moth.vx / 1400));
  if (moth.invulnerable > 0) moth.invulnerable -= dt;
}

/** Advance the world one fixed step; returns the events this step raised. */
export function stepWorld(world, dt, direction, audio) {
  let events = 0;
  if (world.screen !== SCREEN_PLAY) return events;
  world.time += dt;
  const slow = world.time < world.slowUntil ? POWERUP.slowFactor : 1;

  // The wave clock: every WAVE.lengthSeconds the sky gets busier.
  world.waveTimer += dt;
  if (world.waveTimer >= WAVE.lengthSeconds) {
    world.waveTimer = 0;
    world.wave += 1;
    world.pattern = PATTERNS[(world.wave - 1) % PATTERNS.length];
    world.patternTimer = 0;
    const bonus = WAVE.clearBonus * (world.wave - 1);
    world.score += bonus;
    world.banner = `WAVE ${world.wave} — ${world.pattern.toUpperCase()} FALLS`;
    world.bannerTimer = 2.2;
    addFloater(world, FIELD.width / 2, 190, `WAVE BONUS +${bonus}`, '#8affc1');
    soundWave(audio);
    events |= EVENT_WAVE;
  }

  // The combo clock: four seconds without a spore and the streak is gone.
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.comboChain = 0;
      world.combo = 1;
      world.grazeChain = 0;
    }
  }

  moveMoth(world, dt, direction);

  // Spawning: spores fall steadily, embers faster as the waves climb.
  world.sporeTimer -= dt;
  if (world.sporeTimer <= 0) {
    spawnSpore(world);
    world.sporeTimer = SPORE.spawnInterval * range(world.rng, 0.75, 1.25);
  }
  const emberInterval = Math.max(
    EMBER.minInterval,
    EMBER.spawnInterval * Math.pow(EMBER.intervalScale, world.wave - 1),
  );
  world.emberTimer -= dt;
  if (world.emberTimer <= 0) {
    spawnEmber(world);
    if (world.wave >= 3 && world.rng() < 0.3) spawnEmber(world);
    world.emberTimer = emberInterval * range(world.rng, 0.8, 1.2);
  }

  // Spores drift down and sway; the magnet pulls the near ones in.
  for (let i = world.spores.length - 1; i >= 0; i -= 1) {
    const spore = world.spores[i];
    spore.phase += dt * 2;
    spore.y += spore.vy * dt;
    spore.x += Math.sin(spore.phase) * SPORE.drift * dt;
    if (world.time < world.magnetUntil) {
      const dx = world.moth.x - spore.x;
      const dy = world.moth.y - spore.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 260 && distance > 1) {
        spore.x += (dx / distance) * 320 * dt;
        spore.y += (dy / distance) * 320 * dt;
      }
    }
    const dx = spore.x - world.moth.x;
    const dy = spore.y - world.moth.y;
    if (Math.hypot(dx, dy) < spore.radius + world.moth.radius + 6) {
      collectSpore(world, spore, audio);
      world.spores.splice(i, 1);
      continue;
    }
    if (spore.y > FIELD.height + 30) world.spores.splice(i, 1);
  }

  // Embers fall, weave, and punish contact — but a close shave pays.
  for (let i = world.embers.length - 1; i >= 0; i -= 1) {
    const ember = world.embers[i];
    ember.phase += dt * 2;
    ember.angle += ember.spin * dt;
    ember.y += ember.vy * slow * dt;
    ember.x += (ember.vx + Math.sin(ember.phase) * 34) * slow * dt;
    if (ember.x < 16 || ember.x > FIELD.width - 16) ember.vx = -ember.vx;
    const dx = ember.x - world.moth.x;
    const dy = ember.y - world.moth.y;
    const distance = Math.hypot(dx, dy);
    if (distance < ember.radius + world.moth.radius) {
      if (world.moth.invulnerable <= 0) {
        events |= hitMoth(world, audio);
        world.embers.splice(i, 1);
        if (events & EVENT_OVER) return events;
      }
      continue;
    }
    if (!ember.grazed && distance < EMBER.grazeRadius + world.moth.radius && ember.y > world.moth.y - 90) {
      ember.grazed = true;
      world.grazed += 1;
      world.grazeChain += 1;
      // A graze chain pays for nerve: each consecutive shave adds 10 points on top
      // of the combo-multiplied graze bonus, so threading embers beats hiding.
      const points = EMBER.grazePoints * world.combo + 10 * (world.grazeChain - 1);
      world.score += points;
      const chain = world.grazeChain > 1 ? ` x${world.grazeChain}` : '';
      addFloater(world, world.moth.x, world.moth.y - 34, `GRAZE +${points}${chain}`, '#ff8ab0');
      soundGraze(audio);
      events |= EVENT_GRAZE;
    }
    if (ember.y > FIELD.height + 40) world.embers.splice(i, 1);
  }

  // Particles and popups age out; the shake settles; the banner fades.
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const particle = world.particles[i];
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 60 * dt;
    particle.life -= dt;
    if (particle.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i -= 1) {
    const floater = world.floaters[i];
    floater.y -= 42 * dt;
    floater.life -= dt;
    if (floater.life <= 0) world.floaters.splice(i, 1);
  }
  for (const mote of world.motes) {
    mote.y += mote.speed * dt;
    mote.twinkle += dt * 2;
    if (mote.y > FIELD.height + 4) {
      mote.y = -4;
      mote.x = range(world.rng, 0, FIELD.width);
    }
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 40);
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  return events;
}

/** How many seconds of play remain before the combo streak expires. */
export function comboSecondsLeft(world) {
  return Math.max(0, world.comboTimer);
}
