// ---------- boat 4: 5.3 m racing catamaran (beach / sport cat): two slender hulls, aluminium beams, trampoline,
// rotating wing mast with a square-top fully battened main, small jib on a bridle, trapeze, twin kick-up rudders
// joined by a tiller bar. Two crew: the helm hikes on the windward hull, the crew goes out on the wire.
// Crew figures are plain black silhouettes: one unlit material, no face or detail, tapered limbs with a sphere at
// every joint so nothing ever gaps when a pose bends them. Joint positions are fixed (poses, tiller hand and the
// trapeze hook depend on them): hips at the origin, shoulders (±0.2, 0.5), elbows 0.32 below, knees 0.44 below
// the hips, ankles 0.42 below the knees. Facing -z, about 1.78 m tall standing.
const SILHOUETTE = new THREE.MeshBasicMaterial({ color: 0x000000 }); sharedMats.add(SILHOUETTE);
function sailor() { // origin at the hips, facing -z
  const g = new THREE.Group(), upper = new THREE.Group(); g.add(upper);
  const m = SILHOUETTE;
  const ball = (r, p, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(new THREE.SphereGeometry(r, 14, 10), m, p); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o; };
  const seg = (r1, r2, len, p) => { // tapered limb hanging down from its joint, rounded at both ends
    const gm = new THREE.CylinderGeometry(r1, r2, len, 12, 1, true); gm.translate(0, -len / 2, 0); mesh(gm, m, p);
    ball(r1, p, 0, 0, 0); ball(r2, p, 0, -len, 0);
  };
  { // torso: a lathed body (hips, waist, chest, sloping shoulders, neck), flattened front to back
    const prof = [[0.001, 0.0], [0.13, 0.02], [0.145, 0.08], [0.135, 0.17], [0.15, 0.28], [0.17, 0.38], [0.175, 0.45], [0.16, 0.5], [0.12, 0.54], [0.06, 0.575], [0.05, 0.6], [0.05, 0.66], [0.001, 0.67]];
    const t = mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 20), m, upper); t.scale.z = 0.62;
    ball(0.06, upper, 0, 0.38, -0.045, 2.2, 1.1, 1); // chest, a little forward of the spine
  }
  ball(0.105, upper, 0, 0.758, 0.0, 0.9, 1.08, 1.04); // head
  ball(0.07, upper, 0, 0.7, -0.035, 1, 1, 1);        // jaw and chin
  const arms = [];
  for (const sd of [1, -1]) {
    const sh = new THREE.Group(); sh.position.set(sd * 0.2, 0.5, 0); upper.add(sh);
    ball(0.068, sh, 0, 0, 0);                          // deltoid
    seg(0.054, 0.04, 0.32, sh);
    const el = new THREE.Group(); el.position.y = -0.32; sh.add(el);
    seg(0.042, 0.03, 0.25, el);
    ball(0.034, el, 0, -0.3, -0.004, 0.9, 1.9, 1.3);   // hand
    arms.push({ sh, el });
  }
  ball(0.16, g, 0, 0.01, 0.01, 1, 0.72, 0.7); // pelvis and seat, stays with the legs when the upper body leans
  const legs = [];
  for (const sd of [1, -1]) {
    const hp = new THREE.Group(); hp.position.set(sd * 0.09, 0, 0); g.add(hp);
    seg(0.082, 0.054, 0.44, hp);
    const kn = new THREE.Group(); kn.position.y = -0.44; hp.add(kn);
    seg(0.054, 0.036, 0.42, kn);
    ball(0.05, kn, 0, -0.13, 0.012, 1, 1.9, 1.05);      // calf
    ball(0.045, kn, 0, -0.445, -0.065, 0.95, 0.75, 2.9); // foot
    legs.push({ hp, kn });
  }
  return { g, upper, arms, legs };
}
BUILDERS.cat = () => {
  const SP = BOATS.cat.hs; // hull centre-line offset
  const H = { z0: -2.65, loa: 5.3,
    sheer: t => 0.455 + 0.2 * Math.pow(1 - t, 1.8),
    halfBeam: t => t < 0.55 ? 0.235 * Math.pow(Math.sin(Math.min(1, t / 0.55) * Math.PI / 2), 0.7) : 0.235 - 0.075 * ((t - 0.55) / 0.45) ** 2,
    keelY: t => t < 0.4 ? -0.17 - 0.12 * Math.sin(t / 0.4 * Math.PI / 2) : -0.29 + 0.22 * Math.pow((t - 0.4) / 0.6, 1.3) };
  H.pt = (t, s) => { const ph = s * Math.PI / 2, hb = H.halfBeam(t), fb = H.sheer(t), yk = H.keelY(t);
    const y = fb - (fb - yk) * Math.pow(Math.cos(ph), lerp(1.25, 1.7, t)); return [hb * Math.pow(Math.sin(ph), 0.62) * lerp(0.93, 1.0, (y - yk) / (fb - yk + 1e-6)), y]; };
  const zOf = t => H.z0 + t * H.loa, tOf = z => (z - H.z0) / H.loa, sz = z => H.sheer(tOf(z)), hz = z => H.halfBeam(tOf(z));
  const ZF = -0.55, ZR = 1.55, MAST_Z = ZF, ZS = zOf(1);
  const accent = std({ color: 0x0f6f86, roughness: 0.35 }), carbon = std({ color: 0x1b1e22, roughness: 0.35, metalness: 0.3 });
  const deckNS = std({ map: deckTex, color: 0xeef0f0, roughness: 0.8 });
  // ---- one hull with everything fixed to it, built at x=0 and then copied to both sides
  const main = yacht, hullG = new THREE.Group(); yacht = hullG;
  mesh(hullGeometry(H), hullMaterial({ top: [0.86, 0.87, 0.87], cove: [0.005, 0.12, 0.2], coves: [[0.05, 0.075]], boot: [0.005, 0.12, 0.2], bootHi: 0.085, bootLo: 0.06, bottom: [0.7, 0.71, 0.72], rough: 0.2 }));
  { // crowned deck, non-skid
    const N = 48, C = 8, pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const t = i / N, hb = Math.max(0.002, H.halfBeam(t) - 0.002), cr = 0.055 * Math.min(1, hb / 0.16); for (let c = 0; c <= C; c++) { const u = lerp(-1, 1, c / C); pos.push(u * hb, H.sheer(t) + cr * (1 - u * u), zOf(t)); } }
    for (let i = 0; i < N; i++) for (let c = 0; c < C; c++) { const a = i * (C + 1) + c, b = a + C + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const uv = []; for (let i = 0; i <= N; i++) for (let c = 0; c <= C; c++) uv.push(c / C * 0.5, i / N * 5); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); mesh(g, deckNS);
  }
  const dy = z => sz(z) + 0.055 * Math.min(1, hz(z) / 0.16); // deck crown height on the centre-line
  // bow cap, inspection ports, daggerboard case and board, rudder gudgeons, drain bung, stickers
  { const bc = mesh(new THREE.SphereGeometry(0.06, 12, 8), M.dark); bc.scale.set(0.5, 1.6, 1.3); bc.position.set(0, H.sheer(0) - 0.05, H.z0 + 0.025); }
  for (const z of [-1.7, 0.6, 2.05]) { const r = z > 2 ? 0.06 : 0.075; mesh(new THREE.CylinderGeometry(r + 0.012, r + 0.012, 0.012, 20), M.dark).position.set(0, dy(z) + 0.004, z); mesh(new THREE.CylinderGeometry(r, r, 0.016, 20), std({ color: 0x2b2f33, roughness: 0.5 })).position.set(0, dy(z) + 0.006, z); }
  const DBZ = -0.2;
  box(0.07, 0.025, 0.36, M.dark, 0, dy(DBZ) + 0.01, DBZ);
  { // curved-tip daggerboard, half raised
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.3, 0); sh.lineTo(0.3, -1.25); sh.quadraticCurveTo(0.26, -1.42, 0.05, -1.45); sh.lineTo(0, -1.35); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 }); g.rotateY(-Math.PI / 2); g.translate(0.014, dy(DBZ) + 0.2, DBZ - 0.15);
    mesh(g, std({ color: 0xe8e8e4, roughness: 0.25 }));
    box(0.04, 0.04, 0.2, carbon, 0, dy(DBZ) + 0.2, DBZ); // handle at the top
  }
  for (const y of [0.05, 0.35]) box(0.06, 0.05, 0.03, M.metal, 0, y, ZS + 0.01);
  const hull = [hullG, hullG.clone()];
  yacht = main;
  hull.forEach((g, i) => { g.position.x = (i ? 1 : -1) * SP; yacht.add(g); });
  for (const sd of [1, -1]) {
    const nm = textPlate('TERN', 0.7, 0.2, '#0f6f86'); const t = 0.16, pp = H.pt(t, 0.82); nm.position.set(sd * (SP + pp[0] + 0.012), pp[1], zOf(t)); nm.rotation.y = sd * Math.PI / 2; yacht.add(nm);
    const n2 = textPlate('17', 0.36, 0.2, '#1c2430'); const t2 = 0.72, p2 = H.pt(t2, 0.8); n2.position.set(sd * (SP + p2[0] + 0.012), p2[1], zOf(t2)); n2.rotation.y = sd * Math.PI / 2; yacht.add(n2);
    box(0.02, 0.09, 0.05, M.metal, sd * (SP + hz(MAST_Z + 0.2) - 0.01), sz(MAST_Z + 0.2) + 0.03, MAST_Z + 0.2); // shroud chainplate
  }
  // ---- beams, mast step, dolphin striker, bridle
  const fy = dy(ZF) + 0.035, ry = dy(ZR) + 0.03;
  for (const [z, y, r] of [[ZF, fy, 0.058], [ZR, ry, 0.05]]) {
    const bm = mesh(new THREE.CylinderGeometry(r, r, 2 * SP + 0.2, 20), M.alu); bm.rotation.z = Math.PI / 2; bm.scale.z = 0.8; bm.position.set(0, y, z);
    for (const sd of [1, -1]) { box(0.22, 0.05, 0.2, M.dark, sd * SP, y - r * 0.6, z); for (const dx of [-0.06, 0.06]) mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 8), M.metal).position.set(sd * SP + dx, y + r * 0.85, z); }
  }
  mesh(new THREE.SphereGeometry(0.045, 14, 10), M.metal).position.set(0, fy + 0.06, ZF); box(0.16, 0.04, 0.14, M.alu, 0, fy + 0.04, ZF);
  rod([0, fy - 0.05, ZF], [0, fy - 0.42, ZF + 0.02], 0.016, M.alu, yacht, true);
  for (const sd of [1, -1]) rod([0, fy - 0.42, ZF + 0.02], [sd * (SP - 0.05), fy - 0.04, ZF], 0.004, M.wire);
  const BR = [0, 0.78, H.z0 + 0.95];
  for (const sd of [1, -1]) { rod(BR, [sd * SP, H.sheer(0.02) + 0.03, zOf(0.02)], 0.0045, M.wire); box(0.025, 0.06, 0.05, M.metal, sd * SP, H.sheer(0.02) + 0.03, zOf(0.02)); }
  mesh(new THREE.SphereGeometry(0.022, 10, 8), M.metal).position.set(...BR);
  // ---- trampoline with lacing and hiking straps
  const xi = z => SP - hz(z) + 0.012, tz0 = ZF + 0.05, tz1 = ZR - 0.045;
  {
    const tt = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#25292d'; g.fillRect(0, 0, w, h);
      for (let k = 0; k < w; k += 4) { g.fillStyle = 'rgba(255,255,255,0.045)'; g.fillRect(k, 0, 2, h); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, k, w, 2); }
      g.strokeStyle = 'rgba(200,210,215,0.35)'; g.lineWidth = 3; for (const x of [32, 224]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      g.translate(w / 2, h / 2); g.strokeStyle = 'rgba(230,235,238,0.55)'; g.lineWidth = 7; g.lineCap = 'round'; // a tern in flight
      g.beginPath(); g.moveTo(-70, -12); g.quadraticCurveTo(-30, -26, 0, 6); g.quadraticCurveTo(30, -26, 70, -12); g.stroke();
      g.beginPath(); g.moveTo(0, 6); g.lineTo(-10, 30); g.moveTo(0, 6); g.lineTo(10, 30); g.stroke();
    });
    const NX = 14, NZ = 12, pos = [], uv = [], idx = [];
    for (let i = 0; i <= NZ; i++) { const s = i / NZ, z = lerp(tz0, tz1, s), y = lerp(fy - 0.01, ry - 0.01, s), w = xi(z); for (let j = 0; j <= NX; j++) { const u = lerp(-1, 1, j / NX); pos.push(u * w, y - 0.035 * (1 - u * u) * Math.sin(Math.PI * s), z); uv.push(j / NX, 1 - s); } }
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NX; j++) { const a = i * (NX + 1) + j, b = a + NX + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    mesh(g, std({ map: tt, roughness: 0.92, side: THREE.DoubleSide }));
    const lace = std({ color: 0x8a9296, roughness: 0.9 });
    for (const sd of [1, -1]) {
      tube([0, 0.25, 0.5, 0.75, 1].map(s => { const z = lerp(tz0, tz1, s); return [sd * (xi(z) - 0.005), lerp(fy, ry, s) - 0.012, z]; }), 0.012, M.dark);
      for (let k = 0; k <= 16; k++) { const z = lerp(tz0 + 0.05, tz1 - 0.05, k / 16), x = sd * xi(z), y = lerp(fy, ry, (z - tz0) / (tz1 - tz0)); rod([x - sd * 0.008, y - 0.012, z], [x + sd * 0.012, y - 0.035, z + 0.03], 0.003, lace); }
      // hiking straps
      const hx = sd * (xi(0.6) - 0.32); for (const [a, b] of [[0.15, 0.75], [0.8, 1.35]]) { const g2 = new THREE.BoxGeometry(0.045, 0.012, b - a); const st = mesh(g2, std({ color: 0x1a3550, roughness: 0.8 })); st.position.set(hx, lerp(fy, ry, ((a + b) / 2 - tz0) / (tz1 - tz0)) + 0.025, (a + b) / 2); }
    }
  }
  // ---- rudders: kick-up blades in cassettes on the transoms, tiller arms, tiller bar, extension
  const rudders = [], ytl = H.sheer(1) + 0.16, ARM = 0.5;
  for (const sd of [1, -1]) {
    const r = new THREE.Group(); r.position.set(sd * SP, 0, ZS + 0.07); yacht.add(r); rudders.push(r);
    const sh = new THREE.Shape(); sh.moveTo(-0.07, 0.1); sh.lineTo(0.11, 0.1); sh.lineTo(0.1, -0.78); sh.quadraticCurveTo(0.06, -0.9, -0.05, -0.86); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 1 }); g.rotateY(-Math.PI / 2); g.translate(0.012, 0, 0.02);
    mesh(g, std({ color: 0xe8e8e4, roughness: 0.25 }), r);
    box(0.06, 0.46, 0.16, carbon, 0, H.sheer(1) - 0.08, 0.02, r);
    box(0.035, 0.03, ARM, M.alu, 0, ytl, -ARM / 2 + 0.05, r);
    mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 10), M.dark, r).position.set(0, ytl, -ARM + 0.05);
  }
  const tBar = new THREE.Mesh(CYL, M.alu); yacht.add(tBar);
  const tExt = new THREE.Mesh(CYL, carbon); yacht.add(tExt); const tGrip = new THREE.Mesh(CYL, M.dark); yacht.add(tGrip);
  // ---- rig
  const base = fy + 0.09, HOUND = 7.15;
  const rig = buildRig({ scale: 0.62, mastZ: MAST_Z, mastR: 0.088, base, top: 9.35, hounds: HOUND, boomY: 1.12, boomLen: 2.65, boomR: 0.055, mainHead: 9.25, headChord: 1.05, roach: 0.42,
    mastMat: std({ color: 0xc9ced3, roughness: 0.35, metalness: 0.7 }),
    tack: BR, jibFoot: 1.75, jibClewY: 0.32, shroudTo: HOUND - 0.05,
    spreaders: [{ y: 4.3, half: 0.55, sweep: 0.3 }],
    chain: [SP + hz(MAST_Z + 0.2) - 0.01, sz(MAST_Z + 0.2) + 0.07, MAST_Z + 0.2],
    car: { y: ry + 0.05, z: ZR, half: 0.95 }, sheetZ: ZR - MAST_Z + 0.05, jibLead: [0.62, fy + 0.04, ZF + 0.5], jibWinch: [0.42, fy + 0.05, ZF + 1.0],
    mainMat: std({ map: sailTex({ base: '#e7eaec', seam: 'rgba(90,100,110,0.35)', battens: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9], full: true, text: '17', textCol: 'rgba(15,111,134,0.85)', seams: 9, seed: 11, uv: null }), roughness: 0.5, side: THREE.DoubleSide }),
    jibMat: std({ map: sailTex({ base: '#e7eaec', seam: 'rgba(90,100,110,0.35)', battens: [0.25, 0.5, 0.75], full: true, seams: 8, seed: 12 }), roughness: 0.5, side: THREE.DoubleSide }) });
  { // diamond wires over the swept spreaders, mast spanner, mast-rotation arm
    const sp = rig.R.spreaders[0];
    for (const s of [1, -1]) { const tip = [s * sp.half, sp.y, MAST_Z + sp.sweep]; rod([0, HOUND + 0.9, MAST_Z + 0.02], tip, 0.0035, M.wire); rod(tip, [0, base + 0.9, MAST_Z + 0.02], 0.0035, M.wire); }
  }
  // trapeze wires with handles (one each side) and shock cord to the hull
  const trap = [0, 1].map(() => ({ w: new THREE.Mesh(CYL, M.wire), h: new THREE.Mesh(CYL, M.dark), c: new THREE.Mesh(CYL, M.ropeB) }));
  trap.forEach(T => { yacht.add(T.w); yacht.add(T.h); yacht.add(T.c); });
  // mast-mounted tactical compass, facing aft
  const scr = screenMesh(0.15, 0.1, 192, 128, rig.mast); scr.m.position.set(0, 1.6 - (9.35 + base) / 2, 0.1);
  box(0.17, 0.12, 0.02, M.dark, 0, 1.6 - (9.35 + base) / 2, 0.088, rig.mast, false);
  // ---- crew
  const helm = sailor(), crew = sailor();
  yacht.add(helm.g); yacht.add(crew.g);
  const HZ = ZR - 0.3, CZ = ZF + 0.08, helmEye = V(0, 1.6, HZ);
  const _p = new THREE.Vector3(), _h = new THREE.Vector3(), _e = new THREE.Vector3();
  let sideV = 1, tI = -1;
  const pose = (F, mode, side, x, z, k) => { // mode 0: sitting on the tramp, 1: sitting out on the hull (k = lean), 2: on the wire (k = 0..1 out)
    const L = F.legs, A = F.arms; let lean;
    if (mode === 2) {
      const ang = lerp(0.55, 1.5, k); lean = ang;
      const fx = side * (SP + hz(z) * 0.85), fyy = dy(z) - 0.02 + 0.0;
      F.g.position.set(fx + side * Math.sin(ang) * 0.92, fyy + Math.cos(ang) * 0.92, z);
      F.g.rotation.set(0, 0, -side * ang); F.upper.rotation.set(0, 0, 0);
      L.forEach((l, i) => { l.hp.rotation.set(0.05 * (i ? 1 : -1), 0, 0); l.kn.rotation.set(0, 0, 0); });
      A.forEach((a, i) => { a.sh.rotation.set(i === (side > 0 ? 1 : 0) ? -2.6 : -0.6, 0, 0); a.el.rotation.set(-0.3, 0, 0); });
    } else if (mode === 1) {
      lean = k;
      F.g.position.set(x, dy(z) + 0.1, z); F.g.rotation.set(0, 0, 0); F.upper.rotation.set(0, 0, -side * k);
      L.forEach(l => { l.hp.rotation.set(0.35, 0, -side * 1.35); l.kn.rotation.set(-0.2, 0, side * 1.0); });
      A.forEach(a => { a.sh.rotation.set(-0.7, 0, 0); a.el.rotation.set(-0.9, 0, 0); });
    } else {
      lean = 0;
      F.g.position.set(x, lerp(fy, ry, (z - tz0) / (tz1 - tz0)) + 0.06, z); F.g.rotation.set(0, side * 0.5, 0); F.upper.rotation.set(-0.15, 0, 0);
      L.forEach(l => { l.hp.rotation.set(1.35, 0, 0); l.kn.rotation.set(-1.55, 0, 0); });
      A.forEach(a => { a.sh.rotation.set(-0.5, 0, 0); a.el.rotation.set(-0.8, 0, 0); });
    }
    return lean;
  };
  const crewPose = (b) => {
    const cx = b.crewX, side = cx >= 0 ? 1 : -1, ax = Math.abs(cx), inner = SP - 0.32;
    if (ax > SP) pose(crew, 2, side, 0, CZ, Math.min(1, (ax - SP) / BOATS.cat.trap));
    else if (ax > inner) pose(crew, 1, side, side * lerp(inner, SP - 0.02, (ax - inner) / (SP - inner)), CZ, (ax - inner) / (SP - inner) * 0.4);
    else pose(crew, 0, side, cx, CZ + 0.15, 0);
    // helm: follows the crew across, hikes harder as the crew goes out
    sideV += (side - sideV) * 0.06; if (Math.abs(sideV) > 1) sideV = Math.sign(sideV);
    const hs = Math.sign(sideV) || 1, mid = Math.abs(sideV) < 0.85, out = Math.min(1, ax / (SP + 0.6));
    let lean;
    if (mid) lean = pose(helm, 0, hs, sideV * (SP - 0.4), HZ + 0.1, 0);
    else lean = pose(helm, 1, hs, hs * (SP - 0.02), HZ, 0.1 + 0.55 * out);
    // eye: top of the helm's head
    helm.g.updateMatrix(); helm.upper.updateMatrix();
    _e.set(0, 0.78, -0.07).applyMatrix4(helm.upper.matrix).applyMatrix4(helm.g.matrix); helmEye.copy(_e);
    // tiller bar between the two tiller arms, extension from its middle to the helm's forward hand
    const tips = rudders.map(r => { const a = -b.rudder; return V(r.position.x - Math.sin(a) * (ARM - 0.05), ytl, r.position.z - Math.cos(a) * (ARM - 0.05)); });
    setRod(tBar, tips[0], tips[1], 0.016);
    _p.copy(tips[0]).add(tips[1]).multiplyScalar(0.5); _p.y += 0.02;
    _h.set(-hs * 0.12, 0.35, -0.3).applyMatrix4(helm.upper.matrix).applyMatrix4(helm.g.matrix);
    setRod(tExt, _p, _h, 0.011); const gd = _h.clone().sub(_p).normalize(); setRod(tGrip, _h.clone().addScaledVector(gd, -0.25), _h.clone().addScaledVector(gd, 0.05), 0.016);
    // trapeze: the windward wire to the crew's harness when out, the others hang by the shrouds
    const hound = V(0, HOUND - 0.02, MAST_Z);
    [1, -1].forEach((s, i) => {
      const T = trap[i]; let end;
      if (s === side && ax > SP) { crew.g.updateMatrix(); end = V(0, 0.18, 0.02).applyMatrix4(crew.g.matrix); }
      else end = V(s * (SP - 0.25), 1.45, MAST_Z + 0.25);
      setRod(T.w, hound, end, 0.0028);
      const dir = end.clone().sub(hound).normalize(); setRod(T.h, end.clone().addScaledVector(dir, -0.02), end.clone().addScaledVector(dir, 0.1), 0.012);
      setRod(T.c, end.clone().addScaledVector(dir, 0.1), s === side && ax > SP ? end.clone().addScaledVector(dir, 0.1) : V(s * (SP - 0.05), sz(MAST_Z + 0.5) + 0.04, MAST_Z + 0.5), 0.004);
    });
    return lean;
  };
  const inst = (b, t) => {
    crewPose(b);
    helm.g.visible = opt.view !== 'helm';
    rig.mast.rotation.y = b.boom * D2R * 0.75; // rotating wing mast follows the boom
    if (t - tI < 0.3 && t >= tI) return; tI = t;
    INST.night = U.uSun.value.y < -0.02;
    drawNumInst(scr, 'HDG', String(Math.round(b.heading)).padStart(3, '0') + '°', 'T', 'SPD ' + (Math.max(0, b.u) * 1.94384).toFixed(1) + ' kn');
    scr.m.material.color.setScalar(INST.night ? 0.55 : 0.85); scr.tex.needsUpdate = true;
  };
  const heelY = h => { const a = Math.min(Math.abs(h), 1.6); return SP * Math.sin(a) - 0.04 * Math.min(1, a / 0.05) * Math.cos(a); };
  return { rig, rudders, inst, heelY, twin: SP, helmEye, cam: { dist: 17, h: 2.2 }, sternZ: ZS, halfLen: 2.4, halfBeam: SP, wakeW: 0.42, foam: 0.55, shadow: 8, mastH: 9.4 };
};
