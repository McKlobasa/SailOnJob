// ---------- mythic route: Greek cities, temples, harbours and episode landmarks (static, merged per island)
const MY = { m4: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), sc: new THREE.Vector3(), nm: new THREE.Matrix3(), t: new THREE.Vector3(), ni: new WeakMap() };
function niGeo(g) { let n = MY.ni.get(g); if (!n) { n = g.index ? g.toNonIndexed() : g; if (!n.attributes.normal) n.computeVertexNormals(); MY.ni.set(g, n); } return n; }
class Bag {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(g, x, y, z, ry, sx, sy, sz, col, rx = 0, rz = 0) {
    MY.m4.compose(MY.v.set(x, y, z), MY.q.setFromEuler(MY.e.set(rx, ry, rz, 'YXZ')), MY.sc.set(sx, sy, sz)); this.addM(g, MY.m4, col);
  }
  addM(g, M, col) {
    const G = niGeo(g), P = G.attributes.position.array, N = G.attributes.normal.array, e = M.elements; MY.nm.getNormalMatrix(M);
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      MY.t.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(MY.nm).normalize(); this.n.push(MY.t.x, MY.t.y, MY.t.z); this.c.push(col[0], col[1], col[2]);
    }
  }
  mesh(mat) {
    if (!this.p.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = false; m.receiveShadow = false; return m;
  }
}
const GE = (() => {
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 12); cyl.translate(0, 0.5, 0);
  const col = new THREE.CylinderGeometry(0.86, 1, 1, 10); col.translate(0, 0.5, 0);
  const roof = new THREE.ConeGeometry(0.75, 1, 4); roof.rotateY(Math.PI / 4); roof.translate(0, 0.5, 0);
  const blob = new THREE.IcosahedronGeometry(1, 1); const rock = new THREE.IcosahedronGeometry(1, 0);
  const tri = new THREE.Shape(); tri.moveTo(-0.5, 0); tri.lineTo(0.5, 0); tri.lineTo(0, 1); tri.closePath();
  const prism = new THREE.ExtrudeGeometry(tri, { depth: 1, bevelEnabled: false }); prism.translate(0, 0, -0.5);
  const half = new THREE.CircleGeometry(1, 20, 0, Math.PI); const arch = new THREE.TorusGeometry(1, 0.2, 6, 16, Math.PI);
  const sph = new THREE.SphereGeometry(1, 12, 8); const cone = new THREE.ConeGeometry(1, 1, 8); cone.translate(0, 0.5, 0);
  return { box, cyl, col, roof, blob, rock, prism, half, arch, sph, cone };
})();
const PAL = {
  marble: srgb(0.9, 0.88, 0.82), lime: srgb(0.93, 0.9, 0.84), ochre: srgb(0.84, 0.72, 0.53), stone: srgb(0.64, 0.6, 0.52), dark: srgb(0.46, 0.41, 0.35),
  terra: srgb(0.66, 0.31, 0.19), terra2: srgb(0.58, 0.27, 0.17), wood: srgb(0.44, 0.29, 0.16), wood2: srgb(0.36, 0.23, 0.12), black: srgb(0.05, 0.05, 0.06),
  red: srgb(0.55, 0.14, 0.1), sail: srgb(0.86, 0.8, 0.66), bronze: srgb(0.7, 0.48, 0.24), gold: srgb(0.9, 0.68, 0.26), cave: srgb(0.015, 0.012, 0.01),
  sheep: srgb(0.88, 0.86, 0.8), leaf: srgb(0.16, 0.26, 0.1), vine: srgb(0.12, 0.24, 0.08), soot: srgb(0.2, 0.18, 0.16),
};
const jit = (c, rng, a = 0.06) => { const k = 1 + (rng() - 0.5) * 2 * a; return [c[0] * k, c[1] * k, c[2] * k]; };
const rotXZ = (ox, oz, ry) => [ox * Math.cos(ry) + oz * Math.sin(ry), -ox * Math.sin(ry) + oz * Math.cos(ry)];
function hL(I, lx, lz) { return sampleI(I, lx, lz); }
function gradL(I, lx, lz) { const e = 8; return [(hL(I, lx + e, lz) - hL(I, lx - e, lz)) / (2 * e), (hL(I, lx, lz + e) - hL(I, lx, lz - e)) / (2 * e)]; }
function coastTile(X) { return ISL.find(I => I.kind === 'coast' && Math.abs(X - I.x) <= I.E); }

// -- building blocks (all in island-local coordinates)
function temple(B, I, x, z, ry, W, L, H, nW, nL, o = {}) {
  const rng = o.rng || Math.random, mcol = o.col || PAL.marble;
  let lo = 1e9, hi = -1e9; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const [dx, dz] = rotXZ(a * W / 2, b * L / 2, ry), h = hL(I, x + dx, z + dz); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const y0 = hi + 0.2, at = (ox, oz) => { const [dx, dz] = rotXZ(ox, oz, ry); return [x + dx, z + dz]; };
  B.add(GE.box, x, lo - 3, z, ry, W + 2.4, y0 - lo + 3, L + 2.4, PAL.stone);
  for (let k = 0; k < 3; k++) B.add(GE.box, x, y0 + k * 0.45, z, ry, W + 1.8 - k * 0.6, 0.45, L + 1.8 - k * 0.6, mcol);
  const top = y0 + 1.35, r = Math.min(W / nW, L / nL) * 0.3, inset = r * 1.4;
  const ring = [];
  for (let i = 0; i < nW; i++) { const ox = -W / 2 + inset + i * (W - 2 * inset) / (nW - 1); ring.push([ox, -L / 2 + inset], [ox, L / 2 - inset]); }
  for (let j = 1; j < nL - 1; j++) { const oz = -L / 2 + inset + j * (L - 2 * inset) / (nL - 1); ring.push([-W / 2 + inset, oz], [W / 2 - inset, oz]); }
  for (const [ox, oz] of ring) { if (o.ruin && rng() < 0.3) continue; const [px, pz] = at(ox, oz), hh = o.ruin && rng() < 0.3 ? H * (0.3 + rng() * 0.5) : H; B.add(GE.col, px, top, pz, 0, r, hh, r, jit(mcol, rng, 0.03)); if (hh === H) B.add(GE.box, px, top + H, pz, ry, r * 2.3, r * 0.5, r * 2.3, mcol); }
  if (o.ruin) return top;
  B.add(GE.box, x, top, z, ry, W * 0.62, H * 0.97, L * 0.66, jit(mcol, rng, 0.04));
  const eT = top + H + r * 0.5, eH = H * 0.22; B.add(GE.box, x, eT, z, ry, W + 0.2, eH, L + 0.2, mcol);
  B.add(GE.box, x, eT + eH * 0.55, z, ry, W + 0.25, eH * 0.25, L + 0.25, o.frieze || srgb(0.3, 0.42, 0.6));
  const ph = W * 0.16, pT = eT + eH; B.add(GE.prism, x, pT, z, ry, W + 0.3, ph, L + 0.3, mcol);
  const sl = Math.hypot(W / 2, ph) + 0.5, ang = Math.atan2(ph, W / 2);
  for (const sd of [1, -1]) { const [dx, dz] = rotXZ(sd * W / 4, 0, ry); B.add(GE.box, x + dx, pT + ph / 2 - 0.15, z + dz, ry, sl, 0.3, L + 1.0, o.roof || PAL.terra, 0, sd * ang); }
  return pT + ph;
}
function houses(B, I, cx, cz, R, n, rng, o = {}) {
  const pts = [], a0 = rng() * 6.283, S = o.scale || 1, wallC = o.walls || [PAL.lime, PAL.lime, PAL.ochre, srgb(0.88, 0.82, 0.72)];
  for (let t = 0; t < n * 12 && pts.length < n; t++) {
    const a = rng() * 6.283, rr = Math.sqrt(rng()) * R, lx = cx + Math.cos(a) * rr, lz = cz + Math.sin(a) * rr, h = hL(I, lx, lz), g = gradL(I, lx, lz);
    if (h < 1.6 || Math.hypot(g[0], g[1]) > 0.42) continue;
    if (pts.some(p => Math.abs(p[0] - lx) < 13 * S && Math.abs(p[1] - lz) < 13 * S)) continue;
    pts.push([lx, lz, h]);
  }
  for (const [lx, lz, h] of pts) {
    const w = (7 + rng() * 6) * S, d = (7 + rng() * 5) * S, hh = (4 + rng() * 3.5) * S * (rng() < 0.15 ? 1.6 : 1), ry = a0 + (rng() < 0.5 ? 0 : Math.PI / 2) + (rng() - 0.5) * 0.15;
    B.add(GE.box, lx, h - 3, lz, ry, w, hh + 3, d, jit(wallC[(rng() * wallC.length) | 0], rng));
    if (o.flat ? rng() < 0.5 : rng() < 0.12) B.add(GE.box, lx, h + hh, lz, ry, w + 0.3, 0.4, d + 0.3, jit(PAL.stone, rng));
    else B.add(GE.roof, lx, h + hh, lz, ry, w * 1.04, w * 0.24, d * 1.04, jit(o.burnt && rng() < 0.5 ? PAL.soot : rng() < 0.5 ? PAL.terra : PAL.terra2, rng, 0.08));
  }
  return pts;
}
function cityWall(B, I, cx, cz, R, rng, o = {}) {
  const n = Math.max(18, Math.round(R * 6.283 / 34)), Hh = o.h || 8, col = o.col || PAL.stone, P = [];
  for (let k = 0; k <= n; k++) { const a = k / n * 6.283, rr = R * (1 + 0.1 * fbm(Math.cos(a) * 2, Math.sin(a) * 2, I.seed + 77, 2)); const lx = cx + Math.cos(a) * rr, lz = cz + Math.sin(a) * rr; P.push([lx, lz, hL(I, lx, lz)]); }
  for (let k = 0; k < n; k++) {
    const [x1, z1, h1] = P[k], [x2, z2, h2] = P[k + 1]; if (Math.min(h1, h2) < 1.2) continue;
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), lo = Math.min(h1, h2);
    B.add(GE.box, (x1 + x2) / 2, lo - 3, (z1 + z2) / 2, ry, o.t || 3, Hh + 3 + Math.abs(h1 - h2), len + 1, jit(col, rng, 0.04));
    if (k % 3 === 0) B.add(GE.box, x1, h1 - 3, z1, ry, 7, Hh + 8, 7, jit(col, rng, 0.04));
  }
}
function theatre(B, I, cx, cz, R, rng) {
  let best = null;
  for (let t = 0; t < 300; t++) { const a = rng() * 6.283, rr = R * (0.6 + rng() * 0.6), lx = cx + Math.cos(a) * rr, lz = cz + Math.sin(a) * rr, h = hL(I, lx, lz), g = gradL(I, lx, lz), gs = Math.hypot(g[0], g[1]); if (h > 4 && gs > 0.18 && gs < 0.45) { best = [lx, lz, h, g]; break; } }
  if (!best) return;
  const [lx, lz, h, g] = best, ry = Math.atan2(-g[0], -g[1]); // +z of the theatre frame points downhill
  for (let k = 0; k < 12; k++) {
    const r = 10 + k * 2.2, y = h - 1.2 + k * 0.6;
    const rg = new THREE.RingGeometry(r, r + 2.25, 18, 1, 0, Math.PI); rg.rotateX(-Math.PI / 2);
    const cy = new THREE.CylinderGeometry(r, r, 0.6, 18, 1, true, Math.PI / 2, Math.PI);
    B.add(rg, lx, y + 0.6, lz, ry, 1, 1, 1, jit(PAL.marble, rng, 0.03)); B.add(cy, lx, y + 0.3, lz, ry, -1, 1, 1, jit(PAL.stone, rng, 0.03));
    B.add(cy, lx, y - 1.5, lz, ry, 1, 4.2, 1, PAL.stone);
  }
  const og = new THREE.CircleGeometry(10, 24); og.rotateX(-Math.PI / 2); B.add(og, lx, h - 0.55, lz, ry, 1, 1, 1, srgb(0.78, 0.72, 0.6));
  const [sx, sz] = rotXZ(0, 13, ry); B.add(GE.box, lx + sx, h - 3, lz + sz, ry, 26, 9, 4, PAL.marble);
}
function ship(B, x, y, z, ry, s, rng, o = {}) {
  const [bx, bz] = rotXZ(0, -4.2 * s, ry), [sx, sz] = rotXZ(0, 4.4 * s, ry);
  B.add(GE.sph, x, y + 0.2 * s, z, ry, 1.55 * s, 1.0 * s, 6.5 * s, PAL.black);
  B.add(GE.box, x, y + 0.9 * s, z, ry, 2.9 * s, 0.22 * s, 11 * s, o.band || PAL.red);
  B.add(GE.cyl, x + sx, y + 0.3 * s, z + sz, ry, 0.18 * s, 3.2 * s, 0.18 * s, PAL.black, -0.35);
  B.add(GE.box, x + bx, y - 0.3 * s, z + bz, ry, 0.4 * s, 0.5 * s, 2.2 * s, PAL.bronze);
  if (!o.noMast) { B.add(GE.cyl, x, y + 0.8 * s, z, 0, 0.11 * s, 7 * s, 0.11 * s, PAL.wood2); B.add(GE.box, x, y + 7.2 * s, z, ry + Math.PI / 2, 6 * s, 0.35 * s, 0.35 * s, PAL.sail); }
  for (let k = -4; k <= 4; k++) { const [ox, oz] = rotXZ(1.6 * s, k * 0.95 * s, ry), [px, pz] = rotXZ(-1.6 * s, k * 0.95 * s, ry); B.add(GE.box, x + ox, y + 0.6 * s, z + oz, ry, 2.2 * s, 0.07 * s, 0.1 * s, PAL.wood, 0, -0.35); B.add(GE.box, x + px, y + 0.6 * s, z + pz, ry, 2.2 * s, 0.07 * s, 0.1 * s, PAL.wood, 0, 0.35); }
}
function seawardDir(I, lx, lz) { let bx = 0, bz = 0, bd = -1e9; for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, dx = Math.cos(a), dz = Math.sin(a); const h = hL(I, lx + dx * 300, lz + dz * 300); if (-h > bd) { bd = -h; bx = dx; bz = dz; } } return [bx, bz]; }
function harbour(B, I, cx, cz, R, rng, nShips, glows) { // mole + quay + moored ships on the seaward side of a city
  const [dx, dz] = seawardDir(I, cx, cz); let sx = cx, sz = cz;
  for (let r = 0; r < R * 3; r += 10) { sx = cx + dx * r; sz = cz + dz * r; if (hL(I, sx, sz) < 0.3) break; }
  const px = -dz, pz = dx, ry = Math.atan2(dx, dz), L = 150 + R * 0.25;
  for (const sd of [-1, 1]) {
    const ox = sx + px * sd * 90, oz = sz + pz * sd * 90;
    for (let k = 0; k < L; k += 12) { const ax = ox + dx * k - px * sd * k * 0.2, az = oz + dz * k - pz * sd * k * 0.2; B.add(GE.box, ax, -9, az, ry, 9, 10.6, 13, jit(PAL.stone, rng, 0.05)); if (k + 12 >= L) { B.add(GE.cyl, ax, 1.5, az, 0, 3, 11, 3, PAL.marble); glows.push({ x: ax, y: 14, z: az, c: [1, 0.55, 0.2], size: 34, mode: 2, per: 7, ph: rng() }); } }
  }
  const mouth = { x: sx + dx * L, z: sz + dz * L, half: 90 - L * 0.2, ry, dx, dz };
  for (let k = 0; k < nShips; k++) { const t = (k + 0.5) / nShips - 0.5, ax = sx + dx * (35 + rng() * 40) + px * t * 150, az = sz + dz * (35 + rng() * 40) + pz * t * 150; ship(B, ax, -0.6, az, ry + Math.PI / 2 + (rng() - 0.5) * 0.3, 0.9 + rng() * 0.3, rng); }
  return mouth;
}
function bigCity(B, I, cx, cz, R, n, rng, glows, o = {}) {
  const hs = houses(B, I, cx, cz, R, n, rng, o);
  for (const [lx, lz, h] of hs) if (rng() < (o.burning ? 0.25 : 0.12)) glows.push({ x: lx, y: h + 7 * (o.scale || 1), z: lz, c: o.burning ? [1, 0.42, 0.12] : [1, 0.68, 0.36], size: o.burning ? 16 + rng() * 22 : 4 + rng() * 3, mode: o.burning ? 2 : 0, per: 5 + rng() * 6, ph: rng() });
  if (o.wall !== false) cityWall(B, I, cx, cz, R * 1.08, rng, { h: o.wallH || 8, col: o.wallCol, t: o.wallT });
  // acropolis: the highest ground inside the walls gets the temple
  let top = [cx, cz, hL(I, cx, cz)];
  for (let t = 0; t < 200; t++) { const a = rng() * 6.283, rr = rng() * R, lx = cx + Math.cos(a) * rr, lz = cz + Math.sin(a) * rr, h = hL(I, lx, lz); if (h > top[2] && Math.hypot(...gradL(I, lx, lz)) < 0.35) top = [lx, lz, h]; }
  const [sdx, sdz] = seawardDir(I, top[0], top[1]);
  const tW = o.tW || 18; temple(B, I, top[0], top[1], Math.atan2(sdx, sdz), tW, o.tL || 36, o.tH || 9, tW > 28 ? 8 : 6, tW > 28 ? 17 : 13, { rng, roof: o.roof, frieze: o.frieze });
  if (R > 450) { const [ox, oz] = [top[0] + Math.cos(rng() * 6.28) * 90, top[1] + Math.sin(rng() * 6.28) * 90]; temple(B, I, ox, oz, Math.atan2(sdx, sdz) + 0.2, 14, 26, 7, 6, 11, { rng }); }
  if (o.theatre) theatre(B, I, cx, cz, R, rng);
  if (o.harbour) top.mouth = harbour(B, I, cx, cz, R, rng, o.ships || 5, glows);
  return top;
}
function fire(glows, x, y, z, rng, s = 1) { glows.push({ x, y, z, c: [1, 0.48, 0.15], size: 18 * s, mode: 2, per: 6 + rng() * 4, ph: rng() }); }

// giant statues: a simple humanoid built from tapered limbs; figure-local units are fractions of its height
const _UP = new THREE.Vector3(0, 1, 0), _A = new THREE.Vector3(), _Bv = new THREE.Vector3(), _D = new THREE.Vector3();
function limb(B, a, b, r1, r2, col, flat = 1) {
  _A.set(...a); _Bv.set(...b); _D.subVectors(_Bv, _A); const L = _D.length(); _D.normalize();
  const g = new THREE.CylinderGeometry(r2, r1, L, 12, 1); g.translate(0, L / 2, 0);
  MY.q.setFromUnitVectors(_UP, _D); MY.m4.compose(_A, MY.q, MY.sc.set(1, 1, flat)); B.addM(g, MY.m4, col);
  B.add(GE.sph, b[0], b[1], b[2], 0, r2, r2, r2 * flat, col);
}
function statue(B, I, x, z, ry, H, kind, rng, glows) {
  const base = hL(I, x, z), ped = kind === 'colossus' ? 0 : H * 0.12, y0 = base + ped;
  const P = (ox, oy, oz) => { const [dx, dz] = rotXZ(ox * H, oz * H, ry); return [x + dx, y0 + oy * H, z + dz]; };
  const col = kind === 'poseidon' ? PAL.marble : kind === 'hoplite' ? srgb(0.42, 0.52, 0.44) : srgb(0.58, 0.44, 0.26);
  if (ped) { B.add(GE.box, x, base - 4, z, ry, H * 0.3, ped + 4, H * 0.3, PAL.stone); B.add(GE.box, x, y0 - H * 0.015, z, ry, H * 0.33, H * 0.015, H * 0.33, PAL.marble); }
  const st = kind === 'colossus' ? 0.3 : 0.08, kn = kind === 'colossus' ? 0.22 : 0.085;
  for (const sd of [-1, 1]) {
    const foot = P(sd * st, 0, sd * (kind === 'hoplite' ? 0.04 : 0)), knee = P(sd * kn, 0.27, 0.015), hip = P(sd * 0.075, 0.5, 0);
    limb(B, knee, foot, 0.042 * H, 0.03 * H, col); limb(B, hip, knee, 0.058 * H, 0.044 * H, col);
    const f = P(sd * st, 0, 0.05); B.add(GE.box, f[0], y0, f[2], ry, 0.06 * H, 0.03 * H, 0.14 * H, col);
  }
  limb(B, P(0, 0.48, 0), P(0, 0.62, 0), 0.105 * H, 0.1 * H, col, 0.62); limb(B, P(0, 0.62, 0), P(0, 0.8, 0), 0.1 * H, 0.14 * H, col, 0.6);
  limb(B, P(0, 0.8, 0), P(0, 0.86, 0), 0.04 * H, 0.04 * H, col); B.add(GE.sph, ...P(0, 0.905, 0.005), ry, 0.06 * H, 0.068 * H, 0.064 * H, col);
  const sh = sd => P(sd * 0.17, 0.79, 0);
  if (kind === 'poseidon') { // beard, robe from the waist, raised trident
    B.add(GE.cone, ...P(0, 0.83, 0.04), ry, 0.045 * H, 0.06 * H, 0.03 * H, col, Math.PI); limb(B, P(0, 0.06, 0), P(0, 0.52, 0), 0.17 * H, 0.1 * H, jit(col, rng, 0.03), 0.8);
    const eR = P(0.24, 0.95, 0.02), hR = P(0.22, 1.08, 0.02); limb(B, sh(1), eR, 0.04 * H, 0.033 * H, col); limb(B, eR, hR, 0.033 * H, 0.027 * H, col);
    const eL = P(-0.24, 0.62, 0.06), hL2 = P(-0.2, 0.5, 0.14); limb(B, sh(-1), eL, 0.04 * H, 0.033 * H, col); limb(B, eL, hL2, 0.033 * H, 0.027 * H, col);
    const tb = P(0.22, 0.0, 0.02), tt = P(0.22, 1.35, 0.02); limb(B, tb, tt, 0.012 * H, 0.012 * H, PAL.bronze);
    B.add(GE.box, ...P(0.22, 1.33, 0.02), ry, 0.16 * H, 0.015 * H, 0.015 * H, PAL.bronze); for (const o of [-0.07, 0, 0.07]) { const a = P(0.22 + o, 1.33, 0.02), b = P(0.22 + o, 1.45, 0.02); limb(B, a, b, 0.009 * H, 0.004 * H, PAL.bronze); }
  } else if (kind === 'hoplite') { // crested helmet, round shield, spear
    B.add(GE.sph, ...P(0, 0.915, 0.005), ry, 0.066 * H, 0.07 * H, 0.07 * H, col); B.add(GE.box, ...P(0, 0.96, -0.01), ry, 0.012 * H, 0.06 * H, 0.17 * H, PAL.red);
    limb(B, P(0, 0.42, 0), P(0, 0.52, 0), 0.13 * H, 0.105 * H, col, 0.7);
    const eL = P(-0.22, 0.62, 0.06), hl = P(-0.16, 0.6, 0.17); limb(B, sh(-1), eL, 0.04 * H, 0.033 * H, col); limb(B, eL, hl, 0.033 * H, 0.027 * H, col);
    const s = P(-0.2, 0.6, 0.2); B.add(GE.cyl, s[0], s[1], s[2], ry, 0.2 * H, 0.025 * H, 0.2 * H, jit(col, rng, 0.05), Math.PI / 2); B.add(GE.sph, ...P(-0.2, 0.6, 0.23), ry, 0.04 * H, 0.04 * H, 0.02 * H, PAL.gold);
    const eR = P(0.24, 0.66, 0.02), hr = P(0.25, 0.78, 0.06); limb(B, sh(1), eR, 0.04 * H, 0.033 * H, col); limb(B, eR, hr, 0.033 * H, 0.027 * H, col);
    limb(B, P(0.25, 0.0, 0.06), P(0.25, 1.4, 0.06), 0.011 * H, 0.011 * H, PAL.wood2); limb(B, P(0.25, 1.4, 0.06), P(0.25, 1.5, 0.06), 0.02 * H, 0.002 * H, PAL.bronze);
  } else { // colossus with a raised torch
    B.add(GE.cone, ...P(0, 0.94, 0), ry, 0.075 * H, 0.05 * H, 0.075 * H, col);
    const eR = P(0.24, 0.96, 0), hr = P(0.21, 1.1, 0); limb(B, sh(1), eR, 0.04 * H, 0.033 * H, col); limb(B, eR, hr, 0.033 * H, 0.027 * H, col);
    const t = P(0.21, 1.1, 0); B.add(GE.cone, t[0], t[1], t[2], ry, 0.03 * H, 0.06 * H, 0.03 * H, PAL.gold, Math.PI); glows.push({ x: t[0], y: t[1] + 0.04 * H, z: t[2], c: [1, 0.55, 0.2], size: 60, mode: 2, per: 5, ph: 0.4 });
    const eL = P(-0.23, 0.6, 0.05), hl = P(-0.2, 0.46, 0.08); limb(B, sh(-1), eL, 0.04 * H, 0.033 * H, col); limb(B, eL, hl, 0.033 * H, 0.027 * H, col);
    limb(B, P(0, 0.44, 0), P(0, 0.52, 0), 0.115 * H, 0.105 * H, col, 0.7);
  }
}
let _softTex = null;
function softPuffs(I, pts, col, opacity, size) { // soft round billboards for smoke and mist
  if (!_softTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); _softTex = new THREE.CanvasTexture(c); }
  const g = new THREE.BufferGeometry(), p = [], c = [], s = [];
  for (const q of pts) { p.push(q[0], q[1], q[2]); c.push(...(q[4] || col)); s.push(q[3]); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { uTex: { value: _softTex }, uOp: { value: opacity }, uH: { value: innerHeight }, uSun: U.uSun, uSunCol: U.uSunCol, uAmb: U.uAmb, uFogD: U.uFogD }, transparent: true, depthWrite: false,
    vertexShader: `attribute float aS; attribute vec3 color; uniform float uH, uFogD; uniform vec3 uSun, uSunCol, uAmb; varying vec3 vC; varying float vF;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){ vec4 w=modelMatrix*vec4(position,1.0); vec2 cd=w.xz-cameraPosition.xz; w.y-=dot(cd,cd)*7.848e-8; vec4 mv=viewMatrix*w; gl_Position=projectionMatrix*mv;
        float d=length(mv.xyz); gl_PointSize=min(aS*uH*0.9/d, 900.0); vC=color*(uAmb*1.6+uSunCol*max(uSun.y,0.0)*0.9); vF=exp(-d*uFogD*0.8);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `uniform sampler2D uTex; uniform float uOp; varying vec3 vC; varying float vF;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        float a=texture2D(uTex,gl_PointCoord).a*uOp*vF; if(a<0.01) discard; gl_FragColor=vec4(vC,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const pts2 = new THREE.Points(g, m); pts2.frustumCulled = false; pts2.renderOrder = 2; I.group.add(pts2); return pts2;
}
function smoke(I, x, z, rng, n) { // plumes drifting downwind
  const pts = [];
  for (let c = 0; c < n; c++) {
    const ox = x + (rng() - 0.5) * 500, oz = z + (rng() - 0.5) * 500, oy = hL(I, ox, oz);
    for (let k = 0; k < 40; k++) { const t = k / 39; pts.push([ox + t * t * 420 + (rng() - 0.5) * 30 * (1 + t * 3), oy + 8 + t * 360 + (rng() - 0.5) * 20, oz + t * t * 560 + (rng() - 0.5) * 30 * (1 + t * 3), 30 + t * 170, jit(srgb(0.34, 0.31, 0.29), rng, 0.2)]); }
  }
  softPuffs(I, pts, null, 0.5);
}
function buildMyth(rng) {
  const archMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }));
  const metalMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.9 }));
  const bags = new Map(), metal = new Map();
  const bagOf = (I, m = bags) => { if (!m.has(I)) m.set(I, new Bag()); return m.get(I); };
  const G = I => ({ push: o => glowPts.push(Object.assign({ isl: I }, o)) });
  const onCoast = (X, d) => { const I = coastTile(X), Z = mythCoastZ(X) - d; return [I, X - I.x, Z - I.z]; };
  const byMyth = id => ISL.find(I => I.myth === id);
  MAP.landmarks = {};

  // --- the mainland: Troy, Ismaros, the giants' harbour, cities and cape temples
  { // Troy burning on its hill, the horse on the beach, the Achaean ships drawn up on the shore
    const [I, lx, lz] = onCoast(36200, 900), B = bagOf(I), g = G(I);
    bigCity(B, I, lx, lz, 380, 260, rng, g, { burning: 1, burnt: 1, wallH: 16, wallT: 6, wallCol: PAL.dark, walls: [PAL.ochre, srgb(0.78, 0.66, 0.5), PAL.stone], tW: 26, tL: 52, tH: 11 });
    for (let k = 0; k < 9; k++) { const a = rng() * 6.283, r = rng() * 300; fire(g, lx + Math.cos(a) * r, hL(I, lx + Math.cos(a) * r, lz + Math.sin(a) * r) + 14, lz + Math.sin(a) * r, rng, 2.2); }
    // horse
    const hx = lx - 120, hz = lz + 560, hh = Math.max(0.5, hL(I, hx, hz)), ry = 0.35, W = PAL.wood, W2 = PAL.wood2;
    const P = (ox, oy, oz) => { const [dx, dz] = rotXZ(ox, oz, ry); return [hx + dx, hh + oy, hz + dz]; };
    let p = P(0, 0, 0); B.add(GE.box, p[0], p[1], p[2], ry, 6.5, 1, 13, W2);
    for (const [ox, oz] of [[-3.4, -4.5], [3.4, -4.5], [-3.4, 4.5], [3.4, 4.5]]) { p = P(ox, 0.9, oz); B.add(GE.cyl, p[0], p[1], p[2], ry + Math.PI / 2, 1, 0.5, 1, W2, 0, Math.PI / 2); }
    for (const [ox, oz] of [[-1.6, -3.8], [1.6, -3.8], [-1.6, 3.6], [1.6, 3.6]]) { p = P(ox, 1, oz); B.add(GE.box, p[0], p[1], p[2], ry, 1.3, 6, 1.3, W); }
    p = P(0, 6.6, 0); B.add(GE.box, p[0], p[1], p[2], ry, 4.4, 4.6, 11, W);
    p = P(0, 9.5, -5.2); B.add(GE.box, p[0], p[1], p[2], ry, 2.6, 7, 2.8, W, -0.45);
    p = P(0, 15.0, -8.2); B.add(GE.box, p[0], p[1], p[2], ry, 2.4, 2.3, 5.2, W, 0.35);
    for (const sd of [-0.7, 0.7]) { p = P(sd, 16.6, -6.6); B.add(GE.box, p[0], p[1], p[2], ry, 0.4, 1.2, 0.5, W2); }
    p = P(0, 12.4, -5.6); B.add(GE.box, p[0], p[1], p[2], ry, 0.6, 3.5, 3.5, W2, -0.4);
    p = P(0, 6.2, 5.6); B.add(GE.box, p[0], p[1], p[2], ry, 0.9, 4.5, 0.9, W2, -0.5);
    for (let k = 0; k < 5; k++) { p = P(0, 7 + k * 0.9, -3 + k * 1.2); B.add(GE.box, p[0], p[1], p[2], ry, 4.6, 0.12, 0.25, W2); }
    // ships on the beach, sterns to the land
    for (let k = 0; k < 22; k++) { const X = 33200 + k * 140 + rng() * 40, [, sx, sz] = onCoast(X, 18 + rng() * 25); if (Math.abs(X - 36200) < 300) continue; ship(B, sx, Math.max(0.2, hL(I, sx, sz)) + 0.6, sz, Math.PI + (rng() - 0.5) * 0.25, 1, rng, { noMast: rng() < 0.4 }); }
    smoke(I, lx, lz, rng, 6);
    MAP.landmarks.troy = [I.x + lx, I.z + lz];
  }
  { const [I, lx, lz] = onCoast(30400, 700); bigCity(bagOf(I), I, lx, lz, 230, 70, rng, G(I), { wallCol: srgb(0.55, 0.5, 0.42), tW: 14, tL: 26, tH: 7 }); }
  { // Telepylos: giant-sized city around the cliff-ringed harbour
    const X = MYTH_HARBOR.x, [I, lx, lz] = onCoast(X, 950), B = bagOf(I), g = G(I);
    for (let k = 0; k < 4; k++) { const a = -0.6 - k * 0.65, rr = 900; houses(B, I, lx + Math.cos(a) * rr, lz + Math.sin(a) * rr * 0.8, 200, 14, rng, { scale: 2.6, flat: 1, walls: [PAL.stone, PAL.dark] }); }
    for (const sd of [-1, 1]) { const [, tx, tz] = onCoast(X + sd * 170, -10); B.add(GE.cyl, tx, hL(I, tx, tz) - 2, tz, 0, 9, 34, 9, PAL.dark); fire(g, tx, hL(I, tx, tz) + 36, tz, rng, 1.4); }
    for (let k = 0; k < 5; k++) { const a = rng() * 6.283, rr = rng() * 300; ship(B, lx + Math.cos(a) * rr, -0.6, lz + Math.sin(a) * rr, rng() * 6.283, 1.0, rng); }
    MAP.landmarks.laes = [I.x + lx, I.z + lz];
  }
  // generic cities along the coast, some with theatres and harbours
  for (const [X, R, n, th, hb] of [[23800, 300, 150, 0, 1], [16200, 220, 80, 0, 0], [2600, 520, 420, 1, 1], [-12800, 340, 200, 0, 1], [-19800, 560, 460, 1, 1], [-28400, 380, 220, 1, 0], [-38000, 300, 150, 0, 1]]) {
    const [I, lx, lz] = onCoast(X, R + 120); bigCity(bagOf(I), I, lx, lz, R, n, rng, G(I), { theatre: th, harbour: hb, ships: 6, tW: R > 450 ? 31 : 22, tL: R > 450 ? 68 : 44, tH: R > 450 ? 11 : 9 });
  }
  { // giant statues: a bronze warrior above the great city, Poseidon guarding the way to the strait
    let [I, lx, lz] = onCoast(3800, 160); statue(bagOf(I, metal), I, lx, lz, 0, 62, 'hoplite', rng, G(I));
    [I, lx, lz] = onCoast(-4300, 90); statue(bagOf(I), I, lx, lz, 0.25, 74, 'poseidon', rng, G(I)); fire(G(I), lx, hL(I, lx, lz) + 10, lz + 30, rng, 1);
  }
  // temples of Poseidon on the capes that stick out furthest
  { const caps = []; for (let X = -40000; X < 40000; X += 200) { const z = mythCoastZ(X); if (z > mythCoastZ(X - 1200) + 120 && z > mythCoastZ(X + 1200) + 120) caps.push([X, z]); }
    const used = [36200, 30400, MYTH_HARBOR.x, 23800, 16200, 2600, -12800, -19800, -28400, -38000, -7200, 3800, -4300];
    let n = 0; for (const [X] of caps) { if (n >= 6 || used.some(u => Math.abs(u - X) < 2600)) continue; used.push(X); n++; const [I, lx, lz] = onCoast(X, 110); temple(bagOf(I), I, lx, lz, 0, 14, 30, 7.5, 6, 13, { rng, ruin: n % 3 === 2 }); fire(G(I), lx, hL(I, lx, lz) + 10, lz + 22, rng, 0.8); }
  }

  // --- the episode islands
  for (const I of ISL) {
    if (!I.myth) continue;
    const B = bagOf(I), g = G(I), M = I.myth;
    const shoreToward = (tx, tz, hmax = 40) => { const dx = tx - I.x, dz = tz - I.z, L = Math.hypot(dx, dz); let r = 0; while (r < I.E && hL(I, dx / L * r, dz / L * r) > hmax) r += 10; return [dx / L * r, dz / L * r]; };
    if (M === 'lotus') {
      for (let k = 0; k < 420; k++) { const lx = (rng() * 2 - 1) * I.R, lz = (rng() * 2 - 1) * I.R * 0.7, h = hL(I, lx, lz); if (h < 2 || h > 30) continue; B.add(GE.blob, lx, h + 2.5, lz, 0, 2 + rng() * 2.5, 1.6 + rng() * 1.5, 2 + rng() * 2.5, jit(rng() < 0.5 ? srgb(0.9, 0.55, 0.62) : srgb(0.95, 0.82, 0.4), rng, 0.08)); }
      houses(B, I, 0, 0, 260, 14, rng, { flat: 1, walls: [PAL.ochre, srgb(0.7, 0.6, 0.45)] });
    } else if (M === 'cyclops') {
      // cave facing the route (north), boulder, stone pen, sheep
      let cave = null;
      for (let r = I.E; r > 0; r -= 6) { const h = hL(I, 0, -r); if (h > 45) { cave = [0, -r + 25, hL(I, 0, -r + 25)]; break; } }
      if (cave) {
        const [cx, cz, ch] = cave; B.add(GE.half, cx, ch - 8, cz - 10, Math.PI, 40, 46, 1, PAL.cave); B.add(GE.arch, cx, ch - 8, cz - 11, Math.PI, 43, 48, 26, PAL.stone);
        B.add(GE.rock, cx + 34, ch - 4, cz - 14, rng() * 3, 12, 11, 12, PAL.stone);
        for (let k = 0; k < 26; k++) { const a = Math.PI * 0.15 + k / 26 * Math.PI * 0.7, px = cx + Math.cos(a) * 60, pz = cz - 30 - Math.sin(a) * 45; B.add(GE.rock, px, hL(I, px, pz) + 1, pz, rng() * 3, 3 + rng() * 2, 3 + rng() * 2, 3 + rng() * 2, jit(PAL.stone, rng)); }
        I.cave = [cx, ch, cz - 6];
      }
      for (let k = 0; k < 180; k++) { const lx = (rng() * 2 - 1) * I.R, lz = (rng() * 2 - 1) * I.R, h = hL(I, lx, lz); if (h < 15 || h > 250 || Math.hypot(...gradL(I, lx, lz)) > 0.45) continue; const ry = rng() * 6.28; B.add(GE.blob, lx, h + 0.7, lz, ry, 0.6, 0.55, 0.9, jit(PAL.sheep, rng, 0.05)); const [hx, hz] = rotXZ(0, 0.85, ry); B.add(GE.blob, lx + hx, h + 0.9, lz + hz, ry, 0.25, 0.28, 0.35, srgb(0.15, 0.13, 0.12)); }
    } else if (M === 'aeolus') {
      const MB = bagOf(I, metal), n = 90, P = [];
      for (let k = 0; k <= n; k++) { const a = k / n * 6.283; let r = 0, last = [0, 0, I.peak]; while (r < I.E) { const lx = Math.cos(a) * r, lz = Math.sin(a) * r, h = hL(I, lx, lz); if (h < I.peak * 0.74) break; last = [lx, lz, h]; r += 6; } P.push(last); }
      for (let k = 0; k < n; k++) { const [x1, z1, h1] = P[k], [x2, z2, h2] = P[k + 1], lo = Math.min(h1, h2); MB.add(GE.box, (x1 + x2) / 2, lo - 2, (z1 + z2) / 2, Math.atan2(x2 - x1, z2 - z1), 2.2, 16 + Math.abs(h1 - h2), Math.hypot(x2 - x1, z2 - z1) + 1.5, PAL.bronze); if (k % 6 === 0) MB.add(GE.cyl, x1, h1 - 2, z1, 0, 3.4, 22, 3.4, PAL.bronze); }
      const pt = temple(B, I, 0, 0, 0.4, 26, 44, 11, 8, 15, { rng, roof: PAL.gold });
      houses(B, I, 0, 0, 340, 30, rng, { walls: [PAL.marble, PAL.lime] });
      g.push({ x: 0, y: pt + 3, z: 0, c: [1, 0.8, 0.5], size: 24, mode: 0, per: 1, ph: 0 });
      { // a collar of cloud around the cliffs so the island seems to float
        const mist = []; for (let k = 0; k < 260; k++) { const a = k / 260 * 6.283, [ex, ez] = P[Math.floor(k / 260 * n)], o = 1.04 + rng() * 0.12; mist.push([ex * o, I.peak * (0.05 + rng() * 0.3), ez * o, 70 + rng() * 80]); }
        softPuffs(I, mist, [0.95, 0.95, 0.95], 0.55);
      }
    } else if (M === 'circe') {
      const [sx, sz] = shoreToward(I.x, I.z - 4000, 60), cx = sx * 0.55, cz = sz * 0.55, h = hL(I, cx, cz);
      B.add(GE.box, cx, h - 4, cz, 0.3, 46, 18, 30, jit(PAL.stone, rng)); B.add(GE.prism, cx, h + 14, cz, 0.3, 47, 8, 31, PAL.terra);
      B.add(GE.box, cx, h - 2, cz + 26, 0.3, 30, 7, 2, PAL.stone); temple(B, I, cx + 50, cz + 10, 0.3, 12, 22, 6, 4, 8, { rng });
      g.push({ x: cx, y: h + 12, z: cz, c: [1, 0.6, 0.3], size: 10, mode: 2, per: 5, ph: 0.3 });
      I.palace = [cx, h, cz];
    } else if (M === 'sirens') {
      for (const J of ISL.filter(J => J.myth === 'sirens' || (J.quiet && Math.hypot(J.x - I.x, J.z - I.z) < 2500))) {
        const BJ = bagOf(J); for (let k = 0; k < 160; k++) { const lx = (rng() * 2 - 1) * J.R, lz = (rng() * 2 - 1) * J.R, h = hL(J, lx, lz); if (h < 1.5 || Math.hypot(...gradL(J, lx, lz)) > 0.9) continue; BJ.add(GE.blob, lx, h + 0.3, lz, 0, 0.7 + rng(), 0.4, 0.7 + rng(), jit([srgb(0.95, 0.9, 0.85), srgb(0.95, 0.5, 0.6), srgb(0.95, 0.85, 0.3), srgb(0.6, 0.5, 0.9)][k % 4], rng, 0.05)); }
      }
    } else if (M === 'scylla') {
      let cave = null; for (let r = I.E; r > 0; r -= 6) { const h = hL(I, 0, r); if (h > 75) { cave = [0, r - 20, hL(I, 0, r - 20)]; break; } }
      if (cave) { const [cx, cz, ch] = cave, cy = ch - 40, czz = cz + 40; B.add(GE.half, cx, cy, czz, 0, 26, 34, 1, PAL.cave); B.add(GE.arch, cx, cy, czz + 1, 0, 28, 34, 20, PAL.dark); I.cave = [cx, cy + 14, czz - 6]; }
    } else if (M === 'charybdis') {
      let top = [0, 0, -1]; for (let t = 0; t < 200; t++) { const lx = (rng() * 2 - 1) * I.R, lz = (rng() * 2 - 1) * I.R * 0.6, h = hL(I, lx, lz); if (h > top[2]) top = [lx, lz, h]; }
      B.add(GE.cyl, top[0], top[2] - 1, top[1], 0, 1.4, 9, 1.4, PAL.wood2, 0.15); B.add(GE.blob, top[0] + 1.2, top[2] + 10, top[1], 0, 13, 5, 11, PAL.leaf);
      I.whirl = [0, -I.R / I.asp - 380]; // in the strait, north of the rock
    } else if (M === 'helios') {
      const pt = temple(B, I, 0, 0, 0.6, 18, 34, 9, 6, 13, { rng, roof: PAL.gold, frieze: srgb(0.85, 0.6, 0.2) });
      for (let k = 0; k < 140; k++) { const lx = (rng() * 2 - 1) * I.R, lz = (rng() * 2 - 1) * I.R, h = hL(I, lx, lz); if (h < 6 || h > 120 || Math.hypot(...gradL(I, lx, lz)) > 0.35) continue; const ry = rng() * 6.28, c = jit(PAL.gold, rng, 0.08); B.add(GE.blob, lx, h + 1.1, lz, ry, 0.75, 0.75, 1.4, c); const [hx, hz] = rotXZ(0, 1.45, ry); B.add(GE.blob, lx + hx, h + 1.5, lz + hz, ry, 0.38, 0.42, 0.55, c); for (const sd of [-1, 1]) { const [ox, oz] = rotXZ(sd * 0.32, 1.65, ry); B.add(GE.cone, lx + ox, h + 1.9, lz + oz, ry, 0.07, 0.5, 0.07, srgb(0.95, 0.9, 0.7), 0, -sd * 0.7); } }
      g.push({ x: 0, y: pt + 2, z: 0, c: [1, 0.85, 0.45], size: 22, mode: 0, per: 1, ph: 0 });
    } else if (M === 'calypso') {
      const [sx, sz] = shoreToward(I.x, I.z - 4000, 25), cx = sx * 0.8, cz = sz * 0.8, h = hL(I, cx, cz), ry = Math.atan2(sx, sz);
      const [ox, oz] = rotXZ(0, 6, ry); B.add(GE.half, cx + ox, h - 1, cz + oz, ry, 11, 12, 1, PAL.cave); B.add(GE.arch, cx + ox, h - 1, cz + oz, ry, 12, 13, 10, PAL.stone);
      B.add(GE.rock, cx, h - 4, cz, ry, 22, 20, 14, PAL.stone);
      for (let k = 0; k < 40; k++) { const t = (k / 40 - 0.5) * 22, [vx, vz] = rotXZ(t, 7.5, ry), L = 3 + rng() * 9; B.add(GE.box, cx + vx, h + 12 - L, cz + vz, ry, 0.35, L, 0.35, PAL.vine); if (rng() < 0.6) B.add(GE.blob, cx + vx, h + 12 - L, cz + vz, 0, 0.6, 0.6, 0.6, rng() < 0.3 ? srgb(0.3, 0.1, 0.35) : PAL.vine); }
      for (let k = 0; k < 120; k++) { const lx = (rng() * 2 - 1) * I.R, lz = (rng() * 2 - 1) * I.R, hh = hL(I, lx, lz); if (hh < 2 || hh > 40) continue; B.add(GE.blob, lx, hh + 0.2, lz, 0, 1 + rng(), 0.35, 1 + rng(), jit(rng() < 0.5 ? srgb(0.55, 0.45, 0.85) : srgb(0.95, 0.92, 0.85), rng, 0.05)); }
      g.push({ x: cx + ox, y: h + 3, z: cz + oz, c: [1, 0.7, 0.4], size: 8, mode: 2, per: 6, ph: 0.2 });
    } else if (M === 'phaeacia') {
      const [sx, sz] = shoreToward(I.x - 3000, I.z - 3000, 30), cx = sx * 0.78, cz = sz * 0.78;
      const top = bigCity(B, I, cx, cz, 560, 480, rng, g, { theatre: 1, harbour: 1, ships: 14, tW: 32, tL: 70, tH: 12, roof: PAL.terra });
      if (top.mouth) { const m = top.mouth, H = Math.max(110, (m.half + 8) / 0.3); statue(bagOf(I, metal), I, m.x, m.z, m.ry + Math.PI / 2, H, 'colossus', rng, g); MAP.landmarks.colossus = [I.x + m.x, I.z + m.z]; }
      const MB = bagOf(I, metal), [px, pz] = [top[0] + 70, top[1] + 30], ph = hL(I, px, pz);
      B.add(GE.box, px, ph - 4, pz, 0.2, 60, 16, 44, PAL.marble); MB.add(GE.box, px, ph + 12, pz, 0.2, 61, 1.4, 45, PAL.bronze); B.add(GE.prism, px, ph + 13.4, pz, 0.2, 62, 7, 46, PAL.terra);
      MB.add(GE.box, px + 22, ph - 1, pz + 6, 0.2, 0.6, 9, 6, PAL.gold);
    } else if (M === 'ithaca') {
      const [sx, sz] = shoreToward(I.x + 2000, I.z - 3000, 30), cx = sx * 0.6, cz = sz * 0.6;
      bigCity(B, I, cx, cz, 220, 70, rng, g, { harbour: 1, ships: 3, wallH: 6, tW: 12, tL: 22, tH: 6 });
      let top = [0, 0, -1]; for (let t = 0; t < 300; t++) { const a = rng() * 6.283, rr = 200 + rng() * 500, lx = cx + Math.cos(a) * rr, lz = cz + Math.sin(a) * rr, h = hL(I, lx, lz); if (h > top[2] && Math.hypot(...gradL(I, lx, lz)) < 0.25) top = [lx, lz, h]; }
      const [px, pz, ph] = top; B.add(GE.box, px, ph - 4, pz, 0.5, 40, 13, 26, jit(PAL.ochre, rng)); B.add(GE.roof, px, ph + 9, pz, 0.5, 42, 9, 28, PAL.terra);
      cityWall(B, I, px, pz, 42, rng, { h: 5, t: 2 }); g.push({ x: px, y: ph + 12, z: pz, c: [1, 0.66, 0.32], size: 14, mode: 2, per: 5, ph: 0.6 });
      I.palace = [px, ph, pz];
    }
  }
  for (const [I, B] of bags) { const m = B.mesh(archMat); if (m) I.group.add(m); }
  for (const [I, B] of metal) { const m = B.mesh(metalMat); if (m) I.group.add(m); }
}
