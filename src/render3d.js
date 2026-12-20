// Real 3D view (three.js, WebGL): court, net, ball, people with shadows and a
// camera low behind your player. The 2D canvas on top still draws the HUD and buttons.
// Court coordinates (x 0..6.1 left→right, y 0 far .. 13.41 near, z up) map to
// three.js as X = x - 3.05, Y = z, Z = y - NET (near side is +Z, toward the camera).
import * as T from './vendor/three.js';
import { COURT } from './court.js';
import { aimPreview, standFor, smashStand } from './controls.js';
import { volleyBanned } from './render.js';
import { stepBall } from './physics.js';
import { createPerson, loadModels, loadHead, headReady } from './person3d.js';
import { closeUpOf, CLOSE_UP_AFTER } from './mood.js';

const CX = COURT.W / 2;
const V = (x, y, z = 0) => new T.Vector3(x - CX, z, y - COURT.NET);

function canvasTex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });

// Fine grain like a real acrylic court (sand mixed into the paint), so surfaces don't look flat.
let gritTex = null;
function grit() {
  if (gritTex) return gritTex;
  gritTex = canvasTex(512, 512, (c, w, h) => {
    const img = c.createImageData(w, h);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < w * h; i++) {
      const v = 222 + rnd() * 33 - (rnd() < 0.02 ? 28 : 0);
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    // soft wear patches
    for (let i = 0; i < 40; i++) {
      const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 60, g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${0.05 + rnd() * 0.06})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  gritTex.wrapS = gritTex.wrapT = T.RepeatWrapping; gritTex.repeat.set(6, 6);
  return gritTex;
}
const surface = (color) => mat(color, { map: grit(), roughness: 0.92 });

/** Photo surroundings (Poly Haven, CC0) projected onto the ground around the court. */
const SCENES = {
  park: { file: 'park', height: 1.7, rot: 0, env: 0.9, sun: [-6, 14, 6] },
  beach: { file: 'beach', height: 1.7, rot: 0, env: 1.0, sun: [4, 14, -8] },
  arena: { file: 'arena', height: 3.6, rot: 1.57, env: 1.1, sun: [-2, 16, 3] },
};
const panoCache = {};
function loadPano(id) {
  if (!panoCache[id]) panoCache[id] = new Promise((ok, fail) => new T.TextureLoader().load(`src/assets/scenes/${SCENES[id].file}.webp`, (t) => {
    t.colorSpace = T.SRGBColorSpace; t.mapping = T.EquirectangularReflectionMapping; ok(t);
  }, undefined, fail));
  return panoCache[id];
}

/** A flat rectangle on the ground between court points (x0,y0)-(x1,y1). */
function groundRect(x0, y0, x1, y1, material, lift = 0) {
  const m = new T.Mesh(new T.PlaneGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0)), material);
  m.rotation.x = -Math.PI / 2;
  m.position.copy(V((x0 + x1) / 2, (y0 + y1) / 2, lift));
  m.receiveShadow = true;
  return m;
}

function buildCourt(theme) {
  const g = new T.Group();
  g.add(groundRect(-3, -4, COURT.W + 3, COURT.L + 4.2, surface(theme.apron), 0.0));
  g.add(groundRect(0, 0, COURT.W, COURT.L, surface(theme.court), 0.006));
  g.add(groundRect(0, COURT.NET - COURT.KITCHEN, COURT.W, COURT.NET + COURT.KITCHEN, surface(theme.kitchen), 0.012));
  const white = mat('#ffffff', { roughness: 0.6 }), lw = 0.05;
  const line = (x0, y0, x1, y1) => g.add(groundRect(x0 - (x0 === x1 ? lw / 2 : 0), y0 - (y0 === y1 ? lw / 2 : 0), x1 + (x0 === x1 ? lw / 2 : 0), y1 + (y0 === y1 ? lw / 2 : 0), white, 0.018));
  line(0, 0, COURT.W, 0); line(0, COURT.L, COURT.W, COURT.L); line(0, 0, 0, COURT.L); line(COURT.W, 0, COURT.W, COURT.L);
  line(0, COURT.NET - COURT.KITCHEN, COURT.W, COURT.NET - COURT.KITCHEN); line(0, COURT.NET + COURT.KITCHEN, COURT.W, COURT.NET + COURT.KITCHEN);
  line(CX, 0, CX, COURT.NET - COURT.KITCHEN); line(CX, COURT.NET + COURT.KITCHEN, CX, COURT.L);
  // net: posts, see-through mesh, white tape
  const x0 = -0.35, x1 = COURT.W + 0.35, H = COURT.NET_H;
  const meshTex = canvasTex(256, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(20,20,24,.9)'; c.lineWidth = 2;
    for (let x = 0; x <= w; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  });
  meshTex.wrapS = meshTex.wrapT = T.RepeatWrapping; meshTex.repeat.set(10, 1.6);
  const netM = new T.Mesh(new T.PlaneGeometry(x1 - x0, H - 0.06), new T.MeshStandardMaterial({ map: meshTex, transparent: true, side: T.DoubleSide, alphaTest: 0.2 }));
  netM.position.copy(V(CX, COURT.NET, (H - 0.06) / 2)); netM.castShadow = true; g.add(netM);
  const tape = new T.Mesh(new T.BoxGeometry(x1 - x0, 0.06, 0.03), mat('#f4f4f4'));
  tape.position.copy(V(CX, COURT.NET, H - 0.03)); tape.castShadow = true; g.add(tape);
  for (const x of [x0, x1]) {
    const post = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, H + 0.05, 12), mat('#2b2b2b', { metalness: 0.4, roughness: 0.4 }));
    post.position.copy(V(x, COURT.NET, (H + 0.05) / 2)); post.castShadow = true; g.add(post);
  }
  return g;
}

function banner() {
  const b = new T.Mesh(new T.PlaneGeometry(7, 0.9), new T.MeshStandardMaterial({ roughness: 0.8, map: canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = '#16324f'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; c.fillRect(0, h - 10, w, 10);
    c.fillStyle = '#fff'; c.font = '800 78px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('PICKLEBALL THƯ GIÃN', w / 2, h / 2);
  }) }));
  b.castShadow = true;
  return b;
}

/** Chain-link fence panel between two court points, `h` metres tall, with posts. */
function fence(g, x0, y0, x1, y1, h) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (!fence.tex) {
    fence.tex = canvasTex(64, 64, (c, w, hh) => {
      c.clearRect(0, 0, w, hh); c.strokeStyle = 'rgba(70,78,74,1)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(w, hh); c.moveTo(w, 0); c.lineTo(0, hh); c.stroke();
    });
    fence.tex.wrapS = fence.tex.wrapT = T.RepeatWrapping;
  }
  const tex = fence.tex.clone(); tex.repeat.set(len / 0.06, h / 0.06); tex.needsUpdate = true;
  const panel = new T.Mesh(new T.PlaneGeometry(len, h), new T.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: T.DoubleSide, metalness: 0.5, roughness: 0.5 }));
  panel.position.copy(V((x0 + x1) / 2, (y0 + y1) / 2, h / 2));
  panel.rotation.y = -Math.atan2(y1 - y0, x1 - x0);
  g.add(panel);
  const postM = mat('#3d4542', { metalness: 0.6, roughness: 0.45 }), n = Math.max(1, Math.round(len / 3));
  for (let i = 0; i <= n; i++) {
    const p = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, h, 8), postM);
    p.position.copy(V(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, h / 2)); p.castShadow = true; g.add(p);
  }
  const rail = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, len, 8), postM);
  rail.rotation.z = Math.PI / 2; rail.rotation.y = panel.rotation.y;
  rail.position.copy(V((x0 + x1) / 2, (y0 + y1) / 2, h)); g.add(rail);
}

function buildPhotoSurround(theme, pano) {
  const g = new T.Group(), sc = SCENES[theme.id];
  const sky = new T.GroundedSkybox(pano, sc.height, 90, 96);
  sky.material.toneMapped = false; sky.material.fog = false;
  sky.position.set(0, sc.height - 0.04, 0); sky.rotation.y = sc.rot; sky.renderOrder = -1; sky.name = 'photoSky';
  g.add(sky);
  // catch player and net shadows on the photo ground beyond the court
  const catcher = groundRect(-40, -40, COURT.W + 40, COURT.L + 40, new T.ShadowMaterial({ opacity: 0.3 }), -0.01);
  g.add(catcher);
  if (theme.id === 'park') {
    const fy0 = -4, fy1 = COURT.L + 4.2, fx0 = -3, fx1 = COURT.W + 3;
    fence(g, fx0, fy0, fx1, fy0, 3); fence(g, fx0, fy0, fx0, fy1, 3); fence(g, fx1, fy0, fx1, fy1, 3);
    const b = banner(); b.position.copy(V(CX, fy0 + 0.05, 1.1)); g.add(b);
  } else {
    const b = banner(); b.position.copy(V(CX, -3.6, 0.45)); g.add(b);
    const legM = mat('#2b2b2b');
    for (const dx of [-3.3, 3.3]) { const l = new T.Mesh(new T.BoxGeometry(0.05, 0.9, 0.05), legM); l.position.copy(V(CX + dx, -3.62, 0.45)); g.add(l); }
  }
  return g;
}

function buildSurround(theme) {
  const g = new T.Group();
  const groundCol = theme.id === 'beach' ? '#ecd39c' : theme.id === 'arena' ? '#a8713e' : '#3f9a5c';
  g.add(groundRect(-60, -70, 66, 60, mat(groundCol), -0.03));
  // banner with the court name behind the far baseline
  const banner = new T.Mesh(new T.PlaneGeometry(7, 0.9), new T.MeshBasicMaterial({ map: canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = '#16324f'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; c.fillRect(0, h - 10, w, 10);
    c.fillStyle = '#fff'; c.font = '800 78px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('PICKLEBALL THƯ GIÃN', w / 2, h / 2);
  }) }));
  banner.position.copy(V(CX, -3.1, 0.45)); g.add(banner);
  if (theme.id === 'arena') {
    const crowd = canvasTex(1024, 256, (c, w, h) => {
      c.fillStyle = '#1b1636'; c.fillRect(0, 0, w, h);
      const tones = ['#e8b48a', '#c98d62', '#7d5236', '#f1c9a5'], shirts = ['#e8553a', '#2f6fb5', '#ffd23f', '#ffffff', '#5fe08f', '#a99cff'];
      for (let r = 0; r < 9; r++) for (let i = 0; i < 64; i++) {
        const x = i * 16 + (r % 2) * 8 + 4, y = 14 + r * 27;
        c.fillStyle = shirts[(i * 7 + r * 3) % shirts.length]; c.fillRect(x - 5, y + 5, 10, 10);
        c.fillStyle = tones[(i + r) % 4]; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill();
      }
    });
    crowd.wrapS = T.RepeatWrapping; crowd.repeat.set(3, 1);
    const stand = (w, x, y, ry) => {
      const s = new T.Mesh(new T.PlaneGeometry(w, 6), new T.MeshBasicMaterial({ map: crowd }));
      s.position.copy(V(x, y, 3.4)); s.rotation.y = ry; s.rotation.x = ry ? 0 : -0.35; g.add(s);
    };
    stand(40, CX, -8, 0); stand(30, -7, 6, Math.PI / 2 * 0.98); stand(30, COURT.W + 7, 6, -Math.PI / 2 * 0.98);
    for (let i = -3; i <= 3; i++) { const l = new T.Mesh(new T.SphereGeometry(0.25, 10, 8), new T.MeshBasicMaterial({ color: '#fffbe0' })); l.position.copy(V(CX + i * 4, -8, 8)); g.add(l); }
  } else if (theme.id === 'beach') {
    const sea = new T.Mesh(new T.PlaneGeometry(400, 120), mat('#1b8fc7', { roughness: 0.3, metalness: 0.1 }));
    sea.rotation.x = -Math.PI / 2; sea.position.copy(V(CX, -80, 0.02)); g.add(sea);
    for (const [x, y, c] of [[-4.5, 2, '#ff5d73'], [COURT.W + 4.5, 5, '#ffd23f'], [-5, 11, '#3ec1ff'], [COURT.W + 5, -1, '#ff9f1c']]) {
      const pole = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 2.3), mat('#eeeeee')); pole.position.copy(V(x, y, 1.15)); pole.castShadow = true; g.add(pole);
      const top = new T.Mesh(new T.ConeGeometry(1.3, 0.5, 12), mat(c)); top.position.copy(V(x, y, 2.3)); top.castShadow = true; g.add(top);
    }
  } else {
    const trunk = mat('#6b4a2b'), leaf = [mat('#2d7a44'), mat('#3c9a57'), mat('#25703f')];
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? -1 : 1, x = side > 0 ? COURT.W + 4 + (i * 1.7) % 6 : -4 - (i * 2.3) % 6, y = -9 + (i * 5.3) % 26;
      const t = new T.Mesh(new T.CylinderGeometry(0.15, 0.22, 2), trunk); t.position.copy(V(x, y, 1)); t.castShadow = true; g.add(t);
      const c = new T.Mesh(new T.SphereGeometry(1.3 + (i % 3) * 0.3, 12, 10), leaf[i % 3]); c.position.copy(V(x, y, 2.8)); c.castShadow = true; g.add(c);
    }
    for (let i = 0; i < 14; i++) { const c = new T.Mesh(new T.SphereGeometry(3, 12, 10), leaf[i % 3]); c.position.copy(V(-25 + i * 4.5, -16 - (i % 3), 2)); g.add(c); }
  }
  return g;
}

/** For the TV camera: a full stadium around the court. Stands with a crowd on three sides, boards
 *  around the floor and light towers. The crowd is two instanced meshes (bodies and heads), so a
 *  couple of thousand people cost two draw calls; `crowd.update()` makes them bob and cheer. */
function buildStadium(theme) {
  const g = new T.Group();
  const fx0 = -6, fx1 = COURT.W + 6, fy0 = -7, fy1 = COURT.L + 7; // floor inside the boards
  const floorCol = theme.id === 'beach' ? '#d9b77a' : theme.apron;
  g.add(groundRect(-60, -60, COURT.W + 60, COURT.L + 60, mat('#2a2d36'), -0.04)); // concourse beyond the stands
  g.add(groundRect(fx0, fy0, fx1, fy1, surface(floorCol), -0.02));
  // boards with the court's name all round the floor
  const boardTex = canvasTex(1024, 96, (c, w, h) => {
    c.fillStyle = '#10243d'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd23f'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6);
    c.fillStyle = '#ffffff'; c.font = '800 58px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('PICKLEBALL THƯ GIÃN', w * 0.3, h / 2 + 3);
    c.fillStyle = '#7fd8ff'; c.fillText('• CHƠI VUI •', w * 0.78, h / 2 + 3);
  });
  boardTex.wrapS = T.RepeatWrapping;
  const board = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0), t = boardTex.clone();
    t.repeat.set(Math.max(1, Math.round(len / 9)), 1); t.needsUpdate = true;
    const m = new T.Mesh(new T.BoxGeometry(len, 0.9, 0.08), [mat('#0c1a2c'), mat('#0c1a2c'), mat('#0c1a2c'), mat('#0c1a2c'), new T.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 }), mat('#0c1a2c')]);
    m.position.copy(V((x0 + x1) / 2, (y0 + y1) / 2, 0.45));
    m.rotation.y = -Math.atan2(y1 - y0, x1 - x0) + Math.PI; // printed face toward the court
    m.castShadow = true; g.add(m);
  };
  board(fx1, fy0, fx0, fy0); board(fx0, fy0, fx0, fy1); board(fx1, fy1, fx1, fy0); board(fx0, fy1, fx1, fy1);

  // stands: rows of steps rising away from the court
  const ROWS = 16, STEP_H = 0.42, STEP_D = 0.8, BASE = 1.0, SEAT = 0.56;
  const stepMats = [mat('#3b4252'), mat('#444c5e')], seatCol = theme.id === 'arena' ? '#2b5fb4' : theme.id === 'beach' ? '#e0614a' : '#2b7a6f';
  const seats = []; // {x, y, h, rot}
  // a stand along the line (x0,y0)->(x1,y1), rising toward the outward normal (nx,ny)
  const stand = (x0, y0, x1, y1, nx, ny, gap) => {
    const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len, rot = Math.atan2(nx, ny);
    for (let r = 0; r < ROWS; r++) {
      const off = gap + r * STEP_D, h = BASE + r * STEP_H;
      const cx = (x0 + x1) / 2 + nx * (off + STEP_D / 2), cy = (y0 + y1) / 2 + ny * (off + STEP_D / 2);
      const step = new T.Mesh(new T.BoxGeometry(len, h, STEP_D), stepMats[r % 2]);
      step.position.copy(V(cx, cy, h / 2)); step.rotation.y = -Math.atan2(uy, ux); step.receiveShadow = true; g.add(step);
      const strip = new T.Mesh(new T.BoxGeometry(len, 0.06, 0.32), mat(seatCol, { roughness: 0.6 }));
      strip.position.copy(V(cx - nx * 0.12, cy - ny * 0.12, h + 0.03)); strip.rotation.y = step.rotation.y; g.add(strip);
      for (let s = SEAT / 2; s < len; s += SEAT) seats.push({ x: x0 + ux * s + nx * (off + 0.3), y: y0 + uy * s + ny * (off + 0.3), h, rot });
    }
    // back wall with a light strip, so the top of the picture is the stadium, not the sky
    const top = BASE + ROWS * STEP_H, off = gap + ROWS * STEP_D;
    const wall = new T.Mesh(new T.BoxGeometry(len + 2, 4, 0.4), mat('#1b1f2a'));
    wall.position.copy(V((x0 + x1) / 2 + nx * (off + 0.2), (y0 + y1) / 2 + ny * (off + 0.2), top + 2)); wall.rotation.y = -Math.atan2(uy, ux); g.add(wall);
    const glow = new T.Mesh(new T.BoxGeometry(len, 0.18, 0.05), new T.MeshBasicMaterial({ color: '#cfe9ff' }));
    glow.position.copy(V((x0 + x1) / 2 + nx * (off - 0.01), (y0 + y1) / 2 + ny * (off - 0.01), top + 1.2)); glow.rotation.y = wall.rotation.y; g.add(glow);
  };
  stand(fx0 - 3, fy0, fx1 + 3, fy0, 0, -1, 1.2);               // behind the far baseline
  stand(fx0, fy1 + 1, fx0, fy0 - 1, -1, 0, 1.2);               // left side
  stand(fx1, fy0 - 1, fx1, fy1 + 1, 1, 0, 1.2);                // right side

  // the crowd: a body and a head per occupied seat, random shirts and skin tones
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const people = seats.filter(() => rnd() < 0.86);
  const bodyGeo = new T.CapsuleGeometry(0.16, 0.3, 3, 8); bodyGeo.scale(1.1, 1, 0.75); bodyGeo.translate(0, 0.32, 0);
  const headGeo = new T.SphereGeometry(0.105, 10, 8); headGeo.scale(0.95, 1.1, 1); headGeo.translate(0, 0.74, 0.02);
  const bodies = new T.InstancedMesh(bodyGeo, mat('#ffffff', { roughness: 0.9 }), people.length);
  const heads = new T.InstancedMesh(headGeo, mat('#ffffff', { roughness: 0.7 }), people.length);
  const shirts = ['#e8553a', '#2f6fb5', '#ffd23f', '#f4f4f4', '#3fbf6f', '#a99cff', '#1c1c22', '#ff8fb1', '#38c6d9', '#c7372f'].map((c) => new T.Color(c));
  const skins = ['#f1c9a5', '#e8b48a', '#c98d62', '#9a6440', '#6e4428'].map((c) => new T.Color(c));
  const hair = ['#1a1410', '#3a2618', '#6b4a2b', '#d8b26a'].map((c) => new T.Color(c));
  const phase = new Float32Array(people.length), m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), pos = new T.Vector3(), sc = new T.Vector3();
  people.forEach((p, i) => {
    phase[i] = rnd() * 6.28;
    p.s = 0.9 + rnd() * 0.2;
    bodies.setColorAt(i, shirts[Math.floor(rnd() * shirts.length)]);
    heads.setColorAt(i, rnd() < 0.25 ? hair[Math.floor(rnd() * hair.length)] : skins[Math.floor(rnd() * skins.length)]); // some seen with caps or hair
  });
  const place = (t, cheer) => {
    people.forEach((p, i) => {
      const jump = cheer > 0 ? cheer * 0.35 * Math.max(0, Math.sin(t * 9 + phase[i])) : 0.025 * Math.sin(t * 1.7 + phase[i]);
      q.setFromAxisAngle(up, p.rot); pos.copy(V(p.x, p.y, p.h + 0.02 + jump)); sc.setScalar(p.s);
      m4.compose(pos, q, sc); bodies.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
    });
    bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  };
  place(0, 0);
  bodies.computeBoundingSphere(); heads.computeBoundingSphere();
  g.add(bodies, heads);
  let last = 0;
  g.userData.update = (t, cheer) => { if (t - last < 1 / 30) return; last = t; place(t, cheer); };

  // light towers in the corners
  const towerM = mat('#5a6070', { metalness: 0.5, roughness: 0.4 });
  for (const [x, y] of [[fx0 - 6, fy0 - 6], [fx1 + 6, fy0 - 6], [fx0 - 6, fy1 + 8], [fx1 + 6, fy1 + 8]]) {
    const pole = new T.Mesh(new T.CylinderGeometry(0.18, 0.25, 18, 10), towerM); pole.position.copy(V(x, y, 9)); g.add(pole);
    const lamp = new T.Mesh(new T.BoxGeometry(2.6, 1.4, 0.3), new T.MeshBasicMaterial({ color: '#fffbe8' }));
    lamp.position.copy(V(x, y, 18.4)); lamp.lookAt(V(CX, COURT.NET, 0)); g.add(lamp);
  }
  return g;
}

function skyTexture(theme) {
  return canvasTex(4, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    if (theme.id === 'arena') { g.addColorStop(0, '#07060f'); g.addColorStop(1, '#2a1f4a'); }
    else { g.addColorStop(0, '#4fa6e6'); g.addColorStop(1, '#d4efff'); }
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
}

/** Camera behind your baseline: height, distance back, where it looks (court Z), field of view. */
/** TV broadcast camera: high up behind your baseline, the whole court in view. `follow` pans with the ball. */
export const CAM_TV = { portrait: { fov: 48, up: 13, back: 10, look: 1 }, wide: { fov: 40, up: 8.5, back: 10, look: 0.4 } };
export const CAM3 = { portrait: { fov: 60, up: 3.6, back: 5.6, look: -2.6 }, wide: { fov: 44, up: 3.0, back: 5.0, look: -2.2 } };

export function createRenderer3D(canvas) {
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false }); } catch { return null; }
  if (!renderer.getContext()) return null;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.3, 300);
  const hemi = new T.HemisphereLight('#dff1ff', '#4a5a3a', 1.1); scene.add(hemi);
  const sun = new T.DirectionalLight('#fff3dd', 2.4);
  sun.position.set(-6, 14, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 13, bottom: -13, near: 1, far: 40 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  scene.add(sun); scene.add(sun.target);

  const ball = new T.Mesh(new T.SphereGeometry(0.06, 20, 14), mat('#f5e03b', { roughness: 0.5, emissive: '#3a3200' }));
  ball.castShadow = true; scene.add(ball);
  const ring = new T.Mesh(new T.RingGeometry(0.42, 0.55, 40), new T.MeshBasicMaterial({ color: '#7dffb0', transparent: true, opacity: 0.85, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; scene.add(ring);
  const fill = new T.Mesh(new T.CircleGeometry(0.42, 40), new T.MeshBasicMaterial({ color: '#62efa0', transparent: true, opacity: 0.18, depthWrite: false }));
  fill.rotation.x = -Math.PI / 2; scene.add(fill);
  const aim = new T.Mesh(new T.RingGeometry(0.2, 0.28, 32), new T.MeshBasicMaterial({ color: '#7dffb0', transparent: true, depthWrite: false }));
  aim.rotation.x = -Math.PI / 2; scene.add(aim);
  const airRing = new T.Mesh(new T.RingGeometry(0.4, 0.5, 40), new T.MeshBasicMaterial({ color: '#ffb26b', transparent: true, opacity: 0.8, depthWrite: false }));
  airRing.rotation.x = -Math.PI / 2; scene.add(airRing); // a high ball: where it can be smashed out of the air
  const kitchenGlow = [0, 1].map(() => { const m = groundRect(0, 0, COURT.W, COURT.KITCHEN, new T.MeshBasicMaterial({ color: '#ffd640', transparent: true, opacity: 0.28, depthWrite: false }), 0.02); scene.add(m); return m; });

  // a ring at your player's feet, so you always see who you control
  const meRing = new T.Mesh(new T.RingGeometry(0.36, 0.44, 40), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false }));
  meRing.rotation.x = -Math.PI / 2; scene.add(meRing);
  let world = null, stadium = null, themeId = null, W = 1, H = 1, camX = 0;
  const people = { P: null, A: null }, lookKey = { P: '', A: '' };
  loadModels().then(() => { lookKey.P = lookKey.A = ''; }).catch(() => {});

  const pmrem = new T.PMREMGenerator(renderer), envCache = {};
  function setTheme(theme, view) {
    const tv = view === 'tv' || view === 'follow', key = theme.id + (tv ? ':tv' : '');
    if (themeId === key) return;
    if (world) scene.remove(world);
    stadium = null;
    if (tv) { // TV camera: the 3D stadium; the photo only lights the scene
      world = new T.Group(); stadium = buildStadium(theme); world.add(stadium, buildCourt(theme)); scene.add(world);
      scene.background = skyTexture(theme); scene.environment = null; scene.fog = null;
      hemi.intensity = 1.0; sun.position.set(-4, 16, 8); sun.intensity = 2.2;
      themeId = key;
      const id = theme.id;
      if (SCENES[id]) loadPano(id).then((pano) => {
        if (themeId !== key) return;
        envCache[id] ||= pmrem.fromEquirectangular(pano).texture;
        scene.environment = envCache[id]; scene.environmentIntensity = SCENES[id].env * 0.8; scene.environmentRotation.y = SCENES[id].rot;
        hemi.intensity = 0.5;
      }).catch(() => {});
      return;
    }
    world = new T.Group(); world.add(buildSurround(theme)); world.add(buildCourt(theme)); scene.add(world);
    scene.background = skyTexture(theme); scene.environment = null;
    scene.fog = new T.Fog(theme.id === 'arena' ? '#14102a' : '#cfe8f7', 40, 140);
    hemi.intensity = theme.id === 'arena' ? 0.8 : 1.1;
    themeId = key;
    const id = theme.id;
    if (SCENES[id]) loadPano(id).then((pano) => {
      if (themeId !== key) return;
      scene.remove(world);
      world = new T.Group(); world.add(buildPhotoSurround(theme, pano)); world.add(buildCourt(theme)); scene.add(world);
      envCache[id] ||= pmrem.fromEquirectangular(pano).texture;
      scene.environment = envCache[id]; scene.environmentIntensity = SCENES[id].env;
      scene.environmentRotation.y = scene.backgroundRotation.y = SCENES[id].rot;
      scene.background = pano; scene.fog = null;
      hemi.intensity = 0.35;
      sun.position.set(...SCENES[id].sun); sun.intensity = id === 'arena' ? 1.2 : 2.6;
    }).catch(() => {});
  }
  function setLook(side, look, key) {
    key += headReady(look.id) ? '' : '|loading'; // swap in the real face once it has loaded
    if (lookKey[side] === key) return;
    if (!headReady(look.id)) loadHead(look.id).then(() => { lookKey[side] = ''; });
    if (people[side]) scene.remove(people[side].root);
    people[side] = createPerson(look);
    scene.add(people[side].root);
    lookKey[side] = key;
  }

  let camZ = 0;
  function placeCamera(game, dt, view) {
    const tv = view === 'tv' || view === 'follow';
    const b = game.ball, follow = view === 'follow' && game.phase !== 'end';
    const target = tv ? (follow ? (b.x - CX) * 0.55 : 0) : (game.players.P.x - CX) * 0.9; // TV: steady or after the ball; behind: keep your player in view
    camX += (target - camX) * Math.min(1, dt * (tv ? 2.5 : 6));
    camZ += ((follow ? (b.y - COURT.NET) * 0.18 : 0) - camZ) * Math.min(1, dt * 2);
    const aspect = W / H, c = tv ? (aspect < 1 ? CAM_TV.portrait : CAM_TV.wide) : (aspect < 1 ? CAM3.portrait : CAM3.wide);
    camera.aspect = aspect;
    const star = closeUpOf(game);
    if (star) { // after a point: cut to the player's face and body, slowly moving in
      const pl = game.players[star], f = star === 'P' ? -1 : 1, t = ((game.clock - game.lastPoint.at - CLOSE_UP_AFTER) % 2.5) / 2.5;
      const dist = 2.9 - 0.5 * t;
      camera.fov = aspect < 1 ? 40 : 28;
      camera.position.set(pl.x - CX - 0.5 * f, 1.5, pl.y - COURT.NET + f * dist);
      camera.lookAt(pl.x - CX, 1.2, pl.y - COURT.NET);
      camera.updateProjectionMatrix();
      return;
    }
    camera.fov = c.fov;
    camera.position.set(camX, c.up, COURT.L - COURT.NET + c.back + camZ);
    camera.lookAt(camX * (tv ? 0.8 : 0.5), 0, c.look + camZ);
    camera.updateProjectionMatrix();
    courtScale = pxPerM(3, COURT.NET, 0);
  }
  let courtScale = 40;
  function pxPerM(x, y, z) { return H / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(V(x, y, z))); }

  // the ball's flight: a dotted arc to where it will land, and a mark on the spot
  const dots = new T.InstancedMesh(new T.SphereGeometry(0.025, 8, 6), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false }), 60);
  dots.frustumCulled = false; scene.add(dots);
  const land = new T.Group();
  const landRing = new T.Mesh(new T.RingGeometry(0.13, 0.19, 32), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }));
  const landDot = new T.Mesh(new T.CircleGeometry(0.06, 20), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }));
  for (const m of [landRing, landDot]) { m.rotation.x = -Math.PI / 2; land.add(m); }
  scene.add(land);
  let pathKey = '';
  const m4 = new T.Matrix4();
  function flightPath(game) {
    const b = game.ball, flying = (game.phase === 'rally' || game.phase === 'point') && b.z > 0.02 && game.lastHitter;
    if (!flying || game.phase === 'point') { dots.count = 0; land.visible = false; pathKey = ''; return; }
    const key = `${game.lastHitter}|${game.rallyHits}|${game.bounces}`;
    if (key !== pathKey) { // recompute once per hit / bounce
      pathKey = key;
      const c = { ...b }, pts = [];
      for (let i = 0; i < 400; i++) {
        const r = stepBall(c, 1 / 120);
        if (i % 4 === 0) pts.push([c.x, c.y, c.z]);
        if (r.bounced || r.net) break;
      }
      land.userData = { x: c.x, y: c.y, pts };
      const out = c.x < 0 || c.x > COURT.W || c.y < 0 || c.y > COURT.L;
      const col = out ? '#ff5a4e' : '#ffffff';
      landRing.material.color.set(col); landDot.material.color.set(col); dots.material.color.set(col);
    }
    const { x, y, pts } = land.userData;
    land.visible = true; land.position.copy(V(x, y, 0.03));
    land.scale.setScalar(1 + 0.12 * Math.sin(performance.now() / 120));
    // only the part of the arc still ahead of the ball
    let n = 0;
    for (const p of pts) {
      if ((b.vy > 0 ? p[1] < b.y : p[1] > b.y)) continue;
      if (n >= 60) break;
      m4.makeTranslation(p[0] - CX, p[2], p[1] - COURT.NET); dots.setMatrixAt(n++, m4);
    }
    dots.count = n; dots.instanceMatrix.needsUpdate = true;
  }

  const tmp = new T.Vector3();
  return {
    isGL: true,
    resize(w, h, dpr) { W = w; H = h; renderer.setPixelRatio(Math.min(dpr, 2)); renderer.setSize(w, h, false); },
    /** Court point -> CSS px on the canvas, plus px per metre there. */
    project(x, y, z = 0) {
      tmp.copy(V(x, y, z)).project(camera);
      return [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * H, pxPerM(x, y, z)];
    },
    /** CSS px on the canvas -> the court point on the ground under it (null: above the horizon). */
    toCourt(sx, sy) {
      tmp.set((sx / W) * 2 - 1, 1 - (sy / H) * 2, 0.5).unproject(camera).sub(camera.position);
      if (tmp.y >= -1e-4) return null;
      const t = -camera.position.y / tmp.y;
      return { x: camera.position.x + tmp.x * t + CX, y: camera.position.z + tmp.z * t + COURT.NET };
    },
    /** px per metre at the net in the normal court view (text sizes stay put during a close-up). */
    scale: () => courtScale,
    /** debug: turn the photo surroundings (radians) */
    debugRot(r) { const sky = world?.getObjectByName('photoSky'); if (sky) sky.rotation.y = r; scene.environmentRotation.y = scene.backgroundRotation.y = r; },
    draw(game, fx, dt, looks, theme) {
      setTheme(theme, fx.view);
      setLook('P', looks.P, looks.keyP); setLook('A', looks.A, looks.keyA);
      placeCamera(game, dt, fx.view);
      for (const side of ['P', 'A']) people[side].update(game.players[side], side, game, dt);
      const b = game.ball; ball.position.copy(V(b.x, b.y, Math.max(0.06, b.z)));
      ball.visible = game.phase !== 'end';
      // the circle to run into and the aim marker
      const sp = game.spot, p = game.players.P;
      const show = game.phase === 'rally' && sp && sp.side === 'P' && game.lastHitter !== 'P';
      const air = game.spotAir, airShow = !!(show && air && air.side === 'P' && !sp.air && game.bounces === 0);
      airRing.visible = airShow;
      if (airShow) { const a = smashStand('P', air); airRing.position.copy(V(a.x, a.y, 0.027)); airRing.material.opacity = 0.45 + 0.45 * (0.5 + 0.5 * Math.sin(performance.now() / 160)); }
      ring.visible = fill.visible = !!show; aim.visible = !!(show && (p.queued || p.aimLive));
      if (show) {
        const st = sp.air ? smashStand('P', sp) : sp.z > 1.3 ? sp : standFor('P', sp, p.hand); // stand so the ball comes to the chosen hand
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160), inside = Math.hypot(p.x - st.x, p.y - st.y) < 0.5;
        ring.position.copy(V(st.x, st.y, 0.026)); fill.position.copy(V(st.x, st.y, 0.024));
        ring.material.opacity = inside ? 1 : 0.55 + 0.45 * pulse; fill.material.opacity = inside ? 0.35 : 0.15;
        ring.material.color.set(sp.air ? '#ffb26b' : sp.volley ? '#8fd3ff' : '#7dffb0'); fill.material.color.set(sp.air ? '#ffb26b' : sp.volley ? '#8fd3ff' : '#62efa0');
        if (p.queued || p.aimLive) { const t = aimPreview(game, 'P', p.queued ? p.aim : p.aimLive, p.queued || p.shot); aim.position.copy(V(t.x, t.y, 0.028)); aim.material.color.set(p.locked ? '#ffffff' : '#7dffb0'); }
      }
      const inK = (pl) => volleyBanned(game, pl === game.players.P ? 'P' : 'A'); // yellow only while a volley there would be a fault
      kitchenGlow[0].visible = inK(game.players.P); kitchenGlow[0].position.copy(V(CX, COURT.NET + COURT.KITCHEN / 2, 0.02));
      kitchenGlow[1].visible = inK(game.players.A); kitchenGlow[1].position.copy(V(CX, COURT.NET - COURT.KITCHEN / 2, 0.02));
      flightPath(game);
      const P = game.players.P;
      meRing.visible = game.phase !== 'end' && !closeUpOf(game); meRing.position.copy(V(P.x, P.y, 0.022));
      if (stadium) { // the crowd jumps up for a couple of seconds after each point
        const lp = game.lastPoint, since = lp ? game.clock - lp.at : 9;
        stadium.userData.update(performance.now() / 1000, since < 2.2 ? 1 - since / 2.2 : 0);
      }
      renderer.render(scene, camera);
    },
  };
}
