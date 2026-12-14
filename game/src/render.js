// Emberfall Tactics — all drawing. Canvas 2D, no image assets: terrain, unit
// silhouettes, overlays, HUD panels, banners, and end screens are painted here.
// The range overlay is translucent so the board always stays readable beneath it.

import { VIEW_W, VIEW_H, COLS, ROWS, TILE, BOARD_X, BOARD_Y, PANEL_X, PANEL_W, PALETTE, tileHash, tileKey } from './config.js';
import { TERRAIN, terrainKeyAt } from './terrain.js';
import { CLASSES, classOf, isAlive, isReady } from './units.js';
import { ABILITIES, previewDamage, abilityAreaTiles } from './combat.js';
import { isMuted } from './audio.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, "Segoe UI", Roboto, sans-serif';

export const tileCenterX = (x) => BOARD_X + x * TILE + TILE / 2;
export const tileCenterY = (y) => BOARD_Y + y * TILE + TILE / 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panelBox(ctx, x, y, w, h, fill = PALETTE.panel) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x + 3, y + 4, w, h, 12); ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      if (lines >= maxLines) return lines;
      line = word;
    } else line = trial;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lineHeight); lines += 1; }
  return lines;
}

// A clickable canvas button; registers itself for the input handler each frame.
function drawButton(state, ctx, id, x, y, w, h, label, options = {}) {
  const disabled = options.disabled ?? false;
  const hovered = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.fillStyle = disabled ? '#4a4034' : options.primary ? (hovered ? '#ffa04d' : PALETTE.ember) : (hovered ? '#57452c' : '#3d2f1e');
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = disabled ? '#5c5040' : PALETTE.gold;
  ctx.lineWidth = hovered && !disabled ? 2.5 : 1.5;
  roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  ctx.fillStyle = disabled ? '#9a8a70' : options.primary ? '#2a1706' : PALETTE.textLight;
  ctx.font = `bold ${options.fontSize ?? 16}px ${SANS}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  if (!disabled) state.uiButtons.push({ id, x, y, w, h });
}

// ---------- terrain ----------

function drawTree(ctx, cx, cy, s, shade) {
  ctx.fillStyle = '#5a4028';
  ctx.fillRect(cx - 2 * s, cy + 6 * s, 4 * s, 7 * s);
  ctx.fillStyle = shade;
  for (let i = 0; i < 3; i++) {
    const w = (15 - i * 3.5) * s, top = cy - (16 - i * 7) * s;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, top + 13 * s);
    ctx.lineTo(cx, top);
    ctx.lineTo(cx + w / 2, top + 13 * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawTerrainTile(ctx, state, x, y) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const key = terrainKeyAt(state, x, y);
  const h = tileHash(x, y);
  const checker = (x + y) % 2 === 0;
  if (key === 'water' || key === 'bridge') {
    ctx.fillStyle = checker ? '#2e6da8' : '#2a639c';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(190,225,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + h * 6;
      ctx.beginPath();
      ctx.moveTo(px + 6, wy);
      ctx.quadraticCurveTo(px + 20, wy - 5, px + 34, wy);
      ctx.quadraticCurveTo(px + 46, wy + 5, px + 56, wy);
      ctx.stroke();
    }
    if (key === 'bridge') {
      ctx.fillStyle = '#8a6238';
      ctx.fillRect(px + 4, py + 10, TILE - 8, TILE - 20);
      ctx.fillStyle = '#a1763f';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 13, py + 12, 9, TILE - 24);
      ctx.strokeStyle = '#5f4223'; ctx.lineWidth = 3;
      ctx.strokeRect(px + 4, py + 10, TILE - 8, TILE - 20);
    }
  } else if (key === 'forest') {
    ctx.fillStyle = checker ? '#4a7038' : '#446834';
    ctx.fillRect(px, py, TILE, TILE);
    drawTree(ctx, px + 18 + h * 8, py + 30, 1.05, '#2e5526');
    drawTree(ctx, px + 42 - h * 6, py + 38, 1.25, '#35652c');
    drawTree(ctx, px + 30, py + 18, 0.85, '#2a4f24');
  } else if (key === 'hill') {
    ctx.fillStyle = checker ? '#a8a05e' : '#9d9554';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#8a7f45';
    ctx.beginPath(); ctx.ellipse(px + 31, py + 42, 24, 13, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#b5ab6a';
    ctx.beginPath(); ctx.ellipse(px + 31, py + 40, 17, 10, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(90,80,40,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 14, py + 46); ctx.lineTo(px + 31, py + 30); ctx.lineTo(px + 48, py + 46); ctx.stroke();
  } else if (key === 'fort') {
    ctx.fillStyle = checker ? '#7d7466' : '#746a5c';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#948a78';
    ctx.fillRect(px + 7, py + 16, TILE - 14, TILE - 22);
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 7 + i * 13, py + 7, 8, 12);
    ctx.strokeStyle = '#554c3e'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 7, py + 16, TILE - 14, TILE - 22);
    ctx.fillStyle = PALETTE.emberDeep;
    ctx.beginPath();
    ctx.moveTo(px + 31, py + 8); ctx.lineTo(px + 45, py + 13); ctx.lineTo(px + 31, py + 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a332a';
    ctx.fillRect(px + 25, py + 38, 12, 18);
  } else {
    ctx.fillStyle = checker ? '#7fa653' : '#76a04c';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(60,90,40,0.5)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const gx = px + 10 + ((h * 37 + i * 17) % 42), gy = py + 16 + ((h * 53 + i * 19) % 36);
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7);
      ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 8);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(30,40,20,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ---------- unit figures (distinct silhouettes per class) ----------

function drawStar(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const sx = cx + Math.cos(angle) * rad, sy = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  ctx.closePath(); ctx.fill();
}

export function drawUnitFigure(ctx, unit, cx, cy, scale = 1) {
  const def = classOf(unit);
  const s = scale;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  // ground shadow + side ring
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 20, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? '#7db4ff' : '#ff8a7a';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, 20, 19, 6, 0, 0, Math.PI * 2); ctx.stroke();

  const body = def.color, dark = def.dark;
  const skin = unit.side === 'player' ? '#f2c99a' : '#c99a76';
  const head = (hy = -13, r = 7) => {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, hy, r, 0, Math.PI * 2); ctx.fill();
  };
  const robe = (topW, botW, topY, botY) => {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-topW, topY); ctx.lineTo(topW, topY);
    ctx.lineTo(botW, botY); ctx.lineTo(-botW, botY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-botW, botY - 4, botW * 2, 4);
  };

  switch (unit.classKey) {
    case 'knight': {
      robe(10, 13, -6, 19);
      head(-13);
      ctx.fillStyle = '#c8d2dc'; // helmet + plume
      ctx.beginPath(); ctx.arc(0, -15, 8, Math.PI, 0); ctx.fill();
      ctx.fillRect(-8, -15, 16, 4);
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath(); ctx.ellipse(0, -24, 4, 7, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dfe7ee'; // great shield
      roundRect(ctx, -19, -4, 15, 22, 4); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 2; roundRect(ctx, -19, -4, 15, 22, 4); ctx.stroke();
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath(); ctx.moveTo(-11.5, 0); ctx.lineTo(-6, 6); ctx.lineTo(-11.5, 14); ctx.lineTo(-17, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 3.4; // sword
      ctx.beginPath(); ctx.moveTo(12, 6); ctx.lineTo(20, -12); ctx.stroke();
      break;
    }
    case 'archer': {
      robe(8, 11, -6, 19);
      head(-12);
      ctx.fillStyle = dark; // hood
      ctx.beginPath(); ctx.moveTo(-9, -8); ctx.quadraticCurveTo(0, -26, 10, -16); ctx.quadraticCurveTo(4, -10, 8, -6); ctx.lineTo(-9, -6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.4; // bow
      ctx.beginPath(); ctx.arc(13, 2, 15, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = '#f0e6cc'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(13 + 15 * Math.cos(-1.25), 2 + 15 * Math.sin(-1.25));
      ctx.lineTo(13 + 15 * Math.cos(1.25), 2 + 15 * Math.sin(1.25));
      ctx.stroke();
      ctx.fillStyle = '#8a6238'; // quiver
      ctx.save(); ctx.rotate(0.5); ctx.fillRect(-13, -12, 6, 15); ctx.restore();
      break;
    }
    case 'mage': case 'warlock': {
      robe(8, 15, -6, 20);
      head(-11);
      ctx.fillStyle = dark; // tall pointed hat
      ctx.beginPath();
      ctx.moveTo(-11, -14); ctx.lineTo(3, -34); ctx.lineTo(9, -13);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(-13, -15, 25, 4);
      if (unit.classKey === 'warlock') { // horns
        ctx.strokeStyle = '#d8c9a8'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-8, -16); ctx.quadraticCurveTo(-16, -22, -15, -29); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(8, -16); ctx.quadraticCurveTo(16, -22, 15, -29); ctx.stroke();
      }
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3; // staff
      ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(17, -16); ctx.stroke();
      ctx.fillStyle = unit.classKey === 'mage' ? '#ffb03b' : '#b07fe8';
      ctx.beginPath(); ctx.arc(17.5, -19, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(15.5, -21, 2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'cleric': {
      robe(9, 14, -6, 20);
      head(-13);
      ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.6; // halo
      ctx.beginPath(); ctx.ellipse(0, -23, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = PALETTE.emberDeep; // cross on robe
      ctx.fillRect(-2.4, -2, 4.8, 15);
      ctx.fillRect(-6.5, 2.5, 13, 4.4);
      ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 3; // mace
      ctx.beginPath(); ctx.moveTo(13, 10); ctx.lineTo(18, -4); ctx.stroke();
      ctx.fillStyle = '#c8d2dc';
      ctx.beginPath(); ctx.arc(18.5, -7, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'cavalry': {
      ctx.fillStyle = '#8a5a38'; // horse body
      ctx.beginPath(); ctx.ellipse(0, 9, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); // neck + head
      ctx.moveTo(12, 4); ctx.lineTo(24, -10); ctx.lineTo(30, -6); ctx.lineTo(19, 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5f3d22'; // mane + tail
      ctx.beginPath(); ctx.moveTo(14, 2); ctx.lineTo(24, -12); ctx.lineTo(20, 4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-19, 4); ctx.quadraticCurveTo(-27, 12, -24, 21); ctx.lineTo(-18, 14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6e472a'; ctx.lineWidth = 4.4; // legs
      for (const lx of [-13, -7, 9, 15]) { ctx.beginPath(); ctx.moveTo(lx, 15); ctx.lineTo(lx + (lx > 0 ? 2 : -2), 24); ctx.stroke(); }
      ctx.fillStyle = body; // saddle blanket + rider
      ctx.fillRect(-9, 0, 17, 9);
      robe(8, 10, -18, 2);
      head(-24, 6.8);
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(0, -26, 7.4, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 3; // lance
      ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(26, -22); ctx.stroke();
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath(); ctx.moveTo(19, -17); ctx.lineTo(26, -22); ctx.lineTo(24, -13); ctx.closePath(); ctx.fill();
      break;
    }
    case 'raider': {
      robe(10, 12, -6, 19);
      head(-13);
      ctx.fillStyle = dark; // spiked cap
      ctx.beginPath(); ctx.arc(0, -15, 8.5, Math.PI, 0); ctx.fill();
      for (const sx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(sx - 2.4, -21); ctx.lineTo(sx, -28); ctx.lineTo(sx + 2.4, -21); ctx.closePath(); ctx.fill(); }
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.4; // axe
      ctx.beginPath(); ctx.moveTo(11, 12); ctx.lineTo(18, -10); ctx.stroke();
      ctx.fillStyle = '#c8d2dc';
      ctx.beginPath(); ctx.moveTo(17, -14); ctx.quadraticCurveTo(28, -10, 26, 1); ctx.quadraticCurveTo(20, -4, 16, -3); ctx.closePath(); ctx.fill();
      break;
    }
    case 'crossbow': {
      robe(9, 12, -6, 19);
      head(-13);
      ctx.fillStyle = dark; // flat cap
      ctx.fillRect(-9, -19, 18, 5);
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.6; // crossbow
      ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(24, -2); ctx.stroke();
      ctx.beginPath(); ctx.arc(20, -1, 11, -1.5, 1.5); ctx.stroke();
      ctx.strokeStyle = '#f0e6cc'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(20, -12); ctx.lineTo(20, 10); ctx.stroke();
      break;
    }
    case 'brute': case 'warlord': {
      const big = unit.classKey === 'warlord' ? 1.18 : 1.08;
      ctx.scale(big, big);
      if (unit.classKey === 'warlord') { // cape
        ctx.fillStyle = '#6e1f1a';
        ctx.beginPath(); ctx.moveTo(-13, -8); ctx.lineTo(13, -8); ctx.lineTo(19, 21); ctx.lineTo(-19, 21); ctx.closePath(); ctx.fill();
      }
      robe(14, 16, -7, 19);
      ctx.fillStyle = dark; // huge pauldrons
      ctx.beginPath(); ctx.arc(-15, -6, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(15, -6, 8.5, 0, Math.PI * 2); ctx.fill();
      head(-14, 7.6);
      if (unit.classKey === 'warlord') { // horned crown
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(-8, -24, 16, 6);
        for (const sx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(sx - 2.6, -24); ctx.lineTo(sx, -31); ctx.lineTo(sx + 2.6, -24); ctx.closePath(); ctx.fill(); }
        ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(-8, -20); ctx.quadraticCurveTo(-18, -24, -17, -33); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(8, -20); ctx.quadraticCurveTo(18, -24, 17, -33); ctx.stroke();
      } else {
        ctx.fillStyle = '#2e2622';
        ctx.beginPath(); ctx.arc(0, -16, 8.6, Math.PI, 0); ctx.fill();
      }
      ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 4.6; // maul
      ctx.beginPath(); ctx.moveTo(16, 14); ctx.lineTo(24, -12); ctx.stroke();
      ctx.fillStyle = '#8d949c';
      roundRect(ctx, 16, -22, 15, 12, 3); ctx.fill();
      break;
    }
    default:
      robe(9, 12, -6, 19);
      head(-13);
  }
  ctx.restore();
}

function drawUnitOnBoard(ctx, state, unit) {
  const cx = BOARD_X + unit.px * TILE + TILE / 2;
  const cy = BOARD_Y + unit.py * TILE + TILE / 2 + 2;
  const acted = unit.side === 'player' && state.phase === 'player' && unit.acted;
  ctx.save();
  if (acted) ctx.globalAlpha = 0.52;
  if (unit.flash > 0) {
    ctx.fillStyle = `rgba(255,80,60,${unit.flash * 0.45})`;
    ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2); ctx.fill();
  }
  drawUnitFigure(ctx, unit, cx, cy, 0.94);
  ctx.restore();

  // HP bar
  const bw = 46, bx = cx - bw / 2, by = cy - 38;
  ctx.fillStyle = 'rgba(15,12,8,0.78)';
  roundRect(ctx, bx - 1.5, by - 1.5, bw + 3, 9, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#58c96a' : frac > 0.25 ? '#f2b13b' : '#e04a3a';
  if (frac > 0) { roundRect(ctx, bx, by, bw * frac, 6, 3); ctx.fill(); }
  ctx.fillStyle = '#fff';
  ctx.font = `bold 9.5px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}`, cx, by + 6.5);
  ctx.textAlign = 'left';

  // class letter badge
  ctx.fillStyle = unit.side === 'player' ? '#2456a8' : '#8c2b22';
  ctx.beginPath(); ctx.arc(cx + 21, cy + 20, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f7ecd2'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `bold 11px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(classOf(unit).letter, cx + 21, cy + 24);
  ctx.textAlign = 'left';

  if (unit.stunned) {
    ctx.fillStyle = PALETTE.gold;
    for (let i = 0; i < 3; i++) {
      const angle = state.time * 2.4 + (i * Math.PI * 2) / 3;
      drawStar(ctx, cx + Math.cos(angle) * 15, cy - 30 + Math.sin(angle) * 4, 5);
    }
  }
  if (acted) {
    ctx.fillStyle = 'rgba(240,240,240,0.92)';
    ctx.font = `bold 13px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('✓ done', cx, cy + 34);
    ctx.textAlign = 'left';
  }
}

// ---------- HUD panels ----------

function drawTopBar(state, ctx) {
  ctx.fillStyle = 'rgba(24,18,12,0.92)';
  ctx.fillRect(0, 0, VIEW_W, 84);
  ctx.fillStyle = PALETTE.emberDeep;
  ctx.fillRect(0, 82, VIEW_W, 3);
  // flame mark
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.moveTo(38, 18); ctx.quadraticCurveTo(52, 40, 44, 58);
  ctx.quadraticCurveTo(38, 66, 30, 58); ctx.quadraticCurveTo(24, 42, 38, 18);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(38, 36); ctx.quadraticCurveTo(45, 48, 40, 58);
  ctx.quadraticCurveTo(35, 61, 32, 55); ctx.quadraticCurveTo(30, 46, 38, 36);
  ctx.fill();
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = `bold 27px ${SERIF}`;
  ctx.fillText('EMBERFALL TACTICS', 62, 40);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `13px ${SANS}`;
  ctx.fillText('Turn-based tactics · 5 heroes · 3 missions · terrain, abilities & counters', 63, 62);

  const mission = state.mission;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 17px ${SERIF}`;
  ctx.fillText(mission.name, 700, 34);
  const phaseLabel = state.phase === 'player' ? 'PLAYER PHASE'
    : state.phase === 'enemy' ? 'ENEMY PHASE'
    : state.phase === 'victory' ? 'VICTORY' : state.phase === 'defeat' ? 'DEFEAT' : 'TITLE';
  ctx.fillStyle = state.phase === 'player' ? '#2c6e3e' : state.phase === 'enemy' ? '#8c2b22' : '#57452c';
  roundRect(ctx, 596, 44, 208, 30, 15); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 1.6;
  roundRect(ctx, 596, 44, 208, 30, 15); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `bold 16px ${SANS}`;
  ctx.fillText(`Turn ${state.turn} · ${phaseLabel}`, 700, 65);
  ctx.textAlign = 'left';

  ctx.fillStyle = PALETTE.textLight;
  ctx.font = `bold 16px ${SANS}`;
  ctx.fillText(`Score ${state.score}`, 1010, 36);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `13px ${SANS}`;
  const foes = state.units.filter((u) => u.side === 'enemy' && isAlive(u)).length;
  const heroes = state.units.filter((u) => u.side === 'player' && isAlive(u)).length;
  ctx.fillText(`Heroes ${heroes}/5 · Foes left ${foes}`, 1010, 58);
  drawButton(state, ctx, 'mute', 1172, 22, 88, 40, isMuted() ? '♪ Off' : '♪ On', { fontSize: 15 });
}

function drawObjectivePanel(state, ctx) {
  panelBox(ctx, PANEL_X, 96, PANEL_W, 62);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 14px ${SANS}`;
  ctx.fillText('OBJECTIVE', PANEL_X + 16, 118);
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = `16px ${SANS}`;
  wrapText(ctx, state.mission.objective, PANEL_X + 16, 140, PANEL_W - 32, 19, 1);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `12.5px ${SANS}`;
  ctx.fillText(`Campaign: mission ${state.missionIndex + 1} of 3`, PANEL_X + 300, 118);
}

function statCell(ctx, x, y, label, value) {
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `11.5px ${SANS}`;
  ctx.fillText(label, x, y);
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = `bold 17px ${SANS}`;
  ctx.fillText(String(value), x, y + 19);
}

function drawUnitPanel(state, ctx) {
  const y = 166;
  panelBox(ctx, PANEL_X, y, PANEL_W, 196);
  const unit = state.selected ?? state.hoverUnit;
  if (!unit) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 17px ${SERIF}`;
    ctx.fillText('The Ember Company', PANEL_X + 16, y + 30);
    ctx.fillStyle = PALETTE.textLight;
    ctx.font = `14.5px ${SANS}`;
    ctx.fillText('Click a hero (blue ring) to see move + attack range.', PANEL_X + 16, y + 54);
    const heroes = state.units.filter((u) => u.side === 'player');
    heroes.forEach((hero, i) => {
      const hy = y + 78 + i * 23;
      ctx.globalAlpha = isAlive(hero) ? 1 : 0.4;
      drawUnitFigure(ctx, hero, PANEL_X + 30, hy - 4, 0.42);
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.textLight;
      ctx.font = `bold 14px ${SANS}`;
      ctx.fillText(`${hero.name} · ${classOf(hero).name}`, PANEL_X + 58, hy + 1);
      ctx.fillStyle = PALETTE.textDim;
      ctx.font = `13px ${SANS}`;
      const status = !isAlive(hero) ? 'fallen' : hero.acted ? 'done' : 'ready';
      ctx.fillText(`HP ${hero.hp}/${hero.maxHp} · Mv ${hero.move} · Rng ${hero.minRange}-${hero.maxRange} · ${status}`, PANEL_X + 258, hy + 1);
    });
    return;
  }
  const def = classOf(unit);
  // portrait
  ctx.fillStyle = '#3d2f1e';
  roundRect(ctx, PANEL_X + 14, y + 14, 76, 76, 10); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? '#7db4ff' : '#ff8a7a';
  ctx.lineWidth = 2; roundRect(ctx, PANEL_X + 14, y + 14, 76, 76, 10); ctx.stroke();
  drawUnitFigure(ctx, unit, PANEL_X + 50, y + 58, 0.82);
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = `bold 21px ${SERIF}`;
  ctx.fillText(unit.name, PANEL_X + 104, y + 34);
  ctx.fillStyle = unit.side === 'player' ? '#9cc4ff' : '#ffb0a2';
  ctx.font = `bold 14px ${SANS}`;
  ctx.fillText(`${def.name} · ${unit.side === 'player' ? 'Ember Company' : 'Ashen host'}${unit.stunned ? ' · STUNNED' : ''}`, PANEL_X + 104, y + 55);
  // HP bar
  const bx = PANEL_X + 104, bw = PANEL_W - 122;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, bx, y + 64, bw, 15, 7); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#58c96a' : frac > 0.25 ? '#f2b13b' : '#e04a3a';
  if (frac > 0) { roundRect(ctx, bx, y + 64, bw * frac, 15, 7); ctx.fill(); }
  ctx.fillStyle = '#fff';
  ctx.font = `bold 12px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(`HP ${unit.hp} / ${unit.maxHp}`, bx + bw / 2, y + 76);
  ctx.textAlign = 'left';
  statCell(ctx, PANEL_X + 104, y + 102, 'ATTACK', unit.atk);
  statCell(ctx, PANEL_X + 180, y + 102, 'DEFENSE', unit.def);
  statCell(ctx, PANEL_X + 262, y + 102, 'MOVE', unit.move);
  statCell(ctx, PANEL_X + 330, y + 102, 'RANGE', `${unit.minRange}-${unit.maxRange}`);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `13px ${SANS}`;
  wrapText(ctx, def.blurb, PANEL_X + 16, y + 140, PANEL_W - 32, 16, 1);

  if (unit.side === 'player' && state.phase === 'player' && isAlive(unit)) {
    const ability = ABILITIES[def.ability];
    const cd = unit.cooldown;
    const pips = '●'.repeat(Math.max(0, ability.cooldown - cd)) + '○'.repeat(cd);
    drawButton(state, ctx, 'ability', PANEL_X + 14, y + 148, 212, 38,
      `1 · ${ability.name} ${cd > 0 ? `(cd ${cd})` : pips}`,
      { primary: state.abilityMode === def.ability, disabled: unit.acted || cd > 0, fontSize: 15 });
    drawButton(state, ctx, 'focus', PANEL_X + 234, y + 148, 104, 38, '2 · Focus',
      { disabled: unit.acted || unit.focused, fontSize: 14 });
    drawButton(state, ctx, 'guard', PANEL_X + 346, y + 148, 104, 38, '3 · Guard',
      { disabled: unit.acted || unit.guarded, fontSize: 14 });
  } else if (unit.side === 'player') {
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = `13.5px ${SANS}`;
    ctx.fillText(unit.acted ? 'This hero has acted this turn.' : 'Waiting for the player phase.', PANEL_X + 16, y + 168);
  }
}

function drawPreviewPanel(state, ctx) {
  const y = 370;
  panelBox(ctx, PANEL_X, y, PANEL_W, 148);
  const attacker = state.selected;
  const defender = state.previewTarget;
  if (attacker && defender && isAlive(defender)) {
    const options = state.abilityMode === 'charge'
      ? { powerBonus: attacker.tilesMovedThisTurn * 2, noCounter: false }
      : state.abilityMode === 'shieldBash' ? { damageScale: 0.6, noCounter: true } : {};
    const preview = previewDamage(state, attacker, defender, options);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 14px ${SANS}`;
    ctx.fillText(state.abilityMode ? `ABILITY PREVIEW — ${ABILITIES[state.abilityMode].name}` : 'DAMAGE PREVIEW — before you commit', PANEL_X + 16, y + 24);
    drawUnitFigure(ctx, attacker, PANEL_X + 44, y + 66, 0.8);
    ctx.fillStyle = PALETTE.textLight;
    ctx.font = `bold 14px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(attacker.name, PANEL_X + 44, y + 106);
    ctx.fillText(`HP ${attacker.hp}`, PANEL_X + 44, y + 124);
    ctx.fillStyle = PALETTE.ember;
    ctx.font = `bold 30px ${SERIF}`;
    ctx.fillText('➜', PANEL_X + 118, y + 74);
    ctx.fillStyle = '#ff9a8a';
    ctx.font = `bold 24px ${SANS}`;
    ctx.fillText(`${preview.damage} dmg`, PANEL_X + 196, y + 60);
    ctx.fillStyle = PALETTE.textLight;
    ctx.font = `bold 16px ${SANS}`;
    ctx.fillText(`${preview.hit}% hit${preview.magic ? ' · magic' : ''}`, PANEL_X + 196, y + 84);
    ctx.font = `13.5px ${SANS}`;
    ctx.fillStyle = preview.kills ? '#8fe89a' : PALETTE.textDim;
    ctx.fillText(preview.kills ? 'Lethal — no counter!' : preview.counter
      ? `Counter: ${preview.counter.damage} dmg · ${preview.counter.hit}%`
      : 'No counterattack', PANEL_X + 196, y + 106);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = `12.5px ${SANS}`;
    ctx.fillText(`defender on ${preview.defenderTerrain}`, PANEL_X + 196, y + 124);
    drawUnitFigure(ctx, defender, PANEL_X + 308, y + 66, 0.8);
    ctx.fillStyle = PALETTE.textLight;
    ctx.font = `bold 14px ${SANS}`;
    ctx.fillText(defender.name, PANEL_X + 308, y + 106);
    ctx.fillText(`HP ${defender.hp} → ${Math.max(0, defender.hp - preview.damage)}`, PANEL_X + 308, y + 124);
    ctx.textAlign = 'left';
    drawButton(state, ctx, 'confirmAttack', PANEL_X + 356, y + 40, 94, 52,
      state.abilityMode ? 'USE IT' : 'ATTACK', { primary: true, fontSize: 16 });
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = `11.5px ${SANS}`;
    ctx.fillText('or click foe again', PANEL_X + 356, y + 110);
    return;
  }
  // No preview: terrain inspector + legend.
  const hover = state.cursor;
  const key = terrainKeyAt(state, hover.x, hover.y);
  const terrain = TERRAIN[key];
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 14px ${SANS}`;
  ctx.fillText(`TERRAIN — ${terrain.name}`, PANEL_X + 16, y + 24);
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = `14px ${SANS}`;
  wrapText(ctx, terrain.blurb, PANEL_X + 16, y + 45, PANEL_W - 32, 17, 2);
  const legend = [
    ['#7fa653', 'Plains'], ['#35652c', 'Forest +def, cover'], ['#a8a05e', 'Hill +range'],
    ['#2e6da8', 'River impassable'], ['#8a6238', 'Bridge'], ['#948a78', 'Fort heals +4'],
  ];
  legend.forEach(([color, label], i) => {
    const lx = PANEL_X + 16 + (i % 3) * 152;
    const ly = y + 92 + Math.floor(i / 3) * 26;
    ctx.fillStyle = color;
    roundRect(ctx, lx, ly - 12, 18, 18, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1;
    roundRect(ctx, lx, ly - 12, 18, 18, 4); ctx.stroke();
    ctx.fillStyle = PALETTE.textLight;
    ctx.font = `12.5px ${SANS}`;
    ctx.fillText(label, lx + 24, ly + 2);
  });
}

function drawLogPanel(state, ctx) {
  const y = 526;
  panelBox(ctx, PANEL_X, y, PANEL_W, 66);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 12.5px ${SANS}`;
  ctx.fillText('BATTLE LOG', PANEL_X + 16, y + 20);
  ctx.font = `13.5px ${SANS}`;
  state.log.slice(-2).forEach((line, i) => {
    ctx.fillStyle = i === 1 || state.log.length === 1 ? PALETTE.textLight : PALETTE.textDim;
    ctx.fillText(line.length > 62 ? `${line.slice(0, 62)}…` : line, PANEL_X + 16, y + 40 + i * 18);
  });
}

// ---------- overlays ----------

function drawBanner(state, ctx) {
  if (state.bannerT <= 0 || !state.banner) return;
  const alpha = Math.min(1, state.bannerT * 2.2);
  ctx.save();
  ctx.globalAlpha = alpha;
  const w = 430, x = BOARD_X + (COLS * TILE - w) / 2, y = BOARD_Y + 14;
  ctx.fillStyle = state.banner.includes('ENEMY') ? 'rgba(110,28,20,0.92)' : 'rgba(28,74,44,0.92)';
  roundRect(ctx, x, y, w, 56, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, 56, 14); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `bold 28px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText(state.banner, x + w / 2, y + 38);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawTitleScreen(state, ctx) {
  ctx.fillStyle = 'rgba(16,11,7,0.72)';
  ctx.fillRect(0, 84, VIEW_W, VIEW_H - 84);
  const x = 150, y = 118, w = 680, h = 536;
  panelBox(ctx, x, y, w, h, '#241a10');
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ember;
  ctx.font = `bold 52px ${SERIF}`;
  ctx.fillText('EMBERFALL', x + w / 2, y + 70);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 30px ${SERIF}`;
  ctx.fillText('T A C T I C S', x + w / 2, y + 108);
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = `16.5px ${SANS}`;
  ctx.textAlign = 'left';
  wrapText(ctx, 'The Ashen host has crossed the river. Command five heroes — Knight, Archer, Mage, Cleric, Cavalry — across three missions of forest, hill, ford, and fort.',
    x + 60, y + 142, w - 120, 22, 3);
  ctx.textAlign = 'left';
  const lines = [
    'Blue tiles = where a hero can move · Red tiles = where they can strike',
    'Hover a foe for a damage preview: damage, hit %, and the counter',
    'Forest gives cover, hills extend range, forts heal — terrain is a weapon',
    'Abilities combine: stun with Shield Bash, then burn with Fireball',
    'Click / tap to select, move, attack · Arrows + Enter also play',
    'Tab next hero · 1 ability · 2 Focus · 3 Guard · 4 Potion · E end turn',
  ];
  ctx.font = `15.5px ${SANS}`;
  lines.forEach((line, i) => {
    ctx.fillStyle = PALETTE.ember;
    ctx.fillText('◆', x + 56, y + 216 + i * 27);
    ctx.fillStyle = PALETTE.textLight;
    ctx.fillText(line, x + 82, y + 216 + i * 27);
  });
  // hero line-up
  const showcase = ['knight', 'archer', 'mage', 'cleric', 'cavalry'];
  showcase.forEach((classKey, i) => {
    const ghost = { classKey, side: 'player' };
    drawUnitFigure(ctx, ghost, x + 130 + i * 108, y + 414, 1.05);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = `bold 13px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(CLASSES[classKey].name, x + 130 + i * 108, y + 458);
    ctx.textAlign = 'left';
  });
  drawButton(state, ctx, 'start', x + w / 2 - 150, y + 472, 300, 50, '▶  START MISSION 1', { primary: true, fontSize: 19 });
}

function drawEndScreen(state, ctx) {
  ctx.fillStyle = 'rgba(16,11,7,0.66)';
  ctx.fillRect(0, 84, VIEW_W, VIEW_H - 84);
  const x = 330, y = 150, w = 620, h = 420;
  panelBox(ctx, x, y, w, h, '#241a10');
  const victory = state.phase === 'victory';
  ctx.textAlign = 'center';
  ctx.fillStyle = victory ? PALETTE.gold : '#ff8a7a';
  ctx.font = `bold 48px ${SERIF}`;
  ctx.fillText(victory ? 'VICTORY!' : 'DEFEAT', x + w / 2, y + 72);
  ctx.fillStyle = PALETTE.textLight;
  ctx.font = `17px ${SANS}`;
  ctx.textAlign = 'left';
  const message = victory
    ? (state.missionIndex >= 2 ? 'The Warlord falls. The valley breathes again — campaign complete!' : `${state.mission.name} is won. The Company marches on.`)
    : 'The Ember Company has fallen. Re-form and try another plan.';
  wrapText(ctx, message, x + 50, y + 108, w - 100, 23, 2);
  if (victory) {
    ctx.fillStyle = PALETTE.ember;
    ctx.font = `34px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('★'.repeat(state.stars) + '☆'.repeat(3 - state.stars), x + w / 2, y + 176);
  }
  ctx.font = `17px ${SANS}`;
  const rows = [
    ['Turns taken', state.turn],
    ['Damage dealt', state.stats.damageDealt],
    ['Enemies defeated', state.stats.kills],
    ['Heroes lost', state.stats.unitsLost],
    ['Mission score', state.score],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 216 + i * 30;
    ctx.fillStyle = PALETTE.textDim;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 150, ry);
    ctx.fillStyle = PALETTE.textLight;
    ctx.font = `bold 17px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(value), x + w - 150, ry);
    ctx.font = `17px ${SANS}`;
  });
  ctx.textAlign = 'left';
  if (victory && state.missionIndex < 2) {
    drawButton(state, ctx, 'nextMission', x + 70, y + h - 66, 220, 48, 'NEXT MISSION ▶', { primary: true, fontSize: 17 });
    drawButton(state, ctx, 'restart', x + w - 290, y + h - 66, 220, 48, 'REPLAY MISSION', { fontSize: 16 });
  } else if (victory) {
    drawButton(state, ctx, 'restartCampaign', x + w / 2 - 140, y + h - 66, 280, 48, 'PLAY CAMPAIGN AGAIN', { primary: true, fontSize: 16 });
  } else {
    drawButton(state, ctx, 'restart', x + w / 2 - 140, y + h - 66, 280, 48, 'RETRY MISSION', { primary: true, fontSize: 17 });
  }
}

// ---------- main draw ----------

export function drawGame(state, ctx) {
  state.uiButtons = [];
  // backdrop: dusk gradient with ember specks
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#241a12');
  grad.addColorStop(1, '#171008');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(255,150,70,0.5)';
  for (let i = 0; i < 40; i++) {
    const ex = (tileHash(i, 7) * VIEW_W + state.time * (6 + i % 9)) % VIEW_W;
    const ey = VIEW_H - ((tileHash(i, 13) * VIEW_H + state.time * 14) % VIEW_H);
    ctx.beginPath(); ctx.arc(ex, ey, 1.4, 0, Math.PI * 2); ctx.fill();
  }

  drawTopBar(state, ctx);

  // board frame
  ctx.fillStyle = '#3a2a18';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state, x, y);

  // range overlays (translucent: the board shows through)
  if (state.selected && state.phase === 'player' && isReady(state.selected)) {
    if (!state.selected.moved && state.overlay) {
      for (const tile of state.overlay.attackTiles) {
        ctx.fillStyle = PALETTE.attackRed;
        ctx.fillRect(BOARD_X + tile.x * TILE + 1, BOARD_Y + tile.y * TILE + 1, TILE - 2, TILE - 2);
      }
      for (const tile of state.overlay.moveTiles.values()) {
        ctx.fillStyle = PALETTE.moveBlue;
        ctx.fillRect(BOARD_X + tile.x * TILE + 1, BOARD_Y + tile.y * TILE + 1, TILE - 2, TILE - 2);
        ctx.fillStyle = 'rgba(210,235,255,0.85)';
        ctx.beginPath();
        ctx.arc(tileCenterX(tile.x), tileCenterY(tile.y), 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (state.attackTilesNow) {
      for (const tile of state.attackTilesNow) {
        ctx.fillStyle = PALETTE.attackRed;
        ctx.fillRect(BOARD_X + tile.x * TILE + 1, BOARD_Y + tile.y * TILE + 1, TILE - 2, TILE - 2);
      }
    }
    // ability targeting area follows the cursor
    if (state.abilityMode && ['fireball', 'volley'].includes(state.abilityMode)) {
      for (const tile of abilityAreaTiles(state.abilityMode, state.cursor.x, state.cursor.y)) {
        if (tile.x < 0 || tile.y < 0 || tile.x >= COLS || tile.y >= ROWS) continue;
        ctx.fillStyle = 'rgba(255,140,40,0.5)';
        ctx.fillRect(BOARD_X + tile.x * TILE + 2, BOARD_Y + tile.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = '#ffb03b'; ctx.lineWidth = 2;
        ctx.strokeRect(BOARD_X + tile.x * TILE + 2, BOARD_Y + tile.y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    // path preview dots
    if (state.hoverPath && state.hoverPath.length > 1) {
      ctx.fillStyle = '#ffe9a8';
      for (const step of state.hoverPath.slice(1)) {
        ctx.beginPath();
        ctx.arc(tileCenterX(step.x), tileCenterY(step.y), 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#8a5a18'; ctx.lineWidth = 1.6; ctx.stroke();
      }
    }
    // selected ring, gently pulsing
    const sel = state.selected;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    const r = 27 + Math.sin(state.time * 5) * 2.4;
    ctx.beginPath();
    ctx.ellipse(BOARD_X + sel.px * TILE + TILE / 2, BOARD_Y + sel.py * TILE + TILE / 2 + 20, r, r * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // keyboard / hover cursor brackets
  if (state.phase === 'player') {
    const cx = BOARD_X + state.cursor.x * TILE, cy = BOARD_Y + state.cursor.y * TILE;
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    const L = 15;
    for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [TILE, 0, -1, 1], [0, TILE, 1, -1], [TILE, TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + ox + dx * L, cy + oy);
      ctx.lineTo(cx + ox, cy + oy);
      ctx.lineTo(cx + ox, cy + oy + dy * L);
      ctx.stroke();
    }
  }

  // units, back row first
  const sorted = [...state.units].filter(isAlive).sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnitOnBoard(ctx, state, unit);

  // combat effects: slashes, blasts, heal sparkles, arrows
  for (const fx of state.effects) {
    const cx = tileCenterX(fx.x), cy = tileCenterY(fx.y);
    const p = 1 - fx.t / fx.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, fx.t / fx.life);
    if (fx.type === 'blast') {
      ctx.fillStyle = 'rgba(255,140,40,0.55)';
      ctx.beginPath(); ctx.arc(cx, cy, 14 + p * 44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,140,0.8)';
      ctx.beginPath(); ctx.arc(cx, cy, 8 + p * 24, 0, Math.PI * 2); ctx.fill();
    } else if (fx.type === 'heal') {
      ctx.fillStyle = '#7de89a';
      for (let i = 0; i < 5; i++) {
        const hx = cx - 18 + i * 9, hy = cy + 16 - p * 44 - (i % 2) * 8;
        ctx.fillRect(hx - 2, hy - 6, 4, 12);
        ctx.fillRect(hx - 6, hy - 2, 12, 4);
      }
    } else if (fx.type === 'arrow') {
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tileCenterX(fx.fromX), tileCenterY(fx.fromY) - 14);
      ctx.lineTo(cx, cy - 10);
      ctx.stroke();
    } else { // slash
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx - 20 + p * 12, cy - 24);
      ctx.lineTo(cx + 14 + p * 12, cy + 18);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,160,80,0.8)'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 14 + p * 12, cy - 26);
      ctx.lineTo(cx + 20 + p * 12, cy + 14);
      ctx.stroke();
    }
    ctx.restore();
  }

  // floating combat text — damage numbers and explained misses
  ctx.textAlign = 'center';
  for (const floater of state.floaters) {
    const p = 1 - floater.t / floater.life;
    ctx.save();
    ctx.globalAlpha = Math.min(1, floater.t / (floater.life * 0.4));
    ctx.font = `bold ${floater.big ? 30 : 21}px ${SANS}`;
    const fx = tileCenterX(floater.x), fy = tileCenterY(floater.y) - 34 - p * 40;
    ctx.strokeStyle = 'rgba(20,12,6,0.9)';
    ctx.lineWidth = 4.5;
    ctx.strokeText(floater.text, fx, fy);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, fx, fy);
    ctx.restore();
  }
  ctx.textAlign = 'left';

  drawObjectivePanel(state, ctx);
  drawUnitPanel(state, ctx);
  drawPreviewPanel(state, ctx);
  drawLogPanel(state, ctx);

  // end turn / restart / potion row
  const readyCount = state.units.filter((u) => u.side === 'player' && isReady(u)).length;
  drawButton(state, ctx, 'endTurn', PANEL_X, 602, 316, 52,
    state.phase === 'player' ? `END TURN  (E) · ${readyCount} hero${readyCount === 1 ? '' : 'es'} ready`
      : state.phase === 'enemy' ? 'ENEMY PHASE…' : state.phase.toUpperCase(),
    { primary: state.phase === 'player', disabled: state.phase !== 'player' || state.busy, fontSize: 17 });
  drawButton(state, ctx, 'potion', PANEL_X + 326, 602, 138, 52,
    `4 · Potion${state.selected ? ` ×${state.selected.potions}` : ''}`,
    { disabled: !(state.selected && state.phase === 'player' && !state.selected.acted && state.selected.potions > 0), fontSize: 15 });

  // footer controls strip
  ctx.fillStyle = 'rgba(24,18,12,0.92)';
  ctx.fillRect(0, 668, VIEW_W, 52);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `13.5px ${SANS}`;
  ctx.fillText('Click/tap: select · move (blue) · attack (red)    Arrows/WASD: cursor    Enter: confirm    Tab: next hero    1 ability · 2 Focus · 3 Guard · 4 Potion · 5 Wait    E: end turn    Esc: cancel    R: restart', 24, 700);

  drawBanner(state, ctx);
  if (state.phase === 'title') drawTitleScreen(state, ctx);
  if (state.phase === 'victory' || state.phase === 'defeat') drawEndScreen(state, ctx);
}
