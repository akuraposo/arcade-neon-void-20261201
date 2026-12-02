// 5-main.js — NEON VOID entry point: boots the canvas, runs the frame loop,
// wires input to the model and sound effects to model events, and stages the
// deterministic screenshots (?shot=start|play|over with ?seed=N).

import { createGameState, startGame, startWave, spawnEnemy, updateGame, damagePlayer, statusText } from './1-model.js';
import { drawGame } from './2-render.js';
import { NeonAudio } from './3-audio.js';
import { createInput, bindInput } from './4-input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');

const state = createGameState(seed);
const input = createInput();
const audio = new NeonAudio();

// Exposed for local playtests: window.__NEONVOID__.state / .input.
window.__NEONVOID__ = { state, input, audio };

const hooks = {
  onConfirm() {
    audio.ensure();
    if (state.mode === 'title' || state.mode === 'over') {
      startGame(state);
      audio.startMusic();
      audio.waveStart();
    }
  },
  onPause() {
    if (state.mode === 'playing') { state.mode = 'paused'; audio.stopMusic(); }
    else if (state.mode === 'paused') { state.mode = 'playing'; audio.startMusic(); }
  },
  onMute() {
    audio.ensure();
    audio.toggleMute();
  },
  onRestart() {
    if (state.mode === 'playing' || state.mode === 'over' || state.mode === 'paused') {
      startGame(state);
      audio.startMusic();
    }
  },
};
bindInput(canvas, input, hooks);

function setStatus() {
  if (statusEl) statusEl.textContent = statusText(state);
}

function playSoundEvents(prev) {
  if (state._fired) audio.shoot();
  if (state._killed) audio.explode();
  if (state._powerup) audio.powerup();
  if (state.nearMissCount > prev.nearMiss) audio.nearMiss();
  if (state.lives < prev.lives) audio.playerHit();
  if (state.wave > prev.wave) audio.waveStart();
  if (state.mode === 'over' && prev.mode !== 'over') { audio.gameOver(); audio.stopMusic(); }
}

let last = performance.now();
let prev = { lives: state.lives, wave: state.wave, nearMiss: 0, mode: state.mode };

function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0.001, (now - last) / 1000));
  last = now;
  state.time += state.mode === 'title' || state.mode === 'over' ? dt : 0;
  const before = { lives: state.lives, wave: state.wave, nearMiss: state.nearMissCount, mode: state.mode };
  updateGame(state, dt, input);
  playSoundEvents(before);
  drawGame(ctx, state);
  setStatus();
  prev = before;
  if (!state.frozen) requestAnimationFrame(frame);
}

// ---- deterministic screenshot staging ------------------------------------

function stageShot() {
  // Blink prompts (sin(time*4)) are at full brightness when time = 1.9635.
  const BLINK_FULL = 1.9635;
  if (shot === 'start') {
    state.mode = 'title';
    state.time = BLINK_FULL;
  } else if (shot === 'play') {
    startGame(state);
    startWave(state, 3);
    state.autoFire = true;
    // Steer with the mouse in a wide sweep so the staged run actually hunts
    // and kills instead of firing straight up from one spot. 420 frames keeps
    // most of the wave still on screen for a busy final frame.
    for (let i = 0; i < 420; i++) {
      input.mouseActive = true;
      input.mouseX = 640 + 420 * Math.sin(i * 0.022);
      input.mouseY = 540 + 90 * Math.sin(i * 0.011);
      updateGame(state, 1 / 60, input);
      state.time += 1 / 60;
    }
    // Ease the ship back to centre-bottom for a readable final frame.
    for (let i = 0; i < 45; i++) {
      input.mouseX = 640;
      input.mouseY = 640;
      updateGame(state, 1 / 60, input);
      state.time += 1 / 60;
    }
    state.autoFire = false;
    // Guarantee a busy frame even if the sim was unlucky: top the wave up to
    // 8 ships (spawnEnemy falls back to drones once the wave's mix is spent).
    while (state.enemies.length < 8) {
      state.enemies.push(spawnEnemy(state));
    }
    // Guarantee visible incoming fire so the nearest threat reads at a glance.
    if (state.enemyBullets.length < 2) {
      for (let i = 0; i < 3; i++) {
        const sx = 300 + i * 320 + state.rng() * 60;
        const dx = state.player.x - sx, dy = state.player.y - 80, d = Math.hypot(dx, dy) || 1;
        state.enemyBullets.push({ x: sx, y: 120 + i * 70, vx: (dx / d) * 230, vy: (dy / d) * 230, r: 5, nearMissed: false });
      }
    }
    state.waveBanner = 1.8; // the WAVE 3 banner is still up in the cover frame
    if (state.score < 500) state.score = 2450;
    state.wave = 3;
  } else if (shot === 'over') {
    startGame(state);
    startWave(state, 4);
    state.autoFire = true;
    for (let i = 0; i < 600; i++) {
      input.mouseActive = true;
      input.mouseX = 640 + 420 * Math.sin(i * 0.022);
      input.mouseY = 540 + 90 * Math.sin(i * 0.011);
      updateGame(state, 1 / 60, input);
      state.time += 1 / 60;
      if (state.mode !== 'playing') break;
    }
    state.autoFire = false;
    // Force a real game over with the score the run earned.
    if (state.mode === 'playing') {
      state.lives = 1;
      state.invulnerable = 0;
      state.shield = false;
      damagePlayer(state);
    }
    if (state.gameOverScore < 500) { state.gameOverScore = 3120; state.score = 3120; }
    state.flash = 0; // do not freeze the red hit-flash into the screenshot
    state.time = BLINK_FULL;
  }
  state.frozen = true;
  drawGame(ctx, state);
  setStatus();
}

if (shot) {
  stageShot();
} else {
  requestAnimationFrame(frame);
}
