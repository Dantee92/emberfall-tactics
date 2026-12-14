// Emberfall Tactics — mouse, touch, and keyboard input. Every control named in
// the README is wired here: click/tap, arrows/WASD cursor, Enter confirm,
// Esc cancel, Tab cycle heroes, 1-7 actions/items, E end turn, C campaign,
// R restart, M mute. Music starts on the first gesture (autoplay rules).
import { VIEW_W, VIEW_H, TILE, BOARD_X, BOARD_Y, COLS, ROWS } from './config.js';
function pointerPosition(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W, y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}
export function tileFromPoint(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE); const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null; return { x, y };
}
export function attachInput(canvas, state, handlers) {
  canvas.addEventListener('pointermove', (event) => {
    const pos = pointerPosition(canvas, event); state.mouse = pos; const tile = tileFromPoint(pos.x, pos.y);
    if (tile) handlers.onHover(tile.x, tile.y); });
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault(); canvas.focus(); const pos = pointerPosition(canvas, event); state.mouse = pos;
    const button = [...state.uiButtons].reverse()
      .find((b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
    if (button) { handlers.onButton(button.id); return; }
    const tile = tileFromPoint(pos.x, pos.y); if (tile) handlers.onTileClick(tile.x, tile.y); });
  canvas.addEventListener('keydown', (event) => {
    const key = event.key; const handled = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', ' '].includes(key);
    if (handled) event.preventDefault(); handlers.onKey(key); });
}

