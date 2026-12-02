// 1-model.js — NEON VOID game state: entities, waves, scoring, collisions.
// Pure model code: no DOM, no canvas, no audio. Everything the renderer draws
// and the input drives lives in the state object created by createGameState.

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const PLAYER_Y = 640;

// Deterministic RNG (mulberry32) so ?shot= play/over screenshots are reproducible.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGameState(seed) {
  const rng = makeRng(seed || 1);
  return {
    rng,
    mode: 'title', // title | playing | paused | over
    time: 0,
    score: 0,
    best: 0,
    lives: 3,
    wave: 0,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    nearMissCount: 0,
    shotsFired: 0,
    player: makePlayer(),
    bullets: [],       // player shots
    enemyBullets: [],
    enemies: [],
    particles: [],
    powerups: [],
    floaters: [],      // floating score popups
    stars: makeStars(rng),
    spawnQueue: 0,     // enemies left to spawn this wave
    spawnTimer: 0,
    waveBanner: 0,     // seconds left showing the wave banner
    waveClearBonus: 0,
    shake: 0,
    slowmo: 0,         // seconds of slow motion left
    spreadTimer: 0,    // seconds of triple shot left
    shield: false,
    invulnerable: 0,
    flash: 0,          // red hit flash
    frozen: false,     // screenshot staging: render once, do not advance
    autoFire: false,
    gameOverScore: 0,
    gameOverWave: 0,
  };
}

function makePlayer() {
  return {
    x: WORLD_W / 2, y: PLAYER_Y,
    vx: 0, vy: 0,
    width: 44, height: 34,
    speed: 460,
    fireCooldown: 0,
    alive: true,
    tilt: 0,
  };
}

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      z: 0.25 + rng() * 0.75, // depth: parallax speed + size
      tw: rng() * Math.PI * 2,
    });
  }
  return stars;
}

// ---- waves ---------------------------------------------------------------

// Wave composition: how many of each enemy type a wave fields.
export function waveComposition(wave) {
  const n = 6 + wave * 3;
  return {
    drone: Math.max(3, n - wave),
    weaver: wave >= 2 ? 2 + wave : 0,
    gunner: wave >= 3 ? 1 + Math.floor(wave / 2) : 0,
    dart: wave >= 4 ? Math.floor(wave / 2) : 0,
    brute: wave >= 5 ? Math.floor((wave - 3) / 2) : 0,
  };
}

export function startWave(state, wave) {
  state.wave = wave;
  const comp = waveComposition(wave);
  state.spawnQueue = comp.drone + comp.weaver + comp.gunner + comp.dart + comp.brute;
  state.spawnTimer = 0.15;
  state.waveBanner = 2.4;
  state.waveClearBonus = 0;
  // Keep the pending composition on the state so spawnEnemy can draw from it.
  state._comp = comp;
  // The first two ships are already on screen when the banner shows, so the
  // wave opens with action instead of an empty sky.
  state.enemies.push(spawnEnemy(state), spawnEnemy(state));
  state.spawnQueue -= 2;
}

function pickEnemyType(state) {
  const c = state._comp;
  const total = c.drone + c.weaver + c.gunner + c.dart + c.brute;
  if (total <= 0) return 'drone';
  let r = state.rng() * total;
  for (const t of ['drone', 'weaver', 'gunner', 'dart', 'brute']) {
    r -= c[t];
    if (r <= 0) { c[t]--; return t; }
  }
  c.drone--; return 'drone';
}

export function spawnEnemy(state) {
  const type = pickEnemyType(state);
  const wave = state.wave;
  const speedScale = 1 + (wave - 1) * 0.09;
  const base = { type, t: 0, seed: state.rng() * Math.PI * 2, fireTimer: 0.8 + state.rng() * 1.2 };
  switch (type) {
    case 'drone':
      return { ...base, x: 60 + state.rng() * (WORLD_W - 120), y: -30, hp: 1, r: 16,
        vx: 0, vy: (55 + state.rng() * 40) * speedScale, score: 100, color: '#ff2e88' };
    case 'weaver':
      return { ...base, x: 60 + state.rng() * (WORLD_W - 120), y: -30, hp: 1, r: 15,
        vx: 0, vy: (95 + state.rng() * 50) * speedScale, score: 150, color: '#ffb02e' };
    case 'gunner':
      return { ...base, x: 80 + state.rng() * (WORLD_W - 160), y: -30, hp: 2, r: 19,
        vx: 0, vy: (45 + state.rng() * 25) * speedScale, score: 250, color: '#b14dff' };
    case 'dart':
      return { ...base, x: state.rng() < 0.5 ? 40 : WORLD_W - 40, y: 60 + state.rng() * 120, hp: 1, r: 13,
        vx: 0, vy: (150 + state.rng() * 60) * speedScale, score: 200, color: '#ff3b30' };
    case 'brute':
      return { ...base, x: 120 + state.rng() * (WORLD_W - 240), y: -44, hp: 4 + Math.floor(wave / 4), r: 30,
        vx: 0, vy: (30 + state.rng() * 15) * speedScale, score: 500, color: '#2effd5' };
    default:
      return { ...base, x: WORLD_W / 2, y: -30, hp: 1, r: 16, vx: 0, vy: 60, score: 100, color: '#ff2e88' };
  }
}

// ---- scoring -------------------------------------------------------------

export function addScore(state, base, x, y, label) {
  const gained = Math.round(base * state.multiplier);
  state.score += gained;
  state.floaters.push({ x, y, text: `+${gained}`, label: label || '', life: 0.9, max: 0.9 });
  return gained;
}

export function registerKill(state, enemy) {
  state.kills++;
  state.combo++;
  state.comboTimer = 2.5;
  state.multiplier = 1 + Math.min(state.combo - 1, 12) * 0.1;
  addScore(state, enemy.score, enemy.x, enemy.y);
  burst(state, enemy.x, enemy.y, enemy.color, enemy.type === 'brute' ? 26 : 14);
  if (state.rng() < 0.12) dropPowerUp(state, enemy.x, enemy.y);
}

function dropPowerUp(state, x, y) {
  const roll = state.rng();
  const kind = roll < 0.4 ? 'spread' : roll < 0.7 ? 'shield' : 'slow';
  state.powerups.push({ kind, x, y, vy: 90, t: 0, r: 14 });
}

export function applyPowerUp(state, kind) {
  if (kind === 'spread') state.spreadTimer = 10;
  else if (kind === 'shield') state.shield = true;
  else if (kind === 'slow') state.slowmo = 4;
}

// ---- particles -----------------------------------------------------------

export function burst(state, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = state.rng() * Math.PI * 2;
    const sp = 60 + state.rng() * 260;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.4 + state.rng() * 0.5, max: 0.9, color,
      size: 2 + state.rng() * 3,
    });
  }
}

// ---- player actions ------------------------------------------------------

export function firePlayerBullet(state) {
  const p = state.player;
  if (state.spreadTimer > 0) {
    for (const ang of [-0.16, 0, 0.16]) {
      state.bullets.push({ x: p.x, y: p.y - 20, vx: Math.sin(ang) * 640, vy: -Math.cos(ang) * 640, r: 4 });
    }
  } else {
    state.bullets.push({ x: p.x, y: p.y - 20, vx: 0, vy: -640, r: 4 });
  }
  state.shotsFired++;
}

export function damagePlayer(state) {
  if (state.invulnerable > 0 || !state.player.alive) return false;
  if (state.shield) {
    state.shield = false;
    state.invulnerable = 1.2;
    burst(state, state.player.x, state.player.y, '#2effd5', 18);
    return true; // shield absorbed the hit
  }
  state.lives--;
  state.combo = 0;
  state.multiplier = 1;
  state.flash = 0.35;
  state.shake = 14;
  burst(state, state.player.x, state.player.y, '#ff5b4d', 30);
  if (state.lives <= 0) {
    state.player.alive = false;
    state.gameOverScore = state.score;
    state.gameOverWave = state.wave;
    state.best = Math.max(state.best, state.score);
    state.mode = 'over';
  } else {
    state.invulnerable = 2;
    state.player.x = WORLD_W / 2;
    state.player.y = PLAYER_Y;
  }
  return true;
}

// ---- per-frame update ----------------------------------------------------

export function updateGame(state, dt, input) {
  if (state.mode !== 'playing') return;
  const scaled = state.slowmo > 0 ? dt * 0.45 : dt;
  state.time += dt;
  if (state.slowmo > 0) state.slowmo -= dt;
  if (state.spreadTimer > 0) state.spreadTimer -= dt;
  if (state.invulnerable > 0) state.invulnerable -= dt;
  if (state.flash > 0) state.flash -= dt;
  if (state.waveBanner > 0) state.waveBanner -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) { state.combo = 0; state.multiplier = 1; }
  }

  updatePlayer(state, dt, input);
  updateSpawning(state, scaled);
  updateEnemies(state, scaled);
  updateBullets(state, scaled);
  updatePowerups(state, scaled);
  updateParticles(state, scaled);
  updateFloaters(state, scaled);
  updateStars(state, dt);

  // Wave cleared: nothing left to spawn and nothing alive.
  if (state.spawnQueue === 0 && state.enemies.length === 0 && state.player.alive) {
    const bonus = 250 * state.wave;
    state.score += bonus;
    state.waveClearBonus = bonus;
    startWave(state, state.wave + 1);
  }
}

function updatePlayer(state, dt, input) {
  const p = state.player;
  if (!p.alive) return;
  let ax = 0, ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (input.mouseActive) {
    // Mouse steers: ease toward the pointer, keyboard still wins when held.
    const dx = input.mouseX - p.x, dy = input.mouseY - p.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      p.x += dx * Math.min(1, dt * 10);
      p.y += dy * Math.min(1, dt * 10);
    }
  }
  if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    p.x += (ax / len) * p.speed * dt;
    p.y += (ay / len) * p.speed * dt;
    input.mouseActive = false; // keyboard takes over steering
  }
  p.x = Math.max(28, Math.min(WORLD_W - 28, p.x));
  p.y = Math.max(120, Math.min(WORLD_H - 30, p.y));
  p.tilt = ax !== 0 ? ax * 0.22 : (input.mouseActive ? Math.max(-0.25, Math.min(0.25, (input.mouseX - p.x) * 0.001)) : 0);

  p.fireCooldown -= dt;
  if ((input.fire || state.autoFire) && p.fireCooldown <= 0) {
    firePlayerBullet(state);
    p.fireCooldown = 0.13;
    state._fired = true;
  } else {
    state._fired = false;
  }
}

function updateSpawning(state, dt) {
  if (state.spawnQueue <= 0) return;
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    state.enemies.push(spawnEnemy(state));
    state.spawnQueue--;
    state.spawnTimer = Math.max(0.18, 0.75 - state.wave * 0.05);
  }
}

function updateEnemies(state, dt) {
  const p = state.player;
  for (const e of state.enemies) {
    e.t += dt;
    switch (e.type) {
      case 'drone':
        e.y += e.vy * dt;
        e.x += Math.sin(e.t * 1.6 + e.seed) * 34 * dt;
        break;
      case 'weaver':
        e.y += e.vy * dt;
        e.x += Math.sin(e.t * 3.2 + e.seed) * 150 * dt;
        break;
      case 'gunner': {
        e.y += e.vy * dt;
        if (e.y > 90 && e.y < 320) e.y += 0; // hover band: drift slowly
        if (e.y > 140) e.vy = Math.max(12, e.vy - 30 * dt);
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && p.alive && e.y < p.y - 60) {
          const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
          const sp = 210 + state.wave * 8;
          state.enemyBullets.push({ x: e.x, y: e.y + e.r, vx: (dx / d) * sp, vy: (dy / d) * sp, r: 5, nearMissed: false });
          e.fireTimer = 1.2 + state.rng() * 0.8;
        }
        break;
      }
      case 'dart': {
        // Kamikaze: home toward the player's x, then dive.
        const dx = p.x - e.x;
        e.x += Math.max(-160, Math.min(160, dx * 1.4)) * dt;
        e.y += e.vy * dt;
        break;
      }
      case 'brute':
        e.y += e.vy * dt;
        e.x += Math.sin(e.t * 0.9 + e.seed) * 22 * dt;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && p.alive && e.y > 40) {
          for (const ang of [-0.35, 0, 0.35]) {
            state.enemyBullets.push({ x: e.x, y: e.y + e.r, vx: Math.sin(ang) * 190, vy: Math.cos(ang) * 190, r: 5, nearMissed: false });
          }
          e.fireTimer = 2.4;
        }
        break;
      default:
        e.y += e.vy * dt;
    }
    // Enemy that slips past the bottom costs the player: it escapes and the
    // combo breaks — a clear, readable reason to keep the sky clear.
    if (e.y > WORLD_H + 50) {
      e.escaped = true;
      if (state.combo > 0) { state.combo = 0; state.multiplier = 1; }
    }
  }
  state.enemies = state.enemies.filter((e) => !e.escaped && e.y < WORLD_H + 60);
}

function updateBullets(state, dt) {
  const p = state.player;
  // Player bullets vs enemies.
  for (const b of state.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    for (const e of state.enemies) {
      if (e.hp > 0 && Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r + 2) {
        e.hp--;
        b.dead = true;
        burst(state, b.x, b.y, '#9df2ff', 4);
        if (e.hp <= 0) {
          e.dead = true;
          registerKill(state, e);
          state._killed = true;
        }
        break;
      }
    }
  }
  state.bullets = state.bullets.filter((b) => !b.dead && b.y > -20 && b.x > -20 && b.x < WORLD_W + 20);
  state.enemies = state.enemies.filter((e) => !e.dead);

  // Enemy bullets vs player + near-miss bonus (risk pays).
  for (const b of state.enemyBullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (p.alive) {
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < 20 + b.r) {
        b.dead = true;
        damagePlayer(state);
      } else if (!b.nearMissed && d < 52) {
        b.nearMissed = true;
        state.nearMissCount++;
        addScore(state, 25, p.x, p.y - 30, 'NEAR MISS');
      }
    }
  }
  state.enemyBullets = state.enemyBullets.filter((b) => !b.dead && b.y > -20 && b.y < WORLD_H + 20 && b.x > -20 && b.x < WORLD_W + 20);

  // Enemies ramming the player.
  if (p.alive) {
    for (const e of state.enemies) {
      if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + 16) {
        e.dead = true;
        registerKill(state, e);
        damagePlayer(state);
      }
    }
    state.enemies = state.enemies.filter((e) => !e.dead);
  }
}

function updatePowerups(state, dt) {
  const p = state.player;
  for (const u of state.powerups) {
    u.t += dt;
    u.y += u.vy * dt;
    if (p.alive && Math.hypot(u.x - p.x, u.y - p.y) < 34) {
      u.dead = true;
      applyPowerUp(state, u.kind);
      addScore(state, 50, u.x, u.y, u.kind.toUpperCase());
      state._powerup = u.kind;
    }
  }
  state.powerups = state.powerups.filter((u) => !u.dead && u.y < WORLD_H + 30);
}

function updateParticles(state, dt) {
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.98;
    pt.vy *= 0.98;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

function updateFloaters(state, dt) {
  for (const f of state.floaters) {
    f.life -= dt;
    f.y -= 42 * dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
}

function updateStars(state, dt) {
  for (const s of state.stars) {
    s.y += (18 + s.z * 46) * dt;
    s.tw += dt * 2;
    if (s.y > WORLD_H + 2) { s.y = -2; s.x = state.rng() * WORLD_W; }
  }
}

// ---- flow helpers --------------------------------------------------------

export function startGame(state) {
  // Keep the same RNG stream and the best score; reset everything else.
  const rng = state.rng;
  const best = state.best;
  Object.assign(state, createGameState(1), { rng, best });
  state.mode = 'playing';
  startWave(state, 1);
}

export function toTitle(state) {
  state.mode = 'title';
}

export function statusText(state) {
  if (state.mode === 'title') return 'NEON VOID title screen';
  if (state.mode === 'over') return `game over score ${state.gameOverScore} wave ${state.gameOverWave}`;
  return `playing wave ${state.wave} score ${state.score} lives ${state.lives} kills ${state.kills}`;
}
