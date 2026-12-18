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
  if (game.rallyHits === 0) { kind = 'bt'; why = 'Trả giao sâu về cuối sân'; }
  else if (game.rallyHits === 1) { kind = 'tha'; why = 'Cú thứ 3: thả nhẹ vào bếp'; }
  else if (b.z > 1.3 && myNet < 5) { kind = 'manh'; why = 'Bóng cao: đập mạnh'; }
  else if (myNet <= COURT.KITCHEN + 0.9 && oppNet <= COURT.KITCHEN + 1.2) { kind = 'tha'; why = 'Cả hai sát lưới: dink nhẹ'; }
  else if (oppNet <= COURT.KITCHEN + 1.2) { kind = 'bong'; why = 'Đối thủ sát lưới: lốp bổng qua đầu'; }
  else if (oppNet > 5) { kind = 'tha'; why = 'Đối thủ ở cuối sân: thả ngắn'; }
  else { kind = 'bt'; why = 'Đánh sâu, an toàn'; }
  const afford = (k) => me.stamina >= costFor(k, me.power);
  if (!afford(kind)) { kind = afford('bt') ? 'bt' : 'tha'; why = 'Mệt rồi: đánh nhẹ cho đỡ tốn sức'; }
  return { kind, why };
}
