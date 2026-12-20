// ---------- boat 1: 31 ft cruiser (modern GRP production boat: rounded coachroof and coamings, teak-slatted seats,
// cockpit table, nav pod on the binnacle, instruments on the aft bulkhead, lines led aft to clutches)
BUILDERS.cruiser = () => {
  const levers = [], engTex = [];
  const H = { z0: -4.75, loa: 9.45,
    sheer: t => 0.93 + 0.38 * Math.pow(1 - t, 2.4) + 0.06 * Math.pow(t, 4),
    halfBeam: t => t < 0.62 ? 1.66 * Math.pow(Math.sin(Math.max(t, 0) / 0.62 * Math.PI / 2), 0.8) : 1.66 * (1 - 0.14 * ((t - 0.62) / 0.38) ** 2),
    keelY: t => t < 0.5 ? -0.52 * Math.pow(Math.sin(t / 0.5 * Math.PI / 2), 0.8) : -0.52 + 0.68 * Math.pow((t - 0.5) / 0.5, 1.6) };
  H.pt = (t, s) => { const ph = s * Math.PI / 2, hb = H.halfBeam(t), fb = H.sheer(t), yk = H.keelY(t);
    const ax = lerp(1.0, 0.42, smooth(0, 0.6, t)), by = lerp(0.9, 2.4, smooth(0.05, 0.8, t));
    const y = fb - (fb - yk) * Math.pow(Math.cos(ph), by); return [hb * Math.pow(Math.sin(ph), ax) * lerp(0.9, 1.0, (y - yk) / (fb - yk + 1e-6)), y]; };
  const zOf = t => H.z0 + t * H.loa, tOf = z => (z - H.z0) / H.loa, sz = z => H.sheer(tOf(z)), hz = z => H.halfBeam(tOf(z));
  const DK = sz(2.7), SOLE = DK - 0.52, ROOF = 1.64, CZ0 = 1.2, CZ1 = 4.35, CW = 0.84, MAST_Z = -1.3, SEAT = DK - 0.12;
  mesh(hullGeometry(H), hullMaterial({ top: [0.87, 0.87, 0.85], cove: [0.008, 0.026, 0.07], coves: [[0.075, 0.105], [0.125, 0.14]], boot: [0.008, 0.026, 0.07], bootHi: 0.17, bootLo: 0.055, bottom: [0.09, 0.022, 0.026], rough: 0.28 }));
  deckMesh(H, [[-CW, CW, CZ0 - 1.6, CZ1]], M.deck); // open under the saloon seen down the companionway
  toeRail(H, 0.024, teakMat(0.3, 8));
  const glowGlass = std({ color: 0x0a0f13, roughness: 0.05, metalness: 0.5, emissive: 0x000000 }); glowGlass.userData.gk = 0.04;
  const smoke = std({ color: 0x1c1712, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.6 });
  const housing = std({ color: 0x15181b, roughness: 0.45 }), knob = std({ color: 0x0d0d0d, roughness: 0.35 });
  const navy = std({ color: 0x1f2c44, roughness: 0.95 }), canvasN = std({ color: 0x23324c, roughness: 0.92 });
  // hull windows: one long flush window each side along the saloon, two small ports forward
  for (const sd of [1, -1]) for (const [z, y, w, h] of [[-0.55, 0.74, 1.25, 0.12], [-2.25, 0.86, 0.26, 0.085], [-2.75, 0.9, 0.26, 0.085]]) {
    const q = hullAt(H, tOf(z), y, sd); portlight(q.p.addScaledVector(q.n, 0.004), q.n, w, h, glowGlass, housing);
  }
  // coachroof: rounded front corners, a round-over into the cambered roof, long dark windows
  const wb = z => 0.74 + 0.38 * smooth(-2.45, -0.3, z);
  const C = roundHouse({ zF: -2.45, zA: CZ0, wb, base: z => sz(z) - 0.01, roof: ROOF, sideIn: 0.13, frontIn: 0.42, rc: 0.45, rf: 0.12, camber: 0.055, mat: M.gel });
  const roofY = C.roofY, L = C.wallLen;
  for (const sd of [1, -1]) {
    for (const pts of [[[0.62, 0.3], [-1.5, 0.47], [-1.92, 0.8], [0.74, 0.8]], [[0.88, 0.3], [1.08, 0.3], [1.08, 0.78], [0.86, 0.78]]])
      shapeOn(roundPoly(pts.map(([z, a]) => [-sd * z, a * L]), 0.07), (u, v) => C.wallPt(-sd * u, v / L, sd), glowGlass, V(sd, 0, 0));
  }
  for (const [x0, x1] of [[-0.3, -0.03], [0.03, 0.3]]) shapeOn(roundPoly([[-x0, 0.3 * C.frontLen], [-x1, 0.3 * C.frontLen], [-x1, 0.74 * C.frontLen], [-x0, 0.74 * C.frontLen]], 0.05), (u, v) => C.frontPt(-u, v / C.frontLen), glowGlass, V(0, 0.3, -1));
  { // aft bulkhead with a round-cornered companionway, smoked washboard, steps down into a lit saloon
    const yA = sz(CZ0) - 0.01, af = new THREE.Shape(), sec = C.aftSection();
    af.moveTo(-CW, SOLE); af.lineTo(CW, SOLE); af.lineTo(CW, yA);
    for (const [x, y] of sec) af.lineTo(x, y);
    af.lineTo(-CW, yA); af.closePath();
    af.holes.push(roundPoly([[-0.29, SOLE + 0.14], [0.29, SOLE + 0.14], [0.29, ROOF + 0.01], [-0.29, ROOF + 0.01]], 0.07));
    const ag = new THREE.ShapeGeometry(af, 8); ag.translate(0, 0, CZ0); mesh(ag, M.gel);
    const wood = std({ color: 0xc99a68, map: woodTex, roughness: 0.6, side: THREE.BackSide }), CS = SOLE - 0.7;
    box(1.5, ROOF - 0.03 - CS, 1.7, wood, 0, (ROOF - 0.03 + CS) / 2, CZ0 - 0.84, yacht, false);
    teakBox(1.48, 0.03, 1.68, 0, CS + 0.015, CZ0 - 0.84);
    [0, 1, 2, 3].forEach(i => teakRBox(0.52, 0.035, 0.2, 0.01, 0, SOLE + 0.42 - 0.24 * i, CZ0 - 0.12 - i * 0.2));
    for (const sd of [1, -1]) rod([sd * 0.27, CS, CZ0 - 0.95], [sd * 0.27, SOLE + 0.44, CZ0 - 0.05], 0.012, M.metal);
    const cream = std({ color: 0xe6dcc6, roughness: 0.9 });
    for (const sd of [1, -1]) { rbox(0.42, 0.12, 1.1, 0.04, cream, sd * 0.53, CS + 0.48, CZ0 - 1.05, yacht, false); box(0.42, 0.42, 1.1, wood.clone(), sd * 0.53, CS + 0.21, CZ0 - 1.05, yacht, false).material.side = THREE.FrontSide; }
    teakRBox(0.5, 0.035, 0.7, 0.012, 0, CS + 0.72, CZ0 - 1.25);
    var saloonLamp = std({ color: 0xf4efe2, emissive: 0x000000, roughness: 0.4 });
    for (const z of [CZ0 - 0.55, CZ0 - 1.35]) { const l = mesh(new THREE.CircleGeometry(0.05, 16), saloonLamp, yacht, false); l.rotation.x = Math.PI / 2; l.position.set(0, ROOF - 0.06, z); }
    box(1.46, 0.02, 1.66, cream, 0, ROOF - 0.045, CZ0 - 0.84, yacht, false);
    rbox(0.52, 1.25, 0.03, 0.06, std({ color: 0x3a2414, map: woodTex, roughness: 0.55 }), 0, CS + 0.66, CZ0 - 1.67, yacht, false);
    rbox(0.56, 1.29, 0.02, 0.07, M.varnish, 0, CS + 0.66, CZ0 - 1.685, yacht, false);
    var saloonLight = new THREE.PointLight(0xffd2a0, 0, 3.2, 2); saloonLight.userData.k = 0.3; saloonLight.position.set(0, ROOF - 0.35, CZ0 - 0.9); if (!LOWQ) yacht.add(saloonLight);
    box(0.6, 0.36, 0.02, smoke, 0, SOLE + 0.32, CZ0 + 0.02, yacht, false);
    // sliding hatch under a raised traveller bridge, hatch garage, companionway handrails
    const yh = roofY(0, 0.8);
    rbox(0.68, 0.035, 0.7, 0.015, smoke, 0, yh + 0.045, 0.83, yacht, false);
    for (const sd of [1, -1]) teakRBox(0.05, 0.06, 0.95, 0.015, sd * 0.38, yh + 0.025, 0.72);
    rbox(0.9, 0.1, 0.42, 0.045, M.gel, 0, roofY(0, 0.3) + 0.04, 0.3);
    for (const sd of [1, -1]) { rbox(0.1, 0.17, 0.12, 0.03, M.gel, sd * 0.8, roofY(0.8, 1.02) + 0.075, 1.02); tube([[sd * 0.36, DK + 0.05, CZ0], [sd * 0.36, DK + 0.1, CZ0 + 0.06], [sd * 0.36, ROOF - 0.17, CZ0 + 0.06], [sd * 0.36, ROOF - 0.12, CZ0]], 0.013, M.metal); }
    rbox(1.66, 0.045, 0.12, 0.02, M.gel, 0, roofY(0, 1.02) + 0.16, 1.02);
  }
  // roof fittings: teak handrails, hatches, mast step, cabin-top winches, clutches, folded sprayhood
  for (const sd of [1, -1]) {
    const x = sd * 0.5, y = roofY(x, -0.6) + 0.085; teakRBox(0.04, 0.035, 2.0, 0.014, x, y, -0.55);
    for (const z of [-1.5, -1.0, -0.5, 0.0, 0.4]) teakRBox(0.03, 0.08, 0.06, 0.01, x, y - 0.04, z);
    winch(sd * 0.55, roofY(0.55, 0.9), 0.9, 0.75);
  }
  for (const [z, s] of [[-1.95, 0.62], [-0.4, 0.48]]) { const y = roofY(0, z); rbox(s, 0.06, s, 0.03, M.alu, 0, y + 0.025, z); rbox(s - 0.06, 0.03, s - 0.06, 0.012, M.glass, 0, y + 0.05, z, yacht, false); }
  rbox(0.32, 0.07, 0.3, 0.025, M.alu, 0, roofY(0, MAST_Z) + 0.03, MAST_Z);
  rbox(1.44, 0.075, 0.3, 0.035, canvasN, 0, roofY(0, 0.0) + 0.035, 0.0);
  for (const sd of [1, -1]) { rod([sd * 0.74, roofY(0.74, 0.0) + 0.04, 0.0], [sd * 0.86, roofY(0.86, 0.12), 0.12], 0.012, M.metal); rbox(0.05, 0.03, 0.06, 0.01, M.metal, sd * 0.86, roofY(0.86, 0.12) + 0.01, 0.12); }
  const lineMats = [M.ropeB, M.rope, M.ropeR, std({ color: 0x2f6b3a, roughness: 0.9 })];
  const bagMat = std({ color: 0x59626c, roughness: 0.95 });
  for (const sd of [1, -1]) {
    const yc = roofY(0.33, 0.68);
    rbox(0.2, 0.05, 0.15, 0.016, M.dark, sd * 0.33, yc + 0.025, 0.68);
    rbox(0.08, 0.04, 0.08, 0.015, M.dark, sd * 0.12, roofY(0.12, MAST_Z + 0.45) + 0.02, MAST_Z + 0.45);
    for (let k = 0; k < 4; k++) {
      const xk = sd * (0.27 + k * 0.042), m = lineMats[(k + (sd > 0 ? 0 : 2)) % 4];
      const lv = rbox(0.032, 0.014, 0.1, 0.006, k % 2 ? M.ropeR : housing, xk, yc + 0.06, 0.69, yacht, false); lv.rotation.x = -0.22;
      tube([[sd * 0.05, roofY(0, MAST_Z) + 0.12, MAST_Z + 0.12], [sd * (0.1 + k * 0.012), roofY(0.12, MAST_Z + 0.45) + 0.035, MAST_Z + 0.45], [xk, roofY(0.3, -0.7) + 0.02, -0.7], [xk, roofY(0.3, 0.4) + 0.02, 0.4], [xk, yc + 0.03, 0.6]], 0.0065, m);
      if (k === 0) tube([[xk, yc + 0.03, 0.76], [sd * 0.42, roofY(0.45, 0.88) + 0.06, 0.86], [sd * 0.5, roofY(0.5, 0.9) + 0.07, 0.91]], 0.0065, m);
      else tube([[xk, yc + 0.03, 0.76], [sd * (0.38 + k * 0.03), roofY(0.4, 1.1) + 0.02, 1.14], [sd * (0.42 + k * 0.04), ROOF - 0.02, CZ0 + 0.03], [sd * (0.5 + k * 0.05), DK + 0.26, CZ0 + 0.07]], 0.0065, m);
    }
    // rope bag on the bulkhead below, coils inside
    rbox(0.34, 0.16, 0.04, 0.02, bagMat, sd * 0.62, DK + 0.19, CZ0 + 0.025);
    for (let k = 0; k < 2; k++) { const c = mesh(new THREE.TorusGeometry(0.065, 0.014, 6, 16), lineMats[(k * 2 + (sd > 0 ? 1 : 0)) % 4].clone()); c.position.set(sd * (0.55 + k * 0.13), DK + 0.27, CZ0 + 0.055); c.rotation.x = 1.25; }
  }
  { // cockpit: round-topped coamings, teak-slatted seats, cushions, table, helm seat
    const Hh = DK - SOLE, rr = 0.05, wT = 0.2, yt = z => DK + 0.3 - 0.2 * smooth(3.0, 4.15, z);
    const prof = sd => z => { const t = yt(z), p = [[CW, SEAT - 0.01], [CW + 0.035, t - rr]];
      for (let k = 1; k <= 5; k++) { const a = Math.PI - k / 5 * Math.PI / 2; p.push([CW + 0.035 + rr + rr * Math.cos(a), t - rr + rr * Math.sin(a)]); }
      for (let k = 0; k <= 5; k++) { const a = Math.PI / 2 - k / 5 * Math.PI / 2; p.push([CW + 0.035 + wT - rr + rr * Math.cos(a), t - rr + rr * Math.sin(a)]); }
      p.push([CW + 0.055 + wT, sz(z) - 0.005]); return p.map(([x, y]) => [sd * x, y]); };
    for (const sd of [1, -1]) loftZ(prof(sd), CZ0 - 0.01, CZ1, 24, M.gel, sd < 0);
    teakRBox(0.84, 0.03, CZ1 - CZ0, 0.008, 0, SOLE, (CZ0 + CZ1) / 2); teakRBox(2 * CW, 0.03, CZ1 - 3.35, 0.008, 0, SOLE + 0.002, (3.35 + CZ1) / 2);
    for (const sd of [1, -1]) {
      box(0.03, Hh, CZ1 - CZ0, M.gel, sd * CW, SOLE + Hh / 2, (CZ0 + CZ1) / 2);
      rbox(0.44, SEAT - SOLE + 0.04, 2.17, 0.045, M.gel, sd * 0.64, (SEAT + SOLE) / 2 - 0.02, CZ0 + 1.075);
      for (let k = 0; k < 6; k++) teakRBox(0.06, 0.022, 2.1, 0.006, sd * (0.465 + k * 0.068), SEAT + 0.012, CZ0 + 1.09);
      // cushions on the forward half, backrest against the coaming
      rbox(0.38, 0.065, 1.15, 0.028, navy, sd * 0.63, SEAT + 0.055, CZ0 + 0.66);
      const bk = rbox(0.06, 0.3, 1.15, 0.028, navy, sd * (CW - 0.015), SEAT + 0.23, CZ0 + 0.66); bk.rotation.z = -sd * 0.12;
      // primary winch, winch handle pocket, sheet tail coiled on the seat
      winch(sd * (CW + 0.035 + wT / 2), yt(2.75), 2.75);
      rbox(0.035, 0.2, 0.13, 0.012, housing, sd * (CW - 0.002), DK + 0.06, 2.62);
      rod([sd * (CW - 0.01), DK + 0.17, 2.62], [sd * (CW - 0.06), DK + 0.17, 2.62], 0.008, M.metal);
      const c = mesh(new THREE.TorusGeometry(0.13, 0.016, 6, 22), sd > 0 ? M.rope : std({ color: 0xe8e3d6, roughness: 0.9 })); c.rotation.x = Math.PI / 2; c.position.set(sd * 0.66, SEAT + 0.04, 2.95);
      box(0.045, 0.03, 1.2, M.alu, sd * 1.27, sz(0) + 0.015, 0.05);
      // drain in the sole
      const dr = mesh(new THREE.CircleGeometry(0.035, 16), housing, yacht, false); dr.rotation.x = -Math.PI / 2; dr.position.set(sd * 0.72, SOLE + 0.018, CZ1 - 0.35);
    }
    box(2 * CW, Hh, 0.03, M.gel, 0, SOLE + Hh / 2, CZ1);
    rbox(2 * CW - 0.04, Hh - 0.08, 0.32, 0.05, M.gel, 0, SOLE + (Hh - 0.08) / 2, CZ1 - 0.15);
    for (let k = 0; k < 4; k++) teakRBox(2 * CW - 0.12, 0.022, 0.065, 0.006, 0, DK - 0.07, CZ1 - 0.27 + k * 0.073);
    // cockpit table on the binnacle: teak top, leaves folded down, handhold, drink holders
    const ty = SOLE + 0.72, tz = 2.72;
    teakRBox(0.36, 0.035, 1.0, 0.012, 0, ty, tz);
    for (const sd of [1, -1]) { const lf = teakRBox(0.024, 0.32, 0.96, 0.01, sd * 0.195, ty - 0.17, tz); lf.rotation.z = sd * 0.04; }
    rbox(0.3, 0.13, 0.9, 0.03, M.gel, 0, ty - 0.08, tz + 0.02);
    for (const x of [-0.08, 0.08]) { const cup = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.01, 18), housing, yacht, false); cup.position.set(x, ty + 0.014, tz + 0.38); }
    tube([[-0.15, ty + 0.01, tz - 0.48], [-0.15, ty + 0.11, tz - 0.5], [0.15, ty + 0.11, tz - 0.5], [0.15, ty + 0.01, tz - 0.48]], 0.012, M.metal);
    rod([0, SOLE, tz - 0.3], [0, ty - 0.15, tz - 0.3], 0.035, M.metal, yacht, true);
    for (const sd of [1, -1]) rod([sd * 0.12, ty - 0.1, tz + 0.47], [sd * 0.17, SOLE + 0.62, 3.5], 0.013, M.metal);
  }
  // helm: wheel, pedestal with guard, nav pod (chartplotter) with the compass on top, autopilot, engine panel, throttle
  const wheels = [wheel(0, SOLE + 0.8, 3.72, 0.5)];
  binnacle(0, SOLE, 3.52, SOLE + 0.84, false);
  rod([0, SOLE + 0.8, 3.52], [0, SOLE + 0.8, 3.72], 0.025, M.metal);
  const screens = [];
  const pod = new THREE.Group(); pod.position.set(0, SOLE + 1.2, 3.4); pod.rotation.x = -0.5;
  rod([0, SOLE + 1.08, 3.44], [0, SOLE + 1.14, 3.43], 0.025, M.metal); yacht.add(pod);
  rbox(0.27, 0.18, 0.06, 0.025, housing, 0, 0, -0.03, pod);
  const mfd = screenMesh(0.225, 0.145, 384, 256, pod); mfd.m.position.z = 0.0015; screens.push(['plot', mfd]);
  mesh(new THREE.CylinderGeometry(0.068, 0.076, 0.035, 24), housing).position.set(0, SOLE + 1.3, 3.3);
  const compass = mesh(new THREE.CircleGeometry(0.058, 32), M.compass, yacht, false); compass.rotation.order = 'YXZ'; compass.position.set(0, SOLE + 1.32, 3.3);
  mesh(new THREE.SphereGeometry(0.064, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.dome, yacht, false).position.set(0, SOLE + 1.317, 3.3);
  { const ap = new THREE.Group(); ap.position.set(CW - 0.02, DK - 0.04, 3.85); ap.rotation.y = -Math.PI / 2; yacht.add(ap);
    rbox(0.14, 0.16, 0.04, 0.012, housing, 0, 0, -0.01, ap); const apS = screenMesh(0.11, 0.08, 160, 116, ap); apS.m.position.set(0, 0.026, 0.0115); screens.push(['pilot', apS]);
    for (let k = 0; k < 4; k++) rbox(0.022, 0.016, 0.012, 0.004, k === 1 ? std({ color: 0xa83228, roughness: 0.5 }) : knob, -0.042 + k * 0.028, -0.05, 0.01, ap, false);
    const engT = engineTex(); engTex.push(engT); const epm = mesh(new THREE.PlaneGeometry(0.22, 0.165), std({ map: engT, roughness: 0.3 }), yacht, false); epm.position.set(-(CW - 0.017), DK - 0.06, 3.85); epm.rotation.y = Math.PI / 2;
    const th = new THREE.Group(); th.position.set(0.075, SOLE + 0.6, 3.52); yacht.add(th);
    rbox(0.03, 0.16, 0.12, 0.01, M.metal, 0, 0, 0, th); const lv = new THREE.Group(); lv.position.x = 0.02; lv.rotation.x = -0.35; th.add(lv); levers.push(lv);
    rod([0, 0, 0], [0.05, 0.16, 0], 0.009, M.metal, lv); mesh(new THREE.SphereGeometry(0.022, 12, 8), knob, lv).position.set(0.05, 0.17, 0); }
  { // instrument displays on the aft bulkhead either side of the companionway
    ['wind', 'spd', 'dpt', 'hdg'].forEach((k, n) => { const x = [-0.69, -0.5, 0.5, 0.69][n], y = ROOF - 0.2;
      rbox(0.17, 0.125, 0.025, 0.012, housing, x, y, CZ0 + 0.012); const S2 = screenMesh(0.15, 0.1, 216, 144); S2.m.position.set(x, y, CZ0 + 0.026); screens.push([k, S2]); });
  }
  { // keel & rudder
    const kg = new THREE.BoxGeometry(0.14, 1.35, 1.25, 1, 4, 1), P = kg.attributes.position;
    for (let k = 0; k < P.count; k++) { const f = (0.675 - P.getY(k)) / 1.35; P.setZ(k, P.getZ(k) * (1 - 0.3 * f) + 0.2 * f); P.setX(k, P.getX(k) * (Math.abs(P.getZ(k)) > 0.4 ? 0.4 : 1)); }
    kg.computeVertexNormals(); mesh(kg, M.anti).position.set(0, -1.15, -0.25);
    const bulb = mesh(new THREE.CapsuleGeometry(0.16, 1.1, 6, 12), M.anti); bulb.rotation.x = Math.PI / 2; bulb.position.set(0, -1.84, -0.02); bulb.scale.set(1, 1, 0.8);
  }
  const rudderG = new THREE.Group(); rudderG.position.set(0, 0, 3.95); yacht.add(rudderG);
  { const rg = new THREE.BoxGeometry(0.07, 1.25, 0.46), P = rg.attributes.position; for (let k = 0; k < P.count; k++) if (P.getY(k) < 0) P.setZ(k, P.getZ(k) * 0.75); rg.computeVertexNormals(); mesh(rg, M.anti, rudderG).position.set(0, -0.68, 0.12); }
  { // bow & stern fittings
    const sb = H.sheer(0);
    rbox(0.13, 0.09, 0.62, 0.03, M.metal, 0, sb + 0.03, H.z0 - 0.05);
    { const rl = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 12), M.dark); rl.rotation.z = Math.PI / 2; rl.position.set(0, sb + 0.04, H.z0 - 0.33); }
    rod([0, sb + 0.06, H.z0 - 0.3], [0, sb - 0.35, H.z0 - 0.42], 0.022, M.metal, yacht, true);
    const fl = mesh(new THREE.ConeGeometry(0.13, 0.3, 4), M.metal); fl.position.set(0, sb - 0.48, H.z0 - 0.38); fl.rotation.x = Math.PI; fl.scale.set(1, 1, 0.35);
    mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 16), M.alu).position.set(0, sb + 0.14, H.z0 + 0.08);
    for (const [t, xo] of [[0.07, 0.22], [0.965, -0.2]]) for (const sd of [1, -1]) { const x = sd * (t < 0.5 ? xo : H.halfBeam(t) + xo), y = H.sheer(t); rbox(0.05, 0.03, 0.12, 0.012, M.metal, x, y + 0.02, zOf(t)); rbox(0.035, 0.025, 0.24, 0.012, M.metal, x, y + 0.055, zOf(t)); }
    guardrails(H, { h: 0.64, inset: 0.07, s: 1, st: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.79], lines: [1, 0.5], pulpit: [0.012, 0.115], pulpitGap: 0.17, push: [0.86, 0.95], pushGap: 0.38 });
    // swim ladder off centre, boat name on the transom
    const xl = 0.78, zt = zOf(1) + 0.04;
    for (const sd of [1, -1]) rod([xl + sd * 0.15, 0.1, zt], [xl + sd * 0.15, H.sheer(1) + 0.02, zt], 0.012, M.metal);
    for (const y of [0.2, 0.45, 0.7]) rod([xl - 0.15, y, zt], [xl + 0.15, y, zt], 0.012, M.metal);
    { const nm = textPlate('HALCYON', 1.1, 0.28, '#1d2c44'); nm.position.set(-0.15, 0.62, zOf(1) + 0.012); yacht.add(nm); }
    const ring = mesh(new THREE.TorusGeometry(0.24, 0.05, 10, 28), M.orange); ring.position.set(H.halfBeam(0.97) - 0.02, H.sheer(0.97) + 0.42, zOf(0.97)); ring.rotation.y = Math.PI / 2;
    for (const sd of [1, -1]) rbox(0.08, 0.02, 0.14, 0.008, M.alu, sd * 1.48, sz(-1.1) + 0.01, -1.1);
  }
  rod([-1.0, H.sheer(1) + 0.1, zOf(1) - 0.14], [-1.08, H.sheer(1) + 1.25, zOf(1) + 0.0], 0.013, M.varnish);
  const flag = makeFlag(V(-1.08, H.sheer(1) + 1.24, zOf(1) + 0.0), 0.6, 0.38, (g, w, h) => { g.fillStyle = '#1d3d73'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2ee'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, r = k % 2 ? 7 : 17; g.lineTo(w * 0.28 + Math.sin(a) * r, h * 0.5 - Math.cos(a) * r); } g.fill(); g.fillRect(w * 0.5, h * 0.44, w * 0.5, h * 0.12); });
  const rig = buildRig({ scale: 1, mastZ: MAST_Z, mastR: 0.085, base: roofY(0, MAST_Z) + 0.06, top: 15.1, hounds: 13.2, boomY: ROOF + 1.05, boomLen: 4.35, boomR: 0.075, mainHead: 14.65, headChord: 0.18,
    tack: [0, H.sheer(0) + 0.2, H.z0 + 0.08], jibFoot: 4.3, jibClewY: 0.45, spreaders: [{ y: 8.4, half: 1.02, sweep: 0.27 }],
    chain: [hz(-1.05) - 0.12, sz(-1.05) + 0.02, -1.05], backstay: { split: [0, 4.3, 4.25], end: [0.75, H.sheer(1) + 0.05, zOf(1) - 0.08] },
    car: { y: roofY(0, 1.02) + 0.19, z: 1.02, half: 0.68 }, sheetZ: 2.35, jibLead: [1.27, sz(0.1) + 0.06, 0.1], jibWinch: [CW + 0.135, DK + 0.42, 2.75],
    mainMat: std({ map: sailTex({ base: '#f4f1e9', seam: 'rgba(140,128,108,0.45)', battens: [0.2, 0.4, 0.6, 0.8], reefs: [0.11, 0.22], text: 'O W', textCol: 'rgba(70,90,120,0.75)' }), roughness: 0.82, side: THREE.DoubleSide }),
    jibMat: std({ map: sailTex({ base: '#f4f1e9', seam: 'rgba(140,128,108,0.45)', uv: '#23395a', seed: 3 }), roughness: 0.82, side: THREE.DoubleSide }) });
  navLights([0.17, H.sheer(0.012) + 0.7, zOf(0.012)], [0.38, H.sheer(1) + 0.76, zOf(1) - 0.05], [0, 15.3, MAST_Z]);
  return { rig, wheels, compass, rudders: [rudderG], flag, inst: screenInst(screens), glow: [glowGlass], lamps: [saloonLamp], lights: [saloonLight], levers, engTex, helmEye: V(0, SOLE + 1.6, 4.22), cam: { dist: 30, h: 4.5 }, sternZ: 4.6, halfLen: 3.4, halfBeam: 1.4, wakeW: 1, shadow: 14, mastH: 15 };
};

// ---------- boat 2: J-class sloop (1930s America's Cup type, ~40 m)
BUILDERS.jclass = () => {
  const H = { z0: -19.8, loa: 39.6,
    sheer: t => 1.32 + 1.15 * Math.pow(1 - t, 2.6) + 0.6 * Math.pow(t, 3),
    halfBeam: t => 3.2 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, t * 0.93))), 0.62),
    keelY: t => t < 0.17 ? 1.45 * Math.pow(1 - t / 0.17, 1.7) : t < 0.87 ? -2.1 * Math.pow(Math.sin(Math.PI * (t - 0.17) / 0.7), 0.75) : 1.25 * Math.pow((t - 0.87) / 0.13, 1.35) };
  H.pt = (t, s) => { const ph = s * Math.PI / 2, hb = H.halfBeam(t), fb = H.sheer(t), yk = H.keelY(t);
    const y = fb - (fb - yk) * Math.pow(Math.cos(ph), 1.3); return [hb * Math.pow(Math.sin(ph), 0.78) * lerp(0.9, 1.0, (y - yk) / (fb - yk + 1e-6)), y]; };
  const zOf = t => H.z0 + t * H.loa, tOf = z => (z - H.z0) / H.loa, sz = z => H.sheer(tOf(z)), hz = z => H.halfBeam(tOf(z));
  const MAST_Z = -6.5, CZ0 = 12.6, CZ1 = 16.4, CW = 1.15, DKc = sz(14.5), SOLE = DKc - 0.65;
  mesh(hullGeometry(H), hullMaterial({ top: [0.006, 0.016, 0.05], cove: [0.5, 0.31, 0.06], coves: [[0.14, 0.175]], boot: [0.85, 0.85, 0.83], bootHi: 0.24, bootLo: 0.08, bottom: [0.09, 0.022, 0.026], rough: 0.16 }));
  const dt = teakTex.clone(), db = teakBumpTex.clone(); dt.needsUpdate = db.needsUpdate = true; dt.repeat.set(1 / 0.56, 1 / 4); db.repeat.copy(dt.repeat);
  deckMesh(H, [[-CW, CW, CZ0, CZ1]], std({ map: dt, bumpMap: db, bumpScale: 1.5, roughness: 0.75 }));
  toeRail(H, 0.06, M.varnish, 0.06);
  { // keel & rudder: long keel blended into the canoe body
    const kh = z => H.keelY(tOf(z)) + 0.35, sh = new THREE.Shape();
    sh.moveTo(-12.8, kh(-12.8)); sh.bezierCurveTo(-9, -2.6, -5, -4.0, 0, -4.65); sh.lineTo(6.2, -4.68); sh.bezierCurveTo(8, -4.4, 8.8, -3.2, 9.1, kh(9.1) - 0.3);
    for (let z = 9.1; z >= -12.8; z -= 1.1) sh.lineTo(z, kh(z));
    const kg = new THREE.ExtrudeGeometry(sh, { depth: 0.46, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 2, curveSegments: 16 }); kg.rotateY(-Math.PI / 2); kg.translate(0.23, 0, 0);
    mesh(kg, M.anti);
  }
  const rudderG = new THREE.Group(); rudderG.position.set(0, 0, 9.25); yacht.add(rudderG);
  { const sh = new THREE.Shape(); sh.moveTo(0, -0.4); sh.lineTo(1.5, -0.25); sh.lineTo(1.2, -3.6); sh.lineTo(0, -3.9); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(0.12, 0, 0); mesh(g, M.anti, rudderG); }
  // deckhouses
  const wbM = z => 1.25 - 0.15 * smooth(-1, -4.2, z), dhM = coachroof({ zF: -4.2, zA: 0.8, wb: wbM, wt: z => wbM(z) - 0.1, base: sz, roof: sz(-1.7) + 0.55, rake: 0.22, aftRake: 0.1, camber: 0.05, mat: M.varnish });
  const jGlass = std({ color: 0x0a0f13, roughness: 0.06, metalness: 0.5, emissive: 0x000000 }); jGlass.userData.gk = 0.05;
  for (const sd of [1, -1]) for (let k = 0; k < 6; k++) {
    const s = 0.12 + k * 0.15, b = dhM.cBase(s), t = dhM.cTop(s), x = sd * (lerp(b[0], t[0], 0.5) + 0.01), y = lerp(b[1], t[1], 0.5), z = lerp(b[2], t[2], 0.5);
    const p = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16), M.brass, yacht, false); p.rotation.z = Math.PI / 2; p.position.set(x, y, z);
    const gl = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.035, 16), jGlass, yacht, false); gl.rotation.z = Math.PI / 2; gl.position.set(x + sd * 0.003, y, z);
  }
  const roofM = sz(-1.7) + 0.55;
  for (const z of [-3.2, -0.6]) { box(1.0, 0.28, 0.9, M.varnish, 0, roofM + 0.12, z); const gl = box(0.86, 0.04, 0.76, jGlass, 0, roofM + 0.28, z); for (const sd of [-0.25, 0, 0.25]) rod([sd, roofM + 0.31, z - 0.38], [sd, roofM + 0.31, z + 0.38], 0.012, M.brass); }
  const dhA = coachroof({ zF: 9.8, zA: 12.45, wb: () => 0.95, wt: () => 0.86, base: sz, roof: sz(11) + 0.62, rake: 0.18, camber: 0.04, mat: M.varnish, front: [[-0.6, -0.08, 0.3, 0.8], [0.08, 0.6, 0.3, 0.8]] });
  const compT = canvasTex(128, 112, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a1a10'); gr.addColorStop(1, '#6a4a2c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { const y = h - 12 - k * 24; g.fillStyle = '#8a5a30'; g.fillRect(14 + k * 4, y, w - 28 - k * 8, 7); g.fillStyle = '#1c120a'; g.fillRect(14 + k * 4, y + 7, w - 28 - k * 8, 3); } g.fillStyle = '#b08a3a'; g.fillRect(8, 6, 4, h - 12); g.fillRect(w - 12, 6, 4, h - 12); });
  const jLamp = std({ map: compT, emissiveMap: compT, emissive: 0x000000, roughness: 0.9 }); jLamp.userData.lk = 0.1;
  box(0.6, 0.5, 0.02, jLamp, 0, sz(12.45) + 0.28, 12.46, yacht, false);
  { // companionway: varnished doors folded open, sliding hatch, brass handrails, step
    const yb = sz(12.45), rf = sz(11) + 0.62;
    for (const sd of [1, -1]) box(0.05, 0.56, 0.04, M.varnish, sd * 0.32, yb + 0.29, 12.48); box(0.69, 0.05, 0.04, M.varnish, 0, yb + 0.55, 12.48);
    box(0.72, 0.07, 0.95, M.varnish, 0, rf + 0.04, 12.0); box(0.06, 0.05, 1.3, M.brass, 0.4, rf + 0.01, 11.85); box(0.06, 0.05, 1.3, M.brass, -0.4, rf + 0.01, 11.85);
    for (const sd of [1, -1]) tube([[sd * 0.62, rf + 0.01, 10.0], [sd * 0.62, rf + 0.08, 10.1], [sd * 0.62, rf + 0.08, 12.2], [sd * 0.62, rf + 0.01, 12.3]], 0.018, M.brass);
  }
  for (const z of [-11, -14.2]) { box(0.9, 0.3, 0.9, M.varnish, 0, sz(z) + 0.15, z); const g2 = mesh(new THREE.CylinderGeometry(0.05, 0.62, 0.22, 4), jGlass); g2.rotation.y = Math.PI / 4; g2.position.set(0, sz(z) + 0.41, z); }
  for (const [x, z] of [[1.4, -8.5], [-1.4, -8.5], [1.6, 5], [-1.6, 5], [0, -16]]) {
    box(0.34, 0.16, 0.5, M.varnish, x, sz(z) + 0.08, z + 0.06); rod([x, sz(z) + 0.16, z], [x, sz(z) + 0.42, z], 0.055, M.brass, yacht, true);
    const cw = mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), M.brass); cw.rotation.x = Math.PI / 2 + 0.25; cw.position.set(x, sz(z) + 0.5, z - 0.05);
    const ci = mesh(new THREE.CircleGeometry(0.12, 16), std({ color: 0x8a1e1a, roughness: 0.6 }), yacht, false); ci.position.set(x, sz(z) + 0.5, z - 0.165); ci.rotation.y = Math.PI;
  }
  // coffee grinders, winches, tracks
  for (const z of [3.2, 5.8]) {
    const y0 = sz(z); rod([0, y0, z], [0, y0 + 0.85, z], 0.11, M.metal, yacht, true); box(0.5, 0.08, 0.14, M.metal, 0, y0 + 0.88, z);
    for (const s of [1, -1]) { rod([s * 0.25, y0 + 0.88, z], [s * 0.25, y0 + 0.62, z + s * 0.22], 0.02, M.metal); rod([s * 0.25, y0 + 0.62, z + s * 0.22], [s * 0.38, y0 + 0.62, z + s * 0.22], 0.025, M.leather); }
  }
  for (const sd of [1, -1]) {
    winch(sd * 2.45, sz(9), 9, 2.6, yacht, true); winch(sd * 2.55, sz(6.8), 6.8, 2, yacht, true); winch(sd * 0.55, sz(-5.6), -5.6, 1.6, yacht, true); winch(sd * 2.2, sz(11.3), 11.3, 1.8, yacht, true);
    box(0.06, 0.04, 3.2, M.alu, sd * 2.55, sz(-2) + 0.02, -2); box(0.14, 0.12, 0.2, M.dark, sd * 2.55, sz(-2) + 0.08, -1.6);
    for (const z of [-17.5, 17.8]) box(0.1, 0.07, 0.35, M.brass, sd * (hz(z) - 0.3), sz(z) + 0.04, z);
  }
  { // cockpit
    const Hh = DKc - SOLE;
    teakBox(2 * CW, 0.04, CZ1 - CZ0, 0, SOLE, (CZ0 + CZ1) / 2);
    for (const sd of [1, -1]) { box(0.04, Hh, CZ1 - CZ0, M.varnish, sd * CW, SOLE + Hh / 2, (CZ0 + CZ1) / 2); teakBox(0.45, 0.04, 1.8, sd * (CW - 0.25), SOLE + 0.42, 13.6); box(0.45, 0.4, 1.8, M.varnish, sd * (CW - 0.25), SOLE + 0.2, 13.6); }
    box(2 * CW, Hh, 0.04, M.varnish, 0, SOLE + Hh / 2, CZ1); box(2 * CW, Hh, 0.04, M.varnish, 0, SOLE + Hh / 2, CZ0);
    // low varnished coaming with teak cap, canvas cushions, sole grating, brass cleats and coiled sheets
    const canvasC = std({ color: 0xd9cfb6, roughness: 0.95 }), navy = std({ color: 0x1c2a44, roughness: 0.9 });
    for (const sd of [1, -1]) {
      box(0.05, 0.2, CZ1 - CZ0 + 0.1, M.varnish, sd * (CW + 0.03), DKc + 0.1, (CZ0 + CZ1) / 2); teakBox(0.11, 0.025, CZ1 - CZ0 + 0.14, sd * (CW + 0.03), DKc + 0.21, (CZ0 + CZ1) / 2);
      box(0.43, 0.07, 1.74, canvasC, sd * (CW - 0.25), SOLE + 0.475, 13.6); box(0.44, 0.012, 1.75, navy, sd * (CW - 0.25), SOLE + 0.445, 13.6, yacht, false);
      const bk = box(0.06, 0.34, 1.74, canvasC, sd * (CW - 0.04), SOLE + 0.72, 13.6); bk.rotation.z = -sd * 0.12;
      for (const z of [13.0, 15.9]) { const cl = new THREE.Group(); cl.position.set(sd * (CW + 0.03), DKc + 0.23, z); yacht.add(cl); box(0.04, 0.05, 0.08, M.brass, 0, 0.025, 0, cl, false); box(0.035, 0.025, 0.26, M.brass, 0, 0.06, 0, cl, false); }
      const c = mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 22), std({ color: 0xe8e0cc, roughness: 0.85 })); c.rotation.x = Math.PI / 2; c.position.set(sd * (CW - 0.25), SOLE + 0.53, 14.2);
      const c2 = mesh(new THREE.TorusGeometry(0.11, 0.02, 6, 20), std({ color: 0xe8e0cc, roughness: 0.85 })); c2.rotation.x = Math.PI / 2; c2.position.set(sd * (CW - 0.25), SOLE + 0.55, 14.2);
    }
    for (let k = 0; k < 9; k++) box(0.025, 0.03, 1.5, M.varnish, -0.48 + k * 0.12, SOLE + 0.035, 15.55, yacht, false);
    for (let k = 0; k < 12; k++) box(1.0, 0.03, 0.025, M.varnish, 0, SOLE + 0.04, 14.85 + k * 0.125, yacht, false);
  }
  const wheels = [classicWheel(0, SOLE + 0.9, 15.42, 0.7)];
  rod([0, SOLE + 0.9, 14.85], [0, SOLE + 0.9, 15.42], 0.045, M.brass);
  let compass;
  { // binnacle: varnished pedestal, brass bowl and hood, glass dome, Kelvin spheres
    const bz = 14.85, top = SOLE + 1.06;
    const col = mesh(new THREE.CylinderGeometry(0.13, 0.17, top - SOLE - 0.05, 8), M.varnish); col.position.set(0, SOLE + (top - SOLE - 0.05) / 2, bz);
    mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 8), M.brass).position.set(0, SOLE + 0.02, bz);
    mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.12, 28), M.brass).position.set(0, top, bz);
    const hood = mesh(new THREE.SphereGeometry(0.19, 28, 12, Math.PI, Math.PI, 0, Math.PI / 2), M.brass); hood.position.set(0, top + 0.06, bz);
    hood.material = M.brass; hood.scale.set(1, 0.9, 1);
    const dome = mesh(new THREE.SphereGeometry(0.15, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.15 }), yacht, false); dome.position.set(0, top + 0.06, bz);
    compass = mesh(new THREE.CircleGeometry(0.13, 36), M.compass, yacht, false); compass.rotation.order = 'YXZ'; compass.position.set(0, top + 0.07, bz);
    box(0.012, 0.02, 0.02, std({ color: 0xc03020, roughness: 0.5 }), 0, top + 0.08, bz + 0.135, yacht, false);
    const kelv = [std({ color: 0x8a1e1a, roughness: 0.3, metalness: 0.2 }), std({ color: 0x1f5a30, roughness: 0.3, metalness: 0.2 })];
    for (const sd of [-1, 1]) { rod([sd * 0.17, top - 0.02, bz], [sd * 0.29, top - 0.02, bz], 0.02, M.brass); mesh(new THREE.SphereGeometry(0.085, 20, 14), kelv[sd > 0 ? 1 : 0]).position.set(sd * 0.36, top - 0.02, bz); }
  }
  // analog instruments and ship's clock on the aft deckhouse face
  const dials = [], yb = sz(12.45), dy = yb + 0.36;
  const dW = dialTex((g, b) => { dialFace(g, 'WIND'); g.fillStyle = 'rgba(160,40,30,0.55)'; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 116, -Math.PI / 2 - 1.05, -Math.PI / 2 - 0.35); g.fill(); g.fillStyle = 'rgba(40,120,60,0.55)'; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 116, -Math.PI / 2 + 0.35, -Math.PI / 2 + 1.05); g.fill(); g.fillStyle = '#f2ead6'; g.beginPath(); g.arc(128, 128, 98, 0, 7); g.fill(); dialTicks(g, -Math.PI, Math.PI, 36, 3, k => k % 2 ? '' : ['0', '30', '60', '90', '120', '150', '180', '150', '120', '90', '60', '30', ''][k]); dialNeedle(g, b.awa * D2R, 108, '#202020', 5); });
  const dS = dialTex((g, b) => { dialFace(g, 'KNOTS'); dialTicks(g, -2.4, 2.4, 32, 4, k => String(k * 2)); dialNeedle(g, -2.4 + 4.8 * Math.min(16, Math.max(0, b.u) * 1.94384) / 16, 104, '#202020', 5); });
  const dD = dialTex((g, b) => { dialFace(g, 'FATHOMS'); dialTicks(g, -2.4, 2.4, 20, 4, k => String(k * 5)); const f = -depthAt(b.x, b.z, true) / 1.8288; dialNeedle(g, -2.4 + 4.8 * Math.min(25, f) / 25, 104, '#202020', 5); });
  const dC = dialTex((g) => { dialFace(g, ''); dialTicks(g, 0, Math.PI * 2, 60, 5, k => k ? (k > 12 ? '' : ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][k % 12]) : 'XII'); const h = ((hours % 12) + 12) % 12, m = (hours * 60) % 60; dialNeedle(g, h / 12 * Math.PI * 2, 62, '#1a1a1a', 7); dialNeedle(g, m / 60 * Math.PI * 2, 98, '#1a1a1a', 4); });
  const faces = [];
  for (const [x, D] of [[-0.73, dC], [-0.48, dW], [0.48, dS], [0.73, dD]]) { faces.push(brassDial(V(x, dy, 12.47), V(0, 0, 1), 0.11, D)); dials.push(D); }
  // flagstaff with ensign, lifebuoy, name on the counter
  rod([0.25, H.sheer(1) + 0.02, zOf(1) - 0.45], [0.25, H.sheer(1) + 1.6, zOf(1) - 0.2], 0.025, M.varnish);
  const flag = makeFlag(V(0.25, H.sheer(1) + 1.58, zOf(1) - 0.2), 1.1, 0.66, (g, w, h) => { g.fillStyle = '#9e1f1c'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d3d73'; g.fillRect(0, 0, w * 0.45, h * 0.5); g.fillStyle = '#f2f2ee'; g.fillRect(w * 0.19, 0, w * 0.07, h * 0.5); g.fillRect(0, h * 0.21, w * 0.45, h * 0.08); });
  { const lbT = canvasTex(256, 32, (g, w, h) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f0ece2' : '#c2362b'; g.fillRect(k * w / 8, 0, w / 8, h); } });
    for (const sd of [1, -1]) { const lb = mesh(new THREE.TorusGeometry(0.3, 0.07, 10, 32), std({ map: lbT, roughness: 0.7 })); lb.position.set(sd * 1.2, sz(16.9) + 0.33, 16.9); lb.rotation.y = sd * 0.3; box(0.08, 0.3, 0.06, M.varnish, sd * 1.2, sz(16.9) + 0.12, 16.85); } }
  for (const sd of [1, -1]) { const nm = textPlate('ARIADNE', 1.4, 0.32, '#d0a64e'); const t = 0.86, pp = H.pt(t, 0.9); nm.position.set(sd * (pp[0] + 0.05), pp[1] - 0.05, zOf(t)); nm.rotation.y = sd * Math.PI / 2; yacht.add(nm); }
  let tI = -1;
  const inst = (b, t) => { if (t - tI < 0.25 && t >= tI) return; tI = t; if (opt.view !== 'helm') return; for (const D of dials) { D.draw(D.g, b); D.t.needsUpdate = true; } };
  for (const sd of [1, -1]) { box(0.09, 0.08, 0.5, M.brass, sd * (hz(15.8) - 0.35), sz(15.8) + 0.04, 15.8); }
  box(0.16, 0.12, 0.7, M.metal, 0, H.sheer(0) + 0.06, H.z0 + 0.2);
  const deckC = sz(12.2);
  const rig = buildRig({ scale: 2.2, mastZ: MAST_Z, mastR: 0.34, base: sz(MAST_Z), top: 50.5, hounds: 44.5, boomY: sz(MAST_Z) + 2.6, boomLen: 21, boomR: 0.3, mainHead: 49.6, headChord: 0.6, roach: 0.16,
    tack: [0, H.sheer(0) + 0.15, H.z0 + 0.25], jibFoot: 14.5, jibClewY: -0.55,
    spreaders: [{ y: 13.5, half: 2.9, sweep: 0 }, { y: 23, half: 2.45, sweep: 0 }, { y: 32, half: 1.95, sweep: 0 }, { y: 40, half: 1.35, sweep: 0 }],
    chain: [hz(-6.2) - 0.18, sz(-6.2) + 0.05, -6.2], backstay: { end: [0, H.sheer(1) + 0.1, zOf(1) - 0.2] },
    runners: { tight: [hz(11) - 0.25, sz(11) + 0.05, 11], slack: [hz(-4.5) - 0.25, sz(-4.5) + 0.05, -4.5] },
    car: { y: deckC + 0.03, z: 12.2, half: 2.0 }, sheetZ: 12.2 - MAST_Z, jibLead: [2.55, sz(-1.6) + 0.12, -1.6], jibWinch: [2.45, sz(9) + 0.3, 9],
    mainMat: std({ map: sailTex({ base: '#efe7d4', seam: 'rgba(150,128,95,0.5)', battens: [0.25, 0.5, 0.75], reefs: [0.1], text: 'J  10', textCol: 'rgba(30,40,70,0.8)', seams: 22, seed: 6 }), roughness: 0.85, side: THREE.DoubleSide }),
    jibMat: std({ map: sailTex({ base: '#efe7d4', seam: 'rgba(150,128,95,0.5)', seams: 20, seed: 7 }), roughness: 0.85, side: THREE.DoubleSide }) });
  navLights([0.35, H.sheer(0.03) + 0.35, zOf(0.03)], [0, H.sheer(1) + 0.35, zOf(1) - 0.2], [0, 50.8, MAST_Z]);
  return { rig, wheels, compass, rudders: [rudderG], flag, inst, glow: [jGlass], lamps: [jLamp, ...faces], helmEye: V(0, SOLE + 1.85, 16.35), cam: { dist: 95, h: 14 }, sternZ: 13.5, halfLen: 12.5, halfBeam: 3.0, wakeW: 2.4, shadow: 46, mastH: 50 };
};

// ---------- boat 3: aluminium expedition yacht, 45 ft, hard chine, centreboard, deck saloon
BUILDERS.garcia = () => {
  const levers = [], engTex = [];
  const H = { z0: -6.95, loa: 13.9, chine: true,
    sheer: t => 1.62 + 0.48 * Math.pow(1 - t, 2),
    halfBeam: t => t < 0.6 ? 2.25 * Math.pow(Math.sin(t / 0.6 * Math.PI / 2), 0.72) : 2.25 - 0.22 * ((t - 0.6) / 0.4) ** 2,
    keelY: t => t < 0.32 ? -0.32 - 0.43 * Math.sin(t / 0.32 * Math.PI / 2) : -0.75 + 0.84 * Math.pow((t - 0.32) / 0.68, 1.5) };
  const xc = t => H.halfBeam(t) * lerp(0.5, 0.92, smooth(0, 0.55, t)), yc = t => lerp(0.95, 0.06, smooth(0, 0.55, t));
  H.bottom = (t, s) => [lerp(0, xc(t), s), lerp(H.keelY(t), yc(t), s) - 0.07 * Math.sin(Math.PI * s) * smooth(0.1, 0.5, t)];
  H.top = (t, s) => [lerp(xc(t), H.halfBeam(t), s) + 0.03 * Math.sin(Math.PI * s), lerp(yc(t), H.sheer(t), s)];
  const zOf = t => H.z0 + t * H.loa, tOf = z => (z - H.z0) / H.loa, sz = z => H.sheer(tOf(z)), hz = z => H.halfBeam(tOf(z));
  const MAST_Z = -2.4, CZ0 = 2.75, CZ1 = 6.25, CW = 1.45, DK = sz(4.5), SOLE = DK - 0.55;
  mesh(hullGeometry(H), hullMaterial({ top: [0.56, 0.58, 0.61], bottom: [0.012, 0.012, 0.014], bootLo: 0.1, rough: 0.36, metal: 0.78, alu: true }));
  const glowGlass = std({ color: 0x0c1218, roughness: 0.05, metalness: 0.45, emissive: 0x000000 }), frameAlu = std({ color: 0x5d6166, roughness: 0.4, metalness: 0.7 }), aftGlass = std({ color: 0x2a3a48, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.4, emissive: 0x000000 }); aftGlass.userData.gk = 0.012;
  const dm = std({ map: deckTex, color: 0xc4c8ca, roughness: 0.85 });
  deckMesh(H, [[-CW, CW, CZ0, CZ1]], dm);
  toeRail(H, 0.03, M.alu, 0.03);
  for (const s of [1, -1]) { const pts = []; for (let i = 1; i <= 40; i++) { const t = 0.01 + i / 40 * 0.99, sp = H.top(t, 0.93); pts.push([s * (sp[0] + 0.035), sp[1], zOf(t)]); } tube(pts, 0.04, M.alu, yacht, true); }
  for (const sd of [1, -1]) for (const [z, y, w, h] of [[-4.2, 1.42, 0.36, 0.17], [-3.55, 1.4, 0.36, 0.17], [-2.6, 1.36, 0.5, 0.18], [0.1, 1.25, 1.7, 0.22], [1.55, 1.22, 0.55, 0.2]]) {
    const t = tOf(z), s2 = (y - yc(t)) / (H.sheer(t) - yc(t)), p = H.top(t, s2), fl = Math.atan2(H.halfBeam(t) - xc(t), H.sheer(t) - yc(t)), dzb = (H.halfBeam(tOf(z + 0.3)) - H.halfBeam(tOf(z - 0.3))) / 0.6;
    portlight(V(sd * (p[0] + 0.006), y, z), V(sd * Math.cos(fl), -Math.sin(fl), -sd * dzb * 0.9).normalize(), w, h, glowGlass, frameAlu);
  }
  { const nm = textPlate('POLARIS', 1.3, 0.32, '#1c2430'); nm.position.set(0, 1.15, zOf(1) + 0.012); yacht.add(nm); const hp = textPlate('POLARIS', 0.9, 0.22, '#1c2430'); for (const sd of [1, -1]) { const t = tOf(-5.6), q = hp.clone(); const pp = H.top(t, 0.75); q.position.set(sd * (pp[0] + 0.015), pp[1], -5.6); q.rotation.y = sd * Math.PI / 2; q.rotation.x = 0; yacht.add(q); } }
  { // skeg, centreboard, twin rudders
    box(0.32, 0.6, 3.2, M.antiB, 0, -0.95, 0); const cb = box(0.06, 1.9, 0.9, M.antiB, 0, -2.0, 0.4); cb.rotation.x = 0.25;
  }
  const rudders = [];
  for (const sd of [1, -1]) { const r = new THREE.Group(); r.position.set(sd * 0.95, 0, 6.05); yacht.add(r); box(0.07, 1.15, 0.55, M.antiB, 0, -0.55, 0.14, r); rudders.push(r); }
  // deck saloon (doghouse) with hard top
  const wbD = z => 1.36 + 0.22 * smooth(-1.65, 0.6, z), wtD = z => wbD(z) - 0.15, ROOF = sz(0.5) + 1.02;
  const D = coachroof({ zF: -1.65, zA: CZ0, wb: wbD, wt: wtD, base: sz, roof: ROOF, rake: 0.75, camber: 0.06, mat: std({ color: 0xe9ebec, roughness: 0.35 }), openAft: true, winMat: glowGlass,
    windows: [[0.05, 0.95, 0.36, 0.36, 0.86]], front: [[-0.92, -0.05, 0.18, 0.9], [0.05, 0.92, 0.18, 0.9]] });
  {
    const yA = sz(CZ0) - 0.01, wA = wbD(CZ0), tA = wtD(CZ0), af = new THREE.Shape();
    af.moveTo(-CW, SOLE); af.lineTo(CW, SOLE); af.lineTo(CW, yA); af.lineTo(wA, yA);
    for (let c = 0; c <= 10; c++) { const x = lerp(tA, -tA, c / 10); af.lineTo(x, ROOF + D.camb(x, tA)); }
    af.lineTo(-wA, yA); af.lineTo(-CW, yA); af.closePath();
    const hp = new THREE.Path(); hp.moveTo(-0.38, SOLE + 0.1); hp.lineTo(-0.38, ROOF - 0.12); hp.lineTo(0.38, ROOF - 0.12); hp.lineTo(0.38, SOLE + 0.1); hp.closePath(); af.holes.push(hp);
    const ag = new THREE.ShapeGeometry(af); ag.translate(0, 0, CZ0); mesh(ag, std({ color: 0xe9ebec, roughness: 0.35 }));
    box(2 * wA - 0.3, ROOF - SOLE, 2.2, std({ color: 0xb59a7c, roughness: 0.8, side: THREE.BackSide }), 0, (ROOF + SOLE) / 2, CZ0 - 1.12, yacht, false);
    box(1.6, 0.04, 0.5, std({ color: 0x8a7a68, roughness: 0.9 }), 0, yA + 0.35, CZ0 - 1.5, yacht, false);
    box(0.4, ROOF - SOLE - 0.3, 0.03, std({ color: 0x223040, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.45 }), 0.2, (ROOF + SOLE) / 2 - 0.06, CZ0 + 0.05, yacht, false);
    for (const sd of [1, -1]) box(0.55, ROOF - yA - 0.3, 0.02, aftGlass, sd * (wA - 0.5), (ROOF + yA) / 2 + 0.02, CZ0 + 0.012, yacht, false);
    box(2 * wtD(CZ0) + 0.1, 0.06, 0.85, std({ color: 0xe9ebec, roughness: 0.35 }), 0, ROOF + 0.02, CZ0 + 0.4);
    for (const sd of [1, -1]) { rod([sd * (wtD(CZ0) - 0.05), ROOF, CZ0 + 0.78], [sd * 1.45, DK + 0.38, CZ0 + 0.78], 0.03, M.metal, yacht, true); tube([[sd * (wtD(0) - 0.12), ROOF + 0.1, -1.0], [sd * (wtD(1) - 0.12), ROOF + 0.1, 1.0], [sd * (wtD(2.6) - 0.12), ROOF + 0.1, 2.6]], 0.02, M.metal); }
    box(0.5, 0.05, 0.5, M.alu, 0, ROOF + 0.07, 0.3); box(0.46, 0.02, 0.46, M.glass, 0, ROOF + 0.1, 0.3);
    // window mullions, dorade vents, flexible solar on the roof
    for (const sd of [1, -1]) for (const sm of [0.05, 0.27, 0.5, 0.72, 0.95]) { const b = D.cBase(sm), t = D.cTop(sm); rod([sd * (lerp(b[0], t[0], 0.35) + 0.012), lerp(b[1], t[1], 0.35), lerp(b[2], t[2], 0.35)], [sd * (lerp(b[0], t[0], 0.87) + 0.012), lerp(b[1], t[1], 0.87), lerp(b[2], t[2], 0.87)], 0.022, frameAlu); }
    { const b = D.cBase(0), t = D.cTop(0); for (const u of [-0.94, -0.5, 0, 0.5, 0.94]) rod([u * lerp(b[0], t[0], 0.16), lerp(b[1], ROOF, 0.16), lerp(b[2], t[2], 0.16) - 0.012], [u * lerp(b[0], t[0], 0.92), lerp(b[1], ROOF, 0.92), lerp(b[2], t[2], 0.92) - 0.012], 0.024, frameAlu); }
    for (const sd of [1, -1]) { const x = sd * (wtD(-0.9) - 0.2), y = D.roofY(x, -0.9); rod([x, y, -0.9], [x, y + 0.2, -0.9], 0.06, M.gel, yacht, true); const cw = mesh(new THREE.SphereGeometry(0.11, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), M.gel); cw.rotation.x = Math.PI / 2 + 0.3; cw.position.set(x, y + 0.27, -0.95); const ci = mesh(new THREE.CircleGeometry(0.085, 14), M.dark, yacht, false); ci.position.set(x, y + 0.27, -1.035); ci.rotation.y = Math.PI; }
    for (const x of [-0.45, 0.45]) box(0.62, 0.012, 1.05, M.solar, x, D.roofY(x, 1.3) + 0.01, 1.3, yacht, false);
  }
  // cockpit, coamings, twin wheels
  {
    const Hh = DK - SOLE;
    teakBox(1.2, 0.035, CZ1 - CZ0, 0, SOLE, (CZ0 + CZ1) / 2); teakBox(2 * CW, 0.035, CZ1 - 5.0, 0, SOLE + 0.001, (5.0 + CZ1) / 2);
    for (const sd of [1, -1]) {
      box(CW - 0.6, Hh - 0.1, 2.25, M.gel, sd * (0.6 + CW) / 2, SOLE + (Hh - 0.1) / 2, CZ0 + 1.125); teakBox(CW - 0.58, 0.03, 2.25, sd * (0.6 + CW) / 2, DK - 0.085, CZ0 + 1.125);
      box(0.03, Hh, CZ1 - CZ0, M.gel, sd * CW, SOLE + Hh / 2, (CZ0 + CZ1) / 2);
      box(0.06, 0.36, 2.7, M.gel, sd * 1.53, DK + 0.18, 4.1); teakBox(0.12, 0.03, 2.7, sd * 1.53, DK + 0.375, 4.1);
      winch(sd * 1.5, DK + 0.39, 4.15, 1.15); winch(sd * 1.5, DK + 0.39, 3.25, 0.95);
      box(0.05, 0.03, 1.4, M.alu, sd * 1.78, sz(0.4) + 0.015, 0.4);
    }
    box(2 * CW, Hh, 0.03, M.gel, 0, SOLE + Hh / 2, CZ1);
  }
  {
    const cush = std({ color: 0x7d858c, roughness: 0.95 });
    for (const sd of [1, -1]) { box(CW - 0.66, 0.08, 2.15, cush, sd * (0.6 + CW) / 2, DK - 0.03, CZ0 + 1.125); const bk = box(0.08, 0.3, 2.15, cush, sd * (CW - 0.06), DK + 0.12, CZ0 + 1.125); bk.rotation.z = -sd * 0.18; }
    rod([0, SOLE, 3.9], [0, SOLE + 0.68, 3.9], 0.05, M.metal, yacht, true); teakBox(0.42, 0.04, 1.1, 0, SOLE + 0.7, 3.9);
    for (const sd of [1, -1]) teakBox(0.16, 0.025, 1.1, sd * 0.3, SOLE + 0.62, 3.9).rotation.z = sd * 1.2;
    // jerry cans lashed to the stanchions
    const jc = [std({ color: 0xb8312a, roughness: 0.6 }), std({ color: 0xd9a21b, roughness: 0.6 }), std({ color: 0x2f6b3a, roughness: 0.6 })];
    for (const sd of [1, -1]) [-1.0, -0.6, 0.6].forEach((z, i) => { const t = tOf(z), x = sd * (H.halfBeam(t) - 0.2); const c = box(0.13, 0.38, 0.27, jc[(i + (sd > 0 ? 0 : 1)) % 3], x, H.sheer(t) + 0.2, z); c.rotation.y = 0.04 * sd; box(0.14, 0.03, 0.28, M.dark, x, H.sheer(t) + 0.3, z, yacht, false); });
    // coiled lines by the winches
    for (const sd of [1, -1]) { const c = mesh(new THREE.TorusGeometry(0.12, 0.018, 6, 20), M.ropeR); c.rotation.x = Math.PI / 2; c.position.set(sd * 1.38, DK + 0.06, 3.6); }
  }
  const wheels = [wheel(1.0, SOLE + 0.82, 5.78, 0.46), wheel(-1.0, SOLE + 0.82, 5.78, 0.46)];
  const compass = binnacle(1.0, SOLE, 5.55, SOLE + 0.95, true); binnacle(-1.0, SOLE, 5.55, SOLE + 0.95, false);
  for (const sd of [1, -1]) rod([sd * 1.0, SOLE + 0.82, 5.55], [sd * 1.0, SOLE + 0.82, 5.78], 0.025, M.metal);
  // ---- helm station: pedestal guards, chartplotters, autopilot, throttle, instrument pod, rope work
  const screens = [];
  const housing = std({ color: 0x15181b, roughness: 0.45 }), knob = std({ color: 0x0d0d0d, roughness: 0.35 });
  for (const sd of [1, -1]) {
    const x = sd * 1.0, gz = 5.3, gy = SOLE + 1.08;
    for (const dx of [-0.17, 0.17]) { tube([[x + dx, SOLE, 5.62], [x + dx, SOLE + 0.5, 5.42], [x + dx, gy - 0.05, gz]], 0.017, M.metal); }
    rod([x - 0.17, gy - 0.05, gz], [x + 0.17, gy - 0.05, gz], 0.017, M.metal); rod([x - 0.17, SOLE + 0.5, 5.42], [x + 0.17, SOLE + 0.5, 5.42], 0.014, M.metal);
    const pod = new THREE.Group(); pod.position.set(x, gy + 0.1, gz + 0.02); pod.rotation.x = -0.62; yacht.add(pod);
    box(0.34, 0.235, 0.06, housing, 0, 0, -0.03, pod); box(0.07, 0.1, 0.07, housing, 0, -0.14, -0.03, pod, false);
    const mfd = screenMesh(0.3, 0.2, 384, 256, pod); mfd.m.position.z = 0.0015; screens.push(['plot', mfd]);
    for (let k = 0; k < 4; k++) box(0.022, 0.012, 0.01, knob, -0.1 + k * 0.066, -0.108, 0.004, pod, false);
    // autopilot head beside the plotter
    const ap = new THREE.Group(); ap.position.set(x - sd * 0.27, gy + 0.02, gz + 0.05); ap.rotation.x = -0.6; ap.rotation.y = sd * 0.35; yacht.add(ap);
    box(0.13, 0.15, 0.04, housing, 0, 0, -0.02, ap); const apS = screenMesh(0.11, 0.08, 160, 116, ap); apS.m.position.set(0, 0.024, 0.0012); screens.push(['pilot', apS]);
    for (let k = 0; k < 4; k++) { const bt = box(0.022, 0.016, 0.01, k === 1 ? std({ color: 0xa83228, roughness: 0.5 }) : knob, -0.042 + k * 0.028, -0.048, 0.003, ap, false); }
    rod([x - sd * 0.17, gy - 0.05, gz], [x - sd * 0.27, gy - 0.05, gz + 0.04], 0.012, M.metal);
    // throttle / gear lever on the outboard face of the pedestal
    const th = new THREE.Group(); th.position.set(x + sd * 0.085, SOLE + 0.62, 5.55); yacht.add(th);
    box(0.03, 0.16, 0.12, M.metal, 0, 0, 0, th); const lv = new THREE.Group(); lv.position.x = sd * 0.02; lv.rotation.x = -0.35; th.add(lv); levers.push(lv);
    rod([0, 0, 0], [sd * 0.05, 0.16, 0], 0.009, M.metal, lv); mesh(new THREE.SphereGeometry(0.022, 12, 8), knob, lv).position.set(sd * 0.05, 0.17, 0);
    // engine panel low on the coaming beside the wheel
    const ep = engineTex(); engTex.push(ep);
    const epm = mesh(new THREE.PlaneGeometry(0.22, 0.165), std({ map: ep, roughness: 0.3 }), yacht, false); epm.position.set(sd * (CW - 0.02), SOLE + 0.34, 5.35); epm.rotation.y = -sd * Math.PI / 2;
  }
  { // instrument pod hung from the hard-top's aft edge
    const zP = CZ0 + 0.79, yP = ROOF - 0.12;
    box(1.32, 0.03, 0.06, M.alu, 0, ROOF - 0.005, zP - 0.02);
    box(1.3, 0.22, 0.05, housing, 0, yP, zP);
    ['wind', 'spd', 'dpt', 'hdg'].forEach((k, n) => { const S2 = screenMesh(0.27, 0.18, 216, 144); S2.m.position.set(-0.48 + n * 0.32, yP, zP + 0.026); screens.push([k, S2]); });
  }
  { // rope work: halyards and reef lines led aft along the doghouse to clutches and winches
    const cols = [0xb8312a, 0x23466e, 0xe6e2d6, 0x2f6b3a, 0xd9a21b];
    for (const sd of [1, -1]) {
      for (let k = 0; k < 3; k++) {
        const col = std({ color: cols[(k + (sd > 0 ? 0 : 2)) % 5], roughness: 0.85 }), dx = 0.05 * k;
        const z0 = -1.9, xs = sd * (wbD(-1.6) + 0.07 + dx), xa = sd * (wbD(CZ0) + 0.07 + dx);
        tube([[sd * (0.12 + dx * 0.5), sz(MAST_Z) + 0.06, MAST_Z + 0.15], [xs, sz(z0) + 0.04, z0], [xa, sz(CZ0 - 0.2) + 0.04, CZ0 - 0.2], [sd * (1.5 - 0.04 + dx * 0.4), DK + 0.41, 2.7], [sd * (1.48 + dx * 0.2), DK + 0.41, 3.1]], 0.007, col);
        box(0.035, 0.035, 0.12, housing, sd * (1.48 + dx * 0.4), DK + 0.41, 2.92);
        box(0.012, 0.012, 0.07, col, sd * (1.48 + dx * 0.4), DK + 0.437, 2.96, yacht, false);
      }
      for (const [z, sc] of [[4.15, 1.15], [3.25, 0.95]]) { const hb = new THREE.Group(); hb.position.set(sd * 1.5, DK + 0.39 + 0.2 * sc, z); hb.rotation.y = sd * 0.8 + z; yacht.add(hb); rod([0, 0, 0], [0.22, 0, 0], 0.01, M.metal, hb); rod([0.22, 0, 0], [0.22, 0.09, 0], 0.012, knob, hb); }
      // rope bags on the cockpit side of the doghouse with coils inside
      const bag = std({ color: 0x59636d, roughness: 0.95, side: THREE.DoubleSide });
      const bg = box(0.42, 0.24, 0.05, bag, sd * 1.0, DK + 0.42, CZ0 + 0.03);
      for (let k = 0; k < 2; k++) { const c = mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 16), std({ color: cols[(k * 2 + (sd > 0 ? 1 : 3)) % 5], roughness: 0.85 })); c.position.set(sd * (0.9 + k * 0.17), DK + 0.53, CZ0 + 0.06); c.rotation.x = 1.2; }
    }
  }
  { // saloon seen through the companion door
    const wA2 = wbD(CZ0) - 0.2, cream = std({ color: 0xe5ddcc, roughness: 0.85 }), wood = teakMat(2, 1);
    teakBox(2 * wA2, 0.03, 2.1, 0, SOLE + 0.03, CZ0 - 1.12);
    box(2 * wA2, 0.02, 2.1, cream, 0, ROOF - 0.08, CZ0 - 1.12, yacht, false);
    box(0.4, 0.42, 1.7, std({ color: 0x9a7a58, roughness: 0.7 }), -(wA2 - 0.2), SOLE + 0.24, CZ0 - 1.2);
    box(0.42, 0.1, 1.7, std({ color: 0x55606b, roughness: 0.95 }), -(wA2 - 0.21), SOLE + 0.5, CZ0 - 1.2);
    box(0.1, 0.4, 1.7, std({ color: 0x55606b, roughness: 0.95 }), -(wA2 - 0.03), SOLE + 0.72, CZ0 - 1.2);
    teakBox(0.7, 0.04, 1.0, -(wA2 - 0.78), SOLE + 0.72, CZ0 - 1.25); rod([-(wA2 - 0.78), SOLE + 0.03, CZ0 - 1.25], [-(wA2 - 0.78), SOLE + 0.7, CZ0 - 1.25], 0.04, M.metal, yacht, false);
    box(0.6, 0.85, 0.5, std({ color: 0x9a7a58, roughness: 0.7 }), wA2 - 0.3, SOLE + 0.45, CZ0 - 0.45);
    teakBox(0.62, 0.03, 0.52, wA2 - 0.3, SOLE + 0.88, CZ0 - 0.45);
    const lamp = std({ color: 0xf4efe2, emissive: 0x000000, roughness: 0.4 }); for (const z of [CZ0 - 0.6, CZ0 - 1.6]) { const l = mesh(new THREE.CircleGeometry(0.06, 16), lamp, yacht, false); l.rotation.x = Math.PI / 2; l.position.set(0, ROOF - 0.095, z); }
    var saloonLamp = lamp; var saloonLight = new THREE.PointLight(0xffd2a0, 0, 3.4, 2); saloonLight.position.set(0, ROOF - 0.3, CZ0 - 1.0); if (!LOWQ) yacht.add(saloonLight);
  }
  const inst = screenInst(screens);
  // stern: swim platform, ladder, arch with solar panels and wind generator
  box(1.7, 0.05, 0.55, teakMat(3, 1), 0, 0.5, zOf(1) + 0.27);
  for (const sd of [1, -1]) rod([sd * 0.2, 0.52, zOf(1) + 0.5], [sd * 0.2, -0.6, zOf(1) + 0.52], 0.015, M.metal);
  for (const y of [0.1, -0.25]) rod([-0.2, y, zOf(1) + 0.51], [0.2, y, zOf(1) + 0.51], 0.014, M.metal);
  const AZ = 6.5, ay = sz(AZ);
  for (const sd of [1, -1]) tube([[sd * 1.85, ay, AZ - 0.05], [sd * 1.8, ay + 1.4, AZ + 0.05], [sd * 1.45, ay + 2.15, AZ + 0.12], [0, ay + 2.22, AZ + 0.14]], 0.035, M.metal, yacht, true);
  for (const sd of [1, -1]) rod([sd * 1.8, ay + 1.3, AZ], [sd * 1.5, DK + 0.38, 4.6], 0.025, M.metal);
  for (const x of [-0.75, 0.75]) { box(1.4, 0.04, 1.05, M.solar, x, ay + 2.26, AZ + 0.35); box(1.45, 0.03, 1.1, M.alu, x, ay + 2.235, AZ + 0.35); }
  rod([1.55, ay + 2.2, AZ + 0.1], [1.55, ay + 3.3, AZ + 0.1], 0.03, M.metal, yacht, true);
  const nac = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.32, 12), M.gel); nac.rotation.x = Math.PI / 2; nac.position.set(1.55, ay + 3.35, AZ + 0.12);
  const spin = new THREE.Group(); spin.position.set(1.55, ay + 3.35, AZ - 0.07); yacht.add(spin);
  for (let k = 0; k < 3; k++) { const bl = box(0.06, 0.6, 0.01, M.gel, 0, 0.3, 0, spin, false); bl.geometry.translate(0, 0, 0); const g = new THREE.Group(); g.rotation.z = k * 2.094; spin.add(g); spin.remove(bl); g.add(bl); }
  const raft = mesh(new THREE.CapsuleGeometry(0.22, 0.5, 4, 10), M.gel); raft.rotation.z = Math.PI / 2; raft.position.set(-1.2, ay + 1.0, AZ + 0.15);
  // antennas, satcom dome, GPS
  rod([-1.6, ay + 2.2, AZ + 0.1], [-1.6, ay + 3.9, AZ + 0.1], 0.012, M.gel); rod([-1.35, ay + 2.2, AZ + 0.12], [-1.35, ay + 3.3, AZ + 0.12], 0.01, M.dark);
  rod([0, ay + 2.26, AZ + 0.14], [0, ay + 2.5, AZ + 0.14], 0.03, M.metal); const sat = mesh(new THREE.SphereGeometry(0.16, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.gel); sat.position.set(0, ay + 2.5, AZ + 0.14); box(0.33, 0.04, 0.33, M.gel, 0, ay + 2.5, AZ + 0.14);
  // outboard on the pushpit, dan buoy and horseshoe buoy, ensign
  { const ob = new THREE.Group(); ob.position.set(-1.55, H.sheer(0.93) + 0.55, zOf(0.93)); yacht.add(ob); box(0.08, 0.12, 0.2, M.metal, 0.12, 0.05, 0, ob); box(0.26, 0.3, 0.38, std({ color: 0x5c6066, roughness: 0.45 }), 0, 0.05, 0, ob); box(0.08, 0.55, 0.14, M.dark, 0, -0.35, 0, ob); box(0.12, 0.06, 0.2, M.dark, 0, -0.62, 0.02, ob); }
  rod([1.75, H.sheer(0.96), zOf(0.96) - 0.1], [1.75, H.sheer(0.96) + 2.1, zOf(0.96) - 0.1], 0.02, M.orange); { const fb = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 12), M.orange); fb.position.set(1.75, H.sheer(0.96) + 0.75, zOf(0.96) - 0.1); }
  const hs = mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 20, Math.PI * 1.6), M.gel); hs.position.set(1.62, H.sheer(0.92) + 0.55, zOf(0.92)); hs.rotation.y = Math.PI / 2; hs.rotation.x = Math.PI / 2 * 0; hs.rotation.z = -Math.PI * 0.8;
  rod([-1.0, H.sheer(1) + 0.75, zOf(1) - 0.08], [-1.15, H.sheer(1) + 1.9, zOf(1) + 0.1], 0.015, M.varnish);
  const flag = makeFlag(V(-1.15, H.sheer(1) + 1.88, zOf(1) + 0.1), 0.75, 0.45, (g, w, h) => { g.fillStyle = '#1d3d73'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2ee'; g.fillRect(0, h * 0.4, w, h * 0.2); g.fillRect(w * 0.3, 0, w * 0.13, h); });
  // foredeck: bow platform, anchor, windlass, dinghy, hatches
  {
    const sb = H.sheer(0); box(0.6, 0.08, 0.95, M.alu, 0, sb + 0.04, H.z0 - 0.32); for (const x of [-0.17, 0.17]) { box(0.1, 0.16, 0.5, M.alu, x, sb + 0.1, H.z0 - 0.55); const rl = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), M.dark); rl.rotation.z = Math.PI / 2; rl.position.set(x, sb + 0.1, H.z0 - 0.75); }
    for (const [x, s2] of [[-0.17, 1], [0.17, 0.8]]) { rod([x, sb + 0.08, H.z0 - 0.78], [x, sb - 0.5 * s2, H.z0 - 0.9], 0.03 * s2, M.metal, yacht, true); const fl = mesh(new THREE.ConeGeometry(0.26 * s2, 0.46 * s2, 4), M.metal); fl.position.set(x, sb - 0.72 * s2, H.z0 - 0.88); fl.rotation.x = Math.PI; fl.scale.set(1, 1, 0.3); const rb = mesh(new THREE.TorusGeometry(0.1 * s2, 0.02, 6, 12, Math.PI), M.metal); rb.position.set(x, sb - 0.82 * s2, H.z0 - 0.88); rb.rotation.z = Math.PI; }
    for (const x of [-0.17, 0.17]) rod([x, sb + 0.12, H.z0 - 0.4], [x * 0.3, sz(-6.1) + 0.2, -6.1], 0.02, M.dark);
    box(0.32, 0.22, 0.32, M.alu, 0, sz(-6.1) + 0.11, -6.1); mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 16), M.alu).position.set(0, sb + 0.15, H.z0 - 0.45);
    for (const z of [-5.95, -0.9]) { box(0.55, 0.05, 0.55, M.alu, 0, sz(z) + 0.025, z); box(0.5, 0.02, 0.5, M.glass, 0, sz(z) + 0.055, z); }
    const dg = new THREE.Group(); dg.position.set(0, sz(-4.2) + 0.28, -4.2); yacht.add(dg);
    for (const sd of [1, -1]) { const t1 = mesh(new THREE.CapsuleGeometry(0.2, 2.2, 6, 12), M.rubber, dg); t1.rotation.x = Math.PI / 2; t1.position.set(sd * 0.55, 0, 0.1); }
    const bowc = mesh(new THREE.SphereGeometry(0.42, 16, 8), M.rubber, dg); bowc.scale.set(1.4, 0.48, 0.9); bowc.position.set(0, 0, -1.2);
    box(1.1, 0.05, 2.2, M.rubber, 0, 0.18, 0.1, dg);
    for (const sd of [1, -1]) rod([sd * 0.6, -0.25, -0.5], [sd * 0.8, -0.28, -0.5], 0.012, M.wire, dg);
  }
  guardrails(H, { h: 0.76, inset: 0.07, s: 1.1, st: [0.17, 0.27, 0.37, 0.47, 0.57, 0.67, 0.77], lines: [1, 0.5], pulpit: [0.012, 0.1], pulpitGap: 0.2, push: [0.85, 0.95], pushGap: 0.45 });
  const rig = buildRig({ scale: 1.25, mastZ: MAST_Z, mastR: 0.13, base: sz(MAST_Z), top: 21.5, hounds: 21.0, boomY: sz(MAST_Z) + 2.45, boomLen: 5.7, boomR: 0.1, mainHead: 21.0, headChord: 0.4, roach: 0.18,
    tack: [0, H.sheer(0) + 0.22, H.z0 - 0.55], jibFoot: 7.6, jibClewY: -0.3,
    spreaders: [{ y: 8.6, half: 1.45, sweep: 0.28 }, { y: 15.2, half: 1.0, sweep: 0.18 }],
    chain: [hz(-2.0) - 0.12, sz(-2.0) + 0.03, -2.0], backstay: { split: [0, 10.5, 5.6], end: [1.3, sz(6.8) + 0.05, 6.8] },
    inner: { from: [0, sz(-5.3) + 0.15, -5.3], to: 16.4 }, stack: 0x1f2f4a, lazyY: 13.2, radar: 7.3,
    car: { y: ROOF + 0.06, z: 2.2, half: 0.9 }, sheetZ: 2.2 - MAST_Z, jibLead: [1.78, sz(0.4) + 0.06, 0.4], jibWinch: [1.5, DK + 0.5, 4.15],
    mainMat: std({ map: sailTex({ base: '#f2f2ee', seam: 'rgba(120,120,115,0.4)', battens: [0.17, 0.34, 0.51, 0.68, 0.85], full: true, reefs: [0.12, 0.24, 0.36], seed: 8 }), roughness: 0.82, side: THREE.DoubleSide }),
    jibMat: std({ map: sailTex({ base: '#f2f2ee', seam: 'rgba(120,120,115,0.4)', uv: '#23395a', seed: 9 }), roughness: 0.82, side: THREE.DoubleSide }) });
  navLights([0.2, H.sheer(0.02) + 0.82, zOf(0.02)], [0, ay + 2.3, AZ + 0.2], [0, 21.7, MAST_Z]);
  return { rig, wheels, compass, rudders, spin, flag, glow: [glowGlass, aftGlass], lamps: [saloonLamp], lights: [saloonLight], inst, levers, engTex, helmEye: V(1.0, SOLE + 1.62, 6.18), cam: { dist: 40, h: 6.5 }, sternZ: 6.9, halfLen: 6.0, halfBeam: 2.2, wakeW: 1.35, shadow: 18, mastH: 21 };
};
