// Emberfall Tactics — all drawing. Canvas 2D, no image assets: terrain, unit
// silhouettes, overlays, HUD panels, banners, and end screens are painted here.
// The range overlay is translucent so the board always stays readable beneath it.
import { VIEW_W, VIEW_H, COLS, ROWS, TILE, BOARD_X, BOARD_Y, PANEL_X, PANEL_W, PALETTE as PAL, DIFFICULTIES, tileHash } from './config.js';
import { TERRAIN, terrainKeyAt } from './terrain.js';
import { CLASSES, classOf, isAlive, isReady, effectiveMove } from './units.js';
import { ABILITIES, previewDamage, abilityAreaTiles } from './combat.js';
import { activeStatuses } from './status-effects.js';
import { displayClassName, xpForNextLevel, HERO_CLASSES } from './leveling.js';
import { drawParticles } from './particles.js';
import { MISSIONS } from './missions.js';
import { isMuted } from './audio.js';
const SERIF = 'Georgia, "Times New Roman", serif'; const SANS = 'system-ui, "Segoe UI", Roboto, sans-serif';
export const tileCenterX = (x) => BOARD_X + x * TILE + TILE / 2;
export const tileCenterY = (y) => BOARD_Y + y * TILE + TILE / 2;
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panelBox(ctx, x, y, w, h, fill = PAL.panel) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, x + 3, y + 4, w, h, 12); ctx.fill(); ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 12); ctx.fill(); ctx.strokeStyle = PAL.panelEdge; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}
function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(' '); let line = ''; let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight); lines += 1; if (lines >= maxLines) return lines; line = word;
    } else line = trial;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lineHeight); lines += 1; }
  return lines;
}
function drawButton(state, ctx, id, x, y, w, h, label, options = {}) {
  const disabled = options.disabled ?? false;
  const hovered = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.fillStyle = disabled ? '#4a4034' : options.primary ? (hovered ? '#ffa04d' : PAL.ember) : (hovered ? '#57452c' : '#3d2f1e');
  roundRect(ctx, x, y, w, h, 9); ctx.fill(); ctx.strokeStyle = disabled ? '#5c5040' : PAL.gold;
  ctx.lineWidth = hovered && !disabled ? 2.5 : 1.5; roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  ctx.fillStyle = disabled ? '#9a8a70' : options.primary ? '#2a1706' : PAL.textLight;
  ctx.font = `bold ${options.fontSize ?? 16}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  if (!disabled) state.uiButtons.push({ id, x, y, w, h });
}
function drawTree(ctx, cx, cy, s, shade) {
  ctx.fillStyle = '#5a4028'; ctx.fillRect(cx - 2 * s, cy + 6 * s, 4 * s, 7 * s); ctx.fillStyle = shade;
  for (let i = 0; i < 3; i++) {
    const w = (15 - i * 3.5) * s, top = cy - (16 - i * 7) * s; ctx.beginPath(); ctx.moveTo(cx - w / 2, top + 13 * s);
    ctx.lineTo(cx, top); ctx.lineTo(cx + w / 2, top + 13 * s); ctx.closePath(); ctx.fill();
  }
}
function drawTerrainTile(ctx, state, x, y) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE; const key = terrainKeyAt(state, x, y);
  const h = tileHash(x, y); const checker = (x + y) % 2 === 0;
  if (key === 'water' || key === 'bridge') {
    const wave = Math.sin(state.time * 2.2 + (x + y) * 1.3) * 2.5; const grad = ctx.createLinearGradient(px, py, px, py + TILE);
    grad.addColorStop(0, checker ? '#3580bd' : '#2e74ad'); grad.addColorStop(1, '#1f5484'); ctx.fillStyle = grad;
    ctx.fillRect(px, py, TILE, TILE); ctx.strokeStyle = 'rgba(200,235,255,0.65)'; ctx.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 13 + i * 19 + h * 5 + wave * (i % 2 ? 1 : -1); ctx.beginPath(); ctx.moveTo(px + 5, wy);
      ctx.quadraticCurveTo(px + 20, wy - 6, px + 34, wy); ctx.quadraticCurveTo(px + 47, wy + 6, px + 57, wy); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(px + 12 + h * 36, py + 18 + ((h * 41) % 30) + wave, 1.8, 0, Math.PI * 2); ctx.fill();
    if (key === 'bridge') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(px + 3, py + 13, TILE - 6, TILE - 18);
      ctx.fillStyle = '#8a6238'; ctx.fillRect(px + 3, py + 9, TILE - 6, TILE - 18);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#a1763f' : '#966e3a'; ctx.fillRect(px + 6 + i * 11, py + 11, 8, TILE - 22);
        ctx.strokeStyle = 'rgba(70,45,20,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(px + 6 + i * 11, py + 11, 8, TILE - 22);
      }
      ctx.fillStyle = '#5f4223';
      for (const postX of [px + 5, px + TILE - 9]) {
        ctx.fillRect(postX, py + 4, 5, 12); ctx.fillRect(postX, py + TILE - 16, 5, 12);
      }
      ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px + 7, py + 7); ctx.quadraticCurveTo(px + 31, py + 13, px + TILE - 7, py + 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + 7, py + TILE - 7); ctx.quadraticCurveTo(px + 31, py + TILE - 13, px + TILE - 7, py + TILE - 7); ctx.stroke();
    }
  } else if (key === 'forest') {
    ctx.fillStyle = checker ? '#4d753a' : '#456b34'; ctx.fillRect(px, py, TILE, TILE); ctx.fillStyle = 'rgba(30,55,25,0.35)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.ellipse(px + 8 + ((h * 71 + i * 23) % 48), py + 10 + ((h * 43 + i * 17) % 44), 6, 3, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    drawTree(ctx, px + 16 + h * 8, py + 34, 1.1, '#2a5024'); drawTree(ctx, px + 44 - h * 6, py + 40, 1.35, '#35652c');
    drawTree(ctx, px + 31, py + 20, 0.95, '#3f7a34'); ctx.fillStyle = 'rgba(255,240,180,0.35)';
    ctx.beginPath(); ctx.arc(px + 24 + h * 14, py + 14, 2, 0, Math.PI * 2); ctx.fill();
  } else if (key === 'hill') {
    ctx.fillStyle = checker ? '#aca261' : '#a09656'; ctx.fillRect(px, py, TILE, TILE); ctx.fillStyle = '#877c42';
    ctx.beginPath(); ctx.ellipse(px + 31, py + 46, 27, 15, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#b8ae6c';
    ctx.beginPath(); ctx.ellipse(px + 28, py + 43, 20, 12, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#c9bf7e';
    ctx.beginPath(); ctx.ellipse(px + 25, py + 39, 12, 7, 0, Math.PI, 0); ctx.fill(); ctx.strokeStyle = 'rgba(90,80,40,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 10, py + 50); ctx.lineTo(px + 31, py + 28); ctx.lineTo(px + 52, py + 50); ctx.stroke(); ctx.fillStyle = '#8d8570';
    for (const [rx, ry, rr] of [[14, 52, 4], [47, 54, 5], [40, 44, 3]]) {
      ctx.beginPath(); ctx.arc(px + rx, py + ry, rr, 0, Math.PI * 2); ctx.fill();
    }
  } else if (key === 'fort') {
    ctx.fillStyle = checker ? '#847a6a' : '#7a7060'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(px + 6, py + 20, TILE - 12, TILE - 20);
    ctx.fillStyle = '#9c917c'; ctx.fillRect(px + 6, py + 16, TILE - 12, TILE - 22);
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * 13.5, py + 6, 9, 13); ctx.strokeStyle = 'rgba(85,76,62,0.8)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(px + 6, py + 27 + i * 10); ctx.lineTo(px + TILE - 6, py + 27 + i * 10); ctx.stroke();
    }
    ctx.strokeStyle = '#554c3e'; ctx.lineWidth = 2; ctx.strokeRect(px + 6, py + 16, TILE - 12, TILE - 22);
    const flutter = Math.sin(state.time * 5 + x) * 2; ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(px + 31, py + 20); ctx.lineTo(px + 31, py + 2); ctx.stroke(); ctx.fillStyle = '#c63b31'; ctx.beginPath();
    ctx.moveTo(px + 31, py + 2); ctx.lineTo(px + 47, py + 6 + flutter); ctx.lineTo(px + 31, py + 12);
    ctx.closePath(); ctx.fill(); ctx.fillStyle = PAL.gold;
    ctx.beginPath(); ctx.arc(px + 37, py + 7 + flutter * 0.5, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#33291e'; ctx.beginPath(); ctx.moveTo(px + 24, py + TILE - 6); ctx.lineTo(px + 24, py + 40);
    ctx.quadraticCurveTo(px + 31, py + 33, px + 38, py + 40);
    ctx.lineTo(px + 38, py + TILE - 6); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffb03b';
    ctx.beginPath(); ctx.arc(px + 13, py + 24, 2.6 + Math.sin(state.time * 9 + y) * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + TILE - 13, py + 24, 2.6 + Math.cos(state.time * 9 + x) * 0.5, 0, Math.PI * 2); ctx.fill();
  } else if (key === 'swamp') {
    ctx.fillStyle = checker ? '#5a6e42' : '#52663c'; ctx.fillRect(px, py, TILE, TILE); ctx.fillStyle = '#3f5a4a';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.ellipse(px + 16 + ((h * 53 + i * 21) % 34), py + 18 + ((h * 37 + i * 19) % 32), 13, 6, 0.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#7a9a58'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const rx = px + 10 + ((h * 67 + i * 15) % 44), ry = py + 34 + ((h * 29 + i * 11) % 20);
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.quadraticCurveTo(rx - 3, ry - 12, rx - 6, ry - 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(rx + 4, ry); ctx.quadraticCurveTo(rx + 7, ry - 11, rx + 10, ry - 16); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(200,240,200,0.55)'; const bubble = (state.time * 0.7 + h) % 1;
    ctx.beginPath(); ctx.arc(px + 20 + h * 24, py + 40 - bubble * 8, 1.6 + bubble * 2, 0, Math.PI * 2); ctx.fill();
  } else if (key === 'ember') {
    ctx.fillStyle = checker ? '#4a3226' : '#42301f'; ctx.fillRect(px, py, TILE, TILE); ctx.fillStyle = '#2e2018';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.ellipse(px + 12 + ((h * 61 + i * 19) % 40), py + 14 + ((h * 47 + i * 23) % 38), 8, 4.5, 0.5, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 3; i++) {
      const fx = px + 15 + ((h * 73 + i * 21) % 34); const fy = py + 42 - ((h * 31 + i * 13) % 18);
      const flicker = Math.sin(state.time * 10 + i * 2.1 + x * 3 + y) * 2.4; ctx.fillStyle = 'rgba(255,110,30,0.85)';
      ctx.beginPath(); ctx.moveTo(fx - 6, fy); ctx.quadraticCurveTo(fx + flicker, fy - 17, fx + 2, fy - 21);
      ctx.quadraticCurveTo(fx + 7, fy - 9, fx + 6, fy); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.moveTo(fx - 3, fy); ctx.quadraticCurveTo(fx + flicker * 0.6, fy - 10, fx + 1, fy - 12);
      ctx.quadraticCurveTo(fx + 4, fy - 5, fx + 3, fy); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,140,50,0.8)'; ctx.lineWidth = 1.6; ctx.beginPath();
    ctx.moveTo(px + 8, py + 52); ctx.lineTo(px + 24, py + 44); ctx.lineTo(px + 38, py + 50); ctx.lineTo(px + 54, py + 42); ctx.stroke();
  } else if (key === 'gate') {
    ctx.fillStyle = checker ? '#6e6250' : '#655a48'; ctx.fillRect(px, py, TILE, TILE); const pulse = 0.55 + Math.sin(state.time * 3.4) * 0.25;
    const glow = ctx.createRadialGradient(px + 31, py + 31, 4, px + 31, py + 31, 34);
    glow.addColorStop(0, `rgba(255,190,80,${pulse})`); glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow; ctx.fillRect(px, py, TILE, TILE); ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(px + 31, py + 32, 19, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = 'rgba(255,233,168,0.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(px + 31, py + 32, 13, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 + state.time * 0.5; ctx.fillStyle = PAL.gold; ctx.beginPath();
      ctx.arc(px + 31 + Math.cos(angle) * 19, py + 32 + Math.sin(angle) * 19, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff3d0'; ctx.beginPath(); ctx.moveTo(px + 31, py + 14); ctx.quadraticCurveTo(px + 40, py + 30, px + 35, py + 42);
    ctx.quadraticCurveTo(px + 31, py + 47, px + 27, py + 42);
    ctx.quadraticCurveTo(px + 22, py + 30, px + 31, py + 14); ctx.fill(); ctx.fillStyle = '#8a6238';
    ctx.fillRect(px + 4, py + 8, 7, TILE - 16); ctx.fillRect(px + TILE - 11, py + 8, 7, TILE - 16); ctx.fillRect(px + 4, py + 6, TILE - 8, 7);
  } else {
    ctx.fillStyle = checker ? '#82ab55' : '#78a24d'; ctx.fillRect(px, py, TILE, TILE); ctx.fillStyle = 'rgba(255,255,220,0.10)';
    ctx.beginPath(); ctx.ellipse(px + 18 + h * 26, py + 16 + h * 20, 15, 7, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(50,80,35,0.16)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath(); ctx.ellipse(px + 7 + ((h * 83 + i * 19) % 50), py + 8 + ((h * 59 + i * 23) % 48), 4.5, 2.2, 0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(55,85,38,0.6)'; ctx.lineWidth = 1.7;
    for (let i = 0; i < 4; i++) {
      const gx = px + 9 + ((h * 37 + i * 17) % 44), gy = py + 16 + ((h * 53 + i * 19) % 38); ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8); ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 7, gy - 9); ctx.stroke();
    }
    if (h > 0.62) {
      ctx.fillStyle = h > 0.85 ? '#ffd7e8' : '#fff3b0';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(px + 12 + ((h * 97 + i * 23) % 40), py + 14 + ((h * 71 + i * 17) % 36), 2.1, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.strokeStyle = 'rgba(30,40,20,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}
function drawStar(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5; const rad = i % 2 === 0 ? r : r * 0.45;
    const sx = cx + Math.cos(angle) * rad, sy = cy + Math.sin(angle) * rad; if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  ctx.closePath(); ctx.fill();
}
export function drawUnitFigure(ctx, unit, cx, cy, scale = 1) {
  const def = classOf(unit); const s = scale; ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.ellipse(0, 21, 20, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = unit.side === 'player' ? 'rgba(38,92,190,0.88)' : 'rgba(150,38,30,0.88)';
  ctx.beginPath(); ctx.ellipse(0, 20, 19, 6.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? '#bcd8ff' : '#ffc4b8'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(0, 20, 19, 6.2, 0, 0, Math.PI * 2); ctx.stroke();
  const body = def.color, dark = def.dark; const skin = unit.side === 'player' ? '#f2c99a' : '#c99a76';
  const head = (hy = -13, r = 7) => {
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, hy, r, 0, Math.PI * 2); ctx.fill(); };
  const robe = (topW, botW, topY, botY) => {
    ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(-topW, topY); ctx.lineTo(topW, topY);
    ctx.lineTo(botW, botY); ctx.lineTo(-botW, botY); ctx.closePath(); ctx.fill(); ctx.fillStyle = dark; ctx.fillRect(-botW, botY - 4, botW * 2, 4); };
  switch (unit.classKey) {
    case 'knight': {
      robe(10, 13, -6, 19); head(-13);
      ctx.fillStyle = '#c8d2dc'; // helmet + plume
      ctx.beginPath(); ctx.arc(0, -15, 8, Math.PI, 0); ctx.fill(); ctx.fillRect(-8, -15, 16, 4);
      ctx.fillStyle = PAL.ember; ctx.beginPath(); ctx.ellipse(0, -24, 4, 7, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dfe7ee'; // great shield
      roundRect(ctx, -19, -4, 15, 22, 4); ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; roundRect(ctx, -19, -4, 15, 22, 4); ctx.stroke();
      ctx.fillStyle = PAL.ember;
      ctx.beginPath(); ctx.moveTo(-11.5, 0); ctx.lineTo(-6, 6); ctx.lineTo(-11.5, 14); ctx.lineTo(-17, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 3.4; // sword
      ctx.beginPath(); ctx.moveTo(12, 6); ctx.lineTo(20, -12); ctx.stroke(); break;
    }
    case 'archer': {
      robe(8, 11, -6, 19); head(-12);
      ctx.fillStyle = dark; // hood
      ctx.beginPath(); ctx.moveTo(-9, -8); ctx.quadraticCurveTo(0, -26, 10, -16); ctx.quadraticCurveTo(4, -10, 8, -6); ctx.lineTo(-9, -6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.4; // bow
      ctx.beginPath(); ctx.arc(13, 2, 15, -1.25, 1.25); ctx.stroke(); ctx.strokeStyle = '#f0e6cc'; ctx.lineWidth = 1.4; ctx.beginPath();
      ctx.moveTo(13 + 15 * Math.cos(-1.25), 2 + 15 * Math.sin(-1.25)); ctx.lineTo(13 + 15 * Math.cos(1.25), 2 + 15 * Math.sin(1.25)); ctx.stroke();
      ctx.fillStyle = '#8a6238'; // quiver
      ctx.save(); ctx.rotate(0.5); ctx.fillRect(-13, -12, 6, 15); ctx.restore(); break;
    }
    case 'mage': case 'warlock': {
      robe(8, 15, -6, 20); head(-11);
      ctx.fillStyle = dark; // tall pointed hat
      ctx.beginPath(); ctx.moveTo(-11, -14); ctx.lineTo(3, -34); ctx.lineTo(9, -13); ctx.closePath(); ctx.fill(); ctx.fillRect(-13, -15, 25, 4);
      if (unit.classKey === 'warlock') { // horns
        ctx.strokeStyle = '#d8c9a8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, -16); ctx.quadraticCurveTo(-16, -22, -15, -29); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(8, -16); ctx.quadraticCurveTo(16, -22, 15, -29); ctx.stroke();
      }
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3; // staff
      ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(17, -16); ctx.stroke(); ctx.fillStyle = unit.classKey === 'mage' ? '#ffb03b' : '#b07fe8';
      ctx.beginPath(); ctx.arc(17.5, -19, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(15.5, -21, 2, 0, Math.PI * 2); ctx.fill(); break;
    }
    case 'cleric': {
      robe(9, 14, -6, 20); head(-13);
      ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2.6; // halo
      ctx.beginPath(); ctx.ellipse(0, -23, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = PAL.emberDeep; // cross on robe
      ctx.fillRect(-2.4, -2, 4.8, 15); ctx.fillRect(-6.5, 2.5, 13, 4.4);
      ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 3; // mace
      ctx.beginPath(); ctx.moveTo(13, 10); ctx.lineTo(18, -4); ctx.stroke(); ctx.fillStyle = '#c8d2dc';
      ctx.beginPath(); ctx.arc(18.5, -7, 5, 0, Math.PI * 2); ctx.fill(); break;
    }
    case 'cavalry': {
      ctx.fillStyle = '#8a5a38'; // horse body
      ctx.beginPath(); ctx.ellipse(0, 9, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); // neck + head
      ctx.moveTo(12, 4); ctx.lineTo(24, -10); ctx.lineTo(30, -6); ctx.lineTo(19, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5f3d22'; // mane + tail
      ctx.beginPath(); ctx.moveTo(14, 2); ctx.lineTo(24, -12); ctx.lineTo(20, 4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-19, 4); ctx.quadraticCurveTo(-27, 12, -24, 21); ctx.lineTo(-18, 14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6e472a'; ctx.lineWidth = 4.4; // legs
      for (const lx of [-13, -7, 9, 15]) { ctx.beginPath(); ctx.moveTo(lx, 15); ctx.lineTo(lx + (lx > 0 ? 2 : -2), 24); ctx.stroke(); }
      ctx.fillStyle = body; // saddle blanket + rider
      ctx.fillRect(-9, 0, 17, 9); robe(8, 10, -18, 2); head(-24, 6.8); ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(0, -26, 7.4, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 3; // lance
      ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(26, -22); ctx.stroke(); ctx.fillStyle = PAL.ember;
      ctx.beginPath(); ctx.moveTo(19, -17); ctx.lineTo(26, -22); ctx.lineTo(24, -13); ctx.closePath(); ctx.fill(); break;
    }
    case 'raider': {
      robe(10, 12, -6, 19); head(-13);
      ctx.fillStyle = dark; // spiked cap
      ctx.beginPath(); ctx.arc(0, -15, 8.5, Math.PI, 0); ctx.fill();
      for (const sx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(sx - 2.4, -21); ctx.lineTo(sx, -28); ctx.lineTo(sx + 2.4, -21); ctx.closePath(); ctx.fill(); }
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.4; // axe
      ctx.beginPath(); ctx.moveTo(11, 12); ctx.lineTo(18, -10); ctx.stroke(); ctx.fillStyle = '#c8d2dc';
      ctx.beginPath(); ctx.moveTo(17, -14); ctx.quadraticCurveTo(28, -10, 26, 1); ctx.quadraticCurveTo(20, -4, 16, -3); ctx.closePath(); ctx.fill();
      break;
    }
    case 'crossbow': {
      robe(9, 12, -6, 19); head(-13);
      ctx.fillStyle = dark; // flat cap
      ctx.fillRect(-9, -19, 18, 5);
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.6; // crossbow
      ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(24, -2); ctx.stroke();
      ctx.beginPath(); ctx.arc(20, -1, 11, -1.5, 1.5); ctx.stroke(); ctx.strokeStyle = '#f0e6cc'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(20, -12); ctx.lineTo(20, 10); ctx.stroke(); break;
    }
    case 'brute': case 'warlord': {
      const big = unit.classKey === 'warlord' ? 1.18 : 1.08; ctx.scale(big, big);
      if (unit.classKey === 'warlord') { // cape
        ctx.fillStyle = '#6e1f1a';
        ctx.beginPath(); ctx.moveTo(-13, -8); ctx.lineTo(13, -8); ctx.lineTo(19, 21); ctx.lineTo(-19, 21); ctx.closePath(); ctx.fill();
      }
      robe(14, 16, -7, 19);
      ctx.fillStyle = dark; // huge pauldrons
      ctx.beginPath(); ctx.arc(-15, -6, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(15, -6, 8.5, 0, Math.PI * 2); ctx.fill(); head(-14, 7.6);
      if (unit.classKey === 'warlord') { // horned crown
        ctx.fillStyle = PAL.gold; ctx.fillRect(-8, -24, 16, 6);
        for (const sx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(sx - 2.6, -24); ctx.lineTo(sx, -31); ctx.lineTo(sx + 2.6, -24); ctx.closePath(); ctx.fill(); }
        ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-8, -20); ctx.quadraticCurveTo(-18, -24, -17, -33); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(8, -20); ctx.quadraticCurveTo(18, -24, 17, -33); ctx.stroke();
      } else {
        ctx.fillStyle = '#2e2622'; ctx.beginPath(); ctx.arc(0, -16, 8.6, Math.PI, 0); ctx.fill();
      }
      ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 4.6; // maul
      ctx.beginPath(); ctx.moveTo(16, 14); ctx.lineTo(24, -12); ctx.stroke(); ctx.fillStyle = '#8d949c';
      roundRect(ctx, 16, -22, 15, 12, 3); ctx.fill(); break;
    }
    case 'acolyte': {
      robe(9, 14, -6, 20); head(-12);
      ctx.fillStyle = dark; // deep hood
      ctx.beginPath(); ctx.moveTo(-11, -4); ctx.quadraticCurveTo(-12, -24, 0, -26);
      ctx.quadraticCurveTo(12, -24, 11, -4); ctx.quadraticCurveTo(0, -10, -11, -4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a8e063'; // glowing mend cross
      ctx.fillRect(-2, 0, 4, 13); ctx.fillRect(-6, 4, 12, 4);
      ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 3; // crooked staff
      ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(16, -14); ctx.quadraticCurveTo(16, -20, 11, -20); ctx.stroke();
      ctx.fillStyle = '#a8e063'; ctx.beginPath(); ctx.arc(11, -20, 3.6, 0, Math.PI * 2); ctx.fill(); break;
    }
    case 'pilgrim': {
      robe(8, 13, -6, 20); head(-13);
      ctx.fillStyle = '#c9a86a'; // wide travelling hat
      ctx.beginPath(); ctx.ellipse(0, -17, 13, 3.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(0, -18, 7, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ffb03b'; // the ember lantern she carries
      ctx.beginPath(); ctx.arc(15, 2, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 2.4; ctx.strokeRect(10, -4, 10, 12);
      ctx.beginPath(); ctx.moveTo(15, -4); ctx.lineTo(11, -12); ctx.stroke();
      ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 3; // walking staff
      ctx.beginPath(); ctx.moveTo(-13, 19); ctx.lineTo(-11, -10); ctx.stroke();
      ctx.fillStyle = '#b25f14'; // satchel
      roundRect(ctx, -15, 4, 9, 10, 2); ctx.fill(); break;
    }
    default:
      robe(9, 12, -6, 19); head(-13);
  }
  ctx.restore();
}
function drawUnitOnBoard(ctx, state, unit) {
  const cx = BOARD_X + (unit.px + (unit.lungeX ?? 0)) * TILE + TILE / 2; const cy = BOARD_Y + (unit.py + (unit.lungeY ?? 0)) * TILE + TILE / 2 + 3;
  const acted = unit.side === 'player' && state.phase === 'player' && unit.acted; ctx.save(); if (acted) ctx.globalAlpha = 0.55;
  if (unit.flash > 0) {
    ctx.fillStyle = `rgba(255,90,60,${unit.flash * 0.5})`; ctx.beginPath(); ctx.arc(cx, cy, 29, 0, Math.PI * 2); ctx.fill();
  }
  drawUnitFigure(ctx, unit, cx, cy, 1.02); ctx.restore(); const bw = 50, bx = cx - bw / 2, by = cy - 42; ctx.fillStyle = 'rgba(12,10,7,0.85)';
  roundRect(ctx, bx - 1.5, by - 1.5, bw + 3, 11, 5); ctx.fill(); const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#58c96a' : frac > 0.25 ? '#f2b13b' : '#e04a3a';
  if (frac > 0) { roundRect(ctx, bx, by, Math.max(7, bw * frac), 8, 4); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.font = `bold 10px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(`${unit.hp}`, cx, by + 7.5); ctx.textAlign = 'left';
  ctx.fillStyle = unit.side === 'player' ? '#2456a8' : '#8c2b22'; ctx.beginPath(); ctx.arc(cx + 22, cy + 21, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f7ecd2'; ctx.lineWidth = 1.7; ctx.stroke(); ctx.fillStyle = '#fff';
  ctx.font = `bold 11.5px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(classOf(unit).letter, cx + 22, cy + 25.5);
  if (unit.side === 'player' && unit.classKey !== 'pilgrim') {
    ctx.fillStyle = '#8a5a18'; roundRect(ctx, cx - 31, cy + 13, 27, 15, 7); ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 1.4; roundRect(ctx, cx - 31, cy + 13, 27, 15, 7); ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 10px ${SANS}`; ctx.fillText(`Lv${unit.level}`, cx - 17.5, cy + 24);
  }
  ctx.textAlign = 'left'; const statuses = activeStatuses(unit);
  if (statuses.length > 0) {
    const chipW = 34; let chipX = cx - (statuses.length * chipW) / 2;
    for (const status of statuses) {
      ctx.fillStyle = status.color; roundRect(ctx, chipX + 1, by + 11, chipW - 2, 14, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(20,12,6,0.8)'; ctx.lineWidth = 1.2;
      roundRect(ctx, chipX + 1, by + 11, chipW - 2, 14, 7); ctx.stroke(); ctx.fillStyle = '#1c1710';
      ctx.font = `bold 9.5px ${SANS}`; ctx.textAlign = 'center';
      ctx.fillText(`${status.label} ${status.turns}`, chipX + chipW / 2, by + 21.5); chipX += chipW;
    }
    ctx.textAlign = 'left';
  }
  if (unit.statuses?.stun > 0) {
    ctx.fillStyle = PAL.gold;
    for (let i = 0; i < 3; i++) {
      const angle = state.time * 2.4 + (i * Math.PI * 2) / 3; drawStar(ctx, cx + Math.cos(angle) * 16, cy - 32 + Math.sin(angle) * 4, 5);
    }
  }
  if (unit.side === 'enemy' && unit.intent && state.phase === 'player') {
    ctx.font = `bold 11px ${SANS}`; const label = unit.intent.label; const tagW = ctx.measureText(label).width + 14;
    const tagX = Math.max(BOARD_X + 2, Math.min(cx - tagW / 2, BOARD_X + COLS * TILE - tagW - 2)); const tagY = by - 19 - (statuses.length > 0 ? 0 : 0);
    ctx.fillStyle = unit.intent.lethal ? 'rgba(160,20,14,0.95)'
      : unit.intent.kind === 'heal' ? 'rgba(38,110,58,0.92)'
      : unit.intent.kind === 'attack' ? 'rgba(120,32,24,0.92)' : 'rgba(52,42,30,0.88)'; roundRect(ctx, tagX, tagY, tagW, 16, 8); ctx.fill();
    ctx.strokeStyle = unit.intent.lethal ? '#ffd76a' : 'rgba(247,236,210,0.7)'; ctx.lineWidth = 1.3;
    roundRect(ctx, tagX, tagY, tagW, 16, 8); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText(label, tagX + tagW / 2, tagY + 12); ctx.textAlign = 'left';
  }
  if (acted) {
    ctx.fillStyle = 'rgba(240,240,240,0.95)'; ctx.font = `bold 12.5px ${SANS}`; ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(20,12,6,0.85)'; ctx.lineWidth = 3.5; ctx.strokeText('✓ done', cx, cy + 37);
    ctx.fillText('✓ done', cx, cy + 37); ctx.textAlign = 'left';
  }
}
function drawTopBar(state, ctx) {
  ctx.fillStyle = 'rgba(24,18,12,0.92)'; ctx.fillRect(0, 0, VIEW_W, 84); ctx.fillStyle = PAL.emberDeep; ctx.fillRect(0, 82, VIEW_W, 3);
  ctx.fillStyle = PAL.ember; ctx.beginPath(); ctx.moveTo(38, 18); ctx.quadraticCurveTo(52, 40, 44, 58);
  ctx.quadraticCurveTo(38, 66, 30, 58); ctx.quadraticCurveTo(24, 42, 38, 18); ctx.fill();
  ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.moveTo(38, 36); ctx.quadraticCurveTo(45, 48, 40, 58);
  ctx.quadraticCurveTo(35, 61, 32, 55); ctx.quadraticCurveTo(30, 46, 38, 36); ctx.fill();
  ctx.fillStyle = PAL.textLight; ctx.font = `bold 27px ${SERIF}`; ctx.fillText('EMBERFALL TACTICS', 62, 40);
  ctx.fillStyle = PAL.textDim; ctx.font = `13px ${SANS}`;
  ctx.fillText('Turn-based tactics · 5 heroes · 6 missions · status, levels & intent tags', 63, 62);
  const mission = state.mission; ctx.textAlign = 'center'; ctx.fillStyle = PAL.gold;
  ctx.font = `bold 17px ${SERIF}`; ctx.fillText(mission.name, 700, 34);
  const phaseLabel = state.phase === 'player' ? 'PLAYER PHASE'
    : state.phase === 'enemy' ? 'ENEMY PHASE'
    : state.phase === 'victory' ? 'VICTORY' : state.phase === 'defeat' ? 'DEFEAT'
    : state.phase === 'campaign' ? 'CAMPAIGN MAP' : 'TITLE';
  ctx.fillStyle = state.phase === 'player' ? '#2c6e3e' : state.phase === 'enemy' ? '#8c2b22' : '#57452c';
  roundRect(ctx, 596, 44, 208, 30, 15); ctx.fill(); ctx.strokeStyle = PAL.gold; ctx.lineWidth = 1.6;
  roundRect(ctx, 596, 44, 208, 30, 15); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = `bold 16px ${SANS}`;
  ctx.fillText(`Turn ${state.turn} · ${phaseLabel}`, 700, 65); ctx.textAlign = 'left';
  ctx.fillStyle = PAL.textLight; ctx.font = `bold 16px ${SANS}`; ctx.fillText(`Score ${state.score}`, 1010, 36);
  ctx.fillStyle = PAL.textDim; ctx.font = `13px ${SANS}`; const foes = state.units.filter((u) => u.side === 'enemy' && isAlive(u)).length;
  const heroes = state.units.filter((u) => u.side === 'player' && u.classKey !== 'pilgrim' && isAlive(u)).length;
  ctx.fillText(`Heroes ${heroes}/5 · Foes left ${foes}`, 1010, 58);
  drawButton(state, ctx, 'mute', 1172, 22, 88, 40, isMuted() ? '♪ Off' : '♪ On', { fontSize: 15 });
}
function objectiveProgress(state) {
  const mission = state.mission; const foes = state.units.filter((u) => u.side === 'enemy' && isAlive(u)).length;
  if (mission.winCondition === 'defend' || mission.winCondition === 'survive') {
    return `⏳ Turn ${Math.min(state.turn, mission.turnsToSurvive)} of ${mission.turnsToSurvive} — hold on! · Foes ${foes}`;
  }
  if (mission.winCondition === 'boss') {
    const boss = state.units.find((u) => u.classKey === 'warlord');
    return boss && isAlive(boss) ? `☠ Warlord HP ${boss.hp}/${boss.maxHp}${boss.hp <= boss.maxHp / 2 ? ' · ENRAGED +3 ATK' : ''} · Foes ${foes}` : '☠ Warlord slain!';
  }
  if (mission.winCondition === 'escort') {
    const pilgrim = state.units.find((u) => u.classKey === 'pilgrim');
    return pilgrim ? `🕯 Pilgrim HP ${pilgrim.hp}/${pilgrim.maxHp} — walk her to the glowing gate · Foes ${foes}` : '';
  }
  if (mission.winCondition === 'seize') return `◆ Reach the glowing Ember Gate (east) · Foes ${foes}`; return `⚔ Foes left ${foes} — rout them all`;
}
function drawObjectivePanel(state, ctx) {
  panelBox(ctx, PANEL_X, 96, PANEL_W, 64); ctx.fillStyle = '#8c2b22';
  roundRect(ctx, PANEL_X + 14, 106, 118, 20, 10); ctx.fill(); ctx.strokeStyle = PAL.gold; ctx.lineWidth = 1.3;
  roundRect(ctx, PANEL_X + 14, 106, 118, 20, 10); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = `bold 12px ${SANS}`; ctx.textAlign = 'center';
  ctx.fillText(`◆ ${state.mission.kind}`, PANEL_X + 73, 120); ctx.textAlign = 'left'; ctx.fillStyle = PAL.textDim; ctx.font = `12.5px ${SANS}`;
  ctx.fillText(`Mission ${state.missionIndex + 1} of 6 · ${DIFFICULTIES[state.difficulty].name}`, PANEL_X + 286, 120);
  ctx.fillStyle = PAL.textLight; ctx.font = `bold 15.5px ${SANS}`;
  wrapText(ctx, state.mission.objective, PANEL_X + 16, 142, PANEL_W - 32, 18, 1); ctx.fillStyle = PAL.gold;
  ctx.font = `bold 13px ${SANS}`; ctx.fillText(objectiveProgress(state), PANEL_X + 16, 158);
}
function drawTurnOrderStrip(state, ctx) {
  const y = 166; panelBox(ctx, PANEL_X, y, PANEL_W, 42); ctx.fillStyle = PAL.gold; ctx.font = `bold 11px ${SANS}`;
  ctx.fillText('TURN', PANEL_X + 12, y + 17); ctx.fillText('ORDER', PANEL_X + 12, y + 31);
  const order = [
    ...state.units.filter((u) => u.side === 'player'), ...state.units.filter((u) => u.side === 'enemy'), ].filter(isAlive);
  order.forEach((unit, i) => {
    const cx = PANEL_X + 74 + i * 31; if (cx > PANEL_X + PANEL_W - 16) return;
    const done = unit.side === 'player' ? unit.acted : state.phase === 'player'; ctx.save(); if (done && unit.side === 'player') ctx.globalAlpha = 0.38;
    ctx.fillStyle = unit.side === 'player' ? '#2456a8' : '#8c2b22'; ctx.beginPath(); ctx.arc(cx, y + 19, 13.5, 0, Math.PI * 2); ctx.fill();
    if (state.selected === unit) {
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(cx, y + 19, 15.5, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(247,236,210,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, y + 19, 13.5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.font = `bold 12px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText(classOf(unit).letter, cx, y + 23.5); ctx.restore(); const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(cx - 12, y + 34.5, 24, 3.6);
    ctx.fillStyle = frac > 0.5 ? '#58c96a' : frac > 0.25 ? '#f2b13b' : '#e04a3a';
    ctx.fillRect(cx - 12, y + 34.5, 24 * frac, 3.6); }); ctx.textAlign = 'left';
}
function statCell(ctx, x, y, label, value) {
  ctx.fillStyle = PAL.textDim; ctx.font = `11.5px ${SANS}`; ctx.fillText(label, x, y);
  ctx.fillStyle = PAL.textLight; ctx.font = `bold 17px ${SANS}`; ctx.fillText(String(value), x, y + 19);
}
function drawUnitPanel(state, ctx) {
  const y = 214; panelBox(ctx, PANEL_X, y, PANEL_W, 182); const unit = state.selected ?? state.hoverUnit;
  if (!unit) {
    ctx.fillStyle = PAL.gold; ctx.font = `bold 17px ${SERIF}`;
    ctx.fillText('The Ember Company', PANEL_X + 16, y + 30); ctx.fillStyle = PAL.textLight; ctx.font = `14.5px ${SANS}`;
    ctx.fillText('Click a hero (blue ring) to see move + attack range.', PANEL_X + 16, y + 54);
    const heroes = state.units.filter((u) => u.side === 'player');
    heroes.forEach((hero, i) => {
      const hy = y + 72 + i * 19; ctx.globalAlpha = isAlive(hero) ? 1 : 0.4;
      drawUnitFigure(ctx, hero, PANEL_X + 30, hy - 4, 0.42); ctx.globalAlpha = 1; ctx.fillStyle = PAL.textLight; ctx.font = `bold 14px ${SANS}`;
      ctx.fillText(`${hero.name} · ${displayClassName(hero, classOf(hero).name)} Lv${hero.level}`, PANEL_X + 58, hy + 1);
      ctx.fillStyle = PAL.textDim; ctx.font = `13px ${SANS}`; const status = !isAlive(hero) ? 'fallen' : hero.acted ? 'done' : 'ready';
      ctx.fillText(`HP ${hero.hp}/${hero.maxHp} · Mv ${effectiveMove(hero)} · ${status}`, PANEL_X + 310, hy + 1); }); return;
  }
  const def = classOf(unit); ctx.fillStyle = '#3d2f1e'; roundRect(ctx, PANEL_X + 14, y + 14, 76, 76, 10); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? '#7db4ff' : '#ff8a7a'; ctx.lineWidth = 2; roundRect(ctx, PANEL_X + 14, y + 14, 76, 76, 10); ctx.stroke();
  drawUnitFigure(ctx, unit, PANEL_X + 50, y + 58, 0.82); ctx.fillStyle = PAL.textLight;
  ctx.font = `bold 21px ${SERIF}`; ctx.fillText(unit.name, PANEL_X + 104, y + 32);
  if (unit.side === 'player' && unit.classKey !== 'pilgrim') {
    ctx.fillStyle = '#8a5a18'; roundRect(ctx, PANEL_X + 104 + ctx.measureText(unit.name).width + 12, y + 14, 52, 20, 10); ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 1.4;
    roundRect(ctx, PANEL_X + 104 + ctx.measureText(unit.name).width + 12, y + 14, 52, 20, 10); ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 12.5px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText(`★ Lv ${unit.level}`, PANEL_X + 130 + ctx.measureText(unit.name).width + 12, y + 28.5);
    ctx.textAlign = 'left'; ctx.font = `bold 21px ${SERIF}`;
  }
  const statusNames = activeStatuses(unit).map((s) => `${s.name} ${s.turns}`).join(' · ');
  ctx.fillStyle = unit.side === 'player' ? '#9cc4ff' : '#ffb0a2'; ctx.font = `bold 14px ${SANS}`;
  ctx.fillText(`${displayClassName(unit, def.name)} · ${unit.side === 'player' ? 'Ember Company' : 'Ashen host'}${statusNames ? ` · ${statusNames}` : ''}${unit.intent && unit.side === 'enemy' ? ` · intent: ${unit.intent.label}` : ''}`, PANEL_X + 104, y + 52);
  const bx = PANEL_X + 104, bw = PANEL_W - 122; ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, bx, y + 64, bw, 15, 7); ctx.fill(); const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#58c96a' : frac > 0.25 ? '#f2b13b' : '#e04a3a';
  if (frac > 0) { roundRect(ctx, bx, y + 64, bw * frac, 15, 7); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.font = `bold 12px ${SANS}`; ctx.textAlign = 'center';
  ctx.fillText(`HP ${unit.hp} / ${unit.maxHp}`, bx + bw / 2, y + 76); ctx.textAlign = 'left';
  if (unit.side === 'player' && unit.classKey !== 'pilgrim') {
    const xpNeed = xpForNextLevel(unit.level); ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, bx, y + 81, bw, 12, 6); ctx.fill(); ctx.fillStyle = PAL.gold;
    if (unit.xp > 0) { roundRect(ctx, bx, y + 81, Math.max(8, bw * Math.min(1, unit.xp / xpNeed)), 12, 6); ctx.fill(); }
    ctx.font = `bold 9.5px ${SANS}`; ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(20,12,6,0.9)'; ctx.lineWidth = 3;
    ctx.strokeText(`XP ${unit.xp}/${xpNeed} to Lv${unit.level + 1}`, bx + bw / 2, y + 90.5);
    ctx.fillStyle = '#fff3d0';
    ctx.fillText(`XP ${unit.xp}/${xpNeed} to Lv${unit.level + 1}`, bx + bw / 2, y + 90.5); ctx.textAlign = 'left';
  }
  statCell(ctx, PANEL_X + 104, y + 108, 'ATTACK', unit.atk); statCell(ctx, PANEL_X + 180, y + 108, 'DEFENSE', unit.def);
  statCell(ctx, PANEL_X + 262, y + 108, 'MOVE', effectiveMove(unit));
  statCell(ctx, PANEL_X + 330, y + 108, 'RANGE', `${unit.minRange}-${unit.maxRange}`); ctx.fillStyle = PAL.textDim; ctx.font = `12.5px ${SANS}`;
  wrapText(ctx, def.blurb, PANEL_X + 16, y + 140, PANEL_W - 32, 15, 1);
  if (unit.side === 'player' && state.phase === 'player' && isAlive(unit) && def.ability) {
    const ability = ABILITIES[def.ability]; const cd = unit.cooldown; const pips = '●'.repeat(Math.max(0, ability.cooldown - cd)) + '○'.repeat(cd);
    drawButton(state, ctx, 'ability', PANEL_X + 14, y + 146, 212, 30, `1 · ${ability.name} ${cd > 0 ? `(cd ${cd})` : pips}`,
      { primary: state.abilityMode === def.ability, disabled: unit.acted || cd > 0, fontSize: 14.5 });
    drawButton(state, ctx, 'focus', PANEL_X + 234, y + 146, 104, 30, '2 · Focus +hit', { disabled: unit.acted || unit.focused, fontSize: 13 });
    drawButton(state, ctx, 'guard', PANEL_X + 346, y + 146, 104, 30, '3 · Guard', { disabled: unit.acted || unit.guarded, fontSize: 13.5 });
  } else if (unit.side === 'player') {
    ctx.fillStyle = PAL.textDim; ctx.font = `13.5px ${SANS}`;
    ctx.fillText(unit.classKey === 'pilgrim' ? 'Move her to the gate. 4 Potion · 5 Wait · she cannot fight.'
      : unit.acted ? 'This hero has acted this turn.' : 'Waiting for the player phase.', PANEL_X + 16, y + 164);
  }
}
function drawPreviewPanel(state, ctx) {
  const y = 402; panelBox(ctx, PANEL_X, y, PANEL_W, 142); const attacker = state.selected; const defender = state.previewTarget;
  if (attacker && defender && isAlive(defender)) {
    const options = state.abilityMode === 'charge'
      ? { powerBonus: attacker.tilesMovedThisTurn * 2, noCounter: false }
      : state.abilityMode === 'shieldBash' ? { damageScale: 0.6, noCounter: true } : {};
    const preview = previewDamage(state, attacker, defender, options); ctx.fillStyle = PAL.gold; ctx.font = `bold 14px ${SANS}`;
    ctx.fillText(state.abilityMode ? `ABILITY PREVIEW — ${ABILITIES[state.abilityMode].name}` : 'DAMAGE PREVIEW — before you commit', PANEL_X + 16, y + 24);
    drawUnitFigure(ctx, attacker, PANEL_X + 44, y + 66, 0.8); ctx.fillStyle = PAL.textLight;
    ctx.font = `bold 14px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(attacker.name, PANEL_X + 44, y + 106);
    ctx.fillText(`HP ${attacker.hp}`, PANEL_X + 44, y + 124); ctx.fillStyle = PAL.ember;
    ctx.font = `bold 30px ${SERIF}`; ctx.fillText('➜', PANEL_X + 118, y + 74); ctx.fillStyle = '#ff9a8a';
    ctx.font = `bold 25px ${SANS}`; ctx.fillText(`${preview.damage} dmg`, PANEL_X + 196, y + 58);
    ctx.fillStyle = PAL.textLight; ctx.font = `bold 15.5px ${SANS}`;
    ctx.fillText(`${preview.hit}% hit${preview.magic ? ' · magic' : ''} · crit ${preview.critChance}%`, PANEL_X + 196, y + 80);
    if (preview.flanked || preview.statusOnHit) {
      ctx.fillStyle = '#8fe89a'; ctx.font = `bold 13px ${SANS}`;
      ctx.fillText(`${preview.flanked ? '⚔ FLANK +2 dmg +10% hit' : ''}${preview.flanked && preview.statusOnHit ? ' · ' : ''}${preview.statusOnHit ? `inflicts ${preview.statusOnHit}` : ''}`, PANEL_X + 196, y + 97);
    }
    ctx.font = `13.5px ${SANS}`; ctx.fillStyle = preview.kills ? '#8fe89a' : PAL.textDim;
    ctx.fillText(preview.kills ? 'Lethal — no counter!' : preview.counter
      ? `Counter: ${preview.counter.damage} dmg · ${preview.counter.hit}%`
      : 'No counterattack', PANEL_X + 196, y + 114); ctx.fillStyle = PAL.textDim; ctx.font = `12px ${SANS}`;
    ctx.fillText(`defender on ${preview.defenderTerrain}`, PANEL_X + 196, y + 131);
    drawUnitFigure(ctx, defender, PANEL_X + 308, y + 66, 0.8); ctx.fillStyle = PAL.textLight;
    ctx.font = `bold 14px ${SANS}`; ctx.fillText(defender.name, PANEL_X + 308, y + 106);
    ctx.fillText(`HP ${defender.hp} → ${Math.max(0, defender.hp - preview.damage)}`, PANEL_X + 308, y + 124); ctx.textAlign = 'left';
    drawButton(state, ctx, 'confirmAttack', PANEL_X + 356, y + 40, 94, 52,
      state.abilityMode ? 'USE IT' : 'ATTACK', { primary: true, fontSize: 16 }); ctx.fillStyle = PAL.textDim;
    ctx.font = `11.5px ${SANS}`; ctx.fillText('or click foe again', PANEL_X + 356, y + 110); return;
  }
  const hover = state.cursor; const key = terrainKeyAt(state, hover.x, hover.y); const terrain = TERRAIN[key];
  ctx.fillStyle = PAL.gold; ctx.font = `bold 14px ${SANS}`;
  ctx.fillText(`TERRAIN — ${terrain.name}`, PANEL_X + 16, y + 24); ctx.fillStyle = PAL.textLight;
  ctx.font = `14px ${SANS}`; wrapText(ctx, terrain.blurb, PANEL_X + 16, y + 45, PANEL_W - 32, 17, 2);
  const legend = [
    ['#7fa653', 'Plains'], ['#35652c', 'Forest cover'], ['#a8a05e', 'Hill +range'],
    ['#2e6da8', 'River'], ['#8a6238', 'Bridge'], ['#948a78', 'Fort heals'],
    ['#52663c', 'Swamp slow'], ['#c85a1e', 'Ember burns'], ['#f2c14e', 'Gate objective'], ];
  legend.forEach(([color, label], i) => {
    const lx = PANEL_X + 16 + (i % 3) * 152; const ly = y + 84 + Math.floor(i / 3) * 22; ctx.fillStyle = color;
    roundRect(ctx, lx, ly - 12, 18, 18, 4); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1;
    roundRect(ctx, lx, ly - 12, 18, 18, 4); ctx.stroke(); ctx.fillStyle = PAL.textLight;
    ctx.font = `12.5px ${SANS}`; ctx.fillText(label, lx + 24, ly + 2); });
}
function drawLogPanel(state, ctx) {
  const y = 550; panelBox(ctx, PANEL_X, y, PANEL_W, 44); ctx.fillStyle = PAL.gold;
  ctx.font = `bold 11.5px ${SANS}`; ctx.fillText('LOG', PANEL_X + 14, y + 27); ctx.font = `13px ${SANS}`;
  state.log.slice(-2).forEach((line, i) => {
    ctx.fillStyle = i === 1 || state.log.length === 1 ? PAL.textLight : PAL.textDim;
    ctx.fillText(line.length > 56 ? `${line.slice(0, 56)}…` : line, PANEL_X + 52, y + 18 + i * 17); });
}
function drawBanner(state, ctx) {
  if (state.bannerT <= 0 || !state.banner) return; const alpha = Math.min(1, state.bannerT * 2.4);
  const pop = 1 + Math.max(0, state.bannerT - 1.25) * 0.55; // ease-out overshoot
  ctx.save(); ctx.globalAlpha = alpha; const w = 470 * pop, h = 58 * pop;
  const x = BOARD_X + (COLS * TILE - w) / 2, y = BOARD_Y + 12; ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, x + 4, y + 5, w, h, 14); ctx.fill();
  ctx.fillStyle = state.banner.includes('ENEMY') || state.banner.includes('WAVE')
    ? 'rgba(122,30,20,0.95)' : state.banner.includes('LEVEL') ? 'rgba(138,90,24,0.96)' : 'rgba(28,84,48,0.95)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill(); ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2.6;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(27 * pop)}px ${SERIF}`; ctx.textAlign = 'center';
  ctx.fillText(state.banner, x + w / 2, y + h / 2 + 10 * pop); ctx.textAlign = 'left'; ctx.restore();
}
function drawTitleScreen(state, ctx) {
  ctx.fillStyle = 'rgba(16,11,7,0.72)'; ctx.fillRect(0, 84, VIEW_W, VIEW_H - 84);
  const x = 150, y = 102, w = 680, h = 560; panelBox(ctx, x, y, w, h, '#241a10'); ctx.textAlign = 'center';
  ctx.fillStyle = PAL.ember; ctx.font = `bold 52px ${SERIF}`; ctx.fillText('EMBERFALL', x + w / 2, y + 70);
  ctx.fillStyle = PAL.gold; ctx.font = `bold 30px ${SERIF}`; ctx.fillText('T A C T I C S', x + w / 2, y + 108);
  ctx.fillStyle = PAL.textLight; ctx.font = `16.5px ${SANS}`; ctx.textAlign = 'left';
  wrapText(ctx, 'The Ashen host has crossed the river. Command five heroes through six missions — rout, defend, seize, escort, survive, and slay the Warlord. Heroes level up and are promoted as the campaign marches on.',
    x + 60, y + 140, w - 120, 22, 3); ctx.textAlign = 'left';
  const lines = [
    'Blue tiles = move · Red tiles = strike · Tags show enemy intent', 'Damage preview: damage, hit %, flank bonus, crit, and the counter',
    'Status combos: stun, burn, poison, slow — chips show turns left', 'Forest cover, hills +range, forts heal, swamps slow, embers burn',
    'Click / tap to play · Arrows + Enter · Tab next hero · E end turn', '1 ability · 2 Focus · 3 Guard · 4 Potion · 6 Elixir · 7 Bomb · 5 Wait',
  ]; ctx.font = `15.5px ${SANS}`;
  lines.forEach((line, i) => {
    ctx.fillStyle = PAL.ember; ctx.fillText('◆', x + 56, y + 216 + i * 27); ctx.fillStyle = PAL.textLight;
    ctx.fillText(line, x + 82, y + 216 + i * 27); }); const showcase = ['knight', 'archer', 'mage', 'cleric', 'cavalry'];
  showcase.forEach((classKey, i) => {
    const ghost = { classKey, side: 'player' }; drawUnitFigure(ctx, ghost, x + 130 + i * 108, y + 402, 1.0);
    ctx.fillStyle = PAL.textDim; ctx.font = `bold 13px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText(CLASSES[classKey].name, x + 130 + i * 108, y + 444); ctx.textAlign = 'left'; });
  ctx.fillStyle = PAL.gold; ctx.font = `bold 13px ${SANS}`; ctx.textAlign = 'center';
  ctx.fillText(`DIFFICULTY — ${DIFFICULTIES[state.difficulty].blurb}`, x + w / 2, y + 470); ctx.textAlign = 'left';
  ['story', 'normal', 'hard'].forEach((key, i) => {
    drawButton(state, ctx, `difficulty-${key}`, x + 140 + i * 140, y + 478, 128, 34, `${state.difficulty === key ? '◆ ' : ''}${DIFFICULTIES[key].name}`,
      { primary: state.difficulty === key, fontSize: 15 }); });
  drawButton(state, ctx, 'start', x + 70, y + 520, 260, 44, '▶  START CAMPAIGN', { primary: true, fontSize: 17 });
  drawButton(state, ctx, 'campaign', x + w - 330, y + 520, 260, 44, '🗺  MISSION SELECT', { fontSize: 17 });
}
function drawCampaignScreen(state, ctx) {
  ctx.fillStyle = 'rgba(16,11,7,0.78)'; ctx.fillRect(0, 84, VIEW_W, VIEW_H - 84);
  const x = 90, y = 104, w = 1100, h = 552; panelBox(ctx, x, y, w, h, '#241a10'); ctx.textAlign = 'center';
  ctx.fillStyle = PAL.gold; ctx.font = `bold 36px ${SERIF}`;
  ctx.fillText('THE EMBER CAMPAIGN', x + w / 2, y + 48); ctx.fillStyle = PAL.textLight; ctx.font = `15.5px ${SANS}`;
  ctx.fillText('Six missions, six problems. Heroes keep their levels and promotions between battles.', x + w / 2, y + 74); ctx.textAlign = 'left';
  MISSIONS.forEach((mission, i) => {
    const cardX = x + 36 + (i % 3) * 348; const cardY = y + 90 + Math.floor(i / 3) * 158; const cardW = 332, cardH = 144;
    const hovered = state.mouse.x >= cardX && state.mouse.x <= cardX + cardW
      && state.mouse.y >= cardY && state.mouse.y <= cardY + cardH; ctx.fillStyle = hovered ? '#3d2c18' : '#2e2114';
    roundRect(ctx, cardX, cardY, cardW, cardH, 12); ctx.fill();
    ctx.strokeStyle = hovered ? PAL.gold : PAL.panelEdge; ctx.lineWidth = hovered ? 2.6 : 1.6;
    roundRect(ctx, cardX, cardY, cardW, cardH, 12); ctx.stroke(); ctx.fillStyle = '#8c2b22';
    roundRect(ctx, cardX + 14, cardY + 12, 128, 21, 10); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold 11.5px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText(`◆ ${mission.kind}`, cardX + 78, cardY + 27); ctx.textAlign = 'left';
    const stars = state.missionStars[i] ?? 0; ctx.fillStyle = PAL.ember; ctx.font = `19px ${SANS}`;
    ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), cardX + cardW - 82, cardY + 29);
    ctx.fillStyle = PAL.textLight; ctx.font = `bold 17px ${SERIF}`;
    wrapText(ctx, mission.name.replace(/^Mission \d+ — /, ''), cardX + 14, cardY + 58, cardW - 28, 20, 1);
    ctx.fillStyle = PAL.textDim; ctx.font = `13px ${SANS}`;
    wrapText(ctx, mission.intro, cardX + 14, cardY + 80, cardW - 28, 17, 2); ctx.fillStyle = PAL.gold; ctx.font = `bold 12.5px ${SANS}`;
    ctx.fillText(`Mission ${i + 1} of 6 · par ${mission.parTurns} turns`, cardX + 14, cardY + cardH - 14);
    state.uiButtons.push({ id: `mission-${i}`, x: cardX, y: cardY, w: cardW, h: cardH }); });
  const stripY = y + 418; ctx.fillStyle = PAL.gold; ctx.font = `bold 13px ${SANS}`; ctx.fillText('THE EMBER COMPANY', x + 36, stripY);
  HERO_CLASSES.forEach((classKey, i) => {
    const record = state.campaign[classKey]; const cx = x + 90 + i * 196;
    drawUnitFigure(ctx, { classKey, side: 'player' }, cx, stripY + 28, 0.66); ctx.fillStyle = PAL.textLight;
    ctx.font = `bold 14px ${SANS}`; ctx.textAlign = 'center';
    const heroName = { knight: 'Ser Brann', archer: 'Wren', mage: 'Sella', cleric: 'Mother Ivo', cavalry: 'Tomas' }[classKey];
    ctx.fillText(heroName, cx, stripY + 58); ctx.fillStyle = PAL.gold; ctx.font = `bold 12.5px ${SANS}`;
    ctx.fillText(`★ Lv ${record.level} · ${record.level >= 3 ? displayClassName({ classKey, level: record.level }, CLASSES[classKey].name) : CLASSES[classKey].name}`, cx, stripY + 75);
    ctx.textAlign = 'left'; });
  ['story', 'normal', 'hard'].forEach((key, i) => {
    drawButton(state, ctx, `difficulty-${key}`, x + 36 + i * 128, y + h - 52, 116, 36,
      `${state.difficulty === key ? '◆ ' : ''}${DIFFICULTIES[key].name}`, { primary: state.difficulty === key, fontSize: 14 }); });
  drawButton(state, ctx, 'backTitle', x + w - 196, y + h - 52, 160, 36, '◀ TITLE', { fontSize: 14 });
}
function drawEndScreen(state, ctx) {
  ctx.fillStyle = 'rgba(16,11,7,0.66)'; ctx.fillRect(0, 84, VIEW_W, VIEW_H - 84);
  const x = 330, y = 112, w = 620, h = 548; panelBox(ctx, x, y, w, h, '#241a10'); const victory = state.phase === 'victory'; ctx.textAlign = 'center';
  ctx.fillStyle = victory ? PAL.gold : '#ff8a7a'; ctx.font = `bold 48px ${SERIF}`;
  ctx.fillText(victory ? 'VICTORY!' : 'DEFEAT', x + w / 2, y + 72); ctx.fillStyle = PAL.textLight;
  ctx.font = `17px ${SANS}`; ctx.textAlign = 'left';
  const message = victory
    ? (state.missionIndex >= MISSIONS.length - 1 ? 'The Warlord falls. The valley breathes again — campaign complete!' : `${state.mission.name} is won. The Company marches on, stronger.`)
    : 'The Ember Company has fallen. Re-form and try another plan — levels are kept.'; wrapText(ctx, message, x + 50, y + 108, w - 100, 23, 2);
  if (victory) {
    ctx.fillStyle = PAL.ember; ctx.font = `34px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText('★'.repeat(state.stars) + '☆'.repeat(3 - state.stars), x + w / 2, y + 176);
  }
  ctx.font = `17px ${SANS}`;
  const rows = [
    ['Turns taken', state.turn], ['Damage dealt', state.stats.damageDealt], ['Enemies defeated', state.stats.kills],
    ['Heroes lost', state.stats.unitsLost], ['Mission score', state.score], ];
  rows.forEach(([label, value], i) => {
    const ry = y + 208 + i * 27; ctx.fillStyle = PAL.textDim; ctx.textAlign = 'left';
    ctx.fillText(label, x + 150, ry); ctx.fillStyle = PAL.textLight; ctx.font = `bold 17px ${SANS}`;
    ctx.textAlign = 'right'; ctx.fillText(String(value), x + w - 150, ry); ctx.font = `17px ${SANS}`; }); ctx.textAlign = 'left';
  const partyY = y + h - 126; ctx.fillStyle = PAL.gold; ctx.font = `bold 12px ${SANS}`; ctx.textAlign = 'center';
  ctx.fillText('PARTY LEVELS — carried into the next mission', x + w / 2, partyY - 34);
  HERO_CLASSES.forEach((classKey, i) => {
    const record = state.campaign[classKey]; const cx = x + 92 + i * 112;
    drawUnitFigure(ctx, { classKey, side: 'player' }, cx, partyY, 0.62); ctx.fillStyle = PAL.gold;
    ctx.font = `bold 12.5px ${SANS}`; ctx.fillText(`★ Lv ${record.level}`, cx, partyY + 30); }); ctx.textAlign = 'left';
  if (victory && state.missionIndex < MISSIONS.length - 1) {
    drawButton(state, ctx, 'nextMission', x + 40, y + h - 58, 200, 46, 'NEXT MISSION ▶', { primary: true, fontSize: 16 });
    drawButton(state, ctx, 'campaign', x + 256, y + h - 58, 170, 46, '🗺 MISSIONS', { fontSize: 15 });
    drawButton(state, ctx, 'restart', x + w - 240, y + h - 58, 200, 46, 'REPLAY', { fontSize: 15 });
  } else if (victory) {
    drawButton(state, ctx, 'restartCampaign', x + 70, y + h - 58, 260, 46, 'PLAY CAMPAIGN AGAIN', { primary: true, fontSize: 15 });
    drawButton(state, ctx, 'campaign', x + w - 330, y + h - 58, 260, 46, '🗺 MISSION SELECT', { fontSize: 15 });
  } else {
    drawButton(state, ctx, 'restart', x + 70, y + h - 58, 260, 46, 'RETRY MISSION', { primary: true, fontSize: 16 });
    drawButton(state, ctx, 'campaign', x + w - 330, y + h - 58, 260, 46, '🗺 MISSION SELECT', { fontSize: 15 });
  }
}
export function drawGame(state, ctx) {
  state.uiButtons = []; const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H); grad.addColorStop(0, '#241a12');
  grad.addColorStop(1, '#171008'); ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_W, VIEW_H); ctx.fillStyle = 'rgba(255,150,70,0.5)';
  for (let i = 0; i < 40; i++) {
    const ex = (tileHash(i, 7) * VIEW_W + state.time * (6 + i % 9)) % VIEW_W;
    const ey = VIEW_H - ((tileHash(i, 13) * VIEW_H + state.time * 14) % VIEW_H); ctx.beginPath(); ctx.arc(ex, ey, 1.4, 0, Math.PI * 2); ctx.fill();
  }
  drawTopBar(state, ctx); ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake * 0.7);
  }
  ctx.fillStyle = '#3a2a18'; roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.fill();
  ctx.strokeStyle = PAL.panelEdge; ctx.lineWidth = 2;
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state, x, y);
  if (state.selected && state.phase === 'player' && isReady(state.selected)) {
    if (!state.selected.moved && state.overlay) {
      for (const tile of state.overlay.attackTiles) {
        ctx.fillStyle = PAL.attackRed; ctx.fillRect(BOARD_X + tile.x * TILE + 1, BOARD_Y + tile.y * TILE + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = 'rgba(255,120,100,0.55)'; ctx.lineWidth = 1.4;
        ctx.strokeRect(BOARD_X + tile.x * TILE + 2, BOARD_Y + tile.y * TILE + 2, TILE - 4, TILE - 4);
      }
      for (const tile of state.overlay.moveTiles.values()) {
        ctx.fillStyle = PAL.moveBlue; ctx.fillRect(BOARD_X + tile.x * TILE + 1, BOARD_Y + tile.y * TILE + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = 'rgba(170,215,255,0.6)'; ctx.lineWidth = 1.4;
        ctx.strokeRect(BOARD_X + tile.x * TILE + 2, BOARD_Y + tile.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.fillStyle = 'rgba(225,242,255,0.9)'; ctx.beginPath(); ctx.arc(tileCenterX(tile.x), tileCenterY(tile.y), 3.6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (state.attackTilesNow) {
      for (const tile of state.attackTilesNow) {
        ctx.fillStyle = PAL.attackRed; ctx.fillRect(BOARD_X + tile.x * TILE + 1, BOARD_Y + tile.y * TILE + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = 'rgba(255,120,100,0.55)'; ctx.lineWidth = 1.4;
        ctx.strokeRect(BOARD_X + tile.x * TILE + 2, BOARD_Y + tile.y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    if (state.itemMode === 'bomb') {
      const sel = state.selected;
      for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
        const dist = Math.abs(tx - sel.x) + Math.abs(ty - sel.y); if (dist < 2 || dist > 3) continue; ctx.fillStyle = 'rgba(255,170,40,0.42)';
        ctx.fillRect(BOARD_X + tx * TILE + 2, BOARD_Y + ty * TILE + 2, TILE - 4, TILE - 4); ctx.strokeStyle = '#ffb03b'; ctx.lineWidth = 1.8;
        ctx.strokeRect(BOARD_X + tx * TILE + 2, BOARD_Y + ty * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    if (state.abilityMode && ['fireball', 'volley'].includes(state.abilityMode)) {
      for (const tile of abilityAreaTiles(state.abilityMode, state.cursor.x, state.cursor.y)) {
        if (tile.x < 0 || tile.y < 0 || tile.x >= COLS || tile.y >= ROWS) continue; ctx.fillStyle = 'rgba(255,140,40,0.5)';
        ctx.fillRect(BOARD_X + tile.x * TILE + 2, BOARD_Y + tile.y * TILE + 2, TILE - 4, TILE - 4); ctx.strokeStyle = '#ffb03b'; ctx.lineWidth = 2;
        ctx.strokeRect(BOARD_X + tile.x * TILE + 2, BOARD_Y + tile.y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    if (state.hoverPath && state.hoverPath.length > 1) {
      ctx.fillStyle = '#ffe9a8';
      for (const step of state.hoverPath.slice(1)) {
        ctx.beginPath(); ctx.arc(tileCenterX(step.x), tileCenterY(step.y), 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#8a5a18'; ctx.lineWidth = 1.6; ctx.stroke();
      }
    }
    const sel = state.selected; ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3; const r = 27 + Math.sin(state.time * 5) * 2.4; ctx.beginPath();
    ctx.ellipse(BOARD_X + sel.px * TILE + TILE / 2, BOARD_Y + sel.py * TILE + TILE / 2 + 20, r, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (state.phase === 'player') {
    const cx = BOARD_X + state.cursor.x * TILE, cy = BOARD_Y + state.cursor.y * TILE; ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3; const L = 15;
    for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [TILE, 0, -1, 1], [0, TILE, 1, -1], [TILE, TILE, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + ox + dx * L, cy + oy); ctx.lineTo(cx + ox, cy + oy); ctx.lineTo(cx + ox, cy + oy + dy * L); ctx.stroke();
    }
  }
  const sorted = [...state.units].filter(isAlive).sort((a, b) => a.py - b.py); for (const unit of sorted) drawUnitOnBoard(ctx, state, unit);
  for (const fx of state.effects) {
    const cx = tileCenterX(fx.x), cy = tileCenterY(fx.y); const p = 1 - fx.t / fx.life; ctx.save(); ctx.globalAlpha = Math.max(0, fx.t / fx.life);
    if (fx.type === 'blast') {
      ctx.fillStyle = 'rgba(255,140,40,0.55)'; ctx.beginPath(); ctx.arc(cx, cy, 14 + p * 44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,140,0.8)'; ctx.beginPath(); ctx.arc(cx, cy, 8 + p * 24, 0, Math.PI * 2); ctx.fill();
    } else if (fx.type === 'heal') {
      ctx.fillStyle = '#7de89a';
      for (let i = 0; i < 5; i++) {
        const hx = cx - 18 + i * 9, hy = cy + 16 - p * 44 - (i % 2) * 8; ctx.fillRect(hx - 2, hy - 6, 4, 12); ctx.fillRect(hx - 6, hy - 2, 12, 4);
      }
    } else if (fx.type === 'arrow') {
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(tileCenterX(fx.fromX), tileCenterY(fx.fromY) - 14); ctx.lineTo(cx, cy - 10); ctx.stroke();
    } else { // slash
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(cx - 20 + p * 12, cy - 24);
      ctx.lineTo(cx + 14 + p * 12, cy + 18); ctx.stroke(); ctx.strokeStyle = 'rgba(255,160,80,0.8)'; ctx.lineWidth = 2.4; ctx.beginPath();
      ctx.moveTo(cx - 14 + p * 12, cy - 26); ctx.lineTo(cx + 20 + p * 12, cy + 14); ctx.stroke();
    }
    ctx.restore();
  }
  drawParticles(ctx, state); ctx.textAlign = 'center';
  for (const floater of state.floaters) {
    const p = 1 - floater.t / floater.life; const popScale = p < 0.18 ? 0.6 + (p / 0.18) * 0.55 : 1.15 - Math.min(0.15, (p - 0.18) * 0.3); ctx.save();
    ctx.globalAlpha = Math.min(1, floater.t / (floater.life * 0.4)); ctx.font = `bold ${Math.round((floater.big ? 34 : 21) * popScale)}px ${SANS}`;
    const fx = tileCenterX(floater.x), fy = tileCenterY(floater.y) - 34 - p * 40;
    ctx.strokeStyle = 'rgba(20,12,6,0.9)'; ctx.lineWidth = 4.5; ctx.strokeText(floater.text, fx, fy);
    ctx.fillStyle = floater.color; ctx.fillText(floater.text, fx, fy); ctx.restore();
  }
  ctx.textAlign = 'left'; const vignette = ctx.createRadialGradient(396, 375, 300, 396, 375, 620); vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(24,12,4,0.34)'); ctx.fillStyle = vignette;
  ctx.fillRect(BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16); ctx.restore();
  drawObjectivePanel(state, ctx); drawTurnOrderStrip(state, ctx); drawUnitPanel(state, ctx); drawPreviewPanel(state, ctx); drawLogPanel(state, ctx);
  const readyCount = state.units.filter((u) => u.side === 'player' && isReady(u)).length; drawButton(state, ctx, 'endTurn', PANEL_X, 602, 196, 52,
    state.phase === 'player' ? `END TURN (E) · ${readyCount} ready`
      : state.phase === 'enemy' ? 'ENEMY PHASE…' : state.phase.toUpperCase(),
    { primary: state.phase === 'player', disabled: state.phase !== 'player' || state.busy, fontSize: 15.5 });
  const sel = state.selected; const canItem = sel && state.phase === 'player' && !sel.acted && !state.busy;
  drawButton(state, ctx, 'potion', PANEL_X + 204, 602, 84, 52, `4 · 🧪 ×${sel ? sel.potions : 0}`,
    { disabled: !(canItem && sel.potions > 0), fontSize: 14 }); drawButton(state, ctx, 'elixir', PANEL_X + 294, 602, 84, 52,
    `6 · ✨ ×${sel ? sel.elixirs : 0}`, { disabled: !(canItem && sel.elixirs > 0), fontSize: 14 });
  drawButton(state, ctx, 'bomb', PANEL_X + 384, 602, 80, 52, `7 · 💣 ×${sel ? sel.bombs : 0}`,
    { primary: state.itemMode === 'bomb', disabled: !(canItem && sel.bombs > 0), fontSize: 14 });
  ctx.fillStyle = 'rgba(24,18,12,0.92)'; ctx.fillRect(0, 668, VIEW_W, 52); ctx.fillStyle = PAL.textDim; ctx.font = `13.5px ${SANS}`;
  ctx.fillText('Click/tap: select · move (blue) · attack (red)   Arrows/WASD + Enter   Tab: next hero   1 ability · 2 Focus · 3 Guard · 4 Potion · 5 Wait · 6 Elixir · 7 Bomb   E: end turn   Esc: cancel   R: restart   M: mute', 24, 700);
  drawBanner(state, ctx); if (state.phase === 'title') drawTitleScreen(state, ctx); if (state.phase === 'campaign') drawCampaignScreen(state, ctx);
  if (state.phase === 'victory' || state.phase === 'defeat') drawEndScreen(state, ctx);
}

