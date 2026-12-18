// Board surfaces for Chess and Checkers: painted wood and marble (made with ElevenLabs) or the flat classic colours.
// Picked per device; each square shows a different patch of the texture so it reads as real inlay.
import { h } from './ui.js';

export const BOARD_SKINS = { wood: 'Wood', marble: 'Marble', classic: 'Classic' };
const KEY = 'gn.boardSkin';
export function boardSkin() { try { const v = localStorage.getItem(KEY); return BOARD_SKINS[v] ? v : 'wood'; } catch { return 'wood'; } }

// inline style for square i: where in the texture it sits
export const sqStyle = i => ({ backgroundPosition: `${(i * 53) % 100}% ${(i * 31 + 17) % 100}%` });

export function skinPicker(ctx, store) {
  const cur = boardSkin();
  const row = h('div', { class: 'crib-skins', role: 'group', 'aria-label': 'Board' }, Object.entries(BOARD_SKINS).map(([id, name]) =>
    h('button', { class: 'chip' + (id === cur ? ' on' : ''), 'aria-pressed': String(id === cur), onclick: () => { try { localStorage.setItem(KEY, id); } catch { } ctx.rerender(); } }, name)));
  return h('details', { class: 'crib-pick b8-pick', open: !!store.boardPick, ontoggle: e => { store.boardPick = e.target.open; } }, h('summary', null, `Board: ${BOARD_SKINS[cur]}`), row);
}

// Chess piece sets: carved wood (painted with ElevenLabs, cut from tools/art/chess) or the flat line set.
export const PIECE_SETS = { carved: 'Carved', flat: 'Flat' };
const PKEY = 'gn.pieceSet';
export function pieceSet() { try { const v = localStorage.getItem(PKEY); return PIECE_SETS[v] ? v : 'carved'; } catch { return 'carved'; } }
export function piecePicker(ctx, store) {
  const cur = pieceSet();
  const row = h('div', { class: 'crib-skins', role: 'group', 'aria-label': 'Pieces' }, Object.entries(PIECE_SETS).map(([id, name]) =>
    h('button', { class: 'chip' + (id === cur ? ' on' : ''), 'aria-pressed': String(id === cur), onclick: () => { try { localStorage.setItem(PKEY, id); } catch { } ctx.rerender(); } }, name)));
  return h('details', { class: 'crib-pick b8-pick', open: !!store.piecePick, ontoggle: e => { store.piecePick = e.target.open; } }, h('summary', null, `Pieces: ${PIECE_SETS[cur]}`), row);
}
