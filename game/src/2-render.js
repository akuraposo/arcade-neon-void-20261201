// 2-render.js — NEON VOID drawing: every sprite is drawn in code (no image
// assets), neon glow on a deep-space gradient. The HUD is drawn on the canvas
// so it is visible in every screenshot: score top centre, lives top right,
// wave top left, plus combo, power-up timers and the game-over panel.

import { WORLD_W, WORLD_H } from './1-model.js';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

export function drawGame(ctx, state) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBackground(ctx, state);
  drawPowerUps(ctx, state);
  drawEnemies(ctx, state);
  drawBullets(ctx, state);
  drawPlayer(ctx, state);
  drawParticles(ctx, state);
  drawFloaters(ctx, state);
  ctx.restore();

  if (state.mode === 'playing' || state.mode === 'paused') {
    drawHud(ctx, state);
    if (state.waveBanner > 0) drawWaveBanner(ctx, state);
    if (state.mode === 'paused') drawPaused(ctx);
  } else if (state.mode === 'title') {
    drawHud(ctx, state);
    drawTitleScreen(ctx, state);
  } else if (state.mode === 'over') {
    drawHud(ctx, state);
    drawGameOverScreen(ctx, state);
  }
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 40, 40, ${Math.min(0.35, state.flash)})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }
}

// ---- background ----------------------------------------------------------

function drawBackground(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  g.addColorStop(0, '#070716');
  g.addColorStop(0.55, '#0a0a24');
  g.addColorStop(1, '#12082e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Two soft nebula blobs, drawn as radial gradients.
  drawNebula(ctx, 240, 170, 320, 'rgba(177, 77, 255, 0.16)');
  drawNebula(ctx, 1040, 480, 380, 'rgba(46, 255, 213, 0.10)');
  drawNebula(ctx, 640, 90, 260, 'rgba(255, 46, 136, 0.08)');

  // Parallax starfield.
  for (const s of state.stars) {
    const a = 0.35 + 0.55 * Math.abs(Math.sin(s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = s.z > 0.7 ? '#eaf6ff' : '#8fa8d8';
    const size = s.z > 0.7 ? 2.4 : 1.4;
    ctx.fillRect(s.x, s.y, size, size);
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// ---- entities ------------------------------------------------------------

function drawPlayer(ctx, state) {
  const p = state.player;
  if (!p.alive || state.mode === 'title') return;
  if (state.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0) return; // blink
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.tilt);
  ctx.shadowColor = '#2effd5';
  ctx.shadowBlur = 18;
  // Neon arrow-ship, drawn in code: hull, cockpit, twin wings, engine flame.
  ctx.fillStyle = '#0fd8c0';
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(9, 6);
  ctx.lineTo(22, 16);
  ctx.lineTo(8, 12);
  ctx.lineTo(0, 8);
  ctx.lineTo(-8, 12);
  ctx.lineTo(-22, 16);
  ctx.lineTo(-9, 6);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eafffb';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(4, 2);
  ctx.lineTo(-4, 2);
  ctx.closePath();
  ctx.fill();
  // Engine flame.
  const flame = 10 + Math.sin(state.time * 40) * 4;
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.moveTo(-5, 12);
  ctx.lineTo(0, 12 + flame);
  ctx.lineTo(5, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (state.shield) {
    ctx.save();
    ctx.strokeStyle = 'rgba(46, 255, 213, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#2effd5';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEnemies(ctx, state) {
  for (const e of state.enemies) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = e.color;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2;
    if (e.type === 'drone') {
      // Diamond scout.
      ctx.beginPath();
      ctx.moveTo(0, -16); ctx.lineTo(13, 0); ctx.lineTo(0, 16); ctx.lineTo(-13, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0a0a24';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'weaver') {
      // Spinning tri-blade.
      ctx.rotate(e.t * 2.4);
      for (let i = 0; i < 3; i++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(5, -15); ctx.lineTo(-5, -15); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'gunner') {
      // Hex gunboat with a visible barrel (the threat reads at a glance).
      hexPath(ctx, 0, 0, 19);
      ctx.fill();
      ctx.fillStyle = '#0a0a24';
      hexPath(ctx, 0, 0, 10);
      ctx.fill();
      ctx.fillStyle = e.color;
      ctx.fillRect(-2.5, 8, 5, 14);
    } else if (e.type === 'dart') {
      // Kamikaze dart, nose pointing down at the player.
      ctx.rotate(Math.PI);
      ctx.beginPath();
      ctx.moveTo(0, -18); ctx.lineTo(10, 8); ctx.lineTo(0, 3); ctx.lineTo(-10, 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, -6, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'brute') {
      // Big armoured hexagon, health pips around the rim.
      hexPath(ctx, 0, 0, 30);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      hexPath(ctx, 0, 0, 22);
      ctx.stroke();
      ctx.fillStyle = '#06231d';
      hexPath(ctx, 0, 0, 12);
      ctx.fill();
      const maxHp = 4 + Math.floor(state.wave / 4);
      for (let i = 0; i < maxHp; i++) {
        ctx.fillStyle = i < e.hp ? '#ffffff' : 'rgba(255,255,255,0.25)';
        ctx.beginPath(); ctx.arc(-18 + i * 9, -24, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
}

function hexPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawBullets(ctx, state) {
  // Player shots: bright cyan bolts.
  ctx.save();
  ctx.shadowColor = '#7df9ff';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#aefcff';
  for (const b of state.bullets) {
    ctx.fillRect(b.x - 2, b.y - 12, 4, 16);
  }
  ctx.restore();
  // Enemy shots: hot magenta orbs, easy to tell apart from yours.
  ctx.save();
  ctx.shadowColor = '#ff2e88';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#ff5da2';
  for (const b of state.enemyBullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r + 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5da2';
  }
  ctx.restore();
}

function drawPowerUps(ctx, state) {
  for (const u of state.powerups) {
    const bob = Math.sin(u.t * 5) * 3;
    ctx.save();
    ctx.translate(u.x, u.y + bob);
    ctx.shadowBlur = 16;
    if (u.kind === 'spread') { ctx.shadowColor = '#ffb02e'; ctx.fillStyle = '#ffb02e'; }
    else if (u.kind === 'shield') { ctx.shadowColor = '#2effd5'; ctx.fillStyle = '#2effd5'; }
    else { ctx.shadowColor = '#b14dff'; ctx.fillStyle = '#b14dff'; }
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a0a24';
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(u.kind === 'spread' ? '3x' : u.kind === 'shield' ? 'S' : 'Z', 0, 1);
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  ctx.save();
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.restore();
}

function drawFloaters(ctx, state) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.font = 'bold 17px ' + FONT;
    ctx.fillStyle = f.label === 'NEAR MISS' ? '#ffb02e' : '#eafffb';
    ctx.fillText(f.label ? `${f.text} ${f.label}` : f.text, f.x, f.y);
  }
  ctx.restore();
}

// ---- HUD -----------------------------------------------------------------

function drawHud(ctx, state) {
  // Top bar: WAVE left, SCORE centre, LIVES right — always on screen.
  ctx.save();
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(5, 5, 20, 0.55)';
  ctx.fillRect(0, 0, WORLD_W, 64);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#b14dff';
  ctx.font = 'bold 15px ' + FONT;
  ctx.fillText('WAVE', 28, 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px ' + FONT;
  ctx.fillText(String(Math.max(1, state.wave)), 28, 28);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#2effd5';
  ctx.font = 'bold 15px ' + FONT;
  ctx.fillText('SCORE', WORLD_W / 2, 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px ' + FONT;
  ctx.shadowColor = '#2effd5';
  ctx.shadowBlur = 12;
  ctx.fillText(String(state.score).padStart(6, '0'), WORLD_W / 2, 26);
  ctx.shadowBlur = 0;

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff2e88';
  ctx.font = 'bold 15px ' + FONT;
  ctx.fillText('LIVES', WORLD_W - 28, 12);
  // Lives as little ships, one per remaining life.
  for (let i = 0; i < Math.max(0, state.lives); i++) {
    drawLifeShip(ctx, WORLD_W - 44 - i * 34, 44);
  }
  if (state.mode === 'over') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '13px ' + FONT;
    ctx.fillText('0', WORLD_W - 28, 46);
  }
  ctx.restore();

  // Combo meter under the score.
  if (state.combo >= 2 && state.mode === 'playing') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb02e';
    ctx.font = 'bold 18px ' + FONT;
    ctx.shadowColor = '#ffb02e';
    ctx.shadowBlur = 8;
    ctx.fillText(`COMBO x${state.combo}  ·  x${state.multiplier.toFixed(1)} SCORE`, WORLD_W / 2, 70);
    ctx.restore();
  }

  // Active power-ups, bottom left.
  let py = WORLD_H - 30;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px ' + FONT;
  if (state.spreadTimer > 0) {
    ctx.fillStyle = '#ffb02e';
    ctx.fillText(`TRIPLE SHOT ${Math.ceil(state.spreadTimer)}s`, 24, py);
    py -= 24;
  }
  if (state.slowmo > 0) {
    ctx.fillStyle = '#b14dff';
    ctx.fillText(`SLOW-MO ${Math.ceil(state.slowmo)}s`, 24, py);
    py -= 24;
  }
  if (state.shield) {
    ctx.fillStyle = '#2effd5';
    ctx.fillText('SHIELD ACTIVE', 24, py);
  }
  ctx.restore();

  // Controls reminder, bottom right, small.
  ctx.save();
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '13px ' + FONT;
  ctx.fillText('ARROWS / WASD move · SPACE fire · P pause · M mute', WORLD_W - 24, WORLD_H - 28);
  ctx.restore();
}

function drawLifeShip(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#0fd8c0';
  ctx.shadowColor = '#2effd5';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(5, 5); ctx.lineTo(11, 9); ctx.lineTo(0, 6); ctx.lineTo(-11, 9); ctx.lineTo(-5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWaveBanner(ctx, state) {
  const a = Math.min(1, state.waveBanner);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px ' + FONT;
  ctx.shadowColor = '#b14dff';
  ctx.shadowBlur = 24;
  ctx.fillText(`WAVE ${state.wave}`, WORLD_W / 2, 250);
  ctx.font = 'bold 20px ' + FONT;
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffb02e';
  ctx.fillText(state.wave === 1 ? 'CLEAR THE SKY — GOOD LUCK, PILOT' : 'THEY COME FASTER NOW', WORLD_W / 2, 318);
  ctx.restore();
}

// ---- screens -------------------------------------------------------------

function drawTitleScreen(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 3, 12, 0.62)';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.textAlign = 'center';

  ctx.fillStyle = '#2effd5';
  ctx.font = 'bold 26px ' + FONT;
  ctx.shadowColor = '#2effd5';
  ctx.shadowBlur = 16;
  ctx.fillText('— A NEON ARCADE SHOOTER —', WORLD_W / 2, 118);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 96px ' + FONT;
  ctx.shadowColor = '#ff2e88';
  ctx.shadowBlur = 34;
  ctx.fillText('NEON VOID', WORLD_W / 2, 238);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 22px ' + FONT;
  ctx.fillText('SURVIVE THE WAVES · CHAIN KILLS FOR COMBO · GRAZE BULLETS FOR BONUS', WORLD_W / 2, 330);

  ctx.fillStyle = '#eafffb';
  ctx.font = '19px ' + FONT;
  ctx.fillText('ARROWS or WASD to fly  ·  SPACE or MOUSE to fire', WORLD_W / 2, 400);
  ctx.fillText('Grab 3x spread, shield and slow-mo power-ups. Near misses pay +25.', WORLD_W / 2, 432);
  ctx.fillText('Every wave is faster and denser than the last. How far can you fly?', WORLD_W / 2, 464);

  const blink = 0.55 + 0.45 * Math.sin(state.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px ' + FONT;
  ctx.fillText('PRESS ENTER OR CLICK TO START', WORLD_W / 2, 540);
  ctx.globalAlpha = 1;

  if (state.best > 0) {
    ctx.fillStyle = '#b14dff';
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillText(`BEST SCORE ${state.best}`, WORLD_W / 2, 590);
  }
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 3, 12, 0.6)';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px ' + FONT;
  ctx.fillText('PAUSED', WORLD_W / 2, 320);
  ctx.font = '20px ' + FONT;
  ctx.fillStyle = '#eafffb';
  ctx.fillText('Press P to resume', WORLD_W / 2, 380);
  ctx.restore();
}

function drawGameOverScreen(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 2, 8, 0.72)';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.textAlign = 'center';

  ctx.fillStyle = '#ff3b30';
  ctx.font = 'bold 72px ' + FONT;
  ctx.shadowColor = '#ff2e88';
  ctx.shadowBlur = 28;
  ctx.fillText('GAME OVER', WORLD_W / 2, 170);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#2effd5';
  ctx.font = 'bold 20px ' + FONT;
  ctx.fillText('FINAL SCORE', WORLD_W / 2, 268);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px ' + FONT;
  ctx.shadowColor = '#2effd5';
  ctx.shadowBlur = 18;
  ctx.fillText(String(state.gameOverScore).padStart(6, '0'), WORLD_W / 2, 344);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#eafffb';
  ctx.font = '22px ' + FONT;
  ctx.fillText(`You reached WAVE ${state.gameOverWave}  ·  ${state.kills} ships destroyed  ·  ${state.nearMissCount} near misses`, WORLD_W / 2, 432);

  if (state.gameOverScore >= state.best && state.gameOverScore > 0) {
    ctx.fillStyle = '#ffb02e';
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText('★ NEW BEST SCORE ★', WORLD_W / 2, 482);
  }

  const blink = 0.55 + 0.45 * Math.sin(state.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px ' + FONT;
  ctx.fillText('PRESS ENTER TO FLY AGAIN', WORLD_W / 2, 552);
  ctx.globalAlpha = 1;
  ctx.restore();
}
