// Everything the eye sees, drawn on one canvas: the cavern sky, the drifting dust,
// the glowing spores, the jagged embers, the moth itself, and the HUD that always
// shows the score at the top, the lives in a corner and the wave number. Nothing is
// loaded from a file: every sprite is canvas paths and gradients.

import { FIELD, PALETTE } from './config.js';
import { comboMultiplier, comboSecondsLeft, SCREEN_OVER, SCREEN_TITLE } from './world.js';

/** Fit the 1280x720 field into the window, letterboxed, and return the scale. */
export function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const width = Math.round(FIELD.width * scale);
  const height = Math.round(FIELD.height * scale);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return scale;
}

/** Draw the whole frame for the world's current screen. */
export function drawWorld(context, world, scale, paused, muted) {
  context.save();
  context.scale(scale, scale);
  if (world.shake > 0) {
    context.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawSky(context, world);
  drawMotes(context, world);
  for (const spore of world.spores) drawSpore(context, spore);
  for (const ember of world.embers) drawEmber(context, ember);
  drawParticles(context, world);
  drawMoth(context, world);
  drawFloaters(context, world);
  drawHud(context, world, muted);
  if (world.bannerTimer > 0 && world.banner !== null) drawBanner(context, world);
  if (world.screen === SCREEN_TITLE) drawTitle(context, world);
  if (world.screen === SCREEN_OVER) drawGameOver(context, world);
  if (paused) drawPaused(context);
  context.restore();
}

/** The cavern sky: a deep gradient, a soft moon-glow, and a dark floor line. */
function drawSky(context, world) {
  const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
  gradient.addColorStop(0, PALETTE.skyTop);
  gradient.addColorStop(0.55, PALETTE.skyMid);
  gradient.addColorStop(1, PALETTE.skyLow);
  context.fillStyle = gradient;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  const glow = context.createRadialGradient(640, 130, 10, 640, 130, 420);
  glow.addColorStop(0, 'rgba(255, 233, 163, 0.16)');
  glow.addColorStop(1, 'rgba(255, 233, 163, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.fillStyle = 'rgba(6, 6, 18, 0.55)';
  context.fillRect(0, FIELD.height - 26, FIELD.width, 26);
  context.fillStyle = 'rgba(255, 217, 77, 0.25)';
  context.fillRect(0, FIELD.height - 28, FIELD.width, 2);
}

/** The dust motes drift down and twinkle, slow enough to read as depth. */
function drawMotes(context, world) {
  for (const mote of world.motes) {
    const alpha = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(mote.twinkle));
    context.fillStyle = `rgba(200, 190, 255, ${alpha.toFixed(3)})`;
    context.beginPath();
    context.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2);
    context.fill();
  }
}

/** A spore: a pulsing golden orb with a bright core; power-ups wear a ring and a letter. */
function drawSpore(context, spore) {
  const pulse = 1 + 0.14 * Math.sin(spore.phase * 2);
  const radius = spore.radius * pulse;
  const glow = context.createRadialGradient(spore.x, spore.y, 1, spore.x, spore.y, radius * 3);
  glow.addColorStop(0, 'rgba(255, 181, 46, 0.55)');
  glow.addColorStop(1, 'rgba(255, 181, 46, 0)');
  context.fillStyle = glow;
  context.beginPath();
  context.arc(spore.x, spore.y, radius * 3, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = PALETTE.sporeCore;
  context.beginPath();
  context.arc(spore.x, spore.y, radius * 0.62, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = PALETTE.sporeGlow;
  context.lineWidth = 2.5;
  context.beginPath();
  context.arc(spore.x, spore.y, radius, 0, Math.PI * 2);
  context.stroke();
  if (spore.kind !== null) {
    const colours = { shield: '#9be8ff', magnet: '#c9a7ff', slow: '#8affc1' };
    const letters = { shield: 'W', magnet: 'M', slow: 'S' };
    context.strokeStyle = colours[spore.kind];
    context.lineWidth = 2;
    context.beginPath();
    context.arc(spore.x, spore.y, radius + 7, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = colours[spore.kind];
    context.font = 'bold 13px Trebuchet MS, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(letters[spore.kind], spore.x, spore.y);
  }
}

/** An ember: a spinning jagged shard with a hot core and a red glow. */
function drawEmber(context, ember) {
  const glow = context.createRadialGradient(ember.x, ember.y, 1, ember.x, ember.y, ember.radius * 2.6);
  glow.addColorStop(0, 'rgba(255, 46, 77, 0.5)');
  glow.addColorStop(1, 'rgba(255, 46, 77, 0)');
  context.fillStyle = glow;
  context.beginPath();
  context.arc(ember.x, ember.y, ember.radius * 2.6, 0, Math.PI * 2);
  context.fill();
  context.save();
  context.translate(ember.x, ember.y);
  context.rotate(ember.angle);
  context.fillStyle = PALETTE.emberCore;
  context.beginPath();
  const points = 6;
  for (let i = 0; i < points * 2; i += 1) {
    const angle = (i / (points * 2)) * Math.PI * 2;
    const radius = i % 2 === 0 ? ember.radius : ember.radius * 0.55;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
  context.fill();
  context.fillStyle = '#ffd23e';
  context.beginPath();
  context.arc(0, 0, ember.radius * 0.32, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

/** The moth: two flapping wings, a glowing body, and a ward ring when shielded. */
function drawMoth(context, world) {
  const moth = world.moth;
  if (moth.invulnerable > 0 && Math.floor(moth.invulnerable * 14) % 2 === 0) return;
  context.save();
  context.translate(moth.x, moth.y);
  context.rotate(moth.tilt);
  const flap = Math.sin(moth.wing) * 0.55;
  const glow = context.createRadialGradient(0, 0, 2, 0, 0, 46);
  glow.addColorStop(0, 'rgba(255, 233, 138, 0.5)');
  glow.addColorStop(1, 'rgba(255, 233, 138, 0)');
  context.fillStyle = glow;
  context.beginPath();
  context.arc(0, 0, 46, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = PALETTE.mothWing;
  for (const side of [-1, 1]) {
    context.save();
    context.scale(side, 1);
    context.rotate(-0.5 - flap * 0.5);
    context.beginPath();
    context.ellipse(13, -6, 17, 9, 0.4, 0, Math.PI * 2);
    context.fill();
    context.rotate(0.35);
    context.beginPath();
    context.ellipse(11, 8, 13, 7, -0.3, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
  context.fillStyle = PALETTE.mothBody;
  context.beginPath();
  context.ellipse(0, 0, 6, 12, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = PALETTE.mothBody;
  context.lineWidth = 1.6;
  context.beginPath();
  context.moveTo(-3, -11);
  context.quadraticCurveTo(-12, -22, -16, -20);
  context.moveTo(3, -11);
  context.quadraticCurveTo(12, -22, 16, -20);
  context.stroke();
  if (moth.shield) {
    context.strokeStyle = 'rgba(155, 232, 255, 0.9)';
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(0, 0, 30, 0, Math.PI * 2);
    context.stroke();
  }
  context.restore();
}

/** Sparks: short fading streaks where things were collected or broken. */
function drawParticles(context, world) {
  for (const particle of world.particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    context.fillStyle = particle.colour;
    context.globalAlpha = alpha;
    context.beginPath();
    context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
}

/** Floating score popups: bold text that rises and fades. */
function drawFloaters(context, world) {
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (const floater of world.floaters) {
    const alpha = Math.max(0, Math.min(1, floater.life));
    context.globalAlpha = alpha;
    context.font = 'bold 20px Trebuchet MS, sans-serif';
    context.lineWidth = 4;
    context.strokeStyle = 'rgba(10, 10, 30, 0.85)';
    context.strokeText(floater.text, floater.x, floater.y);
    context.fillStyle = floater.colour;
    context.fillText(floater.text, floater.x, floater.y);
  }
  context.globalAlpha = 1;
}

/** The HUD: lives as moths top-left, the score big at the top, the wave top-right. */
function drawHud(context, world, muted) {
  context.save();
  context.fillStyle = 'rgba(8, 8, 24, 0.55)';
  context.fillRect(0, 0, FIELD.width, 64);
  context.textBaseline = 'middle';
  // Lives, top-left: one little moth per life left.
  for (let i = 0; i < world.lives; i += 1) {
    const x = 34 + i * 34;
    context.fillStyle = PALETTE.mothWing;
    context.beginPath();
    context.ellipse(x - 7, 30, 8, 5, -0.5, 0, Math.PI * 2);
    context.ellipse(x + 7, 30, 8, 5, 0.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.mothBody;
    context.beginPath();
    context.ellipse(x, 30, 3.5, 7, 0, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = PALETTE.hudDim;
  context.font = 'bold 12px Trebuchet MS, sans-serif';
  context.textAlign = 'left';
  context.fillText('LIVES', 20, 52);
  // Score, top-centre: the number the whole game is about.
  context.textAlign = 'center';
  context.fillStyle = PALETTE.hudDim;
  context.font = 'bold 13px Trebuchet MS, sans-serif';
  context.fillText('SCORE', FIELD.width / 2, 18);
  context.fillStyle = PALETTE.hudText;
  context.font = 'bold 34px Trebuchet MS, sans-serif';
  context.fillText(String(world.score), FIELD.width / 2, 42);
  // Combo, just under the score, only while a streak is alive.
  if (world.combo > 1) {
    context.fillStyle = '#ffb52e';
    context.font = 'bold 15px Trebuchet MS, sans-serif';
    context.fillText(`COMBO x${world.combo}  ·  ${comboSecondsLeft(world).toFixed(1)}s`, FIELD.width / 2, 62);
  }
  // Wave, top-right, with the pattern's name.
  context.textAlign = 'right';
  context.fillStyle = PALETTE.hudDim;
  context.font = 'bold 13px Trebuchet MS, sans-serif';
  context.fillText('WAVE', FIELD.width - 20, 18);
  context.fillStyle = PALETTE.hudText;
  context.font = 'bold 30px Trebuchet MS, sans-serif';
  context.fillText(String(world.wave), FIELD.width - 20, 40);
  context.fillStyle = PALETTE.hudDim;
  context.font = 'bold 12px Trebuchet MS, sans-serif';
  context.fillText(world.pattern.toUpperCase(), FIELD.width - 20, 56);
  // Active timers and mute, bottom corners, small and out of the way.
  context.textAlign = 'left';
  context.fillStyle = '#8affc1';
  context.font = 'bold 13px Trebuchet MS, sans-serif';
  let noteY = FIELD.height - 16;
  if (world.time < world.magnetUntil) {
    context.fillText(`MAGNET ${Math.ceil(world.magnetUntil - world.time)}s`, 16, noteY);
    noteY -= 18;
  }
  if (world.time < world.slowUntil) {
    context.fillText(`SLOW TIME ${Math.ceil(world.slowUntil - world.time)}s`, 16, noteY);
  }
  context.textAlign = 'right';
  context.fillStyle = PALETTE.hudDim;
  context.fillText(muted ? 'M — SOUND OFF' : 'M — SOUND ON', FIELD.width - 16, FIELD.height - 16);
  context.restore();
}

/** A wave banner across the middle of the field, fading with its timer. */
function drawBanner(context, world) {
  const alpha = Math.min(1, world.bannerTimer);
  context.save();
  context.globalAlpha = alpha;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = 'bold 34px Trebuchet MS, sans-serif';
  context.lineWidth = 6;
  context.strokeStyle = 'rgba(10, 10, 30, 0.9)';
  context.strokeText(world.banner, FIELD.width / 2, 150);
  context.fillStyle = '#ffe9a3';
  context.fillText(world.banner, FIELD.width / 2, 150);
  context.restore();
}

/** The title screen: the name, the one rule, the controls, and the call to start. */
function drawTitle(context, world) {
  context.save();
  context.fillStyle = 'rgba(8, 8, 24, 0.62)';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#ffe9a3';
  context.font = 'bold 84px Trebuchet MS, sans-serif';
  context.lineWidth = 8;
  context.strokeStyle = 'rgba(10, 10, 30, 0.9)';
  context.strokeText('LUMEN DRIFT', FIELD.width / 2, 200);
  context.fillText('LUMEN DRIFT', FIELD.width / 2, 200);
  context.fillStyle = PALETTE.hudText;
  context.font = 'bold 24px Trebuchet MS, sans-serif';
  context.fillText('A glow-moth arcade — eat the light, dodge the fire', FIELD.width / 2, 262);
  context.fillStyle = PALETTE.hudDim;
  context.font = '20px Trebuchet MS, sans-serif';
  context.fillText('Collect spores to build your combo · Graze an ember for bonus points', FIELD.width / 2, 316);
  context.fillText('A touch of fire costs a life — three lives, then the light fades', FIELD.width / 2, 346);
  context.fillStyle = PALETTE.hudText;
  context.font = 'bold 19px Trebuchet MS, sans-serif';
  context.fillText('Move:  WASD / Arrow keys / Mouse      Pause: P      Mute: M', FIELD.width / 2, 408);
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  context.globalAlpha = blink;
  context.fillStyle = '#ffb52e';
  context.font = 'bold 28px Trebuchet MS, sans-serif';
  context.fillText('PRESS ENTER OR CLICK TO FLY', FIELD.width / 2, 480);
  context.globalAlpha = 1;
  if (world.best > 0) {
    context.fillStyle = PALETTE.hudDim;
    context.font = 'bold 18px Trebuchet MS, sans-serif';
    context.fillText(`BEST  ${world.best}`, FIELD.width / 2, 528);
  }
  context.restore();
}

/** The game-over screen: the final score large, the run's numbers, restart at once. */
function drawGameOver(context, world) {
  context.save();
  context.fillStyle = 'rgba(8, 8, 24, 0.68)';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#ff8ab0';
  context.font = 'bold 64px Trebuchet MS, sans-serif';
  context.lineWidth = 7;
  context.strokeStyle = 'rgba(10, 10, 30, 0.9)';
  context.strokeText('THE LIGHT FADES', FIELD.width / 2, 190);
  context.fillText('THE LIGHT FADES', FIELD.width / 2, 190);
  context.fillStyle = PALETTE.hudDim;
  context.font = 'bold 16px Trebuchet MS, sans-serif';
  context.fillText('FINAL SCORE', FIELD.width / 2, 268);
  context.fillStyle = '#ffe9a3';
  context.font = 'bold 72px Trebuchet MS, sans-serif';
  context.fillText(String(world.score), FIELD.width / 2, 330);
  context.fillStyle = PALETTE.hudText;
  context.font = '22px Trebuchet MS, sans-serif';
  context.fillText(
    `Wave ${world.wave}  ·  ${world.collected} spores  ·  ${world.grazed} grazes  ·  Best ${world.best}`,
    FIELD.width / 2,
    408,
  );
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  context.globalAlpha = blink;
  context.fillStyle = '#ffb52e';
  context.font = 'bold 26px Trebuchet MS, sans-serif';
  context.fillText('PRESS R OR ENTER TO FLY AGAIN', FIELD.width / 2, 486);
  context.globalAlpha = 1;
  context.restore();
}

/** The pause veil: dim the field and say so, nothing more. */
function drawPaused(context) {
  context.save();
  context.fillStyle = 'rgba(8, 8, 24, 0.6)';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = PALETTE.hudText;
  context.font = 'bold 44px Trebuchet MS, sans-serif';
  context.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10);
  context.font = '20px Trebuchet MS, sans-serif';
  context.fillStyle = PALETTE.hudDim;
  context.fillText('Press P to keep flying', FIELD.width / 2, FIELD.height / 2 + 34);
  context.restore();
}
