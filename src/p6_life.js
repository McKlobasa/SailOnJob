// ---------- wildlife: birds, dolphins, whales, fish, turtles, seals (spawned around the boat)
const LIFE = {
  odyssey: { follow: ['gull'], colony: ['gull'], pass: ['gull', 'shear'], raft: ['shear', 'gull'], soar: [], skim: ['shear'],
    dolphin: { tint: [0.55, 0.58, 0.64], len: 2.5, every: [180, 360], first: 60, spin: 0 }, whale: { every: [1300, 2000], first: 1100 },
    fish: { kind: 'jump', every: [9, 26] }, turtle: { every: [400, 800], first: 200 }, seals: 0 },
  adriatic: { follow: ['gull'], colony: ['gull'], pass: ['gull', 'shear'], raft: ['shear', 'gull'], soar: [], skim: ['shear'],
    dolphin: { tint: [0.6, 0.63, 0.68], len: 2.6, every: [240, 480], first: 70, spin: 0 }, whale: { every: [1100, 1700], first: 900 },
    fish: { kind: 'jump', every: [9, 26] }, turtle: { every: [500, 900], first: 260 }, seals: 0 },
  arctic: { follow: ['kittiwake', 'fulmar'], colony: ['kittiwake', 'tern'], pass: ['kittiwake', 'puffin'], raft: ['puffin', 'kittiwake'], soar: [], skim: ['puffin', 'fulmar'],
    dolphin: { tint: [0.36, 0.38, 0.41], len: 2.7, every: [600, 1000], first: 420, spin: 0 }, whale: { every: [220, 420], first: 50 },
    fish: null, turtle: null, seals: 1 },
  tropic: { follow: ['booby'], colony: ['tern', 'frigate'], pass: ['tern', 'booby'], raft: ['tern'], soar: ['frigate'], skim: ['tern'],
    dolphin: { tint: [0.48, 0.51, 0.57], len: 2.0, every: [180, 360], first: 50, spin: 1 }, whale: { every: [800, 1300], first: 520 },
    fish: { kind: 'flying', every: [5, 13] }, turtle: { every: [240, 480], first: 110 }, seals: 0 },
};
LIFE.harbour = Object.assign({}, LIFE.adriatic, { whale: { every: [1e7, 1e7], first: 1e7 }, dolphin: Object.assign({}, LIFE.adriatic.dolphin, { every: [900, 1800], first: 600 }) }); // gulls on the quay, no whales in the basin

const SPECIES = {
  gull: { span: 1.4, belly: [0.96, 0.96, 0.95], back: [0.95, 0.95, 0.94], wing: [0.64, 0.67, 0.7], tip: [0.07, 0.07, 0.08], beak: [0.92, 0.75, 0.2], L: 0.42, cIn: 0.17, cOut: 0.09, sweep: 0.07, tail: 'fan', tl: 0.1, rate: 2.6, amp: 0.85, glide: 0.5, dih: 0.12, speed: 11, call: 1 },
  kittiwake: { span: 1.0, belly: [0.97, 0.97, 0.96], back: [0.96, 0.96, 0.95], wing: [0.72, 0.74, 0.77], tip: [0.04, 0.04, 0.05], beak: [0.9, 0.85, 0.3], L: 0.42, cIn: 0.16, cOut: 0.08, sweep: 0.08, tail: 'fan', tl: 0.09, rate: 3.3, amp: 0.85, glide: 0.4, dih: 0.1, speed: 11, call: 1.35 },
  fulmar: { span: 1.1, belly: [0.95, 0.95, 0.93], back: [0.9, 0.9, 0.88], wing: [0.55, 0.58, 0.62], tip: [0.4, 0.42, 0.45], beak: [0.8, 0.78, 0.5], L: 0.44, cIn: 0.15, cOut: 0.08, sweep: 0.03, tail: 'fan', tl: 0.08, rate: 4.2, amp: 0.55, glide: 0.75, dih: 0.03, speed: 12, call: 0 },
  shear: { span: 1.15, belly: [0.95, 0.94, 0.92], back: [0.42, 0.38, 0.33], wing: [0.42, 0.38, 0.33], tip: [0.3, 0.27, 0.24], beak: [0.85, 0.75, 0.45], L: 0.42, cIn: 0.13, cOut: 0.07, sweep: 0.03, tail: 'fan', tl: 0.07, rate: 4.5, amp: 0.55, glide: 0.8, dih: 0.0, speed: 13, call: 0 },
  puffin: { span: 0.58, belly: [0.95, 0.95, 0.94], back: [0.05, 0.05, 0.06], wing: [0.06, 0.06, 0.07], tip: [0.05, 0.05, 0.06], beak: [0.95, 0.45, 0.12], L: 0.55, cIn: 0.16, cOut: 0.1, sweep: 0.02, tail: 'fan', tl: 0.05, rate: 9, amp: 0.75, glide: 0, dih: 0.05, speed: 15, call: 0, fat: 1.5 },
  tern: { span: 0.85, belly: [0.98, 0.98, 0.98], back: [0.9, 0.91, 0.93], wing: [0.84, 0.86, 0.89], tip: [0.45, 0.46, 0.5], beak: [0.85, 0.2, 0.12], L: 0.42, cIn: 0.12, cOut: 0.06, sweep: 0.1, tail: 'fork', tl: 0.2, rate: 3.6, amp: 0.95, glide: 0.25, dih: 0.1, speed: 10, call: 1.8 },
  frigate: { span: 2.2, belly: [0.06, 0.06, 0.07], back: [0.05, 0.05, 0.06], wing: [0.06, 0.06, 0.07], tip: [0.04, 0.04, 0.05], beak: [0.5, 0.5, 0.52], L: 0.4, cIn: 0.12, cOut: 0.06, sweep: 0.2, tail: 'fork', tl: 0.24, rate: 1.4, amp: 0.6, glide: 0.95, dih: -0.06, speed: 9, call: 0 },
  booby: { span: 1.5, belly: [0.95, 0.95, 0.93], back: [0.34, 0.25, 0.18], wing: [0.32, 0.24, 0.18], tip: [0.25, 0.18, 0.13], beak: [0.88, 0.82, 0.45], L: 0.48, cIn: 0.15, cOut: 0.08, sweep: 0.05, tail: 'fan', tl: 0.12, rate: 3, amp: 0.8, glide: 0.5, dih: 0.04, speed: 12, call: 0.75 },
};
const lin = c => c.map(v => Math.pow(v, 2.2));
function geoFrom(P, C) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; }
function birdGeo(S) {
  const P = [], C = [], fat = S.fat || 1;
  const tri = (a, b, c, ca, cb, cc) => { P.push(...a, ...b, ...c); C.push(...lin(ca), ...lin(cb), ...lin(cc)); };
  const quad = (a, b, c, d, ca, cb, cc, cd) => { tri(a, b, c, ca, cb, cc); tri(a, c, d, ca, cc, cd); };
  const L = S.L, w = 0.04 * fat, h = 0.04 * fat;
  const ring = (z, r, rh) => [[0, rh, z], [r, 0, z], [0, -rh, z], [-r, 0, z]], rc = [S.back, S.wing, S.belly, S.wing];
  const rings = [ring(-L * 0.5, 0.01, 0.01), ring(-L * 0.4, w * 0.6, h * 0.7), ring(-L * 0.12, w, h), ring(L * 0.16, w * 0.75, h * 0.7), ring(L * 0.34, w * 0.25, h * 0.2)];
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i], rc[i], rc[j], rc[j], rc[i]); }
  const bt = [0, 0, -L * 0.5 - 0.07 * fat]; for (let i = 0; i < 4; i++) tri(rings[0][i], bt, rings[0][(i + 1) % 4], S.beak, S.beak, S.beak);
  for (const s of [-1, 1]) {
    const rLE = [s * 0.025, 0.01, -S.cIn * 0.45], rTE = [s * 0.025, 0.01, S.cIn * 0.55];
    const eLE = [s * 0.22, 0.012, -S.cIn * 0.38 + S.sweep * 0.25], eTE = [s * 0.22, 0.012, S.cIn * 0.45 + S.sweep * 0.3];
    const tp = [s * 0.5, 0, S.sweep + S.cOut * 0.1], tTE = [s * 0.42, 0, S.sweep + S.cOut];
    quad(rLE, eLE, eTE, rTE, S.wing, S.wing, S.wing, S.wing);
    quad(eLE, tp, tTE, eTE, S.wing, S.tip, S.tip, S.wing);
  }
  const t0 = L * 0.3;
  if (S.tail === 'fork') { for (const s of [-1, 1]) tri([0, 0, t0], [s * 0.035, 0, t0], [s * 0.06, 0, t0 + S.tl], S.back, S.back, S.back); }
  else quad([-0.025, 0, t0], [0.025, 0, t0], [0.045, 0, t0 + S.tl], [-0.045, 0, t0 + S.tl], S.back, S.back, S.belly, S.belly);
  return geoFrom(P, C);
}
// cetaceans / fish: spindle body (unit length, -z forward) + fins
function bodyGeo(o) {
  const P = [], C = [], NZ = 28, NR = 12, rings = [];
  for (let i = 0; i <= NZ; i++) {
    const t = i / NZ; let r = o.r * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.04 + 0.02)), o.pw || 0.7) * (t > 0.7 ? 1 - smooth(0.7, 1, t) * 0.8 : 1);
    if (o.beak && t < 0.08) r *= 0.45 + t / 0.08 * 0.3;
    const ring = []; for (let j = 0; j < NR; j++) { const a = j / NR * 6.283; ring.push([Math.cos(a) * r * (o.wid || 0.9), Math.sin(a) * r + (o.beak && t < 0.1 ? -0.01 : 0), -0.5 + t]); }
    rings.push(ring);
  }
  const col = p => { const k = smooth(-0.3, 0.45, p[1] / (o.r + 1e-4)); let c = o.belly.map((b, i) => lerp(b, o.back[i], k)); if (o.flank && Math.abs(p[1]) < o.r * 0.25 && p[2] > -0.2 && p[2] < 0.25) c = o.flank; return c; };
  const tri = (a, b, c, ca, cb, cc) => { P.push(...a, ...b, ...c); C.push(...lin(ca || col(a)), ...lin(cb || col(b)), ...lin(cc || col(c))); };
  for (let i = 0; i < NZ; i++) for (let j = 0; j < NR; j++) { const j1 = (j + 1) % NR, a = rings[i][j], b = rings[i][j1], c = rings[i + 1][j1], d = rings[i + 1][j]; tri(a, c, b); tri(a, d, c); }
  const R = t => o.r * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.04 + 0.02)), o.pw || 0.7);
  if (o.fin) { const [fz, fh, fl] = o.fin, top = R(fz + 0.5) * 0.98; const a = [0, top, fz], b = [0, top, fz + fl], c = [0, top + fh, fz + fl * 1.15]; tri(a, b, c, o.back, o.back, o.back); tri(a, c, b, o.back, o.back, o.back); }
  if (o.fluke) { const [sp, fl] = o.fluke, z = 0.47; for (const s of [-1, 1]) { const a = [0, 0, z - 0.02], b = [s * sp / 2, 0, z + fl], c = [s * 0.02, 0, z + fl * 0.75]; tri(a, b, c, o.back, o.back, o.back); tri([a[0], -0.003, a[2]], [c[0], -0.003, c[2]], [b[0], -0.003, b[2]], o.under || o.back, o.under || o.back, o.under || o.back); } }
  if (o.pec) { const [pz, pl, pc] = o.pec; for (const s of [-1, 1]) { const x0 = s * R(pz + 0.5) * 0.8, y0 = -R(pz + 0.5) * 0.35; tri([x0, y0, pz], [x0 + s * pl, y0 - pl * 0.35, pz + pl * 0.55], [x0, y0, pz + 0.06], pc, pc, pc); tri([x0, y0, pz], [x0, y0, pz + 0.06], [x0 + s * pl, y0 - pl * 0.35, pz + pl * 0.55], pc, pc, pc); } }
  if (o.wings) { const [wz, wl, wc] = o.wings; for (const s of [-1, 1]) { const x0 = s * R(wz + 0.5) * 0.8; tri([x0, 0.01, wz], [x0 + s * wl, 0.02, wz + wl * 0.35], [x0, 0.01, wz + wl * 0.6], wc, wc, wc); tri([x0, 0.01, wz], [x0, 0.01, wz + wl * 0.6], [x0 + s * wl, 0.02, wz + wl * 0.35], wc, wc, wc); } }
  return geoFrom(P, C);
}
function shapeGeo(parts) { // [geometry, color, matrix-ish {s:[x,y,z], p:[x,y,z]}]
  const P = [], C = [];
  for (const [g0, c, s, p] of parts) { const g = g0.toNonIndexed(); g.scale(...s); g.translate(...p); const a = g.attributes.position.array; P.push(...a); for (let k = 0; k < a.length / 3; k++) C.push(...lin(c)); }
  return geoFrom(P, C);
}
const SPH = new THREE.SphereGeometry(1, 14, 10), HSPH = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const turtleGeo = () => shapeGeo([[HSPH, [0.36, 0.27, 0.15], [0.42, 0.17, 0.55], [0, 0, 0]], [SPH, [0.62, 0.55, 0.38], [0.4, 0.06, 0.52], [0, 0, 0]], [SPH, [0.45, 0.42, 0.3], [0.1, 0.09, 0.13], [0, 0.03, -0.62]],
  [SPH, [0.4, 0.37, 0.27], [0.3, 0.03, 0.1], [0.42, 0, -0.25]], [SPH, [0.4, 0.37, 0.27], [0.3, 0.03, 0.1], [-0.42, 0, -0.25]], [SPH, [0.4, 0.37, 0.27], [0.13, 0.03, 0.1], [0.3, 0, 0.45]], [SPH, [0.4, 0.37, 0.27], [0.13, 0.03, 0.1], [-0.3, 0, 0.45]]]);
const sealGeo = () => shapeGeo([[SPH, [0.36, 0.34, 0.31], [0.3, 0.26, 0.85], [0, 0, 0]], [SPH, [0.33, 0.31, 0.29], [0.17, 0.16, 0.2], [0, 0.1, -0.85]], [SPH, [0.12, 0.11, 0.1], [0.04, 0.04, 0.04], [0, 0.1, -1.05]],
  [SPH, [0.3, 0.28, 0.26], [0.2, 0.04, 0.12], [0.3, -0.12, -0.35]], [SPH, [0.3, 0.28, 0.26], [0.2, 0.04, 0.12], [-0.3, -0.12, -0.35]], [SPH, [0.3, 0.28, 0.26], [0.18, 0.04, 0.2], [0.12, 0, 0.95]], [SPH, [0.3, 0.28, 0.26], [0.18, 0.04, 0.2], [-0.12, 0, 0.95]]]);

function lifeMat(kind, o = {}) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }, o));
  return patch(m, sh => {
    if (kind === 'bird') { sh.uniforms.uAmb = U.uAmb; sh.fragmentShader = 'uniform vec3 uAmb;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uAmb * 0.9;'); }
    sh.vertexShader = 'attribute vec3 aF;\n' + sh.vertexShader.replace('#include <begin_vertex>', kind === 'bird' ? `#include <begin_vertex>
      { float ax=abs(transformed.x); if(ax>0.05){ float sx=sign(transformed.x);
        float d1=min(ax-0.05,0.17), d2=max(ax-0.22,0.0);
        transformed.y+=aF.x*(d1+d2)+aF.y*d2;
        transformed.z+=aF.z*(ax-0.05)*0.55; transformed.x=sx*(0.05+(ax-0.05)*(1.0-0.72*aF.z)); } }` : `#include <begin_vertex>
      { float tz=max(transformed.z+0.05,0.0); transformed.y+=aF.x*tz*tz*1.6; transformed.x+=aF.y*tz*tz; }`);
  });
}
function lifeMesh(geo, mat, n) {
  geo.setAttribute('aF', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
  const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = n; m.visible = false; // shown while there are animals to draw
  const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) m.setMatrixAt(i, z);
  scene.add(m); return m;
}
const birdMat = lifeMat('bird', { roughness: 0.8 }), bodyMat = lifeMat('body', { roughness: 0.45 }), fishMat = lifeMat('body', { roughness: 0.25, metalness: 0.55 });
const BIRD_N = 40, birdMeshes = {};
for (const k in SPECIES) birdMeshes[k] = lifeMesh(birdGeo(SPECIES[k]), birdMat, BIRD_N);
const dolphinMesh = lifeMesh(bodyGeo({ r: 0.085, beak: 1, back: [0.36, 0.39, 0.43], belly: [0.82, 0.83, 0.84], fin: [-0.02, 0.11, 0.13], fluke: [0.26, 0.09], pec: [-0.22, 0.1, [0.3, 0.32, 0.36]] }), bodyMat, 12);
const whaleMesh = lifeMesh(bodyGeo({ r: 0.095, pw: 0.6, wid: 1.05, back: [0.07, 0.075, 0.08], belly: [0.42, 0.42, 0.43], under: [0.92, 0.92, 0.9], fin: [0.12, 0.03, 0.06], fluke: [0.34, 0.11], pec: [-0.2, 0.3, [0.85, 0.85, 0.84]] }), bodyMat, 3);
const fishMesh = lifeMesh(bodyGeo({ r: 0.09, back: [0.3, 0.38, 0.48], belly: [0.88, 0.9, 0.92], fin: [-0.05, 0.08, 0.12], fluke: [0.3, 0.12] }), fishMat, 24);
const flyMesh = lifeMesh(bodyGeo({ r: 0.075, back: [0.2, 0.3, 0.45], belly: [0.85, 0.88, 0.92], fluke: [0.25, 0.12], wings: [-0.2, 0.55, [0.55, 0.65, 0.78]] }), fishMat, 36);
const turtleMesh = lifeMesh(turtleGeo(), bodyMat, 3);
const sealMesh = lifeMesh(sealGeo(), bodyMat, 90);
const allLife = [...Object.values(birdMeshes), dolphinMesh, whaleMesh, fishMesh, flyMesh, turtleMesh, sealMesh];

// ---------- splash & spout particles
const PN = 1200, pPos = new Float32Array(PN * 3), pAtt = new Float32Array(PN * 2), parts = [];
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('aA', new THREE.BufferAttribute(pAtt, 2));
const pMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: Object.assign({ uScale: { value: 600 } }, U),
  vertexShader: `attribute vec2 aA; uniform float uScale; varying float vA;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; vA=aA.y;
      gl_PointSize=aA.y>0.0?clamp(aA.x*uScale/max(-mv.z,0.1),1.0,160.0):0.0;
    #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `uniform vec3 uAmb,uSunCol,uSun; uniform float uSunE; varying float vA;
    #include <logdepthbuf_pars_fragment>
    void main(){
      #include <logdepthbuf_fragment>
      float r=length(gl_PointCoord-0.5)*2.0; float a=smoothstep(1.0,0.3,r)*vA; if(a<0.01) discard;
      vec3 l=uAmb*1.3+uSunCol*uSunE*max(uSun.y,0.0)*0.3;
      gl_FragColor=vec4(l,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const pts = new THREE.Points(pGeo, pMat); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
let pNext = 0;
function emit(x, y, z, n, spd, up, size, life, mist) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, s = spd * (0.3 + Math.random() * 0.7);
    parts[pNext] = { x, y, z, vx: Math.cos(a) * s, vy: up * (0.5 + Math.random() * 0.6), vz: Math.sin(a) * s, t: 0, life: life * (0.6 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8), mist };
    pNext = (pNext + 1) % PN;
  }
}
function updateParticles(dt) {
  for (let i = 0; i < PN; i++) {
    const p = parts[i];
    if (!p || p.t >= p.life) { pAtt[i * 2 + 1] = 0; continue; }
    p.t += dt;
    if (p.mist) { p.vx *= 1 - dt * 0.8; p.vz *= 1 - dt * 0.8; p.vy -= dt * 1.2; p.x += wind.vx * dt * 0.6; p.z += wind.vz * dt * 0.6; }
    else p.vy -= 9.8 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const k = p.t / p.life;
    pPos[i * 3] = p.x - O.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z - O.z;
    pAtt[i * 2] = p.size * (p.mist ? 1 + k * 2.5 : 1); pAtt[i * 2 + 1] = (p.mist ? 0.75 : 0.85) * (1 - k) * (p.mist ? smooth(0, 0.08, k) : 1) * (p.y < -0.2 ? 0 : 1);
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.aA.needsUpdate = true;
  pMat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * D2R / 2));
}

// ---------- agents
const life = { birds: [], pods: [], whales: [], fish: [], turtles: [], seals: [], timers: {}, landPt: null, landT: 0, told: {}, callT: 5 };
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(0, 0, 0, 'YXZ'), _S = new THREE.Vector3(), _P = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const rr = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
function setInst(mesh, i, x, y, z, yaw, pitch, roll, s, f0 = 0, f1 = 0, f2 = 0) {
  _E.set(pitch, -yaw, -roll); _Q.setFromEuler(_E); _M.compose(_P.set(x - O.x, y, z - O.z), _Q, _S.set(s, s, s)); mesh.setMatrixAt(i, _M);
  const f = mesh.geometry.attributes.aF.array; f[i * 3] = f0; f[i * 3 + 1] = f1; f[i * 3 + 2] = f2;
}
function bearingTo(x, z) { return Math.atan2(x - B.x, -(z - B.z)); }
function lifeToast(key, msg) { if (life.told[key] || !running) return; life.told[key] = 1; toast(msg); }
function resetLife() {
  life.birds.length = life.pods.length = life.whales.length = life.fish.length = life.turtles.length = life.seals.length = 0;
  parts.length = 0; pNext = 0; life.told = {};
  const L = LIFE[MAP_ID];
  life.timers = { pod: L.dolphin.first, whale: L.whale.first, fish: L.fish ? 4 : 1e9, turtle: L.turtle ? L.turtle.first : 1e9, flock: 20, raft: 40 };
  if (L.seals) iceBits.forEach(p => { if (p.s > 3 && Math.random() < 0.2) { const n = 1 + (Math.random() < 0.3); for (let k = 0; k < n && life.seals.length < 86; k++) life.seals.push({ bit: p, ox: rr(-0.3, 0.3) * p.s, oz: rr(-0.3, 0.3) * p.s, a: Math.random() * 6.283, ph: Math.random() * 6 }); } });
  for (const m of allLife) { m.visible = false; for (let i = 0; i < m.count; i++) m.setMatrixAt(i, ZERO); m.instanceMatrix.needsUpdate = true; }
}
function newBird(sp, mode, x, y, z, extra) {
  const S = SPECIES[sp]; if (life.birds.filter(b => b.sp === sp).length >= BIRD_N) return null;
  const b = Object.assign({ sp, mode, x, y, z, vx: 0, vy: 0, vz: 0, yaw: 0, ph: Math.random() * 6, flap: true, ft: rr(1, 3), roll: 0, t: 0, fold: 0, off: rr(0, 6.28), dir: Math.random() < 0.5 ? 1 : -1, spd: S.speed * rr(0.85, 1.15) }, extra || {});
  life.birds.push(b); return b;
}
function findLand() { // nearest coast point within ~3 km, sampled
  let best = null;
  for (let r = 250; r <= 3000 && !best; r += 250) for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283 + r * 0.001, x = B.x + Math.cos(a) * r, z = B.z + Math.sin(a) * r; if (depthAt(x, z, true) > 1) { best = { x, z, d: r }; break; } }
  return best;
}
function updateBirds(dt, t) {
  const L = LIFE[MAP_ID], night = U.uNight.value > 0.6 || U.uRain.value > 0.45; // birds shelter at night and in rain
  life.landT -= dt; if (life.landT <= 0) { life.landT = 3; life.landPt = findLand(); }
  const bvx = Math.sin(B.heading * D2R) * B.u, bvz = -Math.cos(B.heading * D2R) * B.u;
  const count = m => life.birds.filter(b => b.mode === m).length;
  if (!night) {
    const lp = life.landPt, nearL = lp ? 1 - smooth(800, 3000, lp.d) : 0; // gulls find a boat sooner, and more of them, near land
    if (count('follow') < (MAP_ID === 'tropic' ? 2 : 3) + Math.round(nearL * 2) && Math.random() < dt * (0.05 + 0.15 * nearL)) { const a = Math.random() * 6.283; newBird(pick(L.follow), 'follow', B.x + Math.cos(a) * 250, 25, B.z + Math.sin(a) * 250); }
    const want = lp ? Math.round(18 * (1 - lp.d / 3200)) : 0;
    if (lp && count('colony') < want && Math.random() < dt * 0.8) { const sp = pick(L.colony), hi = sp === 'frigate'; newBird(sp, 'colony', lp.x + rr(-150, 150), hi ? rr(50, 110) : rr(10, 45), lp.z + rr(-150, 150), { cx: lp.x + rr(-200, 200), cz: lp.z + rr(-200, 200), cy: hi ? rr(50, 120) : rr(8, 40), r: hi ? rr(60, 140) : rr(20, 70) }); }
    if (L.soar.length && count('soar') < 2 && Math.random() < dt * 0.01) newBird(pick(L.soar), 'soar', B.x + rr(-300, 300), 90, B.z + rr(-300, 300), { cx: B.x + rr(-200, 200), cz: B.z + rr(-200, 200), cy: rr(70, 140), r: rr(60, 150) });
    life.timers.flock -= dt;
    if (life.timers.flock <= 0) {
      life.timers.flock = rr(45, 120); const sp = pick(Math.random() < 0.4 ? L.skim : L.pass), skim = L.skim.includes(sp) && Math.random() < 0.7;
      const side = Math.random() < 0.5 ? 1 : -1, hb = B.heading * D2R + side * Math.PI / 2, a0 = hb + rr(-0.6, 0.6), d0 = rr(350, 600), x0 = B.x + Math.sin(a0) * d0, z0 = B.z - Math.cos(a0) * d0;
      const dir = bearingTo(x0, z0) + Math.PI + rr(-0.35, 0.35), vx = Math.sin(dir), vz = -Math.cos(dir), y0 = skim ? rr(1, 3) : rr(6, 30), n = Math.round(rr(4, 11));
      for (let i = 0; i < n; i++) newBird(sp, skim ? 'skim' : 'pass', x0 - vx * i * rr(4, 9) + vz * rr(-6, 6) * i * 0.4, y0 + rr(-1, 1) * (skim ? 0.3 : 3), z0 - vz * i * rr(4, 9) - vx * rr(-6, 6) * i * 0.4, { dx: vx, dz: vz, by: y0 });
    }
    life.timers.raft -= dt;
    if (life.timers.raft <= 0) {
      life.timers.raft = rr(90, 200); const sp = pick(L.raft), a = B.heading * D2R + rr(-0.5, 0.5), d = rr(160, 380), cx = B.x + Math.sin(a) * d, cz = B.z - Math.cos(a) * d;
      if (depthAt(cx, cz) < -3) for (let i = 0, n = Math.round(rr(5, 14)); i < n; i++) newBird(sp, 'sit', cx + rr(-12, 12), 0, cz + rr(-12, 12), { yaw: rr(0, 6.28) });
    }
  }
  const S0 = SPECIES;
  for (let i = life.birds.length - 1; i >= 0; i--) {
    const b = life.birds[i], S = S0[b.sp]; b.t += dt;
    const dB = Math.hypot(b.x - B.x, b.z - B.z);
    let tx = b.vx, ty = 0, tz = b.vz, k = 1.2;
    if (b.mode === 'follow') {
      b.off += dt * 0.07; const a = B.heading * D2R + Math.PI + Math.sin(b.off) * 1.3, d = BT.halfLen * 4 + 9 + 14 * Math.sin(b.off * 1.7 + b.ph);
      let gx = B.x + Math.sin(a) * d, gz = B.z - Math.cos(a) * d, gy = BT.mastH * 0.6 + 5 + 8 * Math.sin(b.off * 2.3 + b.ph);
      // now and then a gull hangs on the wind just astern and above the masthead, wings still, keeping pace with the boat
      b.hangT = (b.hangT ?? rr(10, 40)) - dt; if (b.hangT < -rr(6, 14)) b.hangT = rr(20, 60);
      const hang = b.hangT < 0 && b.sp !== 'booby';
      if (hang) { const ha = B.heading * D2R + Math.PI + 0.35 * Math.sin(b.ph * 3); gx = B.x + Math.sin(ha) * (BT.halfLen + 6); gz = B.z - Math.cos(ha) * (BT.halfLen + 6); gy = BT.mastH + 3 + 1.5 * Math.sin(b.t * 0.7); }
      tx = (gx - b.x) * 0.35 + bvx; tz = (gz - b.z) * 0.35 + bvz; ty = (gy - b.y) * 0.5;
      const sp = Math.hypot(tx, tz), mx = b.spd * 1.4, mn = hang ? 0 : 5; if (sp > mx) { tx *= mx / sp; tz *= mx / sp; } if (sp < mn) { const f = mn / (sp + 0.01); tx *= f; tz *= f; }
      b.hang = hang;
      if ((b.sp === 'booby' || b.sp === 'tern' || b.sp === 'gull') && Math.random() < dt * 0.012) { b.mode = 'dive'; b.tx = b.x + tx * 2; b.tz = b.z + tz * 2; }
      if (night) b.mode = 'pass', b.dx = Math.sin(b.yaw), b.dz = -Math.cos(b.yaw), b.by = 30;
    } else if (b.mode === 'colony' || b.mode === 'soar') {
      const rx = b.x - b.cx, rz = b.z - b.cz, d = Math.hypot(rx, rz) + 0.01, sp = b.spd * (b.mode === 'soar' ? 0.8 : 0.9);
      tx = (-rz / d * b.dir + -rx / d * (d - b.r) / b.r) * sp; tz = (rx / d * b.dir + -rz / d * (d - b.r) / b.r) * sp; ty = (b.cy + 4 * Math.sin(b.t * 0.3 + b.ph) - b.y) * 0.4;
      b.cx += wind.vx * dt * 0.05; b.cz += wind.vz * dt * 0.05;
      if (b.mode === 'colony' && (b.sp === 'tern' || b.sp === 'gull') && Math.random() < dt * 0.006) { b.mode = 'dive'; b.tx = b.x + tx * 2; b.tz = b.z + tz * 2; b.back = 'colony'; }
    } else if (b.mode === 'pass' || b.mode === 'skim') {
      tx = b.dx * b.spd; tz = b.dz * b.spd;
      const base = b.mode === 'skim' ? waveH(b.x - O.x, b.z - O.z) + b.by + (b.sp === 'shear' || b.sp === 'fulmar' ? 3 * Math.abs(Math.sin(b.t * 0.5 + b.ph)) : 0) : b.by;
      ty = (base - b.y) * 1.5;
      if (b.sp === 'shear' || b.sp === 'fulmar') { const w = Math.sin(b.t * 0.5 + b.ph) * 0.5; tx = (b.dx * Math.cos(w) - b.dz * Math.sin(w)) * b.spd; tz = (b.dz * Math.cos(w) + b.dx * Math.sin(w)) * b.spd; }
    } else if (b.mode === 'dive') {
      const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz) + 0.01; tx = dx / d * 8; tz = dz / d * 8; ty = -14; k = 3; b.fold = Math.min(1, b.fold + dt * 2);
      const wh = waveH(b.x - O.x, b.z - O.z);
      if (b.y < wh + 0.3) { emit(b.x, wh, b.z, 18, 1.5, 4, 0.12, 0.9); if (dB < 80) sfx.splash && sfx.splash(Math.max(0.1, 1 - dB / 80) * 0.6); b.mode = 'sit'; b.sitT = rr(2, 5); b.y = wh; }
    } else if (b.mode === 'sit') {
      b.y = waveH(b.x - O.x, b.z - O.z) + 0.05; tx = wind.vx * 0.02; tz = wind.vz * 0.02; b.fold = 1;
      if (b.sitT !== undefined) { b.sitT -= dt; if (b.sitT < 0) { b.mode = 'takeoff'; b.tt = 0; b.next = b.back || 'follow'; } }
      if (dB < 45) { b.mode = 'takeoff'; b.tt = 0; b.next = 'pass'; const a = Math.atan2(b.x - B.x, -(b.z - B.z)) + rr(-0.6, 0.6); b.dx = Math.sin(a); b.dz = -Math.cos(a); b.by = rr(6, 20); }
    }
    if (b.mode === 'takeoff') {
      b.tt += dt; b.fold = Math.max(0, b.fold - dt * 3); const dx = b.dx !== undefined ? b.dx : Math.sin(b.yaw), dz = b.dz !== undefined ? b.dz : -Math.cos(b.yaw);
      tx = dx * b.spd * 0.8; tz = dz * b.spd * 0.8; ty = 2.2; k = 1.5;
      if (b.tt > 2.5) { b.mode = b.next; if (b.mode === 'pass') { b.dx = dx; b.dz = dz; b.by = b.y + 10; } }
    } else if (b.mode !== 'dive' && b.mode !== 'sit') b.fold = Math.max(0, b.fold - dt * 2);
    b.vx += (tx - b.vx) * Math.min(1, dt * k); b.vz += (tz - b.vz) * Math.min(1, dt * k);
    if (b.mode !== 'sit') { b.vy += (ty - b.vy) * Math.min(1, dt * 2); b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; } else { b.x += b.vx * dt; b.z += b.vz * dt; }
    if (b.mode !== 'sit') b.y = Math.max(b.y, waveH(b.x - O.x, b.z - O.z) + 0.4);
    if (b.mode === 'colony' || b.mode === 'soar' || b.mode === 'follow') b.y = Math.max(b.y, depthAt(b.x, b.z, true) + 6);
    const hs = Math.hypot(b.vx, b.vz), ny = b.hang && b.mode === 'follow' ? b.yaw + angDiff(b.yaw * R2D, wind.from) * D2R * Math.min(1, dt * 1.5) : hs > 0.5 ? Math.atan2(b.vx, -b.vz) : b.yaw; // hanging gulls face into the wind
    const yr = angDiff(b.yaw * R2D, ny * R2D) * D2R / Math.max(dt, 1e-3);
    b.yaw = ny; b.roll += (Math.max(-1, Math.min(1, Math.atan(yr * hs / 9.8))) - b.roll) * Math.min(1, dt * 3);
    if (b.mode === 'sit') b.roll = Math.sin(b.t * 1.3 + b.ph) * 0.1;
    // flap / glide
    b.ft -= dt; if (b.ft < 0) { b.flap = Math.random() > S.glide; b.ft = b.flap ? rr(1, 3) : rr(1.5, 5); }
    if (b.hang && b.mode === 'follow') b.flap = false;
    const climbing = b.vy > 1.2 || b.mode === 'takeoff', flap = (b.flap || climbing || S.glide === 0) && b.mode !== 'dive' && b.mode !== 'sit';
    b.ph += dt * S.rate * 6.283 * (b.mode === 'takeoff' ? 1.4 : 1);
    b.f0 = flap ? S.amp * Math.sin(b.ph) : S.dih; b.f1 = flap ? S.amp * 0.6 * Math.sin(b.ph - 0.8) : (S.sweep > 0.15 ? -0.15 : 0);
    if (dB > 2600 && b.mode !== 'colony' || (b.mode === 'colony' && (!life.landPt || dB > 3600))) life.birds.splice(i, 1);
  }
  // write instances
  const idx = {}; for (const k in birdMeshes) idx[k] = 0;
  for (const b of life.birds) { const m = birdMeshes[b.sp]; if (idx[b.sp] >= BIRD_N) continue; const pitch = b.mode === 'sit' ? 0 : Math.atan2(b.vy, Math.hypot(b.vx, b.vz) + 0.1) * 0.6; setInst(m, idx[b.sp]++, b.x, b.y, b.z, b.yaw, pitch, b.roll, SPECIES[b.sp].span, b.f0, b.f1, b.fold); }
  for (const k in birdMeshes) { const m = birdMeshes[k]; m.visible = idx[k] > 0; for (let i = idx[k]; i < BIRD_N; i++) m.setMatrixAt(i, ZERO); m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aF.needsUpdate = true; }
  // calls from nearby birds
  life.callT -= dt;
  if (life.callT <= 0) { life.callT = rr(4, 12); const nb = life.birds.filter(b => SPECIES[b.sp].call && Math.hypot(b.x - B.x, b.z - B.z) < 120); if (nb.length && opt.sound && sfx.gull) sfx.gull(SPECIES[pick(nb).sp].call); }
}
// dolphins: a pod approaches, rides the bow wave, then leaves
function spawnPod() {
  const L = LIFE[MAP_ID].dolphin, a = B.heading * D2R + rr(-1.4, 1.4), d = rr(450, 700), x = B.x + Math.sin(a) * d, z = B.z - Math.cos(a) * d;
  if (depthAt(x, z) > -8) return;
  const n = Math.round(rr(3, MAP_ID === 'tropic' ? 9 : 7)), mem = [];
  for (let i = 0; i < n; i++) mem.push({ ox: rr(-4, 4), oz: rr(-6, 6), cyc: Math.random(), per: rr(4, 7), s: L.len * rr(0.8, 1.1), leap: 0, spin: 0, was: false, tail: Math.random() * 6 });
  life.pods.push({ x, z, yaw: bearingTo(x, z) + Math.PI, state: 'approach', t: 0, mem, spd: 6.5 });
}
function updatePods(dt, t) {
  const L = LIFE[MAP_ID].dolphin;
  life.timers.pod -= dt; if (life.timers.pod <= 0) { life.timers.pod = rr(...L.every); if (life.pods.length < 2) spawnPod(); }
  const hr = B.heading * D2R, fx = Math.sin(hr), fz = -Math.cos(hr);
  let di = 0;
  for (let pi = life.pods.length - 1; pi >= 0; pi--) {
    const p = life.pods[pi]; p.t += dt;
    const d = Math.hypot(p.x - B.x, p.z - B.z);
    let gx, gz, spd = p.spd;
    if (p.state === 'approach') {
      gx = B.x + fx * (BT.halfLen + 5); gz = B.z + fz * (BT.halfLen + 5); if (d < 22 + BT.halfLen) { p.state = B.u > 1.3 ? 'bow' : 'play'; p.t = 0; p.dur = rr(60, 150); lifeToast('dolphin', 'Dolphins! They have come to ride your bow wave'); }
      if (p.t > 240) p.state = 'leave';
    } else if (p.state === 'bow' || p.state === 'play') {
      if (p.state === 'bow') { gx = B.x + fx * (BT.halfLen + 3); gz = B.z + fz * (BT.halfLen + 3); spd = Math.max(B.u, 1) * 1.05 + 1.5; if (B.u < 1.0) p.slow = (p.slow || 0) + dt; else p.slow = 0; }
      else { const a = p.t * 0.12; gx = B.x + Math.sin(a) * 35; gz = B.z + Math.cos(a) * 35; spd = 3.5; if (B.u > 1.5) p.state = 'bow'; }
      if (p.t > p.dur || (p.slow || 0) > 40) { p.state = 'leave'; p.yaw = hr + rr(-1.2, 1.2) + (Math.random() < 0.5 ? Math.PI * 0.7 : 0); }
    } else { gx = p.x + Math.sin(p.yaw) * 100; gz = p.z - Math.cos(p.yaw) * 100; if (d > 1500) { life.pods.splice(pi, 1); continue; } }
    const ty = Math.atan2(gx - p.x, -(gz - p.z)), dd = Math.hypot(gx - p.x, gz - p.z);
    p.yaw += angDiff(p.yaw * R2D, ty * R2D) * D2R * Math.min(1, dt * 0.8);
    const v = p.state === 'bow' ? Math.min(spd + dd * 0.3, 9) : spd;
    p.x += Math.sin(p.yaw) * v * dt; p.z -= Math.cos(p.yaw) * v * dt;
    if (p.state === 'bow' && dd < 12) { p.x += (gx - p.x) * Math.min(1, dt * 0.6); p.z += (gz - p.z) * Math.min(1, dt * 0.6); }
    const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), bow = p.state === 'bow';
    for (const m of p.mem) {
      m.cyc += dt / (bow ? m.per * 0.6 : m.per); if (m.cyc >= 1) { m.cyc -= 1; m.leap = Math.random() < (L.spin ? 0.25 : 0.1) ? 1 : 0; m.spin = m.leap && L.spin && Math.random() < 0.6 ? (Math.random() < 0.5 ? 1 : -1) * Math.round(rr(1, 3)) : 0; }
      const ox = bow ? Math.sign(m.ox || 1) * (BT.halfBeam * 0.7 + 1.2 + Math.abs(m.ox) * 0.35) : m.ox * 1.6, oz = bow ? -Math.abs(m.oz) * 0.8 : m.oz * 1.6;
      const x = p.x + cy * ox - sy * oz, z = p.z + sy * ox + cy * oz;
      const win = m.leap ? 0.32 : 0.24, s = m.cyc / win;
      if (s < 1 && di < 12) {
        const H = m.leap ? (m.spin ? 2.6 : 1.7) : 0.06, lx = x - O.x, lz = z - O.z, wh = waveH(lx, lz);
        const y = wh - 0.55 + (H + 0.55) * Math.sin(Math.PI * s), per = (bow ? m.per * 0.6 : m.per) * win;
        const pitch = Math.atan2((H + 0.55) * Math.PI * Math.cos(Math.PI * s) / per, v + 0.1) * 0.9;
        m.tail += dt * 9;
        setInst(dolphinMesh, di++, x, y, z, p.yaw, pitch, m.spin * s * Math.PI * 2, m.s, Math.sin(m.tail) * 0.12, 0, 0);
        if (!m.was) { m.was = true; if (m.leap) emit(x, wh, z, 14, 1.4, 3, 0.15, 0.9); else emit(x, wh, z, 5, 0.6, 1.2, 0.1, 0.6); if (d < 60 && sfx.blow) sfx.blow(Math.max(0.1, 1 - d / 60) * 0.5, false); }
        if (s > 0.8 && !m.out) { m.out = true; emit(x, wh, z, m.leap ? 22 : 6, m.leap ? 2 : 0.8, m.leap ? 4 : 1.5, 0.15, 0.9); if (m.leap && d < 90 && sfx.splash) sfx.splash(Math.max(0.1, 1 - d / 90) * 0.6); }
      } else { m.was = false; m.out = false; }
    }
  }
  dolphinMesh.visible = di > 0; for (let i = di; i < 12; i++) dolphinMesh.setMatrixAt(i, ZERO);
  dolphinMesh.instanceMatrix.needsUpdate = true; dolphinMesh.geometry.attributes.aF.needsUpdate = true;
}
// whales: a few breaths, then a fluke-up dive
function updateWhales(dt) {
  const L = LIFE[MAP_ID].whale;
  life.timers.whale -= dt;
  if (life.timers.whale <= 0) {
    life.timers.whale = rr(...L.every);
    const a = rr(0, 6.283), d = rr(250, 900), x = B.x + Math.sin(a) * d, z = B.z - Math.cos(a) * d;
    if (depthAt(x, z) < -25 && life.whales.length < 2) life.whales.push({ x, z, yaw: rr(0, 6.283), n: Math.round(rr(3, 6)), k: 0, cyc: -rr(2, 8), s: rr(11, 14) });
  }
  let wi = 0;
  for (let i = life.whales.length - 1; i >= 0; i--) {
    const w = life.whales[i]; w.cyc += dt;
    w.yaw += Math.sin(w.cyc * 0.05 + i) * dt * 0.02; w.x += Math.sin(w.yaw) * 1.8 * dt; w.z -= Math.cos(w.yaw) * 1.8 * dt;
    const last = w.k === w.n - 1, dur = last ? 16 : 11, s = w.cyc / dur, d = Math.hypot(w.x - B.x, w.z - B.z);
    if (w.cyc > (last ? dur : 26)) { w.cyc = 0; w.k++; w.blown = false; if (w.k >= w.n) { life.whales.splice(i, 1); continue; } }
    if (s >= 0 && s < 1 && wi < 3) {
      const lx = w.x - O.x, lz = w.z - O.z, wh = waveH(lx, lz) * 0.5; let y, pitch;
      if (!last || s < 0.35) { const q = last ? s / 0.35 : s; y = wh - 1.25 + 1.3 * Math.sin(Math.PI * Math.min(1, q * 1.15)); pitch = lerp(-0.12, 0.32, q); }
      else { const q = (s - 0.35) / 0.65; pitch = 0.32 + 0.95 * smooth(0, 0.55, q); y = wh - 0.2 - 7.5 * q * q; }
      setInst(whaleMesh, wi++, w.x, y, w.z, w.yaw, -pitch, 0, w.s, last ? Math.sin(w.cyc * 0.8) * 0.05 : 0, 0, 0);
      if (!w.blown && s > 0.06) {
        w.blown = true; const hx = w.x + Math.sin(w.yaw) * w.s * 0.32, hz = w.z - Math.cos(w.yaw) * w.s * 0.32;
        emit(hx, wh + 0.8, hz, 90, 0.9, 8, 1.5, 3.4, true);
        if (sfx.blow) sfx.blow(Math.max(0.05, 1 - d / 1100), true);
        lifeToast('whale', `A whale is blowing ${compass(bearingTo(w.x, w.z) * R2D)}, about ${fmtKm(Math.round(d / 50) * 50)} away`);
      }
      if (last && s > 0.55 && !w.fl) { w.fl = true; emit(w.x - Math.sin(w.yaw) * w.s * 0.45, wh, w.z + Math.cos(w.yaw) * w.s * 0.45, 30, 1.2, 3, 0.3, 1.6); }
    }
  }
  whaleMesh.visible = wi > 0; for (let i = wi; i < 3; i++) whaleMesh.setMatrixAt(i, ZERO);
  whaleMesh.instanceMatrix.needsUpdate = true; whaleMesh.geometry.attributes.aF.needsUpdate = true;
}
// fish: jumping fish, or flying fish flushed by the bow
function updateFish(dt) {
  const L = LIFE[MAP_ID].fish;
  if (L) {
    life.timers.fish -= dt;
    if (life.timers.fish <= 0) {
      life.timers.fish = rr(...L.every);
      if (L.kind === 'flying') {
        const moving = B.u > 1.5, n = Math.round(rr(2, moving ? 8 : 4)), hr = B.heading * D2R;
        const ax = moving ? B.x + Math.sin(hr) * rr(6, 16) : B.x + rr(-120, 120), az = moving ? B.z - Math.cos(hr) * rr(6, 16) : B.z + rr(-200, 200), side = Math.random() < 0.5 ? 1 : -1;
        for (let i = 0; i < n; i++) { const dir = hr + side * rr(0.5, 1.3); life.fish.push({ fly: 1, x: ax + rr(-4, 4), z: az + rr(-4, 4), yaw: dir, t: -rr(0, 0.6), dur: rr(2, 4.5), v: rr(11, 15), h: rr(0.5, 1.2), s: rr(0.36, 0.46), tap: Math.random() < 0.5 }); }
        if (moving) lifeToast('fly', 'Flying fish skitter away from the bow');
      } else {
        const a = rr(0, 6.283), d = rr(25, 350), big = Math.random() < 0.25, n = big ? 1 : Math.round(rr(1, 4)), x = B.x + Math.sin(a) * d, z = B.z - Math.cos(a) * d;
        for (let i = 0; i < n; i++) life.fish.push({ x: x + rr(-3, 3), z: z + rr(-3, 3), yaw: rr(0, 6.283), t: -rr(0, 1.5), dur: big ? 1.1 : rr(0.5, 0.75), v: big ? 4 : 3, h: big ? 1.6 : rr(0.4, 0.9), s: big ? 1.4 : rr(0.3, 0.45) });
      }
    }
  }
  let fi = 0, yi = 0;
  for (let i = life.fish.length - 1; i >= 0; i--) {
    const f = life.fish[i]; f.t += dt; if (f.t < 0) continue;
    if (f.t > f.dur) { life.fish.splice(i, 1); continue; }
    const s = f.t / f.dur; f.x += Math.sin(f.yaw) * f.v * dt; f.z -= Math.cos(f.yaw) * f.v * dt;
    const lx = f.x - O.x, lz = f.z - O.z, wh = waveH(lx, lz), d = Math.hypot(f.x - B.x, f.z - B.z);
    if (f.fly) {
      const rise = smooth(0, 0.12, s) * (1 - smooth(0.85, 1, s)), y = wh - 0.3 + (f.h + 0.3) * rise - (f.tap && Math.abs(s - 0.5) < 0.05 ? 0.4 : 0);
      if (!f.e0) { f.e0 = 1; emit(f.x, wh, f.z, 4, 0.5, 1.5, 0.08, 0.5); }
      if (s > 0.9 && !f.e1) { f.e1 = 1; emit(f.x, wh, f.z, 6, 0.6, 1.5, 0.08, 0.5); }
      f.yaw += Math.sin(f.t * 2 + i) * dt * 0.15;
      if (yi < 36) setInst(flyMesh, yi++, f.x, y, f.z, f.yaw, rise < 1 ? (s < 0.5 ? 0.25 : -0.3) * (1 - rise) : 0, Math.sin(f.t * 3) * 0.08, f.s, Math.sin(f.t * 30) * 0.1);
    } else {
      const y = wh - 0.3 + (f.h + 0.3) * Math.sin(Math.PI * s), pitch = Math.atan2((f.h + 0.3) * Math.PI * Math.cos(Math.PI * s) / f.dur, f.v);
      if (!f.e0) { f.e0 = 1; emit(f.x, wh, f.z, f.s > 1 ? 14 : 6, 0.8, f.s > 1 ? 3 : 2, 0.1, 0.6); }
      if (s > 0.85 && !f.e1) { f.e1 = 1; emit(f.x, wh, f.z, f.s > 1 ? 18 : 8, 1, f.s > 1 ? 3.5 : 2, 0.1, 0.7); if (d < 70 && sfx.splash) sfx.splash(Math.max(0.05, 1 - d / 70) * (f.s > 1 ? 0.7 : 0.3)); }
      if (fi < 24) setInst(fishMesh, fi++, f.x, y, f.z, f.yaw, pitch, 0, f.s, Math.sin(f.t * 25) * 0.25);
    }
  }
  fishMesh.visible = fi > 0; flyMesh.visible = yi > 0;
  for (let i = fi; i < 24; i++) fishMesh.setMatrixAt(i, ZERO); for (let i = yi; i < 36; i++) flyMesh.setMatrixAt(i, ZERO);
  [fishMesh, flyMesh].forEach(m => { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aF.needsUpdate = true; });
}
// turtles surfacing to breathe, seals hauled out on the ice
function updateTurtlesSeals(dt, t) {
  const L = LIFE[MAP_ID];
  if (L.turtle) {
    life.timers.turtle -= dt;
    if (life.timers.turtle <= 0) { life.timers.turtle = rr(...L.turtle.every); const a = rr(0, 6.283), d = rr(25, 120), x = B.x + Math.sin(a) * d, z = B.z - Math.cos(a) * d; if (life.turtles.length < 2) life.turtles.push({ x, z, yaw: rr(0, 6.28), t: 0, dur: rr(10, 18), s: rr(0.8, 1.2) }); }
  }
  let ti = 0;
  for (let i = life.turtles.length - 1; i >= 0; i--) {
    const q = life.turtles[i]; q.t += dt; if (q.t > q.dur) { life.turtles.splice(i, 1); continue; }
    q.x += Math.sin(q.yaw) * 0.25 * dt; q.z -= Math.cos(q.yaw) * 0.25 * dt;
    const s = q.t / q.dur, up = smooth(0, 0.15, s) * (1 - smooth(0.8, 1, s)), wh = waveH(q.x - O.x, q.z - O.z);
    if (up > 0.5) lifeToast('turtle', 'A sea turtle surfaces to breathe nearby');
    setInst(turtleMesh, ti++, q.x, wh - 0.22 + up * 0.17, q.z, q.yaw, -0.12 + Math.sin(t * 0.8) * 0.04, Math.sin(t * 0.6 + i) * 0.05, q.s, Math.sin(q.t * 1.5) * 0.05);
  }
  turtleMesh.visible = ti > 0; for (let i = ti; i < 3; i++) turtleMesh.setMatrixAt(i, ZERO);
  turtleMesh.instanceMatrix.needsUpdate = true;
  if (life.seals.length) {
    let si = 0;
    for (const sl of life.seals) {
      const p = sl.bit, lx = p.x - O.x, lz = p.z - O.z, near = Math.abs(lx - camera.position.x) < 1500 && Math.abs(lz - camera.position.z) < 1500;
      if (!near) continue;
      const h = waveH(lx, lz) - p.s * 0.12 + p.s * 0.55;
      setInst(sealMesh, si++, p.x + sl.ox, h + 0.15, p.z + sl.oz, sl.a, 0, 0, 1, Math.sin(t * 0.7 + sl.ph) * 0.04);
      if (Math.hypot(p.x - B.x, p.z - B.z) < 300) lifeToast('seal', 'Seals are resting on the ice floes');
    }
    sealMesh.visible = si > 0; for (let i = si; i < 90; i++) sealMesh.setMatrixAt(i, ZERO);
    sealMesh.instanceMatrix.needsUpdate = true; sealMesh.geometry.attributes.aF.needsUpdate = true;
  }
}
function updateLife(dt) {
  if (!LIFE[MAP_ID]) return;
  const t = simT;
  updateBirds(dt, t); updatePods(dt, t); updateWhales(dt); updateFish(dt); updateTurtlesSeals(dt, t); updateParticles(dt);
}
function lifeTeleport() { life.birds.length = life.pods.length = life.whales.length = life.fish.length = life.turtles.length = 0; parts.length = 0; life.landT = 0; }
