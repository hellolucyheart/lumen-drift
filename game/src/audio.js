// Every sound is synthesized with WebAudio: short oscillator blips and filtered noise,
// no audio files. The context is created lazily on the first user gesture (browsers
// refuse audio before one), every call is guarded, and the staged screenshot scenes
// never touch it.

/** Fresh sound state; nothing plays until unlock() runs on a gesture. */
export function createAudio() {
  return { context: null, master: null, muted: false, pad: null };
}

/** Build the context and the quiet background pad; call from a key or pointer gesture. */
export function unlockAudio(audio) {
  if (audio.context !== null) {
    if (audio.context.state === 'suspended') audio.context.resume().catch(() => {});
    return;
  }
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    audio.context = new Context();
    audio.master = audio.context.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.context.destination);
    startPad(audio);
  } catch {
    audio.context = null;
  }
}

/** A slow two-note pad that breathes under the game; quiet enough to ignore. */
function startPad(audio) {
  try {
    const padGain = audio.context.createGain();
    padGain.gain.value = 0.035;
    padGain.connect(audio.master);
    const notes = [110, 164.81, 220];
    const oscillators = notes.map((frequency, index) => {
      const osc = audio.context.createOscillator();
      osc.type = index === 0 ? 'sine' : 'triangle';
      osc.frequency.value = frequency;
      osc.connect(padGain);
      osc.start();
      return osc;
    });
    const lfo = audio.context.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = audio.context.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(padGain.gain);
    lfo.start();
    audio.pad = oscillators;
  } catch {
    audio.pad = null;
  }
}

/** One short tone: a frequency that slides, with an envelope that fades out. */
function blip(audio, fromHz, toHz, seconds, type, volume) {
  if (audio.context === null || audio.muted) return;
  try {
    const now = audio.context.currentTime;
    const osc = audio.context.createOscillator();
    const gain = audio.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  } catch {
    // A sound that cannot play is never worth stopping the game for.
  }
}

/** A burst of filtered noise, for impacts and pickups. */
function noise(audio, seconds, volume, filterHz) {
  if (audio.context === null || audio.muted) return;
  try {
    const now = audio.context.currentTime;
    const length = Math.max(1, Math.floor(audio.context.sampleRate * seconds));
    const buffer = audio.context.createBuffer(1, length, audio.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = audio.context.createBufferSource();
    source.buffer = buffer;
    const filter = audio.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterHz;
    const gain = audio.context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    source.start(now);
  } catch {
    // See blip.
  }
}

/** A spore collected: the pitch climbs with the combo, so a hot streak sounds hot. */
export function soundCollect(audio, combo) {
  const base = 520 + Math.min(combo, 8) * 60;
  blip(audio, base, base * 1.5, 0.12, 'sine', 0.22);
}

/** A graze: a bright shimmer that says the risk paid off. */
export function soundGraze(audio) {
  blip(audio, 880, 1760, 0.16, 'triangle', 0.16);
  noise(audio, 0.08, 0.05, 6000);
}

/** A hit: a low thud plus a falling tone. */
export function soundHit(audio) {
  noise(audio, 0.22, 0.3, 900);
  blip(audio, 220, 55, 0.3, 'sawtooth', 0.2);
}

/** A power-up: a rising two-note chime. */
export function soundPowerup(audio) {
  blip(audio, 660, 660, 0.09, 'sine', 0.18);
  setTimeout(() => blip(audio, 990, 990, 0.14, 'sine', 0.18), 90);
}

/** A new wave: a soft bell that says the sky is about to get busier. */
export function soundWave(audio) {
  blip(audio, 392, 392, 0.25, 'triangle', 0.14);
  blip(audio, 587.33, 587.33, 0.3, 'triangle', 0.1);
}

/** Game over: a short descending line, then silence. */
export function soundGameOver(audio) {
  const notes = [392, 311.13, 233.08, 155.56];
  notes.forEach((frequency, index) => {
    setTimeout(() => blip(audio, frequency, frequency * 0.94, 0.32, 'triangle', 0.16), index * 170);
  });
}

/** Flip the mute; returns the new state for the HUD. */
export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
