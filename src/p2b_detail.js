
// ---------- near-land detail
// The island meshes from buildIslands are a coarse grid (one vertex every 6–40 m). Around the camera the land is
// re-meshed in tiles at a few metres per vertex: smooth bicubic shape + crags, hummocks, shore boulders, finer colour,
// and small rocks and shrubs baked into the same mesh. Every tile vertex also carries the coarse mesh's height, normal
// and colour (aCo, aCc); the vertex shader morphs to them between DET.r0 and DET.r1 from the camera, so the outer ring of
// tiles is identical to the coarse mesh and there is no popping. Under each finished tile the coarse mesh's triangles
// are left out of its index (cutBase). Tiles are built a few milliseconds per frame (a generator), nearest first.
const DET = {
  step: LOWQ ? 5 : 3, tile: 180, r0: LOWQ ? 110 : 190, r1: LOWQ ? 250 : 420, budget: LOWQ ? 2.5 : 4,
  rocks: LOWQ ? 60 : 170, shrubs: LOWQ ? 110 : 300, trees: LOWQ ? 90 : 220, mat: null, gen: null,
};
let DET_TEX = null;
// shared by the coarse island mesh and the detail tiles
const LAND_U = { uOrg: { value: new THREE.Vector2() }, uLod: { value: new THREE.Vector2(DET.r0, DET.r1) }, uDet: { value: null }, uRock: { value: new THREE.Vector3() }, uRockN: { value: new THREE.Vector3() } };
const LAND_ROCK = { // rock colour (sRGB), and the slope it takes over at: [ny all rock, ny no rock, lowest height]
  med: [[0.6, 0.58, 0.53], [0.64, 0.79, 1.4]], greek: [[0.64, 0.6, 0.52], [0.64, 0.79, 1.4]],
  tropic: [[0.27, 0.25, 0.23], [0.58, 0.72, 4]], arctic: [[0.3, 0.295, 0.3], [0.5, 0.64, 1]],
};
function landStyle(style) {
  const [c, n] = LAND_ROCK[style] || LAND_ROCK.med;
  LAND_U.uRock.value.set(...srgb(...c)); LAND_U.uRockN.value.set(...n);
  LAND_U.uDet.value = DET_TEX || (DET_TEX = detailTexture());
}
// cheap per-pixel land shading on top of the baked vertex colours, for both the coarse mesh and the detail tiles:
// - rock outcrops: steep ground turns to rock per pixel with a noisy edge (the vertex colours only blend it every 6-40 m), with strata
// - ground grain beyond the detail tiles, continuing the detail texture's large patches out to a few kilometres
// - a wet band at the waterline that rises and falls with the swash: darker and glossy (it reflects the sky)
// and the rim light (land against a low sun)
function landExtra(sh, detail) {
  for (const k in LAND_U) sh.uniforms[k] = LAND_U[k];
  sh.uniforms.uWindV = U.uWindV; sh.uniforms.uTime = U.uTime;
  sh.fragmentShader = `${detail ? '' : 'uniform vec2 uLod, uOrg; '}uniform vec3 uRock, uRockN; uniform vec4 uWindV; uniform float uTime;${detail ? ' varying float vObj;' : ' uniform sampler2D uDet;'}\n` + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { vec3 nwL = inverseTransformDirection(normal, viewMatrix), cvL = vWP - cameraPosition;
      float dL = length(cvL), yL = vWP.y + dot(cvL.xz, cvL.xz) * 7.848e-8; // height above the sea (curvature undone)
      vec2 qL = vWP.xz + uOrg; float oL = ${detail ? '1.0 - vObj' : '1.0'}; // not on the baked trees and shrubs
      vec4 nA = texture2D(uDet, qL / 48.0 + 0.19), nB = texture2D(uDet, qL / 12.0 + 0.53);
      float nz = nA.b * 0.65 + nB.g * 0.35 - 0.5;
      float rk = smoothstep(uRockN.y, uRockN.x, nwL.y + nz * 0.28);
      rk = smoothstep(0.42, 0.62, rk) * smoothstep(uRockN.z, uRockN.z + 2.0, yL) * (1.0 - smoothstep(5000.0, 9000.0, dL)) * oL;
      vec3 lw = vec3(0.2126, 0.7152, 0.0722);
      vec3 rc = uRock * clamp(dot(diffuseColor.rgb, lw) / dot(uRock, lw), 0.62, 1.0) * (0.9 + 0.1 * sin(yL * 1.3 + nz * 6.0) + nz * 0.35);
      diffuseColor.rgb = mix(diffuseColor.rgb, rc, rk * 0.85);
      vec4 gC = texture2D(uDet, qL / 160.0 + 0.71);
      float gw = smoothstep(uLod.x * 0.5, uLod.y * 0.9, dL) * (1.0 - smoothstep(2500.0, 7000.0, dL)) * oL, st = smoothstep(0.8, 0.5, nwL.y);
      diffuseColor.rgb *= 1.0 + gw * ((gC.b - 0.5) * 0.3 + (nA.r - 0.5) * 0.3 * (1.0 - smoothstep(500.0, 1800.0, dL)) + (gC.a - 0.5) * 2.0 * (1.0 - st) * vec3(0.12, 0.05, -0.12));
      float run = 0.3 + 0.055 * clamp(uWindV.z, 0.0, 14.0), top = run * (0.68 + 0.32 * sin(uTime * 0.42 + qL.x * 0.01309 + qL.y * 0.01091 + nz * 3.0));
      float wet = smoothstep(top + 0.25, top - 0.15, yL) * smoothstep(-1.0, -0.4, yL) * (1.0 - smoothstep(900.0, 2500.0, dL));
      diffuseColor.rgb *= 1.0 - 0.4 * wet; roughnessFactor = mix(roughnessFactor, 0.28, wet); }`);
  rimLight(sh, '0.4', '3.0');
}
function detailTexture() { // tiling noise: R fine grain, G small clumps, B mid patches, A dry/lush; each channel tiles with the texture
  const n = 256, d = new Uint8Array(n * n * 4);
  const tnoise = (x, y, cells, s) => { // value noise that wraps every `cells` cells
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const h = (a, b) => hash2(((a % cells) + cells) % cells, ((b % cells) + cells) % cells, s);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), e = h(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
  };
  const tfbm = (x, y, c0, s) => { let t = 0, a = 0.5, w = 0; for (let o = 0, c = c0; o < 4; o++, c *= 2) { t += a * tnoise(x * c, y * c, c, s + o); w += a; a *= 0.5; } return t / w; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, k = (y * n + x) * 4;
    d[k] = 255 * tfbm(u, v, 32, 11); d[k + 1] = 255 * tfbm(u, v, 12, 23); d[k + 2] = 255 * tfbm(u, v, 5, 37); d[k + 3] = 255 * tfbm(u, v, 3, 41);
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LOWQ ? 2 : 4; t.needsUpdate = true;
  return t;
}
function detailMaterial() {
  DET.org = LAND_U.uOrg;
  const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: MAP.style === 'arctic' ? 0.8 : 0.95, metalness: 0 }), sh => {
    landExtra(sh, true);
    sh.vertexShader = 'attribute vec4 aCo; attribute vec3 aCc; uniform vec2 uLod; varying float vObj;\n' + SWAY_GLSL + '\n' + sh.vertexShader
      .replace('#include <color_vertex>', `#include <color_vertex>
        float lodD = length((modelMatrix * vec4(position, 1.0)).xz - cameraPosition.xz), lodM = smoothstep(uLod.x, uLod.y, lodD);
        bool lodS = aCo.x < -15000.0, lodT = !lodS && aCo.x < -5000.0; // a baked shrub / tree; a tree sinks into the ground only at the far edge, where the island's own trees take over
        float lodY = lodS ? aCo.x + 20000.0 : lodT ? aCo.x + 10000.0 : aCo.x, lodMY = lodT ? smoothstep(uLod.y * 0.75, uLod.y, lodD) : lodM;
        vColor.rgb = mix(vColor.rgb, aCc, lodM); vObj = lodS || lodT ? 1.0 : 0.0;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(normal, aCo.yzw, lodM));')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position.x, mix(position.y, lodY, lodMY), position.z);
        if (lodS || lodT) transformed.xz += sway(position.xz, max(position.y - lodY, 0.0), lodS ? 6.0 : 1.0) * (1.0 - lodMY); // the tile is island-local and unrotated`);
    // per-pixel ground texture near the camera: grain, clumps, dry patches and a bump, projected along cliff faces
    sh.fragmentShader = 'uniform vec2 uLod, uOrg; uniform sampler2D uDet;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { // no branches here: the bump needs screen-space derivatives
        float fd = 1.0 - smoothstep(uLod.x * 0.5, uLod.y * 0.9, length(vWP - cameraPosition)), fp = length(fwidth(vWP));
        vec3 nw = inverseTransformDirection(normal, viewMatrix), q = vec3(vWP.x + uOrg.x, vWP.y, vWP.z + uOrg.y);
        float steep = smoothstep(0.8, 0.5, nw.y);
        #ifdef DET_LQ
          vec4 a = texture2D(uDet, q.xz / 9.0), b = texture2D(uDet, q.xz / 36.0 + 0.37);
        #else // triplanar, so cliffs are not smeared
          vec3 tw = pow(abs(nw), vec3(4.0)); tw /= tw.x + tw.y + tw.z;
          vec4 a = texture2D(uDet, q.xz / 9.0) * tw.y + texture2D(uDet, q.zy / 9.0) * tw.x + texture2D(uDet, q.xy / 9.0) * tw.z;
          vec4 b = texture2D(uDet, q.xz / 36.0 + 0.37) * tw.y + texture2D(uDet, q.zy / 36.0 + 0.37) * tw.x + texture2D(uDet, q.xy / 36.0 + 0.37) * tw.z;
        #endif
        vec4 c = texture2D(uDet, q.xz / 160.0 + 0.71);
        float g = a.r * 0.45 + b.g * 0.35 + c.b * 0.2 - 0.5, dry = (c.a - 0.5) * 2.0 * (1.0 - steep);
        diffuseColor.rgb *= 1.0 + fd * (g * mix(1.1, 1.5, steep) + dry * vec3(0.12, 0.05, -0.12));
        float bh = fd * ((a.r - 0.5) * 0.18 * (1.0 - smoothstep(0.03, 0.1, fp)) + (b.g - 0.5) * 0.5 * (0.4 + steep) * (1.0 - smoothstep(0.2, 0.7, fp)));
        vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, normal), r2 = cross(normal, sx);
        float dt = dot(sx, r1) * faceDirection;
        normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(bh) * r1 + dFdy(bh) * r2));
      }`);
    if (LOWQ) sh.fragmentShader = '#define DET_LQ\n' + sh.fragmentShader;
  });
  m.customProgramCacheKey = () => 'landDetail';
  return m;
}
function detailReset() {
  DET.gen = null; DET.mat = detailMaterial();
  for (const I of ISL) {
    I.dC = Math.max(2, Math.round(DET.tile / I.st)); I.dS = Math.max(2, Math.min(12, Math.round(I.st / DET.step)));
    const TN = I.dTN = Math.ceil(I.N / I.dC), n1 = I.N + 1, mx = I.dMax = new Float32Array(TN * TN).fill(-99);
    for (let iy = 0; iy <= I.N; iy++) for (let ix = 0; ix <= I.N; ix++) {
      const h = I.H[iy * n1 + ix], tx = Math.min(TN - 1, ix / I.dC | 0), ty = Math.min(TN - 1, iy / I.dC | 0);
      for (const [a, b] of [[tx, ty], [tx - (ix % I.dC === 0 && tx > 0), ty], [tx, ty - (iy % I.dC === 0 && ty > 0)]]) mx[b * TN + a] = Math.max(mx[b * TN + a], h);
    }
    I.dTiles = new Map(); I.dReady = new Uint8Array(TN * TN); I.dDirty = 0;
  }
}
function coarseAt(I, ix, iy) { // coarse grid value, continuing past the grid edge for the mainland coast strips
  const N = I.N;
  // floored at -12: the sea floor is hidden anyway, and the 40 m drop-offs would make the spline overshoot onto the shore
  if (ix >= 0 && iy >= 0 && ix <= N && iy <= N) return Math.max(-12, I.H[iy * (N + 1) + ix]);
  return I.kind === 'coast' ? Math.max(-12, coastH(I.x - I.E + ix * I.st, I.z - I.E + iy * I.st)) : -12;
}
function catRom(p0, p1, p2, p3, t) { return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))); }
function bicubicI(I, fx, fz) { // smooth height between coarse vertices (grid units), overshoot limited to the cell's range
  const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, r = [0, 0, 0, 0];
  for (let j = 0; j < 4; j++) r[j] = catRom(coarseAt(I, ix - 1, iz + j - 1), coarseAt(I, ix, iz + j - 1), coarseAt(I, ix + 1, iz + j - 1), coarseAt(I, ix + 2, iz + j - 1), tx);
  const a = coarseAt(I, ix, iz), b = coarseAt(I, ix + 1, iz), c = coarseAt(I, ix, iz + 1), d = coarseAt(I, ix + 1, iz + 1);
  const lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d), m = 0.1 * (hi - lo);
  return Math.max(lo - m, Math.min(hi + m, catRom(r[0], r[1], r[2], r[3], tz)));
}
// what the coarse mesh shows at a local point: height, normal and colour interpolated over its triangle
function coarseMesh(I, lx, lz, out) {
  const N = I.N, n1 = N + 1, fx = Math.max(0, Math.min(N, (lx + I.E) / I.st)), fz = Math.max(0, Math.min(N, (lz + I.E) / I.st));
  const ix = Math.min(N - 1, fx | 0), iz = Math.min(N - 1, fz | 0), tx = fx - ix, tz = fz - iz, a = iz * n1 + ix, b = a + n1, c = b + 1, d = a + 1;
  let wa, wb, wc, wd; // PlaneGeometry splits each cell into (a,b,d) and (b,c,d)
  if (tx + tz <= 1) { wa = 1 - tx - tz; wb = tz; wd = tx; wc = 0; } else { wa = 0; wb = 1 - tx; wd = 1 - tz; wc = tx + tz - 1; }
  const H = I.H, Nn = I.base.attributes.normal.array, Cc = I.base.attributes.color.array;
  out[0] = H[a] * wa + H[b] * wb + H[c] * wc + H[d] * wd;
  for (let j = 0; j < 3; j++) { out[1 + j] = Nn[a * 3 + j] * wa + Nn[b * 3 + j] * wb + Nn[c * 3 + j] * wc + Nn[d * 3 + j] * wd; out[4 + j] = Cc[a * 3 + j] * wa + Cc[b * 3 + j] * wb + Cc[c * 3 + j] * wc + Cc[d * 3 + j] * wd; }
  return out;
}
function detailD(wx, wz, h, s, sd) { // metres added to the smooth height at a world point; s = slope
  const land = smooth(-5, 0, h);
  if (land <= 0) return 0;
  const n = fbm(wx / 40, wz / 40, sd, 3), fine = vnoise(wx / 6.5, wz / 6.5, sd + 80), rg = 1 - Math.abs(fbm(wx / 24, wz / 24, sd + 40, 4));
  const rock = smooth(0.35, 0.9, s), amp = 0.45 + 2.2 * rock;
  let d = n * amp + fine * (0.1 + 0.55 * rock) + rock * 5 * (rg * rg - 0.5) + 0.3 * amp * smooth(2, 6, h); // lifts a little inland so trees and houses on the coarse surface stay seated
  const shore = smooth(-3.5, -0.6, h) * (1 - smooth(1.5, 5, h)), rocky = smooth(0.12, 0.3, s + 0.15 * fbm(wx / 300, wz / 300, sd + 90, 2));
  if (shore * rocky > 0) d += shore * rocky * smooth(0.1, 0.45, fbm(wx / 11, wz / 11, sd + 60, 3)) * (1.6 + fine) * 1.6; // boulder heaps along rocky shores, none on beaches
  return d * land;
}
const ROCK_COL = { greek: [0.64, 0.6, 0.53], med: [0.6, 0.58, 0.54], arctic: [0.28, 0.28, 0.29], tropic: [0.25, 0.23, 0.22] };
const SHRUB_COL = { greek: [[0.25, 0.3, 0.13], [0.36, 0.38, 0.19]], med: [[0.17, 0.25, 0.09], [0.28, 0.35, 0.13]], tropic: [[0.14, 0.3, 0.08], [0.25, 0.42, 0.12]] };
function* detailTile(I, T) {
  const style = MAP.style, C = I.dC, S = I.dS, N = I.N, st = I.st, ss = st / S, E = I.E;
  const ix0 = T.tx * C, iy0 = T.ty * C, MX = Math.min(C, N - ix0) * S, MZ = Math.min(C, N - iy0) * S, W = MX + 3, HN = MZ + 3;
  const lx0 = -E + ix0 * st, lz0 = -E + iy0 * st, sd = I.seed * 7 + 1300;
  const base = new Float32Array(W * HN), det = new Float32Array(W * HN);
  for (let j = 0; j < HN; j++) { // smooth shape, with a one-vertex border for slopes and normals
    for (let i = 0; i < W; i++) base[j * W + i] = bicubicI(I, ix0 + (i - 1) / S, iy0 + (j - 1) / S);
    if (j % 4 === 3) yield;
  }
  for (let j = 0; j < HN; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i, h = base[k];
      if (h < -6) { det[k] = h; continue; }
      const i0 = i > 0 ? k - 1 : k, i1 = i < W - 1 ? k + 1 : k, j0 = j > 0 ? k - W : k, j1 = j < HN - 1 ? k + W : k;
      const L = v => Math.max(v, -0.5), s = Math.hypot((L(base[i1]) - L(base[i0])) / ((i1 - i0) * ss), (L(base[j1]) - L(base[j0])) / ((j1 - j0) / W * ss)); // slope of the land only
      det[k] = h + detailD(I.x + lx0 + (i - 1) * ss, I.z + lz0 + (j - 1) * ss, h, s, sd);
    }
    yield;
  }
  // surface vertices, then skirts (hang 3 m under the edge to hide cracks while neighbours are still building), then rocks and shrubs
  const NV = (MX + 1) * (MZ + 1), NS = 2 * (MX + MZ), rng = mulberry(I.seed * 7919 + T.tx * 131 + T.ty * 15443);
  const pos = [], nor = [], col = [], co = [], cc = [], idx = [], cm = [0, 0, 0, 0, 0, 0, 0];
  const push = (x, y, z, nx, ny, nz, r, g, b) => { pos.push(x, y, z); nor.push(nx, ny, nz); col.push(r, g, b); co.push(cm[0], cm[1], cm[2], cm[3]); cc.push(cm[4], cm[5], cm[6]); };
  const normalAt = (i, j, o) => { const k = (j + 1) * W + i + 1, nx = (det[k - 1] - det[k + 1]) / (2 * ss), nz = (det[k - W] - det[k + W]) / (2 * ss), l = Math.hypot(nx, 1, nz); o[0] = nx / l; o[1] = 1 / l; o[2] = nz / l; return o; };
  const nv = [0, 0, 0];
  for (let j = 0; j <= MZ; j++) {
    for (let i = 0; i <= MX; i++) {
      const lx = lx0 + i * ss, lz = lz0 + j * ss, h = det[(j + 1) * W + i + 1], wx = I.x + lx, wz = I.z + lz;
      normalAt(i, j, nv); coarseMesh(I, lx, lz, cm);
      const k = (j + 1) * W + i + 1, cav = (det[k - 1] + det[k + 1] + det[k - W] + det[k + W]) * 0.25 - h; // hollows and cracks darker, crests a touch lighter
      const c = islandColor(style, I, h, nv[1], lx, lz), m = (1 + smooth(0.3, 1.5, h) * (0.13 * vnoise(wx / 3.3, wz / 3.3, sd + 120) + 0.09 * vnoise(wx / 12, wz / 12, sd + 130)))
        * aoAt(I, lx, lz) * (h > 0.3 ? 1 - 0.42 * smooth(0.02, 0.5, cav) + 0.06 * smooth(0.02, 0.4, -cav) : 1);
      push(lx, h, lz, nv[0], nv[1], nv[2], c[0] * m, c[1] * m, c[2] * m);
    }
    yield;
  }
  const deep = k => pos[k * 3 + 1] < -3 && co[k * 4] < -3;
  for (let j = 0; j < MZ; j++) for (let i = 0; i < MX; i++) {
    const a = j * (MX + 1) + i, b = a + MX + 1, c = b + 1, d = a + 1;
    if (deep(a) && deep(b) && deep(c) && deep(d)) continue;
    idx.push(a, b, d, b, c, d);
  }
  const ring = [];
  for (let i = 0; i < MX; i++) ring.push(i);
  for (let j = 0; j < MZ; j++) ring.push(j * (MX + 1) + MX);
  for (let i = MX; i > 0; i--) ring.push(MZ * (MX + 1) + i);
  for (let j = MZ; j > 0; j--) ring.push(j * (MX + 1));
  ring.forEach(v => { // skirt vertex under each edge vertex
    for (let q = 0; q < 4; q++) cm[q] = co[v * 4 + q]; for (let q = 0; q < 3; q++) cm[4 + q] = cc[v * 3 + q];
    cm[0] -= 3; push(pos[v * 3], pos[v * 3 + 1] - 3, pos[v * 3 + 2], nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2], col[v * 3], col[v * 3 + 1], col[v * 3 + 2]);
  });
  for (let r = 0; r < NS; r++) {
    const a = ring[r], b = ring[(r + 1) % NS], sa = NV + r, sb = NV + (r + 1) % NS;
    if (deep(a) && deep(b)) continue;
    idx.push(a, sa, b, b, sa, sb, a, b, sa, b, sb, sa); // both windings: cheaper than working out which side faces out
  }
  yield;
  // rocks (faceted) and shrubs (round), baked in; far away they flatten into the coarse ground
  const sample = (lx, lz) => { // detailed height + normal at a point inside the tile
    const fx = (lx - lx0) / ss, fz = (lz - lz0) / ss, i = Math.min(MX - 1, fx | 0), j = Math.min(MZ - 1, fz | 0), tx = fx - i, tz = fz - j, k = (j + 1) * W + i + 1;
    return lerp(lerp(det[k], det[k + 1], tx), lerp(det[k + W], det[k + W + 1], tx), tz);
  };
  const rc = ROCK_COL[style] || ROCK_COL.med, sc = SHRUB_COL[style], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sv = new THREE.Vector3(), tmp = new THREE.Vector3();
  const blob = (x, y, z, rx, ry, rz, flat, c0, jit) => {
    e.set((rng() - 0.5) * 0.4, rng() * 6.283, (rng() - 0.5) * 0.4); q.setFromEuler(e); m4.compose(p.set(x, y, z), q, sv.set(rx, ry, rz));
    coarseMesh(I, x, z, cm); cm[0] -= flat ? 0.3 : 20000.3; // shrubs flagged (they sway)
    const vs = [];
    for (let k = 0; k < 12; k++) { const f = 1 + (rng() - 0.5) * jit; vs.push(tmp.set(ICO.v[k * 3] * f, ICO.v[k * 3 + 1] * f, ICO.v[k * 3 + 2] * f).applyMatrix4(m4).clone()); }
    const shade = () => { const t = rng() * 0.12 - 0.06; return [Math.max(0, c0[0] + t), Math.max(0, c0[1] + t), Math.max(0, c0[2] + t)].map(v => Math.pow(v, 2.2)); };
    if (flat) { // own vertices per face, face normals
      for (let f = 0; f < 60; f += 3) {
        const A = vs[ICO.f[f]], Bv = vs[ICO.f[f + 1]], Cv = vs[ICO.f[f + 2]], n = new THREE.Vector3().subVectors(Bv, A).cross(tmp.subVectors(Cv, A)).normalize(), c = shade(), b0 = pos.length / 3;
        for (const V of [A, Bv, Cv]) push(V.x, V.y, V.z, n.x, n.y, n.z, c[0], c[1], c[2]);
        idx.push(b0, b0 + 1, b0 + 2);
      }
    } else {
      const b0 = pos.length / 3, c = shade();
      vs.forEach(V => { const n = tmp.subVectors(V, p).normalize(); n.y = n.y * 0.6 + 0.4; n.normalize(); const k = 0.75 + 0.25 * Math.max(0, n.y); push(V.x, V.y, V.z, n.x, n.y, n.z, c[0] * k, c[1] * k, c[2] * k); });
      for (let f = 0; f < 60; f++) idx.push(b0 + ICO.f[f]);
    }
  };
  for (let t = 0; t < DET.rocks; t++) {
    const lx = lx0 + rng() * MX * ss, lz = lz0 + rng() * MZ * ss, h = sample(lx, lz);
    if (h < -1.2) continue;
    const ny = normalAt(Math.round((lx - lx0) / ss), Math.round((lz - lz0) / ss), nv)[1], steep = ny < 0.86, shore = h < 3;
    const pr = steep ? 0.5 : shore ? (style === 'tropic' && ny > 0.97 ? 0.03 : 0.35) : style === 'arctic' ? 0.4 : 0.07;
    if (rng() > pr) continue;
    const r = 0.35 + Math.pow(rng(), 2.2) * (shore ? 2.4 : 1.6), hy = r * (0.5 + rng() * 0.35);
    if (t % 40 === 0) yield;
    blob(lx, h - hy * 0.3, lz, r * (0.8 + rng() * 0.4), hy, r * (0.8 + rng() * 0.4), true, rc, 0.45);
  }
  if (sc) for (let t = 0; t < DET.shrubs; t++) {
    const lx = lx0 + rng() * MX * ss, lz = lz0 + rng() * MZ * ss, h = sample(lx, lz);
    if (h < (style === 'tropic' ? 2.6 : 1.8) || h > I.peak * 0.95) continue;
    if (normalAt(Math.round((lx - lx0) / ss), Math.round((lz - lz0) / ss), nv)[1] < 0.8) continue;
    if (style !== 'tropic' && fbm(lx / 260, lz / 260, I.seed + 300, 4) < (style === 'greek' ? 0.05 * (2 - (I.forest || 1)) - 0.18 : -0.2)) continue;
    const r = 0.5 + rng() * 1.2, k = rng(), c0 = sc[0].map((v, i) => lerp(v, sc[1][i], k));
    if (t % 60 === 0) yield;
    blob(lx, h - 0.15, lz, r * (0.8 + rng() * 0.4), r * (0.55 + rng() * 0.3), r * (0.8 + rng() * 0.4), false, c0, 0.3);
  }
  if (style !== 'arctic') { // extra trees near the boat, so woods look like woods up close
    const TR = style === 'tropic', top = style === 'greek' ? Math.min(I.peak * 0.9, 430) : I.peak * 0.9, nm = new THREE.Matrix3(), P = new THREE.Vector3(), Nv = new THREE.Vector3();
    for (let t = 0, nt = 0; t < DET.trees * 3 && nt < DET.trees; t++) {
      const lx = lx0 + rng() * MX * ss, lz = lz0 + rng() * MZ * ss, h = sample(lx, lz);
      if (h < 2.5 || h > top) continue;
      if (normalAt(Math.round((lx - lx0) / ss), Math.round((lz - lz0) / ss), nv)[1] < 0.75) continue;
      const d = TR ? smooth(5, 12, h) : forestAt(I, lx, lz);
      if (rng() > d * clumpAt(I, lx, lz) * 0.9 + 0.01) continue;
      const sp = TR ? 'broad' : treeKind(I, lx, lz, h, d, rng); if (!sp) continue;
      const G = treeGeoOf(sp, ''), gp = G.attributes.position.array, gn = G.attributes.normal.array, gc = G.attributes.color.array, gi = G.index.array;
      const H = lerp(TREE_SIZE[sp][0], TREE_SIZE[sp][1], Math.pow(rng(), 0.8)), W = H * lerp(TREE_WIDE[sp][0], TREE_WIDE[sp][1], rng());
      q.setFromAxisAngle(p.set(0, 1, 0), rng() * 6.28); m4.compose(p.set(lx, h - 0.3, lz), q, sv.set(W, H, W * (0.9 + rng() * 0.2))); nm.getNormalMatrix(m4);
      const tt = (TREE_TINT[sp][0] + rng() * TREE_TINT[sp][1]) * (0.55 + 0.45 * aoAt(I, lx, lz)), w = (rng() - 0.5) * 0.25, tn = tintAt(I, lx, lz), b0 = pos.length / 3;
      const tr = (TR ? [tt * lerp(0.6, 0.95, w + 0.5), tt * 1.25, tt * 0.6] : [tt * (1 + w), tt, tt * (1 - w * 0.6)]).map((v, i) => v * tn[i]);
      for (let k = 0; k < gp.length; k += 3) {
        P.set(gp[k], gp[k + 1], gp[k + 2]).applyMatrix4(m4); Nv.set(gn[k], gn[k + 1], gn[k + 2]).applyMatrix3(nm).normalize();
        const r = gc[k] * tr[0], g = gc[k + 1] * tr[1], b = gc[k + 2] * tr[2];
        cm[0] = h - 0.3 - 10000; cm[1] = Nv.x; cm[2] = Nv.y; cm[3] = Nv.z; cm[4] = r; cm[5] = g; cm[6] = b;
        push(P.x, P.y, P.z, Nv.x, Nv.y, Nv.z, r, g, b);
      }
      for (let k = 0; k < gi.length; k++) idx.push(b0 + gi[k]);
      if (++nt % 25 === 0) yield;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aCo', new THREE.Float32BufferAttribute(co, 4)); g.setAttribute('aCc', new THREE.Float32BufferAttribute(cc, 3));
  g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere.radius += 12;
  return new THREE.Mesh(g, DET.mat);
}
function tileDist(I, tx, ty, lx, lz) { // camera (island-local) to the nearest point of a tile
  const w = I.dC * I.st, x0 = -I.E + tx * w, z0 = -I.E + ty * w;
  return Math.hypot(Math.max(0, x0 - lx, lx - x0 - w), Math.max(0, z0 - lz, lz - z0 - w));
}
// ---------- drawing only the land in view
// Every island part (ground, each tree species, houses) is one mesh with bounds, so the ones out of view are skipped. The
// islands near the boat are too big for that to help much, so within BLK.near their ground and trees are drawn as a grid of
// blocks instead, each with bounds of its own (the same triangles and trees, just grouped). Far islands stay whole, which
// keeps the number of draw calls low. Bounds are padded for what the vertex shaders do: earth curvature and wind sway.
const BLK = { n: 5, near: 6000, far: 7000 };
const _bs = new THREE.Sphere();
function padSphere(s, d) { s.radius += 40 + (d + 2 * s.radius) ** 2 * 7.848e-8; } // d: how far away it can be while these bounds are in use
function blockGround(I, P) { // index lists per block; the vertices are shared
  const tri = I.tri, n1 = I.N + 1, B = BLK.n, C = I.dC, TN = I.dTN, pos = I.base.attributes.position.array, L = Array.from({ length: B * B }, () => ({ tri: [], tile: [] }));
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t], b = tri[t + 1], c = tri[t + 2], ix = Math.min(a % n1, b % n1, c % n1), iy = Math.min(a, b, c) / n1 | 0;
    const tx = Math.min(TN - 1, ix / C | 0), ty = Math.min(TN - 1, iy / C | 0), q = L[(ty * B / TN | 0) * B + (tx * B / TN | 0)]; // whole detail tiles, so cutBase touches few blocks
    q.tri.push(a, b, c); q.tile.push(ty * TN + tx);
  }
  return L.filter(q => q.tile.length).map(q => {
    const g = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3();
    for (const k in I.base.attributes) g.setAttribute(k, I.base.attributes[k]);
    for (const k of q.tri) box.expandByPoint(v.fromArray(pos, k * 3));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(q.tri), 1)); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); padSphere(g.boundingSphere, BLK.far + 2 * I.E);
    const m = new THREE.Mesh(g, P.m.material); m.userData = { tri: new Uint32Array(q.tri), tile: new Uint16Array(q.tile), tiles: new Set(q.tile) };
    I.group.add(m); return m;
  });
}
function blockTrees(I, P) { // the instances of one species, sorted into blocks
  const B = BLK.n, M = P.m.instanceMatrix.array, K = P.m.instanceColor && P.m.instanceColor.array, L = Array.from({ length: B * B }, () => []), at = v => Math.max(0, Math.min(B - 1, (v + I.E) / (2 * I.E) * B | 0));
  for (let k = 0; k < P.m0; k++) L[at(M[k * 16 + 14]) * B + at(M[k * 16 + 12])].push(k);
  return L.filter(l => l.length).map(l => {
    const m = new THREE.InstancedMesh(P.m.geometry, P.m.material, l.length), box = new THREE.Box3(), v = new THREE.Vector3();
    if (K) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(l.length * 3), 3);
    l.forEach((k, i) => {
      m.instanceMatrix.array.set(M.subarray(k * 16, k * 16 + 16), i * 16); if (K) m.instanceColor.array.set(K.subarray(k * 3, k * 3 + 3), i * 3);
      box.expandByPoint(v.fromArray(M, k * 16 + 12));
    });
    m.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); padSphere(m.boundingSphere, BLK.far + 2 * I.E); m.userData.box = box; I.group.add(m); return m;
  });
}
const boxDist = (b, x, z) => Math.hypot(Math.max(0, b.min.x - x, x - b.max.x), Math.max(0, b.min.z - z, z - b.max.z));
function landBlocks(I) { // near islands in blocks, far ones whole
  const d = I.camD, split = I.split ? d < BLK.far : d < BLK.near;
  if (I.wholeD === undefined || Math.abs(d - I.wholeD) > 2000) { // bounds of the whole parts, renewed as the distance (and so the curvature drop) changes
    I.wholeD = d;
    for (const P of I.parts) {
      if (!P.bs) { if (P.m.isInstancedMesh) { P.m0 = P.m.count; P.m.computeBoundingSphere(); P.bs = P.m.boundingSphere.clone(); } else { P.m.geometry.computeBoundingSphere(); P.bs = P.m.geometry.boundingSphere.clone(); } }
      padSphere(_bs.copy(P.bs), d + 2500 + 3 * I.E); (P.m.isInstancedMesh ? P.m : P.m.geometry).boundingSphere.copy(_bs);
    }
  }
  if (split === !!I.split) return;
  I.split = split; I.dDirty = 1;
  for (const P of I.parts) {
    if (P.whole) continue;
    if (split) P.blocks = P.m.isInstancedMesh ? blockTrees(I, P) : blockGround(I, P);
    else {
      for (const m of P.blocks) { I.group.remove(m); if (m.isInstancedMesh) m.dispose(); else { for (const k in I.base.attributes) m.geometry.deleteAttribute(k); m.geometry.dispose(); } } // the vertices belong to I.base
      P.blocks = null;
    }
    P.m.visible = !split;
  }
}
function cutBase(I) { // drop the coarse triangles under finished detail tiles
  I.dDirty = 0; const P = I.parts[0]; if (!P.blocks) return;
  for (const m of P.blocks) {
    const { tri, tile, tiles } = m.userData; let key = ''; for (const k of tiles) if (I.dReady[k]) key += k + ',';
    if (key === (m.userData.key || '')) continue; // same tiles as before
    m.userData.key = key; const out = m.geometry.index.array; let n = 0;
    for (let t = 0, k = 0; k < tile.length; t += 3, k++) if (!I.dReady[tile[k]]) { out[n] = tri[t]; out[n + 1] = tri[t + 1]; out[n + 2] = tri[t + 2]; n += 3; }
    m.geometry.setDrawRange(0, n); m.geometry.index.needsUpdate = true; m.visible = n > 0;
  }
}
function treeLod(cx, cz) { // per island: full trees near, one-lobe trees from 1.4 km, camera-facing cards (impostors) from 3.5 km, a few fewer beyond 14 km
  for (const I of ISL) if (I.parts) {
    const d = I.camD = Math.hypot(Math.max(0, Math.abs(cx - I.x) - I.E), Math.max(0, Math.abs(cz - I.z) - I.E)), far = d > 3500 ? 'i' : d > 1400 ? 'f' : '', keep = d > 14000 ? 0.6 : 1;
    landBlocks(I);
    for (const P of I.parts) {
      if (P.sp) {
        const g = treeGeoOf(P.sp, far), mt = far === 'i' ? IMP_MAT : P.mat;
        P.m.geometry = g; P.m.material = mt; P.m.count = Math.ceil(P.n * keep);
        if (P.blocks) for (const m of P.blocks) { m.geometry = g; m.material = mt; }
      } else if (P.palm !== undefined) { // simpler palms from 1.4 km, block by block
        P.m.geometry = PALM[d > 1400 ? 'far' : 'near'][P.palm];
        if (P.blocks) for (const m of P.blocks) m.geometry = PALM[boxDist(m.userData.box, cx - I.x, cz - I.z) > 1400 ? 'far' : 'near'][P.palm];
      }
    }
  }
}
function updateDetail(force) {
  if (!DET.mat) return;
  LAND_U.uOrg.value.set(((O.x % 2880) + 2880) % 2880, ((O.z % 2880) + 2880) % 2880); // 2880 m: a multiple of every texture period
  const cx = camera.position.x + O.x, cz = camera.position.z + O.z, RR = DET.r1 + 30, RE = RR + 160, want = [];
  treeLod(cx, cz);
  for (const I of ISL) {
    if (!I.dTiles) continue;
    const lx = cx - I.x, lz = cz - I.z, TN = I.dTN, w = I.dC * I.st;
    for (const [key, T] of I.dTiles) if (tileDist(I, T.tx, T.ty, lx, lz) > RE) {
      if (T.mesh) { I.group.remove(T.mesh); T.mesh.geometry.dispose(); I.dReady[key] = 0; I.dDirty = 1; }
      if (DET.gen && DET.gen.T === T) DET.gen = null;
      I.dTiles.delete(key);
    }
    if (Math.abs(lx) > I.E + RR || Math.abs(lz) > I.E + RR) continue;
    const ax = Math.max(0, Math.floor((lx - RR + I.E) / w)), bx = Math.min(TN - 1, Math.floor((lx + RR + I.E) / w));
    const ay = Math.max(0, Math.floor((lz - RR + I.E) / w)), by = Math.min(TN - 1, Math.floor((lz + RR + I.E) / w));
    for (let ty = ay; ty <= by; ty++) for (let tx = ax; tx <= bx; tx++) {
      const key = ty * TN + tx;
      if (I.dMax[key] < -3 || I.dTiles.has(key)) continue;
      const d = tileDist(I, tx, ty, lx, lz);
      if (d < RR) want.push([d, I, tx, ty, key]);
    }
  }
  want.sort((a, b) => a[0] - b[0]);
  const t0 = performance.now();
  while (force || performance.now() - t0 < DET.budget) {
    if (!DET.gen) {
      const nx = want.shift();
      if (!nx) break;
      const [, I, tx, ty, key] = nx, T = { tx, ty, mesh: null };
      I.dTiles.set(key, T); DET.gen = { I, T, key, it: detailTile(I, T) };
    }
    const r = DET.gen.it.next();
    if (r.done) { const { I, T, key } = DET.gen; T.mesh = r.value; I.group.add(T.mesh); I.dReady[key] = 1; I.dDirty = 1; DET.gen = null; }
  }
  for (const I of ISL) if (I.dDirty) cutBase(I);
}
