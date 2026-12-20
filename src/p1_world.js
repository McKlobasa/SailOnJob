// ---------- noise & rng
const $ = id => document.getElementById(id);
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y, s) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1103515245) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
function fbm(x, y, s, o) { let t = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { t += a * vnoise(x * f, y * f, s + i * 17); n += a; a *= 0.5; f *= 2.03; } return t / n; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => ((b - a + 540) % 360) - 180;

// ---------- maps
const MAPS = {
  adriatic: {
    name: 'Adriatic islands', short: 'Pine hills, white villages, a warm morning sun',
    intro: 'Morning among quiet islands. The breeze is light, the next island is a long way off, and there is nowhere you have to be.',
    lat: 43.5, dec: 12, start: 9, vary: 0.35, style: 'med', fog: 1 / 19000, cover: [0.5, 0.66], windFrom: [290, 345],
    wind: { base: 6.5, amp: 9.5, peak: 15, width: 3.6 }, swell: { from: 205, waves: [[118, 0.17, 0], [83, 0.11, 0.25]] },
    water: { deep: [0.006, 0.03, 0.045], shallow: [0.035, 0.22, 0.22], sand: [0.42, 0.40, 0.32], sss: [0.02, 0.09, 0.08] },
    chart: { land: [236, 222, 176], step: [0.12, 0.15, 0.2], coast: [92, 78, 52] },
    islands: [
      { name: 'Zora', x: 0, z: 0, R: 2600, asp: 2.1, rot: 0.5, peak: 185, village: 1, seed: 11 },
      { name: 'Školjić', x: 6200, z: -4300, R: 460, asp: 1.5, rot: 1.2, peak: 26, seed: 23 },
      { name: 'Galebica', x: 15500, z: -14500, R: 3400, asp: 2.6, rot: -0.4, peak: 255, village: 1, seed: 37 },
      { name: 'Tiha', x: -21000, z: -7000, R: 2800, asp: 1.8, rot: 0.9, peak: 150, seed: 41 },
      { name: 'Borova', x: 5000, z: 23500, R: 4300, asp: 3.0, rot: 0.25, peak: 320, village: 1, seed: 53 },
      { name: 'Modra', x: -15000, z: 27500, R: 2000, asp: 1.5, rot: -1.0, peak: 120, seed: 67 },
      { name: 'Sunčana', x: 32000, z: 7500, R: 3000, asp: 2.0, rot: 1.4, peak: 205, village: 1, seed: 79 },
      { name: 'Lanterna', x: 27000, z: -32000, R: 950, asp: 1.4, rot: 0.3, peak: 58, seed: 83 },
    ],
  },
  arctic: {
    name: 'Arctic ice', short: 'Glaciers, huge icebergs, a sun that barely sets',
    intro: 'Far north, at the end of summer. Glaciers spill into the sea, icebergs the size of villages drift past, and the sun only dips briefly below the horizon.',
    lat: 77, dec: 7, start: 9, vary: 0.25, style: 'arctic', fog: 1 / 12500, cover: [0.4, 0.52], windFrom: [20, 75],
    wind: { base: 8.5, amp: 3.5, peak: 14, width: 5 }, swell: { from: 230, waves: [[105, 0.11, 0], [76, 0.07, 0.3]] },
    water: { deep: [0.005, 0.026, 0.03], shallow: [0.03, 0.15, 0.16], sand: [0.16, 0.16, 0.15], sss: [0.02, 0.1, 0.1] },
    chart: { land: [238, 242, 245], step: [0.05, 0.04, 0.03], coast: [70, 80, 92] },
    islands: [
      { name: 'Isfjell', x: 0, z: 0, R: 4200, asp: 1.6, rot: 0.4, peak: 620, kind: 'mount', village: 1, seed: 101 },
      { name: 'Kaldholmen', x: -7000, z: -5200, R: 750, asp: 1.3, rot: 1, peak: 70, kind: 'mount', seed: 107 },
      { name: 'Nordtind', x: 16000, z: -22000, R: 5200, asp: 1.9, rot: -0.6, peak: 880, kind: 'mount', seed: 113 },
      { name: 'Bjørnnes', x: -25000, z: -12000, R: 3800, asp: 2.2, rot: 0.8, peak: 540, kind: 'mount', seed: 127 },
      { name: 'Hvitbreen', x: 9000, z: 25000, R: 6000, asp: 2.4, rot: 0.15, peak: 760, kind: 'mount', village: 1, seed: 131 },
      { name: 'Storskjær', x: -18000, z: 21000, R: 1500, asp: 1.4, rot: -1, peak: 180, kind: 'mount', seed: 137 },
      { name: 'Sørkapp', x: 32000, z: 4000, R: 3600, asp: 1.7, rot: 1.3, peak: 480, kind: 'mount', seed: 139 },
    ],
  },
  tropic: {
    name: 'Coral atolls', short: 'Turquoise lagoons, palms, steady trade winds',
    intro: 'A ring of coral in a warm ocean. The trade wind is steady, the lagoons glow turquoise, and the next atoll is just a line of palms on the horizon.',
    lat: 12, dec: 0, start: 9, vary: 0.4, style: 'tropic', fog: 1 / 24000, cover: [0.55, 0.64], windFrom: [75, 110],
    wind: { base: 11.5, amp: 4, peak: 14, width: 4 }, swell: { from: 185, waves: [[150, 0.3, 0], [105, 0.18, 0.2]] },
    water: { deep: [0.003, 0.028, 0.07], shallow: [0.05, 0.42, 0.44], sand: [0.78, 0.75, 0.62], sss: [0.02, 0.1, 0.12] },
    chart: { land: [240, 232, 200], step: [0.1, 0.1, 0.12], coast: [120, 100, 60] },
    islands: [
      { name: 'Motu Ahi', x: 0, z: 0, R: 3800, asp: 1.5, rot: 0.3, peak: 4, kind: 'atoll', village: 1, seed: 201 },
      { name: 'Iti', x: 7500, z: -6500, R: 700, asp: 1.3, rot: 0.5, peak: 4, kind: 'cay', seed: 239 },
      { name: 'Hiva Iti', x: 19000, z: -13000, R: 3000, asp: 1.4, rot: -0.5, peak: 520, kind: 'volcano', village: 1, seed: 211 },
      { name: 'Tavake', x: -22000, z: -9000, R: 4500, asp: 1.8, rot: 0.9, peak: 4, kind: 'atoll', seed: 223 },
      { name: 'Rangi', x: 6000, z: 24000, R: 2500, asp: 1.3, rot: 0.2, peak: 380, kind: 'volcano', seed: 227 },
      { name: 'Ava', x: -13000, z: 26000, R: 3000, asp: 2.0, rot: -1.1, peak: 4, kind: 'atoll', seed: 229 },
      { name: 'Mahina', x: 31000, z: 9000, R: 4000, asp: 1.6, rot: 1.2, peak: 4, kind: 'atoll', village: 1, seed: 233 },
    ],
  },
};
// ---------- the mythic route: a long mainland coast to the north, episode islands to the south
const MYTH_HARBOR = { x: 9500, r: 560 };
function mythCoastZ(X) { return -6300 + 1700 * fbm(X / 8000, 3.3, 901, 3) + 520 * fbm(X / 1900, 7.7, 903, 3) - 900 * smooth(30000, 39000, X) - 11000 * smooth(37800, 42000, Math.abs(X)); }
function coastH(X, Z) { // world-space height of the mainland
  const cz = mythCoastZ(X), d = cz - Z;
  // Laestrygonian harbour: a round basin behind a narrow mouth, ringed with cliffs
  const hx = X - MYTH_HARBOR.x, hz = Z - (mythCoastZ(MYTH_HARBOR.x) - 950), hb = Math.hypot(hx, hz);
  const chan = Math.abs(hx) < 85 + 25 * Math.sin(Z / 90) && Z < mythCoastZ(MYTH_HARBOR.x) + 40 && Z > mythCoastZ(MYTH_HARBOR.x) - 980;
  if (d < 0 && !(hb < 1400 && d > -60)) return Math.max(-40, -1.4 + d * 0.06 + 2 * fbm(X / 300, Z / 300, 905, 2));
  const det = fbm(X / 700, Z / 700, 907, 4), ridge = 1 - Math.abs(fbm(X / 3200, Z / 3200, 909, 4));
  let h = 0.5 + 5.5 * smooth(0, 140, d) + d * 0.004 + 560 * smooth(300, 6200, d) * (0.35 + 0.75 * ridge * ridge) + 45 * det * smooth(80, 900, d);
  const cl = smooth(0.12, 0.38, fbm(X / 2600, 1.7, 911, 3)); h += cl * 75 * smooth(-5, 160, d);
  if (hb < 1500) { h += 190 * smooth(1350, 620, hb) * smooth(400, 620, hb + 0); if (hb < MYTH_HARBOR.r) h = -16 + 6 * smooth(MYTH_HARBOR.r * 0.6, MYTH_HARBOR.r, hb); }
  { const pl = smooth(3600, 2200, Math.abs(X - 35200)) * smooth(2600, 1500, d); if (pl > 0) h = lerp(h, 0.6 + 4 * smooth(0, 260, d) + d * 0.012, pl); } // the plain of Troy
  { const tx = X - 36200, tz = Z - (mythCoastZ(36200) - 900); h += 70 * Math.exp(-(tx * tx + tz * tz) / (2 * 420 * 420)) * smooth(-5, 60, d); } // the hill of Troy
  if (chan) h = Math.min(h, -12);
  if (d < 0) h = Math.min(h, Math.max(-40, -1.4 + d * 0.06));
  return h;
}
MAPS.odyssey = {
  name: 'The wine-dark sea', short: 'Homer\'s route home: Greek cities, giants, gods and monsters',
  intro: 'Troy has fallen. The long way home to Ithaca runs west along a coast of temples and walled cities, past islands where gods, giants and monsters live. Take your time; the sea has kept others for years.',
  lat: 38.5, dec: 4, start: 9, vary: 0.35, style: 'greek', fog: 1 / 17000, cover: [0.56, 0.7], windFrom: [345, 30],
  wind: { base: 7.5, amp: 8, peak: 15, width: 3.8 }, swell: { from: 340, waves: [[110, 0.16, 0], [78, 0.1, 0.3]] },
  water: { deep: [0.012, 0.016, 0.055], shallow: [0.04, 0.2, 0.26], sand: [0.48, 0.44, 0.34], sss: [0.03, 0.07, 0.1] },
  chart: { land: [221, 196, 150], step: [0.06, 0.08, 0.1], coast: [96, 64, 34], sea: [[196, 182, 150], [214, 200, 168], [230, 218, 190]], bg: '#e9dcbc', ink: '#5a3a1a' },
  chartBox: { x0: -42000, z0: -36000, size: 86000 }, chartH: (x, z) => z < -14900 && Math.abs(x) < 42000 ? coastH(x, z) : depthAt(x, z, true),
  startPos: { x: 34600, z: -4300, h: 265 },
  islands: [
    { name: 'Lotus-eaters', x: 25500, z: 3600, R: 1700, asp: 1.7, rot: 0.3, peak: 34, seed: 301, myth: 'lotus', forest: 1.6 },
    { name: 'Cyclops\' isle', x: 19800, z: 4300, R: 2300, asp: 1.35, rot: -0.4, peak: 420, kind: 'mount', seed: 307, myth: 'cyclops' },
    { name: 'Goat island', x: 21600, z: 1250, R: 520, asp: 1.4, rot: 0.6, peak: 40, seed: 311, forest: 1.4 },
    { name: 'Aeolia', x: 14600, z: 2400, R: 1250, asp: 1.15, rot: 0.2, peak: 150, kind: 'mesa', seed: 313, myth: 'aeolus' },
    { name: 'Aeaea', x: 4200, z: 4100, R: 2100, asp: 1.5, rot: 0.8, peak: 230, seed: 317, myth: 'circe', forest: 2.2 },
    { name: 'Sirens', x: -1300, z: 1400, R: 330, asp: 1.3, rot: 0.2, peak: 38, kind: 'mount', seed: 331, myth: 'sirens' },
    { name: 'Sirens\' rocks', x: -200, z: 2350, R: 210, asp: 1.5, rot: 1.0, peak: 26, kind: 'mount', seed: 337, quiet: 1 },
    { name: 'Siren reef', x: -2300, z: 2500, R: 240, asp: 1.2, rot: 0.4, peak: 22, kind: 'mount', seed: 347, quiet: 1 },
    { name: 'Scylla\'s rock', x: -7200, z: -2900, R: 1450, asp: 1.5, rot: 0.1, peak: 460, kind: 'mount', seed: 349, myth: 'scylla' },
    { name: 'Charybdis', x: -7000, z: 1250, R: 820, asp: 1.6, rot: -0.2, peak: 16, seed: 353, myth: 'charybdis' },
    { name: 'Thrinacia', x: -12600, z: 4800, R: 2400, asp: 1.0, rot: 0.5, peak: 150, seed: 359, myth: 'helios', lobes: [3, 0.28] },
    { name: 'Ogygia', x: -17800, z: 8600, R: 1800, asp: 1.3, rot: -0.6, peak: 170, seed: 367, myth: 'calypso', forest: 2.4 },
    { name: 'Scheria', x: -24500, z: 3300, R: 3800, asp: 1.7, rot: 0.25, peak: 310, seed: 373, myth: 'phaeacia', forest: 1.1 },
    { name: 'Ithaca', x: -32200, z: -200, R: 2700, asp: 2.5, rot: 1.35, peak: 290, seed: 379, myth: 'ithaca', forest: 1.0 },
  ].concat(Array.from({ length: 7 }, (_, i) => ({ name: '', coast: 1, x: -36000 + i * 12000, z: -9000, E: 6000, R: 4615, asp: 1, rot: 0, peak: 600, seed: 900 + i, kind: 'coast', forest: 0.9 }))),
  places: [
    { name: 'Troy', x: 36200, z: mythCoastZ(36200) - 900, R: 1500 }, { name: 'Ismaros', x: 30400, z: mythCoastZ(30400) - 700, R: 1200 },
    { name: 'Telepylos', x: MYTH_HARBOR.x, z: mythCoastZ(MYTH_HARBOR.x) - 950, R: 900 },
  ],
  labels: [['THRACE', 31000, -11000], ['THE MAINLAND OF THE ACHAEANS', 0, -12000], ['EPIRUS', -30000, -11500], ['the wine-dark sea', 6000, 12000]],
  episodes: [
    { id: 'troy', name: 'Troy', x: 35600, z: -4600, r: 4000, text: 'Ten years of war end in smoke. The black ships are dragged into the sea, and the long road home begins.' },
    { id: 'ismaros', name: 'Ismaros', x: 30400, z: -4200, r: 2600, text: 'The city of the Cicones. A raid here costs more men than it brings in plunder.' },
    { id: 'lotus', name: 'The Lotus-eaters', x: 25500, z: 3600, r: 3000, lab: -1, text: 'A drowsy island. Whoever tastes the honey-sweet lotus forgets home and wants only to stay.' },
    { id: 'cyclops', name: 'The Cyclops\' isle', x: 19800, z: 4300, r: 3600, lab: 1, text: 'Sheep graze above a cave large enough for a giant. The one-eyed shepherd does not welcome guests.' },
    { id: 'aeolus', name: 'Aeolia', x: 14600, z: 2400, r: 2800, text: 'A floating island walled in unbreakable bronze, home of Aeolus, keeper of the winds.' },
    { id: 'laes', name: 'Telepylos', x: MYTH_HARBOR.x, z: -5600, r: 2400, text: 'A perfect harbour between high cliffs, and the Laestrygonian giants waiting on top of them.' },
    { id: 'circe', name: 'Aeaea', x: 4200, z: 4100, r: 3200, text: 'Smoke rises from a stone hall in the forest. The witch Circe lives here, among tame wolves and lions.' },
    { id: 'sirens', name: 'The Sirens', x: -1300, z: 1800, r: 2600, text: 'A calm falls over the water near the flowering rocks. Sailors who listen to the song never sail on.' },
    { id: 'scylla', name: 'Scylla and Charybdis', x: -7100, z: -700, r: 2800, text: 'A narrow strait: six-headed Scylla in her cliff on one side, the whirlpool Charybdis on the other.' },
    { id: 'helios', name: 'Thrinacia', x: -12600, z: 4800, r: 3400, lab: 1, text: 'The island of the Sun. His golden cattle graze here, and they must not be touched.' },
    { id: 'calypso', name: 'Ogygia', x: -17800, z: 8600, r: 3000, lab: 1, text: 'Calypso\'s island, far out in the sea: a cave hung with vines, cypress groves and soft meadows.' },
    { id: 'phaeacia', name: 'Scheria', x: -24500, z: 3300, r: 4400, text: 'The Phaeacians, the great seafarers, with their harbour, palace and ships that need no helmsman.' },
    { id: 'ithaca', name: 'Ithaca', x: -32200, z: -200, r: 3800, text: 'Rocky Ithaca, good for goats. After twenty years, home.' },
  ],
};
// Harbour mode: one island with a town quay for stern-to docking (see p9_harbour.js); the quay site is found on the
// island's coast at buildIslandData time and the terrain carved round it (harbCarve)
MAPS.harbour = Object.assign({}, MAPS.adriatic, {
  name: 'Harbour', short: 'Stern-to docking: back into a tight berth on the town quay', dock: true, start: 15,
  intro: 'A small Dalmatian town on a summer afternoon. The riva is full of yachts moored stern-to, and the marinero is waving you into the last free slot.',
  islands: [
    { name: 'Luka', x: 0, z: 0, R: 1500, asp: 1.7, rot: 0.35, peak: 150, village: 1, seed: 11, harbour: { bearing: 200, L: 110 } },
    { name: 'Školjić', x: 900, z: 2600, R: 380, asp: 1.5, rot: 1.2, peak: 22, seed: 23 },
    { name: 'Galebica', x: 6500, z: 5200, R: 2400, asp: 2.4, rot: -0.4, peak: 230, village: 1, seed: 37 },
  ],
});
let MAP = MAPS.adriatic, MAP_ID = 'adriatic';
let ISL = [];
const BERGS = []; // {x, z, r (collision), R, H}
function islandH(I, lx, lz) { const h = islandH0(I, lx, lz); return I.harb ? harbCarve(I.harb, lx, lz, h) : h; }
function harbSite(I) { // where the town quay goes: on the coast in the configured direction, facing out to sea
  const cfg = I.harbour, a = cfg.bearing * D2R, dx = Math.sin(a), dz = -Math.cos(a);
  let r = 0; while (r < I.R * 1.8 && islandH0(I, dx * r, dz * r) > 0.3) r += 5;
  const sx = dx * r, sz = dz * r, e = 25;
  const gx = islandH0(I, sx + e, sz) - islandH0(I, sx - e, sz), gz = islandH0(I, sx, sz + e) - islandH0(I, sx, sz - e), gl = Math.hypot(gx, gz);
  let nx = 0.5 * dx + 0.5 * (gl > 1e-3 ? -gx / gl : dx), nz = 0.5 * dz + 0.5 * (gl > 1e-3 ? -gz / gl : dz); const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl;
  const qx = sx + nx * 14, qz = sz + nz * 14, ex = nz, ez = -nx, L = cfg.L;
  let W = 16; for (let hx = -L / 2 - 10; hx <= L / 2; hx += 8) { let w = 0; while (w < 150 && islandH0(I, qx + ex * hx - nx * w, qz + ez * hx - nz * w) < 1.4) w += 4; W = Math.max(W, w + 6); }
  return { qx, qz, nx, nz, ex, ez, L, W: Math.min(W, 150), mole: 70, town: [qx - nx * (Math.min(W, 150) + 70), qz - nz * (Math.min(W, 150) + 70)] };
}
function harbCarve(hb, lx, lz, h) { // deep basin off the quay, filled ground under the quay and the mole
  const dx = lx - hb.qx, dz = lz - hb.qz, hx = dx * hb.ex + dz * hb.ez, hz = dx * hb.nx + dz * hb.nz, L2 = hb.L / 2;
  if (hz > -3 && hz < 150 && Math.abs(hx) < L2 + 70) { const w = smooth(L2 + 70, L2 + 25, Math.abs(hx)) * smooth(150, 105, hz) * smooth(-3, 0.5, hz); h = lerp(h, Math.min(h, -7.5 - hz * 0.02), w); }
  if (hz <= 0.5 && hz > -hb.W - 3 && hx > -L2 - 9.5 && hx < L2 + 0.5) h = Math.max(h, 1.0);
  if (hx > -L2 - 9.5 && hx < -L2 + 0.5 && hz > -hb.W && hz < hb.mole + 0.5) h = Math.max(h, 1.0);
  return h;
}
function islandH0(I, lx, lz) {
  if (I.kind === 'coast') { if (Math.abs(lx) > I.E + 1) return -40; return coastH(I.x + lx, I.z + lz); }
  const c = Math.cos(I.rot), s = Math.sin(I.rot), sd = I.seed, k = I.kind || 'hill';
  let u = (lx * c + lz * s) / I.R, w = (-lx * s + lz * c) / (I.R / I.asp);
  u += fbm(u * 1.1, w * 1.1, sd, 4) * 0.42; w += fbm(u * 1.1 + 5.2, w * 1.1 + 1.3, sd + 50, 4) * 0.42;
  let r = Math.sqrt(u * u + w * w);
  if (I.lobes) r *= 1 + I.lobes[1] * Math.cos(I.lobes[0] * Math.atan2(w, u));
  if (r > 1.7) return -40;
  const det = fbm(u * 3.1, w * 3.1, sd + 99, 5);
  if (k === 'atoll' || k === 'cay') {
    const ringR = k === 'cay' ? 0.0 : 0.8, ring = k === 'cay' ? 1 - r / 0.55 : 1 - Math.abs(r - ringR) / 0.11;
    const motu = smooth(-0.3, 0.05, fbm(u * 2.4, w * 2.4, sd + 500, 3)), pass = smooth(-0.3, -0.42, fbm(u * 1.3 + 9, w * 1.3, sd + 600, 2));
    const floor = r < ringR ? -4.2 + 2.2 * det : Math.max(-40, -1.5 - (r - ringR) * (k === 'cay' ? 90 : 300));
    if (ring <= 0) return floor;
    const crest = lerp(-0.7 + 4.6 * (k === 'cay' ? 1 : motu), -4.4, k === 'cay' ? 0 : pass);
    return Math.max(floor, lerp(Math.min(floor, -0.7), crest, smooth(0, 0.55, ring)));
  }
  const ridge = 1 - Math.abs(fbm(u * 1.9 + 3, w * 1.9, sd + 7, 4));
  const cliff = smooth(0.15, 0.45, fbm(u * 2.2, w * 2.2, sd + 200, 3));
  if (k === 'mesa') { // sheer-sided plateau
    const e = (1 - r) * (0.8 + 0.25 * det);
    if (e <= 0) return Math.max(-40, e * 700 - 3);
    return I.peak * (0.82 + 0.18 * ridge) * smooth(0, 0.05, e) + 12 * det * smooth(0.05, 0.3, e) + 0.4;
  }
  if (k === 'mount') {
    const rA = 1 - Math.abs(fbm(u * 1.6 + 3, w * 1.6, sd + 7, 5));
    const e = (1 - r) * (0.8 + 0.3 * det) + 0.03 * det;
    if (e <= 0) return Math.max(-40, e * 520 - 2);
    return I.peak * Math.pow(Math.min(e / 0.8, 1.2), 0.85) * (0.2 + 0.95 * Math.pow(rA, 2.4)) + cliff * 35 * smooth(0, 0.04, e) + 6 * smooth(0, 0.03, e) + 0.4;
  }
  const e = (1 - r) * (0.78 + 0.32 * det) + 0.1 * ridge * Math.max(1 - r, 0) + 0.035 * det;
  let h;
  if (e <= 0) h = Math.max(-40, e * 420 - 1.2);
  else h = I.peak * Math.pow(Math.min(e / 0.85, 1.2), k === 'volcano' ? 1.6 : 1.35) + cliff * 22 * smooth(0, 0.035, e) + 5 * smooth(0, 0.05, e) + 0.4;
  if (k === 'volcano' && r > 0.9 && r < 1.42) { // fringing reef with a lagoon inside
    const rr = 1 - Math.abs(r - 1.24) / 0.07, pass = smooth(-0.3, -0.42, fbm(u * 1.5 + 4, w * 1.5, sd + 610, 2));
    if (r < 1.24) h = Math.max(h, -3.4 + 1.4 * det);
    if (rr > 0) h = Math.max(h, lerp(-0.6 + 1.6 * smooth(0.1, 0.4, fbm(u * 3, w * 3, sd + 620, 2)), -4.2, pass) * smooth(0, 0.6, rr) + Math.min(h, -0.6) * (1 - smooth(0, 0.6, rr)));
  }
  return h;
}
function buildIslandData() {
  for (const I of ISL) {
    I.E = I.kind === 'coast' ? I.E : I.R * (I.kind === 'volcano' ? 1.5 : 1.3);
    I.harb = null; if (I.harbour) I.harb = harbSite(I);
    I.N = Math.max(96, Math.min(300, Math.round(2 * I.E / 26)));
    const N = I.N, n1 = N + 1, H = new Float32Array(n1 * n1), st = 2 * I.E / N;
    for (let iy = 0; iy <= N; iy++) for (let ix = 0; ix <= N; ix++) H[iy * n1 + ix] = islandH(I, -I.E + ix * st, -I.E + iy * st);
    I.H = H; I.st = st;
  }
}
function sampleI(I, lx, lz) {
  const fx = (lx + I.E) / I.st, fz = (lz + I.E) / I.st, N = I.N;
  if (fx < 0 || fz < 0 || fx >= N || fz >= N) return -40;
  const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, n1 = N + 1, H = I.H, k = iz * n1 + ix;
  return lerp(lerp(H[k], H[k + 1], tx), lerp(H[k + n1], H[k + n1 + 1], tx), tz);
}
function depthAt(x, z, noIce) { // absolute coords -> terrain height (negative = water depth); icebergs count as land
  let h = -60;
  for (const I of ISL) { const lx = x - I.x, lz = z - I.z; if (Math.abs(lx) < I.E && Math.abs(lz) < I.E) h = Math.max(h, sampleI(I, lx, lz)); }
  if (!noIce) for (const b of BERGS) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz < b.r * b.r) return Math.max(h, 3); }
  return h;
}

// ---------- waves (shared CPU/GPU definition)
// The wind sea is a small spectrum (JONSWAP shape) whose peak wavelength grows with its height: a light breeze makes a
// short chop, a gale on open water long grey ridges a hundred metres and more apart. Its height builds toward what the
// wind and the fetch allow (weather.sea: sheltered … open ocean). The swell is set on its own (weather.swell, metres),
// comes from the map's swell direction, and its period grows with its height. When the spectrum changes the phases are
// kept continuous at the camera, so nothing jumps. Amplitudes are scaled per place (seaAmpAt): waves die down in the
// shallows (they break first, H < 0.9 × depth) and the wind sea is smaller in the lee of an island.
const NW = 13, NWIND = 10, G = 9.81;
const WAVES = []; // {dx,dz,k,w,A,Q,P,ph0,pt,swell}
let windMeanFrom = 315, Hs = 0.4, Hsw = 0.5, seaFast = 0; // wind sea and swell significant heights (m)
const waveU = { D: [], A: new Float32Array(NW), K: new Float32Array(NW), Q: new Float32Array(NW), P: new Float32Array(NW) };
const SEA_OFFS = [0, -27, 21, -38, 33, -12, 47, -55, 14, -31], SWELL_C = [[1, 0, 1], [0.74, 0.22, 0.6], [1.3, -0.14, 0.45]];
// per map: how open the water is (0 sheltered … 1 open ocean), swell height (m), gustiness (0 … 1)
const SEA_DEF = { harbour: [0, 0, 0.3], adriatic: [0.4, 0.55, 0.45], arctic: [0.6, 0.4, 0.5], tropic: [0.75, 1.0, 0.4], odyssey: [0.5, 0.55, 0.5] };
const seaTarget = () => { const u = wind.base * (1 + 0.15 * (weather.gust || 0)); return MAP.dock ? Math.min(0.22, 0.05 + 0.0012 * u * u) : Math.min(9, lerp(0.15, 1, weather.sea) * 0.0246 * u * u + 0.05); }; // a harbour basin only gets a ripple
function setupWaves(rng, fromDeg) {
  WAVES.length = 0; waveU.D.length = 0;
  const to = (fromDeg + 180) * D2R;
  seaFrom = fromDeg;
  for (let i = 0; i < NWIND; i++) { const off = SEA_OFFS[i] * (i < 2 ? 0.8 : 1), a = to + off * D2R; WAVES.push({ dx: Math.sin(a), dz: -Math.cos(a), off, ph0: rng() * 6.283, pt: 0, swell: 0 }); }
  const sw = (MAP.swell.from + 180) * D2R;
  SWELL_C.forEach(([lf, da, wt]) => WAVES.push({ dx: Math.sin(sw + da), dz: -Math.cos(sw + da), lf, wt, ph0: rng() * 6.283, pt: 0, swell: 1 }));
  for (const W of WAVES) waveU.D.push(new THREE.Vector2(W.dx, W.dz));
  waveSpectrum(null);
}
// wavelengths and amplitudes for the current Hs/Hsw; C: absolute point where phases are kept (null: just set them)
function waveSpectrum(C) {
  const sea = weather.sea === undefined ? 0.5 : weather.sea;
  const Lp = Math.max(7, Hs * lerp(18, 30, sea)), L0 = Lp * 1.3, Lmin = Math.max(2.4, Math.min(Lp / 16, 5));
  const r = Math.pow(L0 / Lmin, 1 / (NWIND - 1)), wp = Math.sqrt(G * 6.2832 / Lp), gam = lerp(2.2, 1.2, sea);
  let s2 = 0;
  const Lsw = 1.56 * Math.pow(9 + 1.1 * Hsw, 2);
  let t2 = 0; for (const c of SWELL_C) t2 += c[2] * c[2];
  WAVES.forEach((W, i) => {
    let k;
    if (W.swell) { k = 6.2832 / (Lsw * W.lf); W.A = Hsw / 2.83 * W.wt / Math.sqrt(t2); }
    else {
      k = 6.2832 / (L0 / Math.pow(r, i));
      const w = Math.sqrt(G * k), x = wp / w, sg = w < wp ? 0.07 : 0.09;
      W.e = Math.pow(x, 4) * Math.exp(-1.25 * Math.pow(x, 4)) * Math.pow(gam, Math.exp(-Math.pow(w - wp, 2) / (2 * sg * sg * wp * wp)));
      s2 += W.e;
    }
    if (C && W.k) W.ph0 = (W.ph0 + (W.k - k) * (W.dx * C.x + W.dz * C.z)) % 6.2832;
    W.k = k; W.w = Math.sqrt(G * k);
  });
  for (const W of WAVES) if (!W.swell) W.A = Hs / 2.83 * Math.sqrt(W.e / s2);
}
let waveT;
function updateWaveUniforms(t, O, cx = 0, cz = 0) {
  const dt = waveT === undefined ? 0 : Math.max(0, Math.min(1, t - waveT)); waveT = t;
  waveSpectrum({ x: O.x + cx, z: O.z + cz });
  let sq = 0; for (const W of WAVES) sq += W.k * W.A;
  const q = Math.min(1, 0.62 / (sq + 1e-6)); // keep the summed crest steepness below a loop
  WAVES.forEach((W, i) => {
    waveU.A[i] = W.A; waveU.K[i] = W.k;
    W.Q = q; waveU.Q[i] = q;
    W.pt = (W.pt - W.w * dt) % 6.2832;
    let p = W.k * (W.dx * O.x + W.dz * O.z) + W.pt + W.ph0;
    p = p % (Math.PI * 2); W.P = p; waveU.P[i] = p;
  });
}
const _amp = { w: 1, s: 1 };
function seaAmpAt(x, z, out = _amp) { // absolute coords -> amplitude factors for the wind sea (w) and swell (s)
  const d = Math.max(-30, depthAt(x, z, true)), Ht = Math.max(0.3, Math.hypot(Hs, Hsw));
  const sh = Math.min(1, Math.max(0.12, -d * 0.9 / Ht));
  leeAt(x, z);
  out.w = sh * LEE.s; out.s = sh; return out;
}
function waveDisp(lx, lz, out, dist, aw = 1, as = 1) { // local coords
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < NW; i++) {
    const W = WAVES[i], L = 6.283 / W.k;
    const fade = dist === undefined ? 1 : 1 - smooth(L * 5, L * 10, dist);
    const a = W.A * fade * (W.swell ? as : aw), f = W.k * (W.dx * lx + W.dz * lz) + W.P, c = Math.cos(f);
    x += W.Q * a * W.dx * c; z += W.Q * a * W.dz * c; y += a * Math.sin(f);
  }
  out.x = x; out.y = y; out.z = z; return out;
}
const _wd = { x: 0, y: 0, z: 0 };
let waveExtra = null; // extra surface shaping (the whirlpool)
const _ac = { x: 1e9, z: 1e9, t: -1, w: 1, s: 1 };
function waveH(lx, lz) { // height of the displaced surface above local point
  const x = lx + O.x, z = lz + O.z; // amplitude factors change over tens of metres: reuse them near the last query this frame
  if (_ac.t !== waveT || Math.abs(x - _ac.x) > 15 || Math.abs(z - _ac.z) > 15) { seaAmpAt(x, z, _ac); _ac.x = x; _ac.z = z; _ac.t = waveT; }
  const am = _ac;
  let px = lx, pz = lz;
  for (let k = 0; k < 3; k++) { waveDisp(px, pz, _wd, undefined, am.w, am.s); px = lx - _wd.x; pz = lz - _wd.z; }
  waveDisp(px, pz, _wd, undefined, am.w, am.s); return _wd.y + (waveExtra ? waveExtra(lx, lz) : 0);
}

// ---------- wind
// Gusts and lulls: two layers of smooth value noise (a 64² random texture, the same one the ocean shader samples, so the
// boat feels exactly the dark patches you see) drifting downwind at different speeds, so the patches change as they go.
// Gusts roughen the sea and darken it; lulls leave it glassy. On top, islands cast wind shadows: a lee that reaches
// roughly ten times the hill's height downwind, and a little acceleration round its sides (leeAt).
const GN = 64, GS1 = 250, GS2 = 95, GROT = 0.7;
const gustData = (() => { const r = mulberry(4242), d = new Uint8Array(GN * GN); for (let i = 0; i < d.length; i++) d[i] = Math.floor(r() * 256); return d; })();
const gustTex = new THREE.DataTexture(gustData, GN, GN, THREE.RedFormat, THREE.UnsignedByteType);
gustTex.wrapS = gustTex.wrapT = THREE.RepeatWrapping; gustTex.magFilter = gustTex.minFilter = THREE.LinearFilter; gustTex.needsUpdate = true;
const gustU = { uGustT: { value: gustTex }, uGust: { value: new THREE.Vector4(1 / GS1, 1 / GS2, 0.2, 0) }, uGustO: { value: new THREE.Vector4() } };
const LEE_N = 8, leeU = { uLee: { value: Array.from({ length: LEE_N }, () => new THREE.Vector4(1e6, 1e6, 1, 1)) }, uLee2: { value: Array.from({ length: LEE_N }, () => new THREE.Vector4(1, 0, 0, 1)) } };
const LEE = { w: 1, s: 1, list: [] };
const wind = { from: 315, tws: 4, vx: 0, vz: 0, base: 4, tx: 0, tz: 1 };
// weather: 'natural' follows the map's daily rhythm; 'custom' uses the player's strength and direction
const weather = { mode: 'natural', kn: 10, from: 315, vary: 0.35, cloud: 0.35, vis: 19, gust: 0.45, sea: 0.5, swell: 0.5 };
let seaFrom = 315;
const varT = () => lerp(3600, 240, weather.vary);
function windBase(hours, t) {
  const v = weather.vary, n = fbm(t / varT(), 0.5, 5, 3);
  if (weather.mode === 'custom') return Math.max(0, weather.kn * (1 + 0.35 * v * n)) / 1.944;
  const h = ((hours % 24) + 24) % 24;
  const W = MAP.wind, day = Math.exp(-Math.pow((h - W.peak) / W.width, 2));
  const kn = W.base + W.amp * day + 7 * v * n;
  return Math.max(3.5, kn) / 1.944;
}
const wmod = (v, n) => ((v % n) + n) % n;
function updateWind(hours, t, O, cx = 0, cz = 0) {
  wind.base = windBase(hours, t);
  const mean = weather.mode === 'custom' ? weather.from : windMeanFrom;
  wind.mean = mean;
  wind.from = (mean + 60 * weather.vary * fbm(t / varT(), 3.3, 9, 3) + 360) % 360;
  const a = wind.from * D2R; const dvx = -Math.sin(a), dvz = Math.cos(a);
  wind.tx = dvx; wind.tz = dvz;
  const dt = Math.max(0, Math.min(1, t - (wind.lastT === undefined ? t : wind.lastT))); wind.lastT = t;
  wind.gx = (wind.gx || 0) + dvx * wind.base * 0.85 * dt; wind.gz = (wind.gz || 0) + dvz * wind.base * 0.85 * dt;
  // noise offsets: absolute position of the floating origin, less the drift, in cells (wrapped to the texture)
  const ax = O.x - wind.gx, az = O.z - wind.gz, bx = O.x - wind.gx * 0.62, bz = O.z - wind.gz * 0.62, c = Math.cos(GROT), s = Math.sin(GROT);
  gustU.uGustO.value.set(wmod(ax / GS1, GN), wmod(az / GS1, GN), wmod((c * bx - s * bz) / GS2, GN), wmod((s * bx + c * bz) / GS2, GN));
  gustU.uGust.value.z = lerp(0.04, 0.42, weather.gust === undefined ? 0.45 : weather.gust);
  updateLee(O, cx, cz);
  return { dvx, dvz };
}
// the islands that shade the sea round the camera: x, z (local), half-width across the wind, half-length along it;
// lee length of the wind shadow, its depth, the corner acceleration, and the lee length for the waves
function updateLee(O, cx, cz) {
  const tx = wind.tx, tz = wind.tz, px = O.x + cx, pz = O.z + cz;
  const L = ISL.map(I => {
    const c = Math.cos(I.rot), s = Math.sin(I.rot), R = I.R, Rb = I.R / I.asp;
    const sup = (nx, nz) => Math.hypot(R * (nx * c + nz * s), Rb * (-nx * s + nz * c));
    const wH = sup(-tz, tx), lH = sup(tx, tz), pk = I.peak || 10;
    const Ls = 300 + 11 * pk + 0.8 * wH, dep = 0.62 * Math.min(1, Math.pow(pk / 220, 0.7)), acc = 0.14 * Math.min(1, pk / 200), Lsea = 1200 + 2.5 * (wH + lH);
    const dx = px - I.x, dz = pz - I.z, along = dx * tx + dz * tz, cross = Math.abs(-dx * tz + dz * tx);
    const score = Math.max(0, -along - lH) + Math.max(0, along - Math.max(Ls, Lsea) * 3) + Math.max(0, cross - wH * 3);
    return { I, wH, lH, Ls, dep, acc, Lsea, score };
  }).sort((a, b) => a.score - b.score).slice(0, LEE_N);
  LEE.list = L;
  for (let k = 0; k < LEE_N; k++) {
    const e = L[k];
    if (e && e.score < 2e4) { leeU.uLee.value[k].set(e.I.x - O.x, e.I.z - O.z, e.wH, e.lH); leeU.uLee2.value[k].set(e.Ls, e.dep, e.acc, e.Lsea); }
    else { leeU.uLee.value[k].set(1e6, 1e6, 1, 1); leeU.uLee2.value[k].set(1, 0, 0, 1); }
  }
}
function leeAt(x, z) { // absolute coords -> LEE.w (wind multiplier), LEE.s (wind-sea multiplier)
  let w = 1, sa = 1;
  const tx = wind.tx, tz = wind.tz;
  for (const e of LEE.list) {
    if (e.score >= 2e4) continue;
    const dx = x - e.I.x, dz = z - e.I.z, along = dx * tx + dz * tz;
    if (along < -e.lH * 1.5) continue;
    const cross = -dx * tz + dz * tx, a0 = Math.max(along, 0), up = smooth(-e.lH, 0, along);
    const wd = e.wH * (0.85 + 0.5 * a0 / e.Ls), fl = up * Math.exp(-a0 / e.Ls), fc = Math.exp(-Math.pow(cross / wd, 4));
    const ac = e.acc * Math.exp(-Math.pow((Math.abs(cross) - wd * 1.1) / (0.45 * wd), 2)) * smooth(-e.lH * 1.5, -e.lH * 0.3, along) * Math.exp(-a0 / (0.7 * e.Ls));
    const ww = e.wH * (0.9 + 0.35 * a0 / e.Lsea), fs = up * Math.exp(-a0 / e.Lsea) * Math.exp(-Math.pow(cross / ww, 4));
    w *= (1 - e.dep * fl * fc) * (1 + ac); sa *= 1 - 0.72 * fs;
  }
  LEE.w = w; LEE.s = sa; return LEE;
}
// the same noise as the shader: texel centres, smoothstep weights, wrapped
function gnoise(qx, qz) {
  const ix = Math.floor(qx), iz = Math.floor(qz); let fx = qx - ix, fz = qz - iz;
  fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  const x0 = wmod(ix, GN), x1 = (x0 + 1) % GN, z0 = wmod(iz, GN), z1 = (z0 + 1) % GN, d = gustData;
  const a = d[z0 * GN + x0], b = d[z0 * GN + x1], c = d[z1 * GN + x0], e = d[z1 * GN + x1];
  return (a + (b - a) * fx + (c - a) * fz + (a - b - c + e) * fx * fz) / 255;
}
function gustNoise(lx, lz) { // local coords -> gust/lull multiplier (about 0.6 … 1.4)
  const o = gustU.uGustO.value, g = gustU.uGust.value, c = Math.cos(GROT), s = Math.sin(GROT);
  const n1 = gnoise(lx * g.x + o.x, lz * g.x + o.y), n2 = gnoise((c * lx - s * lz) * g.y + o.z, (s * lx + c * lz) * g.y + o.w);
  return 1 + g.z * Math.max(-1, Math.min(1, (0.62 * n1 + 0.38 * n2 - 0.5) * 4.2));
}
const GUST_GLSL = `uniform sampler2D uGustT; uniform vec4 uGust, uGustO; uniform vec4 uLee[${LEE_N}], uLee2[${LEE_N}];
  float gN(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.0-2.0*f); return texture2D(uGustT,(i+f+0.5)/${GN}.0).r; }
  float gustN(vec2 p){ const float c=${Math.cos(GROT).toFixed(6)}, s=${Math.sin(GROT).toFixed(6)};
    float v=0.62*gN(p*uGust.x+uGustO.xy)+0.38*gN(vec2(c*p.x-s*p.y,s*p.x+c*p.y)*uGust.y+uGustO.zw);
    return 1.0+uGust.z*clamp((v-0.5)*4.2,-1.0,1.0); }
  vec2 leeAt(vec2 p, vec2 t){ float w=1.0, sa=1.0;
    for(int i=0;i<${LEE_N};i++){ vec4 e=uLee[i], f=uLee2[i]; vec2 d=p-e.xy; float along=dot(d,t);
      if(along<-e.w*1.5) continue;
      float cross=-d.x*t.y+d.y*t.x, a0=max(along,0.0), up=smoothstep(-e.w,0.0,along);
      float wd=e.z*(0.85+0.5*a0/f.x), fl=up*exp(-a0/f.x), q=cross/wd, fc=exp(-q*q*q*q);
      float r=(abs(cross)-wd*1.1)/(0.45*wd), ac=f.z*exp(-r*r)*smoothstep(-e.w*1.5,-e.w*0.3,along)*exp(-a0/(0.7*f.x));
      float ww=e.z*(0.9+0.35*a0/f.w), qs=cross/ww, fs=up*exp(-a0/f.w)*exp(-qs*qs*qs*qs);
      w*=(1.0-f.y*fl*fc)*(1.0+ac); sa*=1.0-0.72*fs; }
    return vec2(w,sa); }`;
// wind-driven waves slowly swing round to follow the wind (phase kept continuous at the camera)
function alignSea(dt, cx, cz) {
  const d = angDiff(seaFrom, wind.mean === undefined ? wind.from : wind.mean);
  if (Math.abs(d) < 0.01 || dt <= 0) return;
  const step = Math.sign(d) * Math.min(Math.abs(d), 0.25 * dt);
  seaFrom = (seaFrom + step + 360) % 360;
  WAVES.forEach((W, i) => {
    if (W.swell) return;
    const a = (seaFrom + 180 + W.off) * D2R, nx = Math.sin(a), nz = -Math.cos(a);
    W.ph0 = (W.ph0 + W.k * ((W.dx - nx) * (O.x + cx) + (W.dz - nz) * (O.z + cz))) % 6.2832;
    W.dx = nx; W.dz = nz; waveU.D[i].set(nx, nz);
  });
}
function gustAt(lx, lz) { // local coords -> wind multiplier: gusts and lulls, island shadows
  return gustNoise(lx, lz) * leeAt(lx + O.x, lz + O.z).w;
}
