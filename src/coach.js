import { COURT, other, sideOf } from './court.js';
import { costFor } from './shots.js';

const fromNet = (p) => Math.abs(p.y - COURT.NET);

/**
 * The textbook shot for `side` on the ball that is coming to them, or null
 * when there is nothing to suggest (not their ball, or not a rally).
 * Returns { kind, why }.
 */
export function suggestShot(game, side) {
  if (game.phase !== 'rally' || game.lastHitter === side || !game.lastHitter) return null;
  const b = game.ball, coming = side === 'P' ? b.vy > 0 || sideOf(b.y) === 'P' : b.vy < 0 || sideOf(b.y) === 'A';
  if (!coming) return null;
  const me = game.players[side], opp = game.players[other(side)];
  const myNet = fromNet(me), oppNet = fromNet(opp);
  let kind, why;
  if (game.rallyHits === 0) { kind = 'drive'; why = 'Trả giao sâu về cuối sân'; }
  else if (game.rallyHits === 1) { kind = 'drop'; why = 'Cú thứ 3: drop nhẹ vào bếp'; }
  else if (b.z > 1.3 && myNet < 5) { kind = 'drive'; why = 'Bóng cao: Drive thành cú đập (smash)'; }
  else if (myNet <= COURT.KITCHEN + 0.9 && oppNet <= COURT.KITCHEN + 1.2) { kind = 'dink'; why = 'Cả hai sát lưới: dink nhẹ'; }
  else if (oppNet <= COURT.KITCHEN + 1.2) { kind = myNet > 5 ? 'drop' : 'lob'; why = myNet > 5 ? 'Đối thủ sát lưới: drop vào bếp' : 'Đối thủ sát lưới: lob qua đầu'; }
  else if (oppNet > 5) { kind = 'drop'; why = 'Đối thủ ở cuối sân: thả ngắn'; }
  else { kind = 'drive'; why = 'Đánh sâu, an toàn'; }
  const afford = (k) => me.stamina >= costFor(k, me.power);
  if (!afford(kind)) { kind = afford('drive') ? 'drive' : 'dink'; why = 'Mệt rồi: đánh nhẹ cho đỡ tốn sức'; }
  return { kind, why };
}
