// What each player feels and shows: a short reaction after every point (body and face),
// focus and effort during the rally, a relaxed face between points. Pure logic, no drawing.
import { other } from './court.js';

/**
 * How `side` reacts to the point that just ended, or null while the point is still being played.
 * kind: champion / slump (match over), cheer / fist / nod (won the point),
 * headInHand / hips / sad (lost it). `t` = seconds since the point ended.
 */
export function reactionOf(game, side) {
  const lp = game.lastPoint;
  if (!lp || (game.phase !== 'point' && game.phase !== 'end')) return null;
  const t = (game.clock || 0) - lp.at, won = lp.side === side;
  if (game.phase === 'end') return { kind: game.match?.winner === side ? 'champion' : 'slump', t, won: game.match?.winner === side };
  if (won) {
    const winner = lp.hitter === side && lp.reason === 'không đỡ được'; // the other side couldn't get it back
    return { kind: winner && (lp.smash || lp.hits >= 8) ? 'cheer' : winner ? 'fist' : 'nod', t, won };
  }
  if (lp.whiff === side) return { kind: 'headInHand', t, won };
  return { kind: lp.hitter === side ? 'hips' : 'sad', t, won }; // own error / the other side's winner
}

const bump = (t, a, b, c, d) => (t <= a || t >= d ? 0 : t < b ? (t - a) / (b - a) : t <= c ? 1 : (d - t) / (d - c));

/**
 * The face now, as weights 0..1: smile, open (mouth), frown (annoyed), sad, focus (brows down, lips set).
 * `stroke` = { style, tau } of the swing in progress (tau = seconds from contact), if any.
 */
export function faceOf(game, side, stroke) {
  const f = { smile: 0, open: 0, frown: 0, sad: 0, focus: 0 };
  const r = reactionOf(game, side);
  if (r) {
    const t = r.t;
    switch (r.kind) {
      case 'champion': f.smile = 1; f.open = 0.45 + 0.35 * Math.abs(Math.sin(t * 3)); break;
      case 'cheer': f.smile = 1; f.open = 0.8 * bump(t, 0.05, 0.2, 0.9, 1.3); break;
      case 'fist': f.smile = 0.9; f.open = 0.55 * bump(t, 0.25, 0.4, 0.55, 0.7) + 0.45 * bump(t, 0.85, 0.95, 1.1, 1.25); break; // "Yes!" with each pump
      case 'nod': f.smile = 0.6; break;
      case 'hips': f.frown = 0.9; f.open = 0.15 * bump(t, 0.1, 0.3, 0.6, 0.9); break;
      case 'headInHand': f.frown = 0.5; f.sad = 0.5; f.open = 0.35 * bump(t, 0.05, 0.2, 0.7, 1.0); break;
      case 'sad': f.sad = 0.8; break;
      case 'slump': f.sad = 1; break;
    }
    return f;
  }
  if (stroke && stroke.tau > -0.45 && stroke.tau < 0.3) {
    f.focus = 1;
    if (stroke.style === 'smash' || stroke.style === 'drive') f.open = 0.5 * bump(stroke.tau, -0.08, 0, 0.1, 0.25); // a grunt at contact
    return f;
  }
  if (game.phase === 'rally') { f.focus = 0.45; return f; }
  f.smile = 0.2; // relaxed between points
  return f;
}

// how much there is to see: the camera goes to the bigger reaction
const DRAMA = { cheer: 5, champion: 5, headInHand: 4, fist: 3, hips: 2, slump: 2, nod: 1, sad: 1 };
export const CLOSE_UP_AFTER = 0.4; // s after the point: first see where the ball went

/**
 * Whose reaction the camera shows close up (TV style) during the pause after a point, or null
 * for the normal view. Match over: the winner, then the loser, taking turns.
 */
export function closeUpOf(game) {
  const lp = game.lastPoint;
  if (!lp) return null;
  const t = (game.clock || 0) - lp.at;
  if (t < CLOSE_UP_AFTER) return null;
  if (game.phase === 'end') { const w = game.match?.winner; return w ? (((t - CLOSE_UP_AFTER) % 5) < 2.5 ? w : other(w)) : null; }
  if (game.phase !== 'point' || game.timer < 0.08) return null; // back to the court just before the serve
  const a = DRAMA[reactionOf(game, 'P').kind], b = DRAMA[reactionOf(game, 'A').kind];
  return a > b ? 'P' : b > a ? 'A' : lp.side;
}
