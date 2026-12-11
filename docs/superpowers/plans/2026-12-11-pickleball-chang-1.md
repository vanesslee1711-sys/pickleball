# Pickleball thư giãn, chặng 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the throwaway spike into a complete phone pickleball game (vs AI at 3 levels and 2 players on one phone) with menu, settings, sound and best-rally record, published as a static site and opened from a Telegram bot as a Mini App.

**Architecture:** Plain ES modules, no engine or game library, no bundler. Pure logic modules (physics, rules, shots, AI, game state) take numbers in and give numbers out and are unit-tested in Node; thin browser modules (input, render, ui, audio, telegram) sit on top. The game state is one plain object advanced by `step(game, dt, inputs)`.

**Tech Stack:** HTML5 canvas, vanilla JavaScript (ES2022 modules), Web Audio, `node:test` for tests (Node 20+, zero dependencies), GitHub Pages via GitHub Actions, Telegram Mini Apps script `https://telegram.org/js/telegram-web-app.js`.

**Spec:** https://claude.ai/artifact/2MxhTy2QH9eZkHHEGBT95B ("Thiết kế game Pickleball thư giãn"). Reference behaviour: the spike at `/mnt/project-files/pickleball-spike/index.html` (published at https://claude.ai/artifact/MSD12sH2DmZPhvVT4fANGR). Port its numbers; don't copy its structure.

## Global Constraints

- No game engine, no game/rendering library. Only external script allowed: `telegram-web-app.js`.
- Must be a static site (no server) and work both inside Telegram and in a normal mobile browser.
- Portrait phone first; must be playable at 360×640 CSS px. Touch only; mouse works because input uses Pointer Events.
- All on-screen text in Vietnamese. Names fixed by spec: levels "Trung bình", "Hay", "Huyền thoại"; shots "Bổng", "Thả nhẹ", "Bình thường", "Mạnh"; tired text "Mệt quá!"; stamina label "Thể lực".
- Court: 6.1 m × 13.41 m, kitchen 2.13 m each side of net, net height 0.91 m, gravity 9.8 m/s².
- Scoring: rally scoring to 11, win by 2; winner of a point serves next. Serve diagonal; return of serve must bounce. No kitchen volley rule.
- Shot costs: Bổng 12, Thả nhẹ 4, Bình thường 8, Mạnh 25. Stamina max 100, regen 4/s during a rally, 12/s between points. Below 30 → movement ×0.75. Not enough stamina for chosen shot → speed ×0.7, extra aim error 1.3 m, show "Mệt quá!". Selected shot reverts to Bình thường after each hit. AI has no stamina.
- Controls: A (drag to move, auto hit; default) and B (auto move, swipe up to hit); chosen in settings.
- Visual style from the spike: blue court #2f6fb5, grass #3d9a5e, ball #f5e03b, player #ff6b4a, opponent #6c5ce7, font "Baloo 2".
- Out of scope: online play, other sports, accounts, ranking, ads, 3D.

## Review Focus

1. Telegram minimised or tab hidden mid-rally → on return the game must resume calmly (paused), not teleport the ball; `dt` clamped to 0.05 s and loop paused on `visibilitychange`. (Task 7)
2. Two thumbs at once in 2-player mode → each pointer drives only the player on its own half, tracked by `pointerId`. (Task 6)
3. Ball hits the net → it must drop on the hitter's side and the point must end; the game must always be back at a serve within 3 s of any point ending (the spike froze the ball mid-air). (Tasks 2, 5)
4. `localStorage` missing or throwing (some Telegram webviews) → game still runs, record simply not saved. (Task 8)
5. Small or changing viewport (360×640, Telegram expanding, rotation) → court fits fully, buttons ≥ 44 px, nothing off-screen. (Task 7)

---

## File structure

```
pickleball/
  index.html            page shell, canvas, DOM for menu/HUD
  style.css
  package.json          {"type":"module","scripts":{"test":"node --test tests/"}}
  src/
    court.js            constants
    rng.js              seeded RNG
    physics.js          ball motion, shot aiming, landing prediction
    rules.js            match scoring, bounce judging, serve setup, hit eligibility
    shots.js            shot kinds, stamina
    ai.js               levels, AI movement target, AI shot choice
    game.js             game state + step()
    input.js            pointer → per-side input
    render.js           canvas drawing
    ui.js               menu, settings, HUD buttons
    audio.js            Web Audio sounds, mute
    storage.js          safe localStorage
    telegram.js         Mini App integration
    main.js             wiring + loop
  tests/                *.test.js per pure module + sim.test.js
  .github/workflows/pages.yml
  docs/telegram-setup.md (Vietnamese, for Vaness)
```

Coordinates: metres, x 0..6.1 left→right, y 0 (top baseline, side `'A'`) → 13.41 (bottom baseline, side `'P'`). Side `'A'` is the AI or player 2. `z` is height.

---

### Task 1: Project skeleton, constants, RNG

**Files:**
- Create: `package.json`, `src/court.js`, `src/rng.js`, `tests/rng.test.js`

**Interfaces:**
- Produces: `COURT = {W:6.1, L:13.41, NET:6.705, KITCHEN:2.13, NET_H:0.91}`, `G = 9.8`, `sideOf(y) -> 'P'|'A'` (y > NET → 'P'), `other(side)`; `makeRng(seed:number) -> () => number in [0,1)` (mulberry32), `rand(rng, a, b) -> number`.

- [ ] **Step 1: Write the failing test** `tests/rng.test.js`: same seed gives same first 5 values; values in [0,1); `rand(rng,2,3)` in [2,3).
- [ ] **Step 2: Run** `npm test` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `src/court.js` and `src/rng.js`.
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `git init` (if needed), `git add -A && git commit -m "chore: skeleton, court constants, seeded rng"`

### Task 2: Physics

**Files:**
- Create: `src/physics.js`, `tests/physics.test.js`

**Interfaces:**
- Consumes: `COURT`, `G`.
- Produces:
  - `stepBall(ball, dt) -> {net:boolean, bounced:boolean}`; mutates `ball {x,y,z,vx,vy,vz}`. On crossing `y=NET` with `z < NET_H` and `-0.3 < x < W+0.3`: put ball back on hitter's side of the net, `vy *= -0.2`, `vx *= -0.1`, return `net:true` (ball keeps falling). On `z <= 0`: `z=0`, `vz = -vz*0.58`, `vx,vy *= 0.85`, `bounced:true`.
  - `aimShot(ball, tx, ty, speed, minT = 0.45) -> void`: sets `vx,vy,vz` so the ball lands at `(tx,ty)`; `z0 = max(ball.z, 0.5)`; start `T = max(dist/speed, minT)`, multiply T by 1.1 (max 14 times) until height at net crossing > `NET_H + 0.25`.
  - `predictLanding(ball) -> {x, y, t}` first ground contact.

- [ ] **Step 1: Failing tests:**
```js
test('aimShot lands at target', () => { const b={x:3,y:12,z:0.8,vx:0,vy:0,vz:0}; aimShot(b,2,3,10); let r; for(let i=0;i<2000&&!(r=stepBall(b,1/240)).bounced;); assert.ok(Math.abs(b.x-2)<0.1 && Math.abs(b.y-3)<0.1); });
test('aimShot clears the net', ...) // track min z while crossing NET: > NET_H
test('slow drop shot still clears', ...) // aimShot(b,3,5.5,4.5) from y=12,z=0.3
test('net hit keeps ball on hitter side and it falls', ...) // ball at y=7,z=0.3,vy=-8,vz=0 → net:true, then y stays > NET until bounced
test('predictLanding matches simulated landing', ...) // within 0.05 m
```
- [ ] **Step 2: Run** `node --test tests/physics.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement** `src/physics.js`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: ball physics and shot aiming`

### Task 3: Rules and scoring

**Files:**
- Create: `src/rules.js`, `tests/rules.test.js`

**Interfaces:**
- Consumes: `COURT`, `sideOf`, `other`.
- Produces:
  - `createMatch() -> {score:{P:0,A:0}, server:'P', winner:null}`
  - `awardPoint(match, side) -> void`: score++, `server = side`, set `winner` when ≥11 and lead ≥2.
  - `judgeBounce({x, y, lastHitter, bounces}) -> null | {winner:'P'|'A', reason:string}` where `bounces` is the count *before* this bounce. Reasons (Vietnamese, shown on screen): `'bóng không qua lưới'` (first bounce on hitter's side), `'bóng ra ngoài'` (first bounce out: x<0, x>W, y<0, y>L → winner is receiver), `'không đỡ được'` (second bounce → winner lastHitter).
  - `netFault(lastHitter) -> {winner: other(lastHitter), reason:'bóng vào lưới'}`
  - `serveSetup(match) -> {P:{x,y}, A:{x,y}, ball:{x,y,z}}`: even total score → server on right half (from server's view), odd → left; server at baseline (P: y 13.7, A: y -0.3), receiver diagonal (P: y 13.0, A: y 0.4); ball 0.4 m in front of server, z 0.8.
  - `serveTarget(match, rng) -> {tx, ty, speed}`: diagonal service box, speed 8.5 (P) / 8 (A).
  - `canHit({side, pos, ball, lastHitter, bounces, rallyHits, reach}) -> boolean`: ball on `side`, `lastHitter !== side`, `z < 2.0`, horizontal distance < reach, and not (`bounces===0 && rallyHits===0`) (return of serve must bounce).

- [ ] **Step 1: Failing tests:** 10–9 → 11–9 sets winner; 10–10 → 11–10 no winner; 12–10 winner; server follows point winner; each `judgeBounce` reason with exact strings above; `serveSetup` at 0–0 puts P server at x>3.05 and A receiver at x<3.05; `canHit` false for serve return before bounce, true after one bounce.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat: scoring, bounce judging, serve setup`

### Task 4: Shots and stamina

**Files:**
- Create: `src/shots.js`, `tests/shots.test.js`

**Interfaces:**
- Consumes: `rand`, `COURT`.
- Produces:
  - `SHOTS = {bong:{name:'Bổng',cost:12}, tha:{name:'Thả nhẹ',cost:4}, bt:{name:'Bình thường',cost:8}, manh:{name:'Mạnh',cost:25}}`
  - `planShot(kind, from:{x,y}, aim:{tx,ty,speed}, stamina, rng, side) -> {tx, ty, speed, minT, cost, tired, hard}`. Depths are for side P hitting toward A; mirror y (`L - y`) for side A. `manh`: ty ∈ [0.4,2.4], speed ∈ [14,16], err 0.35, `hard:true`. `tha`: ty ∈ [4.7,6.0], speed = dist/0.95, err 0.15. `bong`: ty ∈ [0.4,1.8], speed = dist/1.8. `bt`: aim unchanged. Tired (`stamina < cost`): err += 1.3, speed ×0.7, `hard:false`. Apply err as `tx ± err`, `ty ± err*0.6`.
  - `spend(stamina, kind) -> number` (floored at 0), `regen(stamina, dt, inRally) -> number` (4/s or 12/s, max 100), `moveFactor(stamina) -> 1 | 0.75` (<30).

- [ ] **Step 1: Failing tests:** costs exact; `regen(50,1,true)===54`, `regen(95,1,false)===100`; `moveFactor(29)===0.75`, `moveFactor(30)===1`; `planShot('tha',…)` ty within kitchen [4.7-0.09, 6.0+0.09]; tired `manh` has `tired:true, hard:false` and speed ≤ 16*0.7; side A `bong` lands y > 13.41-1.8-0.1.
- [ ] **Step 2–4:** run FAIL, implement, run PASS.
- [ ] **Step 5: Commit** `feat: shot kinds and stamina`

### Task 5: AI and game state

**Files:**
- Create: `src/ai.js`, `src/game.js`, `tests/ai.test.js`, `tests/game.test.js`, `tests/sim.test.js`

**Interfaces:**
- Consumes: everything above.
- Produces:
  - `LEVELS = {tb:{name:'Trung bình', speed:3.4, miss:0.11, v:[8,10.5], err:0.4, dink:0}, hay:{name:'Hay', speed:4.3, miss:0.05, v:[9.5,12], err:0.25, dink:0.12}, ht:{name:'Huyền thoại', speed:5.4, miss:0.015, v:[11,13.5], err:0.1, dink:0.25}}`
  - `moveTarget(side, ball, game) -> {x,y}`: home (3.05, P 12.9 / A 0.5) when ball not coming; before bounce aim at `predictLanding` + `v*0.3`; after bounce aim at ball position (+0.2 s of vx, y offset 0.1 toward own baseline). Clamp to own side ≥0.6 m from net. (This is the fix found in the spike; the old "+vy*0.25" retreated away from drop shots.)
  - `aiShot(level, ball, opponentPos, incomingHard, rng) -> {tx,ty,speed} | null` (null = whiff; miss chance `miss + (incomingHard ? 0.22 : 0)`, rolled once per incoming ball). Aim away from opponent's x half; `ht` aims tighter to sidelines (0.3–1.4 / 4.7–5.8); with `dink` chance and opponent deep (y>11) drop to y ∈ [7.1,8.2] at speed 6–7.
  - `createGame({mode:'ai'|'local2', level:'tb'|'hay'|'ht', control:'A'|'B', seed}) -> game` with `{phase:'serve'|'rally'|'point'|'end', match, ball, players:{P:{x,y,stamina,shot,swing}, A:{…}}, lastHitter, bounces, rallyHits, best, timer, events:[]}`.
  - `step(game, dt, inputs)`; `inputs = {P: SideInput, A: SideInput}`, `SideInput = {move:{dx,dy}|null (metres), swipe:{dx,dy,len}|null (px, len relative to canvas height in `len`), tap:boolean, shot:'bong'|'tha'|'bt'|'manh'|null}`. Ignores `inputs.A` in mode `'ai'`.
  - Events pushed to `game.events` (consumer clears): `{type:'hit'|'bounce'|'net'|'point'|'float', side?, text?, x?, y?}`. Float texts: shot name + "!" for non-normal shots, "Mệt quá!", "Hụt!" (swipe with no ball in reach, reach 1.5 m in control B), "Chuỗi N!" every 5 rally hits.
  - Phase timing: point → 1.5 s → serve (or `end` if winner). AI serves 1.1 s after serve phase starts; a human serves on `tap` (A) or tap/swipe (B).
  - Control A: `move` applied ×1.4×`moveFactor`, clamped to own half (y ∈ [NET+0.4, 15.2] for P, mirrored for A); auto hit at reach 1.05 aiming away from opponent. Control B: auto-move with `moveTarget` at 4.3×`moveFactor`; swipe upward (dy < -25 px, toward the net for that side) hits: power `clamp(len/(0.32*canvasH),0.3,1.35)`, ty = NET − (1.3 + power·4.9) (mirrored for A), tx = ball.x + (dx/−dy)·(ball.y − ty), speed 7 + power·6.
  - Stamina regen every step; `shot` from input sets `players[side].shot`.

- [ ] **Step 1: Failing tests** (`game.test.js`): after a net fault the game reaches phase `'serve'` again within 3 s of simulated time; after `end`, a `tap` starts a new match at 0–0; stamina never exceeds 100 or drops below 0 over a 60 s sim; `inputs.A` is ignored in mode `'ai'`.
- [ ] **Step 2: Failing tests** (`ai.test.js`): `moveTarget` for a drop shot landing at y=5.5 moves the A player toward the net (target y > current y when A at 0.5); whiff rate for `tb` over 2000 rolls ∈ [0.08, 0.14].
- [ ] **Step 3: Failing test** (`sim.test.js`): a scripted perfect bot on side P (control B, normal shots only, seed 1..10) plays full matches: vs `tb` wins ≥ 8/10; average point margin vs `ht` is at least 4 points smaller than vs `tb`; no match exceeds 20 simulated minutes.
- [ ] **Step 4: Run** `npm test` — FAIL. **Step 5: Implement** `ai.js`, `game.js`. **Step 6: Run** — PASS.
- [ ] **Step 7: Commit** `feat: AI levels and game state machine`

### Task 6: Input

**Files:**
- Create: `src/input.js`, `tests/input.test.js`

**Interfaces:**
- Consumes: `SideInput` shape from Task 5.
- Produces: `createInput({mode, control, metresPerPx}) -> {onDown(e), onMove(e), onUp(e), onCancel(e), setShot(side, kind), take() -> {P:SideInput, A:SideInput}}`. Pure (takes plain `{pointerId, clientX, clientY, y0Fraction}` objects) so it is testable without a DOM; `main.js` attaches it to the canvas. In `local2`, a pointer's side is fixed at `pointerdown` by which half of the canvas it started in (top half → A, whose drag and swipe directions are inverted). `take()` returns accumulated `move` since last call and any completed swipe/tap, then resets. A tap = up with total movement < 15 px.

- [ ] **Step 1: Failing tests:** two simultaneous pointers (ids 1 bottom, 2 top) moving → `take().P.move` and `.A.move` each reflect only their own pointer; top player's upward-on-screen swipe toward the net counts as a hit swipe (dy sign inverted); tap detection; `take()` resets.
- [ ] **Step 2–4:** FAIL, implement, PASS.
- [ ] **Step 5: Commit** `feat: touch input with two-player split`

### Task 7: Rendering, page shell, loop

**Files:**
- Create: `index.html`, `style.css`, `src/render.js`, `src/main.js`

**Interfaces:**
- Consumes: `createGame`, `step`, `createInput`, `LEVELS`, `SHOTS`.
- Produces: `draw(ctx, game, view)` where `view = {W, H, scale, ox, oy, flipTopHud:boolean}`; `fitView(cssW, cssH) -> view` fitting a 9.1 m × 17.0 m world.

Port the spike's drawing (court, kitchen, net with mesh, round characters with eyes and paddle swing, ball with shadow offset `z*scale*0.55`, ball drawn before net when on far side). HUD on canvas: stamina bar top-right with label "Thể lực N" (colours green ≥60, yellow ≥30, coral below), "Chuỗi: N  Kỷ lục: N" top-left, centre pill message, floating texts. In `local2` draw a second stamina bar rotated 180° for player A. Shot buttons are DOM (Task 8). Loop: `requestAnimationFrame`, `dt = min(0.05, elapsed)`, fixed substeps of 1/120 s; pause on `document.visibilitychange` hidden and show "Tạm dừng · chạm để chơi tiếp". `ResizeObserver` on the canvas wrapper re-fits, using devicePixelRatio.

- [ ] **Step 1:** Implement; serve `python3 -m http.server` and open at 360×640 and 412×915 in a headless browser (Playwright) — Expected: screenshot shows whole court, no console errors.
- [ ] **Step 2:** Playwright script: dispatch a tap to serve, wait 5 s, assert `game.phase` changed at least once (expose `window.__game` only when `?debug` is in the URL).
- [ ] **Step 3:** Simulate `visibilitychange` hidden for 3 s then visible → ball position unchanged and paused message shown.
- [ ] **Step 4: Commit** `feat: canvas rendering and game loop`

### Task 8: Menu, settings, HUD buttons, audio, storage

**Files:**
- Create: `src/ui.js`, `src/audio.js`, `src/storage.js`, `tests/storage.test.js`
- Modify: `index.html`, `src/main.js`

**Interfaces:**
- Produces: `storage.get(key, fallback)`, `storage.set(key, value)` (JSON, try/catch, never throws); keys `pb.settings` = `{control:'A'|'B', sound:boolean, level:'tb'|'hay'|'ht'}` (default `{control:'A', sound:true, level:'tb'}`), `pb.best` = number. `audio.unlock()` (call on first tap), `audio.play('hit'|'bounce'|'point'|'win')`, `audio.setMuted(bool)` — sounds generated with oscillators/noise, no files.

Screens (DOM over canvas, Vietnamese):
- Menu: title "Pickleball thư giãn", buttons "Chơi với máy", "2 người chung máy", "Cài đặt", best rally "Kỷ lục chuỗi: N".
- Chơi với máy → level picker "Trung bình / Hay / Huyền thoại" (remembers last).
- Cài đặt: "Điều khiển: A · Kéo để chạy / B · Vuốt để đánh", "Âm thanh: Bật/Tắt", "Quay lại".
- In game: 4 shot buttons at bottom "Bổng −12 / Thả nhẹ −4 / Bình thường −8 / Mạnh −25", selected one highlighted, a pause button "II" top-centre with "Tiếp tục / Về menu". In `local2` a second row of shot buttons at the top, rotated 180°. In `local2` both players use control A (spec).
- End of match: "Bạn thắng!" / "Máy thắng!" (local2: "Người dưới thắng!" / "Người trên thắng!"), score, "Chơi lại", "Về menu".
- All buttons ≥ 44 px tall.

- [ ] **Step 1: Failing test** `storage.test.js`: with a stub `localStorage` whose methods throw, `get` returns fallback and `set` doesn't throw; round-trip works with a working stub.
- [ ] **Step 2:** FAIL → implement `storage.js` → PASS.
- [ ] **Step 3:** Implement `ui.js`, `audio.js`, wire into `main.js`; best rally saved when a point ends.
- [ ] **Step 4:** Playwright at 360×640: open menu, go to Cài đặt, switch to B, reload → B still selected; start "2 người chung máy" → two button rows visible, none off-screen; no console errors.
- [ ] **Step 5: Commit** `feat: menu, settings, shot buttons, sound, saved record`

### Task 9: Telegram Mini App and deployment

**Files:**
- Create: `src/telegram.js`, `.github/workflows/pages.yml`, `docs/telegram-setup.md`
- Modify: `index.html` (add `<script src="https://telegram.org/js/telegram-web-app.js"></script>` before modules), `src/main.js`

**Interfaces:**
- Produces: `initTelegram() -> {inTelegram:boolean}`: if `window.Telegram?.WebApp?.initData` is non-empty: call `ready()`, `expand()`, `disableVerticalSwipes?.()` (so dragging doesn't close the app), apply safe-area via `contentSafeAreaInset` when present, set header colour to the grass colour. Outside Telegram does nothing.

- [ ] **Step 1:** Implement `telegram.js`; Playwright check with a stub `window.Telegram.WebApp` that records calls → `ready` and `expand` called once; without stub the game still loads.
- [ ] **Step 2:** `pages.yml`: on push to `main`, upload repo root (excluding `tests/`, `docs/`) with `actions/upload-pages-artifact` and deploy with `actions/deploy-pages`. Verify current major versions of both actions on GitHub before pinning.
- [ ] **Step 3:** Write `docs/telegram-setup.md` in Vietnamese for Vaness, step by step: create bot with @BotFather `/newbot`; create the Mini App with `/newapp` pointing to the Pages URL, short name e.g. `pickleball`; optionally set the bot's menu button to the same URL; share link `https://t.me/<bot>/<shortname>` in the group. Check these BotFather steps against current Telegram docs (core.telegram.org/bots/webapps) before writing.
- [ ] **Step 4:** Ask Vaness to create the GitHub repo (public, needed for free Pages) or approve creating it; push; confirm the Pages URL loads on a phone.
- [ ] **Step 5: Commit** `feat: Telegram Mini App integration and Pages deploy`

---

## Self-review notes

- Spec coverage: rules (T3), controls A/B (T5, T6, T8), shots + stamina (T4, T5), levels (T5), 2 players same phone (T5, T6, T8), record (T8), visuals + sound + mute (T7, T8), Vietnamese text (all UI tasks), Telegram + hosting (T9). Online play and other sports are out of scope.
- Tuning numbers come from the spike; Task 5's sim test guards the level ordering, not exact win rates.
