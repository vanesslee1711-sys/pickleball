// A 3D player built from smooth body parts with joints, animated in code:
// running legs and arms, a ready crouch, forehand and backhand swings.
// Built facing +Z; its right hand is on local -X.
import * as T from './vendor/three.js';
import { COURT } from './court.js';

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
    root,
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
const BASE = 'src/assets/people/';
const HAIR = { ponytail: 'Hair_Buns', bob: 'Hair_Long', quiff: 'Hair_Buzzed', curly: 'Hair_SimpleParted' };

export function loadModels() {
  if (loading) return loading;
  const loader = new T.GLTFLoader(), tex = new T.TextureLoader();
  const glb = (n) => new Promise((ok, no) => loader.load(BASE + n + '.glb', ok, undefined, no));
  const img = (n) => new Promise((ok, no) => tex.load(BASE + n + '.webp', (t) => { t.flipY = false; t.colorSpace = T.SRGBColorSpace; ok(t); }, undefined, no));
  loading = Promise.all([glb('Female'), glb('Male'), ...Object.values(HAIR).map(glb), glb('Hair_Beard'),
    img('Female_Light'), img('Female_Dark'), img('Male_Light'), img('Male_Dark')]).then((r) => {
    const hair = {}; Object.values(HAIR).forEach((n, i) => { hair[n] = r[2 + i]; }); hair.Hair_Beard = r[2 + Object.keys(HAIR).length];
    const k = 3 + Object.keys(HAIR).length;
    MODELS = { f: r[0], m: r[1], hair, skin: { f: { light: r[k], dark: r[k + 1] }, m: { light: r[k + 2], dark: r[k + 3] } } };
    return MODELS;
  });
  return loading;
}

export function createPerson(look) {
  return MODELS ? createRealPerson(look) : createPrimitivePerson(look);
}

// clothes regions in rest pose (metres; y up, arms out along x)
const CUT = {
  f: { neck: 1.44, shoulderX: 0.2, sleeveX: 0.36, shirtBot: 0.97, cropBot: 1.16, shortsBot: 0.66, sock: 0.15, shoe: 0.085 },
  m: { neck: 1.49, shoulderX: 0.25, sleeveX: 0.42, shirtBot: 0.96, cropBot: 1.16, shortsBot: 0.6, sock: 0.16, shoe: 0.09 },
};
function clothesMaterial(src, look, build, skinTex) {
  const m = src.clone();
  m.map = skinTex;
  // tint the skin texture toward the character's skin tone
  const sk = new T.Color(look.skin || '#e0b090'), mx = Math.max(sk.r, sk.g, sk.b) || 1;
  const l = sk.getHSL({}, T.SRGBColorSpace).l, bright = l < 0.65 ? 0.95 : 0.6 + l * 0.85; // fair skin gets a lighter multiplier
  m.color = new T.Color(sk.r / mx, sk.g / mx, sk.b / mx).lerp(new T.Color('#ffffff'), 0.55).multiplyScalar(bright);
  const c = CUT[build], top = look.top === 'crop' ? 2 : look.top === 'tank' ? 1 : 0;
  const u = {
    uShirt: { value: new T.Color(look.shirt) }, uShorts: { value: new T.Color(look.shorts) }, uShoe: { value: new T.Color(look.shoe || '#ffffff') },
    uStripe: { value: new T.Color('#ffffff') }, uTop: { value: top },
    uCut: { value: new T.Vector4(c.neck, c.shoulderX, c.sleeveX, top === 2 ? c.cropBot : c.shirtBot) },
    uCut2: { value: new T.Vector3(c.shortsBot, c.sock, c.shoe) },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; uniform vec3 uShirt, uShorts, uShoe, uStripe; uniform int uTop; uniform vec4 uCut; uniform vec3 uCut2;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  float y = vRest.y, ax = abs(vRest.x);
  bool arm = ax > uCut.y;
  float neckY = uCut.x + ((uTop != 1 && ax > 0.075) ? 0.09 : 0.0); // a tee covers the shoulders
  bool torso = !arm && y < neckY && y > uCut.w;
  if (uTop == 1 && torso && y > uCut.x - 0.1 && ax > uCut.y * 0.75) torso = false;                 // tank: bare shoulders
  if (uTop == 1 && torso && y > uCut.x - 0.06 && ax < uCut.y * 0.45) torso = false;                // tank: lower neckline
  bool sleeve = uTop == 0 && arm && ax < uCut.z && y > uCut.x - 0.3;
  bool shorts = !arm && y < uCut.w + 0.04 && y > uCut2.x && (uTop != 2 || y < 1.02);
  if (torso || sleeve) { diffuseColor.rgb = uShirt; if (torso && abs(y - (uCut.x - 0.16)) < 0.012) diffuseColor.rgb = uStripe; }
  else if (shorts) diffuseColor.rgb = uShorts;
  else if (y < uCut2.z) diffuseColor.rgb = uShoe;
  else if (y < uCut2.y) diffuseColor.rgb = vec3(0.95);
}`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float y = vRest.y; if (y < uCut.x && y > uCut2.x) roughnessFactor = max(roughnessFactor, 0.85); }');
  };
  m.customProgramCacheKey = () => 'clothes-' + build;
  return m;
}

function paddleMesh(look) {
  const g = new T.Group();
  const handle = new T.Mesh(new T.CylinderGeometry(0.016, 0.018, 0.13, 10), M('#2b2b2b')); handle.position.y = 0.065; g.add(handle);
  const face = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.014, 24), M(look.paddle || '#ffd23f', 0.4));
  face.scale.set(1, 1, 1.15); face.rotation.x = Math.PI / 2; face.position.y = 0.24; face.castShadow = true; g.add(face);
  const edge = new T.Mesh(new T.TorusGeometry(0.1, 0.008, 6, 24), M(look.paddleEdge || '#b88f12')); edge.scale.set(1, 1.15, 1); edge.position.y = 0.24; g.add(edge);
  return g;
}

function createRealPerson(look) {
  const build = look.build === 'f' ? 'f' : 'm';
  const src = MODELS[build];
  const model = T.cloneSkinned(src.scene);
  const root = new T.Group(); root.add(model);
  const bones = {};
  model.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const dark = !!look.skin && new T.Color(look.skin).getHSL({}, T.SRGBColorSpace).l < 0.65;
  const skinTex = MODELS.skin[build][dark ? 'dark' : 'light'];
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.frustumCulled = false;
    if (/Superhero/i.test(o.material.name)) o.material = clothesMaterial(o.material, look, build, skinTex);
    else if (/Hair/.test(o.material.name)) { o.material = o.material.clone(); o.material.color = new T.Color(look.hair); }
  });
  // hair (and beard) are skinned to the same skeleton by bone names
  const addHair = (name) => {
    const h = MODELS.hair[name]; if (!h) return;
    const copy = T.cloneSkinned(h.scene), meshes = [];
    copy.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
    for (const m of meshes) {
      const sk = new T.Skeleton(m.skeleton.bones.map((b) => bones[b.name] || b), m.skeleton.boneInverses);
      m.material = m.material.clone(); m.material.color = new T.Color(look.hair);
      m.castShadow = true; m.frustumCulled = false;
      model.add(m); m.bind(sk, m.bindMatrix);
    }
  };
  addHair(HAIR[look.hairStyle] || (build === 'f' ? 'Hair_Long' : 'Hair_SimpleParted'));
  if (look.beard) addHair('Hair_Beard');
  // skirt over painted shorts
  let skirt = null;
  if (look.bottom === 'skirt') {
    skirt = new T.Mesh(new T.CylinderGeometry(0.165, 0.215, 0.24, 24, 1, true), M(look.shorts));
    skirt.material.side = T.DoubleSide; skirt.castShadow = true; root.add(skirt);
  }
  const paddle = paddleMesh(look); root.add(paddle);

  // rest pose and which side is the right arm
  const rest = new Map(); for (const b of Object.values(bones)) rest.set(b, b.quaternion.clone());
  model.updateMatrixWorld(true);
  const wp = (b) => b.getWorldPosition(new T.Vector3());
  const rs = Math.sign(wp(bones.upperarm_r).x - wp(bones.upperarm_l).x) || -1; // +1 if the right arm is on +x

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
  const st8 = { x: null, y: null, speed: 0, phase: 0 };
  const R = (x) => x * rs, Lx = (x) => -x * rs; // right-side / left-side x

  return {
    root,
    update(p, side, game, dt) {
      root.position.set(p.x - CX, 0, p.y - COURT.NET);
      root.rotation.y = side === 'P' ? Math.PI : 0;
      root.updateMatrixWorld(true);
      root.getWorldQuaternion(rootQ);
      if (st8.x === null) { st8.x = p.x; st8.y = p.y; }
      const d = Math.hypot(p.x - st8.x, p.y - st8.y); st8.x = p.x; st8.y = p.y;
      st8.speed += (Math.min(dt > 0 ? d / dt : 0, 6) - st8.speed) * Math.min(1, dt * 10);
      st8.phase += d * 3.6;
      const m = Math.min(1, st8.speed / 3), s = Math.sin(st8.phase), c = Math.cos(st8.phase);
      const ready = game.phase === 'rally' && game.lastHitter && game.lastHitter !== side ? 1 : 0.35;
      for (const [b, r0] of rest) b.quaternion.copy(r0);
      // crouch: lower the hips, bend the knees
      const drop = 0.07 * ready + Math.abs(c) * 0.035 * m;
      model.position.y = -drop;
      const t = p.swing > 0 ? 1 - Math.min(1, p.swing / 0.32) : -1;
      // torso: lean forward, turn with the swing
      let yaw = 0;
      if (t >= 0) yaw = p.backhand ? R(-1) * (0.7 - 1.3 * t) : R(1) * (-0.7 + 1.3 * t) * -1;
      twist(bones.spine_01, yaw * 0.5); twist(bones.spine_02, yaw * 0.5);
      // legs: run cycle, knees bent in the ready stance
      for (const [th, ca, ft, k] of [[bones.thigh_r, bones.calf_r, bones.foot_r, 1], [bones.thigh_l, bones.calf_l, bones.foot_l, -1]]) {
        const a = s * k * 0.55 * m, bend = 0.25 * ready + Math.max(0, -s * k) * 0.9 * m;
        aim(th, ca, D(0.04 * (k === 1 ? rs : -rs), -Math.cos(a) , Math.sin(a) + 0.28 * ready));
        aim(ca, ft, D(0, -1, Math.sin(a) - bend));
      }
      // free (left) arm swings with the run
      aim(bones.upperarm_l, bones.lowerarm_l, D(Lx(0.22), -0.95, 0.15 + s * 0.5 * m));
      aim(bones.lowerarm_l, bones.hand_l, D(Lx(0.08), -0.4, 0.8));
      // racket (right) arm
      if (t >= 0) {
        const a = Math.sin(t * Math.PI);
        if (p.backhand) {
          const ang = -0.9 + 2.4 * t; // across the body -> out to the right
          aim(bones.upperarm_r, bones.lowerarm_r, D(R(Math.sin(ang)), -0.35 + 0.4 * a, Math.cos(ang) * 0.9));
          aim(bones.lowerarm_r, bones.hand_r, D(R(Math.sin(ang + 0.3)), -0.1 + 0.3 * a, Math.cos(ang + 0.3)));
        } else {
          const ang = 2.3 - 2.9 * t; // racket back -> forward and across
          aim(bones.upperarm_r, bones.lowerarm_r, D(R(Math.sin(ang)), -0.4 + 0.45 * a, Math.cos(ang)));
          aim(bones.lowerarm_r, bones.hand_r, D(R(Math.sin(ang - 0.3)), -0.15 + 0.4 * a, Math.cos(ang - 0.3)));
        }
      } else {
        aim(bones.upperarm_r, bones.lowerarm_r, D(R(0.3), -0.85, 0.35 - s * 0.2 * m));
        aim(bones.lowerarm_r, bones.hand_r, D(R(0.15), -0.25, 1));
      }
      // paddle in the right hand, along the forearm
      const hand = wp(bones.hand_r), elbow = wp(bones.lowerarm_r);
      v1.copy(hand).sub(elbow).normalize();
      root.worldToLocal(paddle.position.copy(hand).addScaledVector(v1, 0.05));
      // handle along the forearm, face standing up (its normal points sideways)
      const yAx = v1.applyQuaternion(rootQ.clone().invert()).normalize();
      const zAx = new T.Vector3().crossVectors(yAx, D(0, 1, 0));
      if (zAx.lengthSq() < 1e-4) zAx.set(1, 0, 0);
      zAx.normalize();
      const xAx = new T.Vector3().crossVectors(yAx, zAx).normalize();
      paddle.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(xAx, yAx, zAx));
      if (skirt) { root.worldToLocal(skirt.position.copy(wp(bones.pelvis))); skirt.position.y -= 0.05; skirt.rotation.y = yaw * 0.3; }
    },
  };
}
