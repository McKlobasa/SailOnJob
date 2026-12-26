// ---------- boat 6: windsurfer. A 2.45 m freeride board, a rig that tilts on its mast foot, and a rider.
// The rider is ONE closed skin over a skeleton, never a set of separate limbs: the body is modelled as a smooth union of
// tapered capsules (figSDF), turned into a mesh once (riderGeo, surface nets) and bent by the skeleton on the GPU.
// Every frame surfPose works out where the feet stand on the deck and the hands hold the boom or mast, moves the trunk so
// that all four are within reach, then bends arms and legs to them (two-bone IK), so hands and feet stay where they grip.
const FIG = { ank: 0.085, shin: 0.42, thigh: 0.43, up: 0.285, fore: 0.255, spine: 0.47, hipX: 0.095, hipY: -0.045, shX: 0.185, grip: 0.082, gripIn: 0.024 };
const FIG_BIND = (() => { // joints of the modelling pose: standing, arms out 42° from the body, facing −z
  const P = V(0, 0.98, 0), C = V(0, 1.45, 0), J = { P, C, limbs: [] };
  for (const s of [1, -1]) { // right, left
    const hip = V(s * FIG.hipX, P.y + FIG.hipY, 0), ld = V(s * 0.09, -1, 0).normalize(), knee = hip.clone().addScaledVector(ld, FIG.thigh), ank = knee.clone().addScaledVector(ld, FIG.shin);
    const sh = V(s * FIG.shX, C.y, 0), ad = V(s * Math.sin(0.73), -Math.cos(0.73), 0), el = sh.clone().addScaledVector(ad, FIG.up), wr = el.clone().addScaledVector(ad, FIG.fore);
    J.limbs.push({ s, hip, knee, ank, sh, el, wr, ad, ld });
  }
  return J;
})();
// bones: 0 pelvis, 1 abdomen, 2 chest, 3 head, then per side (right, left): upper arm, forearm, hand, thigh, shin, foot
const figBasis = (() => { const m = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
  return (Y, Zh, q) => { y.copy(Y).normalize(); z.copy(Zh).addScaledVector(y, -Zh.dot(y)); if (z.lengthSq() < 1e-8) z.set(y.y, y.z, y.x).cross(y); z.normalize(); x.crossVectors(y, z); return q.setFromRotationMatrix(m.makeBasis(x, y, z)); }; })();
function figPrims() { // [ax,ay,az, bx,by,bz, ra, rb, blend, x-scale, z-scale] tapered capsules, optionally flattened about their axis point a
  const L = [], c = (a, b, ra, rb, k = 0.03, sx = 1, sz = 1) => L.push([a.x, a.y, a.z, b.x, b.y, b.z, ra, rb, k, sx, sz]);
  const at = (a, b, t, dx = 0, dy = 0, dz = 0) => a.clone().lerp(b, t).add(V(dx, dy, dz));
  // trunk
  c(V(0, 1.36, 0.0), V(0, 1.22, 0), 0.118, 0.106, 0.07, 1.44, 1.0); c(V(0, 1.22, 0), V(0, 1.04, 0), 0.1, 0.094, 0.09, 1.3, 0.98); c(V(0, 0.995, 0.008), V(0, 0.93, 0.008), 0.102, 0.09, 0.08, 1.46, 1.05);
  c(V(0, 1.47, 0.02), V(0, 1.56, 0.004), 0.058, 0.054, 0.04); // neck
  c(V(0, 1.685, 0.004), V(0, 1.665, -0.012), 0.092, 0.088, 0.03, 0.84, 1.04); c(V(0, 1.625, -0.03), V(0, 1.605, -0.05), 0.062, 0.043, 0.03, 0.94, 1); // skull, jaw
  c(V(0, 1.672, -0.096), V(0, 1.648, -0.107), 0.008, 0.011, 0.018); // nose
  for (const B of FIG_BIND.limbs) {
    const s = B.s, W = B.wr, d = B.ad, pin = V(-s * Math.cos(0.73), -Math.sin(0.73), 0); // palm side (towards the body)
    c(V(s * 0.08, 1.35, -0.058), V(s * 0.12, 1.36, -0.04), 0.06, 0.048, 0.04); c(V(s * 0.105, 1.35, 0.035), V(s * 0.075, 1.12, 0.02), 0.072, 0.062, 0.07); // chest, back
    c(V(s * 0.03, 1.53, 0.022), V(s * 0.145, 1.462, 0.01), 0.046, 0.05, 0.04); c(V(s * 0.068, 0.9, 0.05), V(s * 0.075, 0.87, 0.045), 0.088, 0.08, 0.04); // shoulder line, seat
    c(V(s * 0.078, 1.668, 0.004), V(s * 0.079, 1.65, 0.0), 0.014, 0.011, 0.01); // ear
    c(at(B.sh, B.el, 0.03), at(B.sh, B.el, 0.2), 0.058, 0.051, 0.06); c(B.sh, B.el, 0.048, 0.038, 0.05); c(at(B.sh, B.el, 0.45, 0, 0, -0.01), at(B.sh, B.el, 0.65, 0, 0, -0.008), 0.044, 0.04, 0.045);
    c(B.el, W, 0.038, 0.026, 0.045); c(at(B.el, W, 0.12), at(B.el, W, 0.4), 0.042, 0.037, 0.045);
    // hand closed round a tube: the palm behind it, four fingers curling round, the thumb the other way
    const G = W.clone().addScaledVector(d, FIG.grip).addScaledVector(pin, FIG.gripIn), hp = (a, r, z) => G.clone().addScaledVector(d, Math.cos(a) * r).addScaledVector(pin, -Math.sin(a) * r).add(V(0, 0, z));
    c(W, W.clone().addScaledVector(d, 0.03), 0.027, 0.024, 0.02, 1, 1.2);
    for (const z of [-0.027, -0.009, 0.009, 0.027]) { // a: angle round the tube from "away from the wrist", over the back of the hand
      c(W.clone().addScaledVector(d, 0.02).add(V(0, 0, z * 0.7)), hp(1.35, 0.03, z), 0.0165, 0.0135, 0.012);
      c(hp(1.35, 0.03, z), hp(0.35, 0.031, z), 0.0135, 0.012, 0.01); c(hp(0.35, 0.031, z), hp(-0.7, 0.029, z), 0.012, 0.0112, 0.008); c(hp(-0.7, 0.029, z), hp(-1.6, 0.028, z), 0.0112, 0.0095, 0.006);
    }
    c(W.clone().addScaledVector(d, 0.03).addScaledVector(pin, 0.006).add(V(0, 0, -0.022)), hp(-2.6, 0.032, -0.046), 0.016, 0.0125, 0.012); c(hp(-2.6, 0.032, -0.046), hp(-1.3, 0.031, -0.04), 0.0125, 0.0105, 0.008);
    // leg
    c(at(B.hip, B.knee, -0.04), at(B.hip, B.knee, 0.55), 0.083, 0.069, 0.07); c(at(B.hip, B.knee, 0.4), B.knee, 0.07, 0.05, 0.06); c(at(B.hip, B.knee, 0.3, 0, 0, -0.022), at(B.hip, B.knee, 0.75, 0, 0, -0.016), 0.064, 0.05, 0.05);
    c(at(B.knee, B.ank, 0, 0, 0, -0.012), at(B.knee, B.ank, 0.1, 0, 0, -0.01), 0.046, 0.043, 0.05); c(B.knee, B.ank, 0.045, 0.034, 0.05); c(at(B.knee, B.ank, 0.18, 0, 0, 0.022), at(B.knee, B.ank, 0.48, 0, 0, 0.016), 0.047, 0.037, 0.05);
    // foot in a thin boot
    const A = B.ank; c(V(A.x, A.y + 0.01, 0.002), V(A.x, 0.045, 0.022), 0.038, 0.038, 0.02); c(V(A.x, 0.034, 0.045), V(A.x, 0.03, 0.0), 0.034, 0.032, 0.02);
    for (const e of [-1, 1]) c(V(A.x + e * 0.008, 0.036, 0.02), V(A.x + e * 0.021, 0.027, -0.125), 0.032, 0.026, 0.02); c(V(A.x, 0.07, -0.01), V(A.x, 0.034, -0.1), 0.034, 0.026, 0.03);
    c(V(A.x - s * 0.018, 0.023, -0.13), V(A.x - s * 0.014, 0.02, -0.165), 0.024, 0.019, 0.035); c(V(A.x + s * 0.012, 0.021, -0.125), V(A.x + s * 0.01, 0.019, -0.152), 0.023, 0.019, 0.035);
  }
  return L;
}
function primD(q, x, y, z) {
  x = q[0] + (x - q[0]) / q[9]; z = q[2] + (z - q[2]) / q[10];
  const bx = q[3] - q[0], by = q[4] - q[1], bz = q[5] - q[2], px = x - q[0], py = y - q[1], pz = z - q[2];
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9))), dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
  return (Math.sqrt(dx * dx + dy * dy + dz * dz) - (q[6] + (q[7] - q[6]) * t)) * Math.min(1, q[9], q[10]);
}
function figSDF(L, x, y, z) {
  let d = 1; for (const q of L) { const e = primD(q, x, y, z), k = q[8], h = k - Math.abs(d - e); d = Math.min(d, e) - (h > 0 ? h * h / (4 * k) : 0); }
  return Math.max(d, 0.002 - y); // flat soles
}
let riderCache = null;
function riderGeo() {
  if (riderCache) return riderCache;
  const h = LOWQ ? 0.0125 : 0.009, BK = 8, L = figPrims(), x0 = -0.72, y0 = -0.03, z0 = -0.24, nb = [Math.ceil(1.44 / h / BK), Math.ceil(1.86 / h / BK), Math.ceil(0.44 / h / BK)], N = nb.map(n => n * BK + 1);
  const F = new Float32Array(N[0] * N[1] * N[2]).fill(1), id = (i, j, k) => i + N[0] * (j + N[1] * k), blocks = [], R = h * BK * 0.87;
  for (let a = 0; a < nb[0]; a++) for (let b = 0; b < nb[1]; b++) for (let c = 0; c < nb[2]; c++) { // only the blocks the skin passes through
    const cx = x0 + (a + 0.5) * BK * h, cy = y0 + (b + 0.5) * BK * h, cz = z0 + (c + 0.5) * BK * h, d = figSDF(L, cx, cy, cz);
    if (d > R * 1.5 + 0.02) continue;
    const near = L.filter(q => primD(q, cx, cy, cz) < Math.max(d, 0) + R * 2.6 + 0.07); blocks.push([a, b, c]);
    for (let k = 0; k <= BK; k++) for (let j = 0; j <= BK; j++) for (let i = 0; i <= BK; i++) { const u = id(a * BK + i, b * BK + j, c * BK + k); if (F[u] === 1) F[u] = figSDF(near, x0 + (a * BK + i) * h, y0 + (b * BK + j) * h, z0 + (c * BK + k) * h); }
  }
  // surface nets: one vertex per cell the surface crosses, one quad per crossed edge
  const vid = new Map(), pos = [], nor = [], idx = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g = new Array(8);
  const sd = (x, y, z) => figSDF(L, x, y, z);
  for (const [a, b, c] of blocks) for (let k = c * BK; k < c * BK + BK; k++) for (let j = b * BK; j < b * BK + BK; j++) for (let i = a * BK; i < a * BK + BK; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { g[q] = F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (g[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, n = 0; for (const [p, q] of E) { if ((g[p] < 0) === (g[q] < 0)) continue; const t = g[p] / (g[p] - g[q]); X += lerp(p & 1, q & 1, t); Y += lerp(p >> 1 & 1, q >> 1 & 1, t); Z += lerp(p >> 2, q >> 2, t); n++; }
    let x = x0 + (i + X / n) * h, y = y0 + (j + Y / n) * h, z = z0 + (k + Z / n) * h; const e = 0.003;
    let nx = sd(x + e, y, z) - sd(x - e, y, z), ny = sd(x, y + e, z) - sd(x, y - e, z), nz = sd(x, y, z + e) - sd(x, y, z - e); const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const d = sd(x, y, z); if (Math.abs(d) < h) { x -= nx * d; y -= ny * d; z -= nz * d; }
    vid.set(id(i, j, k), pos.length / 3); pos.push(x, y, z); nor.push(nx, ny, nz);
  }
  const st = [1, N[0], N[0] * N[1]];
  for (const u of vid.keys()) for (let ax = 0; ax < 3; ax++) { const f0 = F[u] < 0, f1 = F[u + st[ax]] < 0; if (f0 === f1) continue;
    const s1 = st[(ax + 1) % 3], s2 = st[(ax + 2) % 3], A = vid.get(u), B = vid.get(u - s1), C = vid.get(u - s1 - s2), D = vid.get(u - s2);
    if (B === undefined || C === undefined || D === undefined) continue;
    if (f0) idx.push(A, B, C, A, C, D); else idx.push(A, C, B, A, D, C); }
  // skin weights: by distance to each bone relative to its thickness; a limb never pulls on the other side of the body
  const J = FIG_BIND, seg = [[V(-0.05, 0.94, 0), V(0.05, 0.94, 0), 0.12, 0], [V(0, 1.05, 0), V(0, 1.13, 0), 0.115, 0], [V(-0.06, 1.3, 0), V(0.06, 1.3, 0), 0.13, 0], [V(0, 1.6, 0), V(0, 1.7, 0), 0.085, 0]];
  for (const B of J.limbs) { const m = (a, b, t) => a.clone().lerp(b, t); seg.push([m(B.sh, B.el, 0.16), m(B.sh, B.el, 0.88), 0.047, B.s], [m(B.el, B.wr, 0.12), m(B.el, B.wr, 0.86), 0.04, B.s], [m(B.wr, B.wr.clone().addScaledVector(B.ad, 0.1), 0.25), B.wr.clone().addScaledVector(B.ad, 0.1), 0.036, B.s],
    [m(B.hip, B.knee, 0.18), m(B.hip, B.knee, 0.9), 0.075, B.s], [m(B.knee, B.ank, 0.1), m(B.knee, B.ank, 0.88), 0.05, B.s], [V(B.ank.x, 0.045, 0.02), V(B.ank.x, 0.03, -0.12), 0.04, B.s]); }
  const nv = pos.length / 3, si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), p = new THREE.Vector3(), cl = new THREE.Vector3(), ln = new THREE.Line3();
  for (let i = 0; i < nv; i++) {
    p.fromArray(pos, i * 3); const w = seg.map(([a, b, r, s], bi) => { ln.set(a, b).closestPointToPoint(p, true, cl); const f = s ? Math.max(0, Math.min(1, (p.x * s + 0.012) / 0.024)) : 1; return [bi, f * Math.pow(r / Math.max(0.004, cl.distanceTo(p)), 7)]; }).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const t = w.reduce((a, b) => a + b[1], 0); w.forEach(([b, v], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = v / t; });
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); G.setIndex(idx);
  return riderCache = G;
}
function makeRider(mat) {
  const g = new THREE.Group(), bones = Array.from({ length: 16 }, () => { const b = new THREE.Bone(); g.add(b); return b; }), J = FIG_BIND, F = V(0, 0, 1), UP = V(0, 1, 0);
  const put = (i, p, y, z) => { bones[i].position.copy(p); figBasis(y, z, bones[i].quaternion); };
  put(0, J.P, UP, F); put(1, J.P.clone().lerp(J.C, 0.22), UP, F); put(2, J.C, UP, F); put(3, V(0, J.C.y + 0.07, 0), UP, F);
  J.limbs.forEach((B, k) => { const o = 4 + k * 6, a = B.ad.clone().negate(), l = B.ld.clone().negate(); put(o, B.sh, a, F); put(o + 1, B.el, a, F); put(o + 2, B.wr, a, F); put(o + 3, B.hip, l, F); put(o + 4, B.knee, l, F); put(o + 5, B.ank, UP, F); });
  g.updateMatrixWorld(true);
  const m = new THREE.SkinnedMesh(riderGeo().clone(), mat); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; g.add(m); m.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  return { g, m, bones };
}

BUILDERS.surf = () => {
  const sm = smooth, UP = V(0, 1, 0), v3 = () => new THREE.Vector3();
  const LOA = 2.45, Z0 = -1.35, MZ = -0.18; // bow, mast foot
  const H = { z0: Z0, loa: LOA,
    halfBeam: t => 0.345 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * Math.pow(t, 0.8) * 0.86)), 0.62) * (t < 0.05 ? Math.sqrt(Math.max(0, t) / 0.05) * 0.999 + 0.001 : 1),
    sheer: t => 0.075 + 0.17 * Math.pow(Math.max(0, 1 - t / 0.5), 2.2), keelY: t => 0.075 - 0.115 * Math.min(1, 0.25 + t * 2.2) * (t > 0.6 ? 1 - 0.3 * (t - 0.6) / 0.4 : 1) + 0.165 * Math.pow(Math.max(0, 1 - t / 0.5), 2.2) };
  H.pt = (t, s) => { const ph = s * Math.PI / 2, hb = H.halfBeam(t), fb = H.sheer(t), yk = H.keelY(t); return [hb * Math.pow(Math.sin(ph), 0.42), fb - (fb - yk) * Math.pow(Math.cos(ph), 0.62)]; };
  const zOf = t => Z0 + t * LOA, tOf = z => Math.max(0, Math.min(1, (z - Z0) / LOA));
  const deckY = (x, z) => { const t = tOf(z), hb = Math.max(0.01, H.halfBeam(t)), u = Math.min(1, Math.abs(x) / hb); return H.sheer(t) + 0.028 * Math.min(1, hb / 0.2) * (1 - u * u * u * u); };
  // ---- board
  mesh(hullGeometry(H), hullMaterial({ top: [0.86, 0.86, 0.84], cove: [0.75, 0.2, 0.07], coves: [[0.02, 0.034]], boot: null, bootHi: 0, bootLo: -0.2, bottom: [0.8, 0.8, 0.78], rough: 0.25 }));
  { // deck: crowned, painted nose, grippy EVA pads where the rider stands
    const tex = canvasTex(256, 1024, (g, w, h) => {
      g.fillStyle = '#e9e8e2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#d2562a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.2); g.lineTo(w / 2, h * 0.31); g.lineTo(0, h * 0.2); g.fill();
      g.fillStyle = '#17333f'; g.beginPath(); g.moveTo(0, h * 0.22); g.lineTo(w / 2, h * 0.33); g.lineTo(w, h * 0.22); g.lineTo(w, h * 0.25); g.lineTo(w / 2, h * 0.36); g.lineTo(0, h * 0.25); g.fill();
      g.fillStyle = '#23282c'; g.beginPath(); g.roundRect(w * 0.08, h * 0.63, w * 0.84, h * 0.33, 30); g.fill(); g.fillStyle = 'rgba(255,255,255,0.07)'; for (let y = h * 0.64; y < h * 0.95; y += 7) g.fillRect(w * 0.1, y, w * 0.8, 2);
      const r = mulberry(5); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.07})`; g.fillRect(r() * w, h * 0.33 + r() * h * 0.64, 1.5, 1.5); }
      g.save(); g.translate(w / 2, h * 0.17); g.fillStyle = '#f3efe6'; g.font = '600 40px sans-serif'; g.textAlign = 'center'; g.fillText('TERN', 0, 0); g.restore();
    });
    const NZ = 60, NX = 12, pos = [], uv = [], idx = [];
    for (let i = 0; i <= NZ; i++) for (let j = 0; j <= NX; j++) { const t = i / NZ, u = lerp(-1, 1, j / NX), hb = H.halfBeam(t), x = u * hb, z = zOf(t); pos.push(x, deckY(x, z) + (Math.abs(u) > 0.99 ? 0 : 0.001), z); uv.push(0.5 + x / 0.72, 1 - t); }
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NX; j++) { const a = i * (NX + 1) + j, b = a + NX + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, std({ map: tex, roughness: 0.75 }));
  }
  box(0.05, 0.012, 0.3, M.dark, 0, deckY(0, MZ) + 0.003, MZ); // mast track
  const STRAPS = [[0.125, 0.365, 0.65], [-0.125, 0.365, -0.65], [0.1, 0.775, 0.65], [-0.1, 0.775, -0.65]], strapM = std({ color: 0x1b1e21, roughness: 0.9 });
  for (const [x, z, a] of STRAPS) { // arch across the foot: the foot points inboard and a little forward
    const g = new THREE.Group(), pts = []; for (let k = 0; k <= 10; k++) { const p = k / 10 * Math.PI; pts.push(V(0, Math.sin(p) * 0.115 - 0.004, Math.cos(p) * 0.085)); }
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.006, 6); tg.scale(4.2, 1, 1); mesh(tg, strapM, g); g.position.set(x, deckY(x, z), z); g.rotation.y = -a; yacht.add(g);
  }
  { // fin
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.13, 0); s.quadraticCurveTo(0.13, -0.2, 0.19, -0.4); s.quadraticCurveTo(0.12, -0.38, 0.07, -0.24); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(0.005, -0.01, 0.86); mesh(g, M.dark); }

  // ---- rig, in its own frame: mast up +y from the mast foot, boom aft +z
  const rigG = new THREE.Group(); yacht.add(rigG); const FOOT = V(0, deckY(0, MZ) + 0.02, MZ);
  const BH = 1.4, ML = 4.75, BL = 2.02, SZ = [[1, 1], [0.93, 0.87], [0.85, 0.74]]; // boom height, mast, boom length; the three sail sizes
  const bendZ = (y, len) => 0.2 * (y / len) ** 2;
  const boomW = (z, L) => 0.215 * Math.sin(Math.PI * Math.pow(Math.max(0, Math.min(1, z / L)), 0.62));
  const boomPt = (sd, z, L, o) => o.set(sd * boomW(z, L), BH - 0.035 * z, 0.02 + z);
  const carbon = std({ color: 0x16181b, roughness: 0.35, metalness: 0.3 }), grip = std({ color: 0x202327, roughness: 0.95 });
  const mastM = [], boomM = [];
  for (const [kh, kc] of SZ) {
    const len = ML * kh, L = BL * kc, g = new THREE.CylinderGeometry(0.012, 0.024, len, 12, 24); g.translate(0, len / 2, 0); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + bendZ(P.getY(i), len));
    g.computeVertexNormals(); mastM.push(mesh(g, carbon, rigG));
    const bg = new THREE.Group(); rigG.add(bg); boomM.push(bg);
    for (const sd of [1, -1]) { const pts = []; for (let k = 0; k <= 16; k++) pts.push(boomPt(sd, k / 16 * L, L, v3())); const c = new THREE.CatmullRomCurve3(pts); mesh(new THREE.TubeGeometry(c, 40, 0.0145, 8), grip, bg); }
    box(0.075, 0.1, 0.075, M.dark, 0, BH, 0.0, bg); box(0.05, 0.05, 0.08, M.dark, 0, BH - 0.035 * L, 0.02 + L, bg);
    mesh(new THREE.CylinderGeometry(0.035, 0.022, 0.12, 10), M.dark, bg).position.y = 0.03;
    rod([0, BH - 0.06, -0.03], [0, 0.1, -0.03], 0.006, M.ropeR, bg); // uphaul
  }
  const sailM = std({ roughness: 0.32, side: THREE.DoubleSide, transparent: true, map: canvasTex(512, 1024, (g, w, h) => {
    const Y = v => (1 - v) * h; g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(170,195,205,0.08)'; g.fillRect(0, 0, w, h); // clear film
    g.strokeStyle = 'rgba(225,238,243,0.09)'; g.lineWidth = 1; for (let k = -h; k < w; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.moveTo(k + h, 0); g.lineTo(k, h); g.stroke(); }
    const poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([u, v], i) => i ? g.lineTo(u * w, Y(v)) : g.moveTo(u * w, Y(v))); g.fill(); };
    poly('#f0eee8', [0, 0.72], [1, 0.6], [1, 1], [0, 1]); poly('#d2562a', [0, 0.62], [1, 0.48], [1, 0.6], [0, 0.72]); poly('#17333f', [0, 0.585], [1, 0.45], [1, 0.48], [0, 0.62]);
    poly('#17333f', [0, 0], [1, 0], [1, 0.1], [0.75, 0.13], [0.3, 0.06], [0, 0.09]); poly('#d2562a', [0.88, 0], [1, 0], [1, 0.48], [0.94, 0.4]);
    g.fillStyle = '#16191c'; g.fillRect(0, 0, w * 0.075, h); // luff sleeve
    g.fillStyle = '#17333f'; g.save(); g.translate(w * 0.55, Y(0.8)); g.scale(1, 0.55); g.font = '700 88px sans-serif'; g.textAlign = 'center'; g.fillText('TERN', 0, 0); g.restore();
    for (const v of [0.13, 0.24, 0.36, 0.48, 0.61, 0.74, 0.87]) { g.fillStyle = 'rgba(28,32,36,0.92)'; g.fillRect(0, Y(v) - 4, w, 7); g.fillStyle = 'rgba(220,226,230,0.5)'; g.fillRect(0, Y(v) - 2, w, 1.5); }
    g.fillStyle = '#16191c'; g.fillRect(w - 5, 0, 5, h);
  }) });
  sailPatch(sailM);
  const NU = 16, NV = 30, sg = new THREE.PlaneGeometry(1, 1, NU, NV), sail = new THREE.Mesh(sg, sailM); sail.castShadow = true; sail.receiveShadow = true; sail.frustumCulled = false; rigG.add(sail);
  let lee = -1, fillV = 0;
  const shapeSail = (b, t, dt, sd, idle) => {
    const [kh, kc] = SZ[b.reef], h = ML * kh, L = BL * kc, P = sg.attributes.position;
    lee += (-sd - lee) * (1 - Math.exp(-dt * 6)); fillV += ((idle ? 0.12 : sm(1, 9, b.mainAoA)) - fillV) * (1 - Math.exp(-dt * 8));
    const flap = (1 - sm(0.1, 0.8, fillV)) * Math.min(1, b.aws / 5) * (b.fall ? 0.15 : 1), press = Math.min(1, b.aws / 9);
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const v = 1 - j / NV, u = i / NU, yl = 0.15 + v * (h - 0.2), zl = bendZ(yl, h), yc = lerp(BH - 0.035 * L - 0.02, h + 0.02, Math.pow(v, 0.94)), zc = lerp(L, 0.2 + 0.24 * kc, v) + 0.2 * kc * Math.sin(Math.PI * Math.pow(v, 0.85));
      const y = lerp(yl, yc, u) - 0.42 * Math.pow(1 - v, 4) * Math.sin(Math.PI * Math.pow(u, 0.8)), z = lerp(zl, zc, u), chord = zc - zl;
      let x = lee * (0.095 * chord * Math.sin(Math.PI * Math.pow(u, 0.62)) * fillV * (0.6 + 0.4 * press) + 0.16 * v * v * u * fillV * press); // belly, and the head twisting open
      x += flap * Math.sin(u * 6 - t * 17 + v * 4) * 0.055 * u * (0.5 + v);
      P.setXYZ((j * (NU + 1)) + i, x, y, z);
    }
    P.needsUpdate = true; sg.computeVertexNormals();
  };
  // harness lines: a loop under each boom arm; the windward one is taut round the harness hook when the rider hangs in it
  const lineM = std({ color: 0xb8472c, roughness: 0.8 }), lines = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(CYL, lineM); m.castShadow = true; yacht.add(m); return m; }), lineB = [null, null];

  // ---- rider: matt black from head to foot
  const rider = makeRider(std({ color: 0x08090a, roughness: 0.62 })); yacht.add(rider.g);
  const bones = rider.bones, helmEye = V(0, 1.7, 0.2);
  const Q = { psi: 1, th: 0.05, tw: 0, rk: 0.1, r: 0.9, t: -1, st: 0, mode: '', rig: new THREE.Quaternion(), m: v3(), feet: [0, 1].map(() => ({ p: v3(), a: v3(), b: v3(), k: 1, u: v3(), toe: V(0, 0, -1) })), hands: [0, 1].map(() => ({ a: null, b: null, k: 1 })), hook: 0, err: { hand: 0, foot: 0, reach: 0 } };
  const D = v3(), A = v3(), f = v3(), P = v3(), C = v3(), rt = v3(), m = v3(), T1 = v3(), T2 = v3(), T3 = v3(), T4 = v3(), E = v3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), nrm = v3(), pf = v3(), gA = [v3(), v3()], gX = [v3(), v3()], wr = [v3(), v3()], hq = [new THREE.Quaternion(), new THREE.Quaternion()], ank = [v3(), v3()], hip = [v3(), v3()], sho = [v3(), v3()], mid = v3(), jn = v3();
  const side = i => i ? -1 : 1; // limb 0 right, 1 left
  const boomGrip = (st, i, back) => ({ sd: st, z: back ? 0.84 : 0.37, th: (st > 0) === (i === 0) ? 1 : -1 }); // th: thumb toward +z or −z (towards the other hand)
  const mastGrip = y => ({ y });
  const L0 = () => BL * SZ[Q.reef || 0][1];
  const gripAt = (d, o, ax) => { // grip point and thumb direction in the yacht frame
    if (d.y !== undefined) { o.set(0, d.y, bendZ(d.y, ML)); ax.set(0, 1, 0); }
    else { boomPt(d.sd, d.z, L0(), o); boomPt(d.sd, d.z + 0.02, L0(), ax).sub(o).normalize().multiplyScalar(d.th); }
    o.applyQuaternion(Q.rig).add(FOOT); ax.applyQuaternion(Q.rig); };
  const setGrip = (i, d, snap) => { const h = Q.hands[i]; if (h.b && JSON.stringify(h.b) === JSON.stringify(d)) return; if (!snap && Q.hands[1 - i].k < 1) return; // one hand always holds on
    h.a = snap || !h.b ? d : h.b; h.b = d; h.k = snap ? 1 : 0; };
  const rigQuat = (mast, n, st, o) => { T3.copy(n).multiplyScalar(st); T3.addScaledVector(mast, -T3.dot(mast)).normalize(); T4.crossVectors(T3, mast); return o.setFromRotationMatrix(_rm.makeBasis(T3, mast, T4)); };
  const _rm = new THREE.Matrix4();
  const ik = (a, t, l1, l2, pole, o) => { // joint between a and t; t is pulled in if it is out of reach
    T1.subVectors(t, a); let d = T1.length(); const mx = l1 + l2 - 0.0015; if (d > mx) { t.copy(a).addScaledVector(T1, mx / d); d = mx; } T1.normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)); T2.copy(pole).addScaledVector(T1, -pole.dot(T1)).normalize(); o.copy(a).addScaledVector(T1, x).addScaledVector(T2, y); };
  const bone = (i, p, y, z) => { bones[i].position.copy(p); figBasis(y, z, bones[i].quaternion); };

  // (the boom is drawn sheeted in a little closer than its angle to the wind, as it looks when the rider leans the rig over)
  const surfPose = (b, t) => {
    let dt = Math.max(0, Math.min(0.2, t - Q.t)); const snap = Q.t < 0 || t < Q.t || t - Q.t > 1.5 || (Q.st !== b.st && !Q.man && !Q.fall && !b.man && !b.fall); Q.t = t; if (snap) dt = 1;
    const ease = r => snap ? 1 : 1 - Math.exp(-dt * r), st = b.st, man = b.man, fall = b.fall, pl = b.plane, ab = Math.abs(b.boom), bo = b.boom * D2R * (ab < 60 ? lerp(0.5, 1, sm(20, 60, ab)) : 1); Q.reef = b.reef;
    // where round the mast the rider stands: psi 0 = aft of it, +90° = to starboard, 180° = in front
    const psi0 = s => { const a = Math.min(82, Math.abs(surfWrap(b.boom))); return s * Math.max(6, 88 - a * 0.9) * D2R; };
    let k = 0, w1 = 0, w2 = 0, w3 = 0, up = 1, crouch = 0, thT, rkT, lying = 0;
    if (man && Q.man !== man) { Q.man = man; Q.psiA = Q.psi; }
    if (man) {
      k = man.t / man.T; const end = -man.from * (man.type === 'tack' ? 58 : 14) * D2R + (man.type === 'tack' ? man.from * 2 * Math.PI : 0);
      Q.psi = lerp(Q.psiA, end, man.type === 'tack' ? sm(0.2, 0.74, k) : sm(0.25, 0.9, k));
      thT = 0.03; crouch = man.type === 'tack' ? 0.03 : 0.08;
      const F = man.from > 0 ? 0 : 1, Bk = 1 - F, to = man.to; // F: the limb that was in front
      if (man.type === 'tack') { setGrip(F, k < 0.1 ? boomGrip(-to, F, false) : k < 0.88 ? mastGrip(1.27) : { ...boomGrip(to, F, true), z: 0.58 }); setGrip(Bk, k < 0.32 ? boomGrip(-to, Bk, true) : k < 0.66 ? mastGrip(1.14) : boomGrip(to, Bk, false)); }
      else { setGrip(Bk, k < 0.12 ? boomGrip(-to, Bk, true) : k < 0.74 ? mastGrip(1.14) : boomGrip(to, Bk, false)); setGrip(F, k < 0.27 ? boomGrip(-to, F, false) : k < 0.86 ? mastGrip(1.27) : boomGrip(to, F, true)); }
    } else {
      if (Q.man) { Q.man = null; Q.psi = Math.atan2(Math.sin(Q.psi), Math.cos(Q.psi)); }
      const F = st > 0 ? 0 : 1; setGrip(F, boomGrip(st, F, false), snap); setGrip(1 - F, boomGrip(st, 1 - F, true), snap);
      Q.psi += ((fall ? st * 82 * D2R : psi0(st)) - Q.psi) * ease(fall ? 4 : 5);
      thT = lerp(0.04, 0.72, Math.pow(b.lean, 0.9)); crouch = 0.02 + 0.03 * pl * (1 - b.lean);
      if (fall) {
        const S = SURF[fall.type], ws = sm(S.start, S.up, fall.t), fl = sm(0, S.splash, fall.t);
        thT = lerp(1.42, 0.25, sm(0.12, 0.95, ws)); crouch = lerp(0.3, 0.03, sm(0.45, 1, ws)); up = sm(0, 0.55, ws);
        if (fall.type === 'over') { lying = fl * (1 - sm(3.0, 3.55, fall.t)); w2 = sm(1.35, 3.0, fall.t); w1 = fl; if (fall.t < 2.6) { up = 1; thT = 0; crouch = 0.06; } }
        else { up = 1 - fl + up * sm(S.start, S.start + 0.01, fall.t); }
      }
    }
    Q.th += (thT - Q.th) * ease(fall ? 6 : 7); Q.r += (0.915 - crouch - Q.r) * ease(7); Q.up = (Q.up ?? 1) + (up - (Q.up ?? 1)) * ease(8);
    const steer = b.rudder / 0.6 * st; rkT = man ? (man.type === 'tack' ? 0.16 : 0.06) : fall ? 0.02 : 0.05 + 0.13 * pl + steer * 0.13 * (1 - 0.65 * pl); Q.rk += (rkT - Q.rk) * ease(6);
    D.set(Math.sin(Q.psi), 0, Math.cos(Q.psi));
    Q.run = (Q.run || 0) + ((man || fall ? 0 : sm(48, 16, Math.abs(Q.psi) * R2D)) - (Q.run || 0)) * ease(4);
    Q.eye = (Q.eye || 0) + ((fall ? 0.1 : 0.42) * st - (Q.eye || 0)) * ease(1.6);
    // ---- feet: each stands still until its place has moved on, then steps, one foot at a time
    if (lying > 0.3) { const a = lerp(-33, 82, w2) * D2R; E.set(st * Math.sin(a), 0, -Math.cos(a)); }
    const run = sm(48, 16, Math.abs(Q.psi) * R2D), inFront = man && man.type === 'tack' ? sm(0.12, 0.3, k) * (1 - sm(0.6, 0.76, k)) : 0, sF = man && k > 0.5 ? man.to : st;
    for (let i = 0; i < 2; i++) {
      const F = Q.feet[i], s = side(i), front = (sF > 0) === (i === 0), pw = fall ? 0 : pl;
      T1.set(sF * (front ? lerp(0.13, 0.2, pw) : lerp(0.15, 0.17, pw)), 0, MZ + (front ? lerp(0.13, 0.6, pw) : lerp(0.56, 1.01, pw))); if (fall) T1.x = sF * 0.19;
      T1.lerp(T2.set(s * 0.15, 0, MZ + 0.31 + 0.37 * pw + (front ? -0.05 : 0.05)), fall ? 0 : run);
      if (inFront) { T2.set(D.x * 0.2 + s * D.z * 0.13, 0, MZ + D.z * 0.24 - s * D.x * 0.13); T1.lerp(T2, inFront); }
      if (lying > 0.3) { const rs = s * Math.cos(w2 * Math.PI); T2.set(E.x * 0.13 - E.z * rs * 0.11, 0, MZ + E.z * 0.13 + E.x * rs * 0.11); T1.copy(T2); }
      const hb = H.halfBeam(tOf(T1.z)) - 0.07; T1.x = Math.max(-hb, Math.min(hb, T1.x));
      if (snap) { F.p.copy(T1); F.k = 1; }
      const other = Q.feet[1 - i], far = Math.hypot(T1.x - F.p.x, T1.z - F.p.z);
      if (F.k >= 1 && far > (lying > 0.3 ? 0.1 : 0.05) && (other.k >= 1 || other.k > 0.7)) { F.a.copy(F.p); F.k = 0; }
      if (F.k < 1) { F.b.copy(T1); F.k = Math.min(1, F.k + dt / (man || fall ? 0.26 : 0.4)); const e = sm(0, 1, F.k); F.p.lerpVectors(F.a, F.b, e); F.lift = Math.sin(Math.PI * F.k) * 0.055; } else F.lift = 0;
    }
    mid.addVectors(Q.feet[0].p, Q.feet[1].p).multiplyScalar(0.5); mid.y = deckY(mid.x, mid.z);
    // ---- trunk and rig, standing (leaning back by th; lying in the water at the start of a waterstart)
    A.copy(D).multiplyScalar(Math.sin(Q.th)).addScaledVector(UP, Math.cos(Q.th)); f.copy(D).multiplyScalar(-Math.cos(Q.th)).addScaledVector(UP, Math.sin(Q.th));
    const sink = (1 - Q.up) * 0.17, thC = Q.th * (Q.th > 1 ? 1 : 0.86);
    P.copy(mid).addScaledVector(A, Q.r + 0.05).addScaledVector(D, man ? 0.03 : 0.1 * (1 - 0.7 * b.lean)); P.y -= sink * 0.9;
    A.copy(D).multiplyScalar(Math.sin(thC)).addScaledVector(UP, Math.cos(thC)); C.copy(P).addScaledVector(A, FIG.spine); if (sink) C.y = Math.max(C.y, 0.02);
    // tilt the rig towards the rider until the boom is a comfortable arm's length from the shoulders
    const h0 = Q.hands[0].b, h1 = Q.hands[1].b, want = man ? 0.4 : lerp(0.41, 0.52, sm(0.1, 0.7, b.lean)), mastAt = tw => m.copy(UP).multiplyScalar(Math.cos(tw)).addScaledVector(D, Math.sin(tw)).addScaledVector(T4.set(0, 0, 1), Math.tan(Q.rk)).addScaledVector(T4.set(Math.sin(bo), 0, Math.cos(bo)), -0.3 * Q.run).normalize(); // on a run the mast leans to windward so that the sail stands in the middle
    if (fall) Q.twT = lerp(0.12, 1.2, sm(0.2, 1.3, Q.th));
    else if (!man) { let best = 0, bd = 9, pd = 9; for (let tw = -0.3; tw < 1.42; tw += 0.03) { rigFor(mastAt(tw), bo, q1); boomPt(st, 0.6, L0(), T1).applyQuaternion(q1).add(FOOT); T1.sub(C); T2.set(0, 0, 1).applyQuaternion(q1); T1.addScaledVector(T2, -0.75 * T1.dot(T2)); const d = T1.length(); if (d <= want) { best = tw - (pd < 9 ? 0.03 * (want - d) / Math.max(1e-4, pd - d) : 0); break; } if (d < bd) { bd = d; best = tw; } pd = d; } Q.twT = best; }
    else Q.twT = man.type === 'tack' ? 0.02 : 0.05;
    Q.tw += (Q.twT - Q.tw) * ease(fall ? 9 : 8); rigFor(mastAt(Q.tw), bo, Q.rig);
    if (fall) { const bf = lerp(fall.b0 * D2R, -st * 12 * D2R, sm(0, 0.8, fall.t)); b.boom = lerp(b.boom, bf * R2D, 1); rigFor(mastAt(Q.tw), bf, Q.rig); }
    // thrown over the front: rig and rider go down together ahead of the board, then swing round the bow to windward, rolling
    // over so that he ends on his back in the water under the rig
    if (lying > 0) {
      const a = lerp(-33, 82, w2) * D2R, e = lerp(0.03, 0.3, w2), ro = w2 * Math.PI; E.set(st * Math.sin(a), 0, -Math.cos(a));
      m.copy(E).multiplyScalar(Math.cos(e)).addScaledVector(UP, Math.sin(e)); T1.copy(UP).negate().addScaledVector(m, Math.sin(e)).normalize(); T1.applyAxisAngle(m, st * ro); // facing: down, rolling to up
      nrm.copy(T1).negate(); rigQuat(m, nrm, st, q2); Q.rig.slerp(q2, lying);
      boomPt(st, 0.6, L0(), T2).applyQuaternion(q2).add(FOOT); const Cl = T2.addScaledVector(T1, -0.36).addScaledVector(E, -0.16);
      const Pl = T3.copy(Cl).addScaledVector(E, -FIG.spine * 0.93).addScaledVector(UP, lerp(0.14, -0.12, w2)); C.lerp(Cl, lying); P.lerp(Pl, lying); f.lerp(T1, lying).normalize(); D.lerp(T4.copy(E).multiplyScalar(w2 * 2 - 1), lying);
    }
    if (dt > 0) shapeSail(b, t, dt, st, !!(man || fall)); mastM.forEach((o, i) => { o.visible = boomM[i].visible = i === b.reef; });
    rigG.quaternion.copy(Q.rig); rigG.position.copy(FOOT);
    // ---- hands: where they hold (moving from one hold to the next takes a third of a second)
    for (let i = 0; i < 2; i++) { const h = Q.hands[i]; h.k = Math.min(1, h.k + dt / 0.3); gripAt(h.b, gA[i], gX[i]); if (h.k < 1) { const e = sm(0, 1, h.k); gripAt(h.a, T1, T2); gA[i].lerpVectors(T1, gA[i], e).addScaledVector(D, 0.03 * Math.sin(Math.PI * e)); gX[i].lerpVectors(T2, gX[i], e).normalize(); } }
    // ---- bring shoulders and hips within reach of all four holds
    for (let it = 0; it < 26; it++) {
      A.subVectors(C, P).normalize(); rt.crossVectors(f, A).normalize();
      P.lerpVectors(P, T1.copy(C).addScaledVector(A, -FIG.spine), 0.5); C.copy(P).addScaledVector(A, FIG.spine);
      for (let i = 0; i < 2; i++) {
        sho[i].copy(C).addScaledVector(rt, side(i) * FIG.shX); wristOf(i, sho[i]); T1.subVectors(wr[i], sho[i]); let d = T1.length(); const mx = FIG.up + FIG.fore - 0.012; if (d > mx) C.addScaledVector(T1, (d - mx) / d * 0.7); else if (d < 0.2) C.addScaledVector(T1.setY(0), (d - 0.2) / d * 0.4);
        hip[i].copy(P).addScaledVector(rt, side(i) * FIG.hipX).addScaledVector(A, FIG.hipY); footOf(i, hip[i], 0); T1.subVectors(ank[i], hip[i]); d = T1.length(); const ml = FIG.thigh + FIG.shin - 0.01; if (d > ml) P.addScaledVector(T1, (d - ml) / d * 0.8); else if (d < 0.3) P.addScaledVector(T1, (d - 0.3) / d * 0.5);
      }
    }
    A.subVectors(C, P).normalize(); P.copy(C).addScaledVector(A, -FIG.spine); rt.crossVectors(f, A).normalize(); f.crossVectors(A, rt).normalize();
    // ---- skeleton
    T3.copy(mid); T3.y += 0.08; const pu = E.copy(P).sub(T3).normalize().lerp(A, 0.6).normalize(), back = T4.copy(f).negate().clone();
    bone(0, P, pu, back); bone(1, T3.lerpVectors(P, C, 0.22), T2.copy(pu).add(A), back); bone(2, C, A, back);
    { // the head looks where the board is going, as far as the neck turns
      pf.set(0, -0.06, -1).addScaledVector(f, 0.75 + 1.2 * lying); if (pf.dot(f) < 0.25) pf.addScaledVector(f, 0.25 - pf.dot(f)); const hu = T2.copy(A).lerp(UP, 0.55 * (1 - lying)).normalize(); const nk = T3.copy(C).addScaledVector(A, 0.07).clone(); bone(3, nk, hu, pf.clone().negate());
      helmEye.copy(nk).addScaledVector(hu, 0.17).addScaledVector(T1.copy(pf).normalize(), 0.12); }
    let eH = 0, eF = 0;
    for (let i = 0; i < 2; i++) {
      const o = 4 + i * 6, s = side(i);
      sho[i].copy(C).addScaledVector(rt, s * FIG.shX); wristOf(i, sho[i]); T3.copy(wr[i]);
      const pole = E.copy(A).multiplyScalar(-1).addScaledVector(rt, s * 0.75).addScaledVector(f, -0.25).clone(); ik(sho[i], wr[i], FIG.up, FIG.fore, pole, jn); eH = Math.max(eH, T3.distanceTo(wr[i]));
      bone(o, sho[i], T1.subVectors(sho[i], jn), pole); bone(o + 1, jn, T1.subVectors(jn, wr[i]), pole); bones[o + 2].position.copy(wr[i]); bones[o + 2].quaternion.copy(hq[i]);
      hip[i].copy(P).addScaledVector(rt, s * FIG.hipX).addScaledVector(pu.copy(bones[0].up).applyQuaternion(bones[0].quaternion), FIG.hipY); footOf(i, hip[i], 0); footOf(i, hip[i], 1); T3.copy(ank[i]);
      const kp = E.copy(f).addScaledVector(rt, s * 0.3).addScaledVector(UP, 0.12).clone(); ik(hip[i], ank[i], FIG.thigh, FIG.shin, kp, jn); eF = Math.max(eF, T3.distanceTo(ank[i])); kp.negate();
      bone(o + 3, hip[i], T1.subVectors(hip[i], jn), kp); bone(o + 4, jn, T1.subVectors(jn, ank[i]), kp); bones[o + 5].position.copy(ank[i]); bones[o + 5].quaternion.copy(fq[i]);
    }
    Q.err.hand = eH; Q.err.foot = eF; Q.fall = fall; Q.st = st; Q.lying = lying;
    // head out of the way of the rider's own eyes
    bones[3].scale.setScalar(opt.view === 'helm' ? 0.001 : 1);
    // ---- harness lines
    const hooked = !man && !fall && b.lean > 0.3; Q.hook += ((hooked ? 1 : 0) - Q.hook) * ease(6);
    [1, -1].forEach((sd, j) => {
      const a0 = boomPt(sd, 0.5, L0(), T1).applyQuaternion(Q.rig).add(FOOT).clone(), a1 = boomPt(sd, 0.72, L0(), T2).applyQuaternion(Q.rig).add(FOOT).clone(), lo = T3.addVectors(a0, a1).multiplyScalar(0.5); lo.y -= 0.2;
      if (sd === st) { T4.copy(P).addScaledVector(A, 0.1).addScaledVector(f, 0.125); lo.lerp(T4, Q.hook); }
      if (!lineB[j] || snap) lineB[j] = lo.clone(); lineB[j].lerp(lo, ease(20)); setRod(lines[j * 2], a0, lineB[j], 0.0045); setRod(lines[j * 2 + 1], a1, lineB[j], 0.0045);
    });
  };
  const fq = [new THREE.Quaternion(), new THREE.Quaternion()];
  function rigFor(mast, bo, o) { o.setFromUnitVectors(UP, mast); return o.multiply(q2.setFromAxisAngle(UP, bo)); }
  function wristOf(i, sh) { // overhand hold: the wrist lies on the shoulder's side of the boom, a little above; the hand turns with it
    const y = T2.subVectors(sh, gA[i]); y.addScaledVector(gX[i], -y.dot(gX[i])).normalize(); T3.copy(UP).addScaledVector(gX[i], -gX[i].y); y.addScaledVector(T3, 0.4 * (1 - Math.abs(gX[i].y))); y.normalize();
    figBasis(y, T3.copy(gX[i]).negate(), hq[i]); wr[i].copy(gA[i]).addScaledVector(y, FIG.grip); // palm side: −x for the right hand, +x for the left
    T3.set(-side(i) * FIG.gripIn, 0, 0).applyQuaternion(hq[i]); wr[i].sub(T3);
  }
  function footOf(i, hp, full) { // the sole flat on the deck; when the leg lies low, up on heel or toes
    const F = Q.feet[i], dk = deckY(F.p.x, F.p.z) + F.lift;
    if (full) {
      T1.copy(hp).sub(F.p).setY(hp.y - dk).normalize(); const w = sm(0.75, 0.15, T1.y); F.u.copy(UP).lerp(T1, w * 0.85).normalize();
      T2.copy(D).negate().addScaledVector(T3.set(0, 0, -1), 0.55 * (1 - w)); if (w > 0) T2.lerp(f, w); F.toe.copy(T2); figBasis(F.u, T3.copy(F.toe).negate(), fq[i]);
    }
    if (F.h === undefined || full) { T3.set(0, -0.085, 0.07).applyQuaternion(fq[i]); let lo = T3.y; T3.set(0, -0.085, -0.17).applyQuaternion(fq[i]); lo = Math.min(lo, T3.y); F.h = -lo; }
    ank[i].set(F.p.x, dk + F.h, F.p.z);
  }
  const sails = (b, t) => { surfPose(b, t); };
  { const nb = Object.assign(newBoat(), { boom: -40 }); fq.forEach(q => q.identity()); surfPose(nb, 0); Q.t = -1; } // a valid first pose
  // checks for tests: how far each palm is from what it holds, how far each sole is from the deck, breaks between bones
  const check = () => { const o = { hand: [], foot: [], joint: 0, moving: Q.hands.map(h => h.k < 1), step: Q.feet.map(F => F.k < 1), err: Q.err };
    for (let i = 0; i < 2; i++) { const B = j => bones[4 + i * 6 + j]; T1.set(-side(i) * FIG.gripIn, -FIG.grip, 0).applyQuaternion(B(2).quaternion).add(B(2).position); o.hand.push(T1.distanceTo(gA[i])); let lo = 9; for (const z of [0.07, -0.17]) { T1.set(0, -0.085, z).applyQuaternion(B(5).quaternion).add(B(5).position); lo = Math.min(lo, T1.y - deckY(Q.feet[i].p.x, Q.feet[i].p.z)); } o.foot.push(lo);
      const e = (j, l, c) => { T1.set(0, -l, 0).applyQuaternion(B(j).quaternion).add(B(j).position); o.joint = Math.max(o.joint, T1.distanceTo(B(c).position)); }; e(0, FIG.up, 1); e(1, FIG.fore, 2); e(3, FIG.thigh, 4); e(4, FIG.shin, 5); }
    return o; };
  return { sails, check, pose: Q, rider, moving: [rigG, rider.g, ...lines, ...mastM, ...boomM], aoHide: [rigG, rider.g, ...lines], heelY: () => 0.075 * B.plane + (B.fall ? 0 : 0.015), helmEye, cam: { dist: 8.5, h: 1.25 }, sternZ: Z0 + LOA, halfLen: 1.15, halfBeam: 0.34, wakeW: 0.3, foam: 0.8, shadow: 4.5, mastH: 4.9, eyeYaw: () => Q.eye, stiff: 2.1, rollK: 0.45, cut: [-0.07, 0.22],
    struts: b => [[0, 0.3, 1.02, 0, -0.4, 1.02, 0.55 * b.plane]] };
};
