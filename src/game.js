import { COURT, clamp, other } from './court.js';
import { makeRng, rand } from './rng.js';
import { stepBall, aimShot } from './physics.js';
import { createMatch, awardPoint, judgeBounce, netFault, serveSetup, serveTarget, serviceBox, canHit } from './rules.js';
import { SHOTS, planShot, spend, regen, moveFactor, clampPower, DEFAULT_POWER } from './shots.js';
import { LEVELS, ladderLevel, LADDER_STAGES, moveTarget, aiShot } from './ai.js';
import { predictSpot, handOf, qualityOf } from './controls.js';

const REACH_HUMAN = 1.15, REACH_AI = 1.0, RUN = 5.2;
const POINT_PAUSE = 1.5, AI_SERVE_DELAY = 1.1;

export function createGame({ mode = 'ai', level = 'tb', stage = 1, power = DEFAULT_POWER, seed = Date.now() } = {}) {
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
const newPlayer = () => ({ x: 3.05, y: 12, stamina: 100, shot: 'bt', swing: 0, queued: null, aim: null, locked: false, lastD: Infinity, auto: false });
const isHuman = (game, side) => side === 'P' || game.mode === 'local2';

function label(game, side) {
  if (game.mode === 'local2') return side === 'P' ? 'người dưới' : 'người trên';
  return side === 'P' ? 'bạn' : 'máy';
}

function setupServe(game) {
  const s = serveSetup(game.match);
  for (const side of ['P', 'A']) Object.assign(game.players[side], s[side], { swing: 0, queued: null, aim: null, locked: false, lastD: Infinity, auto: false });
  Object.assign(game.ball, s.ball, { vx: 0, vy: 0, vz: 0 });
  game.phase = 'serve'; game.lastHitter = null; game.bounces = 0; game.rallyHits = 0;
  game.hard = false; game.aiReply = undefined; game.serveBox = serviceBox(game.match); game.spot = null;
  const server = game.match.server;
  game.timer = isHuman(game, server) ? 0 : AI_SERVE_DELAY;
  game.msg = isHuman(game, server)
    ? (game.mode === 'local2' ? `Lượt giao của ${label(game, server)} · chạm để giao` : 'Chạm để giao bóng')
    : 'Máy giao bóng';
}

function newMatch(game) {
  game.match = createMatch(game.target);
  game.players.P.stamina = game.players.A.stamina = 100;
  game.players.P.shot = game.players.A.shot = 'bt';
  setupServe(game);
}

function float(game, text, side) {
  const p = game.players[side];
  game.events.push({ type: 'float', text, x: p.x, y: p.y + (side === 'P' ? -0.8 : 0.8) });
}

function launch(game, side, tx, ty, speed, minT, hard, kind = null) {
  const z0 = game.ball.z, volley = game.bounces === 0;
  aimShot(game.ball, tx, ty, speed, minT);
  const wasRally = game.phase === 'rally';
  game.phase = 'rally';
  game.lastHitter = side; game.bounces = 0; game.hard = !!hard; game.aiReply = undefined;
  const hitter = game.players[side];
  hitter.swing = 0.32; hitter.backhand = handOf(side, hitter, game.ball) === 'Trái tay';
  // how the body moves for this hit (only drawn, never changes the ball)
  const style = wasRally ? strokeStyle(kind, z0, Math.abs(hitter.y - COURT.NET), speed, volley) : 'serve';
  hitter.stroke = { style, backhand: useBackhand(style, side, hitter, game.ball), at: game.clock };
  // the circle on the court: where the other player should stand to meet this ball
  const recv = other(side), sp = predictSpot(game.ball, recv);
  game.spot = sp ? { side: recv, x: sp.x, y: sp.y, z: sp.z, at: game.clock + sp.t, dur: sp.t } : null;
  game.events.push({ type: 'hit', side });
  if (wasRally) {
    game.rallyHits++;
    if (game.rallyHits % 5 === 0) game.events.push({ type: 'float', text: `Chuỗi ${game.rallyHits}!`, x: game.ball.x, y: game.ball.y });
  }
}

/**
 * Body motion for a hit, the way real players choose it (drawing only, the ball is unchanged).
 * `kind` = button (bt/bong/tha/manh) or null for the computer; `z` = contact height (m);
 * `fromNet` = metres from the net; `volley` = ball not bounced yet.
 *  - high ball: overhead smash (a soft button blocks it instead)
 *  - at the kitchen line: dink, flick (attack from a low ball), punch volley, block volley, lob
 *  - further back: drive, third-shot drop, lob, and volleys in the air
 */
export function strokeStyle(kind, z, fromNet, speed = 10, volley = false) {
  const atNet = fromNet < 3.1;
  if (z > 1.35) return kind === 'tha' ? 'block' : kind === 'bong' ? 'lob' : 'smash';
  if (kind === 'bong') return 'lob';
  if (volley && z > 0.45) {
    if (kind === 'tha') return 'block';
    if (kind === 'bt' || kind === 'manh') return 'punch';
    return speed < 8 ? 'block' : 'punch';
  }
  if (atNet) {
    if (kind === 'tha') return 'dink';
    if (kind === 'manh') return z < 1 ? 'flick' : 'punch';
    if (kind === 'bt') return z < 0.6 ? 'dink' : 'punch';
    return speed < 8 ? 'dink' : 'flick';
  }
  if (kind === 'tha') return 'drop';
  if (kind) return 'drive';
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
function humanHit(game, side, dist) {
  const p = game.players[side], kind = p.queued || p.shot, q = qualityOf(dist, REACH_HUMAN);
  const hand = handOf(side, p, game.ball);
  const plan = planShot(kind, p, aimFor(game, side, p.aim), p.stamina, game.rng, side, p.power, q);
  p.stamina = spend(p.stamina, kind, p.power);
  if (plan.tired) float(game, 'Mệt quá!', side);
  else float(game, `${hand} · ${SHOTS[kind].name} ${Math.round(q * 100)}%`, side);
  game.events.push({ type: 'quality', side, kind, hand, q });
  p.shot = 'bt'; p.queued = null; p.aim = null; p.locked = false; p.lastD = Infinity;
  launch(game, side, plan.tx, plan.ty, plan.speed, plan.minT, plan.hard, kind);
}

/** Target from the drag on the button (screen direction = court direction); no drag = away from the opponent. */
export function aimFor(game, side, aim) {
  const opp = game.players[other(side)], r = game.rng;
  let tx, d = rand(r, 0.6, 4.2);
  if (aim && Math.abs(aim.x) > 0.15) tx = clamp(3.05 + aim.x * 2.75, 0.35, COURT.W - 0.35);
  else tx = opp.x > 3.05 ? rand(r, 0.5, 2.4) : rand(r, 3.7, 5.6);
  if (aim && Math.abs(aim.y) > 0.15) d = clamp(2.4 - (side === 'P' ? -aim.y : aim.y) * 1.9, 0.5, 4.4);
  return { tx, ty: side === 'P' ? d : COURT.L - d, speed: rand(r, 9, 12) };
}

function endPoint(game, result) {
  if (game.phase !== 'rally') return;
  const scored = awardPoint(game.match, result.winner);
  game.best = Math.max(game.best, game.rallyHits);
  game.phase = 'point'; game.timer = POINT_PAUSE;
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
      if (game.aiReply === undefined) game.aiReply = aiShot(game.ai, game.ball, game.players[other(side)], game.hard, game.rng);
      const s = game.aiReply;
      if (s) launch(game, side, s.tx, s.ty, s.speed, 0.45, false);
    }
    return;
  }
  // a shot button picks the shot; holding and dragging aims; letting go locks the direction
  if (inp.press && SHOTS[inp.press]) { p.queued = p.shot = inp.press; p.aim = inp.aim || { x: 0, y: 0 }; p.locked = false; }
  if (inp.aim && p.queued && !p.locked) p.aim = inp.aim;
  if (inp.release && p.queued) p.locked = true;
  const speed = RUN * moveFactor(p.stamina), sp = game.spot;
  p.auto = false;
  if (inp.joy) { p.x += inp.joy.x * speed * dt; p.y += inp.joy.y * speed * dt; }
  else if (p.queued && sp && sp.side === side && game.lastHitter !== side) { moveToward(p, sp, speed, dt); p.auto = true; } // "Vào vị trí"
  clampToHalf(p, side);
  // the hit happens when the ball is closest to the body (or very close), only with a shot picked;
  // canHit refuses volleys from the kitchen: the player waits for the bounce there
  if (game.phase === 'rally' && canHit(hitArgs(game, side, REACH_HUMAN))) {
    const d = Math.hypot(game.ball.x - p.x, game.ball.y - p.y);
    if (p.queued && (d < 0.32 || d > p.lastD)) humanHit(game, side, Math.min(d, p.lastD));
    else p.lastD = d;
  } else p.lastD = Infinity;
  p.stamina = regen(p.stamina, dt, game.phase === 'rally');
}

const IDLE = { joy: null, press: null, aim: null, release: false, tap: false };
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
  // a press swings the paddle when no ball is on its way (the real swing comes with the hit)
  if (game.phase !== 'end') for (const s of ['P', 'A']) {
    const inp = s === 'P' ? inP : inA;
    if (isHuman(game, s) && (inp.tap || inp.press) && !(game.phase === 'rally' && game.spot?.side === s)) { game.players[s].swing = 0.32; game.players[s].backhand = false; game.players[s].stroke = { style: 'drive', backhand: false, at: game.clock }; }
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
