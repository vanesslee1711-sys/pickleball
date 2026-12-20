import { startGame, getGame, getInput, fxState, hooks, pause, setView } from './main.js';
import { SHOTS, costFor, clampPower } from './shots.js';
import { LADDER_STAGES } from './ai.js';
import { storage, DEFAULT_SETTINGS, VIEWS } from './storage.js';
import * as audio from './audio.js';
import { initTelegram } from './telegram.js';
import { createFullscreen } from './fullscreen.js';
import { CHARACTERS, charById, drawPerson, OUTFITS, withOutfit } from './people.js';
import { COURTS, courtById, drawCourtThumb } from './render.js';

initTelegram(window, { onDeactivate: () => { if (getGame()) pause(true); } });

const $ = (id) => document.getElementById(id);
const screens = ['menu', 'levels', 'chon', 'settings', 'pauseMenu', 'endScreen'];
let settings = { ...DEFAULT_SETTINGS, ...storage.get('pb.settings', {}) };
// 2026-12-20: the TV camera became the default; move earlier players onto it once
if (!settings.viewV) { settings.view = 'tv'; settings.viewV = 2; storage.set('pb.settings', settings); }
if (!VIEWS.includes(settings.view)) settings.view = 'tv';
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

const HOW_TO = 'Ngón trái giữ cần "Di chuyển" để chạy. Khi bóng bay tới, sân hiện một vòng tròn: bấm kiểu đánh bên phải, nhân vật tự chạy vào vòng tròn và đánh khi bóng tới. Drive: đánh mạnh xoáy lên, sâu cuối sân (bóng cao thì thành Smash). Dink: đẩy nhẹ rơi vào bếp bên kia. Drop: bóng bổng nhẹ xoáy ngược từ cuối sân rơi vào bếp. Lob: bóng cao qua đầu đối thủ. Flick: lật cổ tay tấn công nhanh ở lưới. Nút trên cần di chuyển đổi Thuận tay / Trái tay (giữ nguyên tới khi bấm lại). Giữ nút đánh để lấy lực (cây lực phía trên nút), thả tay khi vạch nằm trong vùng xanh: non tay bóng ngắn, quá tay bóng dài ra ngoài. Trong lúc giữ có thể kéo để ngắm hướng. Đứng càng đúng vòng tròn, cú đánh càng chuẩn (hiện %). Máy tính: mũi tên chạy, 1 Drive, 2 Dink, 3 Drop, 4 Lob, 5 Flick, H đổi tay.';

function show(id) {
  for (const s of screens) $(s).hidden = s !== id;
  const inGame = id === null || id === 'pauseMenu' || id === 'endScreen';
  $('hud').hidden = !inGame;
  // shot buttons are drawn on the canvas (controls.js / render.js)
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
// keyboard: arrows/WASD run · 1–5 / Space J L U K I = Drive Dink Drop Lob Flick · H Thuận/Trái tay
document.addEventListener('keydown', (e) => { if (e.repeat || !getGame() || !$('menu').hidden) return; if (getInput()?.keyDown(e.key)) e.preventDefault(); });
document.addEventListener('keyup', (e) => getInput()?.keyUp(e.key));

function renderSettings() {
  document.querySelectorAll('[data-sound]').forEach((b) => b.classList.toggle('on', (b.dataset.sound === '1') === settings.sound));
  document.querySelectorAll('[data-assist-run]').forEach((b) => b.classList.toggle('on', (b.dataset.assistRun === '1') === !!settings.assistRun));
  document.querySelectorAll('[data-auto-swing]').forEach((b) => b.classList.toggle('on', (b.dataset.autoSwing === '1') === !!settings.autoSwing));
  $('ctlHint').textContent = HOW_TO;
  document.querySelectorAll('[data-fs]').forEach((b) => b.classList.toggle('on', (b.dataset.fs === '1') === !!settings.fullscreen));
  document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === settings.view));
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
    b.querySelector('span').textContent = ch.name; b.querySelector('small').textContent = ch.tag.split(' · ')[0] || '';
    b.dataset.id = ch.id; b.setAttribute('aria-label', `${ch.name}, ${ch.tag}`);
    // a portrait of the real 3D face; the drawn figure if the picture can't load
    const img = new Image(); img.alt = ''; img.src = `src/assets/rbx/face_${ch.id}.webp`;
    img.onerror = () => { img.remove(); thumb(b, 80, 96, (ctx) => drawPerson(ctx, 40, 90, 84, { x: 0, y: 0, swing: 0 }, ch, false)); };
    b.prepend(img);
    b.addEventListener('click', () => { settings[key] = ch.id; save(); buildOutfits(); renderPicks(); });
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
/** Clothes cards, each showing the chosen character wearing them. */
function outfitPicker(el, charKey, key) {
  el.innerHTML = '';
  const ch = charById(settings[charKey]);
  for (const o of OUTFITS) {
    const b = document.createElement('button');
    b.innerHTML = '<span></span>'; b.querySelector('span').textContent = o.name;
    b.dataset.id = o.id; b.setAttribute('aria-label', `Quần áo ${o.name}`);
    thumb(b, 80, 96, (ctx) => drawPerson(ctx, 40, 90, 84, { x: 0, y: 0, swing: 0 }, withOutfit(ch, o.id), false));
    b.addEventListener('click', () => { settings[key] = o.id; save(); renderPicks(); });
    el.append(b);
  }
}
const buildOutfits = () => { outfitPicker($('pickOutfit'), 'char', 'outfit'); outfitPicker($('pickOppOutfit'), 'opp', 'oppOutfit'); };
let picksBuilt = false;
function renderPicks() {
  if (!picksBuilt) { charPicker($('pickP'), 'char'); charPicker($('pickA'), 'opp'); courtPicker($('pickCourt')); buildOutfits(); picksBuilt = true; }
  for (const [id, key] of [['pickP', 'char'], ['pickA', 'opp'], ['pickCourt', 'court'], ['pickOutfit', 'outfit'], ['pickOppOutfit', 'oppOutfit']]) {
    $(id).querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.id === settings[key]));
  }
}
const applyLooks = () => { fxState.chars = { P: settings.char, A: settings.opp }; fxState.outfits = { P: settings.outfit, A: settings.oppOutfit }; fxState.court = settings.court; fxState.view = settings.view; };
applyLooks();

function begin(opts) {
  lastOpts = opts;
  applyLooks();
  const g = startGame({ ...opts, power: settings.power, assist: { run: settings.assistRun, swing: settings.autoSwing } });
  $('nP').textContent = g.mode === 'local2' ? 'Dưới' : 'Bạn';
  $('nA').textContent = g.mode === 'local2' ? 'Trên' : 'Máy';
  show(null);
  pause(false);
  if (settings.fullscreen) fs.set(true);
}

document.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
  const go = b.dataset.go;
  if (go === 'local2') begin({ mode: 'local2', level: settings.level });
  else if (go === 'ladder') begin({ mode: 'ladder', stage: ladderStage });
  else show(go);
}));
document.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => {
  settings.level = b.dataset.level; save();
  begin({ mode: 'ai', level: settings.level });
}));
document.querySelectorAll('[data-assist-run]').forEach((b) => b.addEventListener('click', () => { settings.assistRun = b.dataset.assistRun === '1'; save(); renderSettings(); }));
document.querySelectorAll('[data-auto-swing]').forEach((b) => b.addEventListener('click', () => { settings.autoSwing = b.dataset.autoSwing === '1'; save(); renderSettings(); }));
document.querySelectorAll('[data-sound]').forEach((b) => b.addEventListener('click', () => { settings.sound = b.dataset.sound === '1'; audio.setMuted(!settings.sound); save(); renderSettings(); }));
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { settings.view = b.dataset.view; save(); setView(settings.view); renderSettings(); }));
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
