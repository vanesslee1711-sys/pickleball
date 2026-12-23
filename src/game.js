import { COURT, clamp, other } from './court.js';
import { makeRng, rand } from './rng.js';
import { stepBall, aimShot } from './physics.js';
import { createMatch, awardPoint, judgeBounce, netFault, serveSetup, serveTarget, serviceBox, canHit } from './rules.js';
import { SHOTS, SWEET, HANDS, SMASH_Z, CHARGE_TIME, chargeOff, planShot, spend, regen, moveFactor, clampPower, DEFAULT_POWER } from './shots.js';
import { LEVELS, ladderLevel, LADDER_STAGES, moveTarget, aiShot } from './ai.js';
import { predictSpot, predictAirSpot, predictVolleySpot, handOf, qualityOf, standFor, contactPoint, smashStand, smashContact, SMASH_TOP } from './controls.js';

const REACH_HUMAN = 1.15, REACH_AI = 1.0, RUN = 5.2;
const POINT_PAUSE = 2.0, AI_SERVE_DELAY = 1.1;

export function createGame({ mode = 'ai', level = 'tb', stage = 1, power = DEFAULT_POWER, seed = Date.now(), assist = null } = {}) {
  const ladder = mode === 'ladder';
  const ai = ladder ? ladderLevel(stage) : LEVELS[level];
  const game = {
    ai, levelName: ai.name, stage: ladder ? Math.max(1, Math.min(LADDER_STAGES, stage)) : null, target: ladder ? 7 : 11,
    mode, level, rng: makeRng(seed), clock: 0, spot: null, // joystick to run, buttons to pick the shot
    phase: 'serve', match: createMatch(ladder ? 7 : 11),
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 },
    players: { P: newPlayer(), A: newPlayer() },
    lastHitter: null, bounces: 0, rallyHits: 0, best: 0, timer: 0, msg: '',
    hard: false, aiReply: undefined, events: [],
  };
  game.assist = { run: !!assist?.run, swing: !!assist?.swing }; // options: run to the ball, swing by itself
  game.players.P.power = game.players.A.power = clampPower(power);
  setupServe(game);
  game.step = (dt, inputs) => step(game, dt, inputs);
  game.setPower = (n) => { game.players.P.power = game.players.A.power = clampPower(n); };
  return game;
}
function ladderEndMsg(stage, winner) {
  if (winner !== 'P') return `Máy thắng! Thử lại bậc ${stage}`;
  return stage >= LADDER_STAGES ? `Bạn đã chinh phục cả ${LADDER_STAGES} bậc!` : `Bạn thắng! Lên bậc ${stage + 1}`;
}
const newPlayer = () => ({ x: 3.05, y: 12, stamina: 100, shot: 'drive', hand: 'fh', swing: 0, queued: null, aim: null, locked: false, lastD: Infinity, auto: false, whiffAt: -1, charge: null, charging: false });
const isHuman = (game, side) => side === 'P' || game.mode === 'local2';

function label(game, side) {
  if (game.mode === 'local2') return side === 'P' ? 'người dưới' : 'người trên';
  return side === 'P' ? 'bạn' : 'máy';
}

function setupServe(game) {
  const s = serveSetup(game.match);
  for (const side of ['P', 'A']) Object.assign(game.players[side], s[side], { swing: 0, queued: null, aim: null, locked: false, lastD: Infinity, auto: false, whiffAt: -1, charge: null, charging: false });
  Object.assign(game.ball, s.ball, { vx: 0, vy: 0, vz: 0 });
  game.phase = 'serve'; game.lastHitter = null; game.bounces = 0; game.rallyHits = 0;
  game.hard = false; game.aiReply = undefined; game.serveBox = serviceBox(game.match); game.spot = game.spotGround = game.spotAir = game.spotVolley = null;
  const server = game.match.server;
  game.timer = isHuman(game, server) ? 0 : AI_SERVE_DELAY;
  game.msg = isHuman(game, server)
    ? (game.mode === 'local2' ? `Lượt giao của ${label(game, server)} · chạm để giao` : 'Chạm để giao bóng')
    : 'Máy giao bóng';
}

function newMatch(game) {
  game.match = createMatch(game.target);
  game.players.P.stamina = game.players.A.stamina = 100;
  game.players.P.shot = game.players.A.shot = 'drive';
  setupServe(game);
}

function float(game, text, side) {
  const p = game.players[side];
  game.events.push({ type: 'float', text, x: p.x, y: p.y + (side === 'P' ? -0.8 : 0.8) });
}

/** Send the ball. `o` = { kind, spin, clear, hand } from the shot that was picked (all optional). */
function launch(game, side, tx, ty, speed, minT, hard, o = {}) {
  const { kind = null, spin = 0, clear = 0.25, hand = null } = o;
  const z0 = game.ball.z, volley = game.bounces === 0;
  aimShot(game.ball, tx, ty, speed, minT, spin, clear);
  const wasRally = game.phase === 'rally';
  game.phase = 'rally';
  game.lastHitter = side; game.bounces = 0; game.hard = !!hard; game.aiReply = undefined;
  const hitter = game.players[side];
  // how the body moves for this hit: the hand the player chose, or the natural one for the computer
  const style = wasRally ? strokeStyle(kind, z0, Math.abs(hitter.y - COURT.NET), speed, volley) : 'serve';
  const backhand = style === 'smash' || style === 'serve' ? false : hand ? hand === 'bh' : useBackhand(style, side, hitter, game.ball);
  hitter.swing = 0.32; hitter.backhand = backhand;
  hitter.stroke = { style, backhand, kind, at: game.clock, z: game.ball.z };
  // the circle on the court: where the other player should stand to meet this ball
  const recv = other(side), sp = predictSpot(game.ball, recv);
  game.spot = game.spotGround = sp ? { side: recv, x: sp.x, y: sp.y, z: sp.z, at: game.clock + sp.t, dur: sp.t } : null;
  // a high ball can also be smashed out of the air (not the return or third shot: they must bounce)
  const air = wasRally && game.rallyHits >= 1 ? predictAirSpot(game.ball, recv) : null;
  game.spotAir = air ? { side: recv, x: air.x, y: air.y, z: air.z, at: game.clock + air.t, dur: air.t, air: true } : null;
  // ...and a lower ball can be volleyed from outside the kitchen by a player near its path
  const vo = wasRally && game.rallyHits >= 1 && sp ? predictVolleySpot(game.ball, recv, game.players[recv], RUN) : null;
  game.spotVolley = vo ? { side: recv, x: vo.x, y: vo.y, z: vo.z, at: game.clock + vo.t, dur: vo.t, volley: true } : null;
  game.events.push({ type: 'hit', side });
  if (wasRally) {
    game.rallyHits++;
    if (game.rallyHits % 5 === 0) game.events.push({ type: 'float', text: `Chuỗi ${game.rallyHits}!`, x: game.ball.x, y: game.ball.y });
  }
}

/**
 * Body motion for a hit, the way real players move for each shot (drawing only).
 * `kind` = the shot picked (drive/dink/drop/lob/flick) or null; `z` = contact height (m);
 * `fromNet` = metres from the net; `volley` = ball not bounced yet.
 *  - a high ball: overhead smash on Drive/Flick, a soft block on Dink/Drop, Lob stays a lob
 *  - Drive in the air at the net is a punch volley; Flick from a ball above the waist is a punch
 *  - a Drop played from the kitchen line is really a dink
 */
export function strokeStyle(kind, z, fromNet, speed = 10, volley = false) {
  const atNet = fromNet < 3.1, air = volley && z > 0.45;
  if (z > SMASH_Z) return kind === 'dink' || kind === 'drop' ? 'block' : kind === 'lob' ? 'lob' : 'smash';
  if (kind === 'lob') return 'lob';
  if (kind === 'dink') return air ? 'block' : 'dink';
  if (kind === 'drop') return air ? 'block' : atNet ? 'dink' : 'drop';
  if (kind === 'flick') return z < 1 ? 'flick' : 'punch';
  if (kind === 'drive') return air ? 'punch' : 'drive';
  if (air) return speed < 8 ? 'block' : 'punch';
  if (atNet) return speed < 8 ? 'dink' : 'flick';
  return speed < 7.5 ? 'drop' : 'drive';
}

/** Flicks and punches at the net go to the backhand unless the ball is clearly on the forehand side. */
export function useBackhand(style, side, player, ball) {
  if (style === 'smash' || style === 'serve') return false;
  const dx = (side === 'P' ? 1 : -1) * (ball.x - player.x); // + = forehand side
  if (style === 'flick' || style === 'punch' || style === 'block') return dx < 0.3;
  return dx < 0;
}

/** A human hit with the shot picked on the buttons, aimed by the drag; `dist` = body-to-ball at contact. */
/** A human hit with the shot picked on the buttons, on the chosen hand, aimed by the drag; `dist` = ball to the ideal contact point. */
function humanHit(game, side, dist) {
  const p = game.players[side], kind = p.queued || p.shot, q = qualityOf(dist + 0.15, REACH_HUMAN);
  const plan = planShot(kind, p, aimFor(game, side, p.aim), p.stamina, game.rng, side, p.power, q, game.ball.z, p.charge);
  const hand = plan.smash ? 'Đập' : HANDS[p.hand];
  p.stamina = spend(p.stamina, kind, p.power);
  if (plan.tired) float(game, 'Mệt quá!', side);
  else if (plan.off < 0) float(game, `Non tay! ${SHOTS[kind].name} ngắn`, side);
  else if (plan.off > 0) float(game, `Quá tay! ${SHOTS[kind].name} dài`, side);
  else float(game, `${hand} · ${plan.smash ? 'Smash' : SHOTS[kind].name} ${Math.round(q * 100)}%`, side);
  game.events.push({ type: 'quality', side, kind, hand, q, charge: p.charge, off: plan.off });
  p.lastCharge = { kind, c: p.charge, off: plan.off, at: game.clock };
  p.queued = null; p.aim = null; p.locked = false; p.lastD = Infinity; p.charge = null; p.charging = false;
  launch(game, side, plan.tx, plan.ty, plan.speed, plan.minT, plan.hard, { kind, spin: plan.spin, clear: plan.clear, hand: p.hand });
}

/** Real players can't hit a ball on the backhand side with a forehand swing (or the other way round); overheads are fine. */
export function wrongHand(side, p, ball) {
  if (ball.z > SMASH_Z) return false;
  const dx = (side === 'P' ? 1 : -1) * (ball.x - p.x); // + = forehand side
  return p.hand === 'bh' ? dx > 0.12 : dx < -0.12;
}

/** Swung with the wrong hand: the paddle misses and the ball goes by. */
function whiff(game, side) {
  const p = game.players[side], kind = p.queued, bh = p.hand === 'bh';
  p.swing = 0.32; p.backhand = bh;
  p.stroke = { style: strokeStyle(kind, game.ball.z, Math.abs(p.y - COURT.NET), 10, game.bounces === 0), backhand: bh, kind, at: game.clock };
  p.queued = null; p.aim = null; p.locked = false; p.lastD = Infinity; p.whiffAt = game.rallyHits; p.charge = null; p.charging = false;
  float(game, bh ? 'Trượt! Bóng bên thuận tay' : 'Trượt! Bóng bên trái tay', side);
  game.events.push({ type: 'whiff', side });
}

/** Target from the drag on the button (screen direction = court direction); no drag = away from the opponent. */
export function aimFor(game, side, aim) {
  const opp = game.players[other(side)], r = game.rng;
  let tx, d = rand(r, 0.6, 4.2);
  if (aim?.tx != null) tx = clamp(aim.tx, 0.35, COURT.W - 0.35); // the mouse points straight at it
  else if (aim && Math.abs(aim.x) > 0.15) tx = clamp(3.05 + aim.x * 2.75, 0.35, COURT.W - 0.35);
  else tx = opp.x > 3.05 ? rand(r, 0.5, 2.4) : rand(r, 3.7, 5.6);
  if (aim && Math.abs(aim.y) > 0.15) d = clamp(2.4 - (side === 'P' ? -aim.y : aim.y) * 1.9, 0.5, 4.4);
  return { tx, ty: side === 'P' ? d : COURT.L - d, speed: rand(r, 9, 12) };
}

function endPoint(game, result) {
  if (game.phase !== 'rally') return;
  const scored = awardPoint(game.match, result.winner);
  game.best = Math.max(game.best, game.rallyHits);
  game.phase = 'point'; game.timer = POINT_PAUSE;
  // what the players react to (mood.js): who hit last, a smash, a whiff, a long rally
  const lh = game.lastHitter, loser = other(result.winner), lp = game.players[loser];
  game.lastPoint = { side: result.winner, reason: result.reason, at: game.clock, hitter: lh, hits: game.rallyHits,
    smash: !!lh && game.players[lh].stroke?.style === 'smash', whiff: lp.whiffAt >= 0 && lp.whiffAt === game.rallyHits ? loser : null };
  game.msg = scored ? `Điểm cho ${label(game, result.winner)} · ${result.reason}`
    : `Đổi giao, ${label(game, result.winner)} giao · ${result.reason}`;
  game.events.push({ type: 'point', side: result.winner, reason: result.reason });
}

function moveToward(p, t, speed, dt) {
  const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy);
  if (d < 0.02) return;
  const m = Math.min(d, speed * dt);
  p.x += (dx / d) * m; p.y += (dy / d) * m;
}

function clampToHalf(p, side) {
  p.x = clamp(p.x, -1.3, COURT.W + 1.3);
  p.y = side === 'P' ? clamp(p.y, COURT.NET + 0.4, 15.2) : clamp(p.y, -1.8, COURT.NET - 0.4);
}

const hitArgs = (game, side, reach) => ({ side, pos: game.players[side], ball: game.ball, lastHitter: game.lastHitter, bounces: game.bounces, rallyHits: game.rallyHits, reach });

function stepSide(game, side, inp, dt) {
  const p = game.players[side];
  if (!isHuman(game, side)) {
    moveToward(p, moveTarget(side, game.ball, game), game.ai.speed, dt);
    if (game.phase === 'rally' && canHit(hitArgs(game, side, REACH_AI))) {
      if (game.aiReply === undefined) game.aiReply = aiShot(game.ai, game.ball, game.players[other(side)], game.hard, game.rng, p);
      const s = game.aiReply;
      if (s) launch(game, side, s.tx, s.ty, s.speed, s.minT ?? 0.45, s.hard, { kind: s.kind, spin: s.spin, clear: s.clear });
    }
    return;
  }
  // a shot button picks the shot; holding and dragging aims; letting go locks the direction
  // holding the button fills the power bar; letting go sets it (and locks the aim)
  const press = inp.press === 'current' ? p.shot : inp.press; // a mouse click hits with the shot picked
  if (press && SHOTS[press]) { p.queued = p.shot = press; p.aim = inp.aim || { x: 0, y: 0 }; p.locked = false; p.charge = 0; p.charging = true; }
  if (inp.aim && p.queued && !p.locked) p.aim = inp.aim;
  p.aimLive = inp.aimLive; // (drawn as the aim marker)
  if (inp.aimLive && p.queued) p.aim = inp.aimLive; // the mouse keeps aiming until the hit
  // "Tự vung vợt": the ball coming to you queues the shot picked, with the power in the green zone
  const sp0 = game.spot;
  if (game.assist?.swing && !p.queued && game.phase === 'rally' && sp0 && sp0.side === side && game.lastHitter !== side && p.whiffAt !== game.rallyHits) {
    const [lo, hi] = SWEET[p.shot] || SWEET.drive;
    p.queued = p.shot; p.aim = inp.aimLive || null; p.locked = true; p.charge = (lo + hi) / 2; p.charging = false;
  }
  if (p.charging) p.charge = Math.min(1, p.charge + dt / CHARGE_TIME);
  if (typeof inp.power === 'number' && p.queued) { p.charge = inp.power; p.charging = false; } // scripted players
  if (inp.release && p.queued) { p.locked = true; p.charging = false; }
  // In the air or after the bounce? Drive/Flick on a high ball smashes it out of the air; otherwise a
  // player nearer to where the ball can be volleyed than to where it bounces takes it as a volley
  const inAir = game.bounces === 0 && game.lastHitter !== side && game.spotGround?.side === side;
  if (inAir && (game.spotAir || game.spotVolley)) {
    const smash = game.spotAir && (p.queued === 'drive' || p.queued === 'flick');
    const near = (s) => Math.hypot(p.x - s.x, p.y - s.y);
    const vo = game.spotVolley, volley = vo && near(standFor(side, vo, p.hand)) < near(standFor(side, game.spotGround, p.hand)) - 0.3;
    game.spot = smash ? game.spotAir : volley ? vo : game.spotGround;
  } else if ((game.spot?.air || game.spot?.volley) && game.bounces > 0) game.spot = game.spotGround; // too late: it bounced
  const speed = RUN * moveFactor(p.stamina), sp = game.spot;
  p.auto = false;
  if (inp.joy) { p.x += inp.joy.x * speed * dt; p.y += inp.joy.y * speed * dt; }
  else if ((p.queued || game.assist?.run) && sp && sp.side === side && game.lastHitter !== side) { moveToward(p, sp.air ? smashStand(side, sp) : standFor(side, sp, p.hand), speed, dt); p.auto = true; } // "Vào vị trí": ball to the chosen hand
  clampToHalf(p, side);
  // the hit happens when the ball is closest to the body (or very close), only with a shot picked;
  // canHit refuses volleys from the kitchen: the player waits for the bounce there
  const overhead = game.spot?.air && game.spot.side === side && game.bounces === 0;
  if (game.phase === 'rally' && canHit({ ...hitArgs(game, side, REACH_HUMAN), zMax: overhead ? SMASH_TOP : 2.0 })) {
    // a high ball is taken overhead in front of the body, otherwise at the side of the chosen hand
    const c = game.ball.z > SMASH_Z ? smashContact(side, p) : contactPoint(side, p, p.hand);
    const d = Math.hypot(game.ball.x - c.x, game.ball.y - c.y);
    // swing when the ball is closest to the paddle; while still running into position, keep running
    // until the ball is level with the body, so a sideways run doesn't fire the swing early
    const level = (side === 'P' ? 1 : -1) * (game.ball.y - p.y) >= -0.05; // ball level with the body: last chance
    if (p.queued && p.whiffAt !== game.rallyHits && (d < 0.18 || level || (d > p.lastD && !p.auto))) {
      if (wrongHand(side, p, game.ball)) whiff(game, side);
      else humanHit(game, side, Math.min(d, p.lastD));
    }
    else p.lastD = d;
  } else p.lastD = Infinity;
  p.stamina = regen(p.stamina, dt, game.phase === 'rally');
}

const IDLE = { joy: null, press: null, aim: null, aimLive: null, release: false, tap: false, hand: false, power: null };
/** Accepts the input shape from input.js; `shot` (a key pick) counts as a press. */
function norm(i) {
  if (!i) return IDLE;
  const o = { ...IDLE, ...i };
  if (!o.press && i.shot) { o.press = i.shot; o.release = true; }
  return o;
}

export function step(game, dt, inputs) {
  const inP = norm(inputs.P), inA = game.mode === 'local2' ? norm(inputs.A) : norm(null);
  game.clock += dt;
  for (const s of ['P', 'A']) game.players[s].swing = Math.max(0, game.players[s].swing - dt);
  // Thuận tay / Trái tay switch: works any time and stays until pressed again
  for (const s of ['P', 'A']) if (isHuman(game, s) && (s === 'P' ? inP : inA).hand) { const p = game.players[s]; p.hand = p.hand === 'bh' ? 'fh' : 'bh'; }
  // a press swings the paddle when no ball is on its way (the real swing comes with the hit)
  if (game.phase !== 'end') for (const s of ['P', 'A']) {
    const inp = s === 'P' ? inP : inA;
    if (isHuman(game, s) && (inp.tap || inp.press) && !(game.phase === 'rally' && game.spot?.side === s)) { const pl = game.players[s], bh = pl.hand === 'bh'; pl.swing = 0.32; pl.backhand = bh; pl.stroke = { style: 'drive', backhand: bh, at: game.clock }; }
  }

  if (game.phase === 'end') { if (inP.tap || inA.tap) newMatch(game); return; }

  if (game.phase === 'serve') {
    const server = game.match.server, inp = server === 'P' ? inP : inA;
    if (isHuman(game, server)) {
      if (inp.tap) {
        const t = serveTarget(game.match, game.rng);
        launch(game, server, t.tx, t.ty, t.speed, 0.45, false);
      }
    } else if ((game.timer -= dt) <= 0) {
      const t = serveTarget(game.match, game.rng);
      launch(game, server, t.tx, t.ty, t.speed, 0.45, false);
    }
    for (const s of ['P', 'A']) if (isHuman(game, s)) {
      const inp2 = s === 'P' ? inP : inA, p = game.players[s];
      p.stamina = regen(p.stamina, dt, false);
    }
    return;
  }

  // ball keeps flying during the point pause so a net ball drops naturally
  const r = stepBall(game.ball, dt);
  if (game.phase === 'point') {
    if ((game.timer -= dt) <= 0) {
      if (game.match.winner) {
        game.phase = 'end';
        const w = game.match.winner;
        game.msg = game.mode === 'local2' ? `${w === 'P' ? 'Người dưới' : 'Người trên'} thắng!`
          : game.mode === 'ladder' ? ladderEndMsg(game.stage, w)
          : (w === 'P' ? 'Bạn thắng!' : 'Máy thắng!');
        game.events.push({ type: 'end', side: w });
      } else setupServe(game);
    }
    return;
  }
  if (r.net) { game.events.push({ type: 'net' }); endPoint(game, netFault(game.lastHitter)); return; }
  if (r.bounced) {
    game.events.push({ type: 'bounce' });
    const serveBox = game.rallyHits === 0 ? game.serveBox : null;
    const verdict = judgeBounce({ x: game.ball.x, y: game.ball.y, lastHitter: game.lastHitter, bounces: game.bounces, serveBox });
    game.bounces++;
    if (verdict) { endPoint(game, verdict); return; }
  }
  stepSide(game, 'A', inA, dt);
  if (game.phase === 'rally') stepSide(game, 'P', inP, dt);
}
