import { startGame, getGame, getInput, fxState, hooks, pause } from './main.js';
import { SHOTS, costFor, clampPower } from './shots.js';
import { LADDER_STAGES } from './ai.js';
import { storage, DEFAULT_SETTINGS } from './storage.js';
import * as audio from './audio.js';
import { initTelegram } from './telegram.js';
import { createFullscreen } from './fullscreen.js';
import { CHARACTERS, charById, drawPerson } from './people.js';
import { COURTS, courtById, drawCourtThumb } from './render.js';

initTelegram(window, { onDeactivate: () => { if (getGame()) pause(true); } });

const $ = (id) => document.getElementById(id);
const screens = ['menu', 'levels', 'chon', 'settings', 'pauseMenu', 'endScreen'];
let settings = { ...DEFAULT_SETTINGS, ...storage.get('pb.settings', {}) };
let best = Number(storage.get('pb.best', 0)) || 0;
const clampStage = (n) => Math.max(1, Math.min(LADDER_STAGES, Math.round(Number(n)) || 1));
let ladderStage = clampStage(storage.get('pb.ladder', 1));
let lastOpts = null;
fxState.best = best;
audio.setMuted(!settings.sound);

const fs = createFullscreen({ tg: window.Telegram?.WebApp?.initData ? window.Telegram.WebApp : null, doc: document,
  onChange: (on) => { $('fsBtn').textContent = on ? '🗗' : '⛶'; $('fsBtn').setAttribute('aria-label', on ? 'Thoát toàn màn hình' : 'Toàn màn hình'); } });
$('fsBtn').hidden = !fs.supported;
document.querySelectorAll('[data-fs-only]').forEach((e) => { e.hidden = !fs.supported; });

const CHIP_TIP = ' Bấm vào nút kiểu đánh quanh nhân vật để đánh luôn bằng kiểu đó (nút nhấp nháy xanh là gợi ý).';
const HINT = { A: 'Kéo ngón tay (hoặc chuột) để chạy. Nhấp hoặc chạm nhanh khi bóng vào vòng tròn để đánh, không nhấp thì không đánh.', B: 'Nhân vật tự chạy. Vuốt lên khi bóng tới gần: hướng vuốt là hướng bóng, vuốt dài là đánh mạnh.',
  C: 'Nhân vật tự chạy. Nhấp chuột (hoặc chạm) khi bóng vào vòng tròn để đánh: nhấp nửa trái đánh sang trái, nửa phải đánh sang phải. Nhấp sớm hay trễ là hụt.' };

function show(id) {
  for (const s of screens) $(s).hidden = s !== id;
  const inGame = id === null || id === 'pauseMenu' || id === 'endScreen';
  $('hud').hidden = !inGame;
  // shot buttons now follow the player on the court (render.js chips)
  $('shotsP').hidden = true;
  $('shotsA').hidden = true;
  if (id === 'menu') { $('ladderBtn').textContent = `Khó dần · Bậc ${ladderStage}/${LADDER_STAGES}`; $('bestTxt').textContent = best ? `Kỷ lục chuỗi: ${best}` : 'Chạm để bắt đầu một trận thư giãn'; pause(true); }
  if (id === 'settings') renderSettings();
  if (id === 'chon') renderPicks();
  if (id === 'menu') $('chonBtn').textContent = `Nhân vật & sân · ${charById(settings.char).name} · ${courtById(settings.court).name}`;
  if (id === 'pauseMenu') renderPower();
}

function shotBar(el, side) {
  el.innerHTML = Object.entries(SHOTS).map(([k, s]) => `<button data-shot="${k}">${s.name}<small>−${costFor(k, settings.power)}</small></button>`).join('');
  el.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); audio.unlock(); getInput()?.setShot(side, b.dataset.shot); }));
}
shotBar($('shotsP'), 'P');
shotBar($('shotsA'), 'A');
// keyboard: 1 Bổng · 2 Thả nhẹ · 3 Bình thường · 4 Mạnh
const KEYS = { 1: 'bong', 2: 'tha', 3: 'bt', 4: 'manh' };
document.addEventListener('keydown', (e) => { if (KEYS[e.key]) getInput()?.setShot('P', KEYS[e.key]); });

function renderSettings() {
  document.querySelectorAll('[data-control]').forEach((b) => b.classList.toggle('on', b.dataset.control === settings.control));
  document.querySelectorAll('[data-sound]').forEach((b) => b.classList.toggle('on', (b.dataset.sound === '1') === settings.sound));
  $('ctlHint').textContent = HINT[settings.control] + CHIP_TIP;
  document.querySelectorAll('[data-fs]').forEach((b) => b.classList.toggle('on', (b.dataset.fs === '1') === !!settings.fullscreen));
  renderPower();
}
const POWER_HINT = {
  1: 'Bóng chậm, rất chính xác, đỡ tốn thể lực.', 2: 'Bóng hơi chậm, chính xác hơn, ít tốn thể lực.',
  3: 'Cân bằng giữa tốc độ, độ chính xác và thể lực.', 4: 'Bóng nhanh hơn nhưng tốn thể lực và dễ lệch hơn.',
  5: 'Bóng rất nhanh, máy khó đỡ, nhưng rất tốn thể lực và dễ ra ngoài.',
};
function renderPower() {
  settings.power = clampPower(settings.power);
  document.querySelectorAll('[data-power]').forEach((b) => b.classList.toggle('on', Number(b.dataset.power) === settings.power));
  document.querySelectorAll('[data-power-hint]').forEach((e) => { e.textContent = POWER_HINT[settings.power]; });
  shotBar($('shotsP'), 'P');
  shotBar($('shotsA'), 'A');
// keyboard: 1 Bổng · 2 Thả nhẹ · 3 Bình thường · 4 Mạnh
const KEYS = { 1: 'bong', 2: 'tha', 3: 'bt', 4: 'manh' };
document.addEventListener('keydown', (e) => { if (KEYS[e.key]) getInput()?.setShot('P', KEYS[e.key]); });
}
const save = () => storage.set('pb.settings', settings);

// Character and court pickers: each card has a small canvas picture.
function thumb(btn, w, h, paint) {
  const c = document.createElement('canvas'), dpr = window.devicePixelRatio || 1;
  c.width = w * dpr; c.height = h * dpr; btn.prepend(c);
  const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); paint(ctx);
}
function charPicker(el, key) {
  el.innerHTML = '';
  for (const ch of CHARACTERS) {
    const b = document.createElement('button');
    b.innerHTML = `<span></span><small></small>`;
    b.querySelector('span').textContent = ch.name; b.querySelector('small').textContent = ch.tag.split(' · ')[1] || '';
    b.dataset.id = ch.id; b.setAttribute('aria-label', `${ch.name}, ${ch.tag}`);
    thumb(b, 80, 96, (ctx) => drawPerson(ctx, 40, 90, 84, { x: 0, y: 0, swing: 0 }, ch, false));
    b.addEventListener('click', () => { settings[key] = ch.id; save(); renderPicks(); });
    el.append(b);
  }
}
function courtPicker(el) {
  el.innerHTML = '';
  for (const ct of COURTS) {
    const b = document.createElement('button');
    b.innerHTML = `<span></span><small></small>`;
    b.querySelector('span').textContent = ct.name; b.querySelector('small').textContent = ct.tag;
    b.dataset.id = ct.id;
    thumb(b, 100, 120, (ctx) => drawCourtThumb(ctx, 100, 120, ct.id));
    b.addEventListener('click', () => { settings.court = ct.id; save(); renderPicks(); });
    el.append(b);
  }
}
let picksBuilt = false;
function renderPicks() {
  if (!picksBuilt) { charPicker($('pickP'), 'char'); charPicker($('pickA'), 'opp'); courtPicker($('pickCourt')); picksBuilt = true; }
  for (const [id, key] of [['pickP', 'char'], ['pickA', 'opp'], ['pickCourt', 'court']]) {
    $(id).querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.id === settings[key]));
  }
}
const applyLooks = () => { fxState.chars = { P: settings.char, A: settings.opp }; fxState.court = settings.court; };
applyLooks();

function begin(opts) {
  lastOpts = opts;
  applyLooks();
  const g = startGame({ ...opts, power: settings.power });
  $('nP').textContent = g.mode === 'local2' ? 'Dưới' : 'Bạn';
  $('nA').textContent = g.mode === 'local2' ? 'Trên' : 'Máy';
  show(null);
  pause(false);
  if (settings.fullscreen) fs.set(true);
}

document.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
  const go = b.dataset.go;
  if (go === 'local2') begin({ mode: 'local2', level: settings.level, control: 'A' });
  else if (go === 'ladder') begin({ mode: 'ladder', stage: ladderStage, control: settings.control });
  else show(go);
}));
document.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => {
  settings.level = b.dataset.level; save();
  begin({ mode: 'ai', level: settings.level, control: settings.control });
}));
document.querySelectorAll('[data-control]').forEach((b) => b.addEventListener('click', () => { settings.control = b.dataset.control; save(); renderSettings(); }));
document.querySelectorAll('[data-sound]').forEach((b) => b.addEventListener('click', () => { settings.sound = b.dataset.sound === '1'; audio.setMuted(!settings.sound); save(); renderSettings(); }));
document.querySelectorAll('[data-fs]').forEach((b) => b.addEventListener('click', () => { settings.fullscreen = b.dataset.fs === '1'; save(); renderSettings(); }));
document.querySelectorAll('[data-power]').forEach((b) => b.addEventListener('click', () => {
  settings.power = clampPower(b.dataset.power); save(); getGame()?.setPower(settings.power); renderPower();
}));
$('fsBtn').addEventListener('click', () => fs.toggle());
$('pauseBtn').addEventListener('click', () => { pause(true); show('pauseMenu'); });
$('resumeBtn').addEventListener('click', () => { show(null); pause(false); });
$('againBtn').addEventListener('click', () => begin(lastOpts.mode === 'ladder' ? { ...lastOpts, stage: ladderStage } : lastOpts));

hooks.onEvents = (events, g) => {
  for (const ev of events) {
    if (ev.type === 'hit') audio.play('hit');
    else if (ev.type === 'bounce') audio.play('bounce');
    else if (ev.type === 'point') {
      audio.play('point');
      if (g.best > best) { best = g.best; fxState.best = best; storage.set('pb.best', best); }
    } else if (ev.type === 'end') {
      audio.play('win');
      $('endTitle').textContent = g.msg;
      if (g.mode === 'ladder') {
        if (ev.side === 'P' && g.stage < LADDER_STAGES) ladderStage = g.stage + 1;
        storage.set('pb.ladder', ladderStage);
        $('againBtn').textContent = ev.side === 'P' && g.stage < LADDER_STAGES ? `Lên bậc ${ladderStage}` : `Chơi lại bậc ${g.stage}`;
      } else $('againBtn').textContent = 'Chơi lại';
      $('endScore').textContent = `${g.match.score.P} – ${g.match.score.A}`;
      setTimeout(() => show('endScreen'), 600);
    }
  }
  $('sP').textContent = g.match.score.P; $('sA').textContent = g.match.score.A;
  $('sP').classList.toggle('srv', g.match.server === 'P'); $('sA').classList.toggle('srv', g.match.server === 'A');
  for (const side of ['P', 'A']) {
    const cur = g.players[side].shot;
    $(side === 'P' ? 'shotsP' : 'shotsA').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.shot === cur));
  }
};

show('menu');
