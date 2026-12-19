// A 3D player built from smooth body parts with joints, animated in code:
// running legs and arms, a ready crouch, forehand and backhand swings.
// Built facing +Z; its right hand is on local -X.
import * as T from './vendor/three.js';
import { COURT } from './court.js';
import { strokeStyle as strokeStyleOf, useBackhand as useBackhandOf } from './game.js';
import { reactionOf, faceOf } from './mood.js';

const CX = COURT.W / 2;
const M = (color, rough = 0.7) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });

/** A capsule hanging down from its joint (the group's origin). */
function limb(r, len, material) {
  const geo = new T.CapsuleGeometry(r, len, 6, 14);
  geo.translate(0, -(len / 2 + r * 0.6), 0);
  const m = new T.Mesh(geo, material); m.castShadow = true; return m;
}
const joint = (x, y, z, parent) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
function part(geo, material, parent, x = 0, y = 0, z = 0) { const m = new T.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; }

/** The simple body-part person: used until the real models have loaded, or if they fail. */
export function createPrimitivePerson(look) {
  const f = look.build === 'f', mus = look.muscle ? 1.15 : 1;
  const skin = M(look.skin, 0.55), shirt = M(look.shirt), shorts = M(look.shorts), hairM = M(look.hair, 0.5);
  const shoe = M(look.shoe || '#ffffff', 0.5), sole = M(look.sole || '#333333'), sock = M('#ffffff');
  const root = new T.Group();
  const body = joint(0, 0, 0, root);           // bobbing / crouch
  const hips = joint(0, 0.93, 0, body);

  // legs
  const legs = [];
  for (const k of [-1, 1]) {
    const thigh = joint(k * (f ? 0.085 : 0.095), 0, 0, hips);
    thigh.add(limb(f ? 0.068 : 0.075 * mus, 0.34, skin));
    const knee = joint(0, -0.43, 0, thigh);
    knee.add(limb(f ? 0.055 : 0.06 * mus, 0.34, skin));
    part(new T.CylinderGeometry(0.052, 0.05, 0.08, 12), sock, knee, 0, -0.38, 0);
    const foot = part(new T.BoxGeometry(0.1, 0.07, 0.24), shoe, knee, 0, -0.44, 0.04);
    part(new T.BoxGeometry(0.105, 0.025, 0.25), sole, foot, 0, -0.04, 0);
    legs.push({ thigh, knee, k });
  }
  // shorts or skirt
  if (look.bottom === 'skirt') {
    part(new T.CylinderGeometry(f ? 0.15 : 0.17, f ? 0.25 : 0.27, 0.24, 20, 1, true), shorts, hips, 0, -0.07, 0).material.side = T.DoubleSide;
  } else {
    part(new T.CylinderGeometry(0.17, 0.19, 0.12, 20), shorts, hips, 0, 0.0, 0);
    for (const k of [-1, 1]) part(new T.CylinderGeometry(0.085 * mus, 0.09 * mus, 0.2, 14), shorts, hips, k * 0.095, -0.12, 0);
  }

  // torso
  const spine = joint(0, 0.04, 0, hips);
  const crop = look.top === 'crop', tank = look.top === 'tank' || crop;
  const torsoR = f ? 0.135 : 0.16 * mus;
  const torso = part(new T.CapsuleGeometry(torsoR, f ? 0.3 : 0.32, 8, 18), shirt, spine, 0, 0.3, 0);
  torso.scale.set(f ? 1.05 : 1.15, 1, 0.72);
  if (crop) { const mid = part(new T.CylinderGeometry(torsoR * 0.92, torsoR * 1.0, 0.14, 18), skin, spine, 0, 0.07, 0); mid.scale.set(1.05, 1, 0.72); torso.position.y = 0.36; torso.scale.y = 0.78; }
  if (f) for (const k of [-1, 1]) part(new T.SphereGeometry(0.06, 14, 10), shirt, spine, k * 0.06, 0.42, 0.07);
  part(new T.CylinderGeometry(0.05, 0.055, 0.1, 12), skin, spine, 0, 0.62, 0); // neck
  // stripe on the shirt
  const stripe = part(new T.CylinderGeometry(torsoR * 1.01, torsoR * 1.01, 0.03, 18, 1, true), M('#ffffff'), spine, 0, 0.36, 0); stripe.scale.set(f ? 1.05 : 1.15, 1, 0.72);

  // head
  const head = joint(0, 0.74, 0, spine);
  part(new T.SphereGeometry(0.105, 24, 18), skin, head, 0, 0, 0).scale.set(0.92, 1.08, 1);
  for (const k of [-1, 1]) {
    part(new T.SphereGeometry(0.014, 8, 6), M('#1b1b1b', 0.3), head, k * 0.036, 0.012, 0.094);
    part(new T.SphereGeometry(0.022, 8, 6), skin, head, k * 0.098, 0, 0); // ears
  }
  part(new T.BoxGeometry(0.04, 0.008, 0.01), M(look.lips || '#8a3b2e'), head, 0, -0.05, 0.095);
  const st = look.hairStyle;
  const cap = part(new T.SphereGeometry(0.115, 24, 16, 0, Math.PI * 2, 0, Math.PI * (st === 'bob' ? 0.62 : 0.52)), hairM, head, 0, 0.012, -0.008);
  cap.scale.set(st === 'curly' ? 1.12 : 1, st === 'curly' ? 1.1 : 1, st === 'bob' ? 1.05 : 1);
  if (st === 'bob') part(new T.CylinderGeometry(0.118, 0.125, 0.12, 20, 1, true, Math.PI * 0.25, Math.PI * 1.5), hairM, head, 0, -0.03, -0.005).material.side = T.DoubleSide;
  let tail = null;
  if (st === 'ponytail') {
    tail = joint(0, 0.04, -0.1, head);
    const t = limb(0.035, 0.18, hairM); tail.add(t); tail.rotation.x = -0.5;
    part(new T.TorusGeometry(0.03, 0.012, 8, 14), shirt, tail, 0, -0.01, 0).rotation.x = Math.PI / 2;
  }
  if (st === 'curly') for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; part(new T.SphereGeometry(0.04, 10, 8), hairM, head, Math.cos(a) * 0.1, 0.06 + (i % 2) * 0.03, Math.sin(a) * 0.1); }
  if (st === 'quiff') part(new T.SphereGeometry(0.06, 12, 10), hairM, head, 0, 0.1, 0.05).scale.set(1.3, 0.6, 1);
  if (look.beard) part(new T.SphereGeometry(0.1, 18, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.4), hairM, head, 0, 0, 0.012).scale.set(0.95, 1.05, 1);
  if (look.headband) part(new T.CylinderGeometry(0.11, 0.11, 0.03, 20, 1, true), M(look.headband), head, 0, 0.05, 0).material.side = T.DoubleSide;
  if (look.visor) {
    part(new T.CylinderGeometry(0.113, 0.113, 0.035, 20, 1, true), M(look.visor), head, 0, 0.055, 0).material.side = T.DoubleSide;
    part(new T.CylinderGeometry(0.11, 0.11, 0.008, 20, 1, false, -Math.PI * 0.4, Math.PI * 0.8), M(look.visor), head, 0, 0.04, 0.06).scale.set(1, 1, 1.2);
  }

  // arms: right = local -X
  const arms = {};
  for (const [name, k] of [['R', -1], ['L', 1]]) {
    const sh = joint(k * (f ? 0.17 : 0.21 * mus), 0.52, 0, spine);
    sh.rotation.order = 'YXZ';
    sh.add(limb(f ? 0.045 : 0.055 * mus, 0.22, skin));
    if (!tank) part(new T.CylinderGeometry(0.065 * mus, 0.07 * mus, 0.12, 12), shirt, sh, 0, -0.04, 0);
    const el = joint(0, -0.31, 0, sh);
    el.add(limb(f ? 0.038 : 0.045 * mus, 0.2, skin));
    part(new T.SphereGeometry(0.045, 12, 10), skin, el, 0, -0.29, 0);
    if (look.wrist) part(new T.CylinderGeometry(0.046, 0.046, 0.04, 12), M(look.wrist), el, 0, -0.24, 0);
    arms[name] = { sh, el, k };
  }
  // paddle in the right hand
  const pad = joint(0, -0.3, 0, arms.R.el);
  part(new T.CylinderGeometry(0.016, 0.018, 0.12, 10), M('#2b2b2b'), pad, 0, -0.04, 0);
  const face = part(new T.CylinderGeometry(0.1, 0.1, 0.014, 24), M(look.paddle || '#ffd23f', 0.4), pad, 0, -0.2, 0);
  face.scale.set(1, 1, 1.15); face.rotation.x = Math.PI / 2;
  part(new T.TorusGeometry(0.1, 0.008, 6, 24), M(look.paddleEdge || '#b88f12'), pad, 0, -0.2, 0).scale.set(1, 1.15, 1);

  const st8 = { x: null, y: null, speed: 0, phase: 0 };
  return {
    root, primitive: true,
    update(p, side, game, dt) {
      root.position.set(p.x - CX, 0, p.y - COURT.NET);
      root.rotation.y = side === 'P' ? Math.PI : 0;
      // walking from the distance moved
      if (st8.x === null) { st8.x = p.x; st8.y = p.y; }
      const d = Math.hypot(p.x - st8.x, p.y - st8.y); st8.x = p.x; st8.y = p.y;
      const v = dt > 0 ? d / dt : 0;
      st8.speed += (Math.min(v, 6) - st8.speed) * Math.min(1, dt * 10);
      st8.phase += d * 4.2;
      const m = Math.min(1, st8.speed / 3), s = Math.sin(st8.phase);
      const ready = game.phase === 'rally' && game.lastHitter && game.lastHitter !== side ? 1 : 0.4;
      body.position.y = -0.04 * ready - Math.abs(Math.cos(st8.phase)) * 0.03 * m;
      for (const L of legs) {
        const ph = s * L.k;
        L.thigh.rotation.x = -ph * 0.65 * m - 0.18 * ready;
        L.knee.rotation.x = (0.25 * ready) + Math.max(0, L.k * Math.cos(st8.phase)) * 0.9 * m;
      }
      spine.rotation.x = 0.12 * ready + 0.12 * m;
      if (tail) tail.rotation.x = -0.5 - 0.3 * m + Math.sin(st8.phase * 0.5) * 0.25 * m;
      // arms: free arm swings with the run; racket arm holds the paddle ready or swings
      arms.L.sh.rotation.set(s * 0.6 * m + 0.2, 0, 0.18);
      arms.L.el.rotation.x = -0.7;
      const t = p.swing > 0 ? 1 - Math.min(1, p.swing / 0.32) : -1;
      const R = arms.R;
      if (t >= 0) {
        const a = Math.sin(t * Math.PI), u = t;               // a: out and back, u: progress
        if (p.backhand) { // starts across the chest, sweeps out to the right side
          R.sh.rotation.set(-1.2 * a - 0.3, 1.1 - 2.4 * u, 0.9 - 1.6 * u);
          spine.rotation.y = 0.6 - 1.0 * u;
        } else {          // racket back, then forward and across
          R.sh.rotation.set(-1.0 * a - 0.3, -1.3 + 2.6 * u, -0.7 + 0.5 * a);
          spine.rotation.y = -0.6 + 1.1 * u;
        }
        R.el.rotation.x = -0.35;
      } else {
        R.sh.rotation.set(-0.55 - s * 0.3 * m, 0, -0.25);
        R.el.rotation.x = -0.9;
        spine.rotation.y = 0;
      }
      pad.rotation.set(-0.4, 0, 0);
    },
  };
}

// ---------------------------------------------------------------------------
// Real people: Quaternius "Universal Base Characters" (CC0), rigged with a
// UE-style skeleton. Posed in code each frame by aiming bones at directions.
// Clothes are painted on in the shader from the body's rest-pose shape.

let MODELS = null, loading = null;

// Realistic people: Microsoft Rocketbox avatars (MIT licence). Every woman (and every man) in the
// set shares one skeleton, so a sports body (body_f / body_m) takes the face and hair of another
// avatar (head_<id>): Linh = Female_Adult_08, Mai = Sports_Female_02, Vy = Female_Adult_05,
// Thảo = Female_Adult_01, Khang = Male_Adult_10, Tuấn = Male_Adult_09, Minh = Male_Adult_06,
// Nam = Sports_Male_04. `skin` is each texture's typical skin colour, used to match body to face.
const RBX_DIR = 'src/assets/rbx/';
const RBX_BODY = { f: { skin: [200, 147, 114] }, m: { skin: [201, 143, 117] } };
const RBX_HEAD = {
  linh: { build: 'f', skin: [183, 133, 100] }, mai: { build: 'f', skin: [193, 144, 110] }, vy: { build: 'f', skin: [179, 122, 90] }, thao: { build: 'f', skin: [178, 132, 97] },
  khang: { build: 'm', skin: [168, 114, 68] }, tuan: { build: 'm', skin: [193, 145, 109] }, minh: { build: 'm', skin: [191, 136, 104] }, nam: { build: 'm', skin: [197, 137, 107] },
};
export const HEAD_IDS = Object.keys(RBX_HEAD);
let gl = null;
function files() {
  if (gl) return gl;
  const loader = new T.GLTFLoader(), tex = new T.TextureLoader();
  const glb = (n) => new Promise((ok, no) => loader.load(RBX_DIR + n + '.glb', ok, undefined, no));
  const img = (n, srgb = true) => new Promise((ok, no) => tex.load(RBX_DIR + n + '.webp', (t) => { t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; ok(t); }, undefined, no));
  const part = async (glbName, texName, extra = {}) => ({ gltf: await glb(glbName), map: await img(texName), normal: await img(texName + '_n', false), ...extra });
  return (gl = { img, part });
}
/** The two bodies (and any faces listed). Faces load one by one when a character is picked (loadHead). */
export function loadModels(ids = []) {
  loading ||= (async () => {
    const { part } = files();
    const [bf, bm] = await Promise.all([part('body_f', 'body_f'), part('body_m', 'body_m')]);
    MODELS = { f: bf, m: bm, heads: {} };
    return MODELS;
  })();
  return ids.length ? loading.then(() => Promise.all(ids.map(loadHead))).then(() => MODELS) : loading;
}
const headLoads = {};
/** Load one character's face and hair; resolves true when ready. */
export function loadHead(id) {
  if (!RBX_HEAD[id]) return Promise.resolve(false);
  headLoads[id] ||= loadModels().then(async () => {
    const { img, part } = files();
    MODELS.heads[id] = await part('head_' + id, 'head_' + id, { hair: await img('hair_' + id) });
    return true;
  }).catch(() => { delete headLoads[id]; return false; });
  return headLoads[id];
}
export const headReady = (id) => !!MODELS?.heads[id];

/** A real person once the bodies and some face of that build are loaded (theirs, or another while theirs loads). */
export function createPerson(look) {
  const build = look.build === 'f' ? 'f' : 'm';
  const ok = MODELS && (headReady(look.id) || HEAD_IDS.some((id) => RBX_HEAD[id].build === build && headReady(id)));
  return ok ? createRealPerson(look) : createPrimitivePerson(look);
}

// clothes regions in rest pose (metres; y up, arms out along x)
const CUT = {
  f: { neck: 1.44, shoulderX: 0.2, sleeveX: 0.36, shirtBot: 0.97, cropBot: 1.16, shortsBot: 0.66, sock: 0.15, shoe: 0.085 },
  m: { neck: 1.49, shoulderX: 0.25, sleeveX: 0.42, shirtBot: 0.96, cropBot: 1.16, shortsBot: 0.6, sock: 0.16, shoe: 0.09 },
  // Rocketbox bodies (A-pose: below the armpit at `armY` the arms slope out by `arm` metres per metre;
  // measured from the meshes: torso half-width <= 0.17 m, inner arm edge ~0.17 + (armY - y))
  rf: { neck: 1.42, shoulderX: 0.17, sleeveX: 0.3, shirtBot: 0.95, cropBot: 1.13, shortsBot: 0.64, sock: 0.14, shoe: 0.08, arm: 1.0, armY: 1.3, zUp: true },
  rm: { neck: 1.5, shoulderX: 0.18, sleeveX: 0.34, shirtBot: 0.97, cropBot: 1.17, shortsBot: 0.62, sock: 0.15, shoe: 0.085, arm: 1.0, armY: 1.32, zUp: true },
};
/** `clip`: drop everything above this rest height (used to keep only the neck of a spare head piece). */
function clothesMaterial(src, look, build, skinTex, tint = null, clip = 99, keepHair = false, fadeAt = 0) {
  const m = src.clone();
  m.map = skinTex;
  // tint the skin texture toward the character's skin tone
  const sk = new T.Color(look.skin || '#e0b090'), mx = Math.max(sk.r, sk.g, sk.b) || 1;
  const l = sk.getHSL({}, T.SRGBColorSpace).l, bright = l < 0.65 ? 0.95 : 0.6 + l * 0.85; // fair skin gets a lighter multiplier
  m.color = tint || new T.Color(sk.r / mx, sk.g / mx, sk.b / mx).lerp(new T.Color('#ffffff'), 0.55).multiplyScalar(bright);
  const c = CUT[build], top = look.top === 'crop' ? 2 : look.top === 'tank' ? 1 : 0;
  const u = {
    uShirt: { value: new T.Color(look.shirt) }, uShorts: { value: new T.Color(look.shorts) }, uShoe: { value: new T.Color(look.shoe || '#ffffff') },
    uStripe: { value: new T.Color(look.trim || (new T.Color(look.shirt).getHSL({}).l > 0.6 ? '#1d2230' : '#ffffff')) }, uTop: { value: top },
    uCut: { value: new T.Vector4(c.neck, c.shoulderX, c.sleeveX, top === 2 ? c.cropBot : c.shirtBot) },
    // under a skirt the painted shorts stay hidden
    uCut2: { value: new T.Vector3(c.shortsBot + (look.bottom === 'skirt' ? 0.11 : 0), c.sock, c.shoe) }, uArm: { value: c.arm || 0 }, uArmY: { value: c.armY ?? c.neck }, uClip: { value: clip }, uHair: { value: keepHair ? 1 : 0 }, uFade: { value: fadeAt }, uSkinTex: { value: new T.Color().setRGB(...(RBX_BODY[build.slice(-1)] || RBX_BODY.f).skin.map((v) => lin(v))) },
    uInvTint: { value: new T.Color(1 / m.color.r, 1 / m.color.g, 1 / m.color.b) },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', c.zUp ? '#include <begin_vertex>\nvRest = vec3(position.x, position.z, -position.y);' : '#include <begin_vertex>\nvRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; uniform vec3 uShirt, uShorts, uShoe, uStripe, uInvTint; uniform int uTop; uniform vec4 uCut; uniform vec3 uCut2; uniform float uArm, uArmY, uClip, uHair, uFade; uniform vec3 uSkinTex;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
bool clothed = false;
{
  float y = vRest.y, ax = abs(vRest.x);
  if (y > uClip + max(0.0, -vRest.z) * 1.6) discard; // the borrowed head sits higher at the back of the neck
  // long hair modelled into the head piece: dark, not reddish (old clothes straps are), on the head or down the back
  bool hair = uHair > 0.5 && dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) < 0.12 && diffuseColor.r < diffuseColor.g * 1.5 + 0.02 && (y > uCut.x + 0.05 || vRest.z < -0.06);
  // the borrowed face fades out down the neck (fine dither) into the body's own skin, so no patch of another skin tone shows
  if (uFade > 0.0 && !hair) {
    float yb = y - max(0.0, -vRest.z) * 1.6, f = clamp((uFade - 0.015 - yb) / 0.05, 0.0, 1.0); // starts just under the chin, where the body piece is behind it
    // 4x4 ordered (Bayer) dither in screen space: reads as a soft blend
    const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
    ivec2 q = ivec2(mod(floor(gl_FragCoord.xy), 4.0));
    if ((BAYER[q.x + q.y * 4] + 0.5) / 16.0 < f) discard;
  }
  bool arm = ax > uCut.y + max(0.0, uArmY - y) * uArm && y > 0.7;
  float neckY = uCut.x + ((uTop != 1 && ax > 0.075) ? 0.09 : 0.0); // a tee covers the shoulders
  if (uTop != 1 && vRest.z > -0.045 && ax < 0.085) neckY -= 0.055 * (1.0 - ax * ax / 0.0072); // a round neckline in front, not a square one (the body's middle is at z -0.05)
  bool torso = !arm && y < neckY && y > uCut.w;
  if (uTop == 1 && torso && ax > uCut.y * 0.62 + (uCut.x - y - 0.02) * 0.35) torso = false;       // tank: armholes cut in a slope to the armpit
  float scoop = ax / (uCut.y * 0.45);
  if (uTop == 1 && torso && scoop < 1.0 && y > uCut.x - 0.1 + scoop * scoop * 0.1) torso = false;  // tank: rounded neckline
  bool sleeve = uTop == 0 && arm && ax < uCut.z && y > uCut.x - 0.3;
  bool shorts = !arm && y < uCut.w + 0.04 && y > uCut2.x && (uTop != 2 || y < 1.02);
  // fabric: a fine knit that catches the light a little, trims at the hem, sleeves and armholes
  float weave = 0.97 + 0.03 * sin(vRest.y * 900.0) * sin((vRest.x + vRest.z) * 900.0);
  if (hair) {}
  else if (torso || sleeve) {
    clothed = true;
    diffuseColor.rgb = uShirt * weave;
    float edge = min(abs(y - uCut.w), sleeve ? abs(ax - uCut.z) : 1.0);
    if (uTop == 1 && torso) edge = min(edge, abs(ax - (uCut.y * 0.62 + (uCut.x - y - 0.02) * 0.35)));
    if (edge < 0.012) diffuseColor.rgb = mix(uShirt, uStripe, 0.75);
    // side panel in a darker shade, as on real sports tops
    if (torso && ax > uCut.y * 0.78 && ax < uCut.y * 0.86) diffuseColor.rgb *= 0.82;
  }
  else if (shorts) { clothed = true; diffuseColor.rgb = uShorts * weave; if (abs(y - uCut2.x) < 0.012) diffuseColor.rgb = mix(uShorts, uStripe, 0.6); }
  else if (y < uCut2.z) { diffuseColor.rgb = uShoe; if (y < 0.025) diffuseColor.rgb = vec3(0.92); }
  else if (y < uCut2.y) diffuseColor.rgb = vec3(0.95);
  // the sports body's own halter straps around the neck: skin there
  else if (uHair < 0.5 && y > uCut.x - 0.12 && diffuseColor.r > diffuseColor.g * 1.6 && dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) < 0.2) diffuseColor.rgb = diffuse * uSkinTex; // darker than skin (linear lum ~0.35)
}`)
      // clothes hide the body's own bumps (underwear lines, muscles): keep only a hint of the normal map there
      .replace('#include <normal_fragment_maps>', 'vec3 nBody = normal;\n#include <normal_fragment_maps>\nif (clothed) normal = normalize(mix(nBody, normal, 0.12));').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float y = vRest.y; if (y < uCut.x && y > uCut2.x) roughnessFactor = max(roughnessFactor, 0.85); }');
  };
  m.customProgramCacheKey = () => 'clothes-' + build;
  return m;
}

/** A real pickleball paddle: an elongated rounded face with an edge guard, a wrapped handle. */
function paddleMesh(look) {
  const g = new T.Group();
  const W = 0.095, Y0 = 0.13, Y1 = 0.41, r = 0.045; // half width, face from the throat to the tip, corner radius
  const shape = new T.Shape();
  shape.moveTo(-W + 0.02, Y0); shape.lineTo(W - 0.02, Y0); shape.quadraticCurveTo(W, Y0, W, Y0 + 0.03);
  shape.lineTo(W, Y1 - r); shape.quadraticCurveTo(W, Y1, W - r, Y1); shape.lineTo(-W + r, Y1); shape.quadraticCurveTo(-W, Y1, -W, Y1 - r);
  shape.lineTo(-W, Y0 + 0.03); shape.quadraticCurveTo(-W, Y0, -W + 0.02, Y0);
  const faceGeo = new T.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 8 });
  faceGeo.translate(0, 0, -0.006);
  // the face graphic: the colour with a darker sweep and a light stripe, like a real carbon paddle
  let map = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const x = c.getContext('2d'), base = look.paddle || '#ffd23f', dark = look.paddleEdge || '#b88f12';
    const gr = x.createLinearGradient(0, 0, 64, 128); gr.addColorStop(0, base); gr.addColorStop(0.55, base); gr.addColorStop(1, dark);
    x.fillStyle = gr; x.fillRect(0, 0, 64, 128);
    x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.moveTo(0, 70); x.lineTo(64, 40); x.lineTo(64, 48); x.lineTo(0, 78); x.fill();
    x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 118, 64, 10);
    map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
    // UVs from the face outline (ExtrudeGeometry uses x, y as UV)
    const uv = faceGeo.attributes.uv, pos = faceGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + W) / (2 * W), (pos.getY(i) - Y0) / (Y1 - Y0));
  }
  const face = new T.Mesh(faceGeo, new T.MeshStandardMaterial({ color: map ? '#ffffff' : (look.paddle || '#ffd23f'), map, roughness: 0.45, metalness: 0.05 }));
  face.castShadow = true; g.add(face);
  // edge guard: a dark rim around the sides and the tip
  const pts = shape.getPoints(10).map((p) => new T.Vector3(p.x, p.y, 0)).filter((p) => p.y > Y0 + 0.005);
  const rim = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 0.0085, 6, false), M('#1d1f24', 0.5));
  g.add(rim);
  const handle = new T.Mesh(new T.CylinderGeometry(0.0155, 0.017, 0.135, 8), M('#26282d', 0.9)); handle.position.y = 0.065; g.add(handle);
  const cap = new T.Mesh(new T.CylinderGeometry(0.019, 0.019, 0.012, 8), M(look.paddleEdge || '#b88f12', 0.5)); cap.position.y = 0.002; g.add(cap);
  return g;
}

/** Loose sports shorts: a waist piece and two leg openings that follow the thighs (over the painted shorts). */
function shortsMesh(look, build) {
  const mat = M(look.shorts || '#20242c', 0.85); mat.side = T.DoubleSide;
  const m = build === 'm';
  const waist = new T.Mesh(new T.CylinderGeometry(m ? 0.165 : 0.155, m ? 0.185 : 0.175, 0.2, 20, 1, true), mat);
  waist.scale.z = 0.8;
  const legs = [0, 1].map(() => {
    const geo = new T.CylinderGeometry(m ? 0.098 : 0.088, m ? 0.112 : 0.1, m ? 0.26 : 0.16, 14, 1, true);
    geo.translate(0, -(m ? 0.13 : 0.08), 0); // hangs down from the hip joint
    const leg = new T.Mesh(geo, mat); leg.castShadow = true;
    const hem = new T.Mesh(new T.TorusGeometry(m ? 0.112 : 0.1, 0.006, 4, 16), M(new T.Color(look.shorts || '#20242c').getHSL({}).l > 0.6 ? '#1d2230' : '#ffffff', 0.7));
    hem.rotation.x = Math.PI / 2; hem.position.y = -(m ? 0.26 : 0.16); leg.add(hem);
    return leg;
  });
  waist.castShadow = true;
  return { waist, legs };
}

/** A pleated tennis skirt, a little flared, with a trim at the hem. */
function skirtMesh(look) {
  const n = 48, top = 0.16, bot = 0.225, h = 0.25, geo = new T.CylinderGeometry(top, bot, h, n, 2, true);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { // pleats: every other vertex steps out, more toward the hem
    const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i), a = Math.atan2(z, x), k = Math.round(((a + Math.PI) / (2 * Math.PI)) * n);
    const out = (k % 2 ? 0.012 : -0.004) * (0.3 + 0.7 * (0.5 - y / h)), rr = Math.hypot(x, z) + out;
    pos.setXYZ(i, Math.cos(a) * rr, y, Math.sin(a) * rr);
  }
  geo.computeVertexNormals();
  const mat = M(look.shorts || '#ffffff', 0.8); mat.side = T.DoubleSide; mat.flatShading = true;
  const skirt = new T.Mesh(geo, mat); skirt.castShadow = true;
  const hem = new T.Mesh(new T.TorusGeometry(bot + 0.008, 0.005, 4, n), M(look.shirt || '#ff4f8b', 0.6));
  hem.rotation.x = Math.PI / 2; hem.position.y = -h / 2 + 0.012; skirt.add(hem);
  return skirt;
}


// ---- Body motion for the strokes --------------------------------------------------------
// Built from how coaches teach each shot (USA Pickleball, pickleball.com, The Dink):
// stay low through the knees, unit turn of hips and shoulders, short backswing, contact in
// front, compact dinks from the shoulder, backhand flick with the paddle tip down and the wrist
// laid back then snapping up to finish at the ceiling, overheads from a sideways "trophy" pose.
//
// Directions are in the player's own space for a right-hander: x = right, y = up, z = toward
// the net. ua/la = paddle arm (upper arm, forearm), pd = where the paddle tip points,
// fn = which way the hitting face looks, ul/ll = free arm. drop = hips sink (knees bend to
// match), lean = bend forward, yaw/hip = shoulder/hip turn (+ = right side back),
// wide = stance width, stagger = left foot forward (+) or right foot forward (-).
const NUM = ['drop', 'lean', 'yaw', 'hip', 'wide', 'stagger', 'lock', 'hp', 'hs', 'jump']; // hp: head down, hs: head shake, jump: feet off the ground
const VEC = ['ua', 'la', 'pd', 'fn', 'ul', 'll'];
// measured from real players at the kitchen line (video, MediaPipe): feet ~1.7× shoulder width,
// knees bent, elbows hanging close to the body, forearms forward, paddle up in front of the chest
const BASE = { drop: 0.2, lean: 0.18, yaw: 0, hip: 0, wide: 0.38, stagger: 0.08, lock: 0, hp: 0, hs: 0, jump: 0,
  ua: [0.14, -0.88, 0.42], la: [-0.28, 0.2, 0.94], pd: [-0.1, 0.9, 0.4], fn: [0, 0, 1], ul: [0.16, -0.88, 0.42], ll: [-0.28, 0.12, 0.95] };
const P = (o, base = BASE) => ({ ...base, ...o });
/** Ready at the kitchen: knees bent, paddle up in front of the chest, free hand near the paddle. */
export const READY = P({});
const READY_BACK = P({ drop: 0.1, lean: 0.12, wide: 0.18, la: [-0.3, 0.15, 0.95], pd: [-0.1, 0.75, 0.65] });
const IDLE = P({ drop: 0.02, lean: 0.05, wide: 0.1, stagger: 0, ua: [0.22, -0.92, 0.2], la: [0.12, -0.45, 0.9], pd: [0.1, -0.2, 1], ul: [0.2, -0.95, 0.1], ll: [0.1, -0.6, 0.8] });

/** keys: [time (s, contact = 0), pose changes]; each key builds on the one before. */
function S(keys) {
  let prev = BASE; const out = [];
  for (const [t, o] of keys) { prev = P(o, prev); out.push({ t, pose: prev }); }
  return out;
}
// the free arm folds in when the paddle arm finishes across the body
const FOLD = { ul: [0.45, -0.75, 0.25], ll: [0.25, -0.55, 0.6] };
export const STROKES = {
  dink: {
    // forehand dink as in the video: wide and low, a short pendulum from the shoulder, the free arm out to the side
    fh: S([[-0.4, { drop: 0.25, lean: 0.2, yaw: 0.2, hip: 0.1, wide: 0.38, stagger: 0.25, ua: [0.3, -0.85, 0.3], la: [0.25, -0.75, 0.5], pd: [0.35, -0.55, 0.75], fn: [0.1, 0.35, 1], ul: [0.5, -0.82, 0.25], ll: [0.55, -0.7, 0.4] }],
      [-0.12, { yaw: 0.25, ua: [0.32, -0.9, -0.05], la: [0.28, -0.85, 0.2], pd: [0.4, -0.7, 0.45] }],
      [0, { yaw: 0.05, ua: [0.28, -0.8, 0.45], la: [0.18, -0.6, 0.8], pd: [0.3, -0.4, 0.9], fn: [0, 0.45, 1] }],
      [0.2, { drop: 0.23, yaw: 0, ua: [0.22, -0.6, 0.75], la: [0.1, -0.3, 1], pd: [0.15, -0.05, 1], fn: [0, 0.55, 0.9] }],
      [0.6, READY]]),
    bh: S([[-0.4, { drop: 0.25, lean: 0.2, yaw: -0.25, hip: -0.1, wide: 0.38, stagger: -0.2, ua: [-0.05, -0.85, 0.45], la: [-0.3, -0.7, 0.45], pd: [-0.5, -0.5, 0.6], fn: [-0.1, 0.35, 1], ul: [-0.1, -0.8, 0.55], ll: [-0.55, -0.45, 0.7] }],
      [-0.12, { ua: [-0.1, -0.85, 0.35], la: [-0.4, -0.75, 0.2], pd: [-0.6, -0.6, 0.35] }],
      [0, { yaw: -0.05, ua: [0.1, -0.8, 0.55], la: [-0.05, -0.6, 0.8], pd: [-0.2, -0.4, 0.9], fn: [0, 0.45, 1], ul: [0.4, -0.85, -0.1], ll: [0.35, -0.85, -0.2] }],
      [0.2, { drop: 0.23, yaw: 0.05, ua: [0.18, -0.6, 0.75], la: [0.05, -0.3, 1], pd: [0, -0.05, 1], fn: [0, 0.55, 0.9] }],
      [0.6, READY]]),
  },
  // attack from a low ball at the kitchen line: tip down, wrist laid back, contact in front, snap up
  flick: {
    bh: S([[-0.42, { drop: 0.26, lean: 0.22, yaw: -0.35, hip: -0.15, wide: 0.39, stagger: -0.2, ua: [-0.05, -0.8, 0.5], la: [-0.35, -0.75, 0.4], pd: [-0.15, -0.95, 0.25], fn: [-0.2, 0.2, 1] }],
      [-0.1, { la: [-0.4, -0.7, 0.45], pd: [-0.35, -0.85, -0.1], fn: [-0.1, 0.5, 0.9] }],
      [0, { drop: 0.24, yaw: -0.15, ua: [0.05, -0.7, 0.7], la: [-0.15, -0.5, 0.85], pd: [-0.05, -0.7, 0.7], fn: [0, 0.55, 0.85] }],
      [0.09, { yaw: 0, ua: [0.15, -0.45, 0.85], la: [0.1, 0, 1], pd: [0.1, 0.8, 0.6], fn: [0, 0.2, 1] }],
      [0.24, { drop: 0.17, yaw: 0.1, hip: 0.05, ua: [0.2, -0.2, 0.9], la: [0.15, 0.5, 0.85], pd: [0.05, 1, 0.15], fn: [0, -0.1, 1] }],
      [0.62, READY]]),
    fh: S([[-0.42, { drop: 0.26, lean: 0.22, yaw: 0.3, hip: 0.15, wide: 0.39, stagger: 0.25, ua: [0.35, -0.8, 0.3], la: [0.35, -0.75, 0.3], pd: [0.3, -0.95, 0.1], fn: [0.2, 0.2, 1] }],
      [-0.1, { pd: [0.35, -0.85, -0.15], fn: [0.1, 0.5, 0.9] }],
      [0, { drop: 0.24, yaw: 0.1, ua: [0.3, -0.7, 0.65], la: [0.2, -0.5, 0.85], pd: [0.15, -0.6, 0.8], fn: [0, 0.55, 0.85] }],
      [0.09, { yaw: 0, ua: [0.2, -0.45, 0.85], la: [0, 0, 1], pd: [-0.05, 0.8, 0.6], fn: [0, 0.2, 1] }],
      [0.24, { drop: 0.17, yaw: -0.15, ua: [0.1, -0.2, 0.95], la: [-0.1, 0.55, 0.85], pd: [-0.2, 1, 0.2], fn: [0, -0.1, 1] }],
      [0.62, READY]]),
  },
  drive: {
    // the free arm reaches out toward the ball for balance on the turn (like the players in the video)
    fh: S([[-0.5, { drop: 0.22, lean: 0.14, yaw: 0.9, hip: 0.6, wide: 0.38, stagger: 0.35, ua: [0.45, -0.82, -0.2], la: [0.45, -0.35, -0.8], pd: [0.25, 0.55, -0.8], fn: [0.9, 0, 0.4], ul: [0.75, -0.3, 0.6], ll: [0.55, 0.05, 0.85] }],
      [-0.2, { yaw: 1.0, hip: 0.7, ua: [0.5, -0.8, -0.3], la: [0.5, -0.45, -0.75], pd: [0.4, 0.2, -0.9], fn: [0.9, 0.1, 0.3], ul: [0.85, -0.15, 0.5], ll: [0.6, 0.15, 0.8] }],
      [-0.07, { yaw: 0.55, hip: 0.2, ua: [0.55, -0.75, 0.1], la: [0.6, -0.5, -0.2], pd: [0.6, -0.25, -0.75], fn: [0.6, 0.1, 0.8] }],
      [0, { yaw: 0.05, hip: -0.1, stagger: 0.42, ua: [0.55, -0.55, 0.6], la: [0.3, -0.25, 0.95], pd: [0.75, -0.05, 0.65], fn: [0, 0.15, 1], ul: [0.35, -0.6, 0.6], ll: [0.1, -0.4, 0.9] }],
      [0.12, { yaw: -0.45, hip: -0.35, ua: [0.05, -0.1, 0.95], la: [-0.4, 0.35, 0.85], pd: [-0.1, 0.6, 0.8], fn: [-0.5, 0.3, 0.8] }],
      [0.3, { drop: 0.1, yaw: -0.8, hip: -0.5, ua: [-0.35, 0.45, 0.8], la: [-0.75, 0.55, 0.25], pd: [-0.5, 0.8, -0.3], fn: [-0.8, 0.2, -0.4], ...FOLD }],
      [0.7, READY_BACK]]),
    bh: S([[-0.5, { drop: 0.22, lean: 0.14, yaw: -1.0, hip: -0.6, wide: 0.38, stagger: -0.35, ua: [-0.5, -0.7, 0.35], la: [-0.55, -0.35, -0.5], pd: [-0.35, 0.3, -0.9], fn: [-0.9, 0, 0.3], ul: [-0.2, -0.6, 0.6], ll: [0.35, -0.1, 0.9] }],
      [-0.2, { yaw: -1.1, hip: -0.7, ua: [-0.55, -0.65, 0.2], la: [-0.6, -0.4, -0.7], pd: [-0.45, 0.1, -0.9] }],
      [-0.07, { yaw: -0.6, hip: -0.25, ua: [-0.3, -0.6, 0.6], la: [-0.45, -0.45, 0], pd: [-0.7, -0.3, -0.6], fn: [-0.6, 0.1, 0.8] }],
      [0, { yaw: -0.15, hip: 0.05, stagger: -0.42, ua: [0.2, -0.55, 0.8], la: [0.25, -0.25, 0.95], pd: [-0.5, 0, 0.85], fn: [0, 0.15, 1], ul: [0.5, -0.6, -0.2], ll: [0.3, -0.5, -0.3] }],
      [0.12, { yaw: 0.3, ua: [0.55, -0.1, 0.8], la: [0.6, 0.35, 0.7], pd: [0.3, 0.7, 0.65], fn: [0.5, 0.2, 0.8] }],
      [0.3, { drop: 0.1, yaw: 0.55, hip: 0.3, ua: [0.8, 0.35, 0.45], la: [0.75, 0.65, 0], pd: [0.4, 0.9, -0.2], fn: [0.8, 0.2, -0.4], ul: [0.65, -0.5, -0.6], ll: [0.3, -0.6, -0.6] }],
      [0.7, READY_BACK]]),
  },
  // third-shot drop from the back: a long, smooth pendulum from the shoulder, legs lift the ball
  drop: {
    fh: S([[-0.45, { drop: 0.2, lean: 0.16, yaw: 0.45, hip: 0.25, wide: 0.35, stagger: 0.35, ua: [0.45, -0.8, -0.1], la: [0.35, -0.75, 0.05], pd: [0.45, -0.6, 0.6], fn: [0.3, 0.5, 0.8] }],
      [-0.15, { ua: [0.45, -0.82, -0.35], la: [0.35, -0.8, -0.25], pd: [0.4, -0.75, -0.4], fn: [0.3, 0.6, 0.7] }],
      [0, { yaw: 0.05, hip: 0, ua: [0.35, -0.85, 0.35], la: [0.2, -0.65, 0.7], pd: [0.45, -0.45, 0.75], fn: [0, 0.6, 0.8] }],
      [0.25, { drop: 0.12, ua: [0.2, -0.35, 0.9], la: [0.05, 0.1, 1], pd: [0.1, 0.35, 0.95], fn: [0, 0.65, 0.75] }],
      [0.7, READY_BACK]]),
    bh: S([[-0.45, { drop: 0.2, lean: 0.16, yaw: -0.45, hip: -0.25, wide: 0.35, stagger: -0.3, ua: [-0.1, -0.85, 0.4], la: [-0.4, -0.75, 0.2], pd: [-0.5, -0.6, 0.45], fn: [-0.3, 0.5, 0.8] }],
      [-0.15, { ua: [-0.15, -0.85, 0.25], la: [-0.45, -0.8, -0.1], pd: [-0.5, -0.75, -0.25] }],
      [0, { yaw: -0.05, hip: 0, ua: [0.15, -0.85, 0.5], la: [0, -0.65, 0.75], pd: [-0.35, -0.45, 0.8], fn: [0, 0.6, 0.8] }],
      [0.25, { drop: 0.12, ua: [0.3, -0.35, 0.9], la: [0.25, 0.1, 1], pd: [0.1, 0.35, 0.95], fn: [0, 0.65, 0.75] }],
      [0.7, READY_BACK]]),
  },
  lob: {
    fh: S([[-0.45, { drop: 0.2, lean: 0.14, yaw: 0.7, hip: 0.45, wide: 0.35, stagger: 0.35, ua: [0.55, -0.75, -0.2], la: [0.45, -0.6, -0.6], pd: [0.4, -0.3, -0.85], fn: [0.5, 0.6, 0.4] }],
      [-0.15, { ua: [0.55, -0.8, -0.3], la: [0.4, -0.75, -0.5], pd: [0.35, -0.6, -0.7] }],
      [0, { yaw: 0.05, hip: -0.05, ua: [0.4, -0.8, 0.45], la: [0.25, -0.55, 0.8], pd: [0.6, -0.3, 0.75], fn: [0, 0.75, 0.65] }],
      [0.15, { drop: 0.1, ua: [0.2, 0.2, 0.95], la: [0.05, 0.75, 0.65], pd: [0, 0.85, 0.5], fn: [0, 0.6, 0.8] }],
      [0.32, { drop: 0.05, lean: 0.02, yaw: -0.15, ua: [0.15, 0.85, 0.45], la: [0, 1, 0.15], pd: [-0.1, 1, -0.1], fn: [0, 0, 1], ...FOLD }],
      [0.72, READY_BACK]]),
    bh: S([[-0.45, { drop: 0.2, lean: 0.14, yaw: -0.7, hip: -0.45, wide: 0.35, stagger: -0.3, ua: [-0.4, -0.75, 0.25], la: [-0.5, -0.65, -0.35], pd: [-0.45, -0.3, -0.8], fn: [-0.5, 0.6, 0.4] }],
      [-0.15, { la: [-0.45, -0.75, -0.4], pd: [-0.4, -0.6, -0.65] }],
      [0, { yaw: -0.05, hip: 0.05, ua: [0.1, -0.8, 0.55], la: [0.1, -0.55, 0.8], pd: [-0.5, -0.3, 0.8], fn: [0, 0.75, 0.65] }],
      [0.15, { drop: 0.1, ua: [0.35, 0.2, 0.9], la: [0.3, 0.75, 0.6], pd: [0.1, 0.85, 0.5], fn: [0, 0.6, 0.8] }],
      [0.32, { drop: 0.05, lean: 0.02, yaw: 0.2, ua: [0.45, 0.8, 0.4], la: [0.35, 0.95, 0.1], pd: [0.2, 1, -0.1], fn: [0, 0, 1] }],
      [0.72, READY_BACK]]),
  },
  // volley at the net: no backswing, paddle up in front, short punch toward the target
  punch: {
    fh: S([[-0.3, { drop: 0.16, yaw: 0.3, hip: 0.1, ua: [0.45, -0.45, 0.5], la: [0.25, 0.2, 0.9], pd: [0.4, 0.75, 0.4], fn: [0.3, 0, 1] }],
      [0, { yaw: 0, hip: -0.05, stagger: 0.25, ua: [0.35, -0.2, 0.9], la: [0.15, 0.2, 1], pd: [0.35, 0.85, 0.35], fn: [0, 0, 1] }],
      [0.12, { yaw: -0.1, ua: [0.25, -0.1, 0.95], la: [0.05, 0.15, 1], pd: [0.2, 0.9, 0.4] }],
      [0.45, READY]]),
    bh: S([[-0.3, { drop: 0.16, yaw: -0.3, hip: -0.1, ua: [0, -0.45, 0.75], la: [-0.4, 0.2, 0.9], pd: [-0.45, 0.75, 0.45], fn: [-0.3, 0, 1] }],
      [0, { yaw: 0, hip: 0.05, stagger: -0.2, ua: [0.15, -0.25, 0.95], la: [-0.15, 0.25, 1], pd: [-0.4, 0.85, 0.3], fn: [0, 0, 1] }],
      [0.12, { yaw: 0.1, ua: [0.2, -0.15, 0.95], la: [-0.05, 0.2, 1], pd: [-0.3, 0.9, 0.3] }],
      [0.45, READY]]),
  },
  // soft volley reset: low, paddle out in front, face open, the paddle gives with the ball
  block: {
    fh: S([[-0.3, { drop: 0.22, lean: 0.2, yaw: 0.2, ua: [0.4, -0.6, 0.55], la: [0.25, -0.15, 0.95], pd: [0.55, 0.3, 0.75], fn: [0.1, 0.4, 1] }],
      [0, { yaw: 0.05, ua: [0.35, -0.55, 0.7], la: [0.2, -0.1, 1], pd: [0.5, 0.2, 0.85], fn: [0, 0.5, 0.9] }],
      [0.15, { yaw: 0.05, ua: [0.33, -0.58, 0.65], la: [0.2, -0.12, 0.98] }],
      [0.5, READY]]),
    bh: S([[-0.3, { drop: 0.22, lean: 0.2, yaw: -0.2, ua: [0.05, -0.6, 0.75], la: [-0.35, -0.15, 0.95], pd: [-0.55, 0.3, 0.75], fn: [-0.1, 0.4, 1] }],
      [0, { yaw: -0.05, ua: [0.1, -0.55, 0.85], la: [-0.25, -0.1, 1], pd: [-0.5, 0.2, 0.85], fn: [0, 0.5, 0.9] }],
      [0.15, { ua: [0.08, -0.58, 0.82] }],
      [0.5, READY]]),
  },
  // overhead: turn sideways, paddle up behind the head, free hand points at the ball, swing up and through
  smash: {
    // jump smash from the video: load, take off, scissor kick, hit at the top, land and fold across the body
    fh: S([[-0.55, { drop: 0.12, lean: -0.1, yaw: 0.9, hip: 0.7, wide: 0.31, stagger: 0.45, ua: [0.85, 0.25, -0.25], la: [0.05, 0.95, -0.15], pd: [0, -0.6, -0.8], fn: [0.9, 0.1, 0.2], ul: [-0.1, 0.85, 0.5], ll: [0, 0.95, 0.3] }],
      [-0.28, { drop: 0.2, jump: 0 }],
      [-0.1, { drop: 0.02, jump: 0.2, wide: 0.2, stagger: 0.6, ua: [0.8, 0.35, -0.2], pd: [0.1, -0.9, -0.4] }],
      [0, { drop: 0, jump: 0.26, lean: 0.1, yaw: 0.2, hip: -0.1, stagger: 0.5, ua: [0.25, 0.95, 0.25], la: [0.1, 0.95, 0.35], pd: [0.05, 0.85, 0.55], fn: [0, 0.25, 1], ul: [0.35, -0.3, 0.85], ll: [0.2, -0.5, 0.8] }],
      [0.12, { jump: 0.14, lean: 0.3, ua: [-0.05, 0.3, 0.95], la: [-0.15, -0.1, 1], pd: [-0.15, -0.5, 0.85] }],
      [0.3, { jump: 0, drop: 0.18, wide: 0.31, lean: 0.4, yaw: -0.65, hip: -0.5, stagger: 0.3, ua: [-0.35, -0.55, 0.6], la: [-0.5, -0.75, 0.3], pd: [-0.4, -0.9, -0.1], fn: [-0.4, 0, -0.9], ...FOLD }],
      [0.75, READY_BACK]]),
  },
  // underhand serve: contact below the waist, paddle tip below the wrist, low to high, step in
  serve: {
    fh: S([[-0.3, { drop: 0.07, lean: 0.12, yaw: 0.45, hip: 0.3, wide: 0.21, stagger: 0.45, ua: [0.35, -0.82, -0.4], la: [0.3, -0.8, -0.45], pd: [0.25, -0.85, -0.4], fn: [0.4, 0.2, 0.9], ul: [-0.05, -0.55, 0.8], ll: [-0.2, -0.2, 1] }],
      [0, { yaw: 0.05, hip: -0.05, ua: [0.3, -0.85, 0.4], la: [0.2, -0.65, 0.75], pd: [0.25, -0.75, 0.6], fn: [0, 0.5, 0.9], ul: [0.35, -0.7, 0.4], ll: [0.2, -0.5, 0.6] }],
      [0.15, { ua: [0.15, -0.25, 0.95], la: [0, 0.3, 0.95], pd: [0, 0.5, 0.85] }],
      [0.35, { drop: 0.04, yaw: -0.25, stagger: 0.5, ua: [0.05, 0.45, 0.9], la: [-0.15, 0.8, 0.55], pd: [-0.15, 0.95, 0.1] }],
      [0.75, READY_BACK]]),
  },
};
STROKES.smash.bh = STROKES.smash.fh; STROKES.serve.bh = STROKES.serve.fh;

// after the point (mood.js picks which); keys in seconds from the end of the point
const RELAX = { drop: 0.04, lean: 0.06, yaw: 0, hip: 0, wide: 0.2, stagger: 0.05, hp: 0, hs: 0, jump: 0, ua: [0.2, -0.95, 0.2], la: [0.1, -0.5, 0.85], pd: [0.1, -0.1, 1], fn: [0, 0.3, 1], ul: [0.18, -0.96, 0.12], ll: [0.08, -0.7, 0.7] };
const FIST_UP = { ul: [0.4, -0.4, 0.6], ll: [0.05, 0.8, 0.55] }, FIST_DOWN = { ul: [0.3, -0.85, 0.35], ll: [0.05, 0.25, 0.97] };
const ARMS_UP = { ua: [0.35, 0.9, 0.15], la: [0.2, 0.97, 0.1], pd: [0.1, 1, 0.1], fn: [0, 0, 1], ul: [0.35, 0.9, 0.15], ll: [0.2, 0.97, 0.1] };
const ON_HIPS = { ua: [0.7, -0.6, -0.25], la: [-0.7, -0.68, 0.2], pd: [0.15, -0.9, -0.4], fn: [1, 0, 0], ul: [0.7, -0.6, -0.25], ll: [-0.7, -0.68, 0.2] };
export const REACT = {
  // "Yes!": the free hand pumps a fist twice, a little crouch
  fist: S([[0, { ...RELAX, drop: 0.12, lean: 0.1, yaw: 0.15, ...FIST_UP }], [0.45, { drop: 0.18, lean: 0.2, hp: 0.15, ...FIST_DOWN }],
    [0.75, { drop: 0.12, lean: 0.12, hp: 0, ...FIST_UP }], [1.05, { drop: 0.17, lean: 0.18, hp: 0.12, ...FIST_DOWN }], [1.8, { ...RELAX, ll: [0.1, -0.2, 0.95] }]]),
  // a big winner: both arms up, a jump, looking up
  cheer: S([[0, { ...RELAX, lean: -0.08, hp: -0.25, wide: 0.24, ...ARMS_UP }], [0.18, { jump: 0.14, drop: 0 }], [0.36, { jump: 0, drop: 0.1 }],
    [0.6, { drop: 0.04, ua: [0.45, 0.82, 0.3], la: [0.3, 0.9, 0.3], ul: [0.45, 0.82, 0.3], ll: [0.3, 0.9, 0.3] }], [1.1, { hp: -0.1, ...ARMS_UP }], [1.7, RELAX]]),
  // the other side missed: a calm nod, a small fist low
  nod: S([[0, { ...RELAX, ul: [0.25, -0.9, 0.25], ll: [0.1, 0.15, 0.98] }], [0.25, { hp: 0.25 }], [0.45, { hp: 0 }], [0.65, { hp: 0.2 }], [0.85, { hp: 0 }], [1.5, RELAX]]),
  // own error: hands on hips, head down, a shake of the head
  hips: S([[0, { ...RELAX, lean: 0.12, hp: 0.35, hs: 0.25, ...ON_HIPS }], [0.9, { hs: 0.2 }], [1.3, { hs: 0, hp: 0.4 }], [1.9, { hp: 0.3 }]]),
  // swung and missed: the free hand to the head
  headInHand: S([[0, { ...RELAX, lean: 0.1, hp: 0.25, hs: 0.2, ua: [0.15, -0.97, 0.1], la: [0.05, -0.8, 0.6], pd: [0, -0.6, 0.8], ul: [0.55, 0.6, 0.35], ll: [-0.9, 0.35, -0.2] }],
    [1.0, { hs: 0.15 }], [1.4, { hs: 0, hp: 0.35, ul: [0.6, 0.55, 0.25], ll: [-0.9, 0.3, -0.3] }]]),
  // the other side's winner: shoulders drop, head down, a small shake
  sad: S([[0, { ...RELAX, lean: 0.08, hp: 0.35, hs: 0.12, ua: [0.12, -0.98, 0.1], la: [0.05, -0.85, 0.5], pd: [0, -0.5, 0.85], ul: [0.12, -0.98, 0.05], ll: [0.05, -0.9, 0.4] }],
    [0.7, { hs: 0 }], [1.6, { hp: 0.28 }]]),
  // match won: arms up, jumping (loops every 1.2 s)
  champion: S([[0, { ...RELAX, lean: -0.08, hp: -0.25, wide: 0.24, ...ARMS_UP }], [0.2, { jump: 0.16, drop: 0 }], [0.4, { jump: 0, drop: 0.12 }],
    [0.6, { drop: 0.04, ua: [0.5, 0.8, 0.3], ul: [0.5, 0.8, 0.3] }], [0.8, { jump: 0.14, drop: 0, ...ARMS_UP }], [1.0, { jump: 0, drop: 0.12 }], [1.2, { drop: 0.04 }]]),
  // match lost: bent over, hands on the knees
  slump: S([[0, { ...RELAX, lean: 0.12, hp: 0.4, ua: [0.12, -0.98, 0.1], la: [0.05, -0.85, 0.5], pd: [0, -0.5, 0.85], ul: [0.12, -0.98, 0.05], ll: [0.05, -0.9, 0.4] }],
    [0.6, { lean: 0.65, drop: 0.2, wide: 0.26, hp: -0.15, ua: [0.12, -0.92, 0.2], la: [0.02, -0.95, -0.05], pd: [0.1, -0.3, 0.95], ul: [0.12, -0.92, 0.2], ll: [0.02, -0.95, -0.05] }]]),
};

export function blank() { const o = {}; for (const k of NUM) o[k] = 0; for (const k of VEC) o[k] = [0, 0, 0]; return o; }
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export function lerpPose(a, b, t, out = blank()) {
  for (const k of NUM) out[k] = a[k] + (b[k] - a[k]) * t;
  for (const k of VEC) for (let i = 0; i < 3; i++) out[k][i] = a[k][i] + (b[k][i] - a[k][i]) * t;
  return out;
}
/** Smooth curve through the keys (Catmull-Rom), so the swing flows instead of jumping between poses. */
function sample(keys, s, out) {
  if (s <= keys[0].t) return lerpPose(keys[0].pose, keys[0].pose, 0, out);
  const n = keys.length;
  if (s >= keys[n - 1].t) return lerpPose(keys[n - 1].pose, keys[n - 1].pose, 0, out);
  let i = 0; while (keys[i + 1].t < s) i++;
  const k0 = keys[Math.max(0, i - 1)].pose, k1 = keys[i].pose, k2 = keys[i + 1].pose, k3 = keys[Math.min(n - 1, i + 2)].pose;
  const u = (s - keys[i].t) / (keys[i + 1].t - keys[i].t), u2 = u * u, u3 = u2 * u;
  const cr = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
  for (const k of NUM) out[k] = cr(k0[k], k1[k], k2[k], k3[k]);
  for (const k of VEC) for (let j = 0; j < 3; j++) out[k][j] = cr(k0[k][j], k1[k][j], k2[k][j], k3[k][j]);
  return out;
}
const _key = blank();
/**
 * The target pose now: ready stance; the unit turn and backswing while the ball comes (once
 * the shot is chosen); contact, follow-through and recovery after the hit.
 */
export function strokePose(p, side, game, out) {
  const clock = game.clock || 0, rally = game.phase === 'rally';
  const fromNet = Math.abs(p.y - COURT.NET);
  const base = !(rally || game.phase === 'serve') ? IDLE : fromNet < 3.4 ? READY : READY_BACK;
  const sk = p.stroke, tau = sk ? clock - sk.at : -1;
  const keysOf = (style, bh) => STROKES[style][bh ? 'bh' : 'fh'];
  if (p.debugStroke) { const d = p.debugStroke; return d.react ? sample(REACT[d.react], d.s, out) : sample(keysOf(d.style, d.bh), d.s, out); } // pose gallery
  const re = reactionOf(game, side);
  if (re) {
    sample(REACT[re.kind], re.kind === 'champion' && re.t > 1.2 ? re.t % 1.2 : re.t, _react);
    if (re.t >= 0.35) return lerpPose(_react, _react, 0, out);
    strokeOrBase(p, side, game, base, sk, tau, keysOf, _from); // the follow-through flows into the reaction
    return lerpPose(_from, _react, smooth(re.t / 0.35), out);
  }
  return strokeOrBase(p, side, game, base, sk, tau, keysOf, out);
}
const _react = blank(), _from = blank();
/** A smash jumps only for a ball well over the head. */
const jumpFor = (z) => Math.max(0, Math.min(1, ((z ?? 2.2) - 1.75) / 0.5));
function strokeOrBase(p, side, game, base, sk, tau, keysOf, out) {
  const clock = game.clock || 0, rally = game.phase === 'rally', fromNet = Math.abs(p.y - COURT.NET);
  if (sk && tau >= 0) {
    const keys = keysOf(sk.style, sk.backhand), end = keys[keys.length - 1].t;
    if (tau < end) { sample(keys, tau, out); out.lock = tau < end * 0.6 ? 1 : 0; out.jump *= jumpFor(sk.z); return out; }
    if (tau < end + 0.4) { sample(keys, end, _key); return lerpPose(_key, base, smooth((tau - end) / 0.4), out); }
  }
  const sp = game.spot, human = game.mode === 'local2' || side === 'P';
  if (rally && sp && sp.side === side && game.lastHitter !== side && (!human || p.queued)) {
    const tc = sp.at - clock;
    const style = strokeStyleOf(p.queued || null, sp.z, fromNet, 10, false);
    const bh = style === 'smash' ? false : human ? p.hand === 'bh' : useBackhandOf(style, side, p, sp);
    const keys = keysOf(style, bh);
    const first = keys[0].t;
    sample(keys, Math.min(-0.02, -tc), _key);
    lerpPose(base, _key, smooth((-first + 0.35 - tc) / 0.35), out);
    out.lock = 1; out.jump *= jumpFor(sp.z);
    return out;
  }
  if (game.phase === 'serve' && game.match?.server === side) return sample(STROKES.serve.fh, -0.3, out);
  return lerpPose(base, base, 0, out);
}

// 3ds Max Biped bone names -> the names the posing code uses
const BIP = { pelvis: 'Pelvis', spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck: 'Neck', Head: 'Head',
  upperarm_r: 'R UpperArm', lowerarm_r: 'R Forearm', hand_r: 'R Hand', middle_01_r: 'R Finger2',
  upperarm_l: 'L UpperArm', lowerarm_l: 'L Forearm', hand_l: 'L Hand',
  thigh_r: 'R Thigh', calf_r: 'R Calf', foot_r: 'R Foot', thigh_l: 'L Thigh', calf_l: 'L Calf', foot_l: 'L Foot' };
/** A 1×1 texture of one skin colour (sRGB 0..255). */
function skinPixel(rgb) {
  const t = new T.DataTexture(new Uint8Array([...rgb, 255]), 1, 1);
  t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
const lin = (c) => ((c / 255) <= 0.04045 ? c / 255 / 12.92 : (((c / 255) + 0.055) / 1.055) ** 2.4);

// facial expressions on the Rocketbox face bones: offsets in the head's own space, metres
// (+x up, +y out of the face, z across: R side negative). Measured on close-ups of the faces.
const FACE = {
  smile: [['RMouthCorner', 0.012, 0, -0.006], ['LMouthCorner', 0.012, 0, 0.006], ['RCheek', 0.006, 0, 0], ['LCheek', 0.006, 0, 0], ['REyeBlinkBottom', 0.002, 0, 0], ['LEyeBlinkBottom', 0.002, 0, 0]],
  frown: [['RInnerEyebrow', -0.007, 0, 0], ['LInnerEyebrow', -0.007, 0, 0], ['MMiddleEyebrow', -0.006, 0, 0], ['RMouthCorner', -0.008, 0, 0], ['LMouthCorner', -0.008, 0, 0]],
  sad: [['RInnerEyebrow', 0.007, 0, 0], ['LInnerEyebrow', 0.007, 0, 0], ['ROuterEyebrow', -0.004, 0, 0], ['LOuterEyebrow', -0.004, 0, 0], ['RMouthCorner', -0.009, 0, 0], ['LMouthCorner', -0.009, 0, 0]],
  focus: [['RInnerEyebrow', -0.005, 0, 0], ['LInnerEyebrow', -0.005, 0, 0], ['MMiddleEyebrow', -0.004, 0, 0], ['REyeBlinkTop', -0.003, 0, 0], ['LEyeBlinkTop', -0.003, 0, 0],
    ['RMouthCorner', -0.002, 0, 0.002], ['LMouthCorner', -0.002, 0, -0.002]],
  blink: [['REyeBlinkTop', -0.015, 0, 0], ['LEyeBlinkTop', -0.015, 0, 0], ['REyeBlinkBottom', 0.003, 0, 0], ['LEyeBlinkBottom', 0.003, 0, 0]],
};
const JAW_OPEN = 0.25; // radians around the jaw's own z axis
/** The bone's local axis that points where the face looks in the rest pose (+z). */
function forwardAxis(bone) {
  bone.updateWorldMatrix(true, false);
  const qw = bone.getWorldQuaternion(new T.Quaternion());
  let best = null, bd = -2;
  for (const a of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const v = new T.Vector3(...a), d = v.clone().applyQuaternion(qw).z;
    if (d > bd) { bd = d; best = v; }
  }
  return best;
}
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clampA = (a, lo, hi) => Math.max(lo, Math.min(hi, a));

function createRealPerson(look) {
  const build = look.build === 'f' ? 'f' : 'm';
  const headId = RBX_HEAD[look.id]?.build === build && headReady(look.id) ? look.id : HEAD_IDS.find((id) => RBX_HEAD[id].build === build && headReady(id));
  const body = MODELS[build], head = MODELS.heads[headId];
  const model = T.cloneSkinned(body.gltf.scene);
  const root = new T.Group(); root.add(model);
  const bones = {};
  model.traverse((o) => { if (o.isBone || /^Bip01/.test(o.name)) bones[o.name] = o; });
  for (const [k, v] of Object.entries(BIP)) bones[k] = bones['Bip01_' + v.replace(' ', '_')];
  // body: the sports body painted with the outfit, skin matched to the face
  const tint = RBX_BODY[build].skin.map((c, i) => Math.min(1.25, lin(RBX_HEAD[headId].skin[i]) / lin(c)));
  // face and hair from the chosen avatar, bound to the same bones (same skeleton)
  const hc = T.cloneSkinned(head.gltf.scene), parts = [];
  hc.traverse((o) => { if (o.isSkinnedMesh && /_head|_opacity/.test(o.material.name)) parts.push(o); });
  // the borrowed head's lower edge is uneven (some were cut from collared shirts): keep the body's
  // own head piece up to just under the chin (skin coloured, or shirt at the collar) so no gap shows
  const CHIN = { m: 1.56, f: 1.48 };
  const drop = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.frustumCulled = false;
    if (/_opacity/.test(o.material.name)) { drop.push(o); return; }
    if (/_head/.test(o.material.name)) {
      const neck = new T.MeshStandardMaterial({ map: skinPixel(RBX_BODY[build].skin), roughness: 0.62, metalness: 0 });
      o.material = clothesMaterial(neck, look, 'r' + build, neck.map, new T.Color(...tint), CHIN[build]);
      Object.assign(o.material, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }); // stays behind where both overlap
      return;
    }
    const base = new T.MeshStandardMaterial({ map: body.map, normalMap: body.normal, roughness: 0.62, metalness: 0 });
    o.material = clothesMaterial(base, look, 'r' + build, body.map, new T.Color(...tint));
  });
  for (const o of drop) o.parent.remove(o);
  for (const m of parts) {
    const sk = new T.Skeleton(m.skeleton.bones.map((b) => bones[b.name] || b), m.skeleton.boneInverses);
    const hair = /_opacity/.test(m.material.name);
    m.material = hair
      ? new T.MeshStandardMaterial({ map: head.hair, alphaTest: 0.4, side: T.DoubleSide, roughness: 0.75 })
      // the head piece reaches down to the collarbones: paint the shirt on it too
      : clothesMaterial(new T.MeshStandardMaterial({ map: head.map, normalMap: head.normal, roughness: 0.55 }), look, 'r' + build, head.map, new T.Color(1, 1, 1), 99, true, CHIN[build] + 0.01);
    m.castShadow = true; m.frustumCulled = false;
    m.parent.remove(m); model.add(m); m.bind(sk, m.bindMatrix);
  }
  // face +z like the rest of the game (toes ahead of the heels)
  model.updateMatrixWorld(true);
  const toe = (bones.Bip01_R_Toe0 || bones.foot_r).getWorldPosition(new T.Vector3()), heel = bones.foot_r.getWorldPosition(new T.Vector3());
  if (toe.z < heel.z) model.rotation.y = Math.PI;
  // skirt over painted shorts
  let skirt = null, shorts = null;
  if (look.bottom === 'skirt') { skirt = skirtMesh(look); root.add(skirt); }
  else { shorts = shortsMesh(look, build); root.add(shorts.waist, ...shorts.legs); }
  const paddle = paddleMesh(look); root.add(paddle);

  // rest pose and which side is the right arm
  const rest = new Map(); for (const b of Object.values(bones)) rest.set(b, b.quaternion.clone());
  model.updateMatrixWorld(true);
  const wp = (b) => b.getWorldPosition(new T.Vector3());
  const rs = Math.sign(wp(bones.upperarm_r).x - wp(bones.upperarm_l).x) || -1; // +1 if the right arm is on +x
  // face: rest positions of the bones the expressions move; where the head and eyes look
  const faceRest = new Map();
  for (const list of Object.values(FACE)) for (const [n] of list) { const b = bones['Bip01_' + n]; if (b && !faceRest.has(b)) faceRest.set(b, b.position.clone()); }
  const jaw = bones.Bip01_MJaw, eyes = [bones.Bip01_REye, bones.Bip01_LEye].filter(Boolean);
  const headFwd = bones.Head ? forwardAxis(bones.Head) : null, eyeFwd = eyes.map(forwardAxis);

  const q = new T.Quaternion(), q2 = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), rootQ = new T.Quaternion();
  /** Turn `bone` so the segment to `child` points along `dir` (in the person's own space: +z forward, +y up). */
  function aim(bone, child, dir) {
    bone.updateWorldMatrix(true, false); child.updateWorldMatrix(false, false);
    v1.copy(wp(child)).sub(wp(bone)).normalize();
    v2.copy(dir).normalize().applyQuaternion(rootQ);
    q.setFromUnitVectors(v1, v2);
    bone.getWorldQuaternion(q2); q2.premultiply(q);
    bone.parent.getWorldQuaternion(q); bone.quaternion.copy(q.invert().multiply(q2));
    bone.updateWorldMatrix(false, true);
  }
  function twist(bone, angle) { // turn around the person's up axis
    bone.updateWorldMatrix(true, false);
    v1.set(0, 1, 0).applyQuaternion(rootQ);
    q.setFromAxisAngle(v1, angle);
    bone.getWorldQuaternion(q2); q2.premultiply(q);
    bone.parent.getWorldQuaternion(q); bone.quaternion.copy(q.invert().multiply(q2));
    bone.updateWorldMatrix(false, true);
  }
  const D = (x, y, z) => new T.Vector3(x, y, z);
  function pitch(bone, angle) { // lean forward (+) / back (-) around the person's left-right axis
    bone.updateWorldMatrix(true, false);
    v1.set(1, 0, 0).applyQuaternion(rootQ);
    q.setFromAxisAngle(v1, angle);
    bone.getWorldQuaternion(q2); q2.premultiply(q);
    bone.parent.getWorldQuaternion(q); bone.quaternion.copy(q.invert().multiply(q2));
    bone.updateWorldMatrix(false, true);
  }
  const st8 = { x: null, y: null, speed: 0, phase: 0, pose: null, look: null, lookW: 0, blinkAt: 1 + Math.random() * 3,
    face: { smile: 0, open: 0, frown: 0, sad: 0, focus: 0 } };
  const lv1 = new T.Vector3(), lv2 = new T.Vector3(), lq = new T.Quaternion(), lq2 = new T.Quaternion(), lq3 = new T.Quaternion(), invQ = new T.Quaternion();
  const R = (x) => x * rs, Lx = (x) => -x * rs; // right-side / left-side x
  const pose = blank(), target = blank();
  const toV = (a, out) => out.set(R(a[0]), a[1], a[2]);

  /** Head and eyes follow the ball while it is in play; the face shows the mood; blinking. */
  function lookAndFace(p, side, game, dt, clock) {
    const b = game.ball, lp = game.lastPoint;
    const watch = b && (game.phase === 'rally' || game.phase === 'serve' || (game.phase === 'point' && lp && clock - lp.at < 0.45));
    st8.lookW += ((watch ? 1 : 0) - st8.lookW) * Math.min(1, dt * 6);
    if (watch) {
      lv1.set(b.x - CX, Math.max(0.05, b.z), b.y - COURT.NET);
      if (!st8.look) st8.look = lv1.clone(); else st8.look.lerp(lv1, Math.min(1, dt * 14)); // the eyes trail a fast ball a little
    }
    const head = bones.Head, w = st8.lookW;
    if (head && headFwd && st8.look && w > 0.01) {
      head.updateWorldMatrix(true, false);
      invQ.copy(rootQ).invert();
      const d = lv1.copy(st8.look).sub(wp(head)).applyQuaternion(invQ);
      const f = lv2.copy(headFwd).applyQuaternion(head.getWorldQuaternion(lq)).applyQuaternion(invQ);
      const dy = clampA(wrapA(Math.atan2(d.x, d.z) - Math.atan2(f.x, f.z)), -1.1, 1.1);
      const dp = clampA(Math.atan2(d.y, Math.hypot(d.x, d.z)) - Math.atan2(f.y, Math.hypot(f.x, f.z)), -0.6, 0.6);
      if (bones.neck) twist(bones.neck, dy * 0.4 * w);
      twist(head, dy * 0.6 * w); pitch(head, -dp * 0.8 * w);
      // the eyes do the rest of the turn
      eyes.forEach((eb, i) => {
        eb.updateWorldMatrix(true, false);
        const t = lv1.copy(st8.look).sub(wp(eb)).normalize();
        eb.getWorldQuaternion(lq);
        lq2.setFromUnitVectors(lv2.copy(eyeFwd[i]).applyQuaternion(lq), t);
        const ang = 2 * Math.acos(Math.min(1, Math.abs(lq2.w))), lim = 0.4 * w;
        lq3.set(0, 0, 0, 1).slerp(lq2, ang > lim ? lim / ang : 1);
        lq.premultiply(lq3);
        eb.parent.getWorldQuaternion(lq2);
        eb.quaternion.copy(lq2.invert().multiply(lq));
      });
    }
    // expression: ease toward the mood of the moment
    const sp = game.spot;
    let stroke = p.stroke ? { style: p.stroke.style, tau: clock - p.stroke.at } : null;
    if (game.phase === 'rally' && sp && sp.side === side && game.lastHitter !== side) stroke = { style: null, tau: clock - sp.at };
    const want = faceOf(game, side, stroke), fc = st8.face, k = Math.min(1, dt * 9);
    for (const key in fc) fc[key] += (want[key] - fc[key]) * k;
    if (clock > st8.blinkAt + 0.2 || clock < st8.blinkAt - 8) st8.blinkAt = clock + 1.8 + Math.random() * 3.5;
    const bt = clock - st8.blinkAt, blink = bt > 0 && bt < 0.16 ? Math.sin((bt / 0.16) * Math.PI) : 0;
    for (const [bn, r0] of faceRest) bn.position.copy(r0);
    const add = (list, wt) => { if (wt < 0.01) return; for (const [n, x, y, z] of list) { const bn = bones['Bip01_' + n]; if (bn) { bn.position.x += x * wt; bn.position.y += y * wt; bn.position.z += z * wt; } } };
    add(FACE.smile, fc.smile); add(FACE.frown, fc.frown); add(FACE.sad, fc.sad); add(FACE.focus, fc.focus * (1 - blink)); add(FACE.blink, blink);
    if (jaw && fc.open > 0.01) { lq.setFromAxisAngle(lv1.set(0, 0, 1), fc.open * JAW_OPEN); jaw.quaternion.multiply(lq); }
  }

  return {
    root,
    face: st8.face,
    update(p, side, game, dt) {
      root.position.set(p.x - CX, 0, p.y - COURT.NET);
      root.rotation.y = side === 'P' ? Math.PI : 0;
      root.updateMatrixWorld(true);
      root.getWorldQuaternion(rootQ);
      if (st8.x === null) { st8.x = p.x; st8.y = p.y; }
      const d = Math.hypot(p.x - st8.x, p.y - st8.y); st8.x = p.x; st8.y = p.y;
      st8.speed += (Math.min(dt > 0 ? d / dt : 0, 6) - st8.speed) * Math.min(1, dt * 10);
      st8.phase += d * 3.6;
      const m = Math.min(1, st8.speed / 3), s = Math.sin(st8.phase);
      for (const [b, r0] of rest) b.quaternion.copy(r0);

      strokePose(p, side, game, target);
      // ease toward the target pose so every change of shot or plan flows smoothly
      if (!st8.pose) { st8.pose = true; lerpPose(target, target, 0, pose); } else lerpPose(pose, target, 1 - Math.exp(-dt * 22), pose);
      const n = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; a[0] /= l; a[1] /= l; a[2] /= l; return a; };
      for (const k of ['ua', 'la', 'pd', 'fn', 'ul', 'll']) n(pose[k]);
      // split step: a small hop as the opponent hits, landing wide and ready
      let hop = 0;
      const sp = game.spot;
      if (game.phase === 'rally' && sp && sp.side !== side && game.lastHitter === side) {
        const dtc = (game.clock || 0) - sp.at;
        if (dtc > -0.16 && dtc < 0.08) hop = Math.sin(((dtc + 0.16) / 0.24) * Math.PI) * 0.045;
      }
      // running loosens the stance a little
      const run = m * (1 - pose.lock);
      const sink = pose.drop * (1 - run * 0.5) + Math.abs(Math.cos(st8.phase)) * 0.03 * run;
      model.position.y = hop - sink + pose.jump;
      // hips turn first, then the shoulders (the turn and the bend spread along the spine)
      twist(bones.pelvis, R(pose.hip)); pitch(bones.pelvis, pose.lean * 0.3);
      const upper = pose.yaw - pose.hip;
      twist(bones.spine_01, R(upper) * 0.35); pitch(bones.spine_01, pose.lean * 0.3);
      twist(bones.spine_02, R(upper) * 0.35); pitch(bones.spine_02, pose.lean * 0.25);
      twist(bones.spine_03, R(upper) * 0.3); pitch(bones.spine_03, pose.lean * 0.15);
      const clock = game.clock || 0, breath = Math.sin(clock * 1.85) * (1 - run);
      pitch(bones.spine_03, breath * 0.015); // breathing
      if (bones.Head) { pitch(bones.Head, -pose.lean * 0.7 + pose.hp); twist(bones.Head, -R(pose.yaw) * 0.7 + pose.hs * Math.sin(clock * 14)); }
      lookAndFace(p, side, game, dt, clock);
      // legs: knees bend so the hips can drop while the feet stay under the body
      const th = Math.acos(Math.max(0.3, 1 - Math.max(0.01, sink) / 0.86));
      for (const [thB, ca, ft, k] of [[bones.thigh_r, bones.calf_r, bones.foot_r, 1], [bones.thigh_l, bones.calf_l, bones.foot_l, -1]]) {
        const a = s * k * 0.6 * run, lift = Math.max(0, -s * k) * 0.9 * run;
        const out = (k === 1 ? rs : -rs) * (pose.wide + hop * 1.5), fwd = -pose.stagger * k * 0.5 * (1 - run);
        aim(thB, ca, D(out, -Math.cos(th + a * 0.3), Math.sin(th) * Math.cos(a) + Math.sin(a) + fwd));
        aim(ca, ft, D(out * 0.45, -Math.cos(th), -Math.sin(th) + Math.sin(a) * 0.4 - lift + fwd * 0.3)); // shins slant out too: an A-shaped athletic stance
        if (ft) aim(ft, ft.children.find((c) => c.isBone) || ft, D(0, -0.25, 1));
      }
      // arms: paddle arm from the stroke; the free arm balances (and pumps while running)
      aim(bones.upperarm_r, bones.lowerarm_r, toV(pose.ua, v2.clone()));
      aim(bones.lowerarm_r, bones.hand_r, toV(pose.la, v2.clone()));
      const pd = toV(pose.pd, new T.Vector3()).normalize();
      if (bones.middle_01_r) aim(bones.hand_r, bones.middle_01_r, pd.clone()); // the wrist sets the paddle angle
      const pump = s * 0.55 * run;
      aim(bones.upperarm_l, bones.lowerarm_l, D(Lx(pose.ul[0]), pose.ul[1], pose.ul[2] + pump));
      aim(bones.lowerarm_l, bones.hand_l, D(Lx(pose.ll[0]), pose.ll[1], pose.ll[2] + pump * 0.5));
      const yaw = R(pose.yaw);
      // paddle in the palm: handle along `pd`, hitting face toward `fn`
      root.worldToLocal(paddle.position.copy(wp(bones.hand_r)));
      paddle.position.addScaledVector(pd, 0.03);
      const zAx = toV(pose.fn, new T.Vector3());
      zAx.addScaledVector(pd, -zAx.dot(pd));
      if (zAx.lengthSq() < 1e-4) zAx.set(0, 0, 1).addScaledVector(pd, -pd.z);
      zAx.normalize();
      const xAx = new T.Vector3().crossVectors(pd, zAx).normalize();
      paddle.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(xAx, pd, zAx));
      if (skirt) { root.worldToLocal(skirt.position.copy(wp(bones.pelvis))); skirt.position.y -= 0.05; skirt.rotation.y = yaw * 0.3; skirt.rotation.x = -pose.lean * 0.25; }
      if (shorts) {
        root.worldToLocal(shorts.waist.position.copy(wp(bones.pelvis))); shorts.waist.position.y -= 0.04; shorts.waist.rotation.y = yaw * 0.3;
        [[bones.thigh_r, bones.calf_r], [bones.thigh_l, bones.calf_l]].forEach(([th, ca], i) => {
          const leg = shorts.legs[i], a = root.worldToLocal(wp(th)), b = root.worldToLocal(wp(ca));
          leg.position.copy(a); leg.quaternion.setFromUnitVectors(v1.set(0, -1, 0), b.sub(a).normalize());
        });
      }
    },
  };
}
