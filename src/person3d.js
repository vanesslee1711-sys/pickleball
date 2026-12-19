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

/** Placeholder until real models are loaded (see loadModels). */
export async function loadModels() { return null; }

export function createPerson(look) {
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
