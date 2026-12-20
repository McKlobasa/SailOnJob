// ---------- Harbour mode: stern-to (Mediterranean) mooring in an Adriatic harbour
// A stone quay (the riva) with a row of yachts moored stern-to, one free slot between two of them, a mole at one end.
// You come in under engine, turn, back into the slot on your fenders, the marinero takes your stern lines and hands
// the lazy line (the "muring", led from the quay to a block on the bottom) that your crew walks forward to the bow.
// Coordinates: the harbour frame has hx along the quay and hz out to sea from the quay face (hz = 0). The island
// carve (p1_world harbCarve) deepens the basin and fills the land behind the quay. Boats use the usual boat frame
// (a forward, b starboard). All the contact physics is 2D (plan view): convex hull outlines at deck level, fenders as
// small soft circles hanging at the beam, quay and mole as boxes. The neighbours lie on their own lines (springs to
// their berth) so they give a little when you lean on them, and push on each other through their fenders.
const HB = {
  on: false, built: false, group: null, I: null, Q: { x: 0, z: 0 }, n: [0, 1], e: [1, 0], hdg: 0, Lq: 110, Wq: 20,
  nbs: [], statics: [], slotW: 4, berthX: 0, me: null, lines: [], lazy: null, phase: 'approach', crewT: 0, doneT: 0,
  diff: 'normal', preset: 'onshore', thruster: false, autoLines: true, lookAft: true, seed: 1,
  stats: null, foulT: 0, ext: { X: 0, Y: 0, N: 0 }, wheel: 0, wheelV: 0, held: { a: 0, d: 0 }, stopN: false, lastKeyThr: 0,
  calls: -1, squeak: 0, bumpQ: [], ropes: [], marinero: null, lookT: -99, tip: '',
};
const HB_GAP = { roomy: 1.7, normal: 1.0, tight: 0.6 }; // slot width = your beam + this (fenders take ~0.9 of it)
const HB_DIFF_NAME = { roomy: 'Roomy', normal: 'Normal', tight: 'Tight' };
const HB_PRESETS = { // wind relative to the berth: onshore pushes you onto the quay, cross along it, offshore off it
  calm: { name: 'Calm', kn: 3, rel: 90, gust: 0.15, vary: 0.1, sky: 'fair', note: 'A still morning. Learn how she turns and walks.' },
  onshore: { name: 'Maestral', kn: 12, rel: 0, gust: 0.3, vary: 0.15, sky: 'fair', note: 'The afternoon sea breeze, blowing onto the quay.' },
  cross: { name: 'Bura', kn: 22, rel: 90, gust: 0.85, vary: 0.2, sky: 'fair', note: 'Cold, gusty bura across the berth. The bow will want to blow off.' },
  offshore: { name: 'Jugo', kn: 15, rel: 180, gust: 0.45, vary: 0.15, sky: 'overcast', note: 'Grey jugo blowing off the quay: she wants to drift out of the slot.' },
};
const HB_FENDER_R = 0.11, HB_KF = 9000, HB_KH = 1.5e5;
const hbW = (hx, hz) => [HB.Q.x + HB.e[0] * hx + HB.n[0] * hz, HB.Q.z + HB.e[1] * hx + HB.n[1] * hz]; // harbour → world
const hbL = (x, z) => { const dx = x - HB.Q.x, dz = z - HB.Q.z; return [dx * HB.e[0] + dz * HB.e[1], dx * HB.n[0] + dz * HB.n[1]]; }; // world → harbour

// ---- hull outlines (convex, boat frame: a forward, b starboard) with outward edge normals
function hbPoly(pts) {
  let A = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; }
  if (A < 0) pts.reverse();
  const ed = pts.map((p, i) => { const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l; return [nx, ny, nx * p[0] + ny * p[1]]; });
  return { pts, ed };
}
function hullPoly(H, out = 0) { // deck-level plan of a lofted hull
  const st = [0, 0.04, 0.1, 0.18, 0.28, 0.4, 0.52, 0.64, 0.76, 0.88, 1], P = [];
  for (const t of st) { const hb = H.halfBeam(t); if (hb > 0.02) P.push([-(H.z0 + t * H.loa), hb + out]); }
  for (let i = st.length - 1; i >= 0; i--) { const t = st[i], hb = H.halfBeam(t); if (hb > 0.02) P.push([-(H.z0 + t * H.loa), -hb - out]); }
  P.unshift([-H.z0, 0]); return hbPoly(P);
}
function polyDist(poly, a, b) { // signed distance (approx. outside, exact inside) and the edge it is to
  let best = -1e9, k = 0;
  for (let i = 0; i < poly.ed.length; i++) { const e = poly.ed[i], s = e[0] * a + e[1] * b - e[2]; if (s > best) { best = s; k = i; } }
  return [best, k];
}
function fendersFor(H) { const F = []; for (const t of [0.34, 0.56, 0.78]) for (const sd of [1, -1]) F.push([-(H.z0 + t * H.loa), sd * (H.halfBeam(t) + HB_FENDER_R * 0.9), t, sd]); return F; }

// ---- a body: position (world), heading, velocity; transforms
function bodyFrame(o) { const h = o.heading * D2R; o.fx = Math.sin(h); o.fz = -Math.cos(h); o.rx = Math.cos(h); o.rz = Math.sin(h); }
const toW = (o, a, b) => [o.x + o.fx * a + o.rx * b, o.z + o.fz * a + o.rz * b];
const toB = (o, x, z) => { const dx = x - o.x, dz = z - o.z; return [dx * o.fx + dz * o.fz, dx * o.rx + dz * o.rz]; };
function velAt(o, x, z) { // world velocity of a point on body o (o.vx, o.vz world; o.w = heading rate, rad/s)
  const [a, b] = toB(o, x, z); return [o.vx + o.w * (a * o.rx - b * o.fx), o.vz + o.w * (a * o.rz - b * o.fz)];
}
function pushAt(o, x, z, Fx, Fz) { // accumulate a world force at a world point
  o.Fx += Fx; o.Fz += Fz; const [a, b] = toB(o, x, z), X = Fx * o.fx + Fz * o.fz, Y = Fx * o.rx + Fz * o.rz; o.M += a * Y - b * X;
}

// ---- neighbour boats: a generic lofted hull per size, merged into one vertex-coloured mesh per boat type
const NB_TYPES = [
  { L: 10.4, B: 3.45, fb: 1.0, hull: [0.9, 0.9, 0.88], boot: [0.05, 0.13, 0.32], bottom: [0.08, 0.1, 0.2], sail: 1, mast: 1.45 },
  { L: 12.0, B: 3.9, fb: 1.12, hull: [0.92, 0.92, 0.9], boot: [0.5, 0.06, 0.05], bottom: [0.35, 0.07, 0.06], sail: 1, mast: 1.42 },
  { L: 13.8, B: 4.35, fb: 1.25, hull: [0.03, 0.07, 0.17], boot: [0.85, 0.85, 0.82], bottom: [0.06, 0.06, 0.07], sail: 1, mast: 1.4 },
  { L: 11.4, B: 3.95, fb: 1.35, hull: [0.94, 0.94, 0.93], boot: [0.12, 0.12, 0.13], bottom: [0.1, 0.1, 0.11], sail: 0, mast: 0 },
  { L: 9.6, B: 3.25, fb: 0.95, hull: [0.86, 0.86, 0.8], boot: [0.06, 0.3, 0.28], bottom: [0.1, 0.1, 0.1], sail: 1, mast: 1.5 },
];
function nbHull(T) {
  const k = T.L / 9.45, hbk = T.B / 2 / 1.66;
  const H = { z0: -T.L / 2, loa: T.L,
    sheer: t => T.fb * (0.93 + 0.38 * Math.pow(1 - t, 2.4) + 0.06 * Math.pow(t, 4)) / 0.93,
    halfBeam: t => hbk * (t < 0.62 ? 1.66 * Math.pow(Math.sin(Math.max(t, 0) / 0.62 * Math.PI / 2), 0.8) : 1.66 * (1 - 0.14 * ((t - 0.62) / 0.38) ** 2)),
    keelY: t => k * (t < 0.5 ? -0.52 * Math.pow(Math.sin(t / 0.5 * Math.PI / 2), 0.8) : -0.52 + 0.68 * Math.pow((t - 0.5) / 0.5, 1.6)) };
  H.pt = (t, s) => { const ph = s * Math.PI / 2, hb = H.halfBeam(t), fb = H.sheer(t), yk = H.keelY(t);
    const ax = lerp(1.0, 0.42, smooth(0, 0.6, t)), by = lerp(0.9, 2.4, smooth(0.05, 0.8, t));
    const y = fb - (fb - yk) * Math.pow(Math.cos(ph), by); return [hb * Math.pow(Math.sin(ph), ax) * lerp(0.9, 1.0, (y - yk) / (fb - yk + 1e-6)), y]; };
  return H;
}
class HBag { // merged vertex-coloured geometry (like Bag, with a colour per vertex from a function)
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(g, m4, col) {
    const G = niGeo(g), P = G.attributes.position.array, N = G.attributes.normal.array, e = m4.elements; MY.nm.getNormalMatrix(m4);
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2], wx = e[0] * x + e[4] * y + e[8] * z + e[12], wy = e[1] * x + e[5] * y + e[9] * z + e[13], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
      this.p.push(wx, wy, wz); MY.t.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(MY.nm).normalize(); this.n.push(MY.t.x, MY.t.y, MY.t.z);
      const c = typeof col === 'function' ? col(wx, wy, wz) : col; this.c.push(c[0], c[1], c[2]);
    }
  }
  box(w, h, d, x, y, z, col, ry = 0, rx = 0) { MY.m4.compose(MY.v.set(x, y, z), MY.q.setFromEuler(MY.e.set(rx, ry, 0, 'YXZ')), MY.sc.set(1, 1, 1)); this.add(new THREE.BoxGeometry(w, h, d), MY.m4, col); }
  geo(g, x, y, z, col, rx = 0, ry = 0, rz = 0, s = 1) { MY.m4.compose(MY.v.set(x, y, z), MY.q.setFromEuler(MY.e.set(rx, ry, rz, 'YXZ')), MY.sc.set(s, s, s)); this.add(g, MY.m4, col); }
  rod(a, b, r, col, seg = 6) { const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), L = d.length(); MY.q.setFromUnitVectors(UPV, d.normalize()); MY.m4.compose(A.add(Bv).multiplyScalar(0.5), MY.q, MY.sc.set(r, L, r)); this.add(new THREE.CylinderGeometry(1, 1, 1, seg, 1, true), MY.m4, col); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); return g; }
}
const hbLin = c => c.map(v => Math.pow(v, 2.2));
function nbGeometry(T, quayZ) { // boat frame (x starboard, z aft); quayZ: the quay face's z in this frame (for the stern lines)
  const H = nbHull(T), Bg = new HBag(), save = lastHull, zOf = t => H.z0 + t * H.loa;
  const hullC = (x, y) => y < 0.02 ? T.bottom : y < 0.13 ? T.boot : y > H.sheer(0.5) - 0.09 && y < H.sheer(0.5) - 0.05 ? T.boot : T.hull;
  Bg.add(hullGeometry(H, 30, 10), MY.m4.identity(), (x, y) => hullC(x, y)); lastHull = save;
  const white = [0.86, 0.86, 0.84], teak = [0.42, 0.29, 0.17], dark = [0.04, 0.05, 0.06], steel = [0.62, 0.64, 0.66], navy = [0.06, 0.09, 0.18], canvas = T.sail ? [0.05, 0.1, 0.22] : [0.75, 0.75, 0.72];
  { // deck: a strip at the sheer from bow to transom
    const N = 30, pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const t = i / N, hb = Math.max(0.01, H.halfBeam(t) * 0.985), y = H.sheer(t) + 0.01; pos.push(-hb, y, zOf(t), hb, y, zOf(t)); }
    for (let i = 0; i < N; i++) { const a = 2 * i; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    Bg.add(g, MY.m4.identity(), (x, y, z) => z > zOf(0.72) ? teak : [0.8, 0.8, 0.77]);
  }
  const L = T.L, Bm = T.B, fb = H.sheer(0.45);
  if (T.sail) {
    // coachroof with a dark window band, sprayhood, cockpit coamings, wheel, pushpit
    Bg.geo(rboxGeo(Bm * 0.56, 0.5, L * 0.36, 0.12), 0, fb + 0.2, zOf(0.47), white);
    Bg.box(Bm * 0.565, 0.13, L * 0.25, 0, fb + 0.28, zOf(0.47), dark);
    Bg.geo(new THREE.CylinderGeometry(0.55, 0.55, Bm * 0.5, 14, 1, false, 0, Math.PI), 0, fb + 0.4, zOf(0.66), canvas, 0, 0, Math.PI / 2);
    for (const sd of [1, -1]) Bg.box(0.06, 0.3, L * 0.2, sd * Bm * 0.3, H.sheer(0.8) + 0.12, zOf(0.8), white);
    Bg.geo(new THREE.TorusGeometry(0.42 * L / 10, 0.02, 6, 24), 0, H.sheer(0.9) + 0.45, zOf(0.9), steel);
    const mz = zOf(0.36), mt = L * T.mast;
    Bg.geo(new THREE.CylinderGeometry(0.07 * L / 10, 0.09 * L / 10, mt, 8), 0, fb + mt / 2, mz, [0.78, 0.79, 0.8]);
    for (const sd of [1, -1]) Bg.rod([sd * Bm * 0.06, fb + mt * 0.52, mz], [sd * Bm * 0.33, fb + mt * 0.52, mz + 0.15], 0.02, [0.7, 0.7, 0.7], 4);
    const by = fb + 1.1, bl = L * 0.38;
    Bg.rod([0, by, mz], [0, by, mz + bl], 0.06, [0.75, 0.76, 0.77]); Bg.rod([0, by + 0.17, mz + 0.1], [0, by + 0.12, mz + bl * 0.95], 0.17, navy, 8); // boom and sail cover
    Bg.rod([0, H.sheer(0) + 0.15, zOf(0.01)], [0, fb + mt * 0.86, mz], 0.055, navy, 6); // furled jib on the forestay
    for (const [a, b] of [[[0, fb + mt, mz], [0, H.sheer(1) + 0.3, zOf(1) - 0.1]]]) Bg.rod(a, b, 0.008, dark, 3);
    for (const sd of [1, -1]) Bg.rod([sd * Bm * 0.43, H.sheer(0.4), zOf(0.4)], [sd * 0.04, fb + mt * 0.9, mz], 0.007, dark, 3);
  } else { // motor yacht: deck saloon, flybridge, windscreen
    Bg.geo(rboxGeo(Bm * 0.86, 1.05, L * 0.5, 0.16), 0, fb + 0.5, zOf(0.5), white);
    Bg.box(Bm * 0.87, 0.42, L * 0.42, 0, fb + 0.62, zOf(0.5), dark);
    Bg.geo(rboxGeo(Bm * 0.7, 0.5, L * 0.32, 0.1), 0, fb + 1.25, zOf(0.5), white);
    Bg.rod([-Bm * 0.3, fb + 1.6, zOf(0.6)], [Bm * 0.3, fb + 1.6, zOf(0.6)], 0.03, steel); Bg.box(0.4, 0.5, 0.3, 0, fb + 1.75, zOf(0.4), dark);
    Bg.geo(new THREE.CylinderGeometry(0.8, 0.8, Bm * 0.6, 12, 1, false, 0, Math.PI), 0, fb + 1.5, zOf(0.62), [0.75, 0.75, 0.72], 0, 0, Math.PI / 2);
  }
  // bathing platform, guard wires, fenders on both sides, stern lines to the quay rings, lazy line to the bottom
  Bg.box(Bm * 0.7, 0.06, 0.55, 0, 0.32, zOf(1) + 0.25, teak);
  for (const sd of [1, -1]) {
    for (let k = 0; k < 5; k++) { const t = 0.15 + k * 0.17; Bg.rod([sd * (H.halfBeam(t) - 0.06), H.sheer(t), zOf(t)], [sd * (H.halfBeam(t) - 0.07), H.sheer(t) + 0.62, zOf(t)], 0.012, steel, 4); }
    Bg.rod([sd * (H.halfBeam(0.15) - 0.07), H.sheer(0.15) + 0.62, zOf(0.15)], [sd * (H.halfBeam(0.83) - 0.07), H.sheer(0.83) + 0.62, zOf(0.83)], 0.006, steel, 3);
    for (const t of [0.34, 0.56, 0.78]) { const x = sd * (H.halfBeam(t) + HB_FENDER_R * 0.9), y = H.sheer(t) - 0.5; Bg.geo(new THREE.CylinderGeometry(HB_FENDER_R, HB_FENDER_R, 0.55, 10), x, y, zOf(t), [0.92, 0.92, 0.9]); Bg.rod([x, y + 0.27, zOf(t)], [sd * (H.halfBeam(t) - 0.05), H.sheer(t) + 0.1, zOf(t)], 0.006, [0.9, 0.9, 0.85], 3); }
    const c = [sd * (H.halfBeam(1) - 0.15), H.sheer(1) + 0.05, zOf(1) - 0.3], r = [sd * (H.halfBeam(1) + 0.35), 1.32, quayZ + 0.35];
    hbCatenary(Bg, c, r, 0.35, 0.012, [0.86, 0.84, 0.78]);
  }
  hbCatenary(Bg, [0, H.sheer(0) + 0.05, zOf(0) + 0.15], [0, -1.2, zOf(0) - 5.5], 0.2, 0.014, [0.62, 0.6, 0.55]);
  Bg.rod([0, -1.2, zOf(0) - 5.5], [0, -6, zOf(0) - 18], 0.02, [0.3, 0.3, 0.28], 4);
  return { geo: Bg.geometry(), H };
}
function hbCatenary(Bg, a, b, sag, r, col) {
  const N = 6; let p = a;
  for (let i = 1; i <= N; i++) { const t = i / N, q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]; Bg.rod(p, q, r, col, 4); p = q; }
}

// ---- quay, mole, bollards, rings, waterfront, marinero
function stoneTex(top) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = top ? '#c9c1b0' : '#b8ad97'; g.fillRect(0, 0, w, h);
    const rows = top ? 4 : 5, rh = h / rows;
    for (let j = 0; j < rows; j++) {
      let x = (j % 2) * 37 - 30;
      while (x < w) { const bw = (top ? 64 : 50) + Math.random() * 40, c = 180 + Math.random() * 40 - (top ? 0 : 14); g.fillStyle = `rgb(${c},${c - 7},${c - 20})`; g.fillRect(x + 2, j * rh + 2, bw - 4, rh - 4); x += bw; }
    }
    for (let i = 0; i < 900; i++) { const v = Math.random() * 50 + 130; g.fillStyle = `rgba(${v},${v - 6},${v - 16},0.18)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
}
function hbStatic(_, hx0, hx1, hz0, hz1, y0, y1, faceTex, topTex, group) { // a stone block; also a contact box
  const w = hx1 - hx0, d = hz1 - hz0, h = y1 - y0;
  const face = patch(std({ map: faceTex.clone(), roughness: 0.92 })); face.map.needsUpdate = true; face.map.repeat.set(w / 6, h / 3.2);
  const faceD = patch(std({ map: faceTex.clone(), roughness: 0.92 })); faceD.map.needsUpdate = true; faceD.map.repeat.set(d / 6, h / 3.2);
  const top = patch(std({ map: topTex.clone(), roughness: 0.88 })); top.map.needsUpdate = true; top.map.repeat.set(w / 5, d / 5);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [faceD, faceD, top, top, face, face]);
  m.position.set((hx0 + hx1) / 2, (y0 + y1) / 2, (hz0 + hz1) / 2); m.receiveShadow = true; m.castShadow = true; group.add(m);
  HB.statics.push(hbPoly([[hx0, hz0], [hx1, hz0], [hx1, hz1], [hx0, hz1]]));
}
function buildHarbour() {
  const I = ISL.find(I => I.harb); if (!I) return;
  HB.I = I; HB.statics.length = 0;
  const hb = I.harb; HB.Lq = hb.L; HB.Wq = hb.W;
  HB.Q.x = I.x + hb.qx; HB.Q.z = I.z + hb.qz; HB.n = [hb.nx, hb.nz]; HB.e = [hb.ex, hb.ez];
  HB.hdg = (Math.atan2(hb.nx, -hb.nz) * R2D + 360) % 360;
  const g = new THREE.Group(); g.position.set(hb.qx, 0, hb.qz); g.rotation.y = Math.atan2(hb.nx, hb.nz); I.group.add(g); HB.group = g;
  const faceT = stoneTex(false), topT = stoneTex(true), L = HB.Lq;
  hbStatic(null, -L / 2, L / 2, -HB.Wq, 0, -8, 1.3, faceT, topT, g); // the quay
  hbStatic(null, -L / 2 - 9, -L / 2, -HB.Wq, hb.mole, -8, 1.9, faceT, topT, g); // the mole, a little higher
  { // waterfront: bollards, rings, lamp posts, a row of stone houses with terracotta roofs, a few palms; one merged mesh
    const Bg = new HBag(), iron = [0.07, 0.075, 0.08], stoneW = [[0.86, 0.82, 0.72], [0.9, 0.87, 0.8], [0.8, 0.74, 0.62], [0.93, 0.9, 0.84]];
    for (let x = -L / 2 + 2; x < L / 2 - 1; x += 3.2) Bg.geo(new THREE.TorusGeometry(0.1, 0.018, 5, 12), x, 1.32, -0.35, [0.4, 0.36, 0.3], Math.PI / 2);
    for (let x = -L / 2 + 6; x < L / 2; x += 12) { Bg.geo(new THREE.CylinderGeometry(0.16, 0.2, 0.55, 10), x, 1.57, -0.9, iron); Bg.geo(new THREE.SphereGeometry(0.2, 10, 6, 0, 6.3, 0, 1.6), x, 1.84, -0.9, iron); }
    for (let x = -L / 2 + 10; x < L / 2; x += 16) { Bg.geo(new THREE.CylinderGeometry(0.06, 0.08, 4, 6), x, 3.3, -6, iron); Bg.box(0.32, 0.4, 0.32, x, 5.4, -6, [0.9, 0.85, 0.6]); glowPts.push({ isl: I, x: hb.qx + hb.ex * x + hb.nx * -6, y: 5.4, z: hb.qz + hb.ez * x + hb.nz * -6, c: [1, 0.78, 0.5], size: 3, mode: 0, per: 1, ph: 0 }); }
    const rngH = mulberry(77);
    for (let x = -L / 2 - 4, k = 0; x < L / 2 + 6; k++) {
      const w = 6 + rngH() * 5, d = 8 + rngH() * 4, h = 6 + rngH() * 6, z = -HB.Wq + d / 2 + 1, c = stoneW[k % 4];
      const base = Math.max(1.3, islandH(I, hb.qx + hb.ex * x + hb.nx * z, hb.qz + hb.ez * x + hb.nz * z) - 0.5);
      Bg.box(w - 0.3, h, d, x + w / 2, base + h / 2, z, hbLin(c));
      for (let fx = x + 1.3; fx < x + w - 1; fx += 1.9) for (let fy = base + 2; fy < base + h - 1; fy += 2.6) { Bg.box(0.8, 1.3, 0.08, fx, fy, z + d / 2 + 0.02, hbLin(rngH() < 0.5 ? [0.18, 0.35, 0.22] : [0.25, 0.22, 0.2])); }
      const roof = new THREE.ConeGeometry(0.75, 1, 4); roof.rotateY(Math.PI / 4); MY.m4.compose(MY.v.set(x + w / 2, base + h + w * 0.18, z), MY.q.identity(), MY.sc.set(w * 1.02, w * 0.36, d * 1.1)); Bg.add(roof, MY.m4, hbLin([0.62, 0.3, 0.18]));
      if (k % 3 === 1) { Bg.box(w * 0.8, 0.08, 3, x + w / 2, base + 2.8, z + d / 2 + 1.4, hbLin(k % 2 ? [0.75, 0.2, 0.15] : [0.85, 0.8, 0.7])); for (const sx of [0.15, 0.85]) Bg.geo(new THREE.CylinderGeometry(0.03, 0.03, 2.8, 4), x + w * sx, base + 1.4, z + d / 2 + 2.8, iron); }
      if (rngH() < 0.6) glowPts.push({ isl: I, x: hb.qx + hb.ex * (x + w / 2) + hb.nx * (z + d / 2), y: base + 2.6, z: hb.qz + hb.ez * (x + w / 2) + hb.nz * (z + d / 2), c: [1, 0.72, 0.4], size: 2.6, mode: 0, per: 1, ph: rngH() });
      x += w;
    }
    for (let x = -L / 2 + 8; x < L / 2; x += 22) { // palms on the promenade
      const hgt = 5 + rngH() * 2; Bg.geo(new THREE.CylinderGeometry(0.14, 0.22, hgt, 6), x, 1.3 + hgt / 2, -10, hbLin([0.45, 0.38, 0.28]));
      for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; MY.m4.compose(MY.v.set(x + Math.cos(a) * 1.3, 1.3 + hgt - 0.3, -10 + Math.sin(a) * 1.3), MY.q.setFromEuler(MY.e.set(0.5 * Math.sin(a), -a, 0.5 * Math.cos(a) * 0 + 0.35, 'YXZ')), MY.sc.set(2.6, 0.05, 0.5)); Bg.add(new THREE.BoxGeometry(1, 1, 1), MY.m4, hbLin([0.18, 0.36, 0.14])); }
    }
    const m = new THREE.Mesh(Bg.geometry(), patch(std({ vertexColors: true, roughness: 0.85 }))); m.castShadow = true; m.receiveShadow = true; g.add(m);
  }
  { // marinero on the quay (navy shirt, cap), turned to the berth
    const Bg = new HBag(), skin = hbLin([0.72, 0.52, 0.4]), shirt = hbLin([0.1, 0.16, 0.33]), legs = hbLin([0.82, 0.8, 0.74]);
    for (const sd of [1, -1]) Bg.geo(new THREE.CylinderGeometry(0.07, 0.065, 0.85, 6), sd * 0.1, 0.43, 0, legs);
    Bg.geo(rboxGeo(0.42, 0.62, 0.24, 0.08), 0, 1.17, 0, shirt); Bg.geo(new THREE.SphereGeometry(0.12, 10, 8), 0, 1.62, 0, skin); Bg.geo(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 10), 0, 1.72, 0, shirt);
    for (const sd of [1, -1]) Bg.geo(new THREE.CylinderGeometry(0.045, 0.04, 0.6, 6), sd * 0.26, 1.15, 0.04, skin, 0.15, 0, sd * 0.12);
    const m = new THREE.Mesh(Bg.geometry(), patch(std({ vertexColors: true, roughness: 0.8 }))); m.castShadow = true; g.add(m); HB.marinero = m;
  }
  HB.nbMat = patch(std({ vertexColors: true, roughness: 0.42, metalness: 0 }));
  HB.nbGeo = NB_TYPES.map(T => nbGeometry(T, T.L / 2 + 1.15));
  HB.ropeMat = std({ color: 0xe9e4d4, roughness: 0.9 });
  HB.built = true;
}

// ---- scenario: lay out the neighbours, the free slot, the boat's start
function hbMyBeam() { const H = BT.hull; let m = 0; for (let t = 0; t <= 1; t += 0.02) m = Math.max(m, H.halfBeam(t)); return 2 * m; }
function hbLayout() {
  for (const nb of HB.nbs) HB.group.remove(nb.mesh);
  HB.nbs.length = 0;
  const rng = mulberry(HB.seed * 131 + 7), Bme = hbMyBeam();
  HB.slotW = Bme + HB_GAP[HB.diff]; HB.berthX = 0;
  for (const sd of [1, -1]) {
    let edge = HB.slotW / 2, n = 0;
    while (true) {
      const ti = Math.floor(rng() * NB_TYPES.length), T = NB_TYPES[ti], cx = sd * (edge + T.B / 2);
      if (Math.abs(cx) + T.B / 2 > HB.Lq / 2 - 2) break;
      const G = HB.nbGeo[ti], s0 = 1.15, mesh = new THREE.Mesh(G.geo, HB.nbMat); mesh.castShadow = true; mesh.receiveShadow = true; HB.group.add(mesh);
      const nb = { T, H: G.H, mesh, side: sd, k: n, bx: cx, bz: s0 + T.L / 2, ox: 0, oz: 0, vx0: 0, vz0: 0, psi: 0, w0: 0, m: 2200 * T.L * T.B * T.fb / 10,
        poly: hullPoly(G.H), fend: fendersFor(G.H), bob: rng() * 6 };
      HB.nbs.push(nb); edge += T.B + 0.42; n++;
    }
  }
  HB.nbs.sort((a, b) => a.bx - b.bx);
  // lazy-line blocks: 30 m out on each berth's centre line
  for (const nb of HB.nbs) nb.lazy = [nb.bx, nb.bz - nb.T.L / 2 + 30];
  HB.lazyA = [HB.berthX, 32];
}
function hbApplyPreset() {
  const p = HB_PRESETS[HB.preset];
  Object.assign(weather, { mode: 'custom', kn: p.kn, from: Math.round((HB.hdg + p.rel + 360) % 360 / 5) * 5 % 360, gust: p.gust, vary: p.vary, sky: p.sky, changing: false, sea: 0, swell: 0 });
  saveWeather(); wxs.fast = 4; seaFast = 30; if (typeof snapWeather === 'function') snapWeather();
}
function hbStart() { // put the boat out in the basin, engine on, lines off
  if (!HB.built) return;
  hbLayout();
  const P = BOAT.dock, start = hbW(HB.Lq * 0.34, 40);
  Object.assign(B, newBoat()); B.x = start[0]; B.z = start[1]; B.heading = (HB.hdg + 90) % 360; // motoring along the line of bows, toward the slot
  B.u = 0.7; B.thr = 0.08; B.gear = 1; B.rpm = P.idle; B.engOn = true; B.btOn = HB.thruster; B.main = B.jib = 1;
  HB.wheel = 0; HB.wheelV = 0; HB.lines.length = 0; HB.lazy = null; HB.phase = 'approach'; HB.crewT = 0; HB.doneT = 0; HB.foulT = 0; HB.calls = -1; HB.tip = '';
  HB.stats = { t0: simT, bumps: 0, bumpMax: 0, quayBumps: 0, fenderMax: 0, fouled: 0, hard: 0 };
  O.x = Math.round(B.x / 500) * 500; O.z = Math.round(B.z / 500) * 500; resetWake(); camHeading = B.heading * D2R;
  HB.me = { poly: hullPoly(BT.hull), fend: fendersFor(BT.hull) };
  hbHideResult(); hbRopes();
  if (HB.marinero) { HB.marinero.position.set(HB.berthX + 2.6, 1.3, -1.6); HB.marinero.rotation.y = -0.6; }
}
function hbRopes() { // rope segments for our lines (stern ×2, lazy)
  if (HB.ropes.length) return;
  for (let i = 0; i < 3; i++) { const segs = []; for (let k = 0; k < 9; k++) { const m = new THREE.Mesh(CYL, HB.ropeMat); m.visible = false; m.castShadow = true; m.frustumCulled = false; scene.add(m); segs.push(m); } HB.ropes.push({ segs }); }
}

// ---- dressing the player's boat for harbour: sails furled (cover on the boom, jib rolled on the forestay), king spoke
function dockDress(on) {
  const G = BT && BT.rig; if (!G) return;
  for (const s of [G.mainSail, G.mainSail2, G.jibSail]) if (s) s.visible = !on;
  if (G.tells) for (const t of [].concat(G.tells)) if (t && t.isObject3D) t.visible = !on;
  if (G.jibSheet) for (const s of G.jibSheet) s.visible = !on;
  if (BT.dockBits) { for (const o of BT.dockBits) o.parent && o.parent.remove(o); BT.dockBits = null; }
  if (!on) return;
  const R = G.R, S = G.S, bits = [], cover = std({ color: 0x1d2b47, roughness: 0.9 });
  const lz = R.luffZ ?? 0.09 * S, len = R.boomLen * 0.92;
  if (!R.noBoom) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * S, 0.2 * S, len, 12), cover); c.rotation.x = Math.PI / 2; c.position.set(0, R.boomY + 0.2 * S, lz + len / 2); c.castShadow = true; G.mainPivot.add(c); bits.push(c); }
  { const a = V(...R.tack), b = V(0, R.hounds, R.mastZ - 0.07 * S), d = b.clone().sub(a), L = d.length();
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * S, 0.075 * S, L * 0.94, 10), cover); f.position.copy(a).addScaledVector(d, 0.5); f.quaternion.setFromUnitVectors(UPV, d.normalize()); f.castShadow = true; yacht.add(f); bits.push(f); }
  for (const w of BT.wheels || []) { const tor = w.children.find(c => c.geometry && c.geometry.type === 'TorusGeometry'); if (!tor) continue; const r = tor.geometry.parameters.radius; const k = new THREE.Mesh(new THREE.TorusGeometry(r * 0.985, r * 0.062, 6, 10, 0.32), std({ color: 0xd8582a, roughness: 0.6 })); k.rotation.z = Math.PI / 2 - 0.16; w.add(k); bits.push(k); }
  BT.dockBits = bits;
}

// ---- input (keys are read in hbInput every physics step; the panel controls write the same state)
function hbInput(dt) {
  // throttle: W/S (or ↑/↓) move the lever; passing neutral needs a fresh press (the detent); N = neutral
  const up = keys.w || keys.arrowup, dn = keys.s || keys.arrowdown, dir = (up ? 1 : 0) - (dn ? 1 : 0);
  if (!dir) HB.stopN = false;
  if (dir && !HB.stopN && !HB.leverDrag) {
    const prev = B.thr; let nx = Math.max(-1, Math.min(1, prev + dir * dt * 0.75));
    if ((prev > 0.001 && nx <= 0) || (prev < -0.001 && nx >= 0)) { nx = 0; HB.stopN = true; hbDetent(); }
    if (Math.abs(prev) < 0.001 && Math.abs(nx) < 0.1) nx = dir * 0.1; // first notch: in gear at idle
    B.thr = nx;
  }
  if (keys.n) { if (B.thr !== 0) hbDetent(); B.thr = 0; }
  // wheel: A/D nudge, hold to spin faster; Shift = hard over; C centres
  const sd = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  if (sd) {
    HB.held.t = (HB.held.s === sd ? HB.held.t : 0) + dt; HB.held.s = sd;
    const rate = keys.shift ? 3.5 : 0.35 + 1.5 * Math.min(1, HB.held.t / 0.4);
    HB.wheel = Math.max(-0.6, Math.min(0.6, HB.wheel + sd * rate * dt)); HB.wheelV = 0;
  } else HB.held.s = 0;
  if (keys.c) HB.wheel += (0 - HB.wheel) * Math.min(1, dt * 6);
  if (!sd && HB.wheelV) { HB.wheel = Math.max(-0.6, Math.min(0.6, HB.wheel + HB.wheelV * dt)); HB.wheelV *= Math.exp(-dt * 3.5); if (Math.abs(HB.wheelV) < 0.02 || Math.abs(HB.wheel) >= 0.6) HB.wheelV = 0; }
  if (HB.centre) { HB.wheel += (0 - HB.wheel) * Math.min(1, dt * 7); if (Math.abs(HB.wheel) < 0.005) { HB.wheel = 0; HB.centre = false; } }
  B.rudder += Math.max(-dt * 1.6, Math.min(dt * 1.6, HB.wheel - B.rudder)); // the rudder follows the wheel (steering cables)
  // bow thruster Q/E or the panel buttons
  B.btOn = HB.thruster; B.bt = HB.thruster ? ((keys.e || HB.btHold > 0 ? 1 : 0) - (keys.q || HB.btHold < 0 ? 1 : 0)) : 0;
}
function hbNudge(sd) { HB.wheel = Math.max(-0.6, Math.min(0.6, HB.wheel + sd * 0.04)); }
function hbDetent() { try { navigator.vibrate && navigator.vibrate(12); } catch (e) { } }

// ---- physics: contacts, lines, neighbours, crew, scoring
function hbContactPoly(A, aPoly, aPts, Bo, bPoly, k, c, isFender, tag) { // A's points (body a,b list) against polygon of Bo
  for (const p of aPts) {
    const [wx, wz] = toW(A, p[0], p[1]), [a, b] = Bo.static ? hbL(wx, wz) : toB(Bo, wx, wz);
    const [s, ei] = polyDist(bPoly, a, b), r = isFender ? HB_FENDER_R : 0, pen = r - s;
    if (pen <= 0) continue;
    const e = bPoly.ed[ei], nx = Bo.static ? HB.e[0] * e[0] + HB.n[0] * e[1] : Bo.fx * e[0] + Bo.rx * e[1], nz = Bo.static ? HB.e[1] * e[0] + HB.n[1] * e[1] : Bo.fz * e[0] + Bo.rz * e[1];
    const va = velAt(A, wx, wz), vb = Bo.static ? [0, 0] : velAt(Bo, wx, wz), vn = (va[0] - vb[0]) * nx + (va[1] - vb[1]) * nz;
    let F = isFender ? HB_KF * pen * (1 + 6 * pen) - 1500 * vn : k * pen - c * vn;
    if (F <= 0) continue;
    if (isFender && pen > 0.2) F += HB_KH * (pen - 0.2); // squeezed flat: hull on hull
    pushAt(A, wx, wz, nx * F, nz * F); if (!Bo.static) pushAt(Bo, wx, wz, -nx * F, -nz * F);
    hbContactEvent(tag, isFender && pen <= 0.2, F, -vn, Bo);
  }
}
function hbContactEvent(tag, soft, F, vin, other) {
  const S = HB.stats; if (!S) return;
  if (soft) { S.fenderMax = Math.max(S.fenderMax, F); HB.squeak = Math.max(HB.squeak, Math.min(1, F / 2500)); return; }
  // hull contact: one bump per touch (a short refractory time)
  const key = (other && other.static ? 'quay' : 'boat') + (other && other.k !== undefined ? other.side * 100 + other.k : '');
  if (vin > 0.06 && simT - (HB.bumpQ[key] || -99) > 1.2) {
    HB.bumpQ[key] = simT; S.bumps++; S.bumpMax = Math.max(S.bumpMax, vin); if (other && other.static) S.quayBumps++;
    if (sfx.ctx && opt.sound) sfx.thump();
    toast(other && other.static ? (vin > 0.3 ? 'Bang! The transom hit the quay' : 'The stern kissed the quay') : (vin > 0.3 ? 'Crunch! Hull on hull with the neighbour' : 'Rubbed the neighbour without a fender'), 2600);
  }
}
function hbFenderFender(A, aF, Bo, bF) {
  for (const p of aF) {
    const [ax, az] = toW(A, p[0], p[1]);
    for (const q of bF) {
      const [bx, bz] = toW(Bo, q[0], q[1]), dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz), pen = 2 * HB_FENDER_R - d;
      if (pen <= 0 || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, va = velAt(A, ax, az), vb = velAt(Bo, bx, bz), vn = (va[0] - vb[0]) * nx + (va[1] - vb[1]) * nz;
      const F = HB_KF * 0.6 * pen * (1 + 5 * pen) - 1200 * vn; if (F <= 0) continue;
      pushAt(A, ax, az, nx * F, nz * F); pushAt(Bo, ax, az, -nx * F, -nz * F); hbContactEvent('ff', true, F, 0, Bo);
    }
  }
}
const _me = { Fx: 0, Fz: 0, M: 0 };
function hbNbBody(nb) { // world body for a neighbour from its berth + offsets
  const [x, z] = hbW(nb.bx, nb.bz); nb.x = x + nb.ox; nb.z = z + nb.oz; nb.heading = HB.hdg + nb.psi * R2D; bodyFrame(nb);
  nb.vx = nb.vx0; nb.vz = nb.vz0; nb.w = nb.w0; nb.Fx = nb.Fz = nb.M = 0;
}
function hbStep(dt) {
  const me = Object.assign(_me, { x: B.x, z: B.z, heading: B.heading, Fx: 0, Fz: 0, M: 0 }); bodyFrame(me);
  me.vx = B.u * me.fx + B.v * me.rx; me.vz = B.u * me.fz + B.v * me.rz; me.w = B.r;
  const P = HB.me;
  // neighbours near us take part in the 2D contacts; all of them in the 1D fender chain along the quay
  for (const nb of HB.nbs) hbNbBody(nb);
  const [mhx, mhz] = hbL(B.x, B.z), reach = BT.hull.loa / 2 + 8;
  for (const nb of HB.nbs) {
    if (Math.abs(nb.bx - mhx) > reach || Math.abs(nb.bz - mhz) > reach + 6) continue;
    hbContactPoly(me, P.poly, P.poly.pts, nb, nb.poly, HB_KH, 12000, false, 'hull');
    hbContactPoly(nb, nb.poly, nb.poly.pts, me, P.poly, HB_KH, 12000, false, 'hull');
    hbContactPoly(me, P.poly, P.fend, nb, nb.poly, 0, 0, true, 'fender');
    hbContactPoly(nb, nb.poly, nb.fend, me, P.poly, 0, 0, true, 'fender');
    hbFenderFender(me, P.fend, nb, nb.fend);
  }
  for (const S of HB.statics) { const st = { static: true }; hbContactPoly(me, P.poly, P.poly.pts, st, S, HB_KH * 1.3, 15000, false, 'quay'); }
  // neighbours: springs to their berth, each other's fenders (only boats side by side, not across the free slot)
  for (let i = 0; i + 1 < HB.nbs.length; i++) {
    const a = HB.nbs[i], b = HB.nbs[i + 1]; if (a.side !== b.side) continue;
    const gap = 0.42 + (b.ox - a.ox) * HB.e[0] + (b.oz - a.oz) * HB.e[1], pen = 0.44 - gap;
    if (pen > 0) { const rv = (b.vx0 - a.vx0) * HB.e[0] + (b.vz0 - a.vz0) * HB.e[1], F = HB_KF * pen * (1 + 6 * pen) - 1500 * rv; if (F > 0) { a.Fx -= HB.e[0] * F; a.Fz -= HB.e[1] * F; b.Fx += HB.e[0] * F; b.Fz += HB.e[1] * F; } }
  }
  for (const nb of HB.nbs) {
    const L = nb.T.L, m = nb.m, ks = 1800, kz = 6000, In = m * (0.3 * L) ** 2, kp = 9000 * L;
    const ex = HB.e, nn = HB.n, dE = nb.ox * ex[0] + nb.oz * ex[1], dN = nb.ox * nn[0] + nb.oz * nn[1];
    const vE = nb.vx0 * ex[0] + nb.vz0 * ex[1], vN = nb.vx0 * nn[0] + nb.vz0 * nn[1];
    const FE = (nb.Fx * ex[0] + nb.Fz * ex[1]) - ks * dE - 2 * Math.sqrt(ks * m) * 0.8 * vE, FN = (nb.Fx * nn[0] + nb.Fz * nn[1]) - kz * dN - 2 * Math.sqrt(kz * m) * 0.8 * vN;
    const aE = FE / (m * 1.6), aN = FN / (m * 1.1);
    nb.vx0 += (aE * ex[0] + aN * nn[0]) * dt; nb.vz0 += (aE * ex[1] + aN * nn[1]) * dt;
    nb.ox += nb.vx0 * dt; nb.oz += nb.vz0 * dt;
    nb.w0 += ((nb.M - kp * nb.psi - 2 * Math.sqrt(kp * In) * 0.8 * nb.w0) / In) * dt; nb.psi += nb.w0 * dt;
  }
  // our lines
  for (const ln of HB.lines) hbLineForce(me, ln, dt);
  if (HB.lazy && HB.lazy.on) hbLineForce(me, HB.lazy, dt);
  // world force → body frame for dockStep
  HB.ext.X = me.Fx * me.fx + me.Fz * me.fz; HB.ext.Y = me.Fx * me.rx + me.Fz * me.rz; HB.ext.N = me.M;
}
function hbLineForce(me, ln, dt) { // tension-only elastic line from a point on the boat (body a, b) to a fixed point (world)
  const [cx, cz] = toW(me, ln.a, ln.b), dx = ln.x - cx, dz = ln.z - cz, dh = Math.hypot(dx, dz), dy = ln.y - ln.cy, d = Math.hypot(dh, dy);
  const rate = ln.d0 === undefined ? 0 : (d - ln.d0) / dt; ln.d0 = d; ln.d = d;
  let T = d > ln.L ? ln.k * (d - ln.L) + Math.max(0, rate) * ln.k * 0.15 : 0;
  T = Math.min(T, 9000); ln.T = T;
  if (T > 0 && dh > 1e-3) pushAt(me, cx, cz, dx / d * T, dz / d * T);
}
function hbSternDist() { // distance of the transom's middle from the quay face (harbour hz)
  const H = BT.hull, me = { x: B.x, z: B.z, heading: B.heading }; bodyFrame(me);
  const [x, z] = toW(me, -(H.z0 + H.loa), 0); return hbL(x, z);
}
function hbCleat(sd) { const H = BT.hull; return [-(H.z0 + H.loa) + 0.35, sd * (H.halfBeam(0.97) - 0.15), H.sheer(0.97) + 0.05]; }
function hbRings(sd) { // ring on the quay for the starboard (sd = 1) / port stern line. Facing seaward, starboard is −hx
  const [x, z] = hbW(HB.berthX - sd * 1.7, -0.35); return [x, z, 1.32];
}
function hbThrowLines() {
  if (HB.lines.length) return;
  HB.lines = [1, -1].map(sd => { const c = hbCleat(sd), r = hbRings(sd); return { sd, a: c[0], b: c[1], cy: c[2], x: r[0], z: r[1], y: r[2], L: 99, k: 9000, T: 0, made: false }; });
  const me = { x: B.x, z: B.z, heading: B.heading }; bodyFrame(me);
  for (const ln of HB.lines) { const [cx, cz] = toW(me, ln.a, ln.b); ln.L = Math.hypot(Math.hypot(ln.x - cx, ln.z - cz), ln.y - ln.cy) + 0.4; }
  // the length that holds the stern a metre off the quay with the boat square in the slot
  const H = BT.hull, ideal = { heading: HB.hdg }; [ideal.x, ideal.z] = hbW(HB.berthX, 1.0 + H.z0 + H.loa); bodyFrame(ideal);
  for (const ln of HB.lines) { const [cx, cz] = toW(ideal, ln.a, ln.b); ln.Lt = Math.hypot(Math.hypot(ln.x - cx, ln.z - cz), ln.y - ln.cy) - 0.05; }
  toast('Stern lines ashore: the marinero drops them over the rings', 3000);
}
function hbPickLazy() {
  if (HB.lazy) return;
  const H = BT.hull, [ax, az] = hbW(HB.lazyA[0], HB.lazyA[1]);
  HB.lazy = { a: -H.z0 - 0.15, b: 0, cy: H.sheer(0) + 0.05, x: ax, z: az, y: -6.5, L: 99, k: 2600, T: 0, on: false, t: 0 };
  toast('The marinero hands up the lazy line; the crew walks it forward to the bow', 3200);
}
function hbCrew(dt) {
  const [shx, shz] = hbSternDist(), S = HB.stats, sp = Math.hypot(B.u, B.v);
  const inSlot = Math.abs(shx - HB.berthX) < HB.slotW / 2 + 0.6;
  HB.reach = shz < 2.8 && inSlot;
  if (HB.phase === 'approach' && HB.autoLines && HB.reach && sp < 0.45) { HB.crewT += dt; if (HB.crewT > 1.2) hbThrowLines(); } else if (HB.phase === 'approach') HB.crewT = 0;
  if (HB.lines.length && HB.phase === 'approach') { HB.phase = 'stern'; HB.crewT = 0; }
  if (HB.phase === 'stern' || HB.phase === 'lazy' || HB.phase === 'made') {
    for (const ln of HB.lines) if (ln.T < 2600 && ln.L > ln.Lt) ln.L = Math.max(ln.Lt, ln.L - dt * 0.18); // the crew takes in slack
    if (HB.phase === 'stern') { HB.crewT += dt; if (HB.autoLines && HB.crewT > 3) hbPickLazy(); if (HB.lazy) HB.phase = 'lazy'; }
  }
  if (HB.lazy) {
    const lz = HB.lazy;
    if (!lz.on) { lz.t += dt; if (lz.t > 9) { lz.on = true; const me = { x: B.x, z: B.z, heading: B.heading }; bodyFrame(me); const [cx, cz] = toW(me, lz.a, lz.b); lz.L = Math.hypot(Math.hypot(lz.x - cx, lz.z - cz), lz.y - lz.cy) + 0.6; toast('Lazy line on the bow cleat. Hold her while the crew tightens it', 3000); } }
    else if (lz.T < 2200) lz.L -= dt * 0.22;
  }
  // made fast: stern lines in, lazy line tight, boat quiet
  if (HB.phase === 'lazy' && HB.lazy && HB.lazy.on && HB.lazy.T > 700 && HB.lines.every(l => l.L <= l.Lt + 0.05 || l.T > 1500)) {
    HB.doneT += sp < 0.12 && Math.abs(B.r) < 0.02 ? dt : -dt; if (HB.doneT > 2.5) { HB.phase = 'made'; hbResult(); }
  }
  // crew calls the distance to the quay while she backs in
  if (HB.phase === 'approach' && inSlot && B.u < -0.05 && shz < 8) {
    const c = Math.max(1, Math.ceil(shz - 0.4)); if (c !== HB.calls && c <= 5) { HB.calls = c; toast(c === 1 ? 'One metre!' : `${['', 'One', 'Two', 'Three', 'Four', 'Five'][c]} metres`, 1400); }
  } else if (shz > 9) HB.calls = -1;
  if (B.rpm > BOAT.dock.max * 0.8 && B.gear !== 0) S.hard += dt;
}
function hbFoul(dt) { // our propeller over a neighbour's lazy line where it is still near the surface
  if (HB.foulT > 0) { HB.foulT -= dt; if (HB.foulT <= 0) { B.engOn = true; B.rpm = BOAT.dock.idle; toast('Prop cleared. Engine running again', 3000); } return; }
  if (!B.engOn || B.gear === 0 || B.rpm < 700) return;
  const P = BOAT.dock, me = { x: B.x, z: B.z, heading: B.heading }; bodyFrame(me);
  const [px, pz] = toW(me, P.propX, 0), [hx, hz] = hbL(px, pz);
  for (const nb of HB.nbs) {
    const bx = nb.bx, bz = nb.bz + nb.T.L / 2, ax = nb.lazy[0], az = nb.lazy[1]; // from the bow down to the block
    if (Math.abs(hx - bx) > 1.2 || hz < bz || hz > az) continue;
    const t = (hz - bz) / (az - bz), depth = lerp(0.8, -6.5, Math.min(1, t * 1.25));
    if (depth > -P.propD - 0.3 && Math.abs(hx - lerp(bx, ax, t)) < 0.5) {
      B.engOn = false; B.gear = 0; HB.foulT = 22; HB.stats.fouled++;
      toast('Engine stalled: the prop picked up a neighbour\'s lazy line! The marinero is diving to clear it', 5000);
      if (sfx.ctx && opt.sound) sfx.thump(); return;
    }
  }
}
function dockPhysics(dt) {
  hbInput(dt);
  const lx = B.x - O.x, lz = B.z - O.z;
  const tws = wind.base * gustNoise(lx, lz), a = wind.from * D2R; // the harbour wind: gusts and lulls, no island shadow
  wind.tws = tws; wind.vx = -Math.sin(a) * tws; wind.vz = Math.cos(a) * tws;
  const n = 2, h = dt / n;
  for (let i = 0; i < n; i++) { hbStep(h); dockStep(B, wind, h, HB.ext, depthAt); }
  hbCrew(dt); hbFoul(dt);
  if (B.clunk) { B.clunk = 0; if (sfx.ctx && opt.sound && sfx.clunk) sfx.clunk(); }
  { const tw = seaTarget(), tau = seaFast > 0 ? 20 : 420; Hs += (tw - Hs) * Math.min(1, dt / tau); Hsw += (0 - Hsw) * Math.min(1, dt / 15); if (seaFast > 0) seaFast -= dt; }
  simT += dt;
}

// ---- visuals each frame
const _hbV = new THREE.Vector3(), _hbV2 = new THREE.Vector3();
function dockVisuals(dtR) {
  if (!HB.on) return;
  for (const nb of HB.nbs) {
    const [x, z] = [nb.bx + nb.ox * HB.e[0] + nb.oz * HB.e[1], nb.bz + nb.ox * HB.n[0] + nb.oz * HB.n[1]];
    nb.bob += dtR; const [wx, wz] = hbW(x, z);
    nb.mesh.position.set(x, waveH(wx - O.x, wz - O.z) * 0.8 - 0.04 + 0.015 * Math.sin(nb.bob * 1.3), z);
    nb.mesh.rotation.set(0.006 * Math.sin(nb.bob * 0.9), Math.PI - nb.psi, 0.012 * Math.sin(nb.bob * 1.1 + 1), 'YXZ');
  }
  // ropes
  boat.updateMatrixWorld(true);
  const rope = (k, pts) => { const R = HB.ropes[k]; for (let i = 0; i < R.segs.length; i++) { const m = R.segs[i]; if (!pts || i >= pts.length - 1) { m.visible = false; continue; } m.visible = true; setRod(m, pts[i], pts[i + 1], 0.012); } };
  const cat = (a, b, sag, n = 9) => { const out = []; for (let i = 0; i <= n - 1; i++) { const t = i / (n - 1); out.push(new THREE.Vector3(lerp(a.x, b.x, t), lerp(a.y, b.y, t) - sag * 4 * t * (1 - t), lerp(a.z, b.z, t))); } return out; };
  const bodyPt = (a, b, y) => _hbV.set(b, y, -a).applyMatrix4(boat.matrixWorld).clone();
  for (let i = 0; i < 2; i++) {
    const ln = HB.lines[i];
    if (!ln) { rope(i, null); continue; }
    const c = bodyPt(ln.a, ln.b, ln.cy), r = new THREE.Vector3(ln.x - O.x, ln.y, ln.z - O.z), d = c.distanceTo(r);
    rope(i, cat(c, r, Math.max(0.03, Math.sqrt(Math.max(0, ln.L * ln.L - d * d)) * 0.35)));
  }
  if (HB.lazy) {
    const lz = HB.lazy, bow = bodyPt(lz.a, lz.b, lz.cy), [rx, rz] = hbW(HB.berthX, -0.3), ring = new THREE.Vector3(rx - O.x, 1.3, rz - O.z);
    if (!lz.on) { const t = Math.min(1, lz.t / 9), side = bodyPt(lerp(-(BT.hull.z0 + BT.hull.loa), lz.a, t), -BT.hull.halfBeam(0.5) - 0.1, BT.hull.sheer(0.5) + 0.6); rope(2, cat(ring, side, 0.4, 5).concat(cat(side, bow, 0.05, 5).slice(1))); }
    else { const [ax, az] = [lz.x - O.x, lz.z - O.z], dir = _hbV2.set(ax - bow.x, 0, az - bow.z).normalize(), wet = bow.clone().addScaledVector(dir, 2.6 + Math.max(0, lz.L - lz.d) * 0.5); wet.y = -0.3; const deep = new THREE.Vector3(ax, -6.5, az); rope(2, cat(bow, wet, 0.1, 5).concat(cat(wet, deep, 0, 5).slice(1))); }
  } else { // the lazy line lies from its ring down into the water
    const [rx, rz] = hbW(HB.berthX, -0.3), [wx, wz] = hbW(HB.berthX, 1.2), [dx, dz] = hbW(HB.berthX, 3.5);
    rope(2, [new THREE.Vector3(rx - O.x, 1.3, rz - O.z), new THREE.Vector3(wx - O.x, 0.2, wz - O.z), new THREE.Vector3(wx - O.x, -0.6, wz - O.z), new THREE.Vector3(dx - O.x, -3.5, dz - O.z)]);
  }
  // wheel turns 1.5 times each way; throttle levers; engine panel
  for (const w of BT.wheels) w.rotation.z = -B.rudder / 0.6 * 3 * Math.PI;
  for (const lv of BT.levers || []) lv.rotation.x = -B.thr * 0.6;
  HB.engT = (HB.engT || 0) + dtR; if (HB.engT > 0.25) { HB.engT = 0; for (const t of BT.engTex || []) engineRedraw(t, B.rpm); }
  // the marinero turns to watch you
  if (HB.marinero) { const [mx, mz] = hbL(B.x, B.z); HB.marinero.rotation.y = Math.atan2(mx - HB.marinero.position.x, mz - HB.marinero.position.z); }
  // helm view: look aft when going astern (unless you have looked around in the last few seconds)
  if (opt.view === 'helm' && HB.lookAft && performance.now() - HB.lookT > 4000) {
    const want = B.thr < -0.05 || B.u < -0.25 ? Math.PI * 0.94 * (cam.hy < 0 ? -1 : 1) : (B.thr > 0.05 && B.u > 0.2 ? 0 : null);
    if (want !== null) cam.hy += (want - cam.hy) * Math.min(1, dtR * 1.4);
  }
  if (HB.squeak > 0.05 && sfx.squeak && opt.sound && Math.random() < dtR * 6) sfx.squeak(HB.squeak);
  HB.squeak *= Math.exp(-dtR * 4);
}
function dockWakeBoat() { // the wake and its foam: going ahead as usual, plus churn from the propeller when it works hard
  const w = HB.wakeB || (HB.wakeB = {}); w.heading = B.heading; w.u = Math.max(B.u, Math.min(1.1, Math.abs(B.wash) * 0.18 * (B.gear !== 0 ? 1 : 0))); return w;
}
function dockCamTop(dtR, lx, lz) { // overhead: high above, quay at the top of the screen
  const hgt = Math.max(18, Math.min(120, cam.dist * 1.6));
  camera.position.set(lx + HB.n[0] * 4, hgt, lz + HB.n[1] * 4); camera.up.set(-HB.n[0], 0, -HB.n[1]); camera.lookAt(lx, 0, lz); camera.up.set(0, 1, 0);
}

// ---- HUD: lever, wheel, info, hints
function dockHint() {
  const [shx, shz] = hbSternDist(), S = HB.stats;
  if (HB.foulT > 0) return `Prop fouled. Diver at work… ${Math.ceil(HB.foulT)} s`;
  if (B.aground) return 'Aground! Back off gently';
  if (HB.phase === 'made') return 'Made fast. Enjoy the evening on the riva';
  if (HB.lazy && !HB.lazy.on) return 'Crew walking the lazy line to the bow… keep her steady';
  if (HB.lazy && HB.lazy.on) return HB.lazy.T > 700 ? 'Lazy line tight. Ease to neutral and let her settle' : 'Tightening the lazy line: a touch astern holds her on the stern lines';
  if (HB.lines.length) return 'Stern lines on. Hold her with a little astern while the crew works';
  if (HB.reach) return HB.autoLines ? 'In reach: slow right down and the crew throws the lines' : 'In reach: press 1 (Lines) to get the stern lines ashore';
  const d = Math.hypot(shx - HB.berthX, shz);
  if (d > 30) return 'Your berth is the free slot by the marinero. Line up and back in';
  if (B.u < -0.05) return `Stern ${Math.max(0, shz).toFixed(1)} m off the quay, ${(shx - HB.berthX).toFixed(1)} m ${shx - HB.berthX > 0 ? 'off to port' : 'off to starboard'} of the slot`;
  return 'Turn her stern to the slot, then astern: prop walk pulls the stern to port';
}
function dockHud() {
  const g = B.gear > 0 ? 'Ahead' : B.gear < 0 ? 'Astern' : 'Neutral';
  $('dkGear').textContent = B.engOn ? g : 'Stalled'; $('dkRpm').textContent = `${Math.round(B.rpm / 10) * 10} rpm`;
  $('dkRud').textContent = `${Math.abs(Math.round(B.rudder * R2D))}° ${B.rudder > 0.01 ? 'stbd' : B.rudder < -0.01 ? 'port' : ''}`;
  $('dkRudB').style.left = `${50 + B.rudder / 0.6 * 50}%`;
  const [, shz] = hbSternDist(); $('dkDist').textContent = `${Math.max(0, shz).toFixed(1)} m`;
  $('dkLevK').style.top = `${50 - B.thr * 42}%`; $('dkLev').classList.toggle('ahead', B.thr > 0.06); $('dkLev').classList.toggle('astern', B.thr < -0.06);
  for (const id of ['dkBtL', 'dkBtR']) $(id).hidden = !HB.thruster;
  $('dkLines').hidden = HB.autoLines || HB.lines.length > 0; $('dkLazy').hidden = HB.autoLines || !HB.lines.length || !!HB.lazy;
  $('dkCast').hidden = HB.phase !== 'made' && HB.phase !== 'free';
  drawWheel();
}
function drawWheel() {
  const c = $('dkWheel'), g = c.getContext('2d'), W = c.width, cx = W / 2, R = W * 0.4, a = B.rudder / 0.6 * 3 * Math.PI;
  g.clearRect(0, 0, W, W);
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = W * 0.06; g.beginPath(); g.arc(cx, cx, R, 0, 7); g.stroke();
  g.lineWidth = W * 0.03; for (let k = 0; k < 6; k++) { const b = a + k / 6 * Math.PI * 2; g.strokeStyle = k === 0 ? '#ff8a4c' : 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(cx, cx); g.lineTo(cx + Math.sin(b) * R, cx - Math.cos(b) * R); g.stroke(); }
  g.fillStyle = '#ff8a4c'; g.beginPath(); g.arc(cx + Math.sin(a) * R, cx - Math.cos(a) * R, W * 0.045, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(cx, cx, W * 0.07, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.moveTo(cx, W * 0.02); g.lineTo(cx - W * 0.03, W * 0.07); g.lineTo(cx + W * 0.03, W * 0.07); g.fill(); // midships mark
}
function hbUiInit() {
  // lever: drag up for ahead, down for astern; snaps into neutral
  const lev = $('dkLev'); let lp = null;
  const setFromY = y => { const r = lev.getBoundingClientRect(); let t = (r.top + r.height / 2 - y) / (r.height * 0.42); t = Math.max(-1, Math.min(1, t)); if (Math.abs(t) < 0.07) t = 0; if ((B.thr === 0) !== (t === 0) || Math.sign(B.thr) * Math.sign(t) < 0) hbDetent(); B.thr = Math.abs(t) > 0 && Math.abs(t) < 0.1 ? Math.sign(t) * 0.1 : t; };
  lev.addEventListener('pointerdown', e => { e.preventDefault(); lev.setPointerCapture(e.pointerId); lp = e.pointerId; HB.leverDrag = true; setFromY(e.clientY); lastInput = performance.now(); });
  lev.addEventListener('pointermove', e => { if (lp === e.pointerId) setFromY(e.clientY); });
  const lu = () => { lp = null; HB.leverDrag = false; }; lev.addEventListener('pointerup', lu); lev.addEventListener('pointercancel', lu);
  // wheel: drag round it (1:1), flick to spin it on, double-tap to centre
  const wh = $('dkWheel'); let wp = null, wa = 0, wt = 0, lastTap = 0, moved = 0;
  const ang = e => { const r = wh.getBoundingClientRect(); return Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))); };
  wh.addEventListener('pointerdown', e => { e.preventDefault(); wh.setPointerCapture(e.pointerId); wp = e.pointerId; wa = ang(e); wt = performance.now(); moved = 0; HB.wheelV = 0; HB.centre = false; lastInput = performance.now();
    if (performance.now() - lastTap < 320) { HB.centre = true; lastTap = 0; } else lastTap = performance.now(); });
  wh.addEventListener('pointermove', e => { if (wp !== e.pointerId) return; const a = ang(e); let d = a - wa; d = Math.atan2(Math.sin(d), Math.cos(d)); wa = a; moved += Math.abs(d);
    const now = performance.now(), dr = d / (3 * Math.PI) * 0.6; HB.wheel = Math.max(-0.6, Math.min(0.6, HB.wheel + dr)); HB.wheelV = lerp(HB.wheelV, dr / Math.max(0.008, (now - wt) / 1000), 0.5); wt = now; });
  const wu = e => { if (wp !== e.pointerId) return; wp = null; if (performance.now() - wt > 80 || moved < 0.2) HB.wheelV = 0; }; wh.addEventListener('pointerup', wu); wh.addEventListener('pointercancel', wu);
  for (const [id, s] of [['dkBtL', -1], ['dkBtR', 1]]) { const el = $(id), off = () => { HB.btHold = 0; el.classList.remove('down'); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); HB.btHold = s; el.classList.add('down'); }); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('contextmenu', e => e.preventDefault()); }
  $('dkLines').onclick = () => hbLinesKey(); $('dkLazy').onclick = () => hbLazyKey(); $('dkCast').onclick = hbCastOff;
  $('dkNeutral').onclick = () => { hbDetent(); B.thr = 0; };
  // harbour panel
  $('bHb').onclick = toggleHarbour; $('hbClose').onclick = toggleHarbour;
  document.querySelectorAll('#hbDiff button').forEach(b => b.onclick = () => { HB.diff = b.dataset.d; hbSave(); syncHarbour(); hbStart(); toast(`${HB_DIFF_NAME[HB.diff]} berth: ${(HB.slotW - hbMyBeam()).toFixed(1)} m more than your beam`); });
  document.querySelectorAll('#hbWind button').forEach(b => b.onclick = () => { HB.preset = b.dataset.w; hbSave(); hbApplyPreset(); syncHarbour(); toast(`${HB_PRESETS[HB.preset].name}: ${HB_PRESETS[HB.preset].note}`, 4200); });
  $('hbThr').onclick = () => { HB.thruster = !HB.thruster; hbSave(); syncHarbour(); };
  $('hbAuto').onclick = () => { HB.autoLines = !HB.autoLines; hbSave(); syncHarbour(); };
  $('hbAft').onclick = () => { HB.lookAft = !HB.lookAft; hbSave(); syncHarbour(); };
  $('hbRestart').onclick = () => { hbStart(); toggleHarbour(); toast('Back out in the harbour. Your slot is by the marinero'); };
  $('hbNew').onclick = () => { HB.seed++; hbStart(); toggleHarbour(); toast('New neighbours, same slot'); };
  $('hrAgain').onclick = () => { hbStart(); }; $('hrNew').onclick = () => { HB.seed++; hbStart(); }; $('hrStay').onclick = () => { hbHideResult(); HB.phase = 'made'; };
}
function hbLinesKey() {
  if (HB.lines.length) return;
  if (!HB.reach) { toast('Too far for the lines: get the stern within about 2.5 m of the quay, in the slot', 2800); return; }
  hbThrowLines();
}
function hbLazyKey() { if (!HB.lines.length) { toast('Stern lines first'); return; } hbPickLazy(); }
function hbCastOff() {
  HB.lines.length = 0; HB.lazy = null; HB.phase = 'approach'; HB.doneT = 0; HB.stats = { t0: simT, bumps: 0, bumpMax: 0, quayBumps: 0, fenderMax: 0, fouled: 0, hard: 0 };
  toast('Lines off. The lazy line sinks back to the bottom: motor straight out');
}
function toggleHarbour() { const p = $('hbP'); p.hidden = !p.hidden; if (!p.hidden) { $('wx').hidden = true; $('look').hidden = true; syncHarbour(); } }
function syncHarbour() {
  document.querySelectorAll('#hbDiff button').forEach(b => b.classList.toggle('on', b.dataset.d === HB.diff));
  document.querySelectorAll('#hbWind button').forEach(b => b.classList.toggle('on', b.dataset.w === HB.preset));
  $('hbThr').classList.toggle('on', HB.thruster); $('hbAuto').classList.toggle('on', HB.autoLines); $('hbAft').classList.toggle('on', HB.lookAft);
  const p = HB_PRESETS[HB.preset]; $('hbNote').textContent = `${p.note} ${p.kn} kn. Fine-tune it in Weather (X).`;
  $('hbGapNote').textContent = `Slot: your beam + ${HB_GAP[HB.diff].toFixed(1)} m. Fenders take about 0.9 m of that.`;
}
function hbSave() { try { localStorage.setItem('openwater.harbour', JSON.stringify({ diff: HB.diff, preset: HB.preset, thruster: HB.thruster, autoLines: HB.autoLines, lookAft: HB.lookAft, seed: HB.seed })); } catch (e) { } }
function hbLoad() { try { const o = JSON.parse(localStorage.getItem('openwater.harbour') || 'null'); if (o) Object.assign(HB, o); } catch (e) { } }

// ---- result card
function hbResult() {
  const S = HB.stats, t = simT - S.t0, [shx, shz] = hbSternDist(), ang = Math.abs(angDiff(B.heading, HB.hdg)), off = Math.abs(shx - HB.berthX);
  let score = 100 - S.bumps * 12 - S.bumpMax * 40 - Math.max(0, S.fenderMax - 1800) / 70 - S.fouled * 20 - Math.max(0, ang - 3) * 2 - Math.max(0, Math.abs(shz - 1.1) - 0.4) * 12 - Math.max(0, t - 240) / 12 - S.hard / 4;
  const v = score > 88 ? 'The neighbours didn\'t even look up from their coffee.' : score > 72 ? 'Tidy work. The marinero gives you a nod.' : score > 52 ? 'A bit of fender work, but she\'s in.' : score > 30 ? 'Lively. The neighbours are checking their gelcoat.' : 'She\'s in, and the whole riva will be talking about it.';
  const fm = S.fenderMax, fs = fm < 400 ? 'barely touched' : fm < 1500 ? 'gentle' : fm < 3000 ? 'firm' : 'hard squeeze';
  $('hrVerdict').textContent = v;
  $('hrStats').innerHTML = [
    ['Time', `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`],
    ['Fenders', fm < 50 ? 'not needed' : `${fs} (${(fm / 1000).toFixed(1)} kN)`],
    ['Bumps', S.bumps ? `${S.bumps}${S.quayBumps ? `, ${S.quayBumps} on the quay` : ''}` : 'none'],
    ['Stern off the quay', `${shz.toFixed(1)} m`], ['Square to the quay', `${ang.toFixed(0)}° off`],
    ['Lazy lines fouled', S.fouled ? String(S.fouled) : 'none'], ['Wind', `${Math.round(wind.base * kn)} kn ${compass(wind.from)}`],
  ].map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('');
  $('hbR').hidden = false; if (sfx.ctx && opt.sound && sfx.chime) sfx.chime();
}
function hbHideResult() { const r = $('hbR'); if (r) r.hidden = true; }

// ---- entering / leaving the mode (called from begin / openMaps)
function dockBegin() {
  HB.on = true; hbLoad(); if (BOAT_ID === 'garcia' && localStorage.getItem('openwater.harbour') === null) HB.thruster = true;
  hbApplyPreset(); hbStart(); dockDress(true);
  HB.prevView = opt.view; opt.view = 'helm'; camera.near = 0.05; camera.updateProjectionMatrix(); cam.hy = 0; cam.hp = -0.2; HB.lookT = -1e9;
  document.body.classList.add('dock'); syncHarbour();
}
function dockEnd() { HB.on = false; if (opt.view === 'top' || HB.prevView) { opt.view = HB.prevView === 'helm' ? 'helm' : 'chase'; camera.near = opt.view === 'helm' ? 0.05 : 0.3; camera.updateProjectionMatrix(); HB.prevView = null; } dockDress(false); hbHideResult(); $('hbP').hidden = true; document.body.classList.remove('dock'); for (const r of HB.ropes) for (const m of r.segs) m.visible = false; }
