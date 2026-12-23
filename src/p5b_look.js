
// ---------- look: optional cinematic grade (one post pass + quarter-res glow) and field of view
// Natural renders straight to the screen as before. Cinematic renders the scene into a half-float target
// (still tone-mapped per material, flagged like an XR target so three keeps ACES on), adds a soft
// diffusion glow, a gentle film grade, vignette and grain; Widescreen adds 2.39:1 bars in landscape.
const FOV0 = 55;
const look = { mode: 'natural', fov: FOV0, life: true, adapt: true, ok: true, rt: null, ga: null, gb: null, bar: 0, t: 0 };
try { Object.assign(look, JSON.parse(localStorage.getItem('openwater.look') || '{}')); } catch (e) { }
look.ok = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
if (!look.ok || !['natural', 'cinematic', 'widescreen'].includes(look.mode)) look.mode = 'natural';
look.fov = Math.min(90, Math.max(30, +look.fov || FOV0));
camera.fov = look.fov; camera.updateProjectionMatrix();
look.life = look.life !== false; look.adapt = look.adapt !== false;
function saveLook() { try { localStorage.setItem('openwater.look', JSON.stringify({ mode: look.mode, fov: look.fov, life: look.life, adapt: look.adapt })); } catch (e) { } }

// ---------- adaptive resolution: when frames get slow, render fewer pixels (down to 60%) so the effects stay on
// without stutter; creep back up when there is headroom. If dropping does not speed frames up (a 30 Hz screen, or the
// CPU is the limit) it is undone and left alone for a minute.
const RES = { base: renderer.getPixelRatio(), scale: 1, acc: 0, n: 0, wait: 0, good: 0, test: null };
function setResScale(s) { RES.scale = Math.round(s * 100) / 100; renderer.setPixelRatio(RES.base * RES.scale); }
function adaptRes(dt) {
  if (!look.adapt) { if (RES.scale !== 1) setResScale(1); return; }
  if (!(dt > 0) || dt >= 0.1 || document.hidden) return; // tab switches and hitches don't count
  RES.acc += dt; RES.n++; RES.wait -= dt;
  if (RES.acc < 2) return;
  const avg = RES.acc / RES.n; RES.acc = 0; RES.n = 0;
  if (RES.test) { // judge the last drop
    if (avg > RES.test.avg * 0.93) { setResScale(RES.test.scale); RES.wait = 60; } else RES.wait = 6;
    RES.test = null; RES.good = 0; return;
  }
  if (avg > 1 / 45 && RES.scale > 0.6 && RES.wait <= 0) { RES.test = { avg, scale: RES.scale }; setResScale(Math.max(0.6, RES.scale - 0.1)); }
  else if (avg < 1 / 57 && RES.scale < 1) { if (++RES.good >= 3) { RES.good = 0; setResScale(Math.min(1, RES.scale + 0.05)); RES.wait = 4; } }
  else RES.good = 0;
}

const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); postQuad.frustumCulled = false; postScene.add(postQuad);
const POST_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const postMat = (fs, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: POST_V, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false });
// bright-pass + 4-tap box downsample: highlights glow strongly, the whole frame a little (diffusion filter)
const glowDown = postMat(`
  uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv;
  vec3 clean(vec3 c){ return any(isnan(c)) ? vec3(0.0) : any(isinf(c)) ? vec3(1.0) : clamp(c, 0.0, 1.0); }
  vec3 tap(vec2 o){ vec3 c = texture2D(tSrc, vUv + o * uPx).rgb; c = clean(c); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return c * (0.05 + 1.1 * smoothstep(0.6, 1.0, l)); }
  void main(){ gl_FragColor = vec4((tap(vec2(-1.0,-1.0)) + tap(vec2(1.0,-1.0)) + tap(vec2(-1.0,1.0)) + tap(vec2(1.0,1.0))) * 0.25, 1.0); }`,
  { tSrc: { value: null }, uPx: { value: new THREE.Vector2() } });
// sun shafts: march from each pixel toward the sun across the quarter-res bright pass. Bright sky around the sun streams
// outward; sails, masts, rigging, land and clouds in front of it leave dark gaps, so light fans out past them
const sunRays = postMat(`
  uniform sampler2D tSrc; uniform vec2 uSunP; uniform float uAsp; varying vec2 vUv;
  void main(){ vec2 dv=(uSunP-vUv)/${LOWQ ? 16 : 26}.0; vec2 p=vUv; float w=1.0; vec3 c=vec3(0.0);
    for(int i=0;i<${LOWQ ? 16 : 26};i++){ vec2 q=clamp(p,0.0,1.0); float m=exp(-length((q-uSunP)*vec2(uAsp,1.0))*7.0); // only light from near the sun
      c+=texture2D(tSrc,q).rgb*w*m; w*=0.95; p+=dv; }
    gl_FragColor=vec4(c*0.045,1.0); }`,
  { tSrc: { value: null }, uSunP: { value: new THREE.Vector2() }, uAsp: { value: 1 } });
// 9-tap gaussian in 5 bilinear fetches
const glowBlur = postMat(`
  uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
  void main(){ vec2 a = uDir * 1.3846, b = uDir * 3.2308;
    vec3 c = texture2D(tSrc, vUv).rgb * 0.2270 + (texture2D(tSrc, vUv + a).rgb + texture2D(tSrc, vUv - a).rgb) * 0.3162 + (texture2D(tSrc, vUv + b).rgb + texture2D(tSrc, vUv - b).rgb) * 0.0703;
    gl_FragColor = vec4(c, 1.0); }`,
  { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
// veiling glare: how much bright light is in view (8×8 taps of the glow), eased over about a second so
// the wash-out when you look toward the sun swells and fades gently instead of flickering as the boat rocks
const veilAvg = postMat(`
  uniform sampler2D tSrc; varying vec2 vUv;
  void main(){ vec3 c = vec3(0.0); for (int j = 0; j < 8; j++) for (int i = 0; i < 8; i++) c += texture2D(tSrc, (vec2(float(i), float(j)) + 0.5) / 8.0).rgb;
    gl_FragColor = vec4(c / 64.0, 1.0); }`, { tSrc: { value: null } });
const veilEase = postMat(`
  uniform sampler2D tPrev, tCur; uniform float uK; varying vec2 vUv;
  void main(){ gl_FragColor = vec4(mix(texture2D(tPrev, vec2(0.5)).rgb, texture2D(tCur, vec2(0.5)).rgb, uK), 1.0); }`,
  { tPrev: { value: null }, tCur: { value: null }, uK: { value: 1 } });
const grade = postMat(`
  uniform sampler2D tSrc, tGlow, tVeil, tRays; uniform float uRayK, uAsp, uTime, uBar, uGlow, uVeil, uNight; uniform vec2 uRes; varying vec2 vUv;
  vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main(){
    vec2 d = vUv - 0.5; vec2 da = d * vec2(uAsp, 1.0); float r = length(da) / length(vec2(uAsp, 1.0) * 0.5);
    vec2 ca = d * 0.0022 * r * r;                       // faint lens fringing toward the corners
    vec3 c = vec3(texture2D(tSrc, vUv - ca).r, texture2D(tSrc, vUv).g, texture2D(tSrc, vUv + ca).b);
    c = any(isnan(c)) ? vec3(0.0) : any(isinf(c)) ? vec3(1.0) : c; // a stray NaN/inf pixel stays one pixel, as on screen
    c += texture2D(tGlow, vUv).rgb * uGlow + max(texture2D(tVeil, vec2(0.5)).rgb - 0.03, 0.0) * uVeil; // glow + eased veiling glare
    if (uRayK > 0.0) c += texture2D(tRays, vUv).rgb * uRayK;
    c = toSRGB(c);
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.42 * smoothstep(0.04, 0.3, l) * (1.0 - 0.6 * uNight)); // filmic contrast, sparing the darks
    l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, 1.06 - 0.25 * uNight);          // a touch richer by day, calmer at night
    vec3 sh = vec3(-0.03, 0.008, 0.04), hi = vec3(0.045, 0.014, -0.035);
    c += sh * (1.0 - l) * (1.0 - l) + hi * l * l;        // cool shadows, warm highlights
    c = c * 0.97 + 0.01;                                // soft film black
    c *= mix(1.0, smoothstep(1.3, 0.2, r), 0.5 - 0.15 * uNight); // vignette
    float g = hash(floor(gl_FragCoord.xy) + fract(uTime * 7.31) * 911.0) - 0.5;
    c += g * 0.026 * (1.0 - 0.7 * l) * (0.35 + 0.65 * smoothstep(0.02, 0.12, l)); // grain: mid-tones and shadows, not pure black
    float y = abs(vUv.y - 0.5) * 2.0;                    // letterbox
    c *= 1.0 - smoothstep(1.0 - uBar - 1.5 / uRes.y, 1.0 - uBar, y);
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`,
  { tSrc: { value: null }, tGlow: { value: null }, tVeil: { value: null }, tRays: { value: null }, uRayK: { value: 0 }, uVeil: { value: 3.2 }, uAsp: { value: 1 }, uTime: { value: 0 }, uBar: { value: 0 }, uGlow: { value: 0.4 }, uNight: { value: 0 }, uRes: { value: new THREE.Vector2() } });

function lookTargets() {
  const v = renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(1, v.x), h = Math.max(1, v.y);
  if (!look.rt) {
    look.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: Math.min(4, renderer.capabilities.maxSamples || 0) });
    look.rt.texture.colorSpace = THREE.LinearSRGBColorSpace; look.rt.isXRRenderTarget = true; // three then tone-maps into it and writes this (linear) colour space
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    look.ga = new THREE.WebGLRenderTarget(1, 1, o); look.gb = new THREE.WebGLRenderTarget(1, 1, o);
    look.va = new THREE.WebGLRenderTarget(1, 1, o); look.ra = new THREE.WebGLRenderTarget(1, 1, o); look.vb = [new THREE.WebGLRenderTarget(1, 1, o), new THREE.WebGLRenderTarget(1, 1, o)]; look.vi = 0; look.v0 = true;
  }
  if (look.rt.width !== w || look.rt.height !== h) look.rt.setSize(w, h);
  const gw = Math.max(1, Math.round(w / 4)), gh = Math.max(1, Math.round(h / 4));
  if (look.ga.width !== gw || look.ga.height !== gh) { look.ga.setSize(gw, gh); look.gb.setSize(gw, gh); look.ra.setSize(gw, gh); }
}
function pass(mat, target) { postQuad.material = mat; renderer.setRenderTarget(target); renderer.render(postScene, postCam); }
const _dbs = new THREE.Vector2(), _sunP = new THREE.Vector3(), _camD = new THREE.Vector3();
function present(dt) {
  seaCull();
  U.uPxH.value = renderer.getDrawingBufferSize(_dbs).y;
  if (look.mode === 'natural') { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  lookTargets(); look.t += dt || 0.016;
  const W = look.rt.width, H = look.rt.height, asp = W / H;
  const barT = look.mode === 'widescreen' && asp > 1.15 ? Math.max(0, 1 - asp / 2.39) : 0;
  look.bar += (barT - look.bar) * Math.min(1, (dt || 1) * 2.5);
  renderer.setRenderTarget(look.rt); renderer.render(scene, camera);
  glowDown.uniforms.tSrc.value = look.rt.texture; glowDown.uniforms.uPx.value.set(1 / W, 1 / H); pass(glowDown, look.ga);
  { // sun shafts, while the sun is up and on (or just off) the screen
    const s = U.uSun.value, p = _sunP.copy(s).multiplyScalar(5000).add(camera.position).project(camera);
    camera.getWorldDirection(_camD); const face = _camD.dot(s);
    const off = Math.max(Math.abs(p.x), Math.abs(p.y)) - 1;
    const k = face > 0 ? smooth(-0.02, 0.03, s.y) * (1 - smooth(0.0, 0.5, off)) * (1 - 0.6 * smooth(0.25, 0.75, s.y)) * U.uRays.value : 0;
    grade.uniforms.uRayK.value = k;
    if (k > 0) { sunRays.uniforms.tSrc.value = look.ga.texture; sunRays.uniforms.uSunP.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5); sunRays.uniforms.uAsp.value = asp; pass(sunRays, look.ra); grade.uniforms.tRays.value = look.ra.texture; }
  }
  const gw = look.ga.width, gh = look.ga.height, n = LOWQ ? 1 : 2;
  for (let i = 0; i < n; i++) {
    glowBlur.uniforms.tSrc.value = look.ga.texture; glowBlur.uniforms.uDir.value.set((i + 1) / gw, 0); pass(glowBlur, look.gb);
    glowBlur.uniforms.tSrc.value = look.gb.texture; glowBlur.uniforms.uDir.value.set(0, (i + 1) / gh); pass(glowBlur, look.ga);
  }
  veilAvg.uniforms.tSrc.value = look.ga.texture; pass(veilAvg, look.va);
  const prev = look.vb[look.vi], next = look.vb[look.vi ^= 1];
  veilEase.uniforms.tPrev.value = prev.texture; veilEase.uniforms.tCur.value = look.va.texture;
  veilEase.uniforms.uK.value = look.v0 ? 1 : 1 - Math.exp(-Math.min(dt || 0.016, 1) / 1.2); look.v0 = false; pass(veilEase, next);
  const u = grade.uniforms; u.tVeil.value = next.texture;
  u.tSrc.value = look.rt.texture; u.tGlow.value = look.ga.texture; u.uAsp.value = asp; u.uTime.value = look.t; u.uBar.value = look.bar;
  u.uNight.value = U.uNight.value; u.uRes.value.set(W, H);
  pass(grade, null);
}

// ---------- look panel
const LOOK_NAMES = { natural: 'Natural', cinematic: 'Cinematic', widescreen: 'Widescreen' };
const fovName = f => f < 42 ? 'narrow, like a long lens' : f < 50 ? 'a little narrower' : f <= 60 ? (f === FOV0 ? 'standard' : 'close to standard') : f < 72 ? 'a little wider' : 'wide, like a wide-angle lens';
function setLook(m) { if (!look.ok && m !== 'natural') { toast('This device cannot show the cinematic look'); return; } look.mode = m; look.bar = 0; look.v0 = true; saveLook(); syncLook(); }
function setFov(f) { look.fov = f; camera.fov = f; camera.updateProjectionMatrix(); saveLook(); syncLook(); }
function toggleLook() { const p = $('look'); p.hidden = !p.hidden; if (!p.hidden) { $('wx').hidden = true; syncLook(); } }
function syncLook() {
  document.querySelectorAll('#lookSeg button').forEach(b => { b.classList.toggle('on', b.dataset.look === look.mode); b.disabled = !look.ok && b.dataset.look !== 'natural'; });
  $('lookNote').textContent = { natural: 'The plain picture, no film grade.', cinematic: 'A soft film grade: gentle glow around bright light, cooler shadows, warmer highlights, a vignette and fine grain.', widescreen: 'The cinematic grade framed at 2.39:1 with black bars (only when the screen is wider than tall).' }[look.mode] + (look.ok ? '' : ' This device cannot show the cinematic looks.');
  $('fovR').value = look.fov; $('lFov').textContent = `${look.fov}° · ${fovName(look.fov)}`;
  $('lifeB').classList.toggle('on', look.life); $('adaptB').classList.toggle('on', look.adapt);
  $('optNote').textContent = (look.life ? 'Camera life on: the view follows the boat on a soft spring with a slow hand-held drift. ' : 'Camera life off: the view is locked to the boat. ')
    + (look.adapt ? `Auto resolution on${RES.scale < 1 ? `, drawing at ${Math.round(RES.scale * 100)}% to keep it smooth` : ''}.` : 'Auto resolution off: always full sharpness.');
}
document.querySelectorAll('#lookSeg button').forEach(b => b.onclick = () => setLook(b.dataset.look));
$('fovR').addEventListener('input', () => { lastInput = performance.now(); setFov(+$('fovR').value); });
$('fovReset').onclick = () => { setFov(FOV0); toast('Field of view back to standard'); };
$('lifeB').onclick = () => { look.life = !look.life; saveLook(); syncLook(); };
$('adaptB').onclick = () => { look.adapt = !look.adapt; saveLook(); syncLook(); };
$('lookClose').onclick = toggleLook; $('bLook').onclick = toggleLook;
