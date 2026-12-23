// ---------- boat 5: AC75-class foiling monohull, 20.7 m. A wide, flat, chined hull with a deep centre-line bustle,
// cambered deck with four recessed crew pods (cyclists forward, helm and trimmer aft, one pair per side), two canting
// foil arms with T-foils and flaps, a T-rudder, a 26.5 m rotating D-section mast with a double-skin, deck-sweeping
// square-top main and a deck-sweeping jib. No crew figures are drawn (as on the cat): the pods, bikes and wheels are
// empty and the helm view sits where the windward helm's head would be. The arms cant by themselves (physics:
// foilStep); here they are posed every frame from b.arm, the flaps work with the lift, the mast rotates with the main.

// a lofted foil: NACA-style symmetric sections along a path. at(t) -> { p: leading-edge point, c: chord, th: thickness
// ratio, cd: chord direction, nd: thickness direction } (all arrays); capped at both ends
function foilGeo(n, at, K = 9) {
  const xs = []; for (let i = 0; i <= K; i++) xs.push((1 - Math.cos(i / K * Math.PI)) / 2);
  const ring = []; for (let i = K; i >= 0; i--) ring.push([xs[i], 1]); for (let i = 1; i < K; i++) ring.push([xs[i], -1]);
  const RN = ring.length, pos = [], idx = [], ends = [];
  // winding: outward when the path runs against cross(chord, thickness) (as on the arms); flipped otherwise
  const A0 = at(0), A1 = at(1), cd = A0.cd, nd = A0.nd, cr = [cd[1] * nd[2] - cd[2] * nd[1], cd[2] * nd[0] - cd[0] * nd[2], cd[0] * nd[1] - cd[1] * nd[0]];
  const flip = cr[0] * (A1.p[0] - A0.p[0]) + cr[1] * (A1.p[1] - A0.p[1]) + cr[2] * (A1.p[2] - A0.p[2]) > 0;
  const tri = (a, b, c) => flip ? idx.push(a, c, b) : idx.push(a, b, c);
  for (let s = 0; s <= n; s++) {
    const A = at(s / n); ends.push(A);
    for (const [x, sg] of ring) {
      const yt = 5 * A.th * A.c * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) * sg, cc = x * A.c;
      pos.push(A.p[0] + A.cd[0] * cc + A.nd[0] * yt, A.p[1] + A.cd[1] * cc + A.nd[1] * yt, A.p[2] + A.cd[2] * cc + A.nd[2] * yt);
    }
  }
  for (let s = 0; s < n; s++) for (let i = 0; i < RN; i++) { const a = s * RN + i, b = s * RN + (i + 1) % RN, c = a + RN, d = b + RN; tri(a, c, b); tri(b, c, d); }
  for (const [s, f] of [[0, 1], [n, -1]]) { // end caps: a fan from the mid-chord point
    const A = ends[s], C = pos.length / 3; pos.push(A.p[0] + A.cd[0] * A.c * 0.4, A.p[1] + A.cd[1] * A.c * 0.4, A.p[2] + A.cd[2] * A.c * 0.4);
    for (let i = 0; i < RN; i++) { const a = s * RN + i, b = s * RN + (i + 1) % RN; f > 0 ? tri(C, a, b) : tri(C, b, a); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// membrane sail (moulded carbon/aramid): dark cloth with load-path fibres fanning from the corners
function membraneTex(o) {
  const bc = document.createElement('canvas'); bc.width = 256; bc.height = 512; const bg = bc.getContext('2d');
  const t = canvasTex(256, 512, (g, w, h) => {
    const Y = v => (1 - v) * h, X = u => u * w, r = mulberry(o.seed || 7);
    g.fillStyle = o.base; g.fillRect(0, 0, w, h); bg.fillStyle = '#808080'; bg.fillRect(0, 0, w, h);
    const fan = (x0, y0, n, to) => { for (let k = 0; k < n; k++) { const [x1, y1, cx, cy] = to(k / (n - 1), r());
      for (const [c, col, lw] of [[g, o.fibre, 0.9], [bg, 'rgba(200,200,200,0.5)', 1.4]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.stroke(); } } };
    fan(X(0.02), Y(1), 34, (f, q) => [X(0.15 + 0.85 * f), Y(0.05 + 0.5 * (1 - f) * q), X(0.1 + 0.4 * f), Y(0.6)]); // head
    fan(X(1), Y(0), 30, (f, q) => [X(0.02 + 0.3 * q * f), Y(0.1 + 0.85 * f), X(0.55), Y(0.25 + 0.3 * f)]); // clew
    fan(X(0), Y(0), 16, (f) => [X(0.2 + 0.6 * f), Y(0.4 + 0.3 * (1 - f)), X(0.15), Y(0.25)]); // tack
    for (let i = 0; i < 1800; i++) { const x = r() * w, y = r() * h; g.fillStyle = `rgba(255,255,255,${r() * 0.035})`; g.fillRect(x, y, 2, 1); }
    if (o.battens) o.battens.forEach(v => { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(X(0.02), Y(v) - 3, w, 6); bg.fillStyle = '#d0d0d0'; bg.fillRect(X(0.02), Y(v) - 3, w, 6); });
    // edge tapes and corner patches
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(w - 4, 0, 4, h); g.fillRect(0, h - 5, w, 5); g.fillRect(0, 0, 4, h); bg.fillStyle = '#b8b8b8'; bg.fillRect(w - 5, 0, 5, h); bg.fillRect(0, h - 6, w, 6);
    if (o.mark) o.mark(g, X, Y);
  });
  const bt = new THREE.CanvasTexture(bc); bt.anisotropy = t.anisotropy; t.userData.bump = bt; return t;
}
// the boat's mark: a petrel gliding low over a wave, in gold
function petrelMark(g, x, y, s, col) {
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-50, -6); g.quadraticCurveTo(-24, -22, -4, -4); g.quadraticCurveTo(4, -10, 12, -4); g.quadraticCurveTo(30, -24, 52, -10); g.quadraticCurveTo(30, -12, 14, 4); g.quadraticCurveTo(4, 8, -6, 4); g.quadraticCurveTo(-24, -8, -50, -6); g.fill();
  g.lineWidth = 4; g.beginPath(); g.moveTo(-46, 20); g.quadraticCurveTo(-23, 10, 0, 20); g.quadraticCurveTo(23, 30, 46, 20); g.stroke();
  g.restore();
}
// helm display: boat speed, ride height, heel and a sketch of the boat seen from astern with her arms
function drawFoilInst(S, b) {
  const g = S.g, W = S.w, H = S.h, P = instPal(), F = BOATS.ac75.foil;
  g.fillStyle = P.bg; g.fillRect(0, 0, W, H);
  g.fillStyle = P.lab; g.font = '500 15px Outfit, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('BSP kn', 10, 8);
  g.fillStyle = P.fg; g.font = '600 64px Outfit, sans-serif'; g.textBaseline = 'middle'; g.fillText((Math.max(0, b.u) * 1.94384).toFixed(1), 8, 62);
  const rh = b.fh * F.ride; g.fillStyle = P.lab; g.font = '500 15px Outfit, sans-serif'; g.textBaseline = 'top'; g.fillText('RIDE m', 10, 102);
  g.fillStyle = b.fh > 0.9 ? P.acc : P.fg; g.font = '600 34px Outfit, sans-serif'; g.fillText(rh.toFixed(2), 10, 120);
  g.fillStyle = P.lab; g.font = '500 15px Outfit, sans-serif'; g.fillText('HEEL', 110, 102); g.fillStyle = P.fg; g.font = '600 34px Outfit, sans-serif';
  g.fillText(Math.abs(b.heel * R2D).toFixed(1) + '°', 110, 120);
  // sketch: sea line, hull section at ride height, arms at their cant, foils
  const cx = W * 0.72, sea = H * 0.62, sc = 15, hy = sea - (0.4 + rh) * sc;
  g.save(); g.translate(cx, hy); g.rotate(b.heel);
  g.fillStyle = P.fg; g.beginPath(); g.moveTo(-2.5 * sc, -0.5 * sc); g.lineTo(2.5 * sc, -0.5 * sc); g.lineTo(2.3 * sc, 0.25 * sc); g.lineTo(0.35 * sc, 0.6 * sc); g.lineTo(0, 0.95 * sc); g.lineTo(-0.35 * sc, 0.6 * sc); g.lineTo(-2.3 * sc, 0.25 * sc); g.closePath(); g.fill();
  g.strokeStyle = P.acc; g.lineWidth = 3; g.lineCap = 'round';
  for (const [i, s] of [[0, -1], [1, 1]]) { const a = armAng(b.arm[i]), x0 = s * 2.15 * sc, y0 = 0.2 * sc, x1 = x0 + s * Math.sin(a) * F.armL * sc, y1 = y0 + Math.cos(a) * F.armL * sc;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); const fa = s * (a - AC_DOWN); g.beginPath(); g.moveTo(x1 - Math.cos(fa) * 1.6 * sc, y1 - Math.sin(fa) * 1.6 * sc); g.lineTo(x1 + Math.cos(fa) * 1.6 * sc, y1 + Math.sin(fa) * 1.6 * sc); g.stroke(); }
  g.restore();
  g.strokeStyle = P.dim; g.lineWidth = 2; g.beginPath(); g.moveTo(W * 0.42, sea); g.lineTo(W - 6, sea); g.stroke();
  g.fillStyle = b.splash > 0 ? '#e0553a' : b.fh > 0.9 ? P.acc : P.lab; g.font = '600 15px Outfit, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'bottom';
  g.fillText(b.splash > 0 ? 'SPLASHDOWN' : b.fh > 0.9 ? 'FLYING' : b.fh > 0.05 ? 'TAKE-OFF' : 'IN WATER  ' + Math.round(b.lift * 100) + '%', W - 8, H - 6);
  g.strokeStyle = P.dim; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
}

BUILDERS.ac75 = () => {
  const F = BOATS.ac75.foil;
  const H = { z0: -10.35, loa: 20.7, chine: true,
    sheer: t => 1.12 + 0.42 * Math.pow(1 - t, 1.6),
    halfBeam: t => t < 0.62 ? 2.5 * Math.pow(Math.sin(Math.min(1, t / 0.62) * Math.PI / 2), 0.78) : 2.5 - 0.28 * ((t - 0.62) / 0.38) ** 2,
    keelY: t => t < 0.3 ? 0.55 - 1.1 * Math.pow(Math.sin(t / 0.3 * Math.PI / 2), 0.8) : t < 0.8 ? -0.55 : -0.55 + 0.25 * ((t - 0.8) / 0.2) ** 1.5 };
  const xc = t => H.halfBeam(t) * lerp(0.62, 0.93, smooth(0, 0.5, t)), yc = t => lerp(0.75, 0.02, smooth(0, 0.5, t));
  // bottom: the bustle, a deep narrow ridge along the centre-line, then flat out to the chine; topsides flare to the deck edge
  H.bottom = (t, s) => [s * xc(t), H.keelY(t) + (yc(t) - H.keelY(t)) * (0.62 * Math.pow(s, 0.42) + 0.38 * s)];
  H.top = (t, s) => [lerp(xc(t), H.halfBeam(t), Math.pow(s, 0.7)) + 0.035 * Math.sin(Math.PI * s), lerp(yc(t), H.sheer(t), s)];
  const zOf = t => H.z0 + t * H.loa, tOf = z => Math.max(0, Math.min(1, (z - H.z0) / H.loa)), sz = z => H.sheer(tOf(z)), hz = z => H.halfBeam(tOf(z));
  const CAM = 0.2, deckY = (x, z) => { const hb = Math.max(1e-3, hz(z)), u = Math.min(1, Math.abs(x) / hb); return sz(z) + CAM * (1 - u * u); };
  const MAST_Z = -1.6, ZA = -0.6, ZS = zOf(1);
  // livery: petrol blue with a gold cove line, pale non-skid deck, carbon everywhere else
  mesh(hullGeometry(H), hullMaterial({ top: [0.008, 0.095, 0.135], cove: [0.62, 0.42, 0.11], coves: [[0.07, 0.092]], bottom: [0.006, 0.03, 0.045], bootLo: 0.02, rough: 0.24 }));
  const carbon = phys({ color: 0x15171a, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.12 }), satin = std({ color: 0x202327, roughness: 0.6 });
  const gold = std({ color: 0xc7a24c, roughness: 0.35, metalness: 0.8 }), teal = phys({ color: 0x0e4a5a, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.08 });
  const pit = std({ color: 0x1c1f22, roughness: 0.75, side: THREE.DoubleSide }), pad = std({ color: 0x2a2e33, roughness: 0.9 });
  // ---- crew pods: per side a cyclists' pod forward and the helm/trimmer pod aft, sunk into the deck
  const PODS = []; for (const s of [1, -1]) { PODS.push({ s, x0: 0.6, x1: 1.85, z0: -0.2, z1: 3.1, kind: 'bike' }); PODS.push({ s, x0: 0.6, x1: 1.95, z0: 4.0, z1: 7.7, kind: 'helm' }); }
  const inPod = (x, z) => PODS.some(p => z > p.z0 && z < p.z1 && x * p.s > p.x0 && x * p.s < p.x1);
  { // cambered deck: a grid whose lines fall on the pod edges, cells inside the pods left out
    const xs = []; for (let x = -2.6; x <= 2.6001; x += 0.05) xs.push(+x.toFixed(2));
    const zs = [H.z0]; for (let z = Math.ceil(H.z0 * 10 + 1e-6) / 10; z < ZS - 1e-6; z += 0.1) zs.push(+z.toFixed(2)); zs.push(ZS);
    const pos = [], uv = [], idx = [], NX = xs.length;
    for (const z of zs) { const hb = Math.max(0.001, hz(z) - 0.004); for (const x0 of xs) { const x = Math.max(-hb, Math.min(hb, x0)); pos.push(x, deckY(x, z) + 0.004, z); uv.push(x / 1.2, z / 1.2); } }
    for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < NX - 1; j++) {
      const xm = (xs[j] + xs[j + 1]) / 2, zm = (zs[i] + zs[i + 1]) / 2; if (Math.abs(xm) > hz(zm) + 0.05 || inPod(xm, zm)) continue;
      const a = i * NX + j, b = a + 1, c = a + NX, d = c + 1; idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    mesh(g, std({ map: deckTex, bumpMap: deckBump, bumpScale: 1.1, color: 0xd2d6d8, roughness: 0.82 }));
  }
  const FLOOR = 0.85, crank = [], screens = [], wheelsR = [];
  for (const P of PODS) {
    const s = P.s, xa = s * P.x0, xb = s * P.x1, fy = Math.min(deckY(xa, P.z0), deckY(xb, P.z1), deckY(xb, P.z0)) - FLOOR;
    { // walls following the deck camber, a floor, a rounded lip
      const pos = [], idx = [], N = 10, edge = [[xa, P.z0, xb, P.z0], [xb, P.z0, xb, P.z1], [xb, P.z1, xa, P.z1], [xa, P.z1, xa, P.z0]];
      for (const [x0, z0, x1, z1] of edge) { const b0 = pos.length / 3; for (let k = 0; k <= N; k++) { const x = lerp(x0, x1, k / N), z = lerp(z0, z1, k / N); pos.push(x, deckY(x, z) + 0.004, z, x, fy, z); } for (let k = 0; k < N; k++) { const a = b0 + k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const b0 = pos.length / 3; pos.push(xa, fy, P.z0, xb, fy, P.z0, xb, fy, P.z1, xa, fy, P.z1); idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, pit);
      const lip = []; for (const [x0, z0, x1, z1] of edge) for (let k = 0; k < N; k++) { const x = lerp(x0, x1, k / N), z = lerp(z0, z1, k / N); lip.push([x, deckY(x, z) + 0.012, z]); }
      lip.push(lip[0]); const c = new THREE.CatmullRomCurve3(lip.map(p => V(...p)), true); mesh(new THREE.TubeGeometry(c, 120, 0.022, 6, true), satin);
    }
    const xm = (xa + xb) / 2;
    box(Math.abs(xb - xa) - 0.06, 0.03, P.z1 - P.z0 - 0.06, pad, xm, fy + 0.015, (P.z0 + P.z1) / 2, yacht, false); // floor grating mat
    for (const z of [P.z0 + 0.5, P.z1 - 0.5]) rod([xb - s * 0.04, deckY(xb, z) - 0.12, z - 0.25], [xb - s * 0.04, deckY(xb, z) - 0.12, z + 0.25], 0.016, M.metal); // grab rails on the outer wall
    if (P.kind === 'bike') for (const zb of [P.z0 + 0.85, P.z0 + 2.45]) { // cycling grinder: crank case, cranks and pedals, saddle, bars
      const cy = fy + 0.33, cz = zb - 0.35;
      rbox(0.2, 0.32, 0.36, 0.04, carbon, xm, fy + 0.17, cz);
      const cr = new THREE.Group(); cr.position.set(xm, cy, cz); yacht.add(cr); crank.push(cr);
      for (const sd of [1, -1]) { const arm = new THREE.Group(); arm.position.x = sd * 0.13; arm.rotation.x = sd > 0 ? 0 : Math.PI; cr.add(arm);
        box(0.02, 0.03, 0.17, M.metal, 0, 0, 0.085, arm, false); box(0.1, 0.02, 0.06, M.dark, sd * 0.05, 0, 0.17, arm, false); }
      rod([xm, fy + 0.3, cz + 0.12], [xm, fy + 0.62, zb + 0.35], 0.022, carbon, yacht, true); // seat tube
      rbox(0.14, 0.04, 0.26, 0.018, M.leather, xm, fy + 0.65, zb + 0.4);
      rod([xm, fy + 0.3, cz - 0.1], [xm, fy + 0.72, cz - 0.42], 0.022, carbon, yacht, true);
      rod([xm - 0.2, fy + 0.72, cz - 0.42], [xm + 0.2, fy + 0.72, cz - 0.42], 0.015, carbon); for (const sd of [1, -1]) rod([xm + sd * 0.2, fy + 0.72, cz - 0.42], [xm + sd * 0.2, fy + 0.7, cz - 0.62], 0.016, M.rubber);
    }
    else { // helm: wheel on a column from the forward wall, seat; trimmer's seat and joystick behind; display ahead on deck
      const zw = P.z0 + 0.32, wy = deckY(xm, P.z0) - 0.12;
      rod([xm, wy - 0.02, P.z0 + 0.02], [xm, wy, zw - 0.05], 0.035, carbon, yacht, true);
      const wg = new THREE.Group(); wg.position.set(xm, wy, zw); wg.rotation.x = -0.35; yacht.add(wg); wheelsR.push(wg);
      const rim = mesh(new THREE.TorusGeometry(0.19, 0.022, 10, 36, Math.PI * 1.45), carbon, wg); rim.rotation.z = -Math.PI * 0.225 + Math.PI / 2;
      rod([-0.19, -0.02, 0], [0.19, -0.02, 0], 0.016, carbon, wg, true); rbox(0.16, 0.09, 0.05, 0.015, carbon, 0, -0.01, 0.01, wg);
      for (const sd of [1, -1]) { const gr = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10), M.rubber, wg); gr.position.set(sd * 0.19, 0.0, 0); }
      for (const [bx, c] of [[-0.05, 0xd8322a], [0, 0x2aa84a], [0.05, 0x58c4ff]]) { const bt = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10), std({ color: c, roughness: 0.4, emissive: c, emissiveIntensity: 0.25 }), wg, false); bt.rotation.x = Math.PI / 2; bt.position.set(bx, 0.03, 0.04); }
      { const wsc = screenMesh(0.1, 0.045, 160, 72, wg); wsc.m.position.set(0, -0.012, 0.037); screens.push(['wheel', wsc]); }
      for (const [z, h] of [[P.z0 + 1.15, 0.38], [P.z1 - 0.95, 0.38]]) { rbox(0.46, 0.06, 0.44, 0.025, pad, xm, fy + h, z); rbox(0.46, 0.4, 0.06, 0.025, pad, xm, fy + h + 0.22, z + 0.24); rod([xm, fy, z], [xm, fy + h - 0.03, z], 0.03, carbon, yacht, true); }
      const jz = P.z1 - 1.45; rbox(0.12, 0.1, 0.16, 0.02, carbon, xm - s * 0.18, fy + 0.6, jz); rod([xm - s * 0.18, fy + 0.64, jz], [xm - s * 0.18, fy + 0.8, jz - 0.04], 0.012, M.dark);
      mesh(new THREE.SphereGeometry(0.025, 10, 8), M.rubber).position.set(xm - s * 0.18, fy + 0.81, jz - 0.045);
      // display pod on the deck ahead of the pit, angled up at the helm
      const dz = P.z0 - 0.32, dy = deckY(xm, dz);
      const pod = new THREE.Group(); pod.position.set(xm, dy + 0.12, dz); pod.rotation.x = -0.55; yacht.add(pod);
      rbox(0.52, 0.27, 0.1, 0.03, carbon, 0, 0, -0.03, pod);
      const S1 = screenMesh(0.46, 0.22, 384, 184, pod); S1.m.position.z = 0.022; screens.push(['foil', S1]);
      rbox(0.3, 0.16, 0.14, 0.04, carbon, 0, -0.06, -0.13, pod);
    }
  }
  { // spine fairing down the middle, mast to transom: the hydraulics cover, low and rounded
    const NX = 10, zs = [], pos = [], idx = []; for (let z = MAST_Z + 0.45; z <= ZS - 0.25; z += 0.25) zs.push(z);
    for (const z of zs) { const e = smooth(MAST_Z + 0.45, MAST_Z + 1.4, z) * (1 - smooth(ZS - 1.2, ZS - 0.25, z)); for (let j = 0; j <= NX; j++) { const u = lerp(-1, 1, j / NX), x = u * 0.42; pos.push(x, deckY(x, z) + 0.006 + 0.085 * e * Math.sqrt(1 - u * u), z); } }
    for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < NX; j++) { const a = i * (NX + 1) + j, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, carbon);
    // deck display on the spine, facing aft at both helms
    const dz = 3.45, dg = new THREE.Group(); dg.position.set(0, deckY(0, dz) + 0.3, dz); dg.rotation.x = -0.2; yacht.add(dg);
    rbox(0.74, 0.36, 0.12, 0.04, carbon, 0, 0, -0.04, dg); rod([0, -0.3, -0.05], [0, -0.1, -0.05], 0.05, carbon, dg, true);
    const S0 = screenMesh(0.66, 0.29, 320, 140, dg); S0.m.position.z = 0.023; screens.push(['deck', S0]);
  }
  // ---- foil arms: pivot near the chine, foil-section arm, torpedo bulb, anhedral T-wing with flaps
  const arms = [], flaps = [];
  const armSec = std({ color: 0x15171a, roughness: 0.35 });
  for (const [i, s] of [[0, -1], [1, 1]]) {
    // fairing over the arm's slot in the topsides
    const fy = yc(tOf(ZA)); rbox(0.22, 0.55, 1.6, 0.1, carbon, s * (xc(tOf(ZA)) + 0.06), fy + 0.15, ZA);
    const ag = new THREE.Group(); ag.position.set(s * F.pivX, 0.25, ZA); yacht.add(ag);
    mesh(foilGeo(14, t => { const c = lerp(0.72, 0.56, t); return { p: [0, -t * F.armL, -0.32 * c], c, th: lerp(0.19, 0.14, t), cd: [0, 0, 1], nd: [1, 0, 0] }; }), carbon, ag);
    box(0.17, 0.12, 0.72, gold, 0, -0.55, 0.02, ag, false); // gold band
    mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 18), M.metal, ag).rotation.z = Math.PI / 2; // pivot bearing
    const fg = new THREE.Group(); fg.position.set(0, -F.armL - 0.06, 0); fg.rotation.z = -s * AC_DOWN; ag.add(fg);
    const bulb = new THREE.LatheGeometry(Array.from({ length: 18 }, (_, k) => { const u = k / 17; return new THREE.Vector2(0.15 * (u < 0.25 ? Math.pow(Math.sin(u / 0.25 * Math.PI / 2), 0.55) : 1 - 0.95 * Math.pow((u - 0.25) / 0.75, 1.8)) + 1e-3, (u - 0.4) * 1.55); }), 18);
    bulb.rotateX(Math.PI / 2); mesh(bulb, carbon, fg); // blunt nose forward, long tail
    for (const h of [1, -1]) { // half-wings with anhedral; trailing-edge flap on a hinge
      const hg = new THREE.Group(); hg.rotation.z = -h * 10 * D2R; fg.add(hg); const span = 2.05;
      mesh(foilGeo(10, t => { const c = lerp(0.5, 0.22, t * t); return { p: [h * t * span, 0, 0.12 - c], c, th: 0.11, cd: [0, 0, 1], nd: [0, 1, 0] }; }), carbon, hg);
      const fl = new THREE.Group(); fl.position.set(0, 0, 0.12); hg.add(fl); flaps.push({ g: fl, arm: i });
      mesh(foilGeo(6, t => ({ p: [h * (0.25 + t * (span - 0.45)), 0, 0], c: 0.12, th: 0.08, cd: [0, 0, 1], nd: [0, 1, 0] }), 6), satin, fl);
      mesh(new THREE.SphereGeometry(0.07, 10, 8), carbon, hg).position.set(h * span, 0, 0.0); // tip fairing
    }
    arms.push({ g: ag, s });
  }
  // ---- T-rudder hung off the transom, with an elevator and its flap
  const rudder = new THREE.Group(); rudder.position.set(0, 0, ZS + 0.18); yacht.add(rudder);
  mesh(foilGeo(12, t => { const c = lerp(0.52, 0.42, t); return { p: [0, 0.9 - t * 3.95, -0.25 * c], c, th: 0.13, cd: [0, 0, 1], nd: [1, 0, 0] }; }), carbon, rudder);
  { const el = new THREE.Group(); el.position.set(0, -3.1, 0); rudder.add(el);
    mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.9, 12).rotateX(Math.PI / 2), carbon, el).position.z = 0.1;
    for (const h of [1, -1]) { mesh(foilGeo(8, t => { const c = lerp(0.38, 0.2, t); return { p: [h * t * 0.95, 0, 0.18 - c], c, th: 0.11, cd: [0, 0, 1], nd: [0, 1, 0] }; }), carbon, el);
      const fl = new THREE.Group(); fl.position.set(0, 0, 0.18); el.add(fl); flaps.push({ g: fl, arm: -1 }); mesh(foilGeo(4, t => ({ p: [h * (0.1 + t * 0.75), 0, 0], c: 0.08, th: 0.08, cd: [0, 0, 1], nd: [0, 1, 0] }), 6), satin, fl); }
  }
  { const ty = sz(ZS); rbox(0.36, 0.7, 0.42, 0.06, carbon, 0, ty - 0.12, ZS + 0.05); rbox(0.6, 0.08, 0.3, 0.03, carbon, 0, ty + 0.2, ZS - 0.05); } // rudder gantry
  // ---- rig: 26.5 m D-section rotating mast, three swept spreader sets, deck-sweeper double-skin main, jib to the stem head
  const base = deckY(0, MAST_Z) + 0.04, HOUND = 22.6, TOP = base + 26.5, BOOMY = base + 0.24;
  const mainMark = flip => (g, X, Y) => { if (flip) { g.translate(X(1), 0); g.scale(-1, 1); } // each skin of the double-skin main reads the right way round from its own side
    petrelMark(g, X(0.5), Y(0.62), 1.6, 'rgba(214,176,86,0.9)'); g.fillStyle = 'rgba(214,176,86,0.9)'; g.font = '600 40px Outfit, sans-serif'; g.textAlign = 'center'; g.fillText('PETREL', X(0.5), Y(0.5)); g.font = '600 64px Outfit, sans-serif'; g.fillStyle = 'rgba(235,238,240,0.85)'; g.fillText('75', X(0.55), Y(0.32)); };
  const mainTex = [1, 0].map(f => membraneTex({ base: '#2a2d32', fibre: 'rgba(150,158,166,0.22)', seed: 21, battens: [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84, 0.95], mark: mainMark(f) }));
  const jibTex = membraneTex({ base: '#2d3035', fibre: 'rgba(150,158,166,0.22)', seed: 22, mark: (g, X, Y) => petrelMark(g, X(0.32), Y(0.25), 0.9, 'rgba(214,176,86,0.85)') });
  const chainZ = MAST_Z + 0.7, chainX = 1.6;
  const rig = buildRig({ scale: 2.2, mastZ: MAST_Z, mastR: 0.3, mastX: 0.42, base, top: TOP, hounds: HOUND, boomY: BOOMY, boomLen: 7.9, boomR: 0.1, mainHead: TOP - 0.45, headChord: 3.6, roach: 0.32,
    noBoom: true, noReef: true, twinSkin: 0.12, luffZ: 0.14, mastMat: carbon,
    tack: [0, deckY(0, -9.85) + 0.08, -9.85], jibFoot: 7.25, jibClewY: 0.12,
    spreaders: [{ y: base + 7.5, half: 1.05, sweep: 0.3 }, { y: base + 13.5, half: 0.85, sweep: 0.22 }, { y: base + 19.2, half: 0.6, sweep: 0.14 }],
    chain: [chainX, deckY(chainX, chainZ) + 0.03, chainZ],
    car: { y: deckY(0, 6.3) + 0.06, z: 6.3, half: 0.4 }, sheetZ: 7.75, jibLead: [0.32, deckY(0.3, -2.3) + 0.03, -2.3], jibWinch: [0.22, deckY(0.2, -1.95), -1.95],
    mainMat: std({ map: mainTex[0], roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide }), mainMat2: std({ map: mainTex[1], roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide }), jibMat: std({ map: jibTex, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide }) });
  { // clew board at the main's clew, mast foot bearing, the jib's deck track, chainplates
    box(0.05, 0.38, 0.5, carbon, 0, BOOMY + 0.18, 0.14 + 7.66 - 0.2, rig.mainPivot);
    mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.1, 24), carbon).position.set(0, base - 0.02, MAST_Z);
    box(1.4, 0.035, 0.08, M.alu, 0, deckY(0, -2.3) + 0.01, -2.3);
    for (const s of [1, -1]) box(0.06, 0.08, 0.12, M.metal, s * chainX, deckY(chainX, chainZ) + 0.04, chainZ);
  }
  // name on the bow, both sides, laid on the flared topsides
  for (const sd of [1, -1]) { const nm = textPlate('PETREL', 2.0, 0.42, '#d6b056'), t = 0.42, pp = H.top(t, 0.55), p2 = H.top(t, 0.6), p1 = H.top(t, 0.5);
    nm.position.set(sd * (pp[0] + 0.03), pp[1], zOf(t)); const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
    nm.lookAt(nm.position.clone().add(V(sd * dy, -dx, -0.12))); yacht.add(nm); }
  navLights([0.28, deckY(0.28, -9.4) + 0.06, -9.4], [0, sz(ZS) + 0.3, ZS - 0.1], [0, TOP + 0.1, MAST_Z]);
  // ---- per frame: arms, flaps, mast rotation, wheels, cranks, the helm's eye, screens
  const helmEye = V(1.27, deckY(1.27, 4.6) + 0.55, 4.78); let eyeS = 1, tI = -1, crankA = 0, lastT = -1, lastMain = 0.5;
  const pal = () => INST.night;
  const inst = (b, t) => {
    arms.forEach(A => { A.g.rotation.z = A.s * armAng(b.arm[A.s > 0 ? 1 : 0]); });
    const lw = b.awa >= 0 ? 1 : 0; // windward arm index
    for (const f of flaps) {
      const lee = f.arm >= 0 && f.arm !== lw, k = f.arm < 0 ? 0.6 : lee ? 1 : 0;
      f.g.rotation.x = k * (-(1 - b.fh) * 0.3 * b.lift - b.fh * (0.08 + 0.05 * Math.sin(t * 2.3 + f.arm) + 0.03 * Math.sin(t * 5.1)));
    }
    rig.mast.rotation.y = b.boom * D2R * 0.85;
    for (const w of wheelsR) w.rotation.z = -b.rudder * 2.2;
    const dt = lastT < 0 || t < lastT ? 0 : Math.min(0.1, t - lastT); lastT = t;
    crankA += dt * (5 + 6 * b.fh + Math.min(12, Math.abs(b.main - lastMain) / Math.max(dt, 1e-3) * 20)); lastMain = b.main;
    for (const c of crank) c.rotation.x = crankA;
    // the windward helm's eye; across the boat through a tack
    const ws = b.awa >= 0 ? 1 : -1; eyeS += Math.max(-dt * 0.9, Math.min(dt * 0.9, ws - eyeS));
    const ex = 1.27 * eyeS; helmEye.set(ex, deckY(ex, 4.6) + 0.55 + 0.2 * (1 - Math.abs(eyeS)), 4.78);
    if (t - tI < 0.25 && t >= tI) return; tI = t;
    INST.night = U.uSun.value.y < -0.02;
    const far = opt.view !== 'helm';
    for (const [k, S2] of screens) {
      if (k === 'deck') drawNumInst(S2, 'BSP', (Math.max(0, b.u) * 1.94384).toFixed(1), 'kn', 'TWA ' + Math.round(Math.abs(trueWind(b).twa)) + '°  ·  ' + (b.fh > 0.9 ? 'FLYING' : 'IN WATER'));
      else if (far) continue;
      else if (k === 'foil') drawFoilInst(S2, b);
      else if (k === 'wheel') { const g = S2.g, P = instPal(); g.fillStyle = P.bg; g.fillRect(0, 0, S2.w, S2.h); g.fillStyle = P.fg; g.font = '600 40px Outfit, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(Math.round(b.heading)).padStart(3, '0') + '°', S2.w / 2, S2.h / 2 + 2); }
      S2.m.material.color.setScalar(pal() ? 0.55 : 0.85); S2.tex.needsUpdate = true;
    }
  };
  // foam and spray: the hull's wake while she is in the water; flying, two thin trails (rudder and leeward strut)
  const wakeAt = b => { const lee = b.awa >= 0 ? -1 : 1, f = smooth(0, 1, b.fh), tw = 1.9 * f; return { x: lee * tw, z: lerp(ZS, 6.5, f), tw, k: lerp(1, 0.45, f), ws: lerp(1, 0.3, f) }; };
  const _s = [];
  const struts = b => { // each arm while it is down (its foil end), and the rudder
    _s.length = 0;
    for (const [i, s] of [[0, -1], [1, 1]]) { if (b.arm[i] > 0.5) continue; const a = armAng(b.arm[i]); _s.push([s * F.pivX, 0.25, ZA, s * (F.pivX + Math.sin(a) * F.armL), 0.25 - Math.cos(a) * F.armL, ZA, 1]); }
    _s.push([0, 0.9, ZS + 0.18, 0, -3.05, ZS + 0.18, 0.6]); return _s;
  };
  return { rig, rudders: [rudder], moving: [...arms.map(a => a.g), ...flaps.map(f => f.g), ...wheelsR, ...crank], inst, helmEye, struts, wakeAt, aoHide: arms.map(a => a.g), cam: { dist: 58, h: 7 }, sternZ: ZS, halfLen: 9.2, halfBeam: 2.4, wakeW: 1.5, foam: 0.85, shadow: 32, mastH: 29 };
};
