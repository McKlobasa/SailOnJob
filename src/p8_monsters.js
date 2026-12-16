// ---------- monsters of the mythic route: the Cyclops and the Laestrygonian giants (who throw boulders),
// Scylla's six heads, the Charybdis whirlpool, the Sirens and their song, and a sea serpent. All harmless.
const MON = { list: [], rocks: [], whirl: null, serpent: null, serpT: 90, lureMsg: 0, song: null, roar: null, mats: null };
const _mv = new THREE.Vector3(), _mu = new THREE.Vector3(0, 1, 0);
function monMats() {
  if (MON.mats) return MON.mats;
  const S = (c, r = 0.8, extra = {}) => patch(new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, extra)));
  MON.mats = { skin: S(0x8a6450), skin2: S(0x6e5848), hide: S(0x5a4028, 0.95), hair: S(0x2a2018, 0.9), eye: S(0xf2eee4, 0.3), pupil: S(0x111111, 0.3), rock: S(0x8a8478, 0.95, { flatShading: true }),
    scale: S(0x37483f, 0.55), belly: S(0x8a8a6a, 0.6), tooth: S(0xe8e2cc, 0.5), glowEye: S(0xffd24a, 0.4, { emissive: 0xffa020, emissiveIntensity: 0.6 }), feather: S(0xb7a88e, 0.85, { side: THREE.DoubleSide }), robe: S(0xe9e2d2, 0.9), gold: S(0xd8a840, 0.35, { metalness: 0.8 }) };
  return MON.mats;
}
function limbMesh(r1, r2, mat, parent) { const g = new THREE.CylinderGeometry(r2, r1, 1, 10); g.translate(0, 0.5, 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; parent.add(m); return m; }
function setLimb(m, a, b) { _mv.subVectors(b, a); const L = _mv.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(_mu, _mv.multiplyScalar(1 / Math.max(L, 1e-4))); m.scale.set(1, L, 1); }
const lerpV = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// --- giants: a posable figure (joint positions as fractions of height, facing +z)
const G_STAND = { pel: [0, 0.5, 0], chest: [0, 0.78, 0], head: [0, 0.915, 0.01], hipL: [-0.09, 0.5, 0], hipR: [0.09, 0.5, 0], kneeL: [-0.1, 0.27, 0.02], kneeR: [0.1, 0.27, 0.02], footL: [-0.11, 0.0, 0], footR: [0.11, 0.0, 0],
  shL: [-0.19, 0.8, 0], shR: [0.19, 0.8, 0], elL: [-0.24, 0.62, 0.02], hnL: [-0.25, 0.46, 0.06], elR: [0.24, 0.62, 0.02], hnR: [0.25, 0.46, 0.06] };
const G_SIT = { pel: [0, 0.3, -0.06], chest: [0, 0.57, 0.03], head: [0, 0.7, 0.08], hipL: [-0.09, 0.3, -0.06], hipR: [0.09, 0.3, -0.06], kneeL: [-0.13, 0.33, 0.21], kneeR: [0.13, 0.33, 0.21], footL: [-0.13, 0.0, 0.25], footR: [0.13, 0.0, 0.25],
  shL: [-0.19, 0.6, 0.02], shR: [0.19, 0.6, 0.02], elL: [-0.22, 0.43, 0.15], hnL: [-0.15, 0.36, 0.25], elR: [0.22, 0.43, 0.15], hnR: [0.15, 0.36, 0.25] };
const G_THROW = [[0, [0.24, 0.62, 0.02], [0.25, 0.46, 0.06]], [0.9, [0.28, 0.9, -0.12], [0.31, 1.06, -0.22]], [1.25, [0.24, 0.88, 0.16], [0.22, 0.92, 0.33]], [1.6, [0.2, 0.68, 0.22], [0.12, 0.52, 0.3]], [2.6, [0.24, 0.62, 0.02], [0.25, 0.46, 0.06]]];
function giant(I, x, z, H, yaw, o) {
  const M = monMats(), root = new THREE.Group(), y = hL(I, x, z); root.position.set(x, y, z); root.rotation.y = yaw; I.group.add(root);
  const skin = o.skin || M.skin, P = {};
  P.thL = limbMesh(0.065 * H, 0.05 * H, skin, root); P.thR = limbMesh(0.065 * H, 0.05 * H, skin, root); P.shinL = limbMesh(0.05 * H, 0.034 * H, skin, root); P.shinR = limbMesh(0.05 * H, 0.034 * H, skin, root);
  P.torso = limbMesh(0.125 * H, 0.15 * H, skin, root); P.torso.geometry.scale(1, 1, 0.68); P.belt = limbMesh(0.135 * H, 0.12 * H, M.hide, root);
  P.uaL = limbMesh(0.048 * H, 0.04 * H, skin, root); P.uaR = limbMesh(0.048 * H, 0.04 * H, skin, root); P.faL = limbMesh(0.04 * H, 0.03 * H, skin, root); P.faR = limbMesh(0.04 * H, 0.03 * H, skin, root);
  P.neck = limbMesh(0.05 * H, 0.045 * H, skin, root);
  const head = new THREE.Group(); root.add(head); P.head = head;
  const sk = new THREE.Mesh(new THREE.SphereGeometry(0.075 * H, 16, 12), skin); sk.scale.set(0.95, 1.05, 1); head.add(sk);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.079 * H, 14, 10, 0, Math.PI * 2, 0, 1.6), M.hair); hair.rotation.x = -0.5; hair.position.set(0, 0.006 * H, -0.01 * H); head.add(hair);
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.06 * H, 0.09 * H, 10), M.hair); beard.rotation.x = Math.PI + 0.35; beard.position.set(0, -0.055 * H, 0.04 * H); head.add(beard);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11 * H, 0.016 * H, 0.03 * H), M.hair); brow.position.set(0, 0.03 * H, 0.06 * H); head.add(brow);
  for (const ex of o.oneEye ? [0] : [-0.026, 0.026]) { const r = (o.oneEye ? 0.028 : 0.013) * H, e = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), M.eye); e.position.set(ex * H, 0.012 * H, 0.066 * H); head.add(e); const p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 10, 8), M.pupil); p.position.set(ex * H, 0.012 * H, 0.066 * H + r * 0.75); head.add(p); }
  for (const k of ['hnL', 'hnR', 'footL', 'footR']) { const m = new THREE.Mesh(k[0] === 'h' ? new THREE.SphereGeometry(0.038 * H, 10, 8) : new THREE.BoxGeometry(0.07 * H, 0.04 * H, 0.15 * H), skin); root.add(m); P[k] = m; }
  const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075 * H, 0), M.rock); rock.visible = false; root.add(rock); P.rock = rock;
  if (o.seat) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2 * H, 0), M.rock); s.position.set(0, 0.1 * H, -0.12 * H); s.scale.set(1.1, 0.7, 1); root.add(s); }
  const g = { kind: 'giant', I, root, P, H, yaw, base: yaw, act: 0, throwT: -1, cool: 4 + Math.random() * 4, range: o.range, sit: !!o.seat, name: o.name, tgt: null };
  poseGiant(g, 0); MON.list.push(g); return g;
}
const _ja = new THREE.Vector3(), _jb = new THREE.Vector3();
function poseGiant(g, dt) {
  const H = g.H, s = g.sit ? 1 - g.act : 0, J = {};
  for (const k in G_STAND) J[k] = lerpV(G_STAND[k], G_SIT[k], s);
  if (g.throwT >= 0) { const t = g.throwT; let i = 0; while (i < G_THROW.length - 2 && t > G_THROW[i + 1][0]) i++; const [t0, e0, h0] = G_THROW[i], [t1, e1, h1] = G_THROW[i + 1], u = smooth(0, 1, (t - t0) / (t1 - t0)); J.elR = lerpV(e0, e1, u); J.hnR = lerpV(h0, h1, u); }
  const V = a => new THREE.Vector3(a[0] * H, a[1] * H, a[2] * H), P = g.P;
  setLimb(P.thL, V(J.hipL), V(J.kneeL)); setLimb(P.thR, V(J.hipR), V(J.kneeR)); setLimb(P.shinL, V(J.kneeL), V(J.footL)); setLimb(P.shinR, V(J.kneeR), V(J.footR));
  setLimb(P.torso, V(J.pel), V(J.chest)); setLimb(P.belt, V([J.pel[0], J.pel[1] - 0.06, J.pel[2]]), V([J.pel[0], J.pel[1] + 0.05, J.pel[2]]));
  setLimb(P.uaL, V(J.shL), V(J.elL)); setLimb(P.uaR, V(J.shR), V(J.elR)); setLimb(P.faL, V(J.elL), V(J.hnL)); setLimb(P.faR, V(J.elR), V(J.hnR));
  setLimb(P.neck, V(J.chest), V(J.head)); P.head.position.copy(V(J.head));
  P.hnL.position.copy(V(J.hnL)); P.hnR.position.copy(V(J.hnR)); P.footL.position.copy(V([J.footL[0], 0.02, J.footL[2] + 0.04])); P.footR.position.copy(V([J.footR[0], 0.02, J.footR[2] + 0.04]));
  P.rock.position.copy(V(J.hnR)).add(_ja.set(0, 0.06 * H, 0));
}
function throwRock(g) { // launch a boulder from the giant's hand to land well short of the boat
  const I = g.I, hand = g.P.rock.getWorldPosition(new THREE.Vector3()).sub(I.group.position);
  const bx = B.x - I.x, bz = B.z - I.z, dx = bx - hand.x, dz = bz - hand.z, d = Math.hypot(dx, dz);
  const short = 70 + Math.random() * 160, side = (Math.random() - 0.5) * 160, ux = dx / d, uz = dz / d;
  let tx = bx - ux * short - uz * side, tz = bz - uz * short + ux * side;
  if (depthAt(tx + I.x, tz + I.z) > -2) return;
  const T = 3.2 + d / 700, gy = 9.81, vx = (tx - hand.x) / T, vz = (tz - hand.z) / T, vy = (0 - hand.y + 0.5 * gy * T * T) / T;
  const m = new THREE.Mesh(g.P.rock.geometry, monMats().rock); m.position.copy(hand); m.castShadow = true; I.group.add(m);
  MON.rocks.push({ I, m, vx, vy, vz, spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(2) });
}
function updateGiant(g, dt) {
  const I = g.I, bx = B.x - I.x - g.root.position.x, bz = B.z - I.z - g.root.position.z, d = Math.hypot(bx, bz);
  const want = d < g.range ? 1 : 0; g.act += (want - g.act) * Math.min(1, dt * 0.35);
  const face = Math.atan2(bx, bz), aim = g.act > 0.3 ? face : g.base;
  g.yaw += angDiff(g.yaw * R2D, aim * R2D) * D2R * Math.min(1, dt * 0.6); g.root.rotation.y = g.yaw;
  g.P.head.rotation.y = Math.max(-0.6, Math.min(0.6, angDiff(g.yaw * R2D, face * R2D) * D2R)) * (d < g.range * 1.5 ? 1 : 0);
  if (g.throwT >= 0) {
    const was = g.throwT; g.throwT += dt; g.P.rock.visible = g.throwT < 1.2;
    if (was < 1.2 && g.throwT >= 1.2) throwRock(g);
    if (g.throwT > 2.6) { g.throwT = -1; g.cool = 7 + Math.random() * 9; }
  } else if (g.act > 0.9 && d < g.range) { g.cool -= dt; if (g.cool <= 0) { g.throwT = 0; g.P.rock.visible = true; if (opt.sound && d < 2500) sfx.blow(0.3, true); } }
  poseGiant(g, dt);
}
function updateRocks(dt) {
  for (let i = MON.rocks.length - 1; i >= 0; i--) {
    const r = MON.rocks[i]; r.vy -= 9.81 * dt; r.m.position.x += r.vx * dt; r.m.position.y += r.vy * dt; r.m.position.z += r.vz * dt;
    r.m.rotation.x += r.spin.x * dt; r.m.rotation.y += r.spin.y * dt;
    if (r.m.position.y < 0) {
      const ax = r.m.position.x + r.I.x, az = r.m.position.z + r.I.z; emit(ax, 0, az, 90, 7, 16, 2.6, 3.2); emit(ax, 0, az, 40, 3, 26, 3.5, 3.5);
      const d = Math.hypot(ax - B.x, az - B.z); if (opt.sound && d < 2000) { sfx.splash(Math.max(0.15, 1 - d / 2000)); sfx.thump(); }
      r.I.group.remove(r.m); MON.rocks.splice(i, 1);
    }
  }
}

// --- Scylla: six long necks from a cliff cave, swaying and striking down at the water
function scylla(I) {
  const M = monMats(), [cx, cy, cz] = I.cave, n = 6, seg = 30, im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), M.scale, n * seg);
  im.castShadow = true; im.frustumCulled = false; I.group.add(im);
  const heads = [];
  for (let k = 0; k < n; k++) {
    const h = new THREE.Group(); h.scale.setScalar(2.6); I.group.add(h);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 10), M.scale); skull.scale.set(1, 0.8, 1.5); h.add(skull);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(2.0, 6.5, 10), M.scale); snout.rotation.x = Math.PI / 2; snout.position.set(0, 0.2, 5.0); snout.scale.set(1, 0.7, 1); h.add(snout);
    const jaw = new THREE.Group(); jaw.position.set(0, -0.9, 1.6); h.add(jaw); const jm = new THREE.Mesh(new THREE.ConeGeometry(1.6, 6, 10), M.belly); jm.rotation.x = Math.PI / 2; jm.position.set(0, -0.3, 3.4); jm.scale.set(1, 0.45, 1); jaw.add(jm);
    for (let t = 0; t < 7; t++) { const tt = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 5), M.tooth); tt.position.set((t % 2 ? 1 : -1) * (1.2 - t * 0.12), -0.5, 1.8 + t * 0.75); tt.rotation.x = Math.PI; h.add(tt); }
    for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), M.glowEye); e.position.set(sd * 1.5, 1.0, 2.2); h.add(e); const hn = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3, 6), M.belly); hn.position.set(sd * 1.2, 2.0, -1.2); hn.rotation.x = -0.9; h.add(hn); }
    heads.push({ g: h, jaw, ph: k * 1.7 + Math.random(), strike: -1, cool: 4 + Math.random() * 10, base: new THREE.Vector3(cx + (k - 2.5) * 8, cy + (k % 2) * 6, cz), tgt: new THREE.Vector3() });
  }
  const s = { kind: 'scylla', I, im, heads, seg, n };
  updateScylla(s, 0, 0); MON.list.push(s); return s;
}
const _bz0 = new THREE.Vector3(), _bz1 = new THREE.Vector3(), _bz2 = new THREE.Vector3(), _bz3 = new THREE.Vector3(), _bzq = new THREE.Vector3(), _bzm = new THREE.Matrix4(), _bzs = new THREE.Vector3(), _bzqq = new THREE.Quaternion();
function bez(t, out) { const u = 1 - t; return out.set(0, 0, 0).addScaledVector(_bz0, u * u * u).addScaledVector(_bz1, 3 * u * u * t).addScaledVector(_bz2, 3 * u * t * t).addScaledVector(_bz3, t * t * t); }
function updateScylla(s, dt, t) {
  const I = s.I, bx = B.x - I.x, bz = B.z - I.z;
  s.heads.forEach((h, k) => {
    const b = h.base, near = Math.hypot(bx - b.x, bz - b.z);
    // idle: heads weave in front of the cave, a little toward the boat
    const ang = Math.atan2(bx - b.x, bz - b.z), lean = Math.max(-0.9, Math.min(0.9, ang)) * (near < 3000 ? 1 : 0.2);
    const sway = t * 0.5 + h.ph;
    const idle = _bzq.set(b.x + Math.sin(sway) * 35 + (k - 2.5) * 30 + Math.sin(lean) * 50, b.y + 25 + Math.sin(sway * 1.3) * 25, b.z + 95 + Math.cos(sway * 0.8) * 25 + Math.cos(lean) * 15);
    if (h.strike < 0 && near < 2200) { h.cool -= dt; if (h.cool <= 0) { h.strike = 0; const dd = Math.min(230, Math.max(110, near * 0.12)); h.tgt.set(b.x + Math.sin(ang) * dd, 0, b.z + Math.cos(ang) * dd); if (depthAt(h.tgt.x + I.x, h.tgt.z + I.z) > -1) h.strike = -1, h.cool = 3; } }
    let jaw = 0.15 + 0.1 * Math.sin(sway * 2.1);
    if (h.strike >= 0) {
      const was = h.strike; h.strike += dt; const st = h.strike, dive = st < 1.4 ? smooth(0, 1.4, st) : 1 - smooth(1.9, 4.2, st);
      idle.lerp(h.tgt, dive); jaw = st < 1.3 ? 0.7 : 0.1;
      if (was < 1.4 && st >= 1.4) { const ax = h.tgt.x + I.x, az = h.tgt.z + I.z; emit(ax, 0, az, 60, 5, 10, 1.8, 2.2); const d = Math.hypot(ax - B.x, az - B.z); if (opt.sound && d < 1500) sfx.splash(Math.max(0.2, 1 - d / 1500)); }
      if (st > 4.2) { h.strike = -1; h.cool = 5 + Math.random() * 12; }
    }
    // neck: a smooth curve from the cave out and down to the head
    _bz0.copy(b); _bz1.set(b.x + (k - 2.5) * 9, b.y + 45, b.z + 70); _bz3.copy(idle); _bz2.set(idle.x, idle.y + 70, idle.z - 30);
    for (let i = 0; i < s.seg; i++) { const u = i / (s.seg - 1); bez(u, _bzq); const r = 7.5 - u * 3.5; _bzm.compose(_bzq, _bzqq.identity(), _bzs.set(r, r, r)); s.im.setMatrixAt(k * s.seg + i, _bzm); }
    bez(0.97, _bzq); h.g.position.copy(_bz3);
    const dir = _bz3.clone().sub(_bzq).normalize(); h.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    h.jaw.rotation.x = jaw;
  });
  s.im.instanceMatrix.needsUpdate = true;
}

// --- Charybdis: a whirlpool in the ocean shader + a pull on the boat
function whirlDepth(lx, lz) { const W = MON.whirl; if (!W) return 0; const r = Math.hypot(lx - (W.x - O.x), lz - (W.z - O.z)) / W.R; return r < 1 ? -W.D * Math.pow(1 - r, 2.5) : 0; }

// --- Sirens: bird-bodied singers on the rocks
function siren(I, x, z, yaw) {
  const M = monMats(), y = hL(I, x, z), root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = yaw; I.group.add(root);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 10), M.feather); body.scale.set(1, 1.15, 1.35); body.position.y = 2.2; root.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 8), M.feather); tail.rotation.x = -2.3; tail.position.set(0, 1.6, -1.9); root.add(tail);
  for (const sd of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.2, 6), M.gold); leg.position.set(sd * 0.5, 0.6, 0.2); root.add(leg); }
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 1.5, 12), M.robe); chest.position.set(0, 3.5, 0.55); root.add(chest);
  const head = new THREE.Group(); head.position.set(0, 4.6, 0.6); root.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), M.skin));
  const hair = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.8, 12), M.hair); hair.position.set(0, -0.5, -0.25); head.add(hair);
  const hcap = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 8, 0, Math.PI * 2, 0, 1.4), M.hair); hcap.rotation.x = -0.4; head.add(hcap);
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 16), M.gold); crown.rotation.x = Math.PI / 2 - 0.3; crown.position.y = 0.25; head.add(crown);
  const wings = [];
  for (const sd of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(sd * 0.9, 3.2, -0.2); root.add(piv); const w = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.0, 4, 1), M.feather); const P = w.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) / 2.1; P.setY(i, P.getY(i) * (1 - 0.6 * Math.abs(u)) - 0.6 * u * u); } w.geometry.computeVertexNormals(); w.position.x = sd * 2.0; w.rotation.y = sd * 0.4; piv.add(w); wings.push([piv, sd]); }
  root.scale.setScalar(5); const s = { kind: 'siren', I, root, head, wings, ph: Math.random() * 6 }; MON.list.push(s); return s;
}
function updateSiren(s, dt, t) {
  const I = s.I, bx = B.x - I.x - s.root.position.x, bz = B.z - I.z - s.root.position.z;
  const face = Math.atan2(bx, bz); s.root.rotation.y += angDiff(s.root.rotation.y * R2D, face * R2D) * D2R * Math.min(1, dt * 0.3);
  const open = 0.5 + 0.5 * Math.sin(t * 0.45 + s.ph);
  for (const [piv, sd] of s.wings) piv.rotation.z = sd * (0.2 + open * 0.9 + 0.08 * Math.sin(t * 3 + s.ph));
  s.head.rotation.z = 0.15 * Math.sin(t * 0.6 + s.ph);
}

// --- a sea serpent that surfaces now and then, swims past at a distance and dives
function serpentMake() {
  const M = monMats(), g = new THREE.Group(); g.scale.setScalar(1.7); world.add(g); const humps = [];
  for (let k = 0; k < 5; k++) { const h = new THREE.Mesh(new THREE.TorusGeometry(5.5 - k * 0.5, 1.9 - k * 0.2, 8, 18, Math.PI), M.scale); h.castShadow = true; g.add(h); humps.push(h); }
  const head = new THREE.Group(); g.add(head);
  const sk = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 10), M.scale); sk.scale.set(1, 0.8, 1.6); head.add(sk);
  const sn = new THREE.Mesh(new THREE.ConeGeometry(1.6, 5, 10), M.scale); sn.rotation.x = Math.PI / 2; sn.position.z = 4; sn.scale.set(1, 0.7, 1); head.add(sn);
  for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), M.glowEye); e.position.set(sd * 1.3, 0.8, 1.8); head.add(e); const fin = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3.2, 4), M.belly); fin.position.set(sd * 1.6, 0.4, -1.2); fin.rotation.set(-1.2, 0, sd * 0.9); head.add(fin); }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2, 9, 10), M.scale); neck.position.set(0, -4, -2.5); neck.rotation.x = 0.5; head.add(neck);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(1.4, 7, 6), M.belly); tail.rotation.x = -Math.PI / 2; g.add(tail);
  return { g, humps, head, tail };
}
function updateSerpent(dt) {
  if (MAP_ID !== 'odyssey') return;
  const S = MON.serpent;
  if (!S || !S.on) {
    MON.serpT -= dt; if (MON.serpT > 0) return; MON.serpT = 240 + Math.random() * 300;
    const a = Math.random() * 6.283, d = 650 + Math.random() * 500, x0 = B.x + Math.cos(a) * d, z0 = B.z + Math.sin(a) * d, h = a + Math.PI / 2 + (Math.random() - 0.5) * 0.6;
    for (let k = 0; k <= 10; k++) { const x = x0 + Math.sin(h) * (k / 10 - 0.5) * 1400, z = z0 - Math.cos(h) * (k / 10 - 0.5) * 1400; if (depthAt(x, z) > -15) return; }
    if (!MON.serpent) MON.serpent = serpentMake();
    Object.assign(MON.serpent, { on: true, t: 0, x0: x0 - Math.sin(h) * 700, z0: z0 + Math.cos(h) * 700, h, T: 110 }); MON.serpent.g.visible = true;
    if (opt.hints !== false) toast('Something large is moving in the water…');
    return;
  }
  S.t += dt; const u = S.t / S.T, rise = smooth(0, 0.12, u) * (1 - smooth(0.85, 1, u));
  const along = S.t * 12.5, fx = Math.sin(S.h), fz = -Math.cos(S.h), cx = S.x0 + fx * along, cz = S.z0 + fz * along;
  S.g.position.set(cx - O.x, 0, cz - O.z); S.g.rotation.y = -S.h + Math.PI;
  S.humps.forEach((m, k) => { const back = 10 + k * 13, wav = Math.sin(S.t * 1.6 - k * 1.1); m.position.set(0, -3.5 + rise * (2.2 + 1.6 * wav), back); m.rotation.y = Math.PI / 2; m.visible = rise > 0.02; });
  S.head.position.set(0, -6 + rise * (11 + 1.5 * Math.sin(S.t * 0.9)), -4); S.head.rotation.set(-0.15 + 0.1 * Math.sin(S.t * 0.7), Math.PI + 0.25 * Math.sin(S.t * 0.4), 0);
  S.tail.position.set(0, -3 + rise * 3 * (0.5 + 0.5 * Math.sin(S.t * 1.6 - 6)), 78);
  if (Math.random() < dt * 0.8 && rise > 0.5) emit(cx + (Math.random() - 0.5) * 6, 0, cz + (Math.random() - 0.5) * 6, 8, 1.5, 2.5, 0.9, 1.4);
  if (u >= 1) { S.on = false; S.g.visible = false; }
}

// --- build & update
function buildMonsters(rng) {
  MON.list.length = 0; MON.rocks.length = 0; MON.whirl = null; if (MON.serpent) { MON.serpent.on = false; } MON.serpent = null; MON.serpT = 90;
  if (typeof oceanMat !== 'undefined' && oceanMat) oceanMat.uniforms.uWhirl.value.set(1e6, 1e6, 1, 0);
  if (MAP.style !== 'greek') { waveExtra = null; return; }
  waveExtra = whirlDepth;
  const by = id => ISL.find(I => I.myth === id);
  { const I = by('cyclops'); if (I && I.cave) { const [cx, , cz] = I.cave; giant(I, cx + 75, cz - 20, 62, Math.PI, { oneEye: 1, seat: 1, range: 2800, name: 'Polyphemus' }); } }
  { const X = MYTH_HARBOR.x, T = coastTile(X); for (const sd of [-1, 1]) { const x = X + sd * 300 - T.x, z = mythCoastZ(X) - 170 - T.z; giant(T, x, z, 40, Math.PI, { skin: monMats().skin2, range: 1600 }); } }
  { const I = by('scylla'); if (I && I.cave) scylla(I); }
  { const I = by('charybdis'); if (I && I.whirl) MON.whirl = { x: I.x + I.whirl[0], z: I.z + I.whirl[1], R: 260, D: 11, I }; }
  { const I = by('sirens'); if (I) { const rr = I.R * 0.45; [[0, -rr], [-rr * 0.8, -rr * 0.3], [rr * 0.7, -rr * 0.5]].forEach(([x, z], k) => { const J = I; siren(J, x, z, Math.PI + (k - 1) * 0.3); }); MON.sirens = I; } }
}
function updateMonsters(dt) {
  if (MAP.style !== 'greek' || !MON.list) return;
  const t = simT;
  for (const m of MON.list) {
    const d = Math.hypot(m.I.x - B.x, m.I.z - B.z);
    if (d > 9000) continue;
    if (m.kind === 'giant') updateGiant(m, dt); else if (m.kind === 'scylla') updateScylla(m, dt, t); else if (m.kind === 'siren') updateSiren(m, dt, t);
  }
  updateRocks(dt); updateSerpent(dt);
  const W = MON.whirl;
  if (W && oceanMat) oceanMat.uniforms.uWhirl.value.set(W.x - O.x, W.z - O.z, W.R, W.D);
  if (W && Math.random() < dt * 3) { const a = Math.random() * 6.283, r = Math.random() * 40; emit(W.x + Math.cos(a) * r, -2, W.z + Math.sin(a) * r, 4, 2, 3, 1.2, 1.6, 1); }
  updateMythAudio();
}
function mythPhysics(dt) { // the whirlpool's pull and the Sirens' lure on the autohelm
  const W = MON.whirl;
  if (W) {
    const dx = B.x - W.x, dz = B.z - W.z, r = Math.hypot(dx, dz), R = W.R * 1.7;
    if (r < R && r > 1) {
      const k = 1 - r / R, ux = dx / r, uz = dz / r, pull = 1.3 * k * smooth(15, 60, r), swirl = 3.2 * k * k;
      B.x += (-ux * pull + uz * swirl) * dt; B.z += (-uz * pull - ux * swirl) * dt; B.heading = (B.heading + swirl / Math.max(r, 30) * R2D * dt * 0.6 + 360) % 360;
      if (!MON.whirlMsg || simT - MON.whirlMsg > 120) { MON.whirlMsg = simT; toast('Charybdis has you — steer out of the swirl'); }
    }
  }
  const S = MON.sirens;
  if (S && opt.helm) {
    const dx = S.x - B.x, dz = S.z - B.z, d = Math.hypot(dx, dz);
    if (d < 1900 && d > 450) {
      const br = (Math.atan2(dx, -dz) * R2D + 360) % 360, e = angDiff(opt.helmTarget, br);
      opt.helmTarget = (opt.helmTarget + Math.sign(e) * Math.min(Math.abs(e), 0.8 * dt) + 360) % 360;
      if (simT - MON.lureMsg > 90 && Math.abs(e) > 5) { MON.lureMsg = simT; toast('The song is turning the autohelm toward the rocks… take the wheel'); }
    }
  }
}
// sound: the Sirens' wordless song and the roar of the whirlpool
function updateMythAudio() {
  const ctx = sfx.ctx; if (!ctx || !A.master) return;
  if (!MON.song) {
    const out = ctx.createGain(); out.gain.value = 0; out.connect(A.master);
    const voices = [0, 1, 2].map(i => { const o = ctx.createOscillator(), v = ctx.createOscillator(), vg = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = i ? 'triangle' : 'sine'; v.frequency.value = 5 + i * 0.4; vg.gain.value = 4; v.connect(vg); vg.connect(o.frequency); f.type = 'bandpass'; f.frequency.value = 900 + i * 300; f.Q.value = 0.8; g.gain.value = i ? 0.35 : 0.6; o.connect(f); f.connect(g); g.connect(out); o.start(); v.start(); return o; });
    MON.song = { out, voices, next: 0, step: 0 };
    const roar = ctx.createGain(); roar.gain.value = 0; roar.connect(A.master); const n = ctx.createBufferSource(); const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), dd = buf.getChannelData(0); let b = 0; for (let i = 0; i < len; i++) { b = 0.985 * b + (Math.random() * 2 - 1) * 0.08; dd[i] = b; } n.buffer = buf; n.loop = true; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; n.connect(lp); lp.connect(roar); n.start(); MON.roar = roar;
  }
  const t = ctx.currentTime, S = MON.sirens, song = MON.song;
  const ds = S && MAP.style === 'greek' ? Math.hypot(S.x - B.x, S.z - B.z) : 1e9, vol = opt.sound && running ? Math.pow(Math.max(0, 1 - ds / 3200), 1.5) * 0.22 : 0;
  song.out.gain.setTargetAtTime(vol, t, 1.5);
  if (vol > 0.001 && t > song.next) { // a slow, drifting pentatonic phrase in three voices
    const scale = [293.7, 329.6, 392, 440, 523.3, 587.3, 659.3], k = Math.floor(2 + 3 * (0.5 + 0.5 * Math.sin(song.step * 0.9)) + (Math.random() < 0.3 ? 1 : 0));
    const f0 = scale[Math.min(scale.length - 1, k)], dur = 1.4 + Math.random() * 1.4;
    song.voices[0].frequency.setTargetAtTime(f0, t, 0.25); song.voices[1].frequency.setTargetAtTime(f0 * 1.25, t, 0.4); song.voices[2].frequency.setTargetAtTime(f0 * 0.75, t, 0.5);
    song.next = t + dur; song.step++;
  }
  const W = MON.whirl, dw = W ? Math.hypot(W.x - B.x, W.z - B.z) : 1e9;
  MON.roar.gain.setTargetAtTime(opt.sound && running ? Math.pow(Math.max(0, 1 - dw / 1800), 2) * 0.5 : 0, t, 1);
}
