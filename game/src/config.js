// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const MOTH = {
  radius: 16,
  accel: 2600,
  maxSpeed: 460,
  drag: 3.2,
  invulnerableSeconds: 1.6,
};

export const LIVES = 3;

export const SPORE = {
  radius: 11,
  basePoints: 10,
  fallSpeed: 55,
  drift: 26,
  spawnInterval: 0.85,
  comboWindow: 4,
  comboStep: 5,
  maxCombo: 8,
};

export const EMBER = {
  radius: 15,
  baseSpeed: 150,
  speedPerWave: 26,
  maxSpeed: 430,
  spawnInterval: 0.95,
  intervalScale: 0.9,
  minInterval: 0.22,
  grazeRadius: 46,
  grazePoints: 25,
};

export const WAVE = {
  /** Seconds of play before the next wave rolls in. */
  lengthSeconds: 25,
  clearBonus: 50,
};

export const POWERUP = {
  chance: 0.14,
  shieldSeconds: 0,
  magnetSeconds: 6,
  slowSeconds: 5,
  slowFactor: 0.45,
};

export const PALETTE = {
  skyTop: '#0b0b24',
  skyMid: '#141238',
  skyLow: '#241a4d',
  sporeCore: '#ffe9a3',
  sporeGlow: '#ffb52e',
  emberCore: '#ff5a2a',
  emberGlow: '#ff2e4d',
  mothBody: '#fff6d8',
  mothWing: '#ffd94d',
  mothGlow: '#ffe98a',
  hudText: '#f4f1ff',
  hudDim: '#9d97c9',
  danger: '#ff4d6d',
};
