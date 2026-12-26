// ---------- boat models: shared parts (local frame: -z bow, +x starboard, y up, waterline y=0)
const boat = new THREE.Group(); boat.rotation.order = 'YXZ'; scene.add(boat);
let yacht = new THREE.Group(); boat.add(yacht);
let BT = null; // current boat build

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
function dataTex(w, h, draw) { // linear (non-colour) canvas texture: bump and roughness maps
  const t = canvasTex(w, h, draw); t.colorSpace = THREE.NoColorSpace; return t;
}
// teak planks: colour + a matching bump map from the same random draw (caulking seams recessed, the hard grain stands
// proud of the worn soft wood, as on a scrubbed deck), with a little silvering where the teak has weathered
const teakBump = document.createElement('canvas'); teakBump.width = teakBump.height = 256;
const teakTex = canvasTex(256, 256, (g, w, h) => {
  const r = mulberry(5), b = teakBump.getContext('2d'); b.fillStyle = '#9a9a9a'; b.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    const x = i * 32, lv = 140 + r() * 40 | 0; g.fillStyle = `hsl(${24 + r() * 7},${42 + r() * 12}%,${29 + r() * 8}%)`; g.fillRect(x, 0, 32, h);
    b.fillStyle = `rgb(${lv},${lv},${lv})`; b.fillRect(x, 0, 32, h);
    for (let k = 0; k < 36; k++) {
      g.strokeStyle = `rgba(45,22,8,${0.07 + r() * 0.13})`; g.lineWidth = 1; const xx = x + 3 + r() * 29, c1 = r() * 4 - 2, c2 = r() * 4 - 2, c3 = r() * 3 - 1.5;
      const path = c => { c.beginPath(); c.moveTo(xx, 0); c.bezierCurveTo(xx + c1, h / 3, xx + c2, 2 * h / 3, xx + c3, h); c.stroke(); };
      path(g); b.strokeStyle = 'rgba(255,255,255,0.22)'; b.lineWidth = 1.2; path(b);
    }
    g.fillStyle = `rgba(190,185,175,${0.05 + r() * 0.08})`; g.fillRect(x + 3, 0, 29, h); // silvered by sun and salt
    g.fillStyle = '#1b130c'; g.fillRect(x, 0, 3, h); b.fillStyle = '#141414'; b.fillRect(x, 0, 3, h);
  }
});
const teakBumpTex = new THREE.CanvasTexture(teakBump); teakBumpTex.wrapS = teakBumpTex.wrapT = THREE.RepeatWrapping;
const deckTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#e7e3d9'; g.fillRect(0, 0, w, h); const r = mulberry(9);
  for (let i = 0; i < 1600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.14)'; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
  g.strokeStyle = 'rgba(0,0,0,0.045)'; for (let i = 0; i < w; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
  for (let i = 0; i < 5; i++) { g.strokeStyle = `rgba(70,65,55,${0.03 + r() * 0.04})`; g.lineWidth = 2 + r() * 5; g.lineCap = 'round'; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 30 - 15, y + r() * 30 - 15); g.stroke(); } // scuffs
});
const deckBump = dataTex(128, 128, (g, w, h) => { // moulded non-slip: raised diamonds between the grooves
  g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#303030'; g.lineWidth = 2.2;
  for (let i = -w; i < 2 * w; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
  const r = mulberry(19); for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.25)'; g.fillRect(r() * w, r() * h, 1, 1); }
});
deckBump.repeat.set(2, 2);
const woodTex = canvasTex(256, 256, (g, w, h) => { // varnished mahogany: long grain, multiplied by the material colour
  const r = mulberry(23); g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 140; k++) { const x = r() * w, a = 0.04 + r() * 0.12, lw = 0.6 + r() * 2.5, c1 = r() * 10 - 5, c2 = r() * 10 - 5; g.strokeStyle = r() < 0.7 ? `rgba(60,30,15,${a})` : `rgba(255,235,210,${a})`; g.lineWidth = lw; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + c1, h / 3, x + c2, 2 * h / 3, x, h); g.stroke(); }
  for (let k = 0; k < 6; k++) { const y = r() * h; g.fillStyle = `rgba(255,240,220,${0.04 + r() * 0.05})`; g.fillRect(0, y, w, 4 + r() * 14); } // ray flecks
});
const brushTex = dataTex(64, 256, (g, w, h) => { // brushed metal: roughness streaks along v (the length of a tube)
  g.fillStyle = '#b0b0b0'; g.fillRect(0, 0, w, h); const r = mulberry(31);
  for (let k = 0; k < 220; k++) { const v = 120 + r() * 135 | 0; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(r() * w, 0, 0.5 + r() * 1.2, h); }
});
const ropeBump = dataTex(64, 64, (g, w, h) => { // three-strand lay: diagonal strands
  g.fillStyle = '#404040'; g.fillRect(0, 0, w, h);
  for (let k = -3; k < 6; k++) { g.save(); g.translate(k * w / 3, 0); g.transform(1, 0, 1, 1, 0, 0); g.fillStyle = '#e0e0e0'; g.fillRect(2, 0, w / 3 - 4, h); g.restore(); }
});
deckTex.repeat.set(2, 2);
function sailTex(o) { // o: {base, seam, uv (strip colour), battens, reefs, text, textCol, seams}
  // the colour map, plus a bump map (t.userData.bump) of the cloth build: panel seams with their stitching, batten
  // pockets, corner patches and the leech tape stand slightly proud and catch a grazing light
  const bc = document.createElement('canvas'); bc.width = 256; bc.height = 512; const bg = bc.getContext('2d');
  const t = canvasTex(256, 512, (g, w, h) => {
    const Y = v => (1 - v) * h, X = u => u * w, both = f => { f(g, 1); f(bg, 0); };
    g.fillStyle = o.base; g.fillRect(0, 0, w, h); bg.fillStyle = '#808080'; bg.fillRect(0, 0, w, h);
    const r = mulberry(o.seed || 4);
    for (let i = 0; i < 2500; i++) { const x = r() * w, y = r() * h, a = r(); g.fillStyle = `rgba(150,140,120,${a * 0.05})`; g.fillRect(x, y, 2, 1); bg.fillStyle = `rgba(0,0,0,${a * 0.12})`; bg.fillRect(x, y, 2, 1); }
    const n = o.seams || 12;
    for (let k = 1; k < n; k++) {
      const y = Y(k / n);
      g.strokeStyle = o.seam; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); g.globalAlpha = 0.4; g.beginPath(); g.moveTo(0, y + 3); g.lineTo(w, y + 3); g.stroke(); g.globalAlpha = 1;
      g.strokeStyle = 'rgba(90,85,75,0.16)'; g.lineWidth = 0.6; for (const d of [-1.5, 4.5]) { g.beginPath(); g.moveTo(0, y + d); g.lineTo(w, y + d); g.stroke(); } // stitching
      bg.fillStyle = '#b4b4b4'; bg.fillRect(0, y - 1.5, w, 6); bg.fillStyle = '#6a6a6a'; bg.fillRect(0, y - 2, w, 0.8); bg.fillRect(0, y + 4.6, w, 0.8);
    }
    both((c, col) => { c.fillStyle = col ? 'rgba(190,180,160,0.5)' : '#a8a8a8';
      c.beginPath(); c.moveTo(0, h); c.lineTo(X(0.16), h); c.lineTo(0, Y(0.07)); c.fill();
      c.beginPath(); c.moveTo(w, h); c.lineTo(X(0.8), h); c.lineTo(w, Y(0.09)); c.fill();
      c.fillRect(0, 0, w, Y(0.95)); });
    if (o.uv) { g.fillStyle = o.uv; g.fillRect(X(0.925), 0, w, h); g.fillRect(0, Y(0.045), w, h); bg.fillStyle = '#a0a0a0'; bg.fillRect(X(0.925), 0, w, h); bg.fillRect(0, Y(0.045), w, h); }
    if (o.battens) o.battens.forEach(v => { g.fillStyle = 'rgba(110,100,85,0.5)'; g.fillRect(X(o.full ? 0.03 : 0.66), Y(v) - 4, X(o.full ? 0.97 : 0.34), 8); g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(X(o.full ? 0.04 : 0.67), Y(v) - 2, X(o.full ? 0.95 : 0.32), 3);
      bg.fillStyle = '#d8d8d8'; bg.fillRect(X(o.full ? 0.03 : 0.66), Y(v) - 4, X(o.full ? 0.97 : 0.34), 8); bg.fillStyle = '#f0f0f0'; bg.fillRect(X(o.full ? 0.04 : 0.67), Y(v) - 2, X(o.full ? 0.95 : 0.32), 3); });
    if (o.reefs) o.reefs.forEach(v => { g.fillStyle = 'rgba(95,85,70,0.55)'; for (let u = 0.06; u < 0.95; u += 0.06) { g.beginPath(); g.arc(X(u), Y(v), 2.2, 0, 7); g.fill(); bg.fillStyle = '#e0e0e0'; bg.beginPath(); bg.arc(X(u), Y(v), 3, 0, 7); bg.fill(); } g.fillStyle = 'rgba(190,180,160,0.6)'; g.fillRect(0, Y(v) - 7, X(0.06), 14); g.fillRect(X(0.94), Y(v) - 7, X(0.06), 14); bg.fillStyle = '#b0b0b0'; bg.fillRect(0, Y(v) - 7, X(0.06), 14); bg.fillRect(X(0.94), Y(v) - 7, X(0.06), 14); });
    if (o.text) { g.fillStyle = o.textCol; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText(o.text, X(0.5), Y(0.7)); }
    g.fillStyle = 'rgba(120,110,95,0.6)'; g.fillRect(w - 3, 0, 3, h); bg.fillStyle = '#b8b8b8'; bg.fillRect(w - 5, 0, 5, h);
  });
  const bt = new THREE.CanvasTexture(bc); bt.anisotropy = t.anisotropy; t.userData.bump = bt; return t;
}
const compassTex = canvasTex(128, 128, (g, w) => {
  g.fillStyle = '#16191c'; g.fillRect(0, 0, w, w); g.translate(64, 64);
  for (let a = 0; a < 360; a += 10) { g.save(); g.rotate(a * D2R); g.fillStyle = '#e9e4d8'; g.fillRect(-1, -60, 2, a % 30 ? 7 : 13); g.restore(); }
  g.fillStyle = '#ffb36b'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 0, -32);
  g.fillStyle = '#e9e4d8'; g.font = 'bold 18px sans-serif'; g.fillText('S', 0, 34); g.fillText('E', 34, 0); g.fillText('W', -34, 0);
});

const std = (o) => new THREE.MeshStandardMaterial(o);
// physical material (clearcoat: varnish, gelcoat, glossy paint) on capable screens; plain standard on phones
const phys = o => { if (!LOWQ) return new THREE.MeshPhysicalMaterial(o); const p = Object.assign({}, o); for (const k of ['clearcoat', 'clearcoatRoughness']) delete p[k]; return std(p); };
const brushed = (rep) => { const t = brushTex.clone(); t.needsUpdate = true; t.repeat.set(rep, 1); return t; };
const M = {
  gel: phys({ color: 0xf2f1ec, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
  deck: std({ map: deckTex, bumpMap: deckBump, bumpScale: 1.2, roughness: 0.85 }),
  metal: std({ color: 0xd8dde2, roughness: 0.3, roughnessMap: brushed(2), metalness: 0.95 }),
  alu: std({ color: 0xbcc3c9, roughness: 0.5, roughnessMap: brushed(1), metalness: 0.75 }),
  dark: std({ color: 0x15181b, roughness: 0.55 }),
  glass: std({ color: 0x0a0f13, roughness: 0.06, metalness: 0.5 }),
  wire: std({ color: 0x9ea6ad, roughness: 0.35, metalness: 0.85 }),
  stay: std({ color: 0x9ea6ad, roughness: 0.35, metalness: 0.85, alphaToCoverage: true }), // rigging wire, anti-aliased (wireAA)
  rope: std({ color: 0xe8e3d6, roughness: 0.9 }),
  ropeR: std({ color: 0xb4412f, roughness: 0.9 }), ropeB: std({ color: 0x2c5b8c, roughness: 0.9 }),
  anti: std({ color: new THREE.Color().setRGB(0.09, 0.025, 0.028), roughness: 0.85 }),
  antiB: std({ color: 0x111214, roughness: 0.85 }),
  interior: std({ color: 0x3a2618, roughness: 0.9, side: THREE.BackSide }),
  orange: std({ color: 0xe0592a, roughness: 0.6 }),
  leather: std({ color: 0x1b1a19, roughness: 0.65 }),
  compass: std({ map: compassTex, roughness: 0.4 }),
  varnish: phys({ color: 0x7a4220, map: woodTex, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.06 }),
  brass: std({ color: 0xc9a24a, roughness: 0.34, roughnessMap: brushed(3), metalness: 0.9 }),
  bronze: std({ color: 0x8a6a3c, roughness: 0.38, metalness: 0.85 }),
  dome: std({ color: 0x223344, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.25 }),
  solar: std({ color: 0x0f1a2e, roughness: 0.15, metalness: 0.4 }),
  rubber: std({ color: 0x5a5f63, roughness: 0.8 }),
  ttR: std({ color: 0xd8322a, roughness: 0.8, side: THREE.DoubleSide }), ttG: std({ color: 0x2aa84a, roughness: 0.8, side: THREE.DoubleSide }),
};
// thin rigging wire: thinner than a pixel, MSAA breaks a stay into dashes. Keep each wire (a unit CYL rod) at least ~0.6 px
// wide and fade it by how much it was widened (alpha to coverage, so no sorting), the way distant power lines are drawn
function wireAA(m) {
  m.onBeforeCompile = s => {
    s.uniforms.uPxH = U.uPxH;
    s.vertexShader = 'uniform float uPxH; varying float vWA;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float rW=length(modelMatrix[0].xyz); vec4 mc=modelViewMatrix*vec4(0.0,position.y,0.0,1.0);
        float px=max(-mc.z,0.01)*2.0/(projectionMatrix[1][1]*uPxH), rN=max(rW,px*0.7); vWA=sqrt(rW/rN); transformed.xz*=rN/rW; }`);
    s.fragmentShader = 'varying float vWA;\n' + s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=vWA;');
  };
  m.customProgramCacheKey = () => 'wireAA';
  return m;
}
wireAA(M.stay);
const sharedMats = new Set(Object.values(M));
const teakCache = {};
function teakMat(ru, rv) {
  const k = ru.toFixed(1) + '_' + rv.toFixed(1);
  if (!teakCache[k]) { const t = teakTex.clone(), b = teakBumpTex.clone(); t.needsUpdate = b.needsUpdate = true; t.repeat.set(ru, rv); b.repeat.set(ru, rv); teakCache[k] = std({ map: t, bumpMap: b, bumpScale: 1.5, roughness: 0.8 }); sharedMats.add(teakCache[k]); }
  return teakCache[k];
}
function mesh(g, m, parent = yacht, cast = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; }
function box(w, h, d, m, x, y, z, parent = yacht, cast = true) { const o = mesh(new THREE.BoxGeometry(w, h, d), m, parent, cast); o.position.set(x, y, z); return o; }
const teakBox = (w, h, d, x, y, z, p = yacht) => box(w, h, d, teakMat(Math.max(w, 0.1) / 0.55, Math.max(d, 0.1) / 0.55), x, y, z, p);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false), UPV = new THREE.Vector3(0, 1, 0), _rv = new THREE.Vector3();
function setRod(m, a, b, r) { _rv.subVectors(b, a); const L = _rv.length() || 1e-4; m.position.copy(a).addScaledVector(_rv, 0.5); m.quaternion.setFromUnitVectors(UPV, _rv.divideScalar(L)); m.scale.set(r, L, r); }
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function rod(a, b, r, m, parent = yacht, cast = false) { const o = new THREE.Mesh(CYL, m === M.wire ? M.stay : m); o.castShadow = cast; setRod(o, V(...a), V(...b), r); parent.add(o); return o; }
function tube(pts, r, m, parent = yacht, cast = false) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal');
  return mesh(new THREE.TubeGeometry(c, Math.max(8, pts.length * 10), r, 6, false), m, parent, cast);
}
// rounded box: a box whose edges and corners are rounded with radius r (n segments per round-over)
function rboxGeo(w, h, d, r, n = 3) {
  const e = [w / 2, h / 2, d / 2]; r = Math.max(1e-4, Math.min(r, e[0] - 1e-4, e[1] - 1e-4, e[2] - 1e-4));
  const N = 2 * n + 1, g = new THREE.BoxGeometry(1, 1, 1, N, N, N), P = g.attributes.position, Nr = g.attributes.normal, p = [0, 0, 0], c = [0, 0, 0];
  for (let k = 0; k < P.count; k++) {
    for (let a = 0; a < 3; a++) {
      const i = Math.round((P.getComponent(k, a) + 0.5) * N);
      p[a] = i <= n ? -e[a] + r * i / n : e[a] - r * (N - i) / n; c[a] = Math.max(-(e[a] - r), Math.min(e[a] - r, p[a]));
    }
    const dx = p[0] - c[0], dy = p[1] - c[1], dz = p[2] - c[2], l = Math.hypot(dx, dy, dz) || 1;
    P.setXYZ(k, c[0] + dx / l * r, c[1] + dy / l * r, c[2] + dz / l * r); Nr.setXYZ(k, dx / l, dy / l, dz / l);
  }
  return g;
}
function rbox(w, h, d, r, m, x, y, z, parent = yacht, cast = true) { const o = mesh(rboxGeo(w, h, d, r, r > 0.03 ? 3 : 2), m, parent, cast); o.position.set(x, y, z); return o; }
const teakRBox = (w, h, d, r, x, y, z, p = yacht) => rbox(w, h, d, r, teakMat(Math.max(w, 0.1) / 0.55, Math.max(d, 0.1) / 0.55), x, y, z, p);
// rounded polygon (corners filleted with radius r) as a THREE.Shape
function roundPoly(pts, r) {
  const s = new THREE.Shape(), n = pts.length, at = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.min(d, l / 2) / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = at(p, pts[(i + n - 1) % n], r), b = at(p, pts[(i + 1) % n], r);
    i ? s.lineTo(a[0], a[1]) : s.moveTo(a[0], a[1]); s.quadraticCurveTo(p[0], p[1], b[0], b[1]);
  }
  s.closePath(); return s;
}
// a flat 2D shape laid onto a curved surface: map(u, v) → [x, y, z]. Triangles are split until no edge is longer than
// seg (so they follow the surface); out is the outward direction, the winding is turned to face it
function shapeOn(shape, map, m, out, seg = 0.1, parent = yacht) {
  const sg = new THREE.ShapeGeometry(shape, 6), SP = sg.attributes.position, SI = sg.index.array, tris = [], pos = [];
  for (let k = 0; k < SI.length; k += 3) tris.push([0, 1, 2].map(q => [SP.getX(SI[k + q]), SP.getY(SI[k + q])]));
  while (tris.length) {
    const t = tris.pop(), l = [0, 1, 2].map(q => Math.hypot(t[(q + 1) % 3][0] - t[q][0], t[(q + 1) % 3][1] - t[q][1])), q = l.indexOf(Math.max(...l));
    if (l[q] <= seg) { for (const p of t) pos.push(...map(p[0], p[1])); continue; }
    const a = t[q], b = t[(q + 1) % 3], c = t[(q + 2) % 3], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    tris.push([a, mid, c], [mid, b, c]);
  }
  sg.dispose();
  const n = V(0, 0, 0), a = V(), b = V(), c = V();
  for (let k = 0; k < pos.length; k += 9) { a.fromArray(pos, k); b.fromArray(pos, k + 3).sub(a); c.fromArray(pos, k + 6).sub(a); n.add(b.cross(c)); }
  if (out && n.dot(out) < 0) for (let k = 0; k < pos.length; k += 9) for (let q = 0; q < 3; q++) { const t = pos[k + 3 + q]; pos[k + 3 + q] = pos[k + 6 + q]; pos[k + 6 + q] = t; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return mesh(g, m, parent, false);
}
// a profile swept along z: prof(z) → [[x, y], ...] (same count for every z); flip reverses the winding (mirrored side)
function loftZ(prof, z0, z1, nz, m, flip = false, caps = true) {
  const pos = [], idx = []; let np = 0;
  for (let i = 0; i <= nz; i++) { const z = lerp(z0, z1, i / nz), pr = prof(z); np = pr.length; for (const [x, y] of pr) pos.push(x, y, z); }
  for (let i = 0; i < nz; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + 1, c = a + np, d = c + 1; if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const o = mesh(g, m);
  if (caps) for (const [z, f] of [[z0, -1], [z1, 1]]) {
    const pr = prof(z), sh = new THREE.Shape(pr.map(([x, y]) => new THREE.Vector2(f * x, y))), cg = new THREE.ShapeGeometry(sh);
    if (f < 0) cg.rotateY(Math.PI); cg.translate(0, 0, z); mesh(cg, m);
  }
  return o;
}
// modern GRP coachroof: plan outline with rounded front corners (radius o.rc), raked sides and front (o.sideIn,
// o.frontIn), a round-over of radius o.rf into the cambered roof. Open aft; aftSection() gives the outline for the
// aft bulkhead. Windows are laid on with wallPt (sides) and frontPt (front face).
function roundHouse(o) {
  const NS = 18, NC = 10, NF = 6, MH = NS + NC + NF, ts = NS / MH, tc = (NS + NC) / MH, r = o.rf, Hb = o.base(lerp(o.zF, o.zA, 0.5));
  const ol = (t, ds, df) => {
    const rcr = Math.max(0.05, o.rc - Math.min(ds, df)), zf = o.zF + df, zc = zf + rcr, xc = o.wb(zc) - ds - rcr;
    if (t <= ts) { const z = lerp(o.zA, zc, t / ts); return [o.wb(z) - ds, z]; }
    if (t <= tc) { const a = (t - ts) / (tc - ts) * Math.PI / 2; return [xc + rcr * Math.cos(a), zc - rcr * Math.sin(a)]; }
    return [xc * (1 - (t - tc) / (1 - tc)), zf];
  };
  const plane = inT => { const b0 = Math.atan2(inT, o.roof - Hb); return { b0, inT, wt: o.roof - r * (1 - Math.sin(b0)) }; };
  const S = plane(o.sideIn), F = plane(o.frontIn), rings = [];
  for (let k = 0; k <= 4; k++) { const a = k / 4; rings.push({ dS: a * S.inT, dF: a * F.inT, yS: z => lerp(o.base(z), S.wt, a), yF: z => lerp(o.base(z), F.wt, a) }); }
  for (let k = 1; k <= 7; k++) {
    const f = k / 7, bs = lerp(S.b0, Math.PI / 2, f), bf = lerp(F.b0, Math.PI / 2, f);
    rings.push({ dS: S.inT + r * (Math.cos(S.b0) - Math.cos(bs)), dF: F.inT + r * (Math.cos(F.b0) - Math.cos(bf)), yS: () => S.wt + r * (Math.sin(bs) - Math.sin(S.b0)), yF: () => F.wt + r * (Math.sin(bf) - Math.sin(F.b0)) });
  }
  const fr = t => t <= ts ? 0 : t >= tc ? 1 : smooth(0, 1, (t - ts) / (tc - ts));
  const pos = [], idx = [], NR = 2 * MH + 1;
  for (const R of rings) for (let j = 0; j < NR; j++) {
    const t = j <= MH ? j / MH : (2 * MH - j) / MH, sd = j <= MH ? 1 : -1, [x, z] = ol(t, R.dS, R.dF);
    pos.push(sd * x, lerp(R.yS(z), R.yF(z), fr(t)), z);
  }
  for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < NR - 1; j++) { const a = k * NR + j, b = a + 1, c = a + NR, d = c + 1; idx.push(a, b, c, b, d, c); }
  // roof: rows across between mirrored points of the top ring, camber fading out toward the front edge
  const top = rings[rings.length - 1], T0 = (rings.length - 1) * NR, C = 12;
  const zFr = o.zF + top.dF, rfac = z => smooth(zFr, zFr + o.rc + 0.25, z);
  const tops = []; for (let j = 0; j <= MH; j++) tops.push(ol(j / MH, top.dS, top.dF));
  const hw = z => { if (z >= tops[0][1]) return tops[0][0]; for (let j = 1; j <= MH; j++) if (z >= tops[j][1]) { const [x0, z0] = tops[j - 1], [x1, z1] = tops[j]; return lerp(x1, x0, (z - z1) / (z0 - z1 || 1)); } return tops[MH][0]; };
  const roofY = (x, z) => { const w = Math.max(0.05, hw(z)); return o.roof + o.camber * Math.max(0, 1 - (x / w) ** 2) * rfac(z); };
  const rowIdx = [];
  for (let i = 0; i <= MH; i++) {
    const [xs, z] = tops[i], row = [];
    for (let c = 0; c <= C; c++) {
      if (c === 0) { row.push(T0 + i); continue; } if (c === C) { row.push(T0 + (i === MH ? MH : 2 * MH - i)); continue; }
      const x = lerp(xs, -xs, c / C); pos.push(x, roofY(x, z), z); row.push(pos.length / 3 - 1);
    }
    rowIdx.push(row);
  }
  for (let i = 0; i < MH; i++) for (let c = 0; c < C; c++) { const a = rowIdx[i][c], b = rowIdx[i][c + 1], cc = rowIdx[i + 1][c], d = rowIdx[i + 1][c + 1]; idx.push(a, cc, b, b, cc, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  mesh(g, o.mat);
  const aftSection = () => { const p = []; for (const R of rings) { const [x] = ol(0, R.dS, R.dF); p.push([x, R.yS(o.zA)]); } for (let c = 1; c < C; c++) { const x = lerp(tops[0][0], -tops[0][0], c / C); p.push([x, roofY(x, o.zA)]); } for (let k = rings.length - 1; k >= 0; k--) { const [x] = ol(0, rings[k].dS, rings[k].dF); p.push([-x, rings[k].yS(o.zA)]); } return p; };
  const wallPt = (z, a, sd, off = 0.006) => [sd * (o.wb(z) - a * S.inT + off * Math.cos(S.b0)), lerp(o.base(z), S.wt, a) + off * Math.sin(S.b0), z];
  const frontPt = (x, a, off = 0.006) => { const z = o.zF + a * F.inT; return [x, lerp(o.base(z), F.wt, a) + off * Math.sin(F.b0), z - off * Math.cos(F.b0)]; };
  const wallLen = Math.hypot(S.inT, S.wt - Hb), frontLen = Math.hypot(F.inT, F.wt - o.base(o.zF)), frontHalf = o.wb(o.zF + o.rc) - o.rc;
  return { roofY, aftSection, wallPt, frontPt, wallLen, frontLen, frontHalf, hw };
}
// points on a lofted round-bilge hull (H.pt) at station t and height y, with the outward normal
function hullAt(H, t, y, sd = 1) {
  let lo = 0, hi = 1; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (H.pt(t, m)[1] < y) lo = m; else hi = m; }
  const s = (lo + hi) / 2, p = H.pt(t, s), ps = H.pt(t, Math.min(1, s + 0.01)), pt = H.pt(Math.min(1, t + 0.005), s), L = H.loa;
  const a = V(ps[0] - p[0], ps[1] - p[1], 0), b = V(pt[0] - p[0], pt[1] - p[1], 0.005 * L), n = new THREE.Vector3().crossVectors(b, a).normalize();
  if (n.x < 0) n.negate();
  return { p: V(sd * p[0], p[1], H.z0 + t * L), n: V(sd * n.x, n.y, n.z) };
}
function winch(x, y, z, s = 1, parent = yacht, bronze = false) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.04, 20), bronze ? M.bronze : M.alu, g).position.y = 0.02;
  mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.11, 20), bronze ? M.bronze : M.metal, g).position.y = 0.095;
  if (bronze) for (let k = 0; k < 3; k++) mesh(new THREE.TorusGeometry(0.072, 0.004, 4, 24), M.brass, g).position.y = 0.06 + k * 0.035, g.children[g.children.length - 1].rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.05, 0.062, 0.05, 20), M.dark, g).position.y = 0.175;
  return g;
}
function classicWheel(x, y, z, r, parent = yacht) { // varnished spoked wheel with turned handles and brass hub
  const w = new THREE.Group(); w.position.set(x, y, z); parent.add(w);
  const rim = mesh(new THREE.TorusGeometry(r, r * 0.05, 12, 72), M.varnish, w); rim.scale.z = 1.5;
  for (const dz of [-1, 1]) mesh(new THREE.TorusGeometry(r, r * 0.012, 6, 72), M.brass, w).position.z = dz * r * 0.07;
  const n = 10;
  for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2, c = Math.cos(a), s2 = Math.sin(a);
    const sp = mesh(new THREE.CylinderGeometry(r * 0.018, r * 0.03, r * 0.85, 10), M.varnish, w); sp.position.set(c * r * 0.55, s2 * r * 0.55, 0); sp.rotation.z = a - Math.PI / 2;
    const h1 = mesh(new THREE.CylinderGeometry(r * 0.028, r * 0.036, r * 0.17, 10), M.varnish, w); h1.position.set(c * r * 1.13, s2 * r * 1.13, 0); h1.rotation.z = a - Math.PI / 2;
    mesh(new THREE.SphereGeometry(r * 0.04, 10, 8), M.varnish, w).position.set(c * r * 1.23, s2 * r * 1.23, 0);
    mesh(new THREE.TorusGeometry(r * 0.03, r * 0.008, 5, 12), M.brass, w).position.set(c * r * 1.05, s2 * r * 1.05, 0), w.children[w.children.length - 1].rotation.set(Math.PI / 2, 0, a);
  }
  const hub = mesh(new THREE.CylinderGeometry(r * 0.15, r * 0.17, r * 0.22, 24), M.brass, w); hub.rotation.x = Math.PI / 2;
  const cap = mesh(new THREE.SphereGeometry(r * 0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.brass, w); cap.rotation.x = Math.PI / 2; cap.position.z = r * 0.11;
  mesh(new THREE.TorusGeometry(r * 0.27, r * 0.03, 8, 32), M.varnish, w);
  return w;
}
function dialTex(draw) { // analog brass-bezel instrument face, redrawn live
  const c = document.createElement('canvas'); c.width = c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { c, g: c.getContext('2d'), t, draw };
}
function dialFace(g, lab) {
  const W = 256, cx = 128; g.clearRect(0, 0, W, W);
  const gr = g.createRadialGradient(cx, cx - 30, 10, cx, cx, 128); gr.addColorStop(0, '#f6efdc'); gr.addColorStop(1, '#d9ccad'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cx, 127, 0, 7); g.fill();
  g.fillStyle = '#2a2620'; g.font = '600 18px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; if (lab) g.fillText(lab, cx, cx + 52);
}
function dialTicks(g, a0, a1, n, major, labels) {
  const cx = 128; g.strokeStyle = '#2a2620';
  for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n, M2 = k % major === 0; g.lineWidth = M2 ? 3 : 1.5; const r0 = M2 ? 96 : 104; g.beginPath(); g.moveTo(cx + Math.sin(a) * r0, cx - Math.cos(a) * r0); g.lineTo(cx + Math.sin(a) * 116, cx - Math.cos(a) * 116); g.stroke(); if (M2 && labels) { g.fillStyle = '#2a2620'; g.font = '600 19px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(labels(k / major), cx + Math.sin(a) * 78, cx - Math.cos(a) * 78); } }
}
function dialNeedle(g, a, len, col, w) { const cx = 128; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - Math.sin(a) * 18, cx + Math.cos(a) * 18); g.lineTo(cx + Math.sin(a) * len, cx - Math.cos(a) * len); g.stroke(); g.fillStyle = '#b08a3a'; g.beginPath(); g.arc(cx, cx, 8, 0, 7); g.fill(); }
function brassDial(pos, normal, r, D, parent = yacht) {
  const g = new THREE.Group(); g.position.copy(pos); g.lookAt(pos.clone().add(normal)); parent.add(g);
  mesh(new THREE.CylinderGeometry(r * 1.15, r * 1.2, r * 0.35, 32), M.brass, g, false).rotation.x = Math.PI / 2;
  const fm = std({ map: D.t, emissiveMap: D.t, emissive: 0x000000, roughness: 0.35 }); fm.userData.lk = 0.05;
  const f = mesh(new THREE.CircleGeometry(r, 40), fm, g, false); f.position.z = r * 0.18;
  const gl = mesh(new THREE.SphereGeometry(r * 1.02, 24, 6, 0, Math.PI * 2, 0, 0.5), std({ color: 0xffffff, roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.12 }), g, false); gl.rotation.x = Math.PI / 2; gl.position.z = r * 0.02;
  return fm;
}
function wheel(x, y, z, r, parent = yacht) {
  const w = new THREE.Group(); w.position.set(x, y, z); parent.add(w);
  mesh(new THREE.TorusGeometry(r, r * 0.044, 10, 56), M.leather, w);
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; rod([0, 0, 0], [Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, 0], r * 0.022, M.metal, w, true); }
  const hub = mesh(new THREE.CylinderGeometry(r * 0.1, r * 0.1, r * 0.24, 16), M.metal, w); hub.rotation.x = Math.PI / 2;
  return w;
}
function binnacle(x, sole, z, top, compass) {
  rod([x, sole, z], [x, top, z], 0.065, M.gel, yacht, true);
  box(0.2, 0.03, 0.2, M.metal, x, sole + 0.02, z);
  mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.08, 24), M.dark).position.set(x, top + 0.04, z);
  let card = null;
  if (compass) {
    card = mesh(new THREE.CircleGeometry(0.1, 32), M.compass, yacht, false); card.rotation.order = 'YXZ'; card.position.set(x, top + 0.085, z);
    mesh(new THREE.SphereGeometry(0.11, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.dome, yacht, false).position.set(x, top + 0.08, z);
  }
  tube([[x - 0.2, top - 0.22, z + 0.02], [x - 0.17, top + 0.18, z - 0.06], [x, top + 0.24, z - 0.08], [x + 0.17, top + 0.18, z - 0.06], [x + 0.2, top - 0.22, z + 0.02]], 0.014, M.metal);
  return card;
}

// ---------- hull: lofted from sheer, half-beam and keel-line functions; painted stripes in the shader
let lastHull = null; // the hull the current builder lofted (used by the boat–water effects)
function hullGeometry(H, S = 72, R = 30) {
  lastHull = H;
  const pos = [], sh = [], idx = [], zOf = t => H.z0 + t * H.loa;
  const strip = (ptf, side) => {
    const b0 = pos.length / 3;
    for (let i = 0; i <= S; i++) { const t = i / S, z = zOf(t), fb = H.sheer(t); for (let j = 0; j <= R; j++) { const [x, y] = ptf(t, j / R); pos.push(side * x, y, z); sh.push(fb); } }
    for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) {
      const a = b0 + i * (R + 1) + j, b = a + 1, c = a + R + 1, d = c + 1;
      if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  };
  const parts = H.chine ? [(t, s) => H.bottom(t, s), (t, s) => H.top(t, s)] : [(t, s) => H.pt(t, s)];
  for (const f of parts) for (const side of [1, -1]) strip(f, side);
  // transom
  const all = s => H.chine ? (s < 0.5 ? H.bottom(1, s * 2) : H.top(1, s * 2 - 1)) : H.pt(1, s);
  const fb = H.sheer(1), yk = H.keelY(1), zc = zOf(1) + (H.transomRake || 0) * 0, C = pos.length / 3; pos.push(0, (fb + yk) / 2, zc); sh.push(fb);
  const ring = [];
  for (let j = 0; j <= 2 * R; j++) { const [x, y] = all(j / (2 * R)); ring.push([x, y]); }
  const tS = pos.length / 3; ring.forEach(([x, y]) => { pos.push(x, y, zc + (H.transomRake || 0) * (y - yk)); sh.push(fb); });
  const tP = pos.length / 3; ring.forEach(([x, y]) => { pos.push(-x, y, zc + (H.transomRake || 0) * (y - yk)); sh.push(fb); });
  for (let j = 0; j < 2 * R; j++) { idx.push(C, tS + j, tS + j + 1); idx.push(C, tP + j + 1, tP + j); }
  idx.push(C, tS + 2 * R, tP + 2 * R);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSheer', new THREE.Float32BufferAttribute(sh, 1));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// boat finish uniforms: the boat's inverse world matrix (shaders work in the boat frame), the baked top-down height map
// used for ambient occlusion, and the wet-hull texture (how high the water has reached along each side, drying off)
const FIN = {
  uBoatInv: { value: new THREE.Matrix4() }, uAO: { value: null }, uAOb: { value: new THREE.Vector4(0, 0, 1, 1) }, uAOl: { value: new THREE.Vector3(1, 3, 5) }, uAOk: { value: 0 },
  wet: new Uint8Array(16 * 4 * 4), wetH: new Float32Array(16 * 4).fill(-0.5), uWetT: { value: null }, uWetP: { value: new THREE.Vector4(0, 1, 0, 0) },
};
FIN.uWetT.value = new THREE.DataTexture(FIN.wet, 16, 4, THREE.RGBAFormat); FIN.uWetT.value.magFilter = FIN.uWetT.value.minFilter = THREE.LinearFilter; FIN.uWetT.value.needsUpdate = true;
const FIN_VS = 'uniform mat4 uBoatInv; varying vec3 vBL;\n', FIN_VS_MAIN = 'vBL=(uBoatInv*modelMatrix*vec4(transformed,1.0)).xyz;';
// bump a shading normal by a procedural height (metres) via screen derivatives, like a bump map without a texture
const BUMP_GLSL = `vec3 bumpH(vec3 n, float h){ vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition); float hx=dFdx(h), hy=dFdy(h);
  vec3 r1=cross(dpy,n), r2=cross(n,dpx); float det=dot(dpx,r1); vec3 gr=sign(det)*(hx*r1+hy*r2); return normalize(abs(det)*n-gr); }`;
function hullMaterial(o) { // top/cove/boot/bottom colours (linear), boot band heights, cove offsets below sheer; o.alu adds welded plate detail
  // painted and gelcoat hulls get a clearcoat (on capable screens), faint fairing waves in the reflections, a waterline
  // stain and salt/dirt streaks; every hull darkens and turns glossy where the sea has wetted it (FIN.uWetT)
  const coat = !o.alu && !LOWQ;
  const m = coat ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: o.rough, metalness: o.metal || 0, clearcoat: 0.8, clearcoatRoughness: 0.08 }) : std({ color: 0xffffff, roughness: o.rough, metalness: o.metal || 0 });
  const v3 = c => `vec3(${c.map(x => x.toFixed(4)).join(',')})`;
  const coves = (o.coves || []).map(([a, b]) => `c=mix(c,${v3(o.cove)},smoothstep(${a}-fw,${a},dS)*(1.0-smoothstep(${b},${b}+fw,dS)));`).join('\n');
  const alu = o.alu ? `
      float fz=max(fwidth(P.z),1e-4), fy=max(fwidth(P.y),1e-4);
      float br=hn(vec2(P.z*0.35,P.y*60.0))*0.6+hn(vec2(P.z*1.7,P.y*14.0))*0.4;
      float dz=abs(fract(P.z/2.35+0.31)-0.5)*2.35, dy=min(abs(P.y-0.82),abs(P.y-(vSh-0.62)));
      float seam=max(1.0-smoothstep(0.004,0.004+fz*1.5,dz),1.0-smoothstep(0.004,0.004+fy*1.5,dy))*step(0.06,P.y);
      float bead=max(1.0-smoothstep(0.0,0.02+fz,dz),1.0-smoothstep(0.0,0.02+fy,dy))*step(0.06,P.y);
      float wl=(1.0-smoothstep(0.12,0.4,P.y))*smoothstep(0.05,0.1,P.y);
      float streak=smoothstep(0.55,0.95,hn(vec2(P.z*2.6,1.3)))*smoothstep(vSh-0.05,vSh-1.1,P.y)*smoothstep(0.3,0.9,P.y)*(0.6+0.4*hn(vec2(P.z*9.0,P.y*2.0)));
      c*=0.9+0.16*br; c=mix(c,c*0.62,seam*0.75); c=mix(c,c*1.08,bead*0.4*(1.0-seam));
      c=mix(c,c*vec3(0.72,0.74,0.62),wl*0.75); c=mix(c,c*vec3(0.86,0.86,0.84),streak*0.5);
      aluR=(br-0.5)*0.14+seam*0.3+wl*0.25+streak*0.12;` : `
      { float lum=dot(c,vec3(0.333)), dk=1.0-smoothstep(0.05,0.3,lum); // dark paint shows salt, light gelcoat shows dirt
        float st=smoothstep(0.5,0.92,hn(vec2(P.z*2.3,7.1)))*smoothstep(vSh-0.02,vSh-0.9,P.y)*(0.5+0.5*hn(vec2(P.z*11.0,P.y*1.5)));
        float wl0=${(o.boot ? o.bootHi : o.bootLo).toFixed(3)}, wl=smoothstep(wl0,wl0+0.01,P.y)*(1.0-smoothstep(wl0+0.02,wl0+0.06+0.05*hn(vec2(P.z*1.4,2.0)),P.y));
        c=mix(c,mix(c*vec3(0.9,0.88,0.8),c+vec3(0.05,0.05,0.045),dk),st*0.55);
        c=mix(c,mix(c*vec3(0.83,0.79,0.62),c+vec3(0.06,0.06,0.05),dk),wl*0.6); aluR=wl*0.2+st*0.05; }`;
  m.onBeforeCompile = s => {
    for (const k of ['uBoatInv', 'uWetT', 'uWetP']) s.uniforms[k] = FIN[k];
    s.vertexShader = FIN_VS + 'attribute float aSheer; varying float vLY; varying float vSh; varying vec3 vLP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLY=position.y; vSh=aSheer; vLP=position;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + FIN_VS_MAIN);
    s.fragmentShader = `varying float vLY; varying float vSh; varying vec3 vLP; varying vec3 vBL; uniform sampler2D uWetT; uniform vec4 uWetP;
      float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float hn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
      ` + s.fragmentShader.replace('#include <bumpmap_pars_fragment>', '#include <bumpmap_pars_fragment>\n' + BUMP_GLSL).replace('#include <color_fragment>', `#include <color_fragment>
      vec3 P=vLP; float fw=max(fwidth(vLY),1e-4)*1.2, dS=vSh-vLY, aluR=0.0;
      vec3 c=${v3(o.top)};
      ${alu}
      ${coves}
      ${o.boot ? `c=mix(c,${v3(o.boot)},1.0-smoothstep(${o.bootHi}-fw,${o.bootHi},vLY));` : ''}
      float bot=1.0-smoothstep(${o.bootLo},${o.bootLo}+fw,vLY);
      c=mix(c,${v3(o.bottom)},bot);
      // wet: the line the water last reached on this side at this station (twin hulls: 4 strips), ragged, with runnels
      float wetK; {
        float hx=uWetP.z>0.0 ? step(0.0,vBL.x) : 0.0, xo=uWetP.z>0.0 ? (hx*2.0-1.0)*uWetP.z : 0.0, sd=step(0.0,vBL.x-xo);
        float tt=clamp((vBL.z-uWetP.x)/uWetP.y,0.0,1.0), wh=texture2D(uWetT,vec2((tt*15.0+0.5)/16.0,(hx*2.0+sd+0.5)/4.0)).r*3.0-0.5;
        wh+=(hn(vec2(vBL.z*5.0,1.7))-0.5)*0.08+(hn(vec2(vBL.z*23.0,4.1))-0.5)*0.03;
        float run=smoothstep(0.82,0.95,hn(vec2(vBL.z*31.0,0.5)))*smoothstep(wh+0.3,wh,vBL.y);
        wetK=max(1.0-smoothstep(wh-0.05,wh+0.01,vBL.y),run*0.7)*step(-0.45,wh); }
      c*=1.0-wetK*mix(0.14,0.35,bot);
      diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+aluR*(1.0-bot)+bot*0.5,0.04,1.0); roughnessFactor=mix(roughnessFactor,0.05,wetK);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.0-bot;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${LOWQ ? '' : `normal=bumpH(normal,(hn(vec2(vLP.z*1.3,vLP.y*2.5))-0.5)*${o.alu ? '0.004' : '0.0015'}+(hn(vec2(vLP.z*0.45+3.0,vLP.y*0.9))-0.5)*0.003);`}`);
    if (coat) s.fragmentShader = s.fragmentShader.replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\nclearcoatNormal=normal;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat=mix(material.clearcoat*(1.0-bot),1.0,wetK);');
  };
  m.customProgramCacheKey = () => 'hull3' + JSON.stringify(o) + LOWQ;
  m.userData.hull = true;
  return m;
}
function deckMesh(H, holes, mat, lift = 0.004) {
  const sh = new THREE.Shape(), N = 56, zOf = t => H.z0 + t * H.loa;
  for (let i = 0; i <= N; i++) { const t = i / N; const x = Math.max(0.001, H.halfBeam(t) - 0.005); i ? sh.lineTo(x, -zOf(t)) : sh.moveTo(0.001, -zOf(0)); }
  for (let i = N; i >= 0; i--) { const t = i / N; sh.lineTo(-Math.max(0.001, H.halfBeam(t) - 0.005), -zOf(t)); }
  for (const [x0, x1, z0, z1] of holes) { const p = new THREE.Path(); p.moveTo(x0, -z0); p.lineTo(x0, -z1); p.lineTo(x1, -z1); p.lineTo(x1, -z0); p.closePath(); sh.holes.push(p); }
  const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
  const P = g.attributes.position; for (let k = 0; k < P.count; k++) P.setY(k, H.sheer((P.getZ(k) - H.z0) / H.loa) + lift);
  g.computeVertexNormals(); return mesh(g, mat);
}
function toeRail(H, r, mat, inset = 0.025) {
  const zOf = t => H.z0 + t * H.loa;
  for (const s of [1, -1]) { const pts = []; for (let i = 1; i <= 48; i++) { const t = 0.012 + i / 48 * 0.988; pts.push([s * (H.halfBeam(t) - inset), H.sheer(t) + r * 1.2, zOf(t)]); } tube(pts, r, mat); }
  const tp = []; for (let j = 0; j <= 12; j++) { const x = lerp(-1, 1, j / 12) * (H.halfBeam(1) - inset); tp.push([x, H.sheer(1) + r * 1.2, zOf(1) - 0.02]); } tube(tp, r, mat);
}
// lofted deckhouse / coachroof
function coachroof(o) {
  const camb = (x, w) => o.camber * (1 - (x / w) ** 2);
  const cBase = s => { const z = lerp(o.zF, o.zA, s); return [o.wb(z), o.base(z) - 0.01, z]; };
  const cTop = s => { const z = lerp(o.zF + o.rake, o.zA - (o.aftRake || 0), s); return [o.wt(z), o.roof, z]; };
  const roofY = (x, z) => o.roof + camb(x, o.wt(z));
  const K = 16, C = 10, pos = [], idx = [];
  const add = (x, y, z) => { pos.push(x, y, z); return pos.length / 3 - 1; };
  for (const s of [1, -1]) {
    const b0 = pos.length / 3;
    for (let i = 0; i <= K; i++) { const b = cBase(i / K), t = cTop(i / K); add(s * b[0], b[1], b[2]); add(s * t[0], t[1], t[2]); }
    for (let i = 0; i < K; i++) { const bi = b0 + i * 2, ti = bi + 1, b1 = bi + 2, t1 = bi + 3; if (s > 0) idx.push(bi, ti, b1, ti, t1, b1); else idx.push(bi, b1, ti, ti, b1, t1); }
  }
  const r0 = pos.length / 3;
  for (let i = 0; i <= K; i++) { const t = cTop(i / K); for (let c = 0; c <= C; c++) { const x = lerp(-t[0], t[0], c / C); add(x, o.roof + camb(x, t[0]), t[2]); } }
  for (let i = 0; i < K; i++) for (let c = 0; c < C; c++) { const a = r0 + i * (C + 1) + c, b = a + C + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  for (const end of [0, 1]) {
    const f0 = pos.length / 3, b = cBase(end), t = cTop(end);
    for (let c = 0; c <= C; c++) { const u = lerp(-1, 1, c / C); add(u * b[0], b[1], b[2]); add(u * t[0], o.roof + camb(u * t[0], t[0]), t[2]); }
    if (end === 1 && o.openAft) break;
    for (let c = 0; c < C; c++) { const bc = f0 + c * 2, tc = bc + 1, b1 = bc + 2, t1 = bc + 3; if (end === 0) idx.push(bc, tc, b1, tc, t1, b1); else idx.push(bc, b1, tc, tc, b1, t1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  mesh(g, o.mat);
  const winMesh = (pts, mat = o.winMat || M.glass) => { const g = new THREE.BufferGeometry(); const p = [], ix = []; pts.forEach(([a, b]) => p.push(...a, ...b)); for (let i = 0; i < pts.length - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return mesh(g, mat, yacht, false); };
  const sidePt = (s, sd, h) => { const b = cBase(s), t = cTop(s); return [sd * lerp(b[0], t[0], h) + sd * 0.008, lerp(b[1], t[1], h), lerp(b[2], t[2], h)]; };
  for (const sd of [1, -1]) for (const [s0, s1, lo0, lo1, hi] of (o.windows || [])) {
    const pts = []; for (let k = 0; k <= 10; k++) { const s = lerp(s0, s1, k / 10), lo = lerp(lo0, lo1, k / 10); const a = sidePt(s, sd, lo), b = sidePt(s, sd, hi); pts.push(sd > 0 ? [a, b] : [b, a]); }
    winMesh(pts);
  }
  const b = cBase(0), t = cTop(0);
  for (const [u0, u1, h0, h1] of (o.front || [])) {
    const pts = []; for (let k = 0; k <= 4; k++) { const u = lerp(u0, u1, k / 4); const a = [u * lerp(b[0], t[0], h0), lerp(b[1], o.roof, h0) + 0.004, lerp(b[2], t[2], h0) - 0.008], c = [u * lerp(b[0], t[0], h1), lerp(b[1], o.roof, h1) + 0.004, lerp(b[2], t[2], h1) - 0.008]; pts.push([a, c]); }
    winMesh(pts);
  }
  return { cBase, cTop, roofY, camb };
}
function guardrails(H, o) { // stanchions, lifelines, pulpit, pushpit
  const zOf = t => H.z0 + t * H.loa, ph = o.h;
  for (const sd of [1, -1]) {
    const P = t => [sd * (H.halfBeam(t) - o.inset), H.sheer(t) + ph, zOf(t)];
    if (o.pulpit) {
      const [t0, t1] = o.pulpit;
      tube([[sd * (H.halfBeam(t1) - o.inset), H.sheer(t1) + 0.02, zOf(t1)], P(t1), [sd * (H.halfBeam((t0 + t1) / 2) - o.inset), H.sheer((t0 + t1) / 2) + ph, zOf((t0 + t1) / 2)], [sd * o.pulpitGap, H.sheer(t0) + ph, zOf(t0)], [sd * o.pulpitGap, H.sheer(t0) + 0.02, zOf(t0)]], 0.014 * o.s, M.metal);
      rod([sd * (H.halfBeam((t0 + t1) / 2) - o.inset), H.sheer((t0 + t1) / 2), zOf((t0 + t1) / 2)], P((t0 + t1) / 2), 0.013 * o.s, M.metal);
    }
    for (const t of o.st) rod([sd * (H.halfBeam(t) - o.inset + 0.01), H.sheer(t), zOf(t)], P(t), 0.013 * o.s, M.metal, yacht, true);
    for (const f of o.lines) tube([o.pulpit ? o.pulpit[1] : o.st[0], ...o.st, o.push[0]].map(t => { const p = P(t); p[1] = H.sheer(t) + ph * f; return p; }), 0.0045 * o.s, M.wire);
    const [pa, pb] = o.push, pp = [[sd * (H.halfBeam(pa) - o.inset), H.sheer(pa) + ph * 1.08, zOf(pa)], [sd * (H.halfBeam(pb) - o.inset - 0.02), H.sheer(pb) + ph * 1.08, zOf(pb)], [sd * (H.halfBeam(1) - 0.2), H.sheer(1) + ph * 1.08, zOf(1) - 0.05], [sd * o.pushGap, H.sheer(1) + ph * 1.08, zOf(1) - 0.05]];
    tube(pp, 0.015 * o.s, M.metal);
    pp.forEach(p => rod([p[0], H.sheer(Math.min(1, (p[2] - H.z0) / H.loa)), p[2]], p, 0.014 * o.s, M.metal));
  }
}


// ---------- live helm electronics (canvas screens)
function screenMesh(w, h, pw, ph, parent = yacht) {
  const c = document.createElement('canvas'); c.width = pw; c.height = ph;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xbbbbbb }));
  parent.add(m); return { m, c, g: c.getContext('2d'), tex, w: pw, h: ph };
}
const INST = { night: false };
function instPal() { return INST.night ? { bg: '#060303', fg: '#d2402c', dim: '#6a1d14', acc: '#d2402c', lab: '#8a2a1c' } : { bg: '#0b1016', fg: '#eef3f6', dim: '#3a4652', acc: '#58c4ff', lab: '#8fa3b3' }; }
function trueWind(b) { const a = b.awa * D2R, x = b.aws * Math.cos(a) - Math.max(0, b.u), y = b.aws * Math.sin(a); return { tws: Math.hypot(x, y), twa: Math.atan2(y, x) * R2D }; }
function drawWindInst(S, b) {
  const g = S.g, W = S.w, H = S.h, P = instPal(), cx = W / 2, cy = H / 2 + 6, r = W * 0.4;
  g.fillStyle = P.bg; g.fillRect(0, 0, W, H);
  g.lineWidth = 9; g.strokeStyle = INST.night ? '#5a1a12' : '#b8322c'; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2 - 1.05, -Math.PI / 2 - 0.35); g.stroke();
  g.strokeStyle = INST.night ? '#5a1a12' : '#2fa04a'; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2 + 0.35, -Math.PI / 2 + 1.05); g.stroke();
  g.strokeStyle = P.fg; g.lineWidth = 2;
  for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2, l = k % 3 ? 6 : 12; g.beginPath(); g.moveTo(cx + Math.sin(a) * r, cy - Math.cos(a) * r); g.lineTo(cx + Math.sin(a) * (r - l), cy - Math.cos(a) * (r - l)); g.stroke(); }
  const a = b.awa * D2R; g.strokeStyle = P.acc; g.lineWidth = 6; g.beginPath(); g.moveTo(cx - Math.sin(a) * r * 0.15, cy + Math.cos(a) * r * 0.15); g.lineTo(cx + Math.sin(a) * (r - 4), cy - Math.cos(a) * (r - 4)); g.stroke();
  g.fillStyle = P.fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 34px Outfit, sans-serif'; g.fillText((b.aws * 1.94384).toFixed(1), cx, cy + 20);
  g.font = '500 15px Outfit, sans-serif'; g.fillStyle = P.lab; g.fillText('AWS kn', cx, cy + 46); g.textAlign = 'left'; g.fillText('AWA', 8, 16); g.textAlign = 'right'; g.fillStyle = P.fg; g.fillText(Math.round(Math.abs(b.awa)) + '°' + (b.awa >= 0 ? 'S' : 'P'), W - 8, 16);
}
function drawNumInst(S, label, val, unit, sub) {
  const g = S.g, W = S.w, H = S.h, P = instPal();
  g.fillStyle = P.bg; g.fillRect(0, 0, W, H); g.fillStyle = P.lab; g.font = '500 17px Outfit, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(label, 10, 9);
  g.textAlign = 'right'; g.fillText(unit, W - 10, 9);
  g.fillStyle = P.fg; g.font = '600 72px Outfit, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(val, W / 2, H / 2 + 6);
  if (sub) { g.fillStyle = P.lab; g.font = '500 16px Outfit, sans-serif'; g.textBaseline = 'bottom'; g.fillText(sub, W / 2, H - 7); }
  g.strokeStyle = P.dim; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
}
function drawPilot(S, b) {
  const g = S.g, W = S.w, H = S.h, P = instPal(), on = typeof opt !== 'undefined' && opt.helm;
  g.fillStyle = P.bg; g.fillRect(0, 0, W, H); g.fillStyle = on ? P.acc : P.lab; g.font = '600 22px Outfit, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(on ? 'AUTO' : 'STBY', W / 2, 10);
  g.fillStyle = P.fg; g.font = '600 54px Outfit, sans-serif'; g.textBaseline = 'middle'; g.fillText(String(Math.round(on ? (opt.helmTarget + 360) % 360 : b.heading)).padStart(3, '0') + '°', W / 2, H / 2 + 8);
  g.fillStyle = P.lab; g.font = '500 15px Outfit, sans-serif'; g.textBaseline = 'bottom'; g.fillText('HDG ' + String(Math.round(b.heading)).padStart(3, '0') + '°', W / 2, H - 8);
}
let _plotImg = null;
function drawPlotter(S, b, trk, lowq) {
  const g = S.g, W = S.w, H = S.h, P = instPal(), gw = lowq ? 56 : 96, gh = Math.round(gw * (H - 34) / W);
  if (!_plotImg || _plotImg.width !== gw) { _plotImg = document.createElement('canvas'); _plotImg.width = gw; _plotImg.height = gh; }
  const ig = _plotImg.getContext('2d'), id = ig.createImageData(gw, gh), range = 2600, mpp = range / gw, hd = b.heading * D2R, ch = Math.cos(hd), sh = Math.sin(hd);
  const bx = gw / 2, by = gh * 0.68;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const rx = (i + 0.5 - bx) * mpp, fw = (by - j - 0.5) * mpp; // right, forward in boat frame
    const wx = b.x + sh * fw + ch * rx, wz = b.z - ch * fw + sh * rx, d = depthAt(wx, wz);
    let c; if (d > 0) c = INST.night ? [70, 24, 14] : [214, 196, 150]; else if (d > -6) c = INST.night ? [40, 10, 8] : [150, 205, 228]; else if (d > -25) c = INST.night ? [26, 6, 5] : [92, 160, 205]; else c = INST.night ? [12, 3, 3] : [24, 74, 128];
    const k = (j * gw + i) * 4; id.data[k] = c[0]; id.data[k + 1] = c[1]; id.data[k + 2] = c[2]; id.data[k + 3] = 255;
  }
  ig.putImageData(id, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(_plotImg, 0, 0, W, H - 34);
  const sx = W / range, ox = W / 2, oy = (H - 34) * 0.68;
  if (trk.length > 1) { g.strokeStyle = INST.night ? '#a03020' : '#f2f2f2'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); trk.forEach((p, n) => { const dx = p[0] - b.x, dz = p[1] - b.z, rx = dx * ch + dz * sh, fw = dx * sh - dz * ch; const X = ox + rx * sx, Y = oy - fw * sx; n ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); g.setLineDash([]); }
  g.strokeStyle = P.fg; g.globalAlpha = 0.5; g.lineWidth = 1.5; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox, 0); g.stroke(); g.globalAlpha = 1;
  g.fillStyle = INST.night ? '#d2402c' : '#ffcc33'; g.beginPath(); g.moveTo(ox, oy - 11); g.lineTo(ox + 6, oy + 7); g.lineTo(ox, oy + 3); g.lineTo(ox - 6, oy + 7); g.closePath(); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(4, 4, 96, 22); g.fillStyle = P.fg; g.font = '500 14px Outfit, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('1.4 NM  C-UP', 10, 15);
  g.fillStyle = P.bg; g.fillRect(0, H - 34, W, 34); const dep = -depthAt(b.x, b.z, true);
  const cells = [['SOG', (Math.max(0, b.u) * 1.94384).toFixed(1)], ['COG', String(Math.round((b.heading + Math.atan2(b.v || 0, Math.max(0.3, b.u)) * R2D + 360) % 360)).padStart(3, '0') + '°'], ['DPT', dep >= 59 ? '---' : dep.toFixed(1)]];
  cells.forEach(([l, v], n) => { const x0 = n * W / 3; g.fillStyle = P.lab; g.font = '500 12px Outfit, sans-serif'; g.textAlign = 'left'; g.fillText(l, x0 + 6, H - 17); g.fillStyle = P.fg; g.font = '600 20px Outfit, sans-serif'; g.textAlign = 'right'; g.fillText(v, x0 + W / 3 - 6, H - 16); });
}

function screenInst(screens) { // live helm electronics: redraws the canvas screens a few times a second (only the wind display when not at the helm)
  const trk = []; let tI = -1, tP = -1, tT = -1;
  return (b, t) => {
    if (t - tI < 0.3 && t >= tI) return; tI = t;
    INST.night = U.uSun.value.y < -0.02;
    const doPlot = !(t - tP < 1.2 && t >= tP); if (doPlot) tP = t;
    if (!(t - tT < 6 && t >= tT)) { tT = t; trk.push([b.x, b.z]); if (trk.length > 120) trk.shift(); }
    const far = opt.view !== 'helm';
    for (const [k, S2] of screens) {
      if (far && k !== 'wind') continue;
      if (k === 'plot') { if (!doPlot) continue; drawPlotter(S2, b, trk, LOWQ); }
      else if (k === 'pilot') drawPilot(S2, b);
      else if (k === 'wind') drawWindInst(S2, b);
      else if (k === 'spd') drawNumInst(S2, 'BOAT SPD', (Math.max(0, b.u) * 1.94384).toFixed(1), 'kn', 'TWS ' + (trueWind(b).tws * 1.94384).toFixed(1));
      else if (k === 'dpt') { const d = -depthAt(b.x, b.z, true); drawNumInst(S2, 'DEPTH', d >= 59 ? '---' : d.toFixed(1), 'm', d >= 59 ? 'no bottom' : ''); }
      else if (k === 'hdg') drawNumInst(S2, 'HEADING', String(Math.round(b.heading)).padStart(3, '0') + '°', 'T', 'TWA ' + Math.round(Math.abs(trueWind(b).twa)) + '°');
      S2.m.material.color.setScalar(INST.night ? 0.55 : 0.8); S2.tex.needsUpdate = true;
    }
  };
}

function engineDraw(g, w, h, rpm) { // engine panel: rev counter (0–4000) and temperature gauge, warning lamps
  g.fillStyle = '#16191c'; g.fillRect(0, 0, w, h);
  for (const [cx, l] of [[34, 'RPM'], [94, '°C']]) {
    g.fillStyle = '#e8ecef'; g.beginPath(); g.arc(cx, 40, 24, 0, 7); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 2;
    for (let k = 0; k < 9; k++) { const a = -2.3 + k * 0.575; g.beginPath(); g.moveTo(cx + Math.sin(a) * 22, 40 - Math.cos(a) * 22); g.lineTo(cx + Math.sin(a) * 17, 40 - Math.cos(a) * 17); g.stroke(); }
    const a = l === 'RPM' ? -2.3 + 4.6 * Math.min(1, rpm / 4000) : rpm > 0 ? 0.2 : -2.3;
    g.strokeStyle = '#c0392b'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, 40); g.lineTo(cx + Math.sin(a) * 18, 40 - Math.cos(a) * 18); g.stroke();
    g.fillStyle = '#9aa'; g.font = '11px sans-serif'; g.textAlign = 'center'; g.fillText(l, cx, 80);
  }
  for (const [cx, c] of [[20, rpm > 0 ? '#3c3' : '#353'], [108, rpm > 0 ? '#422' : '#e33']]) { g.fillStyle = c; g.beginPath(); g.arc(cx, 88, 4, 0, 7); g.fill(); }
}
function engineTex() { return canvasTex(128, 96, (g, w, h) => engineDraw(g, w, h, 0)); }
function engineRedraw(t, rpm) { const r = Math.round(rpm / 25); if (t.userData.r === r) return; t.userData.r = r; engineDraw(t.image.getContext('2d'), 128, 96, rpm); t.needsUpdate = true; }

// ---------- small reusable fittings
function roundRect(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
function portlight(pos, normal, w, h, glassMat, frameMat) { // framed rounded window facing along normal
  const g = new THREE.Group(); g.position.copy(pos); g.lookAt(pos.clone().add(normal)); yacht.add(g);
  const fr = roundRect(w + 0.06, h + 0.06, Math.min(w, h) * 0.32), hole = roundRect(w, h, Math.min(w, h) * 0.28); fr.holes.push(hole);
  const f = mesh(new THREE.ExtrudeGeometry(fr, { depth: 0.015, bevelEnabled: false }), frameMat, g, false);
  const gl = mesh(new THREE.ShapeGeometry(roundRect(w, h, Math.min(w, h) * 0.28)), glassMat, g, false); gl.position.z = 0.004;
  return g;
}
function textPlate(text, w, h, col, bg) {
  const t = canvasTex(512, 128, (g, W, H) => { g.clearRect(0, 0, W, H); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } g.fillStyle = col; g.font = '600 74px Outfit, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 4); });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: t, transparent: true, roughness: 0.5 }));
}
function makeFlag(pos, w, h, draw) { // waving flag that streams downwind
  const piv = new THREE.Group(); piv.position.copy(pos); yacht.add(piv);
  const g = new THREE.PlaneGeometry(w, h, 10, 5); g.translate(w / 2, -h / 2, 0); g.rotateY(-Math.PI / 2);
  const t = canvasTex(128, 80, draw); const m = mesh(g, std({ map: t, side: THREE.DoubleSide, roughness: 0.8 }), piv, false);
  return { piv, m, base: g.attributes.position.array.slice(), w };
}
function updateFlag(F, b, t) {
  F.piv.rotation.y = -b.awa * D2R;
  const P = F.m.geometry.attributes.position.array, k = Math.min(1, b.aws / 6);
  for (let i = 0; i < P.length; i += 3) { const u = F.base[i + 2] / F.w; P[i] = Math.sin(u * 7 - t * (6 + b.aws)) * 0.06 * F.w * u * (0.4 + k); P[i + 1] = F.base[i + 1] - (1 - k) * u * u * F.w * 0.5; P[i + 2] = F.base[i + 2] * (0.75 + 0.25 * k); }
  F.m.geometry.attributes.position.needsUpdate = true; F.m.geometry.computeVertexNormals();
}

// ---------- rig: mast, spreaders, wires, boom, sails with telltales, sheets, windex
function buildRig(R) {
  const S = R.scale || 1, W = (a, b, r = 0.0055 * S) => rod([a.x, a.y, a.z], [b.x, b.y, b.z], r, M.wire);
  const mg = new THREE.CylinderGeometry(R.mastR * 0.78, R.mastR, R.top - R.base, 16); mg.scale(R.mastX || 0.68, 1, 1);
  const mast = mesh(mg, R.mastMat || M.alu); mast.position.set(0, (R.top + R.base) / 2, R.mastZ);
  box(0.12 * S, 0.14 * S, 0.36 * S, M.alu, 0, R.top + 0.04 * S, R.mastZ + 0.06 * S);
  const spr = (k, s) => V(s * R.spreaders[k].half, R.spreaders[k].y, R.mastZ + R.spreaders[k].sweep);
  R.spreaders.forEach((sp, k) => { for (const s of [1, -1]) { rod([s * 0.05 * S, sp.y, R.mastZ], [spr(k, s).x, sp.y, spr(k, s).z], 0.022 * S, M.alu, yacht, true); } box(0.12 * S, 0.04 * S, 0.1 * S, M.alu, 0, sp.y, R.mastZ); });
  const head = V(0, R.top - 0.2 * S, R.mastZ), hound = V(0, R.hounds, R.mastZ - 0.07 * S), tack = V(...R.tack);
  W(tack, hound, 0.0065 * S);
  for (const s of [1, -1]) {
    const ch = V(s * R.chain[0], R.chain[1], R.chain[2]);
    if (R.shroudTo) { W(ch, V(s * 0.05 * S, R.shroudTo, R.mastZ)); continue; } // wide-based shrouds straight to the hounds (catamaran)
    let prev = ch; R.spreaders.forEach((sp, k) => { W(prev, spr(k, s)); prev = spr(k, s); }); W(prev, head);
    W(ch, V(s * 0.05 * S, R.spreaders[0].y - 0.1 * S, R.mastZ));
    if (R.spreaders.length > 2) for (let k = 1; k < R.spreaders.length; k++) W(spr(k - 1, s), V(s * 0.05 * S, R.spreaders[k].y - 0.1 * S, R.mastZ), 0.0045 * S);
  }
  if (!R.backstay) { }
  else if (R.backstay.split) { const sp = V(...R.backstay.split); W(V(0, R.top - 0.05 * S, R.mastZ + 0.2 * S), sp); for (const s of [1, -1]) W(sp, V(s * R.backstay.end[0], R.backstay.end[1], R.backstay.end[2])); }
  else W(V(0, R.top - 0.05 * S, R.mastZ + 0.2 * S), V(...R.backstay.end), 0.007 * S);
  if (R.inner) {
    W(V(...R.inner.from), V(0, R.inner.to, R.mastZ - 0.06 * S)); const fl = V(...R.inner.from), tl = V(0, R.inner.to, R.mastZ); const f = fl.clone().lerp(tl, 0.035), t2 = fl.clone().lerp(tl, 0.86);
    const tx = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#22385a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 3; for (let y = -w; y < h + w; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + w * 0.9); g.stroke(); } g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; for (let y = -w; y < h + w; y += 14) { g.beginPath(); g.moveTo(0, y + 4); g.lineTo(w, y + 4 + w * 0.9); g.stroke(); } });
    tx.repeat.set(1, 6); const L = f.distanceTo(t2), cg = new THREE.CylinderGeometry(0.03 * S, 0.075 * S, L, 14, 1);
    const cm = mesh(cg, std({ map: tx, roughness: 0.85 }), yacht, true); cm.position.copy(f).add(t2).multiplyScalar(0.5); cm.quaternion.setFromUnitVectors(UPV, t2.clone().sub(f).normalize());
  }
  rod([0.03 * S, R.top + 0.1 * S, R.mastZ + 0.15 * S], [0.03 * S, R.top + 1.0 * S, R.mastZ + 0.15 * S], 0.006 * S, M.dark);
  const windex = new THREE.Group(); windex.position.set(0, R.top + 0.12 * S, R.mastZ - 0.05 * S); windex.scale.setScalar(S); yacht.add(windex);
  rod([0, 0, 0], [0, 0.3, 0], 0.005, M.dark, windex);
  box(0.008, 0.008, 0.42, M.dark, 0, 0.32, 0.04, windex, false); box(0.004, 0.09, 0.12, M.ropeR, 0, 0.33, 0.21, windex, false);
  const runners = R.runners ? [new THREE.Mesh(CYL, M.stay), new THREE.Mesh(CYL, M.stay)] : null; if (runners) runners.forEach(m => yacht.add(m));
  // boom
  const mainPivot = new THREE.Group(); mainPivot.position.set(0, 0, R.mastZ); yacht.add(mainPivot);
  if (!R.noBoom) { // (a deck-sweeper main has no boom: its foot runs just over the deck)
    const bg = new THREE.CylinderGeometry(R.boomR, R.boomR, R.boomLen, 14); bg.scale(0.7, 1, 1); bg.rotateX(Math.PI / 2);
    mesh(bg, R.boomMat || M.alu, mainPivot).position.set(0, R.boomY, R.boomLen / 2 + 0.08 * S);
    box(0.09 * S, 0.1 * S, 0.12 * S, M.dark, 0, R.boomY, 0.1 * S, mainPivot);
    box(0.07 * S, 0.13 * S, 0.1 * S, M.dark, 0, R.boomY, R.boomLen + 0.08 * S, mainPivot);
    rod([0, R.base + 0.12 * S, 0.12 * S], [0, R.boomY - 0.06 * S, R.boomLen * 0.23], 0.024 * S, M.alu, mainPivot, true);
  }
  if (R.stack) { // sail bag (stack pack) on the boom and lazy jacks up to the mast
    const sm = std({ color: R.stack, roughness: 0.9, side: THREE.DoubleSide }), L = R.boomLen * 0.92, z0 = 0.25 * S;
    for (const sd of [1, -1]) { const g = new THREE.PlaneGeometry(L, 0.28 * S, 12, 1); const P = g.attributes.position; for (let k = 0; k < P.count; k++) { const u = (P.getX(k) + L / 2) / L; P.setY(k, P.getY(k) * (1 - 0.35 * u)); } g.rotateY(Math.PI / 2); const pm = mesh(g, sm, mainPivot); pm.position.set(sd * 0.17 * S, R.boomY + 0.17 * S, z0 + L / 2); pm.rotation.z = -sd * 0.18; }
    box(0.3 * S, 0.04 * S, L, sm, 0, R.boomY + 0.05 * S, z0 + L / 2, mainPivot, false);
    for (const sd of [1, -1]) { const top = [sd * 0.04 * S, R.lazyY, 0.12 * S], mid = [sd * 0.3 * S, R.boomY + (R.lazyY - R.boomY) * 0.45, R.boomLen * 0.4];
      rod(top, mid, 0.004 * S, M.rope, mainPivot); rod(mid, [sd * 0.17 * S, R.boomY + 0.37 * S, R.boomLen * 0.22], 0.004 * S, M.rope, mainPivot); rod(mid, [sd * 0.17 * S, R.boomY + 0.3 * S, R.boomLen * 0.58], 0.004 * S, M.rope, mainPivot);
      const mid2 = [sd * 0.25 * S, R.boomY + (R.lazyY - R.boomY) * 0.3, R.boomLen * 0.7]; rod(mid, mid2, 0.004 * S, M.rope, mainPivot); rod(mid2, [sd * 0.15 * S, R.boomY + 0.26 * S, R.boomLen * 0.85], 0.004 * S, M.rope, mainPivot); }
  }
  if (R.radar) { const ry = R.radar; box(0.12 * S, 0.05 * S, 0.55 * S, M.alu, 0, ry - 0.03 * S, R.mastZ - 0.3 * S); const rd = mesh(new THREE.CylinderGeometry(0.3 * S, 0.3 * S, 0.2 * S, 24), M.gel); rd.position.set(0, ry + 0.1 * S, R.mastZ - 0.6 * S); const dm = mesh(new THREE.SphereGeometry(0.3 * S, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.gel); dm.scale.y = 0.3; dm.position.set(0, ry + 0.2 * S, R.mastZ - 0.6 * S); box(0.1 * S, 0.06 * S, 0.06 * S, M.dark, 0, ry - 0.12 * S, R.mastZ - 0.12 * S); }
  // sails
  const sailMesh = (nu, nv, mat, parent) => {
    const g = new THREE.BufferGeometry(), n = (nu + 1) * (nv + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
    for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const k = v * (nu + 1) + u; uv[k * 2] = u / nu; uv[k * 2 + 1] = v / nv; }
    for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = v * (nu + 1) + u, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = mesh(g, mat, parent); m.frustumCulled = false; m.userData = { nu, nv }; return m;
  };
  const mainSail = sailMesh(14, 24, R.mainMat, mainPivot);
  const mainSail2 = R.twinSkin ? sailMesh(14, 24, R.mainMat2 || R.mainMat, mainPivot) : null; // double-skin main: second skin, the mast between them
  const jibPivot = new THREE.Group(); jibPivot.position.copy(tack); yacht.add(jibPivot);
  const jibSail = sailMesh(14, 22, R.jibMat, jibPivot);
  const fs = hound.clone().sub(tack), luff = fs.length() * 0.96; fs.normalize();
  const tells = [];
  for (const v of [0.28, 0.52, 0.76]) for (const side of [1, -1]) {
    const g = new THREE.PlaneGeometry(0.018 * S, 0.2 * S); g.rotateY(Math.PI / 2); g.translate(0, 0, 0.1 * S);
    const m = new THREE.Mesh(g, side > 0 ? M.ttG : M.ttR); jibPivot.add(m); tells.push({ m, v, side, ph: Math.random() * 6 });
  }
  const mainSheet = [new THREE.Mesh(CYL, M.rope), new THREE.Mesh(CYL, M.rope)]; mainSheet.forEach(m => yacht.add(m));
  const jibSheet = [new THREE.Mesh(CYL, M.ropeR), new THREE.Mesh(CYL, M.ropeR)]; jibSheet.forEach(m => yacht.add(m));
  const travCar = box(0.1 * S, 0.05 * S, 0.09 * S, M.dark, 0, R.car.y + 0.025 * S, R.car.z);
  box(R.car.half * 2 + 0.1 * S, 0.03 * S, 0.06 * S, M.alu, 0, R.car.y, R.car.z);
  return { R, S, mast, mainPivot, mainSail, mainSail2, jibPivot, jibSail, fs, luff, tells, mainSheet, jibSheet, travCar, windex, runners, hound };
}
const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
function updateSails(b, t) {
  if (BT.sails) { BT.sails(b, t); return; } // the windsurfer poses its own rig and rider
  const G = BT.rig, R = G.R, S = G.S;
  const reefM = [1, 0.8, 0.64][b.reef], reefJ = [1, 0.84, 0.69][b.reef];
  G.mainPivot.rotation.y = b.boom * D2R; G.mainPivot.updateMatrix();
  const press = Math.min(1, b.aws / 6), flutter = Math.min(1, b.aws / 3);
  {
    const { nu, nv } = G.mainSail.userData, P = G.mainSail.geometry.attributes.position.array, side = Math.sign(b.boom) || 1;
    const foot = R.boomLen * 0.97, headY = R.boomY + 0.05 * S + (R.mainHead - R.boomY) * (R.noReef ? 1 : reefM), lz = R.luffZ ?? 0.09 * S;
    const P2 = G.mainSail2 && G.mainSail2.geometry.attributes.position.array;
    const aoa = b.mainAoA, fill = smooth(1, 9, aoa), luff = 1 - smooth(-2, 7, aoa);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, chord = foot * (1 - v) * (1 + (R.roach || 0.12) * v * (1 - v)) + R.headChord * v;
      const y = lerp(R.boomY + 0.07 * S, headY, v) + (u * u * 0.05 * S), z = lz + u * chord;
      let x = side * 0.115 * chord * Math.sin(Math.PI * Math.pow(u, 0.75)) * fill * (0.55 + 0.45 * press) * (R.stack ? 0.08 + 0.92 * smooth(0.02, 0.22, v) : 0.3 + 0.7 * smooth(0, 0.22, v));
      x += side * v * v * 0.1 * foot * u * fill;
      x += luff * Math.sin(u * 7 - t * 22 / Math.sqrt(S) + v * 3) * 0.025 * foot * u * (0.4 + v) * flutter;
      x += Math.sin(v * 17 - t * 13 / Math.sqrt(S) + u * 2) * 0.0035 * foot * smooth(0.82, 1, u) * (0.2 + press) * flutter; // the leech trembles
      const k = (j * (nu + 1) + i) * 3; P[k] = x; P[k + 1] = y; P[k + 2] = z;
      if (P2) { // the two skins part round the mast and close towards the leech
        const th = R.twinSkin * (1 - 0.35 * v) * Math.pow(1 - u, 1.6) * (0.5 + 0.5 * Math.sqrt(Math.min(1, u * 14)));
        P[k] = x + th; P2[k] = x - th; P2[k + 1] = y; P2[k + 2] = z;
      }
    }
    G.mainSail.geometry.attributes.position.needsUpdate = true; G.mainSail.geometry.computeVertexNormals();
    if (P2) { G.mainSail2.geometry.attributes.position.needsUpdate = true; G.mainSail2.geometry.computeVertexNormals(); }
  }
  _q.setFromAxisAngle(G.fs, b.jibAng * D2R); G.jibPivot.quaternion.copy(_q); G.jibPivot.updateMatrix();
  const js = Math.sign(b.jibAng) || 1, jaoa = b.jibAoA + 3;
  const { nu, nv } = G.jibSail.userData, JP = G.jibSail.geometry.attributes.position.array;
  {
    const fill = smooth(1, 8, jaoa), luff = 1 - smooth(-1, 7, jaoa), L = G.luff * reefJ, cz = R.jibFoot * reefJ, cy = R.jibClewY;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      const ly = G.fs.y * L * v, lz = G.fs.z * L * v, fy = lerp(cy, ly, v), fz = lerp(cz, lz, v);
      const y = lerp(ly, fy, u) - Math.sin(u * Math.PI) * 0.03 * R.jibFoot * (1 - v), z = lerp(lz, fz, u), chord = (1 - v) * cz;
      let x = js * 0.12 * chord * Math.sin(Math.PI * Math.pow(u, 0.7)) * fill * (0.6 + 0.4 * press) + js * v * 0.06 * R.jibFoot * u * fill;
      x += luff * Math.sin(u * 8 - t * 26 / Math.sqrt(S) + v * 4) * 0.028 * R.jibFoot * u * (1 - v * 0.5) * flutter;
      x += Math.sin(v * 15 - t * 15 / Math.sqrt(S) + u * 2) * 0.004 * R.jibFoot * smooth(0.8, 1, u) * (0.2 + press) * flutter;
      const k = (j * (nu + 1) + i) * 3; JP[k] = x; JP[k + 1] = y; JP[k + 2] = z;
    }
    G.jibSail.geometry.attributes.position.needsUpdate = true; G.jibSail.geometry.computeVertexNormals();
    const lf = 1 - smooth(2, 8, jaoa), st = smooth(24, 36, jaoa);
    for (const T of G.tells) {
      const j = Math.round(T.v * nv), k = (j * (nu + 1) + 2) * 3, ww = T.side === -js;
      T.m.position.set(JP[k] + T.side * 0.012 * S, JP[k + 1], JP[k + 2]);
      const f = ww ? lf : st, w = Math.sin(t * 17 + T.ph) * 0.12;
      T.m.rotation.set(ww ? w + f * Math.sin(t * 23 + T.ph) * 1.1 - f * 0.6 : w * 0.5 + f * 1.2, T.side * 0.15 + (ww ? f * Math.sin(t * 9 + T.ph) * 0.8 : 0), 0);
    }
  }
  for (const r of BT.rudders) r.rotation.y = -b.rudder;
  for (const w of BT.wheels) w.rotation.z = -b.rudder * 6;
  if (BT.compass) BT.compass.rotation.set(-Math.PI / 2, b.heading * D2R, 0);
  G.windex.rotation.y = -b.awa * D2R;
  if (BT.spin) BT.spin.rotation.z += Math.min(0.5, b.aws * 0.03);
  if (BT.flag) updateFlag(BT.flag, b, t);
  if (BT.inst) BT.inst(b, t);
  const lee = js;
  const ck = nu * 3;
  _a.set(JP[ck], JP[ck + 1], JP[ck + 2]).applyMatrix4(G.jibPivot.matrix);
  _b.set(lee * R.jibLead[0], R.jibLead[1], R.jibLead[2]); _c.set(lee * R.jibWinch[0], R.jibWinch[1], R.jibWinch[2]);
  setRod(G.jibSheet[0], _a, _b, 0.007 * S); setRod(G.jibSheet[1], _b, _c, 0.007 * S);
  _a.set(0, R.boomY - 0.06 * S, R.sheetZ).applyMatrix4(G.mainPivot.matrix);
  const cx = Math.max(-R.car.half, Math.min(R.car.half, _a.x * 0.8)); G.travCar.position.x = cx;
  _b.set(cx, R.car.y + 0.05 * S, R.car.z);
  setRod(G.mainSheet[0], _a.clone().setX(_a.x - 0.025 * S), _b.clone().setX(cx - 0.025 * S), 0.006 * S); setRod(G.mainSheet[1], _a.clone().setX(_a.x + 0.025 * S), _b.clone().setX(cx + 0.025 * S), 0.006 * S);
  if (G.runners) { const ww = -(Math.sign(b.boom) || 1); [1, -1].forEach((s, i) => { const d = s === ww ? R.runners.tight : R.runners.slack; setRod(G.runners[i], G.hound, _a.set(s * d[0], d[1], d[2]), 0.007 * S); }); }
}
const navMat = glowMaterial();
function navLights(bow, stern, top) {
  yacht.add(glowPoints([
    { x: -bow[0], y: bow[1], z: bow[2], c: [1, 0.1, 0.08], size: 5, mode: 0, per: 1, ph: 0 },
    { x: bow[0], y: bow[1], z: bow[2], c: [0.1, 1, 0.3], size: 5, mode: 0, per: 1, ph: 0 },
    { x: stern[0], y: stern[1], z: stern[2], c: [1, 0.95, 0.85], size: 5, mode: 0, per: 1, ph: 0 },
    { x: 0, y: top[1], z: top[2], c: [1, 0.95, 0.85], size: 6, mode: 0, per: 1, ph: 0 },
  ], navMat));
}
const BUILDERS = {};
function setBoatModel(id) {
  if (!BUILDERS[id]) id = 'cruiser';
  yacht.traverse(o => { if (o.geometry && o.geometry !== CYL) o.geometry.dispose(); if (o.material && !sharedMats.has(o.material) && o.material !== navMat) o.material.dispose(); });
  boat.remove(yacht); yacht = new THREE.Group(); boat.add(yacht);
  BT = BUILDERS[id](); BT.id = id; BOAT = BOATS[id]; BT.hull = lastHull;
  BT.rudders = BT.rudders || []; BT.wheels = BT.wheels || [];
  finishBoat(); mergeBoat();
}
// A boat is built from hundreds of small meshes, each a draw call (and another for its shadow). Parts that never move
// against each other are joined here, one mesh per material. Whatever is animated must be listed: it stays an object of its
// own, and only the pieces inside it are joined. New moving parts go into the builder's `moving` list.
function mergeBoat() {
  const R = BT.rig || {}, own = new Set([yacht]), add = o => { if (Array.isArray(o)) o.forEach(add); else if (o) own.add(o); };
  add([R.mainPivot, R.jibPivot, R.mast, R.windex, R.travCar, R.mainSheet, R.jibSheet, R.runners, R.mainSail, R.mainSail2, R.jibSail, (R.tells || []).map(t => t.m)]);
  add([BT.rudders, BT.wheels, BT.compass, BT.spin, BT.levers, BT.moving, BT.flag && [BT.flag.piv, BT.flag.m]]);
  for (const w of BT.wheels) { const rim = w.children.find(c => c.geometry && c.geometry.type === 'TorusGeometry'); if (rim) w.userData.rimR = rim.geometry.parameters.radius; }
  yacht.updateMatrixWorld(true);
  const sets = new Map(), inv = new THREE.Matrix4();
  yacht.traverse(o => {
    const m = o.material, g = o.geometry;
    if (own.has(o) || !o.isMesh || Array.isArray(m) || !m.isMeshStandardMaterial || !o.visible || !o.frustumCulled || o.renderOrder || o.children.length) return;
    if (m.transparent || m === M.stay || m.userData.hull || g.drawRange.count !== Infinity) return; // drawn in order; thickened by the shader per wire; needs its own attributes
    for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) return;
    let p = o.parent; while (!own.has(p)) p = p.parent;
    const key = [p.uuid, m.uuid, o.castShadow, o.receiveShadow].join();
    if (!sets.has(key)) sets.set(key, { p, m, list: [] }); sets.get(key).list.push(o);
  });
  const v = new THREE.Vector3(), rel = new THREE.Matrix4(), nm = new THREE.Matrix3();
  for (const { p, m, list } of sets.values()) {
    if (list.length < 2) continue;
    let nv = 0, ni = 0; for (const { geometry: g } of list) { nv += g.attributes.position.count; ni += (g.index || g.attributes.position).count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let a = 0, b = 0; inv.copy(p.matrixWorld).invert();
    for (const o of list) {
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, n = (g.index || P).count;
      rel.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(rel); const flip = rel.determinant() < 0; // mirrored parts: keep the outside out
      for (let k = 0; k < P.count; k++) {
        v.fromBufferAttribute(P, k).applyMatrix4(rel).toArray(pos, (a + k) * 3);
        if (N) v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize().toArray(nor, (a + k) * 3);
        if (T) { uv[(a + k) * 2] = T.getX(k); uv[(a + k) * 2 + 1] = T.getY(k); }
      }
      for (let k = 0; k < n; k++) { const q = flip ? k + [0, 1, -1][k % 3] : k; idx[b + k] = a + (g.index ? g.index.getX(q) : q); }
      a += P.count; b += n; o.parent.remove(o); if (g !== CYL) g.dispose();
    }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setIndex(new THREE.BufferAttribute(idx, 1));
    const o = new THREE.Mesh(G, m); o.castShadow = list[0].castShadow; o.receiveShadow = list[0].receiveShadow; p.add(o);
  }
}

// ---------- boat finish: baked ambient occlusion, sail translucency, rope lay (all shading, no geometry)
// AO: the built boat is rendered once from straight above into a height map (top surface y in the boat frame). A
// surface lower than the blurred heights around it (cockpit sole under the seats, deck along the coachroof and toe
// rail, the foot of the mast and fittings) sees less sky, so its sky light and reflections are dimmed. Three blur
// radii come from the mipmaps.
const AO = { rt: new THREE.WebGLRenderTarget(LOWQ ? 128 : 256, LOWQ ? 256 : 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }),
  scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400),
  mat: new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uClip: { value: 10 } },
    vertexShader: 'varying float vY; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vY=w.y; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform float uClip; varying float vY; void main(){ if(vY>uClip) discard; gl_FragColor=vec4(vY,0.0,0.0,1.0); }' }) };
AO.floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), AO.mat); AO.floor.position.y = -0.6; AO.scene.add(AO.floor);
AO.scene.overrideMaterial = AO.mat; AO.cam.up.set(0, 0, -1); FIN.uAO.value = AO.rt.texture;
const AO_GLSL = `uniform sampler2D uAO; uniform vec4 uAOb; uniform vec3 uAOl; uniform float uAOk; varying vec3 vBL;
float bakedAO(){ vec2 au=(vBL.xz-uAOb.xy)/uAOb.zw; if(uAOk<=0.0||au.x<=0.0||au.x>=1.0||au.y<=0.0||au.y>=1.0) return 1.0;
  float y=vBL.y+0.015, o=clamp((textureLod(uAO,au,uAOl.x).r-y)/0.15,0.0,1.0)*0.3+clamp((textureLod(uAO,au,uAOl.y).r-y)/0.4,0.0,1.0)*0.4+clamp((textureLod(uAO,au,uAOl.z).r-y)/1.0,0.0,1.0)*0.3;
  return 1.0-o*uAOk; }`;
function aoPatch(m) {
  if (m.userData.fin || Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile')) return;
  m.userData.fin = 1;
  m.onBeforeCompile = s => {
    for (const k of ['uBoatInv', 'uAO', 'uAOb', 'uAOl', 'uAOk']) s.uniforms[k] = FIN[k];
    s.vertexShader = FIN_VS + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + FIN_VS_MAIN);
    s.fragmentShader = AO_GLSL + '\n' + s.fragmentShader.replace('#include <aomap_fragment>', `{ float bao=bakedAO(); reflectedLight.indirectDiffuse*=bao; reflectedLight.indirectSpecular*=bao; reflectedLight.directDiffuse*=mix(1.0,bao,0.3); }
      #include <aomap_fragment>`);
  };
  const ck = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => 'bao|' + ck();
}
// sails: sunlight through the cloth when the sun is behind it (seams, battens and patches stand out darker), plus the
// cloth bump (seams and stitching)
function sailPatch(m) {
  if (m.userData.fin) return; m.userData.fin = 1;
  if (m.map && m.map.userData.bump) { m.bumpMap = m.map.userData.bump; m.bumpScale = 0.6; }
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float th=dot(diffuseColor.rgb,vec3(0.3333)), tr=th*th*th*th;
        for(int i=0;i<NUM_DIR_LIGHTS;i++){ float bk=max(-dot(normal,directionalLights[i].direction),0.0);
          reflectedLight.directDiffuse+=directionalLights[i].color*diffuseColor.rgb*bk*tr*0.7; } }
      #endif`);
  };
  m.customProgramCacheKey = () => 'sailT';
}
function finishBoat() {
  const H = BT.hull, R = BT.rig, tw = BT.twin || 0;
  // which materials get what
  yacht.traverse(o => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    const m = o.material;
    if (R && (o === R.mainSail || o === R.mainSail2 || o === R.jibSail)) { sailPatch(m); return; }
    if (!m.isMeshStandardMaterial || m.transparent || m.userData.hull || m === navMat) return;
    if (o.geometry.type === 'TorusGeometry' && m.roughness >= 0.8 && !m.metalness && !m.bumpMap && !m.map) { // coiled rope: the strands of the lay
      const p = o.geometry.parameters, b = ropeBump.clone(); b.needsUpdate = true; b.repeat.set(Math.round(p.radius * 2 * Math.PI / (p.tube * 5)), 1); m.bumpMap = b; m.bumpScale = 3;
    }
    aoPatch(m);
  });
  if (!H) { FIN.uAOk.value = 0; return; }
  // height map: hull footprint (both hulls of a cat), rig and thin wires hidden, nothing above the clip height
  let hbMax = 0, shMax = 0; for (let i = 0; i <= 32; i++) { hbMax = Math.max(hbMax, H.halfBeam(i / 32)); shMax = Math.max(shMax, H.sheer(i / 32)); }
  const w = 2 * (hbMax + tw) + 0.6, z0 = H.z0 - 0.3, len = H.loa + 0.6, cx = 0, cz = z0 + len / 2;
  const hidden = [];
  const hide = o => { if (o.visible) { o.visible = false; hidden.push(o); } };
  if (R) { hide(R.mainPivot); hide(R.jibPivot); }
  for (const o of BT.aoHide || []) hide(o);
  yacht.traverse(o => { if (!o.isMesh) return; const g = o.geometry; if (o.material && o.material.transparent) hide(o); else if (g === CYL ? o.scale.x < 0.03 : g.type === 'TubeGeometry' && g.parameters.radius < 0.02) hide(o); else if (o.isPoints) hide(o); });
  yacht.traverse(o => { if (o.isPoints || (o.material && !o.isMesh)) hide(o); });
  const parent = yacht.parent, pos = yacht.position.clone(), rot = yacht.rotation.clone();
  AO.scene.add(yacht); yacht.position.set(0, 0, 0); yacht.rotation.set(0, 0, 0); yacht.updateMatrixWorld(true);
  AO.mat.uniforms.uClip.value = shMax + 2.2;
  Object.assign(AO.cam, { left: -w / 2, right: w / 2, top: len / 2, bottom: -len / 2 }); AO.cam.position.set(cx, 100, cz); AO.cam.lookAt(cx, 0, cz); AO.cam.updateProjectionMatrix(); AO.cam.updateMatrixWorld();
  AO.floor.position.set(cx, -0.6, cz); AO.floor.updateMatrixWorld();
  const prevRT = renderer.getRenderTarget(), prevSh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(AO.rt); renderer.clear(); renderer.render(AO.scene, AO.cam); renderer.setRenderTarget(prevRT); renderer.shadowMap.autoUpdate = prevSh;
  parent.add(yacht); yacht.position.copy(pos); yacht.rotation.copy(rot); hidden.forEach(o => o.visible = true);
  const tex = Math.max(w / AO.rt.width, len / AO.rt.height), lod = r => Math.max(0, Math.log2(r / tex));
  FIN.uAOb.value.set(cx - w / 2, cz + len / 2, w, -len); FIN.uAOl.value.set(lod(0.07), lod(0.25), lod(0.7)); FIN.uAOk.value = 0.75;
  FIN.uWetP.value.set(H.z0, H.loa, tw, 0); FIN.wetH.fill(-0.5); FIN.wet.fill(0); FIN.uWetT.value.needsUpdate = true;
}
