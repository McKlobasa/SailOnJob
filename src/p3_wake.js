// ---------- boat & water: stern wake ribbon, Kelvin bow-wave arms, waterline foam collar, leeward rail wash,
// bow and rail spray, and the hull cut-out that keeps the sea surface out of the cockpit and cabin.
const WAKE_N = 160, ARM_N = LOWQ ? 70 : 110, KELVIN = Math.tan(19.47 * D2R);
const WASH_N = LOWQ ? 20 : 30, COL_C = [0, 0.3, 0.65, 1], DECK_X = [0.72, 0.84, 0.94, 1]; // collar: waterline → outboard; deck water: inboard → rail (fractions of half-beam)
const SPRAY_N = LOWQ ? 260 : 640;
const WATER_LIGHT = `vec3 l=uAmb*0.9+uSunCol*uSunE*max(uSun.y,0.0)*0.25;`;
// Foam heights are computed on the GPU with the same Gerstner sum, distance fade, whirlpool and curvature as the ocean
// vertex shader, so the foam rides the sea surface that is actually drawn (the CPU waveH has no distance fade).
// A depth bias (metres toward the camera, growing with distance) covers the ocean mesh's coarse triangles; it is
// smaller for foam that touches the hull so it does not show through the topsides.
const SEA_Y_GLSL = `${WAVE_GLSL}
  uniform vec2 uCenter; uniform vec4 uWhirl; uniform vec2 uAmpB;
  float seaY(vec2 xz){
    float dist=length(xz-uCenter); vec2 p=xz; vec3 d;
    for(int k=0;k<4;k++){ d=vec3(0.0);
      for(int i=0;i<NW;i++){ float L=6.2831/uWK[i]; float a=uWA[i]*(1.0-smoothstep(L*5.0,L*10.0,dist))*(i<${NWIND}?uAmpB.x:uAmpB.y); // amplitude factors at the boat
        float f=uWK[i]*dot(uWD[i],p)+uWP[i]; float c=cos(f); d.x+=uWQ[i]*a*uWD[i].x*c; d.z+=uWQ[i]*a*uWD[i].y*c; d.y+=a*sin(f); }
      if(k<3) p=xz-d.xz; }
    float wr=length(p-uWhirl.xy)/uWhirl.z; if(wr<1.0) d.y-=uWhirl.w*pow(1.0-wr,2.5);
    vec2 cd=xz-cameraPosition.xz; return d.y-dot(cd,cd)*7.848e-8;
  }`;
const seaU = { uWD: { value: waveU.D }, uWA: { value: waveU.A }, uWK: { value: waveU.K }, uWQ: { value: waveU.Q }, uWP: { value: waveU.P }, uCenter: { value: new THREE.Vector2() }, uWhirl: { value: new THREE.Vector4(1e6, 1e6, 1, 0) }, uAmpB: { value: new THREE.Vector2(1, 1) } };
// Foam on the open sea is baked every frame into a top-down texture around the boat (foamBake) and drawn by the ocean
// shader itself, so it sits exactly on the drawn waves: a separate foam mesh can never follow every crest. Beyond the
// baked square the old on-sea meshes take over (there waves are small on screen and the depth bias hides clipping).
const FOAM_RES = LOWQ ? 512 : 1024;
const foamBake = { rt: new THREE.WebGLRenderTarget(FOAM_RES, FOAM_RES, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }),
  scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, -500, 500), area: new THREE.Vector3(0, 0, 1) }; // area: centre x, z, half-size (m)
foamBake.cam.up.set(0, 0, -1); foamBake.cam.position.set(0, 100, 0); foamBake.cam.lookAt(0, 0, 0);
const FOAM_N_GLSL = `float foamN(sampler2D t,vec2 xz){ return texture2D(t,xz/2.6).z*0.55+texture2D(t,xz/1.0+0.37).z*0.45; }`;
const FOAM_OUT_GLSL = `${FOAM_N_GLSL} uniform vec3 uFoamArea; float foamOut(vec2 xz){ vec2 q=abs(xz-uFoamArea.xy)/uFoamArea.z; return smoothstep(0.8,0.95,max(q.x,q.y)); }`;
function waterMat(vert, frag, o = {}) { // o.bake: also make a twin material that writes only coverage, for foamBake
  const bias = o.bias || '0.0', uniforms = Object.assign({ uNorm: { value: null }, uFoamArea: { value: foamBake.area } }, o.uniforms || {}, seaU, U);
  const make = bake => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms, defines: bake ? { BAKE: 1 } : {},
    ...(bake ? { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : {}),
    vertexShader: `${SEA_Y_GLSL}
      ${vert.decl}
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){ ${vert.body}
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `uniform sampler2D uNorm; uniform vec3 uAmb,uSunCol,uSun; uniform float uSunE; ${FOAM_OUT_GLSL} ${frag.decl}
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        #if defined(USE_LOGDEPTHBUF) && !defined(BAKE)
        gl_FragDepth=log2(max(vFragDepth-(${bias}),1.0))*logDepthBufFC*0.5;
        #endif
        ${WATER_LIGHT}
        ${frag.body}
        #ifdef BAKE
        gl_FragColor=vec4(fD,1.0-fL,0.0,1.0); // density and (inverted) noise threshold; max-blended, foam texture applied by the ocean
        #else
        ${o.bake ? 'gl_FragColor=vec4(l,clamp(fD*smoothstep(fL,fL+0.35,foamN(uNorm,vXZ)),0.0,0.9)*foamOut(vXZ));' : ''}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #endif
      }`,
  });
  const m = make(false); if (o.bake) m.userData.bake = make(true); return m;
}
function addFoamMesh(geo, mat, order) { // the scene mesh (far field) and, if it has one, its baked twin
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m);
  if (mat.userData.bake) { const b = new THREE.Mesh(geo, mat.userData.bake); b.frustumCulled = false; b.renderOrder = order; foamBake.scene.add(b); }
  return m;
}
function bakeFoam(cx, cz) {
  const R = 90 * Math.sqrt(BT.wakeW), px = 2 * R / FOAM_RES;
  cx = Math.round(cx / px) * px; cz = Math.round(cz / px) * px; // snap to whole texels so the foam does not crawl
  foamBake.area.set(cx, cz, R);
  const c = foamBake.cam; c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.position.set(cx, 100, cz); c.updateProjectionMatrix(); c.updateMatrixWorld();
  const prev = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
  renderer.setRenderTarget(foamBake.rt); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false);
  renderer.render(foamBake.scene, c);
  renderer.setRenderTarget(prev); renderer.setClearColor(cc, ca);
}
const onSea = off => `vXZ=position.xz; gl_Position=projectionMatrix*viewMatrix*vec4(position.x,seaY(position.xz)+${off},position.z,1.0);`;
function ribbonIdx(rows, cols, base, idx) { // quads of a rows×cols vertex grid
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) {
    const a = base + i * cols + j, b = a + 1, c = a + cols, d = c + 1; idx.push(a, b, c, b, d, c);
  }
}
function attrGeo(n, attrs, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  for (const [name, size] of attrs) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * size), size));
  if (idx) g.setIndex(idx); return g;
}
const wake = { pts: [], bow: [], D: 0 };
{ // stern wake: churned foam that is brightest right behind the transom and spreads and fades over two minutes
  const idx = []; ribbonIdx(WAKE_N, 2, 0, idx);
  wake.geo = attrGeo(WAKE_N * 2, [['aW', 4]], idx);
  wake.mat = waterMat({ decl: 'attribute vec4 aW; varying vec4 vA; varying vec2 vXZ;', body: 'vA=aW; ' + onSea('0.04') }, {
    decl: 'varying vec4 vA; varying vec2 vXZ;',
    body: `float age=vA.x, s=vA.y, str=vA.z, tw=vA.w; // tw: where the two hull wakes of a catamaran run (fraction of the half-width)
        float fresh=exp(-age*110.0/5.0);
        float edge=smoothstep(1.0,0.55,abs(s));
        float sc=tw>0.0?abs(abs(s)-tw)/max(1.0-tw,0.3):abs(s);
        float core=smoothstep(0.5,0.0,sc)*(0.6+0.9*fresh);
        if(tw>0.0) edge*=mix(0.3,1.0,smoothstep(tw*0.3,tw,abs(s))); // clean water between the hulls
        float fD=(edge*0.55+core)*pow(1.0-age,1.6)*str, fL=0.05+age*0.4-fresh*0.25;`,
  }, { bias: '0.25+0.012*vFragDepth', bake: true });
  wake.mesh = addFoamMesh(wake.geo, wake.mat, 2);
}
{ // Kelvin arms: two foam lines spreading from the bow at 19.5° with feathered diverging crests
  const idx = []; ribbonIdx(ARM_N, 2, 0, idx); ribbonIdx(ARM_N, 2, ARM_N * 2, idx);
  wake.armGeo = attrGeo(ARM_N * 4, [['aW', 4]], idx);
  wake.armMat = waterMat({ decl: 'attribute vec4 aW; varying vec4 vA; varying vec2 vXZ;', body: 'vA=aW; ' + onSea('0.05') }, {
    decl: 'varying vec4 vA; varying vec2 vXZ;',
    body: `float fade=vA.x, s=vA.y, str=vA.z, ph=vA.w;
        float line=exp(-pow((s-0.35)*2.6,2.0))+0.35*exp(-pow((s+0.2)*2.2,2.0));
        float crest=0.55+0.45*sin(ph*6.2832+s*2.0);
        float fD=line*crest*fade*str*0.9, fL=0.2+0.3*(1.0-fade);`,
  }, { bias: '0.25+0.012*vFragDepth', bake: true });
  wake.arms = addFoamMesh(wake.armGeo, wake.armMat, 2);
}
{ // foam collar round the waterline, and see-through water over the deck when the rail is under
  const idx = []; for (let k = 0; k < 4; k++) ribbonIdx(WASH_N, 4, WASH_N * 4 * k, idx); // two strips (port, starboard) per hull, up to two hulls
  wake.colGeo = attrGeo(WASH_N * 16, [['aF', 2]], idx);
  wake.colMat = waterMat({ decl: 'attribute vec2 aF; varying vec2 vF; varying vec2 vXZ;', body: 'vF=aF; ' + onSea('0.04') }, {
    decl: 'varying vec2 vF; varying vec2 vXZ;',
    body: `float str=vF.x, froth=vF.y;
        float fD=str, fL=0.37-0.45*froth;`,
  }, { bias: '0.1+0.006*vFragDepth', bake: true });
  wake.collar = addFoamMesh(wake.colGeo, wake.colMat, 2);
  wake.deckGeo = attrGeo(WASH_N * 16, [['aF', 2]], idx.slice());
  wake.deckMat = waterMat({ decl: 'attribute vec2 aF; varying vec2 vF; varying vec2 vXZ;', body: 'float y=seaY(position.xz); vF=vec2(y-position.y,aF.y); vXZ=position.xz; gl_Position=projectionMatrix*viewMatrix*vec4(position.x,max(position.y+0.015,y+0.01),position.z,1.0);' }, {
    decl: 'uniform vec3 uDeep; varying vec2 vF; varying vec2 vXZ;',
    body: `float depth=vF.x, str=vF.y;
        float n=texture2D(uNorm,vXZ/1.6).z*0.55+texture2D(uNorm,vXZ/0.6+0.21).z*0.45;
        float wet=smoothstep(0.0,0.025,depth);
        float edge=1.0-smoothstep(0.0,0.18,depth);
        float foam=smoothstep(0.8-0.32*edge-0.08*str,0.92,n+0.25)*(0.3+0.7*edge);
        vec3 sea=mix(l*vec3(0.06,0.3,0.28),uDeep*l*1.3,smoothstep(0.06,0.4,depth));
        float a=wet*mix(0.62,0.94,smoothstep(0.0,0.35,depth));
        gl_FragColor=vec4(mix(sea,l,foam),clamp(max(a,foam*wet),0.0,0.95));`,
  }, { bias: '0.0', uniforms: { uDeep: { value: new THREE.Vector3(0.02, 0.06, 0.08) } } });
  wake.deck = new THREE.Mesh(wake.deckGeo, wake.deckMat); wake.deck.frustumCulled = false; wake.deck.renderOrder = 3; scene.add(wake.deck);
}
const spray = { n: SPRAY_N, next: 0, px: new Float32Array(SPRAY_N * 3), pv: new Float32Array(SPRAY_N * 3), age: new Float32Array(SPRAY_N), life: new Float32Array(SPRAY_N), size: new Float32Array(SPRAY_N), wy: new Float32Array(SPRAY_N), mist: new Uint8Array(SPRAY_N), slam: [0, 0], prevImm: [null, null], sndT: 0 };
{ // spray droplets and mist
  spray.geo = attrGeo(SPRAY_N, [['aA', 2]]);
  spray.mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: Object.assign({ uScale: { value: 600 } }, U),
    vertexShader: `attribute vec2 aA; uniform float uScale; varying float vA, vS;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; vS=step(aA.x,0.0); vA=aA.y*smoothstep(0.6,2.5+vS*3.0,-mv.z);
        gl_PointSize=aA.y>0.0?clamp(abs(aA.x)*uScale/max(-mv.z,0.1),1.0,120.0):0.0;
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `uniform vec3 uAmb,uSunCol,uSun; uniform float uSunE; varying float vA, vS;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        float r=length(gl_PointCoord-0.5)*2.0; float a=(vS>0.5?exp(-r*r*5.0):smoothstep(1.0,0.4,r))*vA; if(a<0.01) discard;
        vec3 l=uAmb*1.25+uSunCol*uSunE*max(uSun.y,0.0)*0.32;
        gl_FragColor=vec4(l,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  spray.pts = new THREE.Points(spray.geo, spray.mat); spray.pts.frustumCulled = false; spray.pts.renderOrder = 3; scene.add(spray.pts);
}
function setWaterTex(tex) {
  seaU.uCenter.value = oceanMat.uniforms.uCenter.value; seaU.uWhirl.value = oceanMat.uniforms.uWhirl.value; // same objects the ocean updates
  for (const m of [wake.mat, wake.armMat, wake.colMat, wake.deckMat]) m.uniforms.uNorm.value = tex;
  wake.deckMat.uniforms.uDeep.value.set(...MAP.water.deep);
}
function resetWake() { wake.pts.length = 0; wake.bow.length = 0; wake.D = 0; spray.age.fill(0); spray.life.fill(0); spray.prevImm = [null, null]; spray.slam = [0, 0]; }
function shiftWake(dx, dz) {
  for (const p of wake.pts) { p.x -= dx; p.z -= dz; }
  for (const p of wake.bow) { p.x -= dx; p.z -= dz; }
  for (let i = 0; i < spray.n; i++) { spray.px[i * 3] -= dx; spray.px[i * 3 + 2] -= dz; }
}
function updateWake(b, simT, lx, lz, tw0 = BT.twin || 0, k = 1, ws = 1) {
  // b: boat state (abs coords), lx/lz: local position of stern; tw0: half-spacing of two trails (catamaran hulls, or a
  // foiler's rudder and leeward foil strut), k: foam strength, ws: width (thin trails behind foil struts)
  const P = wake.pts, last = P[P.length - 1];
  if (last && Math.hypot(last.x - lx, last.z - lz) > 60 * BT.wakeW) resetWake();
  if (!last || Math.hypot(last.x - lx, last.z - lz) > 2.2 * BT.wakeW) { P.push({ x: lx, z: lz, t: simT, s: Math.min(1, Math.max(0, b.u - 0.3) / 3) * (BT.foam || 1) * k, h: b.heading, tw: tw0, ws }); if (P.length > WAKE_N) P.shift(); }
  const pos = wake.geo.attributes.position.array, aw = wake.geo.attributes.aW.array;
  const n = P.length;
  for (let i = 0; i < WAKE_N; i++) {
    const p = P[Math.max(0, n - 1 - i)] || { x: lx, z: lz, t: simT, s: 0, h: b.heading };
    const q = i === 0 ? { x: lx, z: lz, t: simT, s: p.s, h: b.heading, tw: tw0, ws } : p;
    const age = Math.min(1, (simT - q.t) / 110), tw = q.tw ?? tw0, w = (0.9 + Math.sqrt(Math.max(0, simT - q.t)) * 0.9) * BT.wakeW * (q.ws ?? ws) + tw;
    const a = q.h * D2R, rx = Math.cos(a), rz = Math.sin(a);
    for (let s = 0; s < 2; s++) {
      const sg = s ? 1 : -1, x = q.x + rx * w * sg, z = q.z + rz * w * sg, k = (i * 2 + s) * 3, ka = (i * 2 + s) * 4;
      pos[k] = x; pos[k + 1] = 0; pos[k + 2] = z; // height comes from seaY() on the GPU
      aw[ka] = age; aw[ka + 1] = sg; aw[ka + 2] = i >= n ? 0 : q.s; aw[ka + 3] = tw / w;
    }
  }
  wake.geo.attributes.position.needsUpdate = true; wake.geo.attributes.aW.needsUpdate = true;
}
const speedStr = u => { const s = Math.sqrt(BT.wakeW); return Math.max(0, Math.min(1, (u - 0.5 * s) / (2.8 * s))); };
function updateArms(b, simT, bx, bz, l0 = 0, k = 1) { // bx/bz: local position of the bow entry, l0: lateral offset of each arm's start (catamaran), k: strength
  const P = wake.bow, sc = BT.wakeW, last = P[P.length - 1];
  const D = last ? last.d + Math.hypot(bx - last.x, bz - last.z) : 0;
  const str = speedStr(b.u) * k, lam = Math.max(1.2 * sc, 0.5 * 6.283 * b.u * b.u / 9.81); // diverging-wave crest spacing
  if (!last || D - last.d > 0.9 * sc) { P.push({ x: bx, z: bz, d: D, t: simT, s: str, h: b.heading, ph: last ? last.ph + (D - last.d) / lam : 0, l0 }); if (P.length > ARM_N) P.shift(); }
  const pos = wake.armGeo.attributes.position.array, aw = wake.armGeo.attributes.aW.array, n = P.length, L = ARM_N * 0.9 * sc;
  const lp = P[n - 1];
  for (let i = 0; i < ARM_N; i++) {
    const live = i === 0, q = live ? { x: bx, z: bz, d: D, t: simT, s: str, h: b.heading, ph: lp ? lp.ph + (D - lp.d) / lam : 0, l0 } : P[Math.max(0, n - i)];
    const dd = D - q.d, age = simT - q.t, lat = KELVIN * dd, w = 0.25 * sc + 0.07 * dd;
    const fade = Math.max(0, 1 - dd / L) * Math.exp(-age / 70) * Math.min(1, dd / (0.6 * sc) + 0.2);
    const a = q.h * D2R, rx = Math.cos(a), rz = Math.sin(a);
    for (let side = 0; side < 2; side++) {
      const sg = side ? 1 : -1, y = 0;
      for (let e = 0; e < 2; e++) {
        const s = e ? 1 : -1, off = (q.l0 || 0) + lat + s * w, x = q.x + rx * sg * off, z = q.z + rz * sg * off, k = (side * ARM_N * 2 + i * 2 + e);
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        aw[k * 4] = fade; aw[k * 4 + 1] = s; aw[k * 4 + 2] = (i > n) ? 0 : q.s; aw[k * 4 + 3] = q.ph;
      }
    }
  }
  wake.armGeo.attributes.position.needsUpdate = true; wake.armGeo.attributes.aW.needsUpdate = true;
}
function emitSpray(x, y, z, vx, vy, vz, size, life, mist, wy) {
  const i = spray.next; spray.next = (i + 1) % spray.n;
  spray.px[i * 3] = x; spray.px[i * 3 + 1] = y; spray.px[i * 3 + 2] = z;
  spray.pv[i * 3] = vx; spray.pv[i * 3 + 1] = vy; spray.pv[i * 3 + 2] = vz;
  spray.age[i] = 0; spray.life[i] = life; spray.size[i] = size; spray.mist[i] = mist ? 1 : 0; spray.wy[i] = wy;
}
function updateSpray(dt) {
  const pos = spray.geo.attributes.position.array, att = spray.geo.attributes.aA.array, X = spray.px, V = spray.pv;
  for (let i = 0; i < spray.n; i++) {
    if (spray.age[i] >= spray.life[i]) { att[i * 2 + 1] = 0; continue; }
    spray.age[i] += dt;
    const m = spray.mist[i], drag = m ? 2.2 : 0.7, k3 = i * 3;
    V[k3] += (wind.vx - V[k3]) * Math.min(1, drag * dt); V[k3 + 2] += (wind.vz - V[k3 + 2]) * Math.min(1, drag * dt);
    if (m) V[k3 + 1] += (-0.25 - V[k3 + 1]) * Math.min(1, 1.5 * dt); else V[k3 + 1] -= 9.81 * dt;
    X[k3] += V[k3] * dt; X[k3 + 1] += V[k3 + 1] * dt; X[k3 + 2] += V[k3 + 2] * dt;
    if (!m && X[k3 + 1] < spray.wy[i] - 0.05 && V[k3 + 1] < 0) { spray.age[i] = spray.life[i]; att[i * 2 + 1] = 0; continue; }
    const k = spray.age[i] / spray.life[i];
    pos[k3] = X[k3]; pos[k3 + 1] = X[k3 + 1]; pos[k3 + 2] = X[k3 + 2];
    att[i * 2] = m ? -spray.size[i] * (1 + k * 1.6) : spray.size[i];
    att[i * 2 + 1] = m ? 0.1 * (1 - k) * Math.min(1, k * 10) : 0.85 * (1 - k * k);
  }
  spray.geo.attributes.position.needsUpdate = true; spray.geo.attributes.aA.needsUpdate = true;
  spray.mat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * D2R / 2));
}
// The sea surface is cut away inside the hull outline up to a little above the deck (see HULL_CUT_GLSL in the ocean
// shader), so it never shows in the cockpit or cabin, and water over a submerged deck is drawn by wake.deck instead.
const hullCut = { inv: new THREE.Matrix4(), dim: new THREE.Vector4(0, 0, 0, 0), hb: new Array(17).fill(0), sh: new Array(17).fill(0), off: { value: 0 } };
function setHullCut() {
  const H = BT.hull; wake.cutFor = BT; hullCut.dim.y = 0; hullCut.off.value = BT.twin || 0; if (!H) return;
  const cut = BT.cut || [0.25, 0.9 * Math.sqrt(BT.wakeW)]; hullCut.dim.set(H.z0, H.loa, cut[0], cut[1]); // stern-to-bow span, lowest cut height (above the waterline), height above the deck
  for (let i = 0; i <= 16; i++) { hullCut.hb[i] = H.halfBeam(i / 16); hullCut.sh[i] = H.sheer(i / 16); }
}
const _hm = new THREE.Matrix4(), _hv = new THREE.Vector3(), _hw = { x: 0, y: 0, z: 0 };
function hullPt(H, t, s) { return H.chine ? (s < 0.5 ? H.bottom(t, s * 2) : H.top(t, s * 2 - 1)) : H.pt(t, s); }
function toWorld(x, y, z) { _hv.set(x, y, z).applyMatrix4(_hm); _hw.x = _hv.x; _hw.y = _hv.y; _hw.z = _hv.z; return _hw; }
// per frame: waterline foam, leeward deck wash, spray. dt is simulated seconds. A catamaran (BT.twin = hull offset)
// runs the same per-hull work for both hulls; the windward hull of a cat flying a hull is simply clear of the water.
const wetT = new Float32Array(4 * WASH_N).fill(-1);
// Foils: each strut (a foil arm, the rudder) that pierces the surface throws a thin sheet of spray up and back off its
// trailing edge, a fine mist at speed, and a ventilation plume when it moves fast. BT.struts(b) gives the struts in
// the boat frame as [top x, y, z, bottom x, y, z, size]. Returns where the first wet strut cuts the water (for the bow
// wave arms of a flying boat), or null.
function strutWater(b, simT, dt, bvx, bvz) {
  let first = null; const S = BT.struts(b), wl = LOWQ ? 0.5 : 1, sp = Math.max(0, b.u);
  for (const s of S) {
    const a = toWorld(s[0], s[1], s[2]), ax = a.x, ay = a.y, az = a.z, c = toWorld(s[3], s[4], s[5]), cx = c.x, cy = c.y, cz = c.z;
    const wa = waveH(ax, az), wc = waveH(cx, cz); if (ay < wa || cy > wc) continue; // fully under, or clear of the water
    let lo = 0, hi = 1; // lo: dry end
    for (let it = 0; it < 8; it++) { const m = (lo + hi) / 2, x = lerp(ax, cx, m), y = lerp(ay, cy, m), z = lerp(az, cz, m); if (y > waveH(x, z)) lo = m; else hi = m; }
    const m = (lo + hi) / 2, x = lerp(ax, cx, m), z = lerp(az, cz, m), wy = waveH(x, z);
    if (!first) first = { x, z };
    if (dt <= 0 || sp < 2) continue;
    const k = smooth(2, 12, sp) * s[6], n = (30 + sp * 9) * k * dt * wl;
    let cnt = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    for (let q = 0; q < cnt; q++) {
      const mist = Math.random() < 0.35, back = 0.55 + Math.random() * 0.35, side = (Math.random() - 0.5) * 1.6 * k;
      const hr = b.heading * D2R, rx = Math.cos(hr), rz = Math.sin(hr);
      emitSpray(x + (Math.random() - 0.5) * 0.2, wy + 0.05, z + (Math.random() - 0.5) * 0.2, bvx * back + rx * side, (1.2 + Math.random() * 2.8) * Math.sqrt(k) * (mist ? 0.6 : 1), bvz * back + rz * side,
        mist ? 0.3 + Math.random() * 0.5 : 0.05 + Math.random() * 0.08, mist ? 1.2 + Math.random() : 0.6 + Math.random() * 0.6, mist, wy);
    }
  }
  return first;
}
function updateBoatWater(b, simT, dt) {
  if (wake.cutFor !== BT) setHullCut();
  const H = BT.hull; if (!H) return;
  boat.updateMatrix(); _hm.copy(boat.matrix); hullCut.inv.copy(_hm).invert();
  const sc = BT.wakeW, str = speedStr(b.u), hr = b.heading * D2R, fx = Math.sin(hr), fz = -Math.cos(hr), rx = Math.cos(hr), rz = Math.sin(hr);
  const bvx = b.u * fx + b.v * rx, bvz = b.u * fz + b.v * rz;
  const lee = b.heel >= 0 ? 1 : -1, tw = BT.twin || 0, HX = tw ? [-tw, tw] : [0];
  const cp = wake.colGeo.attributes.position.array, ca = wake.colGeo.attributes.aF.array, dp = wake.deckGeo.attributes.position.array, da = wake.deckGeo.attributes.aF.array;
  const ent = [[null, null], [null, null]]; let railT = -1, railImm = 0, railP = null;
  const railHull = tw ? (lee > 0 ? 1 : 0) : 0;
  for (let hh = 0; hh < 2; hh++) for (let side = 0; side < 2; side++) {
    const sd = side ? 1 : -1, strip = hh * 2 + side;
    if (hh >= HX.length) { // unused strips (monohull)
      for (let k = strip * WASH_N * 4; k < (strip + 1) * WASH_N * 4; k++) { ca[k * 2] = 0; da[k * 2] = -1; cp[k * 3 + 1] = dp[k * 3 + 1] = -50; }
      continue;
    }
    const xo = HX[hh];
    // horizontal outward normal of this side
    _hv.set(sd, 0, 0).transformDirection(_hm); let ox = _hv.x, oz = _hv.z; const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;
    for (let i = 0; i < WASH_N; i++) {
      const t = 0.03 + 0.95 * i / (WASH_N - 1), z = H.z0 + t * H.loa, hb = H.halfBeam(t), fb = H.sheer(t);
      const sw = toWorld(xo + sd * hb, fb, z), sx = sw.x, sy = sw.y, szw = sw.z, wy = waveH(sx, szw), imm = wy - sy;
      // where does the water surface cut this hull section? bisection from keel (s=0) to sheer (s=1)
      let wx = sx, wz = szw, wet = true;
      if (imm < 0) {
        const k0 = hullPt(H, t, 0), kw = toWorld(xo + sd * k0[0], k0[1], z);
        if (kw.y > wy) wet = false; // whole section clear of the water (overhangs, a flying hull)
        else {
          let lo = 0, hi = 1;
          for (let it = 0; it < 9; it++) { const m = (lo + hi) / 2, p = hullPt(H, t, m), w = toWorld(xo + sd * p[0], p[1], z); if (w.y < wy) lo = m; else hi = m; }
          const p = hullPt(H, t, (lo + hi) / 2), w = toWorld(xo + sd * p[0], p[1], z); wx = w.x; wz = w.z;
        }
      }
      if (wet && !ent[hh][side]) ent[hh][side] = { t, x: wx, z: wz };
      { // wet hull: how high the sea reaches up this side here, plus bow splash on the windward side when she is driving
        const sl = Math.max(0, spray.slam[hh] - 0.25) * Math.min(1, b.u / (1.5 * Math.sqrt(sc))), ww = side === (lee > 0 ? 0 : 1) ? 1 : 0.4;
        wetT[strip * WASH_N + i] = wet ? fb + imm + 0.03 + (1 - smooth(0.05, 0.35, t)) * ww * (str * 0.25 + Math.min(1.5, sl) * 0.35) * Math.sqrt(sc) : -1;
      }
      const leeSide = side === (lee > 0 ? 1 : 0) && hh === railHull;
      if (leeSide && imm > -0.03 && railT < 0) { railT = t; railImm = imm; railP = { x: sx, y: sy, z: szw, wy }; }
      const bowF = 1 - smooth(0.04, 0.4, t), lean = leeSide ? 1 : 0;
      const railF = smooth(-0.3 * sc, 0.06, imm) * (0.35 + 0.65 * str);
      const collar = wet ? Math.min(1, str * (0.6 + 1.2 * bowF) + 0.6 * railF * lean) : 0;
      const cw = (0.3 + 1.0 * str * (0.4 + bowF) + 0.3 * railF * lean) * sc;
      for (let j = 0; j < 4; j++) {
        const c = COL_C[j], k = (strip * WASH_N + i) * 4 + j;
        cp[k * 3] = wx + ox * c * cw; cp[k * 3 + 1] = wy + 0.04; cp[k * 3 + 2] = wz + oz * c * cw;
        ca[k * 2] = collar * Math.pow(1 - c, 1.4); ca[k * 2 + 1] = 0.4 + 0.6 * (1 - c) * collar;
        // deck water: the deck is flat athwartships at sheer height
        const d = toWorld(xo + sd * hb * DECK_X[j] * (j || tw ? 1 : smooth(0.28, 0.45, t)), fb + 0.01, z), depth = wy - d.y; // full width on the foredeck, side decks only abreast the cockpit
        dp[k * 3] = d.x; dp[k * 3 + 1] = d.y; dp[k * 3 + 2] = d.z;
        da[k * 2] = depth; da[k * 2 + 1] = str;
      }
    }
  }
  for (const g of [wake.colGeo, wake.deckGeo]) { g.attributes.position.needsUpdate = true; g.attributes.aF.needsUpdate = true; }
  FIN.uBoatInv.value.copy(hullCut.inv);
  if (dt > 0) { // the wet line follows the water up at once and dries back down a few centimetres a second
    const nS = HX.length * 2;
    for (let st = 0; st < nS; st++) for (let j = 0; j < 16; j++) {
      const f = Math.max(0, Math.min(WASH_N - 1.001, (j / 15 - 0.03) / 0.95 * (WASH_N - 1))), i0 = Math.floor(f), a = wetT[st * WASH_N + i0], c = wetT[st * WASH_N + i0 + 1];
      const tgt = Math.min(a, c) < -0.9 ? Math.max(a, c) : lerp(a, c, f - i0), k = st * 16 + j;
      FIN.wetH[k] = Math.max(tgt, FIN.wetH[k] - dt * 0.05); FIN.wet[k * 4] = Math.max(0, Math.min(255, Math.round((FIN.wetH[k] + 0.5) / 3 * 255)));
    }
    FIN.uWetT.value.needsUpdate = true;
  }
  // Kelvin arms start where the bow meets the water: on a catamaran from the outer side of each bow, or round the
  // one hull that is still in the water when she flies a hull
  const eL = ent[0][0], eR = tw ? ent[1][1] : ent[0][1];
  const e0 = eL || eR || (tw && (ent[0][1] || ent[1][0])), e1 = eR || eL || e0;
  const l0 = tw && eL && eR ? Math.hypot(eR.x - eL.x, eR.z - eL.z) / 2 : tw ? 0.15 : 0;
  const st = BT.struts ? strutWater(b, simT, dt, bvx, bvz) : null;
  if (e0) updateArms(b, simT, (e0.x + e1.x) / 2, (e0.z + e1.z) / 2, l0);
  else if (st) updateArms(b, simT, st.x, st.z, 0, 0.3); // flying: only the foil strut makes a (small) wave
  else { const bw = toWorld(0, 0, H.z0 + 0.1 * H.loa); updateArms(b, simT, bw.x, bw.z, tw); }
  // spray
  if (dt <= 0) { updateSpray(0); return; }
  const wl = LOWQ ? 0.5 : 1;
  for (let hh = 0; hh < HX.length; hh++) {
    const a0 = ent[hh][0], a1 = ent[hh][1];
    if (!a0 && !a1) { spray.prevImm[hh] = null; continue; } // this hull is flying
    const xo = HX[hh], bowT = Math.min(a0 ? a0.t : 1, a1 ? a1.t : 1), bz = H.z0 + bowT * H.loa, bs = toWorld(xo, H.sheer(bowT), bz), bwy = waveH(bs.x, bs.z), imm = bwy - bs.y;
    const rate = spray.prevImm[hh] === null ? 0 : (imm - spray.prevImm[hh]) / dt; spray.prevImm[hh] = imm;
    spray.slam[hh] = Math.max(spray.slam[hh] * Math.exp(-dt * 6), rate);
    const slam = Math.max(0, spray.slam[hh] - 0.25) * Math.min(1, b.u / (1.5 * Math.sqrt(sc)));
    for (let side = 0; side < 2; side++) {
      const sd = side ? 1 : -1, windward = (side === (lee > 0 ? 0 : 1)) ? 1 : 0.45;
      const n = (str * str * 70 + slam * 160 * str) * windward * dt * wl * Math.sqrt(sc) / HX.length * (tw ? 1.4 : 1);
      let cnt = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
      if (!cnt) continue;
      _hv.set(sd, 0, -0.3).transformDirection(_hm); const ox = _hv.x, oz = _hv.z;
      for (let q = 0; q < cnt; q++) {
        const tt = bowT + Math.random() * 0.06, z = H.z0 + tt * H.loa, w = toWorld(xo + sd * H.halfBeam(tt) * 0.9, 0, z), wy = waveH(w.x, w.z);
        const up = (1 + Math.random() * 2.2) * (0.5 + Math.min(2, slam) * 0.8) * Math.sqrt(sc), out = (0.6 + Math.random() * 1.6) * (0.4 + 0.6 * str) * Math.sqrt(sc);
        const mist = Math.random() < 0.22;
        emitSpray(w.x, wy + 0.05, w.z, bvx + ox * out, up * (mist ? 0.5 : 1), bvz + oz * out,
          mist ? (0.25 + Math.random() * 0.4) * Math.sqrt(sc) : (0.05 + Math.random() * 0.09) * Math.sqrt(sc), mist ? 1.6 + Math.random() : 0.9 + Math.random() * 0.8, mist, wy);
      }
    }
    if (slam > 0.6 && str > 0.3 && simT - spray.sndT > 1.2) { spray.sndT = simT; if (opt.sound) sfx.splash(Math.min(0.5, 0.12 + slam * 0.12)); }
  }
  // spray peeling off the leeward rail where it is in the water
  if (railP && b.u > 0.8) {
    const n = 40 * Math.min(1, railImm * 4 + 0.35) * Math.min(1, b.u / 3) * dt * wl * Math.sqrt(sc);
    let cnt = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    _hv.set(lee, 0.6, 0).transformDirection(_hm); const ox = _hv.x, oz = _hv.z;
    for (let q = 0; q < cnt; q++) {
      const mist = Math.random() < 0.2, sp = 0.6 + Math.random() * 1.4;
      emitSpray(railP.x + (Math.random() - 0.5) * 0.4, Math.max(railP.y, railP.wy) + 0.02, railP.z + (Math.random() - 0.5) * 0.4,
        bvx * 0.9 + ox * sp, 0.8 + Math.random() * 1.6, bvz * 0.9 + oz * sp, mist ? 0.25 + Math.random() * 0.3 : 0.04 + Math.random() * 0.07, mist ? 1.4 : 0.8 + Math.random() * 0.5, mist, railP.wy);
    }
  }
  updateSpray(dt);
}
