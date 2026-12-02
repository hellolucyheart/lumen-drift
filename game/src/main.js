// The loop: a fixed-step simulation, a screen state machine, and the ?shot= scenes
// the screenshots were taken from. The game starts on the title screen; Enter, a
// click, or a tap starts it, R restarts instantly at any moment, P pauses.

import { FIELD, STEP } from './config.js';
import { attachInput, createInput, steer, takePress } from './input.js';
import { createAudio, toggleMute, unlockAudio } from './audio.js';
import { drawWorld, fitCanvas } from './render.js';
import { createWorld, resetWorld, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, stepWorld } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const context = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;

const input = createInput();
attachInput(input, canvas);
const audio = createAudio();

let world;
let paused = false;
let frozen = false;

if (shotName !== null) {
  // A staged scene: play the real rules forward, then hold the frame still.
  world = stageShot(shotName, seed);
  frozen = true;
  world.time += 0.001;
} else {
  world = createWorld((Date.now() % 2147483647) >>> 0);
}

function announce(text) {
  status.textContent = text;
}

/** Start a fresh run from the title or the game-over screen. */
function startRun() {
  resetWorld(world);
  paused = false;
  announce(`Wave 1. Score 0, ${world.lives} lives. Collect spores, dodge embers.`);
}

/** One fixed step of play, with the keys and the mouse read fresh. */
function playStep() {
  const scaleX = FIELD.width / canvas.getBoundingClientRect().width;
  const scaleY = FIELD.height / canvas.getBoundingClientRect().height;
  const direction = steer(input, scaleX, scaleY);
  const events = stepWorld(world, STEP, direction, audio);
  if (world.screen === SCREEN_OVER) {
    announce(`Game over. Final score ${world.score}. Press R to fly again.`);
  }
  return events;
}

let last = performance.now();
let accumulator = 0;

/** The frame loop: fixed steps for the rules, one draw per frame. */
function frame(now) {
  requestAnimationFrame(frame);
  const scale = fitCanvas(canvas);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (takePress(input, 'mute')) {
    const muted = toggleMute(audio);
    announce(muted ? 'Sound off.' : 'Sound on.');
  }
  if (input.mouse.clicked) {
    input.mouse.clicked = false;
    unlockAudio(audio);
    if (!frozen && world.screen !== SCREEN_PLAY) startRun();
  }
  if (takePress(input, 'confirm')) {
    unlockAudio(audio);
    if (!frozen && world.screen !== SCREEN_PLAY) startRun();
  }
  if (takePress(input, 'restart')) {
    unlockAudio(audio);
    if (!frozen) startRun();
  }
  if (takePress(input, 'pause')) {
    if (!frozen && world.screen === SCREEN_PLAY) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Resumed.');
    }
  }

  if (!frozen && !paused && world.screen === SCREEN_PLAY) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      playStep();
    }
  } else if (world.screen === SCREEN_TITLE || world.screen === SCREEN_OVER) {
    // The title and game-over screens still breathe: motes drift, banners blink.
    world.time += elapsed;
  }

  drawWorld(context, world, scale, paused, audio.muted);
}

// Announce the screen a reader lands on, then start.
if (world.screen === SCREEN_TITLE) announce('Lumen Drift. Press Enter or click to fly.');
if (world.screen === SCREEN_OVER) announce(`Game over. Final score ${world.score}.`);
if (world.screen === SCREEN_PLAY) announce('Lumen Drift. Collect spores, dodge embers.');
drawWorld(context, world, fitCanvas(canvas), false, audio.muted);
window.__shotReady = true;
requestAnimationFrame(frame);
