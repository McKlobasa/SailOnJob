// ---------- HUD
let toastTimer = 0;
function toast(s, ms = 3400) { const t = $('toast'); t.textContent = s; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms); }
function syncButtons() {
  $('bHelm').classList.toggle('on', opt.helm); $('bTrim').classList.toggle('on', opt.autoTrim);
  $('bView').classList.toggle('on', opt.view === 'helm'); $('bSound').classList.toggle('on', opt.sound);
  if (BOAT.surf) { const s = ['8.4', '6.7', '5.2'][B.reef]; $('bReef').querySelector('.lg').textContent = `Sail ${s} m²`; $('bReef').querySelector('.sm').textContent = `${s} m²`; $('bReef').classList.toggle('on', B.reef > 0); }
  else { $('bReef').querySelector('.lg').textContent = ['Full sail', 'Reef 1', 'Reef 2'][B.reef]; $('bReef').querySelector('.sm').textContent = ['Reef', 'Reef 1', 'Reef 2'][B.reef]; $('bReef').classList.toggle('on', B.reef > 0); }
  document.querySelectorAll('#voy button').forEach(b => b.classList.toggle('on', +b.dataset.v === voyage));
  document.querySelectorAll('#day button').forEach(b => b.classList.toggle('on', +b.dataset.d === daySpeed));
}
const sliding = {};
['sMain', 'sJib', 'sRud'].forEach(id => {
  const el = $(id);
  el.addEventListener('pointerdown', () => { sliding[id] = true; }); addEventListener('pointerup', () => { sliding[id] = false; });
  el.addEventListener('input', () => {
    lastInput = performance.now();
    if (id === 'sRud') { B.rudder = +el.value * 0.6; rudderHold = true; if (opt.helm) toggleHelm(); return; }
    if (opt.autoTrim) toggleAutoTrim();
    B[id === 'sMain' ? 'main' : 'jib'] = +el.value;
  });
});
$('bChart').onclick = () => toggleChart();
$('bMenu').onclick = () => { $('tr').classList.toggle('open'); lastInput = performance.now(); };
$('trMore').addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('.seg')) $('tr').classList.remove('open'); });
// ---------- windsurfer: labels, the steering pad, the power slider and the tack/gybe button
function surfUi() {
  const on = !!BOAT.surf, t = (q, a, b) => { document.querySelector(q).textContent = on ? a : b; };
  document.body.classList.toggle('surf', on);
  t('#rowMain .lg', 'Sail power', 'Main sheet'); t('#sheets .scale span:first-child', 'less', 'in'); t('#sheets .scale span:last-child', 'more', 'out');
  t('#bTrim .lg', 'Easy mode', 'Auto-trim'); t('#bTrim .sm', 'Easy', 'Auto'); t('#bHelm .lg', 'Hold course', 'Autohelm'); t('#bHelm .sm', 'Hold', 'Helm'); t('#lHeel', 'Lean', 'Heel'); $('bView').firstChild.textContent = on ? 'Surfer view' : 'Helm view';
  $('sMain').setAttribute('aria-label', on ? 'Sail power' : 'Main sheet'); surfIn.steer = 0; syncButtons();
}
function surfHud() { // the button names what it will do and lights up at the right moment of a gybe
  const twa = Math.abs(surfTwa(B, wind)), gybe = twa > 76, off = surfOff(B, wind), a = Math.abs(off), idle = !B.fall && !B.man;
  const cl = !idle ? 'busy' : gybe && a <= SURF.ang.good ? 'now' : gybe && a <= SURF.ang.poor ? 'near' : '';
  for (const id of ['sfFlip', 'bFlip']) { const el = $(id); el.querySelector('i').textContent = gybe ? 'Gybe' : 'Tack'; el.classList.toggle('now', cl === 'now'); el.classList.toggle('near', cl === 'near'); el.classList.toggle('busy', cl === 'busy'); }
  $('sfK').style.top = `${8 + B.main * 84}%`; $('sfPow').classList.toggle('hot', !B.fall && B.need > 1.05);
}
function surfHint() {
  const twa = Math.abs(surfTwa(B, wind)), off = surfOff(B, wind), k = wind.tws * kn;
  if (B.fall) return B.fall.t < SURF[B.fall.type].start ? 'In the water. Hold on to the boom' : 'Waterstart: the sail lifts you back up';
  if (B.man) return B.man.type === 'tack' ? 'Stepping round the mast' : 'The sail flips over';
  if (B.aground) return 'Too shallow for the fin. Steer for deeper water';
  if (!opt.autoTrim && B.need > 1.05) return LOWQ ? 'Overpowered! Let the sail out' : 'Overpowered! Let the sail out (S)';
  if (off > -SURF.ang.good && twa > 90) return off > SURF.ang.good ? 'Flip the sail now, before the wind catches it' : LOWQ ? 'Now! Press Gybe' : 'Now! Flip the sail (Space)';
  if (off > -62 && twa > 90 && Math.abs(B.rudder) > 0.2) return 'Keep carving. Flip the sail when the wind is right behind';
  if (twa < 28 && B.u < 1.5) return LOWQ ? 'Facing the wind. Press Tack or turn away' : 'Facing the wind. Tack (Space) or turn away';
  if (B.plane > 0.8) return B.need > 0.95 ? 'Planing at full power' : opt.autoTrim ? 'Planing, power on easy mode' : 'Planing';
  if (B.plane > 0.1) return 'Getting onto the plane…';
  if (!opt.autoTrim && B.main > 0.7) return LOWQ ? 'Pull the sail in for power' : 'Pull the sail in for power (W)';
  if (k < 9.5) return 'Too light to plane, just gliding. Weather has more wind';
  if (k > 19 && B.reef === 0) return 'A lot of wind for this sail. Try a smaller one';
  return twa < 60 || twa > 150 ? 'Turn across the wind to get planing' : '';
}
{
  const pad = $('sfPad'), nub = $('sfN'); let pid = null;
  const set = e => { const r = pad.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width * 0.36))); surfIn.steer = Math.abs(x) < 0.08 ? 0 : Math.sign(x) * Math.pow(Math.abs(x), 1.3); nub.style.left = `${50 + x * 32}%`; lastInput = performance.now(); };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); pid = e.pointerId; set(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === pid) set(e); });
  const up = e => { if (e.pointerId !== pid) return; pid = null; surfIn.steer = 0; nub.style.left = '50%'; }; for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(v, up);
  const pw = $('sfPow'); let wid = null;
  const setP = e => { const r = pw.getBoundingClientRect(); if (opt.autoTrim) toggleAutoTrim(); B.main = Math.max(0, Math.min(1, ((e.clientY - r.top) / r.height - 0.08) / 0.84)); $('sfK').style.top = `${8 + B.main * 84}%`; lastInput = performance.now(); };
  pw.addEventListener('pointerdown', e => { e.preventDefault(); pw.setPointerCapture(e.pointerId); wid = e.pointerId; setP(e); });
  pw.addEventListener('pointermove', e => { if (e.pointerId === wid) setP(e); }); for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) pw.addEventListener(v, () => { wid = null; });
  $('sfFlip').addEventListener('pointerdown', e => { e.preventDefault(); surfButton(); }); $('bFlip').onclick = () => surfButton();
  for (const id of ['sfPad', 'sfPow', 'sfFlip']) $(id).addEventListener('contextmenu', e => e.preventDefault());
}
$('bSheets').onclick = () => { $('br').classList.toggle('open'); $('bSheets').classList.toggle('on', $('br').classList.contains('open')); };
$('bShow').onclick = () => { if (!opt.hud) toggleHud(); };
for (const [id, k] of [['stL', 'a'], ['stR', 'd']]) {
  const el = $(id), up = () => { keys[k] = false; el.classList.remove('down'); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); keys[k] = true; rudderHold = false; el.classList.add('down'); lastInput = performance.now(); });
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  el.addEventListener('contextmenu', e => e.preventDefault());
} $('bView').onclick = toggleView; $('bHide').onclick = toggleHud;
$('bReef').onclick = cycleReef; $('bTrim').onclick = toggleAutoTrim; $('bHelm').onclick = toggleHelm;
$('bSound').onclick = () => { opt.sound = !opt.sound; if (!sfx.ctx) initAudio(); syncButtons(); };
document.querySelectorAll('#voy button').forEach(b => b.onclick = () => setVoyage(+b.dataset.v));
document.querySelectorAll('#day button').forEach(b => b.onclick = () => { daySpeed = +b.dataset.d; syncButtons(); toast(daySpeed === 1 ? 'The sun moves in real time' : `The day passes ${daySpeed}× faster`); });

const compass = a => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((a % 360) + 360) % 360 / 45) % 8];
const fmtKm = m => m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
function where() {
  let near = null, ahead = null;
  for (const I of ISL.filter(I => !I.coast && !I.quiet).concat(MAP.places || [])) {
    const dx = I.x - B.x, dz = I.z - B.z, d = Math.hypot(dx, dz), br = (Math.atan2(dx, -dz) * R2D + 360) % 360;
    const o = { I, d: Math.max(0, d - I.R * 0.7), br };
    if (!near || o.d < near.d) near = o;
    if (Math.abs(angDiff(B.heading, br)) < 10 && (!ahead || o.d < ahead.d)) ahead = o;
  }
  let s = near.d < 1500 ? `Off ${near.I.name}` : `${near.I.name} ${fmtKm(near.d)} ${compass(near.br)}`;
  if (ahead && ahead !== near) s += ` · ahead: ${ahead.I.name}, ${fmtKm(ahead.d)}`;
  else if (ahead) s += ' · dead ahead';
  return s;
}
const dial = $('dial').getContext('2d');
function drawDial() {
  const c = dial, W = 300, cx = 150, cy = 150, R = 128; c.clearRect(0, 0, W, W);
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
  const ang = a => (a - 90) * D2R;
  const twa = angDiff(B.heading, wind.from);
  // no-go wedge around the true wind
  c.fillStyle = 'rgba(255,120,90,.16)'; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, ang(twa - 42), ang(twa + 42)); c.closePath(); c.fill();
  for (let a = 0; a < 360; a += 10) { const r0 = a % 30 ? R - 8 : R - 15; c.strokeStyle = a % 30 ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.6)'; c.beginPath(); c.moveTo(cx + Math.cos(ang(a)) * r0, cy + Math.sin(ang(a)) * r0); c.lineTo(cx + Math.cos(ang(a)) * R, cy + Math.sin(ang(a)) * R); c.stroke(); }
  c.font = '500 22px Outfit,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([l, a]) => { const r = ang(a - B.heading); c.fillStyle = l === 'N' ? '#ffb36b' : 'rgba(255,255,255,.75)'; c.fillText(l, cx + Math.cos(r) * (R + 0) * 0.78, cy + Math.sin(r) * R * 0.78); });
  // boat
  c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.moveTo(cx, cy - 34); c.bezierCurveTo(cx + 16, cy - 14, cx + 14, cy + 18, cx + 10, cy + 30); c.lineTo(cx - 10, cy + 30); c.bezierCurveTo(cx - 14, cy + 18, cx - 16, cy - 14, cx, cy - 34); c.fill();
  c.strokeStyle = '#1b3550'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy - 12); const ba = B.boom * D2R; c.lineTo(cx + Math.sin(ba) * 34 * -1 * -1, cy - 12 + Math.cos(ba) * 34); c.stroke();
  const arrow = (a, col, w, len) => {
    const r = ang(a), x0 = cx + Math.cos(r) * (R - 4), y0 = cy + Math.sin(r) * (R - 4), x1 = cx + Math.cos(r) * (R - len), y1 = cy + Math.sin(r) * (R - len);
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    const p = Math.atan2(y1 - y0, x1 - x0); c.beginPath(); c.moveTo(x1 + Math.cos(p) * 10, y1 + Math.sin(p) * 10); c.lineTo(x1 + Math.cos(p + 2.4) * 12, y1 + Math.sin(p + 2.4) * 12); c.lineTo(x1 + Math.cos(p - 2.4) * 12, y1 + Math.sin(p - 2.4) * 12); c.fill();
  };
  arrow(twa, '#8fd0ff', 5, 52); arrow(B.awa, '#ffffff', 3, 40);
}
function drawTell(id, aoa, eased) {
  const c = $(id).getContext('2d'), t = performance.now() / 1000; c.clearRect(0, 0, 116, 52);
  const luff = 1 - smooth(2, 8, aoa), stall = eased ? 0 : smooth(26, 38, aoa);
  const line = (y, col, flut, droop, ph) => {
    c.strokeStyle = col; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(8, y);
    for (let x = 8; x <= 104; x += 4) { const u = (x - 8) / 96; c.lineTo(x - droop * u * u * 50, y + Math.sin(u * 9 - t * 14 + ph) * (1.5 + flut * 13) * u + droop * u * u * 26); }
    c.stroke();
  };
  line(16, '#ff9f7a', stall * 0.4, stall, 0); line(38, '#8fe0a8', luff, 0, 2);
}
let hudT = 0;
const sagaIn = new Set(); let sagaTimer = 0;
function sagaCheck() { // a line of the story when the boat reaches an episode
  if (!MAP.episodes || !started) return;
  for (const e of MAP.episodes) {
    const d = Math.hypot(e.x - B.x, e.z - B.z);
    if (d < e.r && !sagaIn.has(e.id)) { sagaIn.add(e.id); const el = $('saga'); el.querySelector('b').textContent = e.name; el.querySelector('span').textContent = e.text; el.classList.add('show'); clearTimeout(sagaTimer); sagaTimer = setTimeout(() => el.classList.remove('show'), 9000); }
    else if (d > e.r * 1.4) sagaIn.delete(e.id);
  }
}
function updateHud(dtR) {
  hudT += dtR; if (hudT < 0.1) return; hudT = 0;
  sagaCheck();
  const hh = ((hours % 24) + 24) % 24; $('clock').textContent = `${String(Math.floor(hh)).padStart(2, '0')}:${String(Math.floor(hh % 1 * 60)).padStart(2, '0')}`;
  $('where').textContent = where();
  $('nSpd').textContent = HB.on ? `${B.u < -0.03 ? '−' : ''}${(Math.abs(B.u) * kn).toFixed(1)} kn` : `${(Math.max(0, B.u) * kn).toFixed(1)} kn`; $('nHdg').textContent = `${Math.round(B.heading)}°`;
  $('nTws').textContent = `${Math.round(wind.tws * kn)} kn ${compass(wind.from)}`; $('nHeel').textContent = `${Math.round(Math.abs(B.heel * R2D))}°`;
  if (!sliding.sMain) $('sMain').value = B.main; if (!sliding.sJib) $('sJib').value = B.jib;
  if (!sliding.sRud) $('sRud').value = B.rudder / 0.6; $('rudTxt').textContent = `${Math.round(B.rudder * R2D)}°`;
  if (!$('wx').hidden) syncWeather(false);
  drawDial(); drawTell('ttMain', B.mainAoA, B.main > 0.97 && Math.abs(B.awa) > 130); drawTell('ttJib', B.jibAoA + 3, B.jib > 0.97 && Math.abs(B.awa) > 130);
  if (BOAT.surf) { $('nHeel').textContent = B.fall ? '–' : `${Math.round(B.lean * 42)}°`; surfHud(); $('hint').textContent = surfHint(); $('hud').classList.toggle('quiet', performance.now() - lastInput > 9000); return; }
  let h = '';
  if (HB.on) { dockHud(); $('dkHint').textContent = dockHint(); $('hint').textContent = ''; $('hud').classList.toggle('quiet', performance.now() - lastInput > 9000); return; }
  const aa = Math.abs(B.awa);
  if (B.capsized) h = B.capT > 9 ? 'Crew on the righting line, pulling her up…' : 'Capsized! The crew is getting onto the hull';
  else if (B.aground) h = 'Aground — steer for deeper water';
  else if (aa < 30 && B.u < 0.9) h = 'In irons — steer away from the wind';
  else if (BOAT.cat && Math.abs(B.heel) > 14 * D2R) h = 'Hull flying high — ease the main (S) before she goes over';
  else if (BOAT.foil && B.splash > 0) h = 'Back in the water — the crew is getting her going again';
  else if (BOAT.foil && B.fh > 0.6 && B.load > 0.93) h = 'On the edge of the foil — ease the main (S)';
  else if (Math.abs(B.heel) > 30 * D2R) h = 'Heeling hard — ease the main or reef (R)';
  else if (BOAT.foil && B.fh > 0.9) h = `Foiling ${opt.autoTrim ? '— sails trimming themselves' : ''}`;
  else if (BOAT.foil && B.fh > 0.05) h = 'Lifting onto the foil…';
  else if (BOAT.foil && B.u > 2 && aa > 40 && aa < 125 && B.lift > 0.3) h = `Building speed to take off (${(Math.max(0, B.u) * kn).toFixed(0)}/${(BOAT.foil.to * kn).toFixed(0)} kn)`;
  else if (BOAT.foil && B.u > 1 && wind.tws * kn < 9) h = 'Too light to fly — she needs about 9 kn of wind';
  else if (BOAT.foil && B.u > 1 && (aa <= 40 || aa >= 125)) h = 'Bear away onto a reach to get up on the foil';
  else if (opt.autoTrim) h = 'Sails trimming themselves';
  else if (opt.hints && B.mainAoA < 4 && B.main > 0.01) h = 'Main is luffing — sheet in (W)';
  else if (opt.hints && B.mainAoA > 30 && B.main < 0.97) h = 'Main is stalled — ease out (S)';
  else if (opt.hints && B.jibAoA + 3 < 4 && B.jib > 0.01) h = 'Jib is luffing — sheet in (E)';
  else if (opt.hints && B.jibAoA + 3 > 30 && B.jib < 0.97) h = 'Jib is stalled — ease out (Q)';
  $('hint').textContent = h;
  $('hud').classList.toggle('quiet', performance.now() - lastInput > 9000);
}

// ---------- weather panel
const BEAU = [[1, 'calm'], [4, 'light air'], [7, 'light breeze'], [11, 'gentle breeze'], [17, 'moderate breeze'], [22, 'fresh breeze'], [28, 'strong breeze'], [34, 'near gale'], [999, 'gale']];
const beau = k => BEAU.find(b => k < b[0])[1];
const varName = v => v < 0.08 ? 'stays the same' : v < 0.3 ? 'steady' : v < 0.55 ? 'some shifts' : v < 0.8 ? 'shifty' : 'changes fast';
const gustName = v => v < 0.1 ? 'steady' : v < 0.35 ? 'light puffs' : v < 0.65 ? 'gusty' : 'squally';
const seaName = v => v < 0.2 ? 'sheltered' : v < 0.45 ? 'coastal' : v < 0.75 ? 'open sea' : 'open ocean';
const cloudName = c => c < 0.1 ? 'clear sky' : c < 0.35 ? 'a few clouds' : c < 0.6 ? 'partly cloudy' : c < 0.85 ? 'mostly cloudy' : 'overcast';
function toggleWeather() { const p = $('wx'); p.hidden = !p.hidden; if (!p.hidden) { $('look').hidden = true; syncWeather(true); } }
function syncWeather(all) {
  const nat = weather.mode === 'natural';
  $('wxNat').classList.toggle('on', nat); $('wxCus').classList.toggle('on', !nat);
  const k = nat ? Math.round(wind.base * kn) : weather.kn, d = nat ? Math.round((wind.mean === undefined ? wind.from : wind.mean) / 5) * 5 % 360 : weather.from;
  if (!sliding.wKn) $('wKn').value = k; if (!sliding.wDir) $('wDir').value = d;
  if (all) { $('wGu').value = Math.round(weather.gust * 100); $('wSea').value = Math.round(weather.sea * 100); $('wSw').value = Math.round(weather.swell * 10); $('wVar').value = Math.round(weather.vary * 100); $('wCl').value = Math.round(weather.cloud * 100); $('wVis').value = weather.vis; }
  $('lKn').textContent = `${k} kn · ${beau(k)}`; $('lDir').textContent = `${compass(d)} · ${d}°`;
  $('lVar').textContent = varName(weather.vary); $('lGu').textContent = gustName(weather.gust);
  $('lSea').textContent = `${seaName(weather.sea)} · ${seaTarget().toFixed(1)} m`; $('lSw').textContent = weather.swell < 0.05 ? 'none' : `${weather.swell.toFixed(1)} m · ${Math.round(9 + 1.1 * weather.swell)} s`; $('lCl').textContent = cloudName(weather.cloud);
  $('lVis').textContent = `${weather.vis} km · ${weather.vis >= 40 ? 'crystal clear' : weather.vis >= 15 ? 'clear' : weather.vis >= 6 ? 'hazy' : 'misty'}`;
  document.querySelectorAll('#wxSky button').forEach(b => b.classList.toggle('on', b.dataset.sky === weather.sky));
  $('wxChg').classList.toggle('on', !!weather.changing);
  for (const id of ['wCl', 'wVis']) $(id).style.opacity = weather.sky === 'fair' ? '' : '0.45';
  $('lSky').textContent = { fair: 'fair, set by the sliders below', overcast: 'grey overcast', mist: 'sea mist', rain: 'light rain' }[weather.sky] + (weather.changing ? ' · changing' : ' · stays');
  $('wxNote').textContent = nat ? "Natural: the wind follows this map's day, lighter at dawn and building in the afternoon. Move a wind slider to take over." : 'Custom: the wind stays around what you set, varying as much as you allow.';
}
function toCustom() { if (weather.mode !== 'custom') { weather.mode = 'custom'; weather.kn = Math.round(wind.base * kn); weather.from = Math.round((wind.mean === undefined ? wind.from : wind.mean) / 5) * 5 % 360; } }
[['wGu', v => { weather.gust = v / 100; }], ['wSea', v => { weather.sea = v / 100; seaFast = 40; }], ['wSw', v => { weather.swell = v / 10; seaFast = 40; }], ['wKn', v => { toCustom(); weather.kn = v; seaFast = 40; }], ['wDir', v => { toCustom(); weather.from = v; }], ['wVar', v => { weather.vary = v / 100; }], ['wCl', v => { weather.cloud = v / 100; weather.sky = 'fair'; wxs.fast = 3; }], ['wVis', v => { weather.vis = v; weather.sky = 'fair'; wxs.fast = 3; }]].forEach(([id, f]) => {
  const el = $(id);
  el.addEventListener('pointerdown', () => { sliding[id] = true; }); addEventListener('pointerup', () => { sliding[id] = false; });
  el.addEventListener('input', () => { lastInput = performance.now(); f(+el.value); saveWeather(); syncWeather(false); });
});
$('wxNat').onclick = () => { weather.mode = 'natural'; saveWeather(); syncWeather(true); };
$('wxCus').onclick = () => { toCustom(); saveWeather(); syncWeather(true); };
$('wxReset').onclick = () => { weatherDefaults(); saveWeather(); wxs.fast = 4; syncWeather(true); toast("Back to this map's natural weather"); };
document.querySelectorAll('#wxSky button').forEach(b => b.onclick = () => { weather.sky = b.dataset.sky; wxs.fast = 4; moodUntil = simT + moodLen(); saveWeather(); syncWeather(true); });
$('wxChg').onclick = () => { weather.changing = !weather.changing; moodUntil = simT + moodLen(); saveWeather(); syncWeather(true); toast(weather.changing ? 'The weather will change now and then' : 'The weather stays as it is'); };
$('wxClose').onclick = toggleWeather; $('bWx').onclick = toggleWeather;

// ---------- chart
const chart = { mode: 'course', s: 0.012, cx: 0, cz: 0, img: null, x0: -36000, z0: -44000, size: 82000, drag: null, moved: false };
function chartBox() { const b = MAP.chartBox || { x0: -36000, z0: -44000, size: 82000 }; chart.x0 = b.x0; chart.z0 = b.z0; chart.size = b.size; }
const cc = $('chartC'), cx2 = cc.getContext('2d');
function buildChartImg() {
  chartBox(); const N = 1100, img = new ImageData(N, N), mpp = chart.size / N, d = img.data, H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = (MAP.chartH || ((a, b) => depthAt(a, b, true)))(chart.x0 + (x + 0.5) * mpp, chart.z0 + (y + 0.5) * mpp);
  const CL = MAP.chart;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const h = H[y * N + x], k = (y * N + x) * 4; let c;
    if (h > 0) {
      const sh = x > 0 && y > 0 ? (h - H[(y - 1) * N + x - 1]) * 0.012 : 0;
      const coast = (x > 0 && H[y * N + x - 1] <= 0) || (y > 0 && H[(y - 1) * N + x] <= 0) || (x < N - 1 && H[y * N + x + 1] <= 0) || (y < N - 1 && H[(y + 1) * N + x] <= 0);
      c = coast ? CL.coast : [CL.land[0] - h * CL.step[0] + sh * 40, CL.land[1] - h * CL.step[1] + sh * 40, CL.land[2] - h * CL.step[2] + sh * 30];
    } else if (CL.sea) c = h > -5 ? CL.sea[0] : h > -20 ? CL.sea[1] : CL.sea[2];
    else if (h > -5) c = [150, 203, 222]; else if (h > -20) c = [184, 221, 233]; else c = [226, 240, 244];
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
  }
  const off = document.createElement('canvas'); off.width = off.height = N; off.getContext('2d').putImageData(img, 0, 0); chart.img = off;
}
function toggleChart() {
  const el = $('chart'); el.hidden = !el.hidden;
  if (!el.hidden) { if (!chart.img) buildChartImg(); chart.cx = B.x; chart.cz = B.z; drawChart(); }
}
function drawChart() {
  if ($('chart').hidden) return;
  const dpr = devicePixelRatio || 1, W = cc.clientWidth, H = cc.clientHeight;
  if (cc.width !== W * dpr) { cc.width = W * dpr; cc.height = H * dpr; }
  const c = cx2; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = chart.s, toX = x => W / 2 + (x - chart.cx) * s, toY = z => H / 2 + (z - chart.cz) * s;
  c.fillStyle = MAP.chart.bg || '#e2f0f4'; c.fillRect(0, 0, W, H);
  c.imageSmoothingEnabled = true; c.drawImage(chart.img, toX(chart.x0), toY(chart.z0), chart.size * s, chart.size * s);
  c.strokeStyle = 'rgba(40,80,110,.15)'; c.lineWidth = 1; c.font = '12px Outfit,sans-serif'; c.fillStyle = 'rgba(40,80,110,.55)';
  const step = s > 0.03 ? 1000 : 5000;
  for (let x = Math.ceil((chart.cx - W / 2 / s) / step) * step; x < chart.cx + W / 2 / s; x += step) { c.beginPath(); c.moveTo(toX(x), 0); c.lineTo(toX(x), H); c.stroke(); }
  for (let z = Math.ceil((chart.cz - H / 2 / s) / step) * step; z < chart.cz + H / 2 / s; z += step) { c.beginPath(); c.moveTo(0, toY(z)); c.lineTo(W, toY(z)); c.stroke(); }
  c.textAlign = 'center'; c.font = 'italic 500 15px Outfit,sans-serif'; c.fillStyle = '#4b3a20';
  if (MAP.episodes) { // the route of the voyage, episode by episode
    const E = MAP.episodes; c.strokeStyle = 'rgba(120,30,20,.55)'; c.lineWidth = 2; c.setLineDash([2, 6]); c.beginPath();
    E.forEach((e, i) => { const [x, y] = [toX(e.x), toY(e.z)]; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); c.setLineDash([]);
    c.font = '600 11px Georgia,serif'; c.fillStyle = 'rgba(90,58,26,.45)'; for (const [t, x, z] of MAP.labels || []) { c.save(); c.translate(toX(x), toY(z)); c.fillText(t.split('').join('\u2009'), 0, 0); c.restore(); }
    E.forEach((e, i) => { const x = toX(e.x), y = toY(e.z); c.fillStyle = '#7a2418'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); c.font = 'italic 600 14px Georgia,serif'; c.fillStyle = '#4a2a10'; c.fillText(`${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'][i]} · ${e.name}`, x, e.lab > 0 ? y + 20 : y - 9); });
  } else ISL.forEach(I => c.fillText(I.name, toX(I.x), toY(I.z + I.R / I.asp * 0.2 + 0) - 2));
  c.font = '11px Outfit,sans-serif'; c.fillStyle = '#9b2c22';
  ISL.forEach(I => { if (I.light) { const x = toX(I.x + I.light[0]), y = toY(I.z + I.light[2]); c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); } });
  for (const b of BERGS) { c.fillStyle = '#ffffff'; c.strokeStyle = '#6f9ab3'; c.lineWidth = 1; c.beginPath(); c.arc(toX(b.x), toY(b.z), Math.max(2.5, b.R * s), 0, 7); c.fill(); c.stroke(); }
  // track
  c.strokeStyle = 'rgba(180,60,40,.7)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath();
  let pen = false; for (const q of track) { if (!q) { pen = false; continue; } pen ? c.lineTo(toX(q[0]), toY(q[1])) : c.moveTo(toX(q[0]), toY(q[1])); pen = true; } if (pen) c.lineTo(toX(B.x), toY(B.z)); c.stroke(); c.setLineDash([]);
  if (opt.helm) { const a = opt.helmTarget * D2R; c.strokeStyle = 'rgba(20,90,140,.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(toX(B.x), toY(B.z)); c.lineTo(toX(B.x + Math.sin(a) * 60000), toY(B.z - Math.cos(a) * 60000)); c.stroke(); }
  // boat
  c.save(); c.translate(toX(B.x), toY(B.z)); c.rotate(B.heading * D2R); c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(0, -11); c.lineTo(6, 8); c.lineTo(-6, 8); c.closePath(); c.fill(); c.restore();
  // wind & scale
  c.save(); c.translate(W - 60, H - 70); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(0, 0, 34, 0, 7); c.fill();
  c.rotate((wind.from + 180) * D2R); c.strokeStyle = '#1d3140'; c.fillStyle = '#1d3140'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 22); c.lineTo(0, -16); c.stroke(); c.beginPath(); c.moveTo(0, -24); c.lineTo(6, -12); c.lineTo(-6, -12); c.fill(); c.restore();
  c.fillStyle = '#1d3140'; c.font = '12px Outfit,sans-serif'; c.textAlign = 'center'; c.fillText(`wind ${Math.round(wind.tws * kn)} kn`, W - 60, H - 22);
  const sb = s > 0.03 ? 1000 : 5000; c.fillRect(20, H - 30, sb * s, 3); c.textAlign = 'left'; c.fillText(sb >= 1000 ? `${sb / 1000} km` : `${sb} m`, 20, H - 38);
  c.textAlign = 'left'; c.fillText('N ↑', 20, H - 56);
}
cc.addEventListener('pointerdown', e => { chart.drag = [e.clientX, e.clientY]; chart.moved = false; cc.setPointerCapture(e.pointerId); });
cc.addEventListener('pointermove', e => { if (!chart.drag) return; const dx = e.clientX - chart.drag[0], dy = e.clientY - chart.drag[1]; if (Math.abs(dx) + Math.abs(dy) > 3) chart.moved = true; chart.drag = [e.clientX, e.clientY]; chart.cx -= dx / chart.s; chart.cz -= dy / chart.s; drawChart(); });
cc.addEventListener('pointerup', e => {
  if (chart.drag && !chart.moved && chart.mode === 'tele') {
    const r = cc.getBoundingClientRect(), x = chart.cx + (e.clientX - r.left - r.width / 2) / chart.s, z = chart.cz + (e.clientY - r.top - r.height / 2) / chart.s;
    if (teleportTo(x, z)) drawChart();
  } else if (chart.drag && !chart.moved) {
    const r = cc.getBoundingClientRect(), x = chart.cx + (e.clientX - r.left - r.width / 2) / chart.s, z = chart.cz + (e.clientY - r.top - r.height / 2) / chart.s;
    const br = (Math.atan2(x - B.x, -(z - B.z)) * R2D + 360) % 360;
    opt.helm = true; opt.helmTarget = br; syncButtons();
    const twa = Math.abs(angDiff(br, wind.from));
    toast(`Autohelm set to ${Math.round(br)}°, ${fmtKm(Math.hypot(x - B.x, z - B.z))}` + (twa < 40 ? ' — that is upwind, you will need to tack' : ''));
    drawChart();
  }
  chart.drag = null;
});
cc.addEventListener('wheel', e => { e.preventDefault(); const r = cc.getBoundingClientRect(), mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2; const wx = chart.cx + mx / chart.s, wz = chart.cz + my / chart.s; chart.s = Math.max(0.006, Math.min(0.4, chart.s * Math.exp(-e.deltaY * 0.0015))); chart.cx = wx - mx / chart.s; chart.cz = wz - my / chart.s; drawChart(); }, { passive: false });
$('cClose').onclick = toggleChart;
function setChartMode(m) {
  chart.mode = m; $('cModeC').classList.toggle('on', m === 'course'); $('cModeT').classList.toggle('on', m === 'tele'); cc.classList.toggle('tele', m === 'tele');
  $('cHint').textContent = m === 'tele' ? 'Click anywhere on open water to teleport the boat there. Scroll to zoom, drag to pan.' : 'Click the chart to point the autohelm there. Scroll to zoom, drag to pan.';
}
$('cModeC').onclick = () => setChartMode('course'); $('cModeT').onclick = () => setChartMode('tele'); $('cCenter').onclick = () => { chart.cx = B.x; chart.cz = B.z; drawChart(); };

// ---------- sound (all synthesized)
const sfx = { ctx: null, thump() { }, gull() { }, crack() { }, blow() { }, splash() { } };
let A = {};
function initAudio() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(); sfx.ctx = ctx;
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16; } }
    const src = r => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = r; s.start(0, Math.random() * 3.5); return s; };
    const filt = (type, f, q) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
    const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
    A.master = gain(0); A.master.connect(ctx.destination);
    A.windF = filt('bandpass', 600, 0.5); A.wind = gain(0); chain(src(1), A.windF, A.wind, A.master);
    A.whistF = filt('bandpass', 1900, 9); A.whist = gain(0); chain(src(1.2), A.whistF, A.whist, A.master);
    A.waterF = filt('lowpass', 600, 0.7); A.water = gain(0); chain(src(0.75), A.waterF, A.water, A.master);
    // a foiler in flight: the foils' hum (a tone that rises with speed) over the hiss of the struts cutting the water
    A.foil = gain(0); A.foilO = ctx.createOscillator(); A.foilO.type = 'triangle'; A.foilO.frequency.value = 200; A.foilF = filt('bandpass', 400, 6);
    chain(A.foilO, A.foilF, A.foil, A.master); A.foilO.start(); A.foilH = gain(0); chain(src(1.6), filt('highpass', 2200, 0.6), A.foilH, A.master);
    A.sea = gain(0.06); chain(src(0.5), filt('lowpass', 360, 0.5), A.sea, A.master);
    A.surf = gain(0); chain(src(0.6), filt('lowpass', 1000, 0.4), A.surf, A.master);
    A.rain = gain(0); chain(src(1.7), filt('highpass', 1500, 0.5), filt('lowpass', 6500, 0.4), A.rain, A.master); // rain hiss on the sea and the sails
    A.rainL = gain(0); chain(src(0.9), filt('bandpass', 420, 0.6), A.rainL, A.master);
    A.flap = gain(0); A.flapAmt = gain(0); chain(src(1.3), filt('bandpass', 1000, 0.7), A.flap, A.flapAmt, A.master);
    A.lfo = ctx.createOscillator(); A.lfo.type = 'square'; A.lfo.frequency.value = 6; A.lfoD = gain(0.5); A.lfo.connect(A.lfoD); A.lfoD.connect(A.flap.gain); A.flap.gain.value = 0.5; A.lfo.start();
    // diesel: a low firing pulse (three cylinders: 1.5 pulses per revolution) through a muffler, plus mechanical clatter
    A.eng = gain(0); A.engO = ctx.createOscillator(); A.engO.type = 'sawtooth'; A.engO.frequency.value = 21; A.engF = filt('lowpass', 220, 2.5);
    A.engO2 = ctx.createOscillator(); A.engO2.type = 'square'; A.engO2.frequency.value = 42; A.engG2 = gain(0.25);
    chain(A.engO, A.engF, A.eng, A.master); chain(A.engO2, A.engG2, A.engF); A.engO.start(); A.engO2.start();
    A.engN = gain(0); A.engNF = filt('bandpass', 900, 1.2); chain(src(1.1), A.engNF, A.engN, A.master);
    A.churn = gain(0); chain(src(0.8), filt('lowpass', 700, 0.6), A.churn, A.master);
    sfx.clunk = () => { const t = ctx.currentTime, g = gain(0), s = src(0.7), f = filt('bandpass', 260, 2); chain(s, f, g, A.master); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); s.stop(t + 0.25); };
    sfx.squeak = v => { const t = ctx.currentTime, o = ctx.createOscillator(), g = gain(0), f = filt('bandpass', 700, 6); o.type = 'sawtooth'; const f0 = 380 + Math.random() * 300; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (0.8 + Math.random() * 0.5), t + 0.25);
      chain(o, f, g, A.master); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07 * v, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.start(t); o.stop(t + 0.35); };
    sfx.chime = () => { const t0 = ctx.currentTime; [523, 659, 784].forEach((fq, i) => { const o = ctx.createOscillator(), g = gain(0), t = t0 + i * 0.12; o.type = 'sine'; o.frequency.value = fq; chain(o, g, A.master); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.08, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2); o.start(t); o.stop(t + 1.3); }); };
    sfx.thump = () => { const t = ctx.currentTime, g = gain(0), s = src(0.5), f = filt('lowpass', 180, 1); chain(s, f, g, A.master); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); s.stop(t + 0.6); };
    sfx.crack = (vol) => {
      const t0 = ctx.currentTime, n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) { const t = t0 + i * (0.05 + Math.random() * 0.2), g = gain(0), sr = src(1.4), f = filt('bandpass', 1400 + Math.random() * 1600, 0.9); chain(sr, f, g, A.master); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12 + Math.random() * 0.2); sr.stop(t + 0.5); }
      const g = gain(0), sr = src(0.35), f = filt('lowpass', 110, 0.7); chain(sr, f, g, A.master); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.9 * vol, t0 + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t0 + 2.4); sr.stop(t0 + 2.6);
    };
    sfx.blow = (vol, big) => {
      const t = ctx.currentTime, g = gain(0), sr = src(big ? 0.6 : 1.1), f = filt(big ? 'lowpass' : 'bandpass', big ? 700 : 1500, big ? 0.5 : 0.7); chain(sr, f, g, A.master);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((big ? 0.8 : 0.35) * vol, t + (big ? 0.15 : 0.03)); g.gain.exponentialRampToValueAtTime(0.001, t + (big ? 2.2 : 0.45)); sr.stop(t + (big ? 2.4 : 0.6));
    };
    sfx.splash = (vol) => {
      const t = ctx.currentTime, g = gain(0), sr = src(1.2), f = filt('bandpass', 1300 + Math.random() * 900, 0.6); chain(sr, f, g, A.master);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.6 * vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); sr.stop(t + 0.6);
    };
    sfx.gull = (pm = 1) => {
      const t0 = ctx.currentTime, pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null, out = gain(0.035);
      if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; out.connect(pan); pan.connect(A.master); } else out.connect(A.master);
      const n = 2 + Math.floor(Math.random() * 3), base = (1300 + Math.random() * 500) * pm;
      for (let i = 0; i < n; i++) {
        const t = t0 + i * (0.28 + Math.random() * 0.1), o = ctx.createOscillator(), g = gain(0), f = filt('bandpass', 2200, 2.5);
        o.type = 'sawtooth'; o.frequency.setValueAtTime(base * 1.25, t); o.frequency.exponentialRampToValueAtTime(base * 0.72, t + 0.22);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        chain(o, f, g, out); o.start(t); o.stop(t + 0.3);
      }
    };
  } catch (e) { sfx.ctx = null; }
}
let gullT = 0, crackT = 8, surfT = 0, surfV = 0, landNear = 0;
function updateAudio(dtR) {
  const ctx = sfx.ctx; if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => { });
  const t = ctx.currentTime, st = (p, v, tc = 0.25) => p.setTargetAtTime(v, t, tc);
  st(A.master.gain, opt.sound && running ? 0.9 : 0, 0.6);
  const aws = B.aws;
  st(A.wind.gain, Math.min(0.55, 0.025 + Math.pow(aws / 11, 2) * 0.32)); st(A.windF.frequency, 320 + aws * 60, 0.5);
  st(A.whist.gain, smooth(7, 15, aws) * 0.045); st(A.whistF.frequency, 1500 + aws * 60, 0.8);
  const sp = Math.max(0, B.u);
  const fly = BOAT.foil ? B.fh : 0, skim = BOAT.surf ? B.plane : 0;
  st(A.water.gain, Math.min(0.42, sp / 4 * 0.32) * (0.7 + 0.3 * Math.sin(simT * 1.4) * Math.sin(simT * 0.37 + 1)) * (1 - 0.8 * fly));
  st(A.foil.gain, fly * smooth(6, 16, sp) * 0.035, 0.6); st(A.foilO.frequency, 140 + sp * 11, 0.8); st(A.foilF.frequency, 280 + sp * 22, 0.8);
  st(A.foilH.gain, fly * smooth(5, 20, sp) * 0.05 + skim * smooth(3, 13, sp) * 0.045, 0.6); st(A.waterF.frequency, 380 + sp * 260, 0.4);
  st(A.sea.gain, 0.05 + Hs * 0.04);
  { const on = HB.on && B.rpm > 50, rp = B.rpm, load = Math.min(1, Math.abs(B.thrust) / (BOAT.dock ? BOAT.dock.T0 : 1)); // engine (harbour mode)
    st(A.eng.gain, on ? 0.16 + 0.12 * load : 0, 0.15); st(A.engO.frequency, Math.max(8, rp / 40), 0.1); st(A.engO2.frequency, Math.max(16, rp / 20), 0.1); st(A.engF.frequency, 160 + rp * 0.08 + load * 200, 0.2);
    st(A.engN.gain, on ? 0.012 + 0.02 * load : 0, 0.2); st(A.engNF.frequency, 600 + rp * 0.3, 0.2);
    st(A.churn.gain, HB.on ? Math.min(0.25, Math.abs(B.wash || 0) * 0.035) * (B.gear !== 0 ? 1 : 0) : 0, 0.3); }
  st(A.rain.gain, U.uRain.value * 0.16, 1.5); st(A.rainL.gain, U.uRain.value * 0.07, 1.5);
  const luff = Math.max(1 - smooth(-1, 6, B.mainAoA), (1 - smooth(0, 6, B.jibAoA + 3)) * 0.8) * Math.min(1, aws / 4);
  st(A.flapAmt.gain, luff * 0.5, 0.1); st(A.lfo.frequency, 4 + aws * 0.45, 0.5);
  surfT -= dtR;
  if (surfT <= 0) {
    surfT = 1; let land = 0, near = 0;
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; if (depthAt(B.x + Math.cos(a) * 350, B.z + Math.sin(a) * 350) > 0) land++; if (depthAt(B.x + Math.cos(a) * 1400, B.z + Math.sin(a) * 1400) > 0) near++; }
    surfV = land / 12; landNear = near;
  }
  st(A.surf.gain, surfV * 0.35 * (0.6 + 0.4 * Math.sin(simT * 0.5)), 0.8);
  crackT -= dtR;
  if (crackT <= 0 && BERGS.length) { crackT = 12 + Math.random() * 35; let d = 1e9; for (const b of BERGS) d = Math.min(d, Math.hypot(b.x - B.x, b.z - B.z) - b.R); if (d < 2500 && opt.sound) sfx.crack(Math.max(0.15, 1 - d / 2500)); }
  gullT -= dtR;
  if (gullT <= 0) { gullT = 4 + Math.random() * 10; if (landNear > 0 && sky.el > 2 && opt.sound) sfx.gull(); }
}

// ---------- main loop
let last = performance.now(), acc = 0, saveT = 0, introAng = 0;
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); drawChart(); }
addEventListener('resize', resize);
function loop(now) {
  const dtR = Math.min(0.1, (now - last) / 1000); last = now;
  if (running) {
    acc += dtR * voyage; let n = 0;
    while (acc >= 1 / 60 && n < 60) { physics(1 / 60); acc -= 1 / 60; n++; }
    hours += dtR * voyage * daySpeed / 3600;
    saveT += dtR; if (saveT > 5) { saveT = 0; save(); }
  } else { simT += dtR; introAng += dtR * 0.025; cam.yaw = 0.35 + introAng; }
  updateSky(false);
  updateVisuals(dtR);
  updateLife(running ? dtR * voyage : dtR);
  updateMonsters(running ? dtR * voyage : dtR);
  updateHud(dtR); updateAudio(dtR);
  if (!$('chart').hidden && Math.floor(now / 500) !== Math.floor((now - dtR * 1000) / 500)) drawChart();
  present(dtR); adaptRes(dtR);
  requestAnimationFrame(loop);
}
function begin(cont) {
  const sv = cont ? loadSave() : null;
  resetBoat();
  if (MAP.dock) dockBegin(); else if (HB.on) dockEnd();
  if (sv) {
    Object.assign(B, { x: sv.x, z: sv.z, heading: sv.heading, main: sv.main, jib: sv.jib, reef: sv.reef || 0, u: 1 }); hours = sv.hours; simT = sv.simT || 0; track.push(...(sv.track || []));
    O.x = Math.round(B.x / 500) * 500; O.z = Math.round(B.z / 500) * 500; camHeading = B.heading * D2R; if (BOAT.surf) { surfReady(); B.main = sv.main; }
  } else { try { localStorage.removeItem(saveKey()); } catch (e) { } }
  cam.yaw = 0.35; cam.pitch = 0.16;
  started = running = true; lastInput = performance.now();
  if (LOWQ && !life.touchInit) { life.touchInit = 1; opt.autoTrim = true; }
  $('intro').classList.add('gone'); opt.hud = true; $('hud').classList.remove('off'); $('bShow').hidden = true;
  if (!sfx.ctx) initAudio(); syncButtons(); updateSky(true);
  setTimeout(() => toast(MAP.dock ? `${HB_PRESETS[HB.preset].name}, ${Math.round(wind.base * kn)} knots. Your berth is the free slot by the marinero` : `The wind is ${Math.round(wind.base * kn)} knots from the ${compass(wind.from)}`, 4000), 1500);
}
function openMaps() {
  save(); if (HB.on) dockEnd(); running = false; started = false; $('bShow').hidden = true; $('tr').classList.remove('open');
  if (!$('chart').hidden) toggleChart();
  $('intro').classList.remove('gone'); $('hud').classList.add('off'); syncIntro();
}
function syncIntro() {
  $('introP').textContent = MAP.intro;
  document.querySelectorAll('#maps button').forEach(b => b.classList.toggle('on', b.dataset.map === MAP_ID));
  document.querySelectorAll('#boats button').forEach(b => { b.classList.toggle('on', b.dataset.boat === BOAT_ID); b.disabled = !!MAP.dock && !BOATS[b.dataset.boat].dock; });
  const sf = !!BOAT.surf && !MAP.dock; $('keysSail').hidden = !!MAP.dock || sf; $('keysSurf').hidden = !sf; $('keysDock').hidden = !MAP.dock; $('go').textContent = MAP.dock ? 'Start the engine' : sf ? 'Hit the water' : 'Cast off';
  $('cont').hidden = !loadSave();
}
function selectMap(id) {
  if (id === MAP_ID) return;
  $('go').disabled = true; $('cont').hidden = true; $('status').textContent = 'Charting the waters…';
  setTimeout(() => {
    if (MAPS[id] && MAPS[id].dock && !BOATS[BOAT_ID].dock) selectBoatModel('cruiser');
    build(id); resetBoat(); cam.dist = BT.cam.dist * 1.1; cam.pitch = 0.12; updateSky(true); syncIntro();
    $('go').disabled = false; $('status').textContent = 'Best with sound on.';
  }, 40);
}
$('maps').innerHTML = Object.keys(MAPS).map(k => `<button data-map="${k}"><b></b><span></span></button>`).join('');
document.querySelectorAll('#maps button').forEach(b => { b.querySelector('b').textContent = MAPS[b.dataset.map].name; b.querySelector('span').textContent = MAPS[b.dataset.map].short; b.onclick = () => selectMap(b.dataset.map); });
$('boats').innerHTML = Object.keys(BOAT_INFO).map(k => `<button data-boat="${k}"><b></b><span></span></button>`).join('');
document.querySelectorAll('#boats button').forEach(b => { b.querySelector('b').textContent = BOAT_INFO[b.dataset.boat].name; b.querySelector('span').textContent = BOAT_INFO[b.dataset.boat].short; b.onclick = () => { if (b.dataset.boat !== BOAT_ID) { selectBoatModel(b.dataset.boat); syncIntro(); } }; });
$('bMaps').onclick = openMaps;

// ---------- fullscreen (F). iPhone Safari has no Fullscreen API: there the button explains Add to Home Screen instead,
// and inside the installed app (already full screen) it is hidden.
const FS = {
  api: !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen),
  el: () => document.fullscreenElement || document.webkitFullscreenElement || null,
  home: () => navigator.standalone === true || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches,
};
function syncFull() {
  const on = !!FS.el(), b = $('bFull');
  b.hidden = !FS.api ? FS.home() : (!on && matchMedia('(display-mode: fullscreen)').matches);
  b.classList.toggle('on', on); b.firstChild.textContent = on ? 'Exit fullscreen' : 'Fullscreen';
}
function toggleFull() {
  lastInput = performance.now();
  if (!FS.api) { if (!FS.home()) toast('For full screen, tap Share, then Add to Home Screen', 6000); return; }
  const d = document, de = d.documentElement;
  const p = FS.el() ? (d.exitFullscreen || d.webkitExitFullscreen).call(d)
    : (de.requestFullscreen ? de.requestFullscreen({ navigationUI: 'hide' }) : de.webkitRequestFullscreen());
  if (p && p.catch) p.catch(() => toast('Fullscreen is not allowed here'));
}
$('bFull').onclick = toggleFull;
document.addEventListener('fullscreenchange', syncFull); document.addEventListener('webkitfullscreenchange', syncFull);
syncFull();
hbUiInit();
$('go').onclick = () => begin(false);
$('cont').onclick = () => begin(true);
function init() {
  resize();
  setTimeout(() => {
    let id = 'adriatic'; try { id = localStorage.getItem('openwater.map') || 'adriatic'; } catch (e) { }
    let bid = 'cruiser'; try { bid = localStorage.getItem('openwater.boat') || 'cruiser'; } catch (e) { }
    if (MAPS[id] && MAPS[id].dock && !(BOATS[bid] && BOATS[bid].dock)) bid = 'cruiser';
    selectBoatModel(bid);
    build(id); resetBoat(); cam.pitch = 0.12; cam.dist = BT.cam.dist * 1.1;
    updateSky(true); syncIntro();
    $('go').disabled = false; $('status').textContent = 'Best with sound on.';
    if (!window.__TEST) requestAnimationFrame(t => { last = t; loop(t); });
  }, 40);
}
window.__sail = { B, weather, wxs, cloudShadeAt, present: (dt = 1) => present(dt), scene, snapWeather, setSky: m => { weather.sky = m; snapWeather(); }, get MAP() { return MAP; }, MON, mon: (sec, dt = 0.05) => { for (let i = 0; i < sec / dt; i++) { simT += dt; updateMonsters(dt); } }, selectBoatModel, get BT() { return BT; }, selectMap, build: id => { build(id); resetBoat(); }, BERGS, opt, get hours() { return hours; }, set hours(v) { hours = v; }, updateSky, begin, cam, toggleChart, toggleView, toggleFull, wind, set Hs(v) { Hs = v; }, get Hs() { return Hs; }, set Hsw(v) { Hsw = v; }, get Hsw() { return Hsw; }, gustAt, leeAt, seaAmpAt, seaTarget, LEE, waveH, get O() { return O; }, WAVES, HB, hbStart, dockStep: () => dockStep, surfButton, surfFall: t => surfFall(B, t, t === 'over' ? 'gust' : 'lull'), setView, teleport: (x, z, h) => { B.x = x; B.z = z; B.heading = h; O.x = Math.round(x / 500) * 500; O.z = Math.round(z / 500) * 500; resetWake(); camHeading = h * D2R; }, ISL, glowPts, hud: () => { hudT = 1; updateHud(0); }, life: (sec, dt = 0.05) => { for (let i = 0; i < sec / dt; i++) { simT += dt; updateWind(hours, simT, O); updateWaveUniforms(simT, O); updateLife(dt); } }, lifeState: () => life, advance: sec => { for (let i = 0; i < sec * 60; i++) physics(1 / 60); hours += sec * daySpeed / 3600; }, water: () => ({ wake, spray, boat, camera, foamBake, renderer }), play: (sec, fps = 30) => { for (let f = 0; f < sec * fps; f++) { for (let i = 0; i < 60 / fps; i++) physics(1 / 60); updateVisuals(1 / fps); } hours += sec * daySpeed / 3600; }, detail: () => { updateDetail(true); return DET; }, depthAt, render: (dt = 1) => { updateSky(true); updateVisuals(0.016); present(dt); }, look, setLook, setFov, renderer, U, RES, adaptRes, FIN, AO };
init();
