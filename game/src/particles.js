// Emberfall Tactics — particles. Hit sparks, death bursts, heal sparkles,
// level-up fountains, and ember trails: cheap canvas points with gravity and
// drag, spawned by combat events so every impact lands in several channels
// at once (flash, number, sound, shake, sparks).
import { BOARD_X, BOARD_Y, TILE } from './config.js';
const tilePx = (x) => BOARD_X + x * TILE + TILE / 2; const tilePy = (y) => BOARD_Y + y * TILE + TILE / 2;
export function spawnBurst(state, x, y, options = {}) {
  const {
    count = 12, colors = ['#ffd76a'], speed = 2.6, life = 0.55, size = 3.2, gravity = 3.2, up = 1.4, shape = 'spark',
  } = options;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2; const velocity = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y: y - 0.15, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity * 0.7 - up, t: life * (0.6 + Math.random() * 0.7), life,
      color: colors[i % colors.length], size: size * (0.6 + Math.random() * 0.9), gravity, shape,
    });
  }
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
}
export const hitSparks = (state, x, y, crit = false) => spawnBurst(state, x, y, {
  count: crit ? 26 : 13, colors: crit ? ['#ffe9a8', '#ffb03b', '#ffffff'] : ['#ffd76a', '#ff9a5c'],
  speed: crit ? 3.8 : 2.6, life: 0.5, size: crit ? 4 : 3,
});
export const deathBurst = (state, x, y, side) => spawnBurst(state, x, y, {
  count: 34, colors: side === 'enemy' ? ['#ff8a7a', '#c63b31', '#5a4a42', '#ffd76a'] : ['#9cc4ff', '#3f7fd9', '#f7ecd2'],
  speed: 3.4, life: 0.85, size: 4.2, up: 2.2,
});
export const healSparkles = (state, x, y) => spawnBurst(state, x, y + 0.3, {
  count: 18, colors: ['#7de89a', '#c8ffd8', '#f2c14e'], speed: 0.9, life: 0.9, size: 3.4, gravity: -1.6, up: 1.8, shape: 'cross',
});
export const levelUpFountain = (state, x, y) => spawnBurst(state, x, y + 0.35, {
  count: 42, colors: ['#f2c14e', '#ffe9a8', '#ffffff', '#ff8c3b'], speed: 1.7, life: 1.15, size: 4, gravity: 1.2, up: 3.6, shape: 'star',
});
export const statusPuff = (state, x, y, color) => spawnBurst(state, x, y, {
  count: 10, colors: [color], speed: 1.1, life: 0.7, size: 3.6, gravity: -0.8, up: 1.2, shape: 'circle',
});
export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.t -= dt; p.vy += p.gravity * dt; p.vx *= 1 - dt * 1.6; p.x += p.vx * dt; p.y += p.vy * dt;
  }
  state.particles = state.particles.filter((p) => p.t > 0);
}
export function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const px = tilePx(p.x), py = tilePy(p.y); ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, p.t / (p.life * 0.55))); ctx.fillStyle = p.color;
    if (p.shape === 'cross') {
      ctx.fillRect(px - p.size * 0.35, py - p.size, p.size * 0.7, p.size * 2); ctx.fillRect(px - p.size, py - p.size * 0.35, p.size * 2, p.size * 0.7);
    } else if (p.shape === 'star') {
      ctx.translate(px, py); ctx.rotate(p.x * 7 + p.y * 5); ctx.fillRect(-p.size, -p.size * 0.32, p.size * 2, p.size * 0.64);
      ctx.fillRect(-p.size * 0.32, -p.size, p.size * 0.64, p.size * 2);
    } else if (p.shape === 'circle') {
      ctx.beginPath(); ctx.arc(px, py, p.size * 0.8, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.translate(px, py); ctx.rotate(Math.atan2(p.vy, p.vx)); ctx.fillRect(-p.size, -p.size * 0.28, p.size * 2, p.size * 0.56);
    }
    ctx.restore();
  }
}

