// Boat physics: pure functions, shared by the page and the headless tuner.
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const BOATS = {
  cruiser: { mass: 4600, mainArea: 26, jibArea: 21, hCE: 5.4, GM: 1.15, Ix: 15500, mainMin: 9, mainMax: 85, jibMin: 12, jibMax: 68,
    fric: 78, wave: 1300, vh: 3.6, lat: [2700, 1100, 600], rudDrag: 300, turn: 0.2, yawTau: 0.9, wh: 0.028, windage: 3, draft: 1.9, helmK: 1, helmD: 1,
    // harbour manoeuvring (dockStep): 20 hp saildrive, no bow thruster unless the scenario fits one
    dock: { Lh: 8.6, T0: 2000, astern: 0.6, idle: 850, max: 3000, pw: 0.2, propX: -1.7, Ap: 0.11, wash: 0.6, rudA: 0.45, rudX: -3.7,
      AL: 16, AF: 6, xCE: 0.6, Xu: 40, Yv: 300, Yvv: 2600, Nr: 2500, Nrr: 42000, Nur: 15000, rz: 2.4, thr: 900, thrX: 4.1, propD: 1.1, hW: 3 } },
  jclass: { mass: 165000, mainArea: 500, jibArea: 300, hCE: 19.5, GM: 2.15, Ix: 2.7e6, mainMin: 6, mainMax: 80, jibMin: 8, jibMax: 58,
    fric: 430, wave: 19000, vh: 6.5, lat: [36000, 14000, 8000], rudDrag: 3500, turn: 0.05, yawTau: 2.6, wh: 0.02, windage: 16, draft: 4.7, helmK: 0.9, helmD: 2.2 },
  garcia: { mass: 15500, mainArea: 62, jibArea: 52, hCE: 8.2, GM: 1.45, Ix: 82000, mainMin: 13, mainMax: 82, jibMin: 17, jibMax: 66,
    fric: 150, wave: 5500, vh: 4.36, lat: [5200, 2500, 1500], rudDrag: 700, turn: 0.13, yawTau: 1.4, wh: 0.03, windage: 11, draft: 1.3, helmK: 1, helmD: 1.3,
    // 75 hp shaft drive just ahead of the rudder (strong prop walk and prop wash), 1.8 kN bow thruster
    dock: { Lh: 12.8, T0: 5500, astern: 0.55, idle: 800, max: 2800, pw: 0.45, propX: -4.7, Ap: 0.25, wash: 0.8, rudA: 1.1, rudX: -5.7,
      AL: 34, AF: 12, xCE: 1.0, Xu: 120, Yv: 900, Yvv: 7500, Nr: 12000, Nrr: 260000, Nur: 90000, rz: 3.6, thr: 1800, thrX: 6.3, propD: 1.4, hW: 4.5 } },
  // 5.3 m racing catamaran, two crew (helm + trapeze). Heel is a roll about the leeward hull (see stepBoat):
  // hs = hull half-spacing, zG/zC = boat/crew CG above the hull bottom, trap = how far the trapeze takes the crew outboard of the hull
  cat: { mass: 330, crew: 150, mainArea: 16.5, jibArea: 4.4, hCE: 3.7, hs: 1.13, zG: 0.62, zC: 1.0, trap: 1.15, Ix: 1250, cat: true, mainMin: 3, mainMax: 72, jibMin: 8, jibMax: 52,
    fric: 10, wave: 230, vh: 6.6, lat: [760, 170, 140], rudDrag: 45, turn: 0.12, yawTau: 0.5, wh: 0.06, windage: 0.9, draft: 0.95, helmK: 0.75, helmD: 0.9 },
  // 75 ft foiling monohull (AC75 class): 7.4 t, two canting arms with T-foils, T-rudder, double-skin main, no keel.
  // In the water she is a wide, flat, slow hull; from about 15 kn of boat speed the leeward foil carries all of her
  // and she flies with the hull 1.5 m clear of the sea. See foilStep for the foil parameters.
  ac75: { mass: 7400, mainArea: 140, jibArea: 88, hCE: 12.5, GM: 2.4, Ix: 2.4e5, mainMin: 1, mainMax: 62, jibMin: 6, jibMax: 50,
    fric: 55, wave: 1800, vh: 5.4, lat: [5000, 3000, 2000], rudDrag: 60, turn: 0.05, vTurn: 9, yawTau: 1.1, wh: 0.02, windage: 2, draft: 3.6, helmK: 0.8, helmD: 1.6,
    // to/land: take-off and landing speed (m/s), arm: mass of one arm with its foil (kg), pivX/armL: arm pivot outboard
    // of the centre-line and arm length (m), lf: lever of the leeward foil's lift, cdA: drag area of foils, arms and
    // rudder in the water (m²), span: induced-drag span factor (π b² e, m²), ride: hull height above the sea when flying
    foil: { to: 6.3, land: 5.0, arm: 1150, pivX: 2.15, armL: 4.3, lf: 4.4, cdA: 0.02, span: 75, ride: 1.55 } },
  // windsurfer: 2.45 m freeride board, one sail (no jib, no rudder), a 75 kg rider who is also the ballast. See surfStep.
  // cap: the heeling moment the rider can hold leaning right out in the harness (N m), hCE: height of the sail's pull
  surf: { surf: true, mass: 97, mainArea: 8.4, jibArea: 0, hCE: 1.75, cap: 1120, mainMin: 4, mainMax: 90, jibMin: 0, jibMax: 0, GM: 0.3, Ix: 20,
    fric: 9, wave: 0, vh: 3, lat: [150, 170, 220], rudDrag: 0, turn: 0.2, yawTau: 0.25, wh: 0, windage: 0.45, draft: 0.55, helmK: 1.6, helmD: 0.35 },
};
let BOAT = BOATS.cruiser;
function sailCoeffs(a) { // a: angle of attack, degrees, >= 0
  a = Math.min(Math.max(a, 0), 180);
  let cl;
  if (a <= 22) cl = 1.45 * Math.sin(a / 22 * Math.PI / 2);
  else if (a <= 90) cl = 1.45 * (0.55 + 0.45 * Math.exp(-(a - 22) / 6)) * Math.cos((a - 22) / 68 * Math.PI / 2);
  else cl = 0;
  const s = Math.sin(Math.max(a - 8, 0) * D2R);
  const cd = 0.03 + 1.35 * s * s + 0.05 * cl * cl;
  return [cl, cd];
}
// Catamaran roll: with both hulls in the water the platform is very stiff; once the windward hull lifts the boat pivots
// on the leeward hull and the righting moment is just weight × lever arm, which shrinks as she heels further, so past
// the balance point she goes over. The crew moves to windward and out on the trapeze as the breeze builds. After a
// capsize the crew stands on the lower hull and pulls her back up with the righting line.
const CAT_PHI0 = 2.5 * Math.PI / 180, CAT_CAPSIZE = 1.05;
function catRM(b, ph) { // gravity moment about the immersed hull (positive = heels further to +x)
  const g = 9.81, mb = BOAT.mass - BOAT.crew, s = ph >= 0 ? 1 : -1, c = Math.cos(ph), sn = Math.sin(ph);
  return g * (mb * (-s * BOAT.hs * c + BOAT.zG * sn) + BOAT.crew * ((b.crewX - s * BOAT.hs) * c + BOAT.zC * sn));
}
function catHeel(b, Mh, dt) {
  const g = 9.81, mb = BOAT.mass - BOAT.crew, ph = b.heel, a = Math.abs(ph), s = ph >= 0 ? 1 : -1;
  // crew: to windward, out on the wire as the heeling moment builds; on the lower hull when capsized
  const RM0 = g * (mb * BOAT.hs + BOAT.crew * BOAT.hs), need = Math.min(1, Math.max(0, (Math.abs(Mh) - 0.18 * RM0) / (0.75 * RM0)));
  const wS = Mh >= 0 ? -1 : 1, want = b.capsized ? s * (BOAT.hs + 0.3) : wS * (0.35 + (BOAT.hs + BOAT.trap - 0.35) * need);
  b.crewX += Math.max(-2 * dt, Math.min(2 * dt, want - b.crewX));
  let Mr = a < CAT_PHI0 ? catRM(b, -CAT_PHI0) + (catRM(b, CAT_PHI0) - catRM(b, -CAT_PHI0)) * (ph + CAT_PHI0) / (2 * CAT_PHI0) : catRM(b, ph);
  if (a > 1.35) Mr -= s * 9000 * (a - 1.35); // mast and sail lying on the water
  let hd = 1400 + 9000 * (1 - Math.min(1, a / (2 * CAT_PHI0))) + (a > 1.2 ? 4000 : 0);
  // capsize and recovery
  if (!b.capsized && a > CAT_CAPSIZE) { b.capsized = true; b.capT = 0; }
  let Mx = 0;
  if (b.capsized) {
    b.capT += dt;
    if (b.capT > 9) Mx = -s * 5200 * Math.min(1, (b.capT - 9) / 4);
    if (a < 0.25) { b.capsized = false; b.capT = 0; }
    hd += 1500;
  }
  b.heelRate += ((Mh * (b.capsized ? 0.2 : 1) + Mr + Mx - hd * b.heelRate) / BOAT.Ix) * dt;
  b.heel += b.heelRate * dt;
  b.fly = Math.min(1, Math.max(0, (Math.abs(b.heel) - CAT_PHI0) / 0.06));
}
// Foiling monohull. The arms cant by themselves: the leeward arm is always down; once she is moving the windward one
// swings up clear of the water (its weight, far out to windward, helps hold her up), but only after the other arm is
// fully down, so through a tack the new leeward foil goes in first. The foil lift grows with speed squared and
// unloads the hull; when it can carry all of her at take-off speed she rises onto the foil (lift: fraction of the
// weight on the foil, fh: 0 in the water .. 1 flying) and the flight control holds her there down to the landing
// speed. Flying, the leeward foil's lift far outboard is what keeps her upright: a fixed moment, so if the sails
// heel her harder than that she rolls on over and splashes down onto the hull (splash: seconds left).
const AC_DOWN = 20 * Math.PI / 180, AC_UP = 122 * Math.PI / 180;
const armAng = up => AC_DOWN + (AC_UP - AC_DOWN) * up;
function armCG(F, up) { return F.pivX + F.armL * 0.8 * Math.sin(armAng(up)); } // arm + foil centre of mass, outboard of the centre-line
function foilStep(b, Mh, absA, side, dt) {
  const F = BOAT.foil, g = 9.81, u = Math.max(0, b.u), wI = side > 0 ? 1 : 0, lI = 1 - wI; // arms: 0 port, 1 starboard
  // both down when slow, and while she turns hard (into a tack or a gybe), so the new leeward foil is in first
  const slow = u < 2.6 || (absA < 24 && b.fh < 0.5) || (absA < 40 && Math.abs(b.r) > 0.06);
  for (let i = 0; i < 2; i++) {
    const tg = i === wI && !slow && b.arm[lI] < 0.03 ? 1 : 0;
    b.arm[i] += Math.max(-dt / 3.2, Math.min(dt / 3.2, tg - b.arm[i]));
  }
  const leeIn = (1 - b.arm[lI]) ** 2, vRef = b.fh > 0.5 ? F.land : F.to;
  b.lift = Math.min(1, (u / vRef) ** 2) * leeIn * (b.splash > 0 ? 0.3 : 1);
  b.splash = Math.max(0, b.splash - dt);
  const fly = b.lift > 0.985 && b.splash <= 0;
  b.fh = Math.max(0, Math.min(1, b.fh + (fly ? dt / 2.4 : -dt / (b.splash > 0 ? 0.35 : 1.1))));
  if (b.fh > 0.6 && Math.abs(b.heel) > 0.3) { b.splash = 5; b.splashes = (b.splashes || 0) + 1; }
  // drag: the hull (unloaded by the foil, clear once flying), the foils, arms and rudder, and the foil's induced drag
  const wet = (1 - b.fh) * (0.2 + 0.8 * (1 - b.lift)), nIn = 0.5 + 0.5 * (2 - b.arm[0] - b.arm[1]);
  const L = b.lift * BOAT.mass * g, qw = 0.5 * 1025 * Math.max(u, 1) ** 2;
  b.foilR = wet * (BOAT.fric * u * u + BOAT.wave * Math.min(1.6, (u / BOAT.vh) ** 4)) + qw * F.cdA * nIn + L * L / (qw * F.span) + (b.splash > 0 ? 900 * u : 0);
  // roll: arm weights (geometric), the leeward foil's lift (held up to a limit), the hull's form stability in the water
  const Marm = g * F.arm * (armCG(F, b.arm[1]) - armCG(F, b.arm[0])), sn = Math.sin(b.heel);
  const RMf = b.lift * BOAT.mass * g * F.lf, Mf = -RMf * Math.tanh(b.heel / 0.05);
  const Mhull = -(1 - b.fh) * BOAT.mass * g * BOAT.GM * sn * (1 + 0.6 * sn * sn) - F.arm * g * 3.5 * sn * (2 - b.arm[0] - b.arm[1]) / 2;
  b.load = Math.abs(Mh) / (RMf + Math.abs(Marm) + 1);
  const K = RMf / 0.05 + (1 - b.fh) * BOAT.mass * g * BOAT.GM + 1e5;
  const hd = 1.3 * Math.sqrt(K * BOAT.Ix);
  b.heelRate += ((Mh + Marm + Mf + Mhull - hd * b.heelRate) / BOAT.Ix) * dt;
  b.heel += b.heelRate * dt;
}
function newBoat() {
  return { x: 0, z: 0, heading: 0, u: 0, v: 0, r: 0, heel: 0, heelRate: 0,
    rudder: 0, main: 0.5, jib: 0.5, reef: 0, crewX: 0, fly: 0, capsized: false, capT: 0, arm: [0, 0], lift: 0, fh: 0, splash: 0, foilR: 0, load: 0,
    boom: 0, jibAng: 0, mainAoA: 0, jibAoA: 0, awa: 0, aws: 0, drive: 0, side: 0, aground: false,
    thr: 0, gear: 0, gearT: 0, rpm: 0, engOn: true, thrust: 0, bt: 0, btOn: false, clunk: 0, wash: 0,
    st: 1, pow: 0, lean: 0, need: 0, plane: 0, over: 0, under: 0, upT: 9, fall: null, man: null, done: null, falls: 0, easy: false }; // windsurfer
}
// wind: {vx, vz} true wind velocity (m/s, where air goes) in world (x east, z south)
function stepBoat(b, wind, dt, depthAt) {
  const ps = Math.sin(b.heading * D2R), pc = Math.cos(b.heading * D2R);
  const fx = ps, fz = -pc, rx = pc, rz = ps; // forward & starboard unit vectors
  const bvx = b.u * fx + b.v * rx, bvz = b.u * fz + b.v * rz;
  const ax = wind.vx - bvx, az = wind.vz - bvz;
  const af = ax * fx + az * fz, as = ax * rx + az * rz;
  const aws = Math.hypot(af, as) + 1e-6;
  const awa = Math.atan2(-as, -af) * R2D; // + = from starboard
  b.awa = awa; b.aws = aws;
  const absA = Math.abs(awa), side = awa >= 0 ? 1 : -1;
  // sail angles: sails weathervane to leeward, limited by the sheets
  const reefM = [1, 0.74, 0.52][b.reef], reefJ = [1, 0.72, 0.48][b.reef];
  const mainLim = BOAT.mainMin + (BOAT.mainMax - BOAT.mainMin) * b.main;
  const jibLim = BOAT.jibMin + (BOAT.jibMax - BOAT.jibMin) * b.jib;
  const mB = Math.min(mainLim, absA), jB = Math.min(jibLim, absA);
  b.boom += (-side * mB - b.boom) * Math.min(1, dt * 3); // boom side: leeward (port = negative)
  b.jibAng += (-side * jB - b.jibAng) * Math.min(1, dt * 4);
  const mA = absA - Math.abs(b.boom), jA = absA - Math.abs(b.jibAng);
  b.mainAoA = mA; b.jibAoA = jA;
  const [mcl, mcd] = sailCoeffs(mA);
  let [jcl, jcd] = sailCoeffs(jA + 3);
  // jib blanketed by the main when running
  const blanket = absA > 125 ? Math.max(0.4, 1 - (absA - 125) / 55 * 0.6) : 1;
  jcl *= blanket; jcd *= blanket;
  const cphi = Math.cos(b.heel);
  const q = 0.5 * 1.225 * aws * aws * cphi * cphi;
  const df = af / aws, ds = as / aws;
  const lf = side > 0 ? -ds : ds, ls = side > 0 ? df : -df;
  const Am = BOAT.mainArea * reefM, Aj = BOAT.jibArea * reefJ;
  const CL = mcl * Am + jcl * Aj * 1.08, CD = mcd * Am + jcd * Aj;
  const qa = 0.5 * 1.225 * aws * aws * BOAT.windage; // hull, rig and deckhouse windage
  const Ff = q * (CL * lf + CD * df) + qa * df, Fs = q * (CL * ls + CD * ds) + qa * ds * 0.5;
  b.drive = Ff; b.side = Fs;
  // hull
  const u = b.u, v = b.v;
  const wetF = BOAT.cat ? 1 - 0.42 * b.fly : 1;
  const Mh = Fs * BOAT.hCE * cphi;
  if (BOAT.foil) foilStep(b, Mh, absA, side, dt);
  let R = u >= 0 ? (BOAT.foil ? b.foilR : BOAT.fric * wetF * u * u + BOAT.wave * wetF * Math.pow(u / BOAT.vh, 6)) : -BOAT.fric * 3.3 * u * u;
  if (b.capsized) R += BOAT.mass * 1.2 * u;
  R += BOAT.rudDrag * b.rudder * b.rudder * u * Math.abs(u);
  const L = BOAT.lat, Flat = -(L[0] * Math.abs(u) + L[1]) * v - L[2] * v * Math.abs(v);
  const mF = BOAT.mass * 1.06, mS = BOAT.mass * 1.6;
  b.u += ((Ff - R + (b.seaF || 0)) / mF + 0.7 * b.r * v) * dt; // seaF: wave slope and added resistance, set by the page
  b.v += ((Fs + Flat) / mS - 0.7 * b.r * u) * dt;
  // heel
  if (BOAT.foil) { } // done in foilStep
  else if (BOAT.cat) catHeel(b, Mh, dt);
  else {
    const Mr = -BOAT.mass * 9.81 * BOAT.GM * Math.sin(b.heel) * (1 + 0.6 * Math.sin(b.heel) ** 2);
    const hd = 0.8 * Math.sqrt(BOAT.mass * 9.81 * BOAT.GM * BOAT.Ix);
    b.heelRate += ((Mh + Mr - hd * b.heelRate) / BOAT.Ix) * dt;
    b.heel += b.heelRate * dt;
  }
  // yaw
  const sp = Math.max(b.u, 0);
  const spT = BOAT.vTurn ? Math.min(sp, BOAT.vTurn) : sp; // a fast boat's turn rate is limited by the rudder's grip and the crew
  let rT = b.capsized ? side * 0.07 * Math.min(1, absA / 30) : b.rudder * (spT * BOAT.turn + 0.1 * BOAT.turn) - BOAT.wh * b.heel * Math.min(sp / 2, 1);
  if (absA < 70) rT += -side * 0.035 * (BOAT.turn / 0.2) * Math.max(0, 1 - sp / 1.5) * Math.min(aws / 5, 1.5);
  b.r += (rT - b.r) * Math.min(1, dt / BOAT.yawTau);
  b.heading = (b.heading + b.r * R2D * dt + 360) % 360;
  // move
  const nx = b.u * fx + b.v * rx, nz = b.u * fz + b.v * rz;
  b.x += nx * dt; b.z += nz * dt;
  b.aground = false;
  if (depthAt) {
    const d = depthAt(b.x, b.z);
    if (d > -BOAT.draft) { // keel touching
      b.aground = true;
      const k = Math.min(1, (d + BOAT.draft) / 1.2);
      b.u *= 1 - Math.min(1, dt * (2 + 8 * k)); b.v *= 1 - Math.min(1, dt * 4);
      if (d > -1.2) { b.x -= nx * dt * 1.2; b.z -= nz * dt * 1.2; }
    }
  }
}

// ---------- windsurfer. The rider is trim, ballast and rudder in one, so this is its own small model. The player gives
// two things: b.rudder (which way to turn the board: −0.6 … 0.6) and b.main (0 sail pulled right in … 1 let right out),
// plus surfFlip (tack or gybe). Automatic: leaning out against the pull (b.lean 0 … 1 right out in the harness, follows
// b.need with the rider's reaction time), getting onto the plane (b.plane), footstraps, waterstarts.
// b.st is the side the rider stands on (+1 starboard). The sail works when the wind comes from that side.
// Falls (b.fall): 'over' = pulled over the front when the sail pulls harder than the rider can hold for a moment,
// 'back' = dropped into the water when the pull vanishes while leaning far out. After either the rider floats, then
// waterstarts: SURF gives the moments (s) when the splash is over and when standing again.
// b.man: a tack or gybe under way { type, t, T, q, from, to }. A gybe is a matter of timing: the sail is flipped best as the
// stern passes through the wind (surfOff = degrees from dead downwind, − before, + after).
const SURF = { ang: { good: 18, poor: 44 }, over: { splash: 0.75, start: 3.6, up: 6.4 }, back: { splash: 0.7, start: 2.2, up: 5.0 } };
const surfWrap = a => ((a + 540) % 360) - 180;
function surfTwa(b, wind) { return surfWrap(Math.atan2(-wind.vx, wind.vz) * R2D - b.heading); } // + = wind from starboard
function surfOff(b, wind) { const a = surfTwa(b, wind); return (Math.sign(a) || 1) === b.st ? Math.abs(a) - 180 : 180 - Math.abs(a); }
function surfFall(b, type, why) { if (b.fall) return; b.fall = { type, why, t: 0, u0: b.u, b0: surfWrap(b.boom) }; b.boom = b.fall.b0; b.man = null; b.over = b.under = 0; b.falls++; }
function surfFlip(b, wind, force) { // the tack/gybe button; returns what happened
  if (b.fall || b.man) return 'busy';
  const twa = Math.abs(surfTwa(b, wind)), off = surfOff(b, wind);
  if (twa < 76 && !force) { b.man = { type: 'tack', t: 0, T: b.u > 1 ? 3.0 : 3.8, q: 1, from: b.st, to: -b.st }; return 'tack'; }
  if (off < -62) return 'early';
  const a = Math.abs(off); let q = a <= SURF.ang.good ? 2 : a <= SURF.ang.poor || b.plane < 0.4 || force ? 1 : 0; // off the plane there is time to spare
  if (force) q = Math.min(q, 1);
  b.man = { type: 'gybe', t: 0, T: q === 2 ? 1.5 : 2.1, q, off, from: b.st, to: -b.st };
  return ['bad', 'poor', 'good'][q];
}
function surfPower(b, area, aws, absA, pow) { // sail coefficients × area for a power setting 0 … 1, and the angle of attack
  const best = absA < 105 ? 23 : 23 + (absA - 105) / 75 * 62; // on a run the sail is a plate across the wind
  const aoa = Math.min(absA - BOAT.mainMin, best * pow), [cl, cd] = sailCoeffs(Math.max(0, aoa));
  return [cl * area, cd * area, aoa];
}
function surfTrim(b, dt) { // easy mode: hold as much power as the rider can lean against, a little in reserve
  const area = BOAT.mainArea * [1, 0.8, 0.62][b.reef], q = 0.5 * 1.225 * b.aws * b.aws * BOAT.hCE / BOAT.cap; let best = 0;
  for (let p = 0.05; p <= 0.96; p += 0.07) { const [cl, cd] = surfPower(b, area, b.aws, Math.abs(b.awa), p); if (q * Math.hypot(cl, cd) < 0.86) best = p; }
  b.main += Math.max(-1.2 * dt, Math.min(1.8 * dt, 1 - best - b.main));
}
function surfStep(b, wind, dt, depthAt) {
  const sm = (a, c, x) => { const k = Math.min(1, Math.max(0, (x - a) / (c - a))); return k * k * (3 - 2 * k); };
  const ps = Math.sin(b.heading * D2R), pc = Math.cos(b.heading * D2R), fx = ps, fz = -pc, rx = pc, rz = ps;
  const ax = wind.vx - (b.u * fx + b.v * rx), az = wind.vz - (b.u * fz + b.v * rz), af = ax * fx + az * fz, as = ax * rx + az * rz;
  const aws = Math.hypot(af, as) + 1e-6, awa = Math.atan2(-as, -af) * R2D, absA = Math.abs(awa), ws = awa >= 0 ? 1 : -1;
  b.awa = awa; b.aws = aws;
  const area = BOAT.mainArea * [1, 0.8, 0.62][b.reef], twa = surfTwa(b, wind), tws = Math.hypot(wind.vx, wind.vz), dead = 180 - Math.abs(twa);
  const S = SURF[b.fall ? b.fall.type : 'over'];
  // how much of the sail's power the rider has in hand
  let hand = 1;
  if (b.fall) hand = 0.35 * sm(S.start + 0.6, S.up, b.fall.t);
  else if (b.man) { const k = b.man.t / b.man.T; hand = b.man.type === 'tack' ? 0.5 * (1 - sm(0, 0.25, k)) + 0.5 * sm(0.8, 1, k) : 0.15 + 0.85 * (1 - sm(0, 0.2, k)) + 0.85 * sm(0.7, 1, k); }
  else b.upT = Math.min(9, b.upT + dt);
  hand *= Math.min(1, 0.35 + 0.65 * b.upT / 1.6);
  const wrong = !b.man && !b.fall && ws !== b.st; // wind on the back of the sail (sailing clew first past dead downwind, or taken aback)
  const back = wrong ? Math.min(absA, 180 - absA) : 0;
  if (wrong) hand *= Math.max(0.25, 1 - back / 60);
  const pow = (1 - b.main) * hand; let [CL, CD, aoa] = surfPower(b, area, aws, absA, pow);
  { // hard pressed, the top of the sail twists open and spills some of the gust by itself
    const n0 = 0.5 * 1.225 * aws * aws * Math.hypot(CL, CD) * BOAT.hCE / BOAT.cap, tw = n0 > 0.8 ? (0.8 + (n0 - 0.8) / (1 + 0.9 * (n0 - 0.8))) / n0 : 1; CL *= tw; CD *= 0.4 + 0.6 * tw; }
  b.mainAoA = b.fall ? 5 : b.man ? 0 : aoa; b.jibAoA = 10; b.jibAng = 0; b.pow = pow;
  // where the boom points (− = to port): to leeward of the wind by the angle of attack; clew first it is held out past square
  const bT = wrong && absA > 90 ? -b.st * Math.min(120, 360 - absA - aoa) : -ws * Math.max(0, absA - aoa);
  if (!b.man) b.boom += (Math.max(-125, Math.min(125, bT)) - b.boom) * Math.min(1, dt * 7);
  else { // tacking the sail luffs over the tail and fills on the other side; gybing the clew swings round over the bow
    const m = b.man, k = m.t / m.T; if (m.b0 === undefined) m.b0 = b.boom;
    if (m.type === 'tack') b.boom = m.b0 * (1 - sm(0, 0.35, k)) - m.to * 32 * sm(0.6, 0.95, k);
    else b.boom = m.b0 + (-m.from * 360 + m.from * 78 - m.b0) * sm(0.22, 0.85, k);
  }
  const q = 0.5 * 1.225 * aws * aws, df = af / aws, ds = as / aws, lf = ws > 0 ? -ds : ds, ls = ws > 0 ? df : -df;
  const Ff = q * (CL * lf + CD * df + BOAT.windage * df), Fs = q * (CL * ls + CD * ds + BOAT.windage * ds * 0.5);
  b.drive = Ff; b.side = Fs;
  // the rider against the sail
  const F = q * Math.hypot(CL, CD); b.need = F * BOAT.hCE / BOAT.cap;
  const nT = Math.min(1, b.need), tau = nT > b.lean ? 0.3 : 0.5; b.lean += (nT - b.lean) * Math.min(1, dt / tau);
  if (!b.fall && !b.man && b.upT > 2.5) {
    b.over = Math.max(0, b.over + (b.need > 1.15 ? dt * Math.min(3, (b.need - 1.15) * 4 + 0.4) : -dt * 1.5));
    b.under = Math.max(0, b.under + (b.lean - b.need > 0.42 ? dt : -dt * 2));
    if (!b.easy) { if (b.over > 1) surfFall(b, 'over', 'gust'); else if (b.under > 0.3) surfFall(b, 'back', 'lull'); }
    else b.over = b.under = 0;
  } else b.over = b.under = 0;
  // sailing past dead downwind without flipping the sail; taken aback through the wind
  if (wrong && absA > 90 && !b.fall && !b.man) { const o = surfOff(b, wind); if (o > (b.easy ? 28 : 58)) { if (b.easy || b.plane < 0.4) { surfFlip(b, wind, true); b.auto = true; } else surfFall(b, 'back', 'late'); } }
  // water: displacement sailing up to the hump, then skimming on the plane
  const u = b.u, au = Math.abs(u); b.plane = sm(3.3, 5.6, u) * (b.fall ? 0 : 1);
  const Rd = 11 * au + 7.5 * u * u, Rp = 74 + 1.75 * u * u;
  let R = (u >= 0 ? Rd + (Rp - Rd) * b.plane : -Rd * 2);
  R += Math.abs(b.r) * (b.man && b.man.type === 'gybe' && b.man.q === 2 ? 25 : 60) * sm(2, 6, u); // carving costs a little
  if (b.fall) R += u * (b.fall.t < S.up - 0.8 ? 150 : 30);
  if (b.man) R += b.man.type === 'tack' ? 45 * u : b.man.q === 2 ? 0 : b.man.q === 1 ? 65 * u : 95 * u;
  const L = BOAT.lat, Flat = -(L[0] * au + L[1]) * b.v - L[2] * b.v * Math.abs(b.v);
  b.u += ((Ff - R + (b.seaF || 0)) / (BOAT.mass * 1.08) + 0.4 * b.r * b.v) * dt;
  b.v += ((Fs + Flat) / (BOAT.mass * 1.5) - 0.25 * b.r * u) * dt;
  // turning: a tilt of the rig at low speed, a carve on the plane
  const sp = Math.max(0, u); let rT = b.rudder / 0.6 * (0.26 + 0.09 * Math.min(sp, 4)) * (1 - 0.25 * sm(8, 14, sp));
  if (b.fall) { // the board swings round to lie across the wind, ready for the waterstart
    const want = b.st * 98; rT = Math.max(-0.5, Math.min(0.5, surfWrap(twa - want) * D2R * 0.9)) * sm(0.8, 2.2, b.fall.t);
  } else if (b.man && b.man.type === 'tack') { // carried up into the wind and through it
    const k = b.man.t / b.man.T, want = k < 0.4 ? b.man.from * 4 : b.man.to * 46; rT = Math.max(-0.95, Math.min(0.95, surfWrap(twa - want) * D2R * 2.4)) * sm(0, 0.12, k);
  } else if (b.man && b.man.q > 0 && Math.abs(b.rudder) < 0.12) rT = b.man.from * (b.man.off < 40 ? (b.man.q === 2 ? 0.75 : 0.5) : 0.15); // keeps carving round unless told otherwise
  else if (!b.man && Math.abs(twa) < 32) { const to = (Math.sign(twa) || 1); const c = 1 - Math.abs(twa) / 32; if (rT * to > 0) rT *= 1 - 0.75 * c; rT -= (wrong ? -ws * 0.5 : b.st * 0.22) * c; } // can't be pushed through the wind without tacking
  b.r += (rT - b.r) * Math.min(1, dt / BOAT.yawTau);
  b.heading = (b.heading + b.r * R2D * dt + 360) % 360;
  // small heel of the board: leans into a carve
  const hT = Math.max(-0.3, Math.min(0.3, b.r * (0.06 + 0.28 * b.plane))) + (b.fall ? 0 : -b.st * 0.02 * b.lean); b.heelRate = 0; b.heel += (hT - b.heel) * Math.min(1, dt * 5);
  // manoeuvres and falls run on their own clocks
  if (b.man) {
    const m = b.man; m.t += dt;
    if (m.q === 0 && m.t > 0.55) { b.st = m.from; surfFall(b, m.off < 0 ? 'over' : 'back', m.off < 0 ? 'early' : 'late'); }
    else if (m.t >= m.T) { b.st = m.to; b.man = null; b.lean = Math.min(b.lean, 0.3); b.upT = m.type === 'tack' ? 0.6 : m.q === 2 ? 1.6 : 0.4; b.done = m; b.boom = surfWrap(b.boom); }
  }
  if (b.fall) {
    b.fall.t += dt; b.lean = 0;
    if (b.fall.t > S.start * 0.5) { b.main = Math.max(b.main, 0.45); }
    if (b.fall.t >= S.up) { b.fall = null; b.upT = 0; b.lean = 0.25; }
  }
  // move, run aground
  const nx = b.u * fx + b.v * rx, nz = b.u * fz + b.v * rz; b.x += nx * dt; b.z += nz * dt; b.aground = false;
  if (depthAt) { const d = depthAt(b.x, b.z); if (d > -BOAT.draft) { b.aground = true; b.u *= 1 - Math.min(1, dt * 5); b.v *= 1 - Math.min(1, dt * 5); if (d > -0.35) { b.x -= nx * dt * 1.2; b.z -= nz * dt * 1.2; } } }
}

// ---------- harbour manoeuvring: a force-based low-speed model (surge u, sway v, yaw r) for docking under engine.
// Unlike stepBoat (where the turn rate simply follows rudder × speed) everything here is a force or a moment, so a
// stopped boat can be kicked round by prop wash over the rudder, walked sideways by the propeller going astern,
// pushed by the wind, a bow thruster, fenders and lines (ext: {X, Y, N} in the body frame: x forward, y starboard,
// N positive turning to starboard, N = x·Y − y·X).
// Engine: lever b.thr −1 (full astern) … 0 (neutral) … 1 (full ahead). The gear goes in a moment after the lever
// leaves neutral, and only once the revs are down; revs lag the lever; thrust grows with revs², astern gives less.
// Prop walk: a right-handed propeller going astern walks the stern to port, strongest before sternway builds; ahead it
// nudges the stern a little to starboard. Rudder: a flat plate in the water flowing past it: boat speed, the swing of
// the stern, and, going ahead, the propeller's wash (so a burst ahead turns her even when stopped; astern the rudder
// only bites once she has sternway). Hull: drag in each direction, keel lift at speed, the Munk moment that makes
// a hull want to turn broadside. Wind: side force at a centre of effort that sits forward for a wind on the beam and
// bow (the bow blows off) and aft for a wind from astern.
const dockCn = s => Math.abs(s) < 0.45 ? 2.4 * s : Math.sign(s) * (1.0 + 0.2 * (Math.abs(s) - 0.45));
function dockStep(b, wind, dt, ext, depthAt) {
  const P = BOAT.dock, m = BOAT.mass, rho = 1025, mx = 0.06 * m, my = 0.9 * m, Iz = m * P.rz * P.rz * 1.25;
  const u = b.u, v = b.v, r = b.r;
  // engine and gear
  const want = b.thr > 0.06 ? 1 : b.thr < -0.06 ? -1 : 0;
  if (want !== b.gear) {
    if (b.gear !== 0) { b.gear = 0; b.gearT = 0; b.clunk = 1; }
    else { b.gearT += dt; if (want !== 0 && b.gearT > 0.35 && b.rpm < P.idle + 350) { b.gear = want; b.clunk = 1; } }
  } else b.gearT = 0;
  const lever = Math.max(0, (Math.abs(b.thr) - 0.1) / 0.9);
  const rpmT = !b.engOn ? 0 : P.idle + (P.max - P.idle) * (b.gear !== 0 && want === b.gear ? lever : 0);
  b.rpm += (rpmT - b.rpm) * Math.min(1, dt * (rpmT > b.rpm ? 1.8 : 2.6));
  const n = b.rpm / P.max;
  let T = 0;
  if (b.engOn && b.gear > 0) T = P.T0 * n * n * (1 - 0.22 * Math.max(0, u) / 3);
  else if (b.engOn && b.gear < 0) T = -P.T0 * P.astern * n * n * (1 - 0.2 * Math.max(0, -u) / 2);
  b.thrust = T;
  let X = T, Y = 0, N = 0;
  { const f = 1 / (1 + (u / 0.75) ** 2), Ypw = (T < 0 ? -1 : 0.25) * P.pw * Math.abs(T) * f; Y += Ypw; N += P.rudX * 0.9 * Ypw; } // the walk acts on the run of the hull aft
  // rudder (flow relative to it; ahead thrust adds the wash)
  { const wash2 = T > 0 ? P.wash * 2 * T / (rho * P.rudA) : 0; // the share of the thrust's momentum the rudder can turn
    const ue = u >= 0 ? Math.sqrt(u * u + wash2) : Math.sqrt(wash2) - Math.abs(u);
    b.wash = T > 0 ? Math.sqrt(2 * T / (rho * P.Ap)) : -Math.sqrt(-2 * T / (rho * P.Ap));
    const wx = -ue, wy = -(v + P.rudX * r), d = b.rudder, sn = Math.sin(d), cs = Math.cos(d), w2 = wx * wx + wy * wy;
    if (w2 > 1e-6) {
      const wn = wx * sn + wy * cs, F = 0.5 * rho * P.rudA * w2 * dockCn(wn / Math.sqrt(w2));
      X += sn * F; Y += cs * F; N += P.rudX * cs * F;
    }
    X -= (BOAT.rudDrag || 0) * 0.3 * d * d * u * Math.abs(u); }
  // bow thruster (b.bt −1 port … 1 starboard), loses its grip with speed
  if (b.btOn && b.bt) { const Ft = b.bt * P.thr / (1 + (u / 1.0) ** 2); Y += Ft; N += P.thrX * Ft; }
  // hull
  X -= P.Xu * u + (u >= 0 ? BOAT.fric * u * u + BOAT.wave * Math.pow(u / BOAT.vh, 6) : -BOAT.fric * 3 * u * u); // astern: a blunt transom first
  const kl = BOAT.lat[0] * Math.abs(u), Yh = -(P.Yv * v + P.Yvv * v * Math.abs(v)) - kl * v;
  Y += Yh;
  const L = P.Lh;
  // astern the run of the hull leads and the keel is near the pivot: little of the damping ahead is left, so she answers the helm
  N += -(P.Nr * r + P.Nrr * r * Math.abs(r) + P.Nur * (u >= 0 ? u : -0.3 * u) * r) + Math.sign(u) * 0.12 * L * (-kl * v) - 0.3 * (my - mx) * u * v;
  // wind on hull and rig
  const ps = Math.sin(b.heading * D2R), pc = Math.cos(b.heading * D2R), fx = ps, fz = -pc, rx = pc, rz = ps;
  const ax = wind.vx - (u * fx + v * rx), az = wind.vz - (u * fz + v * rz);
  const af = ax * fx + az * fz, as = ax * rx + az * rz, aw = Math.hypot(af, as) + 1e-6;
  b.aws = aw; b.awa = Math.atan2(-as, -af) * R2D;
  const qa = 0.5 * 1.225 * aw;
  const Xw = qa * P.AF * 0.7 * af, Yw = qa * P.AL * 0.9 * as, xce = P.xCE + 0.12 * L * (-af / aw);
  X += Xw; Y += Yw; N += xce * Yw;
  b.side = Yw; b.drive = T;
  if (ext) { X += ext.X; Y += ext.Y; N += ext.N; }
  // integrate (with the added masses and their coupling)
  b.u += ((X + (m + my) * v * r) / (m + mx)) * dt;
  b.v += ((Y - (m + mx) * u * r) / (m + my)) * dt;
  b.r += (N / Iz) * dt;
  // heel: a little from the wind on the rig
  const hT = Yw * P.hW / (m * 9.81 * BOAT.GM);
  b.heelRate = 0; b.heel += (hT - b.heel) * Math.min(1, dt * 1.5);
  b.boom += (0 - b.boom) * Math.min(1, dt * 2); b.jibAng = 0; b.mainAoA = b.jibAoA = 0;
  b.heading = (b.heading + b.r * R2D * dt + 360) % 360;
  b.x += (b.u * fx + b.v * rx) * dt; b.z += (b.u * fz + b.v * rz) * dt;
  b.aground = false;
  if (depthAt) {
    const d = depthAt(b.x, b.z);
    if (d > -BOAT.draft) { b.aground = true; const k = Math.min(1, (d + BOAT.draft) / 1.2); b.u *= 1 - Math.min(1, dt * (2 + 8 * k)); b.v *= 1 - Math.min(1, dt * 4); b.r *= 1 - Math.min(1, dt * 3); }
  }
}
if (typeof module !== 'undefined') module.exports = { BOATS, SURF, surfTrim, surfStep, surfFlip, surfOff, surfTwa, surfPower, dockStep, catRM, armAng, armCG, setBoat: id => { BOAT = BOATS[id]; }, sailCoeffs, newBoat, stepBoat, D2R, R2D };
