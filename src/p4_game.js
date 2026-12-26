// ---------- lights
const sunLight = new THREE.DirectionalLight(0xffffff, 3); sunLight.castShadow = true;
sunLight.shadow.mapSize.set(LOWQ ? 1024 : 2048, LOWQ ? 1024 : 2048); Object.assign(sunLight.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 120 });
sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.03;
scene.add(sunLight, sunLight.target);
const moonLight = new THREE.DirectionalLight(0xbcd0ff, 0); scene.add(moonLight, moonLight.target);
scene.environment = skyRT.texture;

// ---------- state
let seed = 7, rng;
const B = newBoat();
let simT = 0, hours = 9, daySpeed = 10, voyage = 1, running = false, started = false;
const track = [];
const opt = { autoTrim: false, helm: false, helmTarget: 0, view: 'chase', hud: true, hints: true, sound: true };
function sunDirAt(h, dec) {
  const lat = MAP.lat * D2R, d = dec * D2R, H = (h - 12) * 15 * D2R;
  const el = Math.asin(Math.sin(lat) * Math.sin(d) + Math.cos(lat) * Math.cos(d) * Math.cos(H));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(d) * Math.cos(lat)) + Math.PI;
  return [Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)];
}
function startPosition() {
  if (MAP.startPos) { B.x = MAP.startPos.x; B.z = MAP.startPos.z; B.heading = MAP.startPos.h; B.u = 1.5; B.main = 0.45; B.jib = 0.5; return; }
  const I = ISL[0], wf = windMeanFrom;
  // put the boat in the lee of the start island, heading out on a reach
  for (const da of [180, 150, 210, 120, 240, 90, 270]) {
    const a = (wf + da) * D2R, dx = Math.sin(a), dz = -Math.cos(a);
    let r = 0, clear = 0;
    while (r < 12000) { r += 50; if (depthAt(I.x + dx * r, I.z + dz * r) < -14) { clear += 50; if (clear > 600) break; } else clear = 0; }
    if (r < 12000) { B.x = I.x + dx * (r - 250); B.z = I.z + dz * (r - 250); break; }
  }
  const away = Math.atan2(B.x - ISL[0].x, -(B.z - ISL[0].z)) * R2D;
  const h1 = (wind.from + 95) % 360, h2 = (wind.from + 265) % 360;
  B.heading = Math.abs(angDiff(h1, away)) < Math.abs(angDiff(h2, away)) ? h1 : h2;
  B.u = 1.5; B.main = 0.45; B.jib = 0.5;
}

// ---------- save / load (one viewer's convenience)
const saveKey = () => MAP_ID === 'adriatic' ? 'openwater.voyage.v1' : 'openwater.voyage.v1.' + MAP_ID;
function save() { if (!started || MAP.dock) return; try { localStorage.setItem(saveKey(), JSON.stringify({ x: B.x, z: B.z, heading: B.heading, hours, simT, main: B.main, jib: B.jib, reef: B.reef, track: track.slice(-600) })); } catch (e) { } }
function loadSave() { if (MAP.dock) return null; try { return JSON.parse(localStorage.getItem(saveKey()) || 'null'); } catch (e) { return null; } }

// ---------- sky update
const sky = { el: 0, lastCube: -1, sun: [0, 1, 0], exposure: 1 };
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
function updateSky(force) {
  const s = sunDirAt(hours, MAP.dec), m = sunDirAt(hours + 9.5, -4);
  sky.sun = s; sky.el = Math.asin(s[1]) * R2D;
  U.uSun.value.set(...s); U.uMoon.value.set(...m);
  const T = transJ(s), Tc = transJ(sunDirAt(hours + (s[1] < 0.2 ? 0.15 : 0), MAP.dec).map((v, i) => i === 1 ? v + 0.035 : v));
  const vis = smooth(-0.012, 0.01, s[1]) * (1 - 0.8 * smooth(0.5, 1, wxs.cloud)) * (1 - 0.5 * wxs.mist);
  U.uSunCol.value.set(T[0] * vis, T[1] * vis, T[2] * vis);
  U.uCloudSun.value.set(...Tc.map(v => v * smooth(-0.07, 0.0, s[1]) * (1 - 0.6 * smooth(0.45, 1, wxs.cloud))));
  // cirrus ride several km up: they catch the sun a while after it has set below the sea horizon
  const Ti = transJ(sunDirAt(hours + (s[1] < 0.25 ? 0.3 : 0), MAP.dec).map((v, i) => i === 1 ? v + 0.05 : v));
  U.uCirSun.value.set(...Ti.map(v => v * smooth(-0.11, -0.01, s[1]) * (1 - 0.7 * smooth(0.5, 1, wxs.cloud))));
  { // the stars turn about the celestial pole (north, raised by the latitude)
    const la = MAP.lat * D2R; _starM.makeRotationAxis(_starAx.set(0, Math.sin(la), -Math.cos(la)), -(hours - 12) * 15 * D2R); U.uStarRot.value.setFromMatrix4(_starM);
  }
  const night = 1 - smooth(-0.16, -0.02, s[1]);
  U.uNight.value = night;
  const mUp = smooth(-0.02, 0.06, m[1]), mLit = 0.5 - 0.5 * (s[0] * m[0] + s[1] * m[1] + s[2] * m[2]); // lit fraction of the moon
  U.uMoonCol.value.set(0.85 * mUp, 0.88 * mUp, 0.95 * mUp).multiplyScalar(1 - 0.75 * smooth(0.6, 1, wxs.cloud));
  sky.moonLit = mLit;
  const dirs = [[0, 1, 0], [1, 0.12, 0], [-1, 0.12, 0], [0, 0.12, 1], [0, 0.12, -1], [0.7, 0.5, 0.7], [-0.7, 0.5, -0.7]].map(d => { const l = Math.hypot(...d); return d.map(v => v / l); });
  const cs = dirs.map(d => atmJ(d, s));
  const avg = [0, 1, 2].map(c => cs.reduce((a, v) => a + v[c], 0) / cs.length + [0.001, 0.0016, 0.0034][c] * night);
  U.uZen.value.set(...cs[0].map((v, c) => v + [0.001, 0.0016, 0.0034][c] * night));
  U.uAmb.value.set(...avg.map(v => v * 1.1 + 0.0004 * mUp));
  sunLight.color.setRGB(T[0], T[1], T[2]); U.uCloudB.value = Math.max(0.05, cloudShadeAt(B.x - O.x, 1, B.z - O.z)); sunLight.intensity = U.uSunE.value * vis * U.uCloudB.value; // cloud shadow on the boat
  moonLight.intensity = 0.0035 * mUp * night;
  const L = lum(avg) + lum(T) * vis * 0.25 * Math.max(s[1], 0) + 0.0006 * mUp;
  const target = Math.min(16, Math.max(0.55, 0.3 * Math.pow(L, -0.62)));
  sky.exposure = force ? target : lerp(sky.exposure, target, 0.15);
  renderer.toneMappingExposure = sky.exposure;
  for (const g of glowMats) g.uniforms.uNight.value = 1 - smooth(-0.08, 0.1, s[1]);
  if (BT && BT.glow) { const n = 1 - smooth(-0.1, 0.06, s[1]); for (const m of BT.glow) m.emissive.setRGB(1.0 * n, 0.62 * n, 0.3 * n).multiplyScalar(m.userData.gk || 0.035); for (const m of BT.lamps || []) m.emissive.setRGB(1.0 * n, 0.8 * n, 0.55 * n).multiplyScalar(m.userData.lk || 1); for (const l of BT.lights || []) l.intensity = 1.8 * n * (l.userData.k || 1); }
  const t = performance.now();
  if (force || t - sky.lastCube > (LOWQ ? 900 : 400)) { sky.lastCube = t; skyRefresh(force); } else skyFace();
}
const glowMats = [navMat];
const _starM = new THREE.Matrix4(), _starAx = new THREE.Vector3();

// ---------- boats
const BOAT_INFO = {
  cruiser: { name: 'Cruiser 31', short: 'Nimble family cruiser. Quick to turn, easy to handle.' },
  jclass: { name: 'J-class sloop', short: '40 m 1930s racing legend. Fast, heavy, slow to turn.' },
  garcia: { name: 'Aluminium explorer 45', short: 'Expedition yacht in the Garcia style. Tough, shallow draft, made for ice.' },
  cat: { name: 'Racing cat 17', short: 'Tiny, light twin-hull racer. Very fast, flies a hull in a breeze, can capsize.' },
  ac75: { name: 'AC75 foiler', short: '75 ft foiling race boat. Lifts onto her foils in a breeze and flies at 30–45 kn.' },
  surf: { name: 'Windsurfer', short: 'Just a board, a sail and you. Skims over the water in a breeze, carve and flip the sail to gybe.' },
};
let BOAT_ID = 'cruiser';
function selectBoatModel(id) {
  setBoatModel(id); BOAT_ID = BT.id;
  const sh = BT.shadow; Object.assign(sunLight.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh, near: 1, far: sh * 8 }); sunLight.shadow.camera.updateProjectionMatrix();
  cam.dist = BT.cam.dist; resetWake();
  Object.assign(B, { st: 1, lean: 0, need: 0, plane: 0, over: 0, under: 0, upT: 0, fall: null, man: null, done: null });
  Object.assign(B, { main: BOAT.cat ? 1 : 0.5, jib: BOAT.cat ? 1 : 0.5, reef: 0, boom: 0, jibAng: 0, heel: 0, heelRate: 0, capsized: false, capT: 0, fly: 0, crewX: 0, arm: [0, 0], lift: 0, fh: 0, splash: 0, load: 0 });
  if (BOAT.surf) surfReady();
  surfUi();
  try { localStorage.setItem('openwater.boat', BOAT_ID); } catch (e) { }
}
// ---------- weather settings
function weatherDefaults() { const sd = SEA_DEF[MAP_ID] || [0.5, 0.5, 0.45]; Object.assign(weather, { sea: sd[0], swell: sd[1], gust: sd[2], mode: 'natural', kn: Math.round(MAP.wind.base + MAP.wind.amp * 0.5), from: Math.round(windMeanFrom / 5) * 5, vary: MAP.vary, cloud: MAP.defCloud, vis: Math.round(1 / MAP.fog / 1000), sky: 'fair', changing: true }); }
const wxKey = () => 'openwater.weather.' + MAP_ID;
function loadWeather() { try { const w = JSON.parse(localStorage.getItem(wxKey()) || 'null'); if (w) Object.assign(weather, w); } catch (e) { } }
function saveWeather() { try { localStorage.setItem(wxKey(), JSON.stringify(weather)); } catch (e) { } }
// sky moods: 'fair' uses the cloud and visibility sliders, the others are presets. With "changing" on the mood moves on
// by itself (each lasts 1.5–4 game hours, with odds that suit the map, mist mostly in the morning) and the sky eases
// from one to the next over a quarter of an hour; a mood picked by hand arrives in a few seconds.
const MOODS = { overcast: { cloud: 0.94, vis: 9, rain: 0, mist: 0.12 }, mist: { cloud: 0.75, vis: 0.45, rain: 0, mist: 1 }, rain: { cloud: 1, vis: 2.5, rain: 0.7, mist: 0.3 } };
const MOOD_ODDS = { adriatic: [0.62, 0.14, 0.1, 0.14], arctic: [0.45, 0.2, 0.25, 0.1], tropic: [0.7, 0.06, 0.04, 0.2], odyssey: [0.6, 0.15, 0.15, 0.1] };
const MOOD_IDS = ['fair', 'overcast', 'mist', 'rain'];
const wxs = { cloud: 0.35, vis: 19, rain: 0, mist: 0, cirrus: 0.5, fast: 0 }; // what the sky shows now
let moodUntil = 0;
function moodTarget() { return MOODS[weather.sky] || { cloud: weather.cloud, vis: weather.vis, rain: 0, mist: 0 }; }
function moodLen() { return (1.5 + Math.random() * 2.5) * 3600 / daySpeed * (weather.sky === 'rain' && MAP_ID === 'tropic' ? 0.4 : 1); }
function pickMood() {
  const o = MOOD_ODDS[MAP_ID] || MOOD_ODDS.adriatic, h = ((hours % 24) + 24) % 24;
  let r = Math.random(), i = 0; while (i < 3 && r > o[i]) r -= o[i++];
  let m = MOOD_IDS[i]; if (m === 'mist' && (h < 3 || h > 11)) m = 'fair'; // sea mist burns off by late morning
  if (m === weather.sky && m !== 'fair') m = 'fair';
  weather.sky = m; moodUntil = simT + moodLen(); saveWeather();
  if (typeof syncWeather === 'function' && !$('wx').hidden) syncWeather(true);
}
function snapWeather() { Object.assign(wxs, moodTarget()); moodUntil = simT + moodLen(); applyWeather(); }
function updateMood(dtR, dtS) {
  if (moodUntil - simT > 4 * 3600 / daySpeed) moodUntil = simT + moodLen(); // after a restart (simT back to 0)
  if (weather.changing && simT > moodUntil) pickMood();
  const T = moodTarget(), k = 1 - Math.exp(-(wxs.fast > 0 ? dtR / 1.2 : dtS / 150));
  wxs.fast -= dtR;
  for (const c of ['cloud', 'vis', 'rain', 'mist']) wxs[c] += (T[c] - wxs[c]) * k;
  wxs.cirrus = Math.max(0, Math.min(1, MAP.cirrus + 0.45 * fbm(simT / 2400, 7.7, 31, 2)));
  applyWeather();
}
function applyWeather() {
  U.uCover.value = lerp(0.82, 0.06, wxs.cloud);
  U.uCloudK.value = 0.62 * (1 - smooth(0.6, 0.95, wxs.cloud)); // patchy cloud shadows; under full overcast the light is already flat
  U.uFogD.value = 1 / (wxs.vis * 1000);
  U.uMist.value = Math.max(wxs.mist * 0.85, wxs.rain * 0.7);
  U.uHazeH.value = lerp(HAZE_H, 38, wxs.mist); // sea mist hugs the water: masts and hilltops rise out of it
  U.uRain.value = wxs.rain;
  U.uCirrus.value = wxs.cirrus * (1 - smooth(0.55, 0.9, wxs.cloud));
  U.uRays.value = 1 - wxs.mist;
}
// ---------- world build / teardown
let ripTex = null, atlasTex = null;
function clearWorld() {
  world.traverse(o => { if (o.geometry && !(OCEAN_GEO && (o.geometry === OCEAN_GEO.near || o.geometry === OCEAN_GEO.far))) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); });
  world.clear(); glowPts.length = 0; glowMats.length = 1; iceSmall = null;
  if (ripTex) ripTex.dispose(); if (atlasTex) atlasTex.dispose();
  for (const I of ISL) { I.H = null; I.group = null; I.base = null; I.dTiles = null; I.parts = null; I.split = false; I.wholeD = undefined; }
  DET.mat = null; DET.gen = null;
}
function build(id) {
  clearWorld();
  MAP_ID = MAPS[id] ? id : 'adriatic'; MAP = MAPS[MAP_ID]; ISL = MAP.islands;
  rng = mulberry(seed + MAP_ID.length * 97);
  windMeanFrom = lerp(MAP.windFrom[0], MAP.windFrom[1], rng());
  MAP.defCloud = (0.82 - lerp(MAP.cover[0], MAP.cover[1], rng())) / 0.74;
  MAP.cirrus = lerp(0.25, 0.8, rng());
  weatherDefaults(); loadWeather(); snapWeather();
  setupWaves(rng, weather.mode === 'custom' ? weather.from : windMeanFrom);
  buildIslandData();
  ripTex = makeRippleTex(rng);
  atlasTex = buildIslands(rng);
  HB.built = false; HB.nbs.length = 0; if (MAP.dock) buildHarbour();
  detailReset();
  if (MAP.style === 'greek') buildMyth(rng);
  buildBergs(rng);
  resetLife();
  buildOcean(ripTex, atlasTex);
  buildMonsters(rng);
  setWaterTex(ripTex);
  const gm = glowMaterial(); glowMats.push(gm);
  for (const I of ISL) { const l = glowPts.filter(g => g.isl === I); if (l.length) I.group.add(glowPoints(l, gm)); }
  wind.lastT = undefined; wind.gx = wind.gz = 0;
  hours = MAP.start;
  wind.base = windBase(hours, 0);
  Hs = seaTarget(); Hsw = weather.swell; waveT = undefined; LEE.list = [];
  chart.img = null;
  try { localStorage.setItem('openwater.map', MAP_ID); } catch (e) { }
}
function teleportTo(x, z) {
  if (depthAt(x, z) > -3) { toast('That spot is land or too shallow — pick open water'); return false; }
  B.x = x; B.z = z; B.v = 0; B.r = 0; B.aground = false; track.push(null);
  O.x = Math.round(x / 500) * 500; O.z = Math.round(z / 500) * 500; resetWake(); camHeading = B.heading * D2R;
  lifeTeleport(); save();
  toast('Teleported · ' + where()); return true;
}
function resetBoat() {
  Object.assign(B, newBoat()); if (BOAT.cat) B.main = B.jib = 1; simT = 0; hours = MAP.start; track.length = 0; resetWake();
  updateWind(hours, 0, O); startPosition();
  O.x = Math.round(B.x / 500) * 500; O.z = Math.round(B.z / 500) * 500; camHeading = B.heading * D2R;
  if (BOAT.surf) surfReady();
}

// ---------- input
const keys = {};
let rudderHold = false, lastInput = performance.now();
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
  const k = e.key.toLowerCase(); lastInput = performance.now();
  if (k === 'f' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { toggleFull(); return; }
  if (!started) { if (k === 'enter' || k === ' ') { $('go').click(); e.preventDefault(); } return; }
  keys[k] = true;
  if (['arrowleft', 'arrowright', 'a', 'd'].includes(k)) rudderHold = false;
  if (HB.on && dockKey(k, e)) { if (k.startsWith('arrow') || k === ' ') e.preventDefault(); return; }
  if (k === 'm') toggleChart();
  if (k === 'v') toggleView();
  if (k === 'h') toggleHud();
  if (k === 't') toggleHelm();
  if (k === 'y') toggleAutoTrim();
  if (k === 'r') cycleReef();
  if (k === ' ' && !e.repeat) surfButton();
  if (k === 'x') toggleWeather();
  if (k === 'l') toggleLook();
  if (k === 'escape') { if (!$('hbP').hidden) toggleHarbour(); else if (!$('chart').hidden) toggleChart(); else if (!$('wx').hidden) toggleWeather(); else if (!$('look').hidden) toggleLook(); }
  if ('1234'.includes(k) && k.length === 1) setVoyage([1, 2, 4, 8]['1234'.indexOf(k)]);
  if (k.startsWith('arrow') || k === ' ') e.preventDefault();
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
function dockKey(k, e) { // harbour mode keys; true = handled here
  if (['a', 'd', 'arrowleft', 'arrowright'].includes(k)) { if (!e.repeat && !e.shiftKey) hbNudge(k === 'd' || k === 'arrowright' ? 1 : -1); HB.centre = false; return true; }
  if (k === 'v') { toggleView(); return true; }
  if (k === 'o') { setView(opt.view === 'top' ? 'helm' : 'top'); return true; }
  if (k === 'b') { toggleHarbour(); return true; }
  if (k === '1') { hbLinesKey(); return true; }
  if (k === '2') { hbLazyKey(); return true; }
  if (k === 'm') { toast('No chart needed in the harbour. Press B for the harbour settings'); return true; }
  return ['3', '4', 'r', 't', 'y', 'w', 's', 'q', 'e', 'n', 'c', 'arrowup', 'arrowdown', ' '].includes(k);
}
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const cam = { yaw: 0.35, pitch: 0.2, dist: 30, hy: 0, hp: 0, follow: 0, drag: null };
const touches = new Map(); let pinch0 = 0, pinchD = 0;
canvas.addEventListener('contextmenu', e => { if (HB.on) e.preventDefault(); });
canvas.addEventListener('pointerdown', e => { if (HB.on && e.button === 2) { HB.wdrag = e.clientX; canvas.setPointerCapture(e.pointerId); return; } touches.set(e.pointerId, [e.clientX, e.clientY]); cam.drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); lastInput = performance.now(); $('tr').classList.remove('open');
  if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); pinchD = cam.dist; } });
canvas.addEventListener('pointercancel', e => { touches.delete(e.pointerId); if (!touches.size) cam.drag = null; });
canvas.addEventListener('pointermove', e => {
  if (HB.wdrag != null) { HB.wheel = Math.max(-0.6, Math.min(0.6, HB.wheel + (e.clientX - HB.wdrag) / 420 * 0.6)); HB.wdrag = e.clientX; HB.wheelV = 0; HB.centre = false; return; }
  if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0 > 10) cam.dist = Math.max(BT.cam.dist * 0.3, Math.min(BT.cam.dist * 5, pinchD * pinch0 / d)); return; }
  if (!cam.drag) return; const dx = e.clientX - cam.drag[0], dy = e.clientY - cam.drag[1]; cam.drag = [e.clientX, e.clientY];
  if (opt.view === 'chase') { cam.yaw -= dx * 0.005; cam.pitch = Math.max(-0.05, Math.min(1.3, cam.pitch + dy * 0.004)); }
  else { cam.hy -= dx * 0.004; cam.hp = Math.max(-0.6, Math.min(0.8, cam.hp - dy * 0.004)); HB.lookT = performance.now(); }
});
canvas.addEventListener('pointerup', e => { if (HB.wdrag != null && e.button === 2) { HB.wdrag = null; return; } touches.delete(e.pointerId); if (touches.size === 1) cam.drag = [...touches.values()][0]; else if (!touches.size) cam.drag = null; });
canvas.addEventListener('wheel', e => { cam.dist = Math.max(BT.cam.dist * 0.3, Math.min(BT.cam.dist * 5, cam.dist * Math.exp(e.deltaY * 0.001))); e.preventDefault(); }, { passive: false });

function setView(v) { opt.view = v; camera.near = v === 'helm' ? 0.05 : 0.3; camera.updateProjectionMatrix(); cam.hy = 0; cam.hp = -0.2; HB.lookT = -1e9; toast({ helm: BOAT.surf ? 'On the board' : 'At the helm', chase: BOAT.surf ? 'Following the surfer' : 'Following the boat', top: 'Looking down from above' }[v]); syncButtons(); }
function toggleView() { const o = HB.on ? ['helm', 'chase', 'top'] : ['chase', 'helm']; setView(o[(o.indexOf(opt.view) + 1) % o.length]); }
function toggleHud() { opt.hud = !opt.hud; $('hud').classList.toggle('off', !opt.hud); $('bShow').hidden = opt.hud; $('tr').classList.remove('open'); }
function toggleHelm() { opt.helm = !opt.helm; opt.helmTarget = B.heading; toast(opt.helm ? `Autohelm holding ${Math.round(B.heading)}° — A/D to adjust` : 'Autohelm off — you have the helm'); syncButtons(); }
function toggleAutoTrim() { opt.autoTrim = !opt.autoTrim; toast(BOAT.surf ? (opt.autoTrim ? 'Easy mode: the sail power looks after itself' : 'You control the sail power') : opt.autoTrim ? 'Sails trim themselves' : 'You are trimming the sails'); syncButtons(); }
function cycleReef() { B.reef = (B.reef + 1) % 3; toast((BOAT.surf ? ['Big sail, 8.4 m²', 'Medium sail, 6.7 m²', 'Small sail, 5.2 m²'] : BOAT.foil ? ['Big jib (J1), main full power', 'Mid jib (J2), main flattened', 'Small jib (J3), main twisted off'] : ['Full sail', 'One reef in', 'Two reefs in'])[B.reef]); syncButtons(); }
function setVoyage(v) { voyage = v; syncButtons(); toast(v === 1 ? 'Real time' : `Time passes ${v}× faster`); }

// ---------- windsurfer controls: A/D (or the left pad) turn the board, W/S (or the right slider) set the sail's power,
// Space (or the button) tacks or gybes. surfIn holds what the touch pads ask for (steer −1 … 1).
const surfIn = { steer: 0, held: false };
function surfInput(dt) {
  const st = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) || surfIn.steer, ms = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  let want = st * 0.6 * (keys.shift ? 0.5 : 1);
  if (opt.helm) {
    opt.helmTarget = (opt.helmTarget + st * 25 * dt + 360) % 360;
    want = Math.max(-0.4, Math.min(0.4, angDiff(B.heading, opt.helmTarget) * 0.03 - B.r * 0.35)); if (B.man || B.fall) want = 0;
  }
  B.rudder += (want - B.rudder) * Math.min(1, dt * (st ? 5 : 7));
  if (ms) { B.main = Math.max(0, Math.min(1, B.main + ms * dt * 0.55)); if (opt.autoTrim) toggleAutoTrim(); }
  B.easy = opt.autoTrim; if (opt.autoTrim && !B.fall) surfTrim(B, dt);
}
function surfReady() { B.st = Math.sign(angDiff(B.heading, wind.from)) || 1; B.main = 0.35; B.boom = -B.st * 50; B.upT = 0; } // standing on the windward side
function surfButton() {
  if (!BOAT.surf || !running) return; lastInput = performance.now();
  const twa = surfTwa(B, wind), r = surfFlip(B, wind);
  if (r === 'early') toast('Turn further away from the wind first, then flip the sail as it comes from behind');
  else if (r === 'tack') toast('Tacking');
  else if (r === 'poor') toast(surfOffMsg(B.man.off));
  if (r !== 'early' && r !== 'busy' && r !== 'bad' && opt.helm) opt.helmTarget = (wind.from + (r === 'tack' ? 1 : 0.86) * (r === 'tack' ? Math.sign(twa) * Math.max(48, Math.abs(twa)) : B.st * 140) + 360) % 360;
}
const surfOffMsg = o => o < 0 ? 'Gybe, a little early' : 'Gybe, a little late';
function surfEvents() {
  const f = B.fall, S = f && SURF[f.type], m = B.done;
  if (B.auto) { B.auto = false; if (opt.helm) opt.helmTarget = B.heading; toast('The sail flips over by itself'); }
  if (m) { B.done = null; if (m.type === 'tack') toast('Tacked. Bear away a little to pick up speed'); else if (m.q === 2) { toast(B.plane > 0.4 ? 'Perfect gybe! Still planing' : 'Clean gybe'); } sfx.thump(); }
  if (f && !f.said) { f.said = 1; toast({ gust: 'Too much power! Thrown over the front', lull: 'The pull went and you dropped in', early: 'Flipped too early. The wind caught the sail', late: 'Flipped too late. The wind caught the sail' }[f.why]); }
  if (f && !f.wet && f.t > S.splash * 0.85) {
    f.wet = 1; sfx.thump(); if (opt.sound) sfx.splash(0.7);
    const p = BT.rider.bones[2].getWorldPosition(new THREE.Vector3()), y = waveH(p.x, p.z), n = LOWQ ? 45 : 110;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 0.5 + Math.random() * 2.2, mist = Math.random() < 0.25; emitSpray(p.x + Math.cos(a) * 0.4, y + 0.05, p.z + Math.sin(a) * 0.4, Math.cos(a) * v, 1.2 + Math.random() * 3, Math.sin(a) * v, mist ? 0.3 + Math.random() * 0.4 : 0.04 + Math.random() * 0.08, 0.8 + Math.random() * 0.7, mist, y); }
  }
  if (!f && B.wasFall) toast('Up again. Pull in gently');
  B.wasFall = !!f;
  if (B.plane > 0.85 && !B.wasPlane && simT - (B.planeToast || -99) > 60) { B.planeToast = simT; toast('On the plane!'); }
  B.wasPlane = B.plane > 0.5;
}
// ---------- physics step
const kn = 1.94384;
let prevAwaSign = 0, prevAbsAwa = 90, trackT = 0, catEase = 0, foilEase = 0;
function physics(dt) {
  if (HB.on) { dockPhysics(dt); return; }
  if (BOAT.surf) surfInput(dt); else {
  // steering
  const steer = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  if (opt.helm) {
    opt.helmTarget = (opt.helmTarget + steer * 12 * dt + 360) % 360;
    const err = angDiff(B.heading, opt.helmTarget);
    const want = Math.max(-0.45, Math.min(0.45, err * 0.03 * BOAT.helmK - B.r * 1.4 * BOAT.helmD + 0.05 * B.heel));
    B.rudder += (want - B.rudder) * Math.min(1, dt * 3);
  } else if (steer) B.rudder = Math.max(-0.6, Math.min(0.6, B.rudder + steer * dt * (keys.shift ? 0.25 : 0.7)));
  else if (!rudderHold) B.rudder *= 1 - Math.min(1, dt * 0.9);
  // sheets
  const ms = (keys.s ? 1 : 0) - (keys.w ? 1 : 0), js = (keys.q ? 1 : 0) - (keys.e ? 1 : 0);
  if (ms) { B.main = Math.max(0, Math.min(1, B.main + ms * dt * 0.22)); if (opt.autoTrim) toggleAutoTrim(); }
  if (js) { B.jib = Math.max(0, Math.min(1, B.jib + js * dt * 0.25)); if (opt.autoTrim) toggleAutoTrim(); }
  if (opt.autoTrim) {
    const a = Math.abs(B.awa);
    const mt = Math.max(0, Math.min(1, (a - 17 - BOAT.mainMin) / (BOAT.mainMax - BOAT.mainMin)));
    const jt = Math.max(0, Math.min(1, (a - 15 - BOAT.jibMin) / (BOAT.jibMax - BOAT.jibMin)));
    let tm = mt, tj = jt, km = 0.6, kj = 0.6;
    if (BOAT.cat) { // a cat crew plays the mainsheet to keep the windward hull just kissing the water (PI on heel)
      const h = Math.abs(B.heel), hr = B.heelRate * Math.sign(B.heel), tg = 0.1;
      catEase = Math.max(0, Math.min(1.2, catEase + (h - tg) * 2 * dt - (h < 0.03 ? 0.15 * dt : 0)));
      const ex = catEase + Math.max(0, (h - tg) / 0.25 + hr * 0.6);
      tm = Math.min(1, mt + ex); tj = Math.min(1, jt + Math.max(0, ex - 0.8)); km = 5; kj = 2;
    } else if (BOAT.foil) { // the trimmers play the main (twist and traveller) to hold a few degrees of heel: any more and she
      // would roll off her foil. Heel and its rate are measured to leeward.
      const lw = B.awa >= 0 ? -1 : 1, hl = B.heel * lw, hr = B.heelRate * lw, tg = 0.1 - 0.045 * B.fh;
      foilEase = Math.max(0, Math.min(1.2, foilEase + (hl - tg) * 3 * dt - (hl < tg * 0.4 ? 0.1 * dt : 0)));
      const ex = foilEase + Math.max(0, (hl - tg) / 0.12 + hr * 0.4);
      tm = Math.min(1, mt + ex); tj = Math.min(1, jt + Math.max(0, ex - 0.6)); km = 4; kj = 2;
    }
    B.main += (tm - B.main) * Math.min(1, dt * km); B.jib += (tj - B.jib) * Math.min(1, dt * kj);
  }
  }
  if (B.capsized) { B.main = Math.min(1, B.main + dt * 2); B.jib = Math.min(1, B.jib + dt * 2); } // sheets let fly
  const lx = B.x - O.x, lz = B.z - O.z;
  const tws = wind.base * gustAt(lx, lz), a = wind.from * D2R;
  wind.tws = tws; wind.vx = -Math.sin(a) * tws; wind.vz = Math.cos(a) * tws;
  { // the sea pushes back: gravity along the slope of the wave under her (she surfs down a face and slows climbing the
    // back of one) and the added resistance of pitching into a head sea, most of it from the wind sea. Not when flying.
    const hr = B.heading * D2R, fx = Math.sin(hr), fz = -Math.cos(hr), HL = BT.halfLen || 4;
    const slope = (waveH(lx + fx * HL, lz + fz * HL) - waveH(lx - fx * HL, lz - fz * HL)) / (2 * HL);
    const wet = 1 - smooth(0.2, 0.9, B.fh || 0), am = _ac, head = Math.cos((B.heading - seaFrom) * D2R), headS = Math.cos((B.heading - MAP.swell.from) * D2R);
    const hw = Hs * am.w, hsw = Hsw * am.s;
    const Raw = BOAT.mass * G * 0.02 * (hw * hw * (0.25 + 0.75 * Math.max(0, head) ** 2) + 0.3 * hsw * hsw * (0.25 + 0.75 * Math.max(0, headS) ** 2)) / (2 * HL) * Math.min(1, Math.max(0, B.u) / 2);
    B.seaF = wet * (-BOAT.mass * G * Math.max(-0.08, Math.min(0.08, slope)) * 0.55 - Raw); }
  const wasCap = B.capsized, wasFly = B.fly > 0.5, wasFoil = B.fh > 0.9, wasSplash = B.splash > 0;
  if (BOAT.surf) { surfStep(B, wind, dt, depthAt); surfEvents(); } else stepBoat(B, wind, dt, depthAt);
  if (BOAT.foil) {
    if (B.splash > 0 && !wasSplash) { toast('Splashdown! She heeled off her foil. Ease the main (S) and build speed again'); sfx.thump(); if (opt.sound) sfx.splash(0.6); }
    else if (B.fh > 0.9 && !wasFoil && simT - (B.foilToast || -99) > 60) { B.foilToast = simT; toast('Up on the foil — flying'); }
    else if (B.fh < 0.5 && wasFoil && B.splash <= 0 && simT - (B.landToast || -99) > 60) { B.landToast = simT; toast('Off the foil — bear away onto a reach to take off again'); }
  }
  if (BOAT.cat) {
    if (B.capsized && !wasCap) { toast('Capsized! The crew will right her in a moment'); sfx.thump(); if (opt.sound) sfx.splash(0.5); }
    else if (wasCap && !B.capsized) toast('Back on her feet. Sheet in gently');
    else if (B.fly > 0.5 && !wasFly && !B.capsized && simT - (B.flyToast || -99) > 90) { B.flyToast = simT; toast('Flying a hull!'); }
  }
  if (MAP.style === 'greek') mythPhysics(dt);
  { // the sea builds (or dies down) over several minutes; quickly for a while after the weather sliders moved
    const tw = seaTarget(), tau = seaFast > 0 ? 20 : 420;
    Hs += (tw - Hs) * Math.min(1, dt / tau); Hsw += (weather.swell - Hsw) * Math.min(1, dt / (seaFast > 0 ? 15 : 60));
    if (seaFast > 0) seaFast -= dt; }
  simT += dt;
  // events
  const sg = Math.sign(B.awa), aa = Math.abs(B.awa);
  if (prevAwaSign && sg !== prevAwaSign && B.aws > 1 && !BOAT.surf) {
    if (aa > 120 && prevAbsAwa > 120) { toast(sg > 0 ? 'Gybe — the boom swings to port' : 'Gybe — the boom swings to starboard'); sfx.thump(); }
    else if (aa < 90) toast(sg > 0 ? 'Tacked — wind now on starboard side' : 'Tacked — wind now on port side');
  }
  prevAwaSign = sg; prevAbsAwa = aa;
  trackT += dt; if (trackT > 15) { trackT = 0; track.push([Math.round(B.x), Math.round(B.z)]); if (track.length > 4000) track.shift(); }
}

// ---------- visuals per frame
const pose = { y: 0, pitch: 0, roll: 0 };
const camLook = new THREE.Vector3(), tmpV = new THREE.Vector3(), eye = new THREE.Vector3();
let camHeading = 0, camLookY = 0;
const camOff = new THREE.Vector3(); camOff.ok = false;
function rebase() {
  const lx = B.x - O.x, lz = B.z - O.z;
  if (Math.abs(lx) < 1500 && Math.abs(lz) < 1500) return;
  const nx = Math.round(B.x / 500) * 500, nz = Math.round(B.z / 500) * 500, dx = nx - O.x, dz = nz - O.z;
  O.x = nx; O.z = nz; shiftWake(dx, dz); camera.position.x -= dx; camera.position.z -= dz; RAIN.u.uOff.value.x -= dx; RAIN.u.uOff.value.z -= dz;
}
const fract = v => v - Math.floor(v);
function updateVisuals(dtR) {
  rebase();
  updateWind(hours, simT, O, camera.position.x, camera.position.z); alignSea(dtR * (running ? voyage : 1), camera.position.x, camera.position.z); updateWaveUniforms(simT, O, camera.position.x, camera.position.z);
  U.uTime.value = simT;
  ISL.forEach(I => I.group.position.set(I.x - O.x, 0, I.z - O.z));
  { // the ocean shader looks at the 8 islands nearest the camera
    const cx = camera.position.x + O.x, cz = camera.position.z + O.z, uI = oceanMat.uniforms.uIsl.value;
    const near = ISL.map((I, i) => [Math.max(0, Math.abs(I.x - cx) - I.E) + Math.max(0, Math.abs(I.z - cz) - I.E), i]).sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < 8; k++) { const n = near[k]; if (n) { const I = ISL[n[1]]; uI[k].set(I.x - O.x, I.z - O.z, I.E, n[1]); } else uI[k].set(1e6, 1e6, 1, 0); }
  }
  if (BERGS.length) {
    const near = BERGS.map(b => [Math.hypot(b.x - B.x, b.z - B.z), b]).sort((p, q) => p[0] - q[0]);
    oceanMat.uniforms.uBerg.value.forEach((v, i) => { const b = near[i] && near[i][1]; if (b) v.set(b.x - O.x, b.z - O.z, b.R * 1.05, 1); else v.set(1e6, 1e6, 1, 0); });
    updateIce(simT, camera.position.x, camera.position.z);
  }
  const wa = (wind.from + 180) * D2R, wdx = Math.sin(wa), wdz = -Math.cos(wa);
  const ou = oceanMat.uniforms;
  ou.uR1.value.set(fract((O.x + wdx * simT * 0.55) / 6.5), fract((O.z + wdz * simT * 0.55) / 6.5));
  ou.uR2.value.set(fract((O.z + wdx * simT * 0.3 + wdz * simT * 0.2) / 2.1), fract((O.x + wdz * simT * 0.3 - wdx * simT * 0.2) / 2.1));
  ou.uR3.value.set(fract((O.x + wdx * simT * 0.9) / 27), fract((O.z + wdz * simT * 0.9) / 27));
  ou.uRip.value = Math.max(0.12, Math.min(1.3, wind.base / 6.5)); ou.uWind.value = wind.base; ou.uHt.value = Math.max(0.3, Math.hypot(Hs, Hsw));
  { const a = seaAmpAt(B.x, B.z, {}); seaU.uAmpB.value.set(a.w, a.s); } // the foam's GPU wave heights use the amplitudes at the boat
  U.uWindV.value.set(wdx, wdz, wind.base * gustAt(camera.position.x, camera.position.z), 0);
  { // the cloud deck drifts with the wind, the cirrus far above slowly their own way (integrated, so a wind shift doesn't jump them)
    const dS = Math.max(0, simT - (sky.cloudT ?? simT)); sky.cloudT = simT;
    U.uCloudOff.value.x -= wdx * dS * 0.006; U.uCloudOff.value.y -= wdz * dS * 0.006;
    U.uCloudOff2.value.x += dS * 0.0011; U.uCloudOff2.value.y += dS * 0.0004;
    updateMood(dtR, dS);
  }
  updateRain(Math.min(0.1, dtR * (running ? voyage : 1)), wdx * wind.base, wdz * wind.base);
  // boat pose on the waves
  const lx = B.x - O.x, lz = B.z - O.z, hr = B.heading * D2R, fx = Math.sin(hr), fz = -Math.cos(hr), rx = Math.cos(hr), rz = Math.sin(hr);
  const HL = BT.halfLen, HB = BT.halfBeam, hb = waveH(lx + fx * HL, lz + fz * HL), hs = waveH(lx - fx * HL, lz - fz * HL);
  const hp = waveH(lx - rx * HB, lz - rz * HB), hst = waveH(lx + rx * HB, lz + rz * HB);
  // a foiler in flight: the flight control holds the hull at ride height over the mean sea (following only the long
  // swell), level, a touch bow-up; the chop passes under her
  const fl = BOAT.foil ? smooth(0, 1, B.fh) : 0, mean = (hb + hs + hp + hst) / 4;
  const dP = Math.min(0.3, dtR * voyage);
  pose.sea = pose.sea === undefined ? mean : lerp(pose.sea, mean, 1 - Math.exp(-dP * 0.5));
  // heave, pitch and roll are damped springs toward the sea under her (a big boat answers more slowly), so in a seaway she
  // lifts to a crest a moment late, carries on a little and drops into the trough
  const yT = lerp(mean - 0.05, pose.sea + (BOAT.foil ? BOAT.foil.ride : 0), fl);
  const pT = (Math.atan2(hb - hs, 2 * HL) + Math.min(B.u, 4) * 0.006 / Math.sqrt(HL / 3.4)) * (1 - 0.85 * fl) + fl * 0.012;
  const rT = Math.atan2(hp - hst, 2 * HB) * 0.8 * (1 - 0.9 * fl) * (BT.rollK || 1);
  if (pose.vy === undefined || Math.abs(yT - pose.y) > 6) { pose.y = yT; pose.pitch = pT; pose.roll = rT; pose.vy = pose.vp = pose.vr = 0; }
  const wn = 3.4 / Math.sqrt(Math.max(1, HL / 3.4)) * (1 - 0.6 * fl) * (BT.stiff || 1); // a light board follows every wave
  for (let n = Math.ceil(dP / 0.02), h = dP / Math.max(1, n), i = 0; i < n; i++) {
    pose.vy += (wn * wn * (yT - pose.y) - 2 * 0.6 * wn * pose.vy) * h; pose.y += pose.vy * h;
    pose.vp += (wn * wn * 1.1 * (pT - pose.pitch) - 2 * 0.5 * wn * pose.vp) * h; pose.pitch += pose.vp * h;
    pose.vr += (wn * wn * 0.6 * (rT - pose.roll) - 2 * 0.3 * wn * pose.vr) * h; pose.roll += pose.vr * h;
  }
  boat.position.set(lx, pose.y + (BT.heelY ? BT.heelY(B.heel) : 0), lz); // a cat pivots on its leeward hull, so heeling lifts the platform
  boat.rotation.set(pose.pitch, -hr, -(B.heel + pose.roll));
  updateSails(B, simT);
  if (BT.wakeAt) { const w = BT.wakeAt(B); updateWake(B, simT, lx + rx * w.x - fx * w.z, lz + rz * w.x - fz * w.z, w.tw, w.k, w.ws); }
  else updateWake(HB.on ? dockWakeBoat() : B, simT, lx - fx * BT.sternZ, lz - fz * BT.sternZ);
  updateBoatWater(B, simT, Math.min(0.1, dtR * (running ? voyage : 1)));
  bakeFoam(lx, lz);
  // camera
  if (opt.view === 'chase') {
    camHeading += angDiff(camHeading * R2D, B.heading) * D2R * Math.min(1, dtR * 0.6);
    const A = camHeading + Math.PI + cam.yaw, cp = Math.cos(cam.pitch);
    // camera life: the offset from the boat follows on a soft spring (the boat's bobbing and turns reach the camera a
    // moment later, like a camera boat), plus a slow hand-held drift; the boat's own travel is followed exactly
    tmpV.set(Math.sin(A) * cp * cam.dist, pose.y + BT.cam.h + Math.sin(cam.pitch) * cam.dist, -Math.cos(A) * cp * cam.dist);
    const camLife = look.life, kc = camLife ? 1 - Math.exp(-dtR * 2.6) : 1;
    if (!camOff.ok || camOff.distanceTo(tmpV) > cam.dist * 0.8 + 20) camOff.copy(tmpV), camLookY = pose.y; else camOff.lerp(tmpV, kc);
    camOff.ok = true;
    camLookY += (pose.y - camLookY) * (camLife ? 1 - Math.exp(-dtR * 3.5) : 1);
    camLook.set(lx, camLookY + BT.cam.h, lz);
    camera.position.set(lx + camOff.x, camOff.y, lz + camOff.z);
    const wh = waveH(camera.position.x, camera.position.z);
    camera.position.y = Math.max(camera.position.y, wh + 1.2);
    camera.lookAt(camLook);
    if (camLife) { const t = simT; camera.rotateY(0.0045 * Math.sin(t * 0.23) + 0.0025 * Math.sin(t * 0.61 + 1.3)); camera.rotateX(0.003 * Math.sin(t * 0.31 + 0.7) + 0.0018 * Math.sin(t * 0.83 + 2.1)); }
  } else if (opt.view === 'top') { dockCamTop(dtR, lx, lz); camOff.ok = false; } else {
    boat.updateMatrixWorld(true);
    eye.copy(BT.helmEye); boat.localToWorld(eye); camera.position.copy(eye);
    camera.rotation.order = 'YXZ';
    const t = simT, sw = look.life ? 1 : 0; // a breath of head movement
    camera.rotation.set(cam.hp + pose.pitch * 0.6 + sw * 0.0025 * Math.sin(t * 0.37 + 0.4), -hr + cam.hy + (BT.eyeYaw ? BT.eyeYaw() : 0) + sw * 0.003 * Math.sin(t * 0.21), -(B.heel + pose.roll) * 0.55);
    camOff.ok = false;
  }
  U.uCam.value.copy(camera.position);
  ou.uCenter.value.set(camera.position.x, camera.position.z);
  skyDome.position.copy(camera.position);
  const sd = U.uSun.value;
  const SL = Math.max(60, BT.shadow * 3); sunLight.position.set(lx + sd.x * SL, pose.y + Math.max(sd.y, 0.05) * SL, lz + sd.z * SL); sunLight.target.position.set(lx, pose.y, lz);
  const md = U.uMoon.value; moonLight.position.set(lx + md.x * 60, md.y * 60, lz + md.z * 60); moonLight.target.position.set(lx, 0, lz);
  for (const g of glowMats) g.uniforms.uPx.value = renderer.getPixelRatio();
  updateDetail();
  dockVisuals(dtR);
}
