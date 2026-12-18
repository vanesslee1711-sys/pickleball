import { COURT, clamp, other } from './court.js';
import { makeRng, rand } from './rng.js';
import { stepBall, aimShot } from './physics.js';
import { createMatch, awardPoint, judgeBounce, netFault, serveSetup, serveTarget, serviceBox, canHit } from './rules.js';
import { SHOTS, planShot, spend, regen, moveFactor, clampPower, DEFAULT_POWER } from './shots.js';
import { LEVELS, ladderLevel, LADDER_STAGES, moveTarget, aiShot } from './ai.js';

const REACH_SWIPE = 1.5, REACH_AI = 1.0;
const POINT_PAUSE = 1.5, AI_SERVE_DELAY = 1.1;

export function createGame({ mode = 'ai', level = 'tb', stage = 1, control = 'A', power = DEFAULT_POWER, seed = Date.now() } = {}) {
  const ladder = mode === 'ladder';
  const ai = ladder ? ladderLevel(stage) : LEVELS[level];
  const game = {
    ai, levelName: ai.name, stage: ladder ? Math.max(1, Math.min(LADDER_STAGES, stage)) : null, target: ladder ? 7 : 11,
    mode, level, control: mode === 'local2' ? 'A' : control, rng: makeRng(seed),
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
const newPlayer = () => ({ x: 3.05, y: 12, stamina: 100, shot: 'bt', swing: 0 });
const isHuman = (game, side) => side === 'P' || game.mode === 'local2';

function label(game, side) {
  if (game.mode === 'local2') return side === 'P' ? 'người dưới' : 'người trên';
  return side === 'P' ? 'bạn' : 'máy';
}

function setupServe(game) {
  const s = serveSetup(game.match);
  Object.assign(game.players.P, s.P, { swing: 0 });
  Object.assign(game.players.A, s.A, { swing: 0 });
  Object.assign(game.ball, s.ball, { vx: 0, vy: 0, vz: 0 });
  game.phase = 'serve'; game.lastHitter = null; game.bounces = 0; game.rallyHits = 0;
  game.hard = false; game.aiReply = undefined; game.serveBox = serviceBox(game.match);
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

function launch(game, side, tx, ty, speed, minT, hard) {
  aimShot(game.ball, tx, ty, speed, minT);
  const wasRally = game.phase === 'rally';
  game.phase = 'rally';
  game.lastHitter = side; game.bounces = 0; game.hard = !!hard; game.aiReply = undefined;
  game.players[side].swing = 0.25;
  game.events.push({ type: 'hit', side });
  if (wasRally) {
    game.rallyHits++;
    if (game.rallyHits % 5 === 0) game.events.push({ type: 'float', text: `Chuỗi ${game.rallyHits}!`, x: game.ball.x, y: game.ball.y });
  }
}

/** A human hit: apply the selected shot kind and stamina. */
function humanHit(game, side, aim) {
  const p = game.players[side], kind = p.shot;
  const plan = planShot(kind, p, aim, p.stamina, game.rng, side, p.power);
  p.stamina = spend(p.stamina, kind, p.power);
  if (plan.tired) float(game, 'Mệt quá!', side);
  else if (kind !== 'bt') float(game, SHOTS[kind].name + '!', side);
  p.shot = 'bt';
  launch(game, side, plan.tx, plan.ty, plan.speed, plan.minT, plan.hard);
}

function autoAim(game, side) {
  const opp = game.players[other(side)], left = opp.x > 3.05, r = game.rng;
  const tx = left ? rand(r, 0.5, 2.4) : rand(r, 3.7, 5.6);
  const d = rand(r, 0.6, 4.2);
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

/** A deliberate volley (swipe/click) while standing in the kitchen loses the rally. */
function kitchenVolley(game, side, reach) {
  if (!canHit({ ...hitArgs(game, side, reach), kitchenOk: true }) || canHit(hitArgs(game, side, reach))) return false;
  endPoint(game, { winner: other(side), reason: 'vô-lê trong vùng bếp' });
  return true;
}

/** Hit (or miss) right now with the selected shot. Returns true if the rally ended. */
function tapHit(game, side) {
  if (kitchenVolley(game, side, REACH_SWIPE)) return true;
  if (canHit(hitArgs(game, side, REACH_SWIPE))) humanHit(game, side, autoAim(game, side));
  else { float(game, 'Hụt!', side); game.players[side].swing = 0.25; }
  return false;
}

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
  if (inp.shot && SHOTS[inp.shot]) p.shot = inp.shot;
  const k = moveFactor(p.stamina);
  if (game.control === 'A') {
    if (inp.move && game.phase !== 'serve') { p.x += inp.move.dx * 1.4 * k; p.y += inp.move.dy * 1.4 * k; clampToHalf(p, side); }
    // no auto-hit: a tap/click (or a shot chip) hits when the ball is in reach
    if (game.phase === 'rally' && inp.tap && tapHit(game, side)) return;
  } else if (game.control === 'C') {
    if (game.phase !== 'serve') moveToward(p, moveTarget(side, game.ball, game), 4.3 * k, dt);
    const c = inp.click;
    if (game.phase === 'rally' && c) {
      if (kitchenVolley(game, side, REACH_SWIPE)) return;
      if (canHit(hitArgs(game, side, REACH_SWIPE))) {
        // screen left/right; side A looks at the court upside down
        const toLowX = side === 'P' ? c.left : !c.left, r = game.rng;
        const tx = toLowX ? rand(r, 0.5, 2.2) : rand(r, 3.9, 5.6), d = rand(r, 0.8, 4.2);
        humanHit(game, side, { tx, ty: side === 'P' ? d : COURT.L - d, speed: rand(r, 9, 12) });
      } else { float(game, 'Hụt!', side); p.swing = 0.25; }
    }
  } else {
    if (game.phase !== 'serve') moveToward(p, moveTarget(side, game.ball, game), 4.3 * k, dt);
    if (game.phase === 'rally' && inp.tap && tapHit(game, side)) return; // a shot chip
    const sw = inp.swipe;
    if (game.phase === 'rally' && sw && sw.dy < -25) {
      if (kitchenVolley(game, side, REACH_SWIPE)) return;
      if (canHit(hitArgs(game, side, REACH_SWIPE))) {
        const depth = 1.3 + clamp(sw.power, 0.3, 1.35) * 4.9;
        const ty = side === 'P' ? COURT.NET - depth : COURT.NET + depth;
        const tx = game.ball.x + (sw.dx / -sw.dy) * Math.abs(game.ball.y - ty);
        humanHit(game, side, { tx, ty, speed: 7 + clamp(sw.power, 0.3, 1.35) * 6 });
      } else { float(game, 'Hụt!', side); p.swing = 0.25; }
    }
  }
  p.stamina = regen(p.stamina, dt, game.phase === 'rally');
}

export function step(game, dt, inputs) {
  const inP = inputs.P, inA = game.mode === 'local2' ? inputs.A : { move: null, swipe: null, tap: false, shot: null };
  for (const s of ['P', 'A']) game.players[s].swing = Math.max(0, game.players[s].swing - dt);
  // every click / tap / swipe swings the paddle, ball or no ball
  if (game.phase !== 'end') for (const s of ['P', 'A']) {
    const inp = s === 'P' ? inP : inA;
    if (isHuman(game, s) && (inp.click || inp.tap || inp.swipe)) game.players[s].swing = 0.25;
  }

  if (game.phase === 'end') { if (inP.tap || inA.tap) newMatch(game); return; }

  if (game.phase === 'serve') {
    const server = game.match.server, inp = server === 'P' ? inP : inA;
    if (isHuman(game, server)) {
      if (inp.tap || (game.control === 'B' && inp.swipe)) {
        if (inp.shot && SHOTS[inp.shot]) game.players[server].shot = inp.shot;
        const t = serveTarget(game.match, game.rng);
        launch(game, server, t.tx, t.ty, t.speed, 0.45, false);
      }
    } else if ((game.timer -= dt) <= 0) {
      const t = serveTarget(game.match, game.rng);
      launch(game, server, t.tx, t.ty, t.speed, 0.45, false);
    }
    for (const s of ['P', 'A']) if (isHuman(game, s)) {
      const inp2 = s === 'P' ? inP : inA, p = game.players[s];
      if (inp2.shot && SHOTS[inp2.shot]) p.shot = inp2.shot;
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
