// ---------- renderer & scene
const canvas = $('c');
const LOWQ = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__TEST });
renderer.setPixelRatio(Math.min(devicePixelRatio, LOWQ ? 1.25 : 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 95000);
const O = { x: 0, z: 0 }; // floating origin (absolute coords of local 0,0)

// ---------- atmosphere (GLSL + JS port for lighting)
const ATM_GLSL = `
vec2 rsi(vec3 r0, vec3 rd, float sr){ float a=dot(rd,rd), b=2.0*dot(rd,r0), c=dot(r0,r0)-sr*sr, d=b*b-4.0*a*c;
  if(d<0.0) return vec2(1e5,-1e5); return vec2((-b-sqrt(d))/(2.0*a),(-b+sqrt(d))/(2.0*a)); }
vec3 atmosphere(vec3 r, vec3 pSun){
  const float rPl=6371e3, rAt=6471e3, shR=8e3, shM=1.2e3, kM=21e-6, g=0.758; const vec3 kR=vec3(5.5e-6,13.0e-6,22.4e-6);
  vec3 r0=vec3(0.0,6372e3,0.0);
  vec2 p=rsi(r0,r,rAt); if(p.x>p.y) return vec3(0.0);
  p.y=min(p.y,rsi(r0,r,rPl).x);
  float iS=(p.y-p.x)/16.0, iT=0.0, iOR=0.0, iOM=0.0; vec3 tR=vec3(0.0), tM=vec3(0.0);
  float mu=dot(r,pSun), mm=mu*mu, gg=g*g;
  float pR=3.0/(50.2654)*(1.0+mm);
  float pM=3.0/(25.1327)*((1.0-gg)*(mm+1.0))/(pow(1.0+gg-2.0*mu*g,1.5)*(2.0+gg));
  for(int i=0;i<16;i++){
    vec3 ip=r0+r*(iT+iS*0.5); float ih=length(ip)-rPl;
    float oR=exp(-ih/shR)*iS, oM=exp(-ih/shM)*iS; iOR+=oR; iOM+=oM;
    float jS=rsi(ip,pSun,rAt).y/8.0, jT=0.0, jR=0.0, jM=0.0;
    for(int j=0;j<8;j++){ vec3 jp=ip+pSun*(jT+jS*0.5); float jh=length(jp)-rPl; jR+=exp(-jh/shR)*jS; jM+=exp(-jh/shM)*jS; jT+=jS; }
    vec3 at=exp(-(kM*(iOM+jM)+kR*(iOR+jR)));
    tR+=oR*at; tM+=oM*at; iT+=iS;
  }
  return 22.0*(pR*kR*tR+pM*kM*tM);
}`;
function rsiJ(r0, rd, sr) { const b = 2 * (rd[0] * r0[0] + rd[1] * r0[1] + rd[2] * r0[2]), c = r0[0] ** 2 + r0[1] ** 2 + r0[2] ** 2 - sr * sr, d = b * b - 4 * c; if (d < 0) return [1e5, -1e5]; const q = Math.sqrt(d); return [(-b - q) / 2, (-b + q) / 2]; }
function atmJ(r, s) {
  const rPl = 6371e3, rAt = 6471e3, kR = [5.5e-6, 13e-6, 22.4e-6], kM = 21e-6, g = 0.758, r0 = [0, 6372e3, 0];
  const p = rsiJ(r0, r, rAt); if (p[0] > p[1]) return [0, 0, 0];
  p[1] = Math.min(p[1], rsiJ(r0, r, rPl)[0]);
  const iS = (p[1] - p[0]) / 12; let iT = 0, iOR = 0, iOM = 0; const tR = [0, 0, 0], tM = [0, 0, 0];
  const mu = r[0] * s[0] + r[1] * s[1] + r[2] * s[2], mm = mu * mu, gg = g * g;
  const pR = 3 / 50.2654 * (1 + mm), pM = 3 / 25.1327 * ((1 - gg) * (mm + 1)) / (Math.pow(1 + gg - 2 * mu * g, 1.5) * (2 + gg));
  for (let i = 0; i < 12; i++) {
    const ip = [r0[0] + r[0] * (iT + iS / 2), r0[1] + r[1] * (iT + iS / 2), r0[2] + r[2] * (iT + iS / 2)];
    const ih = Math.hypot(ip[0], ip[1], ip[2]) - rPl, oR = Math.exp(-ih / 8e3) * iS, oM = Math.exp(-ih / 1.2e3) * iS; iOR += oR; iOM += oM;
    const jS = rsiJ(ip, s, rAt)[1] / 6; let jT = 0, jR = 0, jM = 0;
    for (let j = 0; j < 6; j++) { const jp = [ip[0] + s[0] * (jT + jS / 2), ip[1] + s[1] * (jT + jS / 2), ip[2] + s[2] * (jT + jS / 2)]; const jh = Math.hypot(jp[0], jp[1], jp[2]) - rPl; jR += Math.exp(-jh / 8e3) * jS; jM += Math.exp(-jh / 1.2e3) * jS; jT += jS; }
    for (let c = 0; c < 3; c++) { const at = Math.exp(-(kM * (iOM + jM) + kR[c] * (iOR + jR))); tR[c] += oR * at; tM[c] += oM * at; }
    iT += iS;
  }
  return [0, 1, 2].map(c => 22 * (pR * kR[c] * tR[c] + pM * kM * tM[c]));
}
function transJ(s) { // sun transmittance from ground
  const kR = [5.5e-6, 13e-6, 22.4e-6], kM = 21e-6, r0 = [0, 6371e3 + 20, 0];
  if (rsiJ(r0, s, 6371e3)[0] > 0 && rsiJ(r0, s, 6371e3)[1] > 0) return [0, 0, 0];
  const L = rsiJ(r0, s, 6471e3)[1], st = L / 24; let oR = 0, oM = 0;
  for (let i = 0; i < 24; i++) { const t = st * (i + 0.5); const h = Math.hypot(r0[0] + s[0] * t, r0[1] + s[1] * t, r0[2] + s[2] * t) - 6371e3; if (h < -50) return [0, 0, 0]; oR += Math.exp(-h / 8e3) * st; oM += Math.exp(-h / 1.2e3) * st; }
  return kR.map(k => Math.exp(-(k * oR + kM * 1.1 * oM)));
}

// ---------- sky cube (scattering only) + visible sky dome (cube + clouds, stars, sun, moon)
const skyRT = new THREE.WebGLCubeRenderTarget(LOWQ ? 128 : 192, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const cubeCam = new THREE.CubeCamera(1, 5000, skyRT);
const skyScene = new THREE.Scene();
const U = { // shared uniforms
  uSky: { value: skyRT.texture }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Vector3() },
  uCloudSun: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3(0, 1, 0) }, uMoonCol: { value: new THREE.Vector3() },
  uAmb: { value: new THREE.Vector3() }, uZen: { value: new THREE.Vector3() }, uNight: { value: 0 }, uTime: { value: 0 },
  uFogD: { value: 1 / 19000 }, uCam: { value: new THREE.Vector3() }, uSunE: { value: 5 },
  uCloudOff: { value: new THREE.Vector2() }, uCover: { value: 0.58 }, uCloudK: { value: 0.6 }, uCloudB: { value: 1 },
  uWindV: { value: new THREE.Vector4(0, 1, 4, 0) }, // xy: where the wind blows to, z: speed m/s (trees sway, wet shore run-up)
  // weather moods and the high sky: cirrus layer (own drift, lit by uCirSun, which stays coloured longest at dusk),
  // haze height (low for sea mist), mist/rain greying, rain amount, crepuscular rays, star field rotation
  uCloudOff2: { value: new THREE.Vector2(17, 5) }, uCirrus: { value: 0.5 }, uCirSun: { value: new THREE.Vector3() },
  uHazeH: { value: 420 }, uMist: { value: 0 }, uRain: { value: 0 }, uRays: { value: 1 }, uStarRot: { value: new THREE.Matrix3() }, uPxH: { value: 800 },
};
// cloud layer: one fbm field seen from the camera on the dome, reflected by the sea (sky cube) and casting soft
// shadows (CLOUD_H up, along the sun). Haze: sky-coloured aerial perspective, thinner with height, with a warm glow toward the sun.
const CLOUD_H = 700, HAZE_H = 420, HAZE_SUN = 0.035, GLITTER = 40;
const CLOUD_GLSL = `
uniform vec2 uCloudOff; uniform float uCover, uCloudK, uCloudB;
float clh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float cln(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(clh(i),clh(i+vec2(1,0)),f.x),mix(clh(i+vec2(0,1)),clh(i+vec2(1,1)),f.x),f.y); }
// 1 in sunlight, darker under a cloud: follow the sun ray up to the cloud layer and look that point up as the dome does
float cloudShade(vec3 wp){
  if(uCloudK<0.001||uSun.y<-0.02) return 1.0;
  vec3 cp=wp+uSun/max(uSun.y,0.14)*(${CLOUD_H}.0-wp.y); vec3 d=normalize(cp-cameraPosition);
  vec2 uv=d.xz/(d.y+0.07)*0.75+uCloudOff; float t=0.0,a=0.5;
  for(int i=0;i<3;i++){ t+=a*cln(uv); uv=mat2(1.6,1.2,-1.2,1.6)*uv; a*=0.5; }
  return 1.0-smoothstep(uCover-0.03,uCover+0.17,(t+0.047)/0.97)*uCloudK*smoothstep(-0.02,0.1,uSun.y); }`;
// uHazeH: how fast the haze thins with height (${HAZE_H} m; sea mist lies much lower, so masts and hilltops rise out of it);
// uMist: mist and rain turn the haze a soft grey-white and spread the glow around the sun
const HAZE_GLSL = `uniform float uHazeH, uMist;
float hazeAmt(float fd, float yc, float yp){ // aerial perspective; the air thins with height, so hilltops stand clearer
  float k=1.0/uHazeH, dy=(yp-yc)*k, e0=exp(-max(yc,0.0)*k);
  float fall=abs(dy)>1e-3 ? (e0-exp(-max(yp,0.0)*k))/dy : e0;
  return 1.0-exp(-fd*uFogD*fall); }
vec3 hazeCol(vec3 fdir){ vec3 fc=textureCube(uSky,normalize(vec3(fdir.x,max(fdir.y,0.0)*0.6+0.015,fdir.z))).rgb;
  fc=mix(fc,vec3(dot(fc,vec3(0.3,0.45,0.25)))*vec3(0.96,1.0,1.04)*1.12,uMist*0.65);
  float sd=max(dot(fdir,uSun),0.0);
  return fc+uSunCol*uSunE*${HAZE_SUN}*(pow(sd,8.0)+uMist*1.5*pow(sd,3.0)); }`;
// JS twin of cloudShade() at one point (the boat: it dims the sun light, which only the boat uses unpatched)
const clFr = v => v - Math.floor(v);
function clH(x, y) { x = clFr(x * 123.34); y = clFr(y * 456.21); const d = x * (x + 45.32) + y * (y + 45.32); return clFr((x + d) * (y + d)); }
function clN(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = clH(ix, iy), b = clH(ix + 1, iy), c = clH(ix, iy + 1), d = clH(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a + (d - c - b + a) * fx) * fy;
}
function cloudShadeAt(x, y, z) {
  const s = U.uSun.value, K = U.uCloudK.value; if (K < 0.001 || s.y < -0.02) return 1;
  const c = camera.position, f = (CLOUD_H - y) / Math.max(s.y, 0.14);
  let dx = x + s.x * f - c.x, dy = y + s.y * f - c.y, dz = z + s.z * f - c.z; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
  let u = dx / (dy + 0.07) * 0.75 + U.uCloudOff.value.x, v = dz / (dy + 0.07) * 0.75 + U.uCloudOff.value.y, t = 0, a = 0.5;
  for (let i = 0; i < 3; i++) { t += a * clN(u, v); const u2 = 1.6 * u - 1.2 * v; v = 1.2 * u + 1.6 * v; u = u2; a *= 0.5; }
  return 1 - smooth(U.uCover.value - 0.03, U.uCover.value + 0.17, (t + 0.047) / 0.97) * K * smooth(-0.02, 0.1, s.y);
}
const NOISE_GLSL = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm2(vec2 p){ float t=0.0,a=0.5; for(int i=0;i<5;i++){ t+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=0.5; } return t/0.97; }`;
const SKYCLOUD_GLSL = `
uniform vec3 uCloudSun,uZen,uMoonCol,uCirSun; uniform vec2 uCloudOff2; uniform float uCirrus;
float fbm3(vec2 p){ float t=0.0,a=0.5; for(int i=0;i<3;i++){ t+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=0.5; } return t/0.875; }
// two layers: high cirrus streaks (slow, their own direction, lit by uCirSun, so they still glow pink after sunset) and
// the low cumulus deck (thick cores darker underneath, silver edges toward the sun, warm undersides at a low sun)
vec3 skyClouds(vec3 d, vec3 col, float sd, float y0, float y1){ // y0..y1: fade toward the horizon
  float hz=smoothstep(y0,y1,d.y), sp=max(sd,0.0);
  if(uCirrus>0.01){
    vec2 cu=d.xz/(d.y+0.04)*0.3+uCloudOff2; vec2 su=vec2(cu.x*0.6+cu.y*0.8,cu.y*0.6-cu.x*0.8);
    float ci=smoothstep(0.52,0.85,fbm3(su*vec2(0.9,5.0)))*smoothstep(0.62-0.3*uCirrus,0.9-0.2*uCirrus,fbm3(cu*0.7+3.1))*uCirrus*hz;
    vec3 cl=uCirSun*(1.1+3.0*pow(sp,6.0))+uZen*(1.5-0.8*uNight)+uMoonCol*0.004;
    col=mix(col,mix(cl,col,exp(-d.y*7.0)*0.5),ci*0.6); }
  vec2 uv=d.xz/(d.y+0.07)*0.75+uCloudOff;
  float n=fbm2(uv);
  float dens=smoothstep(uCover,uCover+0.22,n);
  float wisp=smoothstep(0.6,0.88,fbm2(uv*vec2(0.5,2.3)+7.0))*0.55;
  dens=max(dens,wisp)*hz;
  if(dens<=0.0) return col;
  vec2 tl=normalize(uSun.xz+vec2(1e-4))*0.07;
  float sh=clamp(1.0-(fbm2(uv+tl)-n)*4.0,0.25,1.3);
  float ph=pow(sp,6.0), thick=smoothstep(uCover+0.12,uCover+0.45,n);
  float low=1.0-smoothstep(0.0,0.3,uSun.y);
  vec3 lit=uCloudSun*((0.9*sh+1.4*ph)*1.5*mix(1.0,0.55,thick)+(1.0-dens)*ph*2.5+low*pow(sp,2.0)*0.9*(1.0-0.5*thick))
    +uZen*(1.6-0.9*uNight)*mix(1.0,0.7,thick)+uMoonCol*(0.004*sh+0.03*pow(max(dot(d,uMoon),0.0),12.0)*(1.0-dens));
  lit=mix(lit,col,exp(-d.y*9.0)*0.55);
  return mix(col,lit,dens*0.93); }`;
// how much cloud lies along a direction (rays and sun occlusion; cheap: 3 octaves)
const CLOUDDENS_GLSL = `float cloudD(vec3 q){ q.y=max(q.y,0.02); return smoothstep(uCover,uCover+0.22,fbm3(q.xz/(q.y+0.07)*0.75+uCloudOff)); }`;
// The sky cube is redrawn one face per frame, so a refresh never costs a whole frame's time. All six faces must show the
// same moment, so they use a copy of the sky uniforms (skyU) taken when the refresh starts.
const skyU = {};
for (const k of ['uSun', 'uMoon', 'uMoonCol', 'uCloudSun', 'uCirSun', 'uZen', 'uNight', 'uMist', 'uCloudOff', 'uCloudOff2', 'uCover', 'uCloudK', 'uCloudB', 'uCirrus']) { const v = U[k].value; skyU[k] = { value: v.clone ? v.clone() : v }; }
const skyJob = { face: 6 }; // next face to draw; 6 = nothing to do
function skyRefresh(now) { // start a refresh (now: finish it at once)
  for (const k in skyU) { const v = U[k].value; if (v.copy) skyU[k].value.copy(v); else skyU[k].value = v; }
  skyJob.face = 0; do skyFace(); while (now && skyJob.face < 6);
}
function skyFace() {
  const i = skyJob.face; if (i > 5) return;
  if (cubeCam.coordinateSystem !== renderer.coordinateSystem) { cubeCam.coordinateSystem = renderer.coordinateSystem; cubeCam.updateCoordinateSystem(); }
  if (!cubeCam.parent) cubeCam.updateMatrixWorld();
  const prev = renderer.getRenderTarget(), t = skyRT.texture;
  t.generateMipmaps = i === 5; // once, after the last face
  renderer.setRenderTarget(skyRT, i); renderer.render(skyScene, cubeCam.children[i]); renderer.setRenderTarget(prev);
  t.generateMipmaps = true; if (i === 5) t.needsPMREMUpdate = true;
  skyJob.face++;
}
skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform vec3 uSun,uMoon; uniform float uNight,uMist; varying vec3 vD; ${ATM_GLSL} ${CLOUD_GLSL} ${NOISE_GLSL} ${SKYCLOUD_GLSL}
  void main(){ vec3 d0=normalize(vD); vec3 d=d0; d.y=max(d.y,0.0)*0.97+0.028; d=normalize(d);
    vec3 c=atmosphere(d,normalize(uSun));
    c*=mix(1.0,0.16,smoothstep(0.0,-0.2,d0.y));
    c+=vec3(0.0010,0.0016,0.0034)*uNight*(1.3-0.6*d.y);
    c=mix(c,vec3(dot(c,vec3(0.3,0.45,0.25)))*vec3(0.96,1.0,1.04)*1.15,uMist*0.7*exp(-max(d0.y,0.0)*(4.0-3.0*uMist))); // mist and rain: a pale grey horizon (thick mist: most of the sky)
    if(d0.y>0.03) c=skyClouds(d0,c,dot(d0,uSun),0.03,0.1);
    c=mix(c,vec3(dot(c,vec3(0.3,0.45,0.25)))*1.12,uMist*0.6*smoothstep(0.5,1.0,uMist)); // clouds in the cube, so the sea reflects them (kept off the horizon, which the haze uses)
    gl_FragColor=vec4(c,1.0); }`,
})));
// drawn after everything opaque, at the far plane, so only the sky that shows is computed
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(60000, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: U,
  vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position.z=gl_Position.w; }`,
  fragmentShader: `uniform samplerCube uSky; uniform vec3 uSun,uSunCol,uMoon; uniform float uNight,uTime,uSunE,uMist,uRays; uniform mat3 uStarRot; varying vec3 vD;
  ${CLOUD_GLSL} ${NOISE_GLSL} ${SKYCLOUD_GLSL} ${CLOUDDENS_GLSL}
  float h31(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 p){ return (n2(p.xy)+n2(p.yz+3.7)+n2(p.zx+7.1))/3.0; }
  // one star field cell grid: a few cells hold a star of random brightness and colour that twinkles (more near the horizon)
  vec3 stars(vec3 s, float cells, float thr, float k, float up){
    vec3 sp=s*cells, ce=floor(sp); float h=h31(ce); if(h<thr) return vec3(0.0);
    vec3 c=ce+0.5+(vec3(h31(ce+1.3),h31(ce+2.7),h31(ce+5.1))-0.5)*0.5; float r=length(sp-c);
    float tw=1.0-(0.25+0.45*(1.0-up))*(0.5+0.5*sin(uTime*(2.0+3.0*h31(ce+8.0))+h*90.0));
    float b=pow((h-thr)/(1.0-thr),5.0)*smoothstep(0.32,0.0,r)*tw;
    return mix(vec3(1.0,0.82,0.62),vec3(0.72,0.84,1.0),h31(ce+9.3))*b*k; }
  void main(){
    vec3 d=normalize(vD);
    vec3 col=textureCube(uSky,vec3(d.x,max(d.y,0.0),d.z)).rgb;
    float up=max(d.y,0.0);
    float mlit=0.5-0.5*dot(uMoon,uSun); // lit fraction of the moon's face
    if(uNight>0.01){ // stars and the Milky Way turn with the sky; the moon and haze near the horizon wash out the faint ones
      vec3 s=uStarRot*d; float vis=uNight*smoothstep(0.0,0.18,d.y)*(1.0-0.5*smoothstep(-0.05,0.3,uMoon.y)*mlit)*(1.0-uMist);
      vec3 mwN=normalize(vec3(0.42,0.32,-0.85)); float bd=dot(s,mwN), band=exp(-bd*bd*22.0);
      float cl=n3(s*7.0)*0.6+n3(s*17.0)*0.4, lane=smoothstep(0.42,0.62,n3(s*5.0+2.0))*exp(-bd*bd*160.0);
      vec3 mw=vec3(0.62,0.66,0.8)*band*smoothstep(0.25,0.85,cl)*(1.0-0.8*lane);
      vec3 st=stars(s,260.0,0.981-0.012*band,0.13,up)+stars(s,520.0,0.991-0.005*band,0.05,up);
      col+=(st+mw*0.0045)*vis; }
    { // the moon: a lit sphere (its phase follows the sun), faint earthshine on the dark part, darker seas, and a soft halo
      float md=dot(d,uMoon); vec3 mr=normalize(cross(uMoon,vec3(0.0,1.0,0.0))+vec3(1e-5)), mu=cross(mr,uMoon);
      if(md>0.9995){ vec2 q=vec2(dot(d,mr),dot(d,mu))/0.0092; float rr=length(q);
        if(rr<1.08){ vec3 nm=mr*q.x+mu*q.y-uMoon*sqrt(max(1.0-rr*rr,0.0));
          float lam=smoothstep(-0.04,0.12,dot(nm,uSun)), sea=0.72+0.28*smoothstep(0.35,0.65,n2(q*2.3+4.0)*0.7+n2(q*6.0)*0.3);
          float a=1.0-smoothstep(0.92,1.06,rr);
          col+=uMoonCol*(0.9*lam*sea+0.004)*a; } }
      col+=uMoonCol*mlit*(0.0025*pow(max(md,0.0),300.0)+0.0006*pow(max(md,0.0),24.0)*(1.0+3.0*uMist)); }
    float sd=dot(d,uSun);
    col+=uSunCol*(smoothstep(0.999985,0.999993,sd)*90.0+0.25*pow(max(sd,0.0),1600.0));
    col+=uSunCol*uSunE*${HAZE_SUN}*pow(max(sd,0.0),8.0)*exp(-max(d.y,0.0)*10.0); // the same warm haze around the sun as on far land
    if(uRays>0.0&&sd>0.8&&uSun.y>-0.03){ // crepuscular rays: when the sun slips behind a broken cloud, shafts of light and
      // shadow fan out from it across the clear sky and down below the cloud base (they drift with the clouds)
      float sun0=cloudD(uSun), rk=smoothstep(0.1,0.55,sun0)*(1.0-0.6*smoothstep(0.9,1.0,sun0))*smoothstep(0.08,0.3,uCover)*(1.0-0.6*smoothstep(0.3,0.9,uSun.y));
      if(rk>0.0){ vec3 rr=normalize(cross(uSun,vec3(0.0,1.0,0.0))), ru=cross(rr,uSun), v=d-uSun*sd;
        float th=atan(dot(v,rr),-dot(v,ru)), dr=uCloudOff.x*0.4+uCloudOff.y*0.3;
        float st=n2(vec2(th*7.0+dr,3.1))*0.6+n2(vec2(th*19.0-dr,7.7))*0.4;
        col+=uSunCol*uSunE*0.08*uRays*rk*pow((sd-0.8)/0.2,1.6)*(smoothstep(0.3,0.75,st)-0.4); } }
    if(d.y>0.0) col=skyClouds(d,col,sd,0.0,0.07);
    col=mix(col,vec3(dot(col,vec3(0.3,0.45,0.25)))*vec3(0.96,1.0,1.04)*1.12,uMist*0.85*exp(-up*(5.0-4.0*uMist))); // mist and rain veil the low sky (thick mist most of it)
    gl_FragColor=vec4(col,1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
}));
skyDome.frustumCulled = false; skyDome.renderOrder = 1000; scene.add(skyDome);

// ---------- material patch: earth curvature + sky-colored aerial perspective
function patch(mat, extra) {
  mat.onBeforeCompile = sh => {
    for (const k of ['uSky', 'uFogD', 'uSun', 'uSunCol', 'uSunE', 'uCloudOff', 'uCover', 'uCloudK', 'uCloudB', 'uHazeH', 'uMist']) sh.uniforms[k] = U[k];
    sh.vertexShader = 'varying vec3 vWP; varying float vCS; uniform vec3 uSun;\n' + CLOUD_GLSL + '\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 wPos=vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        wPos=instanceMatrix*wPos;
      #endif
      wPos=modelMatrix*wPos; vec2 cd=wPos.xz-cameraPosition.xz; wPos.y-=dot(cd,cd)*7.848e-8; vWP=wPos.xyz; vCS=cloudShade(vWP)/uCloudB; // cloud shadows are kilometres wide: per vertex is plenty
      vec4 mvPosition=viewMatrix*wPos; gl_Position=projectionMatrix*mvPosition;`);
    sh.fragmentShader = 'varying vec3 vWP; varying float vCS; uniform samplerCube uSky; uniform float uFogD, uSunE; uniform vec3 uSun, uSunCol;\n' + HAZE_GLSL + '\n' + sh.fragmentShader
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directDiffuse*=vCS; reflectedLight.directSpecular*=vCS; // cloud shadow (the sun light itself is dimmed by uCloudB for the boat)`)
      .replace('#include <tonemapping_fragment>', `
      { vec3 fv=vWP-cameraPosition; float fd=length(fv); vec3 fdir=fv/fd;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeCol(fdir),hazeAmt(fd,cameraPosition.y,vWP.y)); }
      #include <tonemapping_fragment>`);
    if (extra) extra(sh);
  };
  return mat;
}
// trees bend with the wind: a steady lean downwind that breathes with slow gust bands rolling across the island, plus a
// small sway. p = a stable island-local point (phase), h = metres above the ground, k = springiness
const SWAY_GLSL = `uniform vec4 uWindV; uniform float uTime;
vec2 sway(vec2 p, float h, float k){
  float w=clamp(uWindV.z,0.0,15.0), a=h*h*w*0.00026*k;
  float g=0.6+0.4*sin(dot(p,uWindV.xy)*0.02-uTime*0.02*w);
  float s=0.6*sin(uTime*1.6+p.x*0.07+p.y*0.05)+0.4*sin(uTime*2.7+p.x*0.05-p.y*0.08);
  return uWindV.xy*a*(g+0.35*s)+vec2(-uWindV.y,uWindV.x)*a*0.18*sin(uTime*2.1+p.y*0.09-p.x*0.04); }`;
// rim light: looking toward a low sun, grazing land and foliage catch a warm edge (trees glow more: light through leaves)
function rimLight(sh, k, p) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', `
    { vec3 vdR=normalize(vWP-cameraPosition), nR=inverseTransformDirection(normal,viewMatrix);
      float bk=pow(max(dot(vdR,uSun),0.0),2.5), rim=pow(1.0-abs(dot(nR,vdR)),${p});
      reflectedLight.directDiffuse+=uSunCol*uSunE*vCS*bk*rim*${k}*diffuseColor.rgb; }
    #include <aomap_fragment>`);
}
// tree materials: wind sway (instanced; abs = height from the world y, for palms whose trunk and crown are separate
// instances) and rim light; h0 = metres added to the height, k = springiness, frond = flutter of palm leaves
function treeExtra(key, o = {}) {
  return [sh => {
    sh.uniforms.uWindV = U.uWindV; sh.uniforms.uTime = U.uTime;
    sh.vertexShader = SWAY_GLSL + '\n' + sh.vertexShader.replace('wPos=modelMatrix*wPos;', `wPos=modelMatrix*wPos;
      #ifdef USE_INSTANCING
      { vec2 sp=instanceMatrix[3].xz; float sh=${o.abs ? 'max(wPos.y-2.0,0.0)' : 'max(position.y,0.0)*length(instanceMatrix[1].xyz)'};
        wPos.xz+=sway(sp,sh,${(o.k || 1).toFixed(2)});
        ${o.frond ? 'wPos.y+=length(position.xz)*0.0045*clamp(uWindV.z,0.0,15.0)*sin(uTime*3.3+dot(position.xz,vec2(0.9,0.7))+sp.x);' : ''} }
      #endif
      `);
    rimLight(sh, o.rim || '1.0', '2.0');
  }, () => key];
}
const patchTree = (mat, key, o) => { const [ex, ck] = treeExtra(key, o); patch(mat, ex); mat.customProgramCacheKey = ck; return mat; };

// ---------- ripple normal map (tiling, mipmapped) + foam noise in B
function makeRippleTex(rng) {
  const N = 256, data = new Uint8Array(N * N * 4), comps = [];
  for (let i = 0; i < 70; i++) {
    let kx, ky; do { kx = Math.round((rng() * 2 - 1) * 34); ky = Math.round((rng() * 2 - 1) * 34); } while (kx * kx + ky * ky < 9);
    const km = Math.hypot(kx, ky); comps.push([kx, ky, Math.pow(km, -1.5) * 3.2, rng() * 6.283]);
  }
  const fn = [];
  for (let i = 0; i < 40; i++) { let kx = Math.round((rng() * 2 - 1) * 12), ky = Math.round((rng() * 2 - 1) * 12); if (!kx && !ky) kx = 3; fn.push([kx, ky, rng() * 6.283]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let sx = 0, sy = 0, f = 0;
    for (const [kx, ky, a, p] of comps) { const ph = 6.2832 * (kx * x + ky * y) / N + p; const c = -Math.sin(ph) * a; sx += c * kx * 6.2832 / N; sy += c * ky * 6.2832 / N; }
    for (const [kx, ky, p] of fn) f += Math.sin(6.2832 * (kx * x + ky * y) / N + p);
    const i = (y * N + x) * 4;
    data[i] = Math.max(0, Math.min(255, 128 + sx * 28)); data[i + 1] = Math.max(0, Math.min(255, 128 + sy * 28));
    data[i + 2] = Math.max(0, Math.min(255, 128 + f * 22)); data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true; return t;
}

// ---------- ocean
function oceanGeometry() {
  const S = LOWQ ? 256 : 384, J = LOWQ ? 190 : 230, s = LOWQ ? 0.0445 : 0.0367, c = LOWQ ? 8.4 : 9.6, pos = [], idx = [];
  pos.push(0, 0, 0);
  for (let j = 1; j <= J; j++) { const r = c * (Math.exp(s * j) - 1) + 0.1; for (let i = 0; i < S; i++) { const a = i / S * 6.2832; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  // two parts on the same vertices: a disc round the camera, always drawn, and the rest in SEA_SECT sectors, listed twice
  // in a row so that any run of sectors, also across the start, is one draw range (seaCull)
  const J0 = Math.ceil(Math.log(SEA_R0 / c + 1) / s), quad = (i, j) => {
    const a = 1 + (j - 1) * S + i, b = 1 + (j - 1) * S + (i + 1) % S, cc = 1 + j * S + i, d = 1 + j * S + (i + 1) % S;
    idx.push(a, b, cc, b, d, cc);
  };
  for (let i = 0; i < S; i++) idx.push(0, 1 + (i + 1) % S, 1 + i);
  for (let j = 1; j < J0; j++) for (let i = 0; i < S; i++) quad(i, j);
  const P = new THREE.Float32BufferAttribute(pos, 3), near = new THREE.BufferGeometry(), far = new THREE.BufferGeometry();
  near.setAttribute('position', P); near.setIndex(idx.slice()); idx.length = 0;
  for (let k = 0; k < 2 * SEA_SECT; k++) for (let i = 0; i < S / SEA_SECT; i++) for (let j = J0; j < J; j++) quad(k % SEA_SECT * S / SEA_SECT + i, j);
  far.setAttribute('position', P); far.setIndex(idx);
  return { near, far, n: idx.length / (2 * SEA_SECT) };
}
const SEA_SECT = 32, SEA_R0 = 150;
const _sc = new THREE.Vector3();
function seaCull() { // draw only the sectors of the sea that the camera can see
  const g = OCEAN_GEO; let shift = 0; for (let i = 0; i < NW; i++) shift += waveU.Q[i] * waveU.A[i]; // how far waves carry a vertex sideways
  camera.updateMatrixWorld();
  const e = camera.matrixWorld.elements, tp = Math.tan(camera.fov * D2R / 2), ta = tp * camera.aspect, pad = Math.asin(Math.min(1, (shift + 5) / SEA_R0)) + 0.02;
  _sc.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
  const vert = Math.abs(_sc.x) <= ta * Math.abs(_sc.z) && Math.abs(_sc.y) <= tp * Math.abs(_sc.z);
  if (vert || shift > SEA_R0 * 0.6) { g.far.setDrawRange(0, g.n * SEA_SECT); return; } // straight up or down is in view: every direction is
  const a0 = Math.atan2(-e[10], -e[8]); let lo = 0, hi = 0; // azimuths of the picture's corners, relative to its middle
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    _sc.set(sx * ta, sy * tp, -1).transformDirection(camera.matrixWorld);
    let d = Math.atan2(_sc.z, _sc.x) - a0; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); lo = Math.min(lo, d); hi = Math.max(hi, d);
  }
  const w = 2 * Math.PI / SEA_SECT, k0 = Math.floor((a0 + lo - pad) / w), n = Math.min(SEA_SECT, Math.floor((a0 + hi + pad) / w) - k0 + 1);
  g.far.setDrawRange((k0 % SEA_SECT + SEA_SECT) % SEA_SECT * g.n, n * g.n);
}
// The scene's logarithmic depth is written per pixel, which normally stops the GPU from skipping sea pixels hidden behind
// the boat or land before it has computed them. The sea promises (depth_greater) never to be nearer than the depth its
// triangles carry, set a little nearer than the real one in the vertex shader, so hidden pixels are skipped again. Where
// the browser lacks the extension nothing changes. three has no way to add an #extension line, hence the hook.
const SEA_EARLY = !!renderer.extensions.get('EXT_conservative_depth');
if (SEA_EARLY) {
  const gl = renderer.getContext(), src = gl.shaderSource;
  gl.shaderSource = function (sh, s) {
    src.call(this, sh, s.includes('//SEA_EARLY') ? s.replace('#version 300 es', '#version 300 es\n#extension GL_EXT_conservative_depth : require').replace('//SEA_EARLY', 'layout(depth_greater) out highp float gl_FragDepth;') : s);
  };
}
const WAVE_GLSL = `
#define NW ${NW}
uniform vec2 uWD[NW]; uniform float uWA[NW]; uniform float uWK[NW]; uniform float uWQ[NW]; uniform float uWP[NW];`;
let oceanMat, OCEAN_GEO = null;
function buildOcean(rippleTex, atlasTex) {
  const ou = Object.assign({
    uWD: { value: waveU.D }, uWA: { value: waveU.A }, uWK: { value: waveU.K }, uWQ: { value: waveU.Q }, uWP: { value: waveU.P },
    uNorm: { value: rippleTex }, uAtlas: { value: atlasTex }, uIsl: { value: Array.from({ length: 8 }, () => new THREE.Vector4(1e6, 1e6, 1, 0)) }, uAtlN: { value: ISL.length }, uWhirl: { value: new THREE.Vector4(1e6, 1e6, 1, 0) },
    uR1: { value: new THREE.Vector2() }, uR2: { value: new THREE.Vector2() }, uR3: { value: new THREE.Vector2() },
    uRip: { value: 0.5 }, uWind: { value: 4 }, uHt: { value: 1 }, uCenter: { value: new THREE.Vector2() },
    uDeep: { value: new THREE.Vector3(...MAP.water.deep) }, uShal: { value: new THREE.Vector3(...MAP.water.shallow) }, uSand: { value: new THREE.Vector3(...MAP.water.sand) }, uSss: { value: new THREE.Vector3(...MAP.water.sss) },
    uBerg: { value: Array.from({ length: BERG_SHOW }, () => new THREE.Vector4(1e6, 1e6, 1, 0)) },
    uHullInv: { value: hullCut.inv }, uHullDim: { value: hullCut.dim }, uHB: { value: hullCut.hb }, uSH: { value: hullCut.sh }, uHullOff: hullCut.off,
    uFoam: { value: foamBake.rt.texture }, uFoamArea: { value: foamBake.area },
  }, gustU, leeU, U);
  oceanMat = new THREE.ShaderMaterial({
    uniforms: ou,
    vertexShader: `${WAVE_GLSL}
    uniform vec2 uCenter; uniform vec4 uWhirl; uniform vec3 uSun; varying vec3 vW; varying vec2 vP; varying float vCS;
    uniform sampler2D uAtlas; uniform vec4 uIsl[8]; uniform float uAtlN, uHt; uniform vec4 uWindV; varying vec3 vG;
    ${GUST_GLSL}
    ${CLOUD_GLSL}
    #include <common>
    #include <logdepthbuf_pars_vertex>
    ${SEA_EARLY ? 'uniform float logDepthBufFC;' : ''}
    void main(){
      vec2 p=position.xz+uCenter; float dist=length(position.xz);
      // wind over this bit of sea (gusts, lulls, island shadows) and the wave amplitude here (shallows, lee)
      float depth=-60.0;
      for(int i=0;i<8;i++){ vec2 q=(p-uIsl[i].xy)/uIsl[i].z; if(abs(q.x)<1.0&&abs(q.y)<1.0){
        vec2 uv=q*0.5+0.5; depth=max(depth,texture2D(uAtlas,vec2((uIsl[i].w+uv.x*0.984+0.008)/uAtlN,uv.y)).r*40.0-30.0);} }
      vec2 lee=leeAt(p,uWindV.xy); float sh=clamp(-depth*0.9/uHt,0.12,1.0);
      vG=vec3(gustN(p)*lee.x,sh*lee.y,sh);
      vec3 d=vec3(0.0);
      for(int i=0;i<NW;i++){ float L=6.2831/uWK[i]; float a=uWA[i]*(1.0-smoothstep(L*5.0,L*10.0,dist))*(i<${NWIND}?vG.y:vG.z);
        float f=uWK[i]*dot(uWD[i],p)+uWP[i]; float c=cos(f);
        d.x+=uWQ[i]*a*uWD[i].x*c; d.z+=uWQ[i]*a*uWD[i].y*c; d.y+=a*sin(f); }
      vec3 w=vec3(p.x+d.x,d.y,p.y+d.z); { float wr=length(p-uWhirl.xy)/uWhirl.z; if(wr<1.0) w.y-=uWhirl.w*pow(1.0-wr,2.5); } vec2 cd=w.xz-cameraPosition.xz; w.y-=dot(cd,cd)*7.848e-8;
      vW=w; vP=p; vCS=cloudShade(w);
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0);
      #include <logdepthbuf_vertex>
      ${SEA_EARLY ? `// a depth that is always a bit nearer than the real one (right at the camera: the nearest there is)
      gl_Position.z=gl_Position.w<3.0?-0.9999*gl_Position.w:(log2(1.0+gl_Position.w)*logDepthBufFC-1.04)*gl_Position.w;` : ''}
    }`,
    fragmentShader: `${SEA_EARLY ? '//SEA_EARLY\n' : ''}${WAVE_GLSL}
    uniform samplerCube uSky; uniform sampler2D uNorm, uAtlas; uniform vec4 uIsl[8]; uniform float uAtlN; uniform vec4 uWhirl; varying vec3 vG;
    uniform vec3 uSun,uSunCol,uMoon,uMoonCol,uAmb,uCam,uDeep,uShal,uSand,uSss; uniform vec4 uBerg[${BERG_SHOW}]; uniform vec2 uR1,uR2,uR3; uniform float uRip,uWind,uFogD,uSunE,uTime;
    uniform mat4 uHullInv; uniform vec4 uHullDim; uniform float uHB[17], uSH[17]; uniform float uHullOff;
    uniform sampler2D uFoam; uniform vec3 uFoamArea; uniform vec4 uWindV; uniform float uRain;
    float rh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    ${FOAM_N_GLSL}
    varying vec3 vW; varying vec2 vP; varying float vCS;
    ${HAZE_GLSL}
    #include <logdepthbuf_pars_fragment>
    void main(){
      #include <logdepthbuf_fragment>
      if(uHullDim.y>0.0){ // no sea inside the boat's hull (cockpit, cabin), nor just above a deck that is under water
        vec3 hl=(uHullInv*vec4(vW,1.0)).xyz; float ht=(hl.z-uHullDim.x)/uHullDim.y; if(uHullOff>0.0) hl.x=abs(hl.x)-uHullOff; // catamaran: both hulls
        if(ht>0.0&&ht<1.0&&hl.y>min(uHullDim.z,0.0)){ float fi=ht*16.0; int i0=int(fi); int i1=min(i0+1,16); float fr=fi-float(i0);
          float sh=mix(uSH[i0],uSH[i1],fr);
          if(hl.y>(uHullDim.z<0.0?sh+uHullDim.z:uHullDim.z)&&abs(hl.x)<mix(uHB[i0],uHB[i1],fr)*mix(0.86,1.0,clamp(hl.y/sh,0.0,1.0))-0.02&&hl.y<sh+uHullDim.w) discard; } }
      vec3 toC=uCam-vW; float dist=length(toC); vec3 V=toC/dist;
      float fp=length(fwidth(vP));
      vec3 n=vec3(0.0,1.0,0.0); float J=0.0;
      for(int i=0;i<NW;i++){ float L=6.2831/uWK[i]; float a=uWA[i]*(1.0-smoothstep(L*0.12,L*0.35,fp))*(i<${NWIND}?vG.y:vG.z);
        if(a<=0.0) continue; // too short to see from here
        float f=uWK[i]*dot(uWD[i],vP)+uWP[i]; float c=cos(f), s=sin(f), ka=uWK[i]*a;
        n.x-=uWD[i].x*ka*c; n.z-=uWD[i].y*ka*c; n.y-=uWQ[i]*ka*s; J+=uWQ[i]*ka*s; }
      float g=vG.x;
      float rip=uRip*g*g;
      vec4 t1=texture2D(uNorm,vP/6.5+uR1), t2=texture2D(uNorm,vP.yx/2.1+uR2), t3=texture2D(uNorm,vP/27.0+uR3);
      vec2 dn=(t1.xy-0.5)*0.9+(t2.xy-0.5)*0.6+(t3.xy-0.5)*0.5;
      n.xz+=dn*rip;
      if(uRain>0.01&&dist<90.0&&fp<0.05){ // rain: little rings spreading from where the drops land
        float rf=(1.0-smoothstep(0.02,0.05,fp))*(1.0-dist/90.0);
        for(int l=0;l<2;l++){ float fl=float(l); vec2 rp=vW.xz*(2.3+fl*0.8)+fl*17.3, ci=floor(rp), cf=fract(rp)-0.5;
          float h=rh(ci+fl*5.1); if(h>uRain*0.85+0.1) continue;
          float ph=fract(uTime*(1.0+0.4*h)+h*13.0); vec2 dv=cf-(vec2(rh(ci+3.1),rh(ci+7.7))-0.5)*0.5; float r=length(dv);
          float w=(r-ph*0.45)*42.0; n.xz+=dv/max(r,1e-3)*sin(clamp(w,-6.283,6.283))*(1.0-ph)*(1.0-ph)*0.45*rf; } }
      n=normalize(n);
      // shallows from island depth atlas
      float depth=-60.0;
      for(int i=0;i<8;i++){ vec2 q=(vP-uIsl[i].xy)/uIsl[i].z; if(abs(q.x)<1.0&&abs(q.y)<1.0){
        vec2 uv=q*0.5+0.5; float h=texture2D(uAtlas,vec2((uIsl[i].w+uv.x*0.984+0.008)/uAtlN,uv.y)).r*40.0-30.0; depth=max(depth,h);} }
      float NdV=max(dot(n,V),0.0);
      float F=0.02+0.98*pow(1.0-NdV,5.0);
      // a gust darkens the water: the roughened surface reflects less, and that from higher, bluer sky instead of the
      // bright haze at the horizon; a lull leaves it glassy and bright
      float gd=clamp((g-1.0)*2.8,-1.0,1.0)*smoothstep(1.2,3.5,uWind), gg=smoothstep(0.0,0.3,1.0-NdV);
      F*=1.0-(gd>0.0?0.72:0.4)*gd*gg;
      vec3 R=reflect(-V,n); R.y=abs(R.y)+0.01+max(gd,0.0)*0.3*gg;
      vec3 refl=textureCube(uSky,R).rgb*(1.0-0.3*max(gd,0.0)*gg);
      float cs=vCS;
      vec3 sunL=uSunCol*uSunE*max(uSun.y,0.0)*cs+uMoonCol*0.02*max(uMoon.y,0.0);
      vec3 light=uAmb+sunL*0.25;
      vec3 body=uDeep*light;
      float back=pow(max(dot(-V,uSun),0.0),3.0);
      body+=uSss*uSunCol*uSunE*0.05*cs*clamp(J*3.0+0.2,0.0,1.0)*(0.3+back);
      float sh=smoothstep(-16.0,-2.0,depth), mid=smoothstep(-32.0,-9.0,depth);
      float ice=0.0; ${MAP.style === 'arctic' ? `for(int i=0;i<${BERG_SHOW};i++){ float d=length(vP-uBerg[i].xy)/uBerg[i].z; ice=max(ice,(1.0-smoothstep(0.9,1.45,d))*uBerg[i].w); }` : ''}
      body=mix(body,uShal*light,mid*0.35+sh*0.5); // deep blue, then a long turquoise fade over the shelf
      body=mix(body,uSand*light,smoothstep(-2.5,-0.3,depth)*0.6);
      float caus=pow(1.0-abs(t1.z-t2.z),9.0)+0.6*pow(1.0-abs(t3.z-t2.z),12.0); // caustics dancing on the sand
      body+=(uSand*0.4+uShal)*sunL*0.025*caus*smoothstep(-9.0,-1.5,depth)*(1.0-smoothstep(-0.8,0.0,depth));
      body=mix(body,vec3(0.06,0.3,0.34)*light,ice*0.75);
      vec2 wq=vP-uWhirl.xy; float wr=length(wq)/uWhirl.z; float swirl=0.0;
      if(wr<1.3){ float an=atan(wq.y,wq.x); float sp=sin(an*7.0+log(max(wr,0.03))*10.0+uTime*1.7)*0.5+0.5; swirl=smoothstep(0.7,0.97,sp)*(1.0-smoothstep(0.75,1.3,wr))*smoothstep(0.02,0.12,wr); body*=1.0-0.75*(1.0-smoothstep(0.0,0.45,wr)); }
      vec3 col=mix(body,refl,F*mix(1.0,0.75,sh));
      float shin=mix(2200.0,70.0,clamp(dist/3500.0,0.0,1.0))/(1.0+rip*1.5);
      vec3 H=normalize(uSun+V);
      col+=uSunCol*uSunE*cs*F*(shin+8.0)/25.13*pow(max(dot(n,H),0.0),shin)*step(0.0,uSun.y+0.01);
      { // glitter: tiny facets near the boat catch the sun and wink as the ripples move
        float gn=1.0-smoothstep(150.0,1400.0,dist);
        if(gn>0.0&&uSun.y>-0.01&&dot(n,H)>0.93){ // only around the sun's path, so the rest of the sea costs nothing
          vec2 gq=vP*1.3; vec4 g1=texture2D(uNorm,gq+uR2*2.3), g2=texture2D(uNorm,gq.yx*1.37-uR1*3.1);
          vec3 ng=normalize(n+vec3(g1.x+g2.x-1.0,0.0,g1.y+g2.y-1.0)*(0.7+0.5*rip));
          float gs=pow(max(dot(ng,H),0.0),700.0)*smoothstep(0.6,0.72,g1.z*0.5+g2.z*0.5);
          col+=uSunCol*uSunE*cs*F*gs*gn*${GLITTER}.0; } }
      if(uMoon.y>-0.02){ // moonlight: a broad, broken path of light on the water toward the moon, sparkling near the boat
        vec3 Hm=normalize(uMoon+V); float shm=mix(900.0,60.0,clamp(dist/3000.0,0.0,1.0))/(1.0+rip*2.5), mh=max(dot(n,Hm),0.0);
        col+=uMoonCol*0.02*F*(shm+8.0)/25.13*pow(mh,shm);
        float gn=1.0-smoothstep(100.0,900.0,dist);
        if(gn>0.0&&mh>0.9){ vec2 gq=vP*1.3; vec4 g1=texture2D(uNorm,gq+uR2*2.3), g2=texture2D(uNorm,gq.yx*1.37-uR1*3.1);
          vec3 ng=normalize(n+vec3(g1.x+g2.x-1.0,0.0,g1.y+g2.y-1.0)*(0.7+0.5*rip));
          col+=uMoonCol*F*pow(max(dot(ng,Hm),0.0),500.0)*smoothstep(0.6,0.72,g1.z*0.5+g2.z*0.5)*gn*1.6; } }
      float fz=t2.z*0.6+t1.z*0.4;
      float fz2=t3.z*0.55+t1.z*0.45; float foam=smoothstep(0.14,0.4,J)*smoothstep(5.5,10.0,uWind*g)*smoothstep(0.5,0.62,fz2)*smoothstep(0.35,0.6,fz)*0.75;
      { // whitecaps: patches of breaking crest that flare white, spread and fade to lace, leaving a pale green sheen in the
        // water below. The first few at about 7 knots, the sea flecked all over at 25; wind streaks in a near gale.
        float ww=uWind*g, wk=smoothstep(3.6,12.5,ww);
        if(wk>0.0){
          vec2 wd=uWindV.xy, wp=vec2(-wd.y,wd.x); float cs=mix(8.0,18.0,wk), cov=mix(0.06,0.6,wk);
          vec2 q=vec2(dot(vP,wd)-uTime*ww*0.12,dot(vP,wp))/vec2(cs,cs*1.5), ci=floor(q), cf=fract(q)-0.5;
          float h=rh(ci), h2=rh(ci+11.3), ph=fract(uTime/(5.0+5.0*h2)+h);
          float life=smoothstep(0.0,0.04,ph)*(1.0-smoothstep(0.3,1.0,ph));
          vec2 e=(cf-(vec2(rh(ci+2.7),rh(ci+5.3))-0.5)*0.4)*vec2(1.7,1.0);
          float rad=0.05+0.15*sqrt(ph)*(0.6+0.4*h), shape=1.0-smoothstep(rad*0.25,rad,length(e)+(fz-0.5)*rad*0.9);
          float tex=fz*0.55+fz2*0.45, lace=smoothstep(0.22+0.45*ph,0.34+0.45*ph,tex+0.12*(1.0-ph));
          float wc=step(h2,cov)*shape*life*lace*mix(1.0,smoothstep(-0.1,0.15,J),0.35*(1.0-ph));
          float far=smoothstep(cs*0.06,cs*0.4,fp);
          wc=mix(wc,cov*0.16,far);
          col+=vec3(0.02,0.075,0.06)*light*step(h2,cov)*(1.0-smoothstep(rad*0.5,rad*1.3,length(e)))*smoothstep(0.1,0.5,ph)*(1.0-far)*wk;
          vec4 tsk=texture2D(uNorm,vec2(dot(vP,wd)*0.015,dot(vP,wp)*0.4)+uR3);
          float streak=smoothstep(0.8,0.92,tsk.z)*smoothstep(11.0,16.0,ww)*0.3*(1.0-far)*smoothstep(0.4,0.7,fz);
          foam=max(foam,wc*0.9+streak*fz2); } }
      foam+=smoothstep(-1.6,-0.2,depth)*(1.0-smoothstep(0.0,0.6,depth))*smoothstep(0.35,0.75,fz+0.25*sin(uTime*0.8+vP.x*0.05+vP.y*0.04));
      { // surf: lines of foam that roll in over the shallows and fade as they reach the beach
        float sb=smoothstep(-4.5,-1.2,depth)*(1.0-smoothstep(-0.5,0.2,depth));
        if(sb>0.0){ float ph=depth*1.9-uTime*0.7+fz2*2.2+0.5*sin(vP.x*0.013+vP.y*0.011);
          foam+=sb*smoothstep(0.82,0.97,sin(ph)*0.5+0.5)*smoothstep(0.3,0.55,fz)*(0.4+0.6*clamp(uWind/7.0,0.0,1.0)); } }
      foam+=swirl*0.9;
      col=mix(col,light*0.9+sunL*0.15,clamp(foam,0.0,1.0)*0.85);
      { // the boat's wake, bow wave and waterline foam, baked from above around the boat (p3_wake.js), so it lies on these very waves
        vec2 fq=(vW.xz-uFoamArea.xy)/uFoamArea.z; vec2 mq=abs(fq);
        if(max(mq.x,mq.y)<0.95){ vec2 fb=texture2D(uFoam,vec2(fq.x,-fq.y)*0.5+0.5).rg; float fl=1.0-fb.y;
          float fa=clamp(fb.x*smoothstep(fl,fl+0.35,foamN(uNorm,vW.xz)),0.0,0.9)*(1.0-smoothstep(0.8,0.95,max(mq.x,mq.y)));
          col=mix(col,uAmb*0.9+uSunCol*uSunE*max(uSun.y,0.0)*0.25,fa); } }
      col=mix(col,hazeCol(normalize(vec3(-V.x,0.0,-V.z))),hazeAmt(dist,uCam.y,vW.y));
      gl_FragColor=vec4(col,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  OCEAN_GEO = OCEAN_GEO || oceanGeometry();
  for (const g of [OCEAN_GEO.near, OCEAN_GEO.far]) { const m = new THREE.Mesh(g, oceanMat); m.frustumCulled = false; m.renderOrder = 500; world.add(m); } // after the boat and the land, which hide much of it
}

// ---------- island meshes, vegetation, villages, lighthouses (all inside `world` so a map can be swapped)
const world = new THREE.Group(); scene.add(world);
const srgb = (r, g, b) => [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)];
const glowPts = []; // {x,y,z (abs), r,g,b, size, mode, period, phase}
// ground colour (linear). Several overlapping patch fields so no slope is one flat colour: moisture (valleys, low ground
// and big patches), meadow/scrub patches, bare earth, rock that fades in with steepness. Blended, not thresholded.
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const GROUND = {
  med: { dry: [0.55, 0.5, 0.33], meadow: [0.37, 0.43, 0.19], scrub: [0.25, 0.3, 0.14], forest: [0.17, 0.25, 0.1], forest2: [0.25, 0.3, 0.13], earth: [0.54, 0.35, 0.23], rock: [0.64, 0.62, 0.57], rock2: [0.5, 0.48, 0.44] },
  greek: { dry: [0.66, 0.58, 0.38], meadow: [0.5, 0.5, 0.27], scrub: [0.34, 0.36, 0.19], forest: [0.21, 0.26, 0.12], forest2: [0.32, 0.34, 0.17], earth: [0.6, 0.4, 0.26], rock: [0.66, 0.62, 0.55], rock2: [0.52, 0.48, 0.42] },
};
function terrainColor(style, I, h, ny, x, z) {
  const v2 = fbm(x / 60, z / 60, I.seed + 400, 3);
  if (style === 'arctic') {
    const glacier = smooth(-0.02, 0.16, fbm(x / 1700, z / 1700, I.seed + 700, 3)), snowline = 70 + 70 * fbm(x / 500, z / 500, I.seed + 710, 3);
    if (h < 0.4) return srgb(0.2, 0.2, 0.2);
    if (glacier > 0.5 && (ny > 0.5 || h < 80)) return srgb(0.84 + v2 * 0.04, 0.9 + v2 * 0.03, 0.96);
    if ((h > snowline && ny > 0.55) || (h > snowline * 2.5 && ny > 0.35)) return srgb(0.92, 0.94, 0.97);
    if (h > snowline && ny > 0.42) return srgb(0.6, 0.62, 0.66);
    const p = fbm(x / 90, z / 90, I.seed + 730, 3), q = fbm(x / 35, z / 35, I.seed + 740, 2);
    const rock = smooth(0.8, 0.68, ny), scree = [0.3 + v2 * 0.06, 0.295 + v2 * 0.06, 0.3 + v2 * 0.05];
    let g;
    if (h < 60) { // tundra: moss, heath, lichen, gravel
      const t = 0.5 + 0.5 * fbm(x / 150, z / 150, I.seed + 720, 3);
      g = mix3([0.36, 0.34, 0.25], [0.27, 0.33, 0.19], t);
      g = mix3(g, [0.42, 0.33, 0.2], smooth(0.1, 0.35, p) * 0.7); // heath, rust-brown
      g = mix3(g, [0.5, 0.46, 0.33], smooth(0.2, 0.45, q) * 0.5); // pale lichen
      g = mix3(g, [0.38, 0.37, 0.35], smooth(-0.15, -0.4, p) * 0.8); // gravel
      g = mix3(g, [0.36, 0.35, 0.33], smooth(3, 0.5, h) * (ny > 0.9 ? 1 : 0.5)); // beach shingle
    } else g = mix3([0.4 + v2 * 0.05, 0.39 + v2 * 0.05, 0.37], [0.33, 0.33, 0.29], smooth(0, 0.3, p));
    g = mix3(g, scree, rock);
    return srgb(g[0], g[1], g[2]);
  }
  if (style === 'tropic') {
    if (h < 0.3) return srgb(0.66, 0.62, 0.52);
    const p = fbm(x / 80, z / 80, I.seed + 430, 3), q = fbm(x / 240, z / 240, I.seed + 440, 3), t = 0.5 + v2 * 0.5;
    let g = mix3([0.09, 0.24, 0.06], [0.17, 0.34, 0.1], t);
    g = mix3(g, [0.3, 0.42, 0.13], smooth(0.05, 0.35, p) * 0.75); // light grass and ferns
    g = mix3(g, [0.06, 0.18, 0.05], smooth(0.0, 0.3, q) * 0.7); // deep forest
    g = mix3(g, [0.38, 0.33, 0.18], smooth(-0.25, -0.45, p) * 0.6); // dry grass, red soil
    g = mix3(g, mix3([0.06, 0.19, 0.05], [0.12, 0.27, 0.07], 0.5 + v2), smooth(5, 12, h) * smooth(-0.4, 0.1, fbm(x / 60, z / 60, I.seed + 385, 2)) * 0.8); // jungle canopy seen from afar
    g = mix3([0.94, 0.9, 0.78], g, smooth(1.8, 3.2, h + v2 * 0.8)); // beach
    g = mix3(g, [0.27 + v2 * 0.04, 0.25 + v2 * 0.04, 0.23], smooth(0.74, 0.6, ny) * smooth(3, 5, h)); // basalt
    return srgb(g[0], g[1], g[2]);
  }
  const veg = fbm(x / 260, z / 260, I.seed + 300, 4), GK = style === 'greek', P = GROUND[GK ? 'greek' : 'med'];
  if (h < 0.3) return GK ? srgb(0.6, 0.56, 0.46) : srgb(0.55, 0.53, 0.45);
  const patch = fbm(x / 110, z / 110, I.seed + 340, 3), soil = fbm(x / 75, z / 75, I.seed + 360, 2), speck = fbm(x / 30, z / 30, I.seed + 370, 2);
  const moist = fbm(x / 520, z / 520, I.seed + 350, 3) + 0.3 * (1 - smooth(0, I.peak * 0.7, h)) - (GK ? 0.15 : 0);
  let g = mix3(P.dry, P.meadow, smooth(-0.1, 0.3, moist + patch * 0.6));
  g = mix3(g, P.scrub, smooth(0.0, 0.25, patch - 0.3 * moist + 0.15) * 0.75);
  if (I.myth === 'lotus') g = mix3(g, [0.42, 0.48, 0.2], smooth(-0.5, -0.2, veg));
  const fth = GK ? 0.05 * (2 - (I.forest || 1)) : -0.05, f = smooth(fth - 0.09, fth + 0.05, veg) * (h < (GK ? 420 : I.peak * 0.92) ? 1 : 0); // under the trees
  g = mix3(g, mix3(P.forest, P.forest2, 0.5 + v2 * 0.5 + 0.3 * patch), f);
  g = mix3(g, P.earth, smooth(0.22, 0.4, soil) * (1 - 0.7 * f) * smooth(0.86, 0.95, ny) * 0.8); // bare red earth
  const rock = Math.max(smooth(0.8, 0.66, ny), h < 6 ? smooth(0.92, 0.84, ny) : 0, smooth(0.3, 0.45, speck) * smooth(0.95, 0.82, ny) * 0.8);
  const st = 0.5 + 0.5 * Math.sin(h * 0.21 + v2 * 3); // bedding in the rock
  g = mix3(g, mix3(P.rock, P.rock2, st * 0.6 + 0.2 + v2 * 0.3), rock);
  g = mix3(g, GK ? [0.86, 0.8, 0.66] : [0.8, 0.77, 0.69], smooth(2.2, 1.2, h) * smooth(0.82, 0.9, ny)); // beach
  return srgb(g[0] + v2 * 0.03, g[1] + v2 * 0.03, g[2] + v2 * 0.02);
}
// large-scale colour drift across the archipelago (km-sized): greener and lusher here, drier and more golden there, so
// no two hillsides or islands share one tint. x, z island-local. Multipliers, used for ground and trees alike.
function tintAt(I, x, z) {
  const t = Math.max(-1, Math.min(1, fbm((I.x + x) / 3400, (I.z + z) / 3400, 913, 3) * 1.7 + 0.5 * (clFr(I.seed * 0.618) - 0.5)));
  return t > 0 ? [1 - 0.09 * t, 1 + 0.035 * t, 1 - 0.01 * t] : [1 - 0.07 * t, 1 - 0.005 * t, 1 + 0.13 * t];
}
function islandColor(style, I, h, ny, x, z) { // terrain colour, darkened where the shore is wet
  const c = terrainColor(style, I, h, ny, x, z), f = smooth(-3, 0.3, h), wet = style === 'tropic' ? srgb(0.6, 0.58, 0.5) : [0.18, 0.2, 0.17];
  const tn = tintAt(I, x, z), w = c[2] > c[0] * 1.02 ? 0.2 : 0.5 + 0.5 * Math.max(0, Math.min(1, 3 * (c[1] - 0.9 * Math.max(c[0], c[2])) / (c[1] + 1e-4))); // snow and ice barely
  for (let i = 0; i < 3; i++) c[i] *= 1 + (tn[i] - 1) * w;
  return [lerp(wet[0], c[0], f), lerp(wet[1], c[1], f), lerp(wet[2], c[2], f)];
}
const ICO = (() => { // unit icosahedron, outward-facing
  const t = (1 + Math.sqrt(5)) / 2, v = [-1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0, 0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1];
  for (let i = 0; i < 36; i += 3) { const l = Math.hypot(v[i], v[i + 1], v[i + 2]); v[i] /= l; v[i + 1] /= l; v[i + 2] /= l; }
  return { v, f: [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1] };
})();
// ---------- trees: low-poly but tree-shaped (trunk + lumpy crown), one merged geometry per species, vertex-coloured
// with darker lower/inner crown; instances add size and tint variation
function treeGeo(seed, build) {
  const r = mulberry(seed), pos = [], nor = [], col = [], idx = [], T = new THREE.Vector3(), N = new THREE.Vector3();
  const bark = srgb(0.3, 0.24, 0.18);
  const api = {
    trunk(y0, y1, r0, r1, lx = 0, lz = 0) {
      const b = pos.length / 3, S = 5;
      for (let i = 0; i <= 1; i++) for (let k = 0; k < S; k++) {
        const a = k / S * 6.283, rr = i ? r1 : r0; N.set(Math.cos(a), 0.15, Math.sin(a)).normalize();
        pos.push(Math.cos(a) * rr + lx * i, i ? y1 : y0, Math.sin(a) * rr + lz * i); nor.push(N.x, N.y, N.z); col.push(...bark.map(c => c * (0.8 + 0.2 * i)));
      }
      for (let k = 0; k < S; k++) { const a = b + k, c = b + (k + 1) % S; idx.push(a, a + S, c, c, a + S, c + S); }
    },
    lobe(cx, cy, cz, rx, ry, rz, c0, crown) { // crown = [x, y, z, bottom, top]
      const b = pos.length / 3;
      for (let k = 0; k < 12; k++) {
        const f = 0.82 + r() * 0.36;
        T.set(cx + ICO.v[k * 3] * rx * f, cy + ICO.v[k * 3 + 1] * ry * f, cz + ICO.v[k * 3 + 2] * rz * f);
        N.set(ICO.v[k * 3], ICO.v[k * 3 + 1], ICO.v[k * 3 + 2]).multiplyScalar(0.4).add(new THREE.Vector3(T.x - crown[0], (T.y - crown[1]) * 1.4, T.z - crown[2]).normalize().multiplyScalar(0.6)).normalize();
        const up = Math.min(1, Math.max(0, (T.y - crown[3]) / (crown[4] - crown[3]))), out = Math.min(1, Math.hypot(T.x - crown[0], T.z - crown[2]) / (Math.max(rx, rz) * 2.2));
        const sh = 0.5 + 0.35 * up + 0.25 * out, j = 0.92 + r() * 0.16;
        pos.push(T.x, T.y, T.z); nor.push(N.x, N.y, N.z); col.push(c0[0] * sh * j, c0[1] * sh * j, c0[2] * sh);
      }
      for (let f = 0; f < 60; f++) idx.push(b + ICO.f[f]);
    },
  };
  build(api, r);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}
const TREES = { // unit height; built on first use
  broad: () => treeGeo(11, (t, r) => { // oak, holm oak
    const c = srgb(0.21, 0.29, 0.12), cr = [0, 0.64, 0, 0.32, 0.98];
    t.trunk(-0.1, 0.45, 0.035, 0.022, 0.02, 0);
    t.lobe(0, 0.68, 0, 0.27, 0.24, 0.27, c, cr);
    for (let k = 0; k < 6; k++) { const a = k * 1.047 + r() * 0.5, d = 0.17 + r() * 0.08; t.lobe(Math.cos(a) * d, 0.48 + r() * 0.3, Math.sin(a) * d, 0.17 + r() * 0.05, 0.15 + r() * 0.04, 0.17 + r() * 0.05, c, cr); }
  }),
  pine: () => treeGeo(23, (t, r) => { // Aleppo / stone pine: tall bare trunk, flat crown
    const c = srgb(0.17, 0.26, 0.13), cr = [0.05, 0.86, 0, 0.72, 0.98];
    t.trunk(-0.1, 0.84, 0.028, 0.016, 0.06, 0.01);
    t.lobe(0.05, 0.86, 0, 0.19, 0.11, 0.19, c, cr);
    for (let k = 0; k < 6; k++) { const a = k * 1.047 + r() * 0.5, d = 0.15 + r() * 0.1; t.lobe(0.05 + Math.cos(a) * d, 0.78 + r() * 0.12, Math.sin(a) * d, 0.13 + r() * 0.05, 0.09 + r() * 0.03, 0.13 + r() * 0.05, c, cr); }
    t.lobe(-0.06, 0.66, 0.05, 0.08, 0.05, 0.08, c, cr);
  }),
  cypress: () => treeGeo(37, (t, r) => {
    const c = srgb(0.13, 0.2, 0.1), cr = [0, 0.55, 0, 0.1, 1];
    t.trunk(-0.1, 0.2, 0.025, 0.02);
    [[0.2, 0.11], [0.36, 0.12], [0.52, 0.105], [0.67, 0.085], [0.8, 0.06], [0.92, 0.035]].forEach(([y, w]) => t.lobe((r() - 0.5) * 0.02, y, (r() - 0.5) * 0.02, w, 0.12, w, c, cr));
  }),
  olive: () => treeGeo(41, (t, r) => { // short gnarled trunk, wide silvery crown
    const c = srgb(0.38, 0.42, 0.29), cr = [0.04, 0.62, 0, 0.38, 0.95];
    t.trunk(-0.1, 0.42, 0.06, 0.04, 0.08, -0.03);
    t.lobe(0.04, 0.66, 0, 0.25, 0.18, 0.25, c, cr);
    for (let k = 0; k < 5; k++) { const a = k * 1.257 + r() * 0.6, d = 0.2 + r() * 0.08; t.lobe(0.04 + Math.cos(a) * d, 0.52 + r() * 0.2, Math.sin(a) * d, 0.16 + r() * 0.05, 0.12 + r() * 0.04, 0.16 + r() * 0.05, c, cr); }
  }),
};
const TREES_FAR = { // a trunk and one crown lobe, for islands far away
  broad: () => treeGeo(12, t => { t.trunk(-0.1, 0.5, 0.04, 0.03); t.lobe(0, 0.7, 0, 0.42, 0.3, 0.42, srgb(0.2, 0.29, 0.11), [0, 0.7, 0, 0.4, 1]); }),
  pine: () => treeGeo(24, t => { t.trunk(-0.1, 0.8, 0.03, 0.02, 0.06, 0); t.lobe(0.05, 0.84, 0, 0.36, 0.14, 0.36, srgb(0.16, 0.25, 0.12), [0.05, 0.84, 0, 0.7, 1]); }),
  cypress: () => treeGeo(38, t => { t.lobe(0, 0.5, 0, 0.12, 0.5, 0.12, srgb(0.12, 0.19, 0.09), [0, 0.5, 0, 0, 1]); }),
  olive: () => treeGeo(42, t => { t.trunk(-0.1, 0.4, 0.06, 0.04); t.lobe(0.04, 0.62, 0, 0.45, 0.28, 0.45, srgb(0.36, 0.4, 0.27), [0, 0.62, 0, 0.35, 0.95]); }),
};
// impostors for far forests: one camera-facing card per tree (2 triangles instead of ~30), the crown drawn in the shader
// as a lumpy disc with a rounded fake normal; [half width, bottom, top, crown colour]. Cheap enough to keep every tree.
const TREES_IMP = { broad: [0.43, 0.24, 1.0, [0.2, 0.29, 0.11]], pine: [0.42, 0.66, 1.0, [0.16, 0.25, 0.12]], cypress: [0.13, 0.0, 1.0, [0.12, 0.19, 0.09]], olive: [0.46, 0.3, 0.95, [0.36, 0.4, 0.27]] };
function impGeo(sp) {
  const [w, y0, y1, c] = TREES_IMP[sp], k = srgb(...c).map(v => v * 0.82), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w, y0, 0, w, y0, 0, w, y1, 0, -w, y1, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setAttribute('aQ', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute([...k, ...k, ...k, ...k], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
let IMP_MAT = null;
function impMaterial() {
  const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), sh => {
    sh.vertexShader = 'attribute vec2 aQ; varying vec2 vQ; varying float vSd;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(0.0, position.y, 0.0); vQ = aQ; vSd = 0.0;') // a point on the trunk axis...
      .replace('#include <normal_vertex>', 'vNormal = normalize(vec3((aQ.x - 0.5) * 1.6, (aQ.y - 0.5) * 0.9 + 0.35, 0.75));') // view space: a rounded crown
      .replace('vec4 mvPosition=viewMatrix*wPos;', `vec4 mvPosition=viewMatrix*wPos; // ...pushed sideways in view space
        #ifdef USE_INSTANCING
          mvPosition.x+=position.x*length(instanceMatrix[0].xyz); vSd=fract(instanceMatrix[3].x*0.37+instanceMatrix[3].z*0.61);
        #endif
        `);
    sh.fragmentShader = 'varying vec2 vQ; varying float vSd;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 c=vQ*2.0-1.0; float a=atan(c.y,c.x);
        if(length(c)>0.84+0.09*sin(a*5.0+vSd*40.0)+0.06*sin(a*8.0-vSd*25.0)) discard;
        diffuseColor.rgb*=0.68+0.42*vQ.y; }`);
    rimLight(sh, '1.0', '2.0');
  });
  m.customProgramCacheKey = () => 'treeImp';
  return m;
}
function forestAt(I, x, z) { // 0..1 woodland (same field as the forest-floor colour)
  const fth = MAP.style === 'greek' ? 0.05 * (2 - (I.forest || 1)) : -0.05;
  return smooth(fth - 0.08, fth + 0.08, fbm(x / 260, z / 260, I.seed + 300, 4));
}
const clumpAt = (I, x, z) => 0.55 + 0.7 * fbm(x / 45, z / 45, I.seed + 380, 2); // stands and glades
function treeKind(I, x, z, h, d, r) { // pines along the coast and in big stands, cypresses scattered (more in Greece, also alone in fields)
  const GK = MAP.style === 'greek', pineness = fbm(x / 600, z / 600, I.seed + 390, 2) + 0.4 * (1 - smooth(8, 70, h));
  const sp = r() < (GK ? 0.13 : 0.06) || (d < 0.3 && GK && r() < 0.4) ? 'cypress' : pineness > 0.12 ? 'pine' : 'broad';
  return h < 4 && sp !== 'pine' ? null : sp;
}
const TREE_TINT = { broad: [0.75, 0.5], pine: [0.8, 0.35], cypress: [0.8, 0.3], olive: [0.85, 0.25] }, TREE_SIZE = { broad: [6, 11], pine: [9, 16], cypress: [9, 17], olive: [4, 7] }, TREE_WIDE = { broad: [0.9, 1.25], pine: [0.75, 1.1], cypress: [0.85, 1.15], olive: [1.1, 1.45] };
const TREE_GEO = {};
const treeGeoOf = (k, far) => TREE_GEO[k + far] || (TREE_GEO[k + far] = far === 'i' ? impGeo(k) : (far ? TREES_FAR : TREES)[k]());
const PALM = { near: null, far: null }; // [trunk, crown]; far: fewer facets, for palms a few pixels high
function palmGeos(far) {
  const tr = new THREE.CylinderGeometry(0.17, 0.27, 1, far ? 3 : 7, far ? 2 : 8); tr.translate(0, 0.5, 0);
  const P = tr.attributes.position; for (let k = 0; k < P.count; k++) { const y = P.getY(k); P.setX(k, P.getX(k) + 1.4 * y * y); }
  tr.computeVertexNormals();
  const pos = [], idx = [];
  for (let f = 0; f < 9; f++) {
    const a = f / 9 * 6.283 + (f % 2) * 0.2, ca = Math.cos(a), sa = Math.sin(a), b0 = pos.length / 3, N = far ? 3 : 7, L = 4.2 + (f % 3) * 0.5;
    for (let i = 0; i <= N; i++) {
      const t = i / N, w = 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.04, y = 0.9 * Math.sin(Math.PI * t * 0.8) - 2.2 * t * t;
      pos.push(ca * t * L - sa * w, y, sa * t * L + ca * w, ca * t * L + sa * w, y - 0.15 * w, sa * t * L - ca * w);
    }
    for (let i = 0; i < N; i++) { const q = b0 + i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  }
  const cr = new THREE.BufferGeometry(); cr.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cr.setIndex(idx); cr.computeVertexNormals();
  return [tr, cr];
}
// baked ambient occlusion on the island grid, once per map: how much of the sky each point sees (8 directions,
// horizon up to ~300 m), so valleys, gullies and the foot of cliffs darken; woods then shade the ground under them
function bakeAO(I) {
  const N = I.N, n1 = N + 1, H = I.H, st = I.st, ao = new Float32Array(n1 * n1).fill(1), R = [1, 2, 4, 7, 12];
  const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  for (let iy = 0; iy <= N; iy++) for (let ix = 0; ix <= N; ix++) {
    const k = iy * n1 + ix, h = H[k]; if (h < -4) continue;
    let occ = 0;
    for (const [dx, dy] of D) {
      const len = Math.hypot(dx, dy) * st; let m = 0;
      for (const r of R) { const x = ix + dx * r, y = iy + dy * r; if (x < 0 || y < 0 || x > N || y > N) break; const sl = (H[y * n1 + x] - h) / (r * len); if (sl > m) m = sl; }
      occ += m / Math.sqrt(1 + m * m);
    }
    ao[k] = Math.max(0.45, 1 - 1.1 * occ / 8);
  }
  I.ao = ao; I.can = new Float32Array(n1 * n1);
}
function aoAt(I, lx, lz) { // bilinear, island-local coords
  if (!I.ao) return 1;
  const N = I.N, n1 = N + 1, fx = Math.max(0, Math.min(N - 1e-3, (lx + I.E) / I.st)), fz = Math.max(0, Math.min(N - 1e-3, (lz + I.E) / I.st));
  const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, k = iz * n1 + ix, A = I.ao;
  return lerp(lerp(A[k], A[k + 1], tx), lerp(A[k + n1], A[k + n1 + 1], tx), tz);
}
function canopyAdd(I, lx, lz, w) { // spread a tree's shade over the four nearest grid points
  const N = I.N, n1 = N + 1, fx = (lx + I.E) / I.st, fz = (lz + I.E) / I.st, ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz;
  if (ix < 0 || iz < 0 || ix >= N || iz >= N) return;
  const k = iz * n1 + ix, C = I.can; C[k] += w * (1 - tx) * (1 - tz); C[k + 1] += w * tx * (1 - tz); C[k + n1] += w * (1 - tx) * tz; C[k + n1 + 1] += w * tx * tz;
}
function canopyApply(I, cols) { // ground under woods darker (sun and sky both blocked); folded into I.ao for the near-land tiles
  const C = I.can, A = I.ao;
  for (let k = 0; k < C.length; k++) { if (!C[k]) continue; const f = 1 - 0.32 * smooth(0, 1.6, C[k] * 676 / (I.st * I.st)); A[k] *= f; cols[k * 3] *= f; cols[k * 3 + 1] *= f; cols[k * 3 + 2] *= f; }
  I.can = null;
}
// village walls: windows from the instance's size (unit box scaled per house). Dark glass by day; from dusk about half of
// them glow warm, a different set per house and side.
function windowExtra(sh) {
  sh.vertexShader = 'varying vec3 vBx, vBn; varying vec4 vBs;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vBx = position; vBn = normal; vBs = vec4(1.0);
    #ifdef USE_INSTANCING
      vBs = vec4(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz), fract(instanceMatrix[3].x * 0.71 + instanceMatrix[3].z * 0.37));
      vBx = position * vBs.xyz;
    #endif`);
  sh.fragmentShader = 'varying vec3 vBx, vBn; varying vec4 vBs;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    if (abs(vBn.y) < 0.5) {
      bool ax = abs(vBn.x) > 0.5; float u = ax ? vBx.z : vBx.x, hw = 0.5 * (ax ? vBs.z : vBs.x);
      vec2 cl = vec2(u / 2.6 + 0.5, (vBx.y - 1.0) / 2.8), id = floor(cl), f = fract(cl); // 2.6 m bays, 2.8 m storeys (the wall starts 1 m underground)
      float win = step(abs(f.x - 0.5), 0.17) * step(0.36, f.y) * step(f.y, 0.76) * step(abs(id.x) * 2.6 + 0.75, hw) * step((id.y + 0.8) * 2.8 + 1.0, vBs.y - 0.4) * step(0.0, id.y);
      vec2 hk = id + vec2(vBs.w * 91.7 + (ax ? 3.1 : 0.0) + sign(ax ? vBn.x : vBn.z) * 7.3, vBs.w * 13.1);
      float lit = step(0.5, fract(sin(dot(hk, vec2(12.9898, 78.233))) * 43758.5453));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.025, 0.03, 0.035), win * 0.92); roughnessFactor = mix(roughnessFactor, 0.18, win);
      totalEmissiveRadiance += win * lit * vec3(1.0, 0.5, 0.18) * 0.04 * (1.0 - smoothstep(-0.05, 0.07, uSun.y));
    }`);
}
const windowWalls = m => { m.customProgramCacheKey = () => 'walls'; return m; };
function buildIslands(rng) {
  const style = MAP.style, AN = ISL.length, atlas = new Uint8Array(AN * 128 * 128 * 4);
  landStyle(style);
  const terrainMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: style === 'arctic' ? 0.8 : 0.95, metalness: 0 }), sh => landExtra(sh, false));
  terrainMat.customProgramCacheKey = () => 'land';
  const treeMat = patchTree(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), 'tree');
  const frondMat = patchTree(new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), 'palmC', { abs: 1, frond: 1, rim: '1.0' });
  const trunkMat = patchTree(new THREE.MeshStandardMaterial({ color: 0x6b5843, roughness: 0.95 }), 'palmT', { abs: 1, rim: '0.25' });
  const wallMat = windowWalls(patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), windowExtra));
  IMP_MAT = IMP_MAT || impMaterial();
  const roofMat = patch(new THREE.MeshStandardMaterial({ color: { med: 0xa8553a, arctic: 0x2a2c2f, tropic: 0x9c8455, greek: 0xa8553a }[style], roughness: 0.85, flatShading: true }));
  const blob = new THREE.IcosahedronGeometry(1, 1), cone = new THREE.ConeGeometry(1, 1, 6); cone.translate(0, 0.5, 0); blob.translate(0, 0.6, 0);
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  let roofG;
  if (style === 'arctic') { roofG = new THREE.CylinderGeometry(0.74, 0.74, 1, 3); roofG.rotateY(Math.PI / 2); roofG.rotateZ(Math.PI / 2); roofG.translate(0, 0.37, 0); }
  else { roofG = new THREE.ConeGeometry(0.75, style === 'tropic' ? 0.8 : 0.45, 4); roofG.rotateY(Math.PI / 4); roofG.translate(0, style === 'tropic' ? 0.4 : 0.22, 0); }
  PALM.near = palmGeos(false); PALM.far = palmGeos(true); // made afresh: clearing the old map disposed them
  const [palmTrunk, palmCrown] = PALM.near;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  ISL.forEach((I, ii) => {
    const N = I.N, g = new THREE.PlaneGeometry(2 * I.E, 2 * I.E, N, N); g.rotateX(-Math.PI / 2);
    const P = g.attributes.position, cols = new Float32Array(P.count * 3);
    for (let k = 0; k < P.count; k++) P.setY(k, I.H[k]);
    g.computeVertexNormals();
    const Nn = g.attributes.normal;
    bakeAO(I);
    for (let k = 0; k < P.count; k++) {
      const h = I.H[k], x = P.getX(k), z = P.getZ(k);
      const c = islandColor(style, I, h, Nn.getY(k), x, z), o = I.ao[k];
      cols[k * 3] = c[0] * o; cols[k * 3 + 1] = c[1] * o; cols[k * 3 + 2] = c[2] * o;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const ix = g.index.array, keep = [];
    for (let t = 0; t < ix.length; t += 3) if (Math.max(I.H[ix[t]], I.H[ix[t + 1]], I.H[ix[t + 2]]) > -9) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    I.tri = new Uint32Array(keep); g.setIndex(new THREE.BufferAttribute(I.tri, 1));
    const grp = new THREE.Group(); I.group = grp; world.add(grp);
    const mesh = new THREE.Mesh(g, terrainMat); grp.add(mesh); I.base = g; I.parts = [{ m: mesh, blocks: null }]; // landBlocks() splits it while the boat is near
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const h = sampleI(I, -I.E + (x + 0.5) / 128 * 2 * I.E, -I.E + (y + 0.5) / 128 * 2 * I.E);
      const o = (y * AN * 128 + ii * 128 + x) * 4; atlas[o] = Math.max(0, Math.min(255, (h + 30) / 40 * 255)); atlas[o + 3] = 255;
    }
    const grad = (lx, lz) => { const e = 6; return Math.hypot(sampleI(I, lx + e, lz) - sampleI(I, lx - e, lz), sampleI(I, lx, lz + e) - sampleI(I, lx, lz - e)) / (2 * e); };
    // vegetation
    if (style === 'med' || style === 'greek') {
      // woods with clumps and glades, pines along the coast, cypresses scattered, olive groves (greek) on low gentle ground, lone trees in meadows
      const GK = style === 'greek', top = GK ? Math.min(I.peak * 0.9, 430) : I.peak * 0.9;
      const maxT = Math.round(Math.min(GK ? 14000 : 12000, I.R * I.R / I.asp / 260 * (I.forest || 1)) * (LOWQ ? 0.5 : 1)), L = { broad: [], pine: [], cypress: [], olive: [] };
      let n = 0;
      for (let tries = 0; tries < maxT * 10 && n < maxT; tries++) {
        let lx = (rng() * 2 - 1) * I.E, lz = (rng() * 2 - 1) * I.E;
        const orchard = GK && fbm(lx / 300, lz / 300, I.seed + 395, 2) > 0.12;
        if (orchard) { lx = Math.round(lx / 9) * 9 + (rng() - 0.5) * 1.5; lz = Math.round(lz / 9) * 9 + (rng() - 0.5) * 1.5; }
        const h = sampleI(I, lx, lz), gr = grad(lx, lz);
        if (h < 2.5 || h > top || gr > 0.65) continue;
        const d = forestAt(I, lx, lz);
        let sp;
        if (orchard && h < 120 && gr < 0.25 && d < 0.6) sp = 'olive';
        else if (rng() > Math.max(d * clumpAt(I, lx, lz), 0.035) || !(sp = treeKind(I, lx, lz, h, d, rng))) continue;
        L[sp].push([lx, h, lz]); n++;
      }
      const tint = TREE_TINT, size = TREE_SIZE, wide = TREE_WIDE;
      for (const sp in L) {
        const list = L[sp]; if (!list.length) continue;
        const m = new THREE.InstancedMesh(treeGeoOf(sp, ''), treeMat, list.length);
        I.parts.push({ m, sp, n: list.length, mat: treeMat, blocks: null }); // treeLod() swaps in the far geometry and thins far forests (instances are in random order)
        list.forEach(([x, h, z], k) => {
          const H = lerp(size[sp][0], size[sp][1], Math.pow(rng(), 0.8)), W = H * lerp(wide[sp][0], wide[sp][1], rng());
          q.setFromAxisAngle(v.set(0, 1, 0), rng() * 6.28); m4.compose(v.set(x, h - 0.3, z), q, sc.set(W, H, W * (0.9 + rng() * 0.2)));
          const [t0, tr] = tint[sp], t = (t0 + rng() * tr) * (0.55 + 0.45 * aoAt(I, x, z)), w = (rng() - 0.5) * 0.25, tn = tintAt(I, x, z); m.setMatrixAt(k, m4); m.setColorAt(k, col.setRGB(t * (1 + w) * tn[0], t * tn[1], t * (1 - w * 0.6) * tn[2]));
          canopyAdd(I, x, z, W * W / 60);
        });
        grp.add(m);
      }
    } else if (style === 'tropic') {
      const palms = [], bush = [], area = I.kind === 'volcano' ? I.R * I.R / I.asp : I.R * I.R / I.asp * 0.6;
      const maxP = Math.round(Math.min(12000, area / 250) * (LOWQ ? 0.5 : 1));
      for (let tries = 0; tries < maxP * 30 && palms.length + bush.length < maxP; tries++) {
        const lx = (rng() * 2 - 1) * I.E, lz = (rng() * 2 - 1) * I.E, h = sampleI(I, lx, lz);
        if (h < 1.1 || grad(lx, lz) > 0.55 || h > I.peak * 0.95) continue;
        if (rng() > (0.45 + 0.55 * fbm(lx / 60, lz / 60, I.seed + 385, 2)) * (h < 4 ? 1 : 0.9)) continue; // groves and clearings
        if (h < 2.5 && fbm(lx / 120, lz / 120, I.seed + 330, 3) > -0.25) continue;
        if (h < 14 || rng() < 0.3) palms.push([lx, h, lz]); else bush.push([lx, h, lz]); // palms on the coast, broadleaf forest with palms inland
      }
      const pt = new THREE.InstancedMesh(palmTrunk, trunkMat, Math.max(1, palms.length)), pc = new THREE.InstancedMesh(palmCrown, frondMat, Math.max(1, palms.length));
      pt.count = pc.count = palms.length;
      palms.forEach(([x, h, z], k) => {
        const H = 7 + rng() * 8, a = rng() * 6.28; q.setFromAxisAngle(v.set(0, 1, 0), a);
        m4.compose(v.set(x, h - 0.3, z), q, sc.set(1, H, 1)); pt.setMatrixAt(k, m4);
        const ox = Math.cos(a) * 1.4, oz = -Math.sin(a) * 1.4, s = 0.8 + rng() * 0.4;
        q.setFromAxisAngle(v.set(0, 1, 0), rng() * 6.28); m4.compose(v.set(x + ox, h - 0.3 + H, z + oz), q, sc.set(s, s, s)); pc.setMatrixAt(k, m4);
        const t = rng(), o = 0.55 + 0.45 * aoAt(I, x, z), tn = tintAt(I, x, z); col.setRGB(lerp(0.13, 0.28, t), lerp(0.3, 0.4, t), lerp(0.08, 0.1, t), THREE.SRGBColorSpace).multiplyScalar(o); col.r *= tn[0]; col.g *= tn[1]; col.b *= tn[2]; pc.setColorAt(k, col); canopyAdd(I, x, z, 0.5);
      });
      const tb = new THREE.InstancedMesh(treeGeoOf('broad', ''), treeMat, Math.max(1, bush.length)); tb.count = bush.length;
      bush.forEach(([x, h, z], k) => {
        const H = 8 + rng() * 9, W = H * (1 + rng() * 0.4); q.setFromAxisAngle(v.set(0, 1, 0), rng() * 6.28); m4.compose(v.set(x, h - 0.3, z), q, sc.set(W, H, W)); tb.setMatrixAt(k, m4);
        const t = (0.75 + rng() * 0.45) * (0.55 + 0.45 * aoAt(I, x, z)), w = rng(), tn = tintAt(I, x, z); tb.setColorAt(k, col.setRGB(t * lerp(0.6, 0.95, w) * tn[0], t * lerp(1.15, 1.35, w) * tn[1], t * 0.6 * tn[2])); canopyAdd(I, x, z, W * W / 60);
      });
      I.parts.push({ m: tb, sp: 'broad', n: bush.length, mat: treeMat, blocks: null }, { m: pt, palm: 0, blocks: null }, { m: pc, palm: 1, blocks: null });
      [pt, pc, tb].forEach(m => grp.add(m));
    }
    canopyApply(I, cols);
    // village
    if (I.village) {
      let best = null;
      if (I.harb) best = I.harb.town; // the harbour town climbs the hill behind its quay
      for (let t = 0; t < 900 && !best; t++) { const a = rng() * 6.283, rr = rng() * I.R; const lx = Math.cos(a) * rr, lz = Math.sin(a) * rr, h = sampleI(I, lx, lz); if (h > 1.3 && h < 6 && grad(lx, lz) < 0.12) { best = [lx, lz]; break; } }
      if (best) {
        const hs = [], nmax = style === 'arctic' ? 16 : style === 'tropic' ? 22 : 46;
        for (let t = 0; t < 400 && hs.length < nmax; t++) { const lx = best[0] + (rng() - 0.5) * 420, lz = best[1] + (rng() - 0.5) * 420, h = sampleI(I, lx, lz); if (h > 1.5 && h < 40 && grad(lx, lz) < 0.3 && hs.every(o => Math.hypot(o[0] - lx, o[2] - lz) > 16)) hs.push([lx, h, lz]); }
        const wm = new THREE.InstancedMesh(box, wallMat, Math.max(1, hs.length)), rm = new THREE.InstancedMesh(roofG, roofMat, Math.max(1, hs.length));
        wm.count = rm.count = hs.length;
        const wallCols = { med: [[0.91, 0.89, 0.83], [0.95, 0.93, 0.88], [0.88, 0.82, 0.7]], arctic: [[0.56, 0.12, 0.09], [0.78, 0.53, 0.17], [0.16, 0.3, 0.22], [0.9, 0.9, 0.86], [0.56, 0.12, 0.09]], tropic: [[0.55, 0.43, 0.3], [0.62, 0.5, 0.36], [0.86, 0.84, 0.78]] }[style];
        hs.forEach(([x, h, z], k) => {
          const w = 6 + rng() * 5, d = 6 + rng() * 4, hh = (style === 'tropic' ? 3 : 5) + rng() * 3, a = rng() * 6.283;
          q.setFromAxisAngle(v.set(0, 1, 0), a); m4.compose(v.set(x, h - 1, z), q, sc.set(w, hh + 1, d)); wm.setMatrixAt(k, m4);
          const c = wallCols[k % wallCols.length]; wm.setColorAt(k, col.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace));
          m4.compose(v.set(x, h + hh, z), q, style === 'arctic' ? sc.set(w * 1.08, w * 0.3, d * 0.85) : sc.set(w * 1.05, w * 0.6, d * 1.05)); rm.setMatrixAt(k, m4);
          if (rng() < 0.7) glowPts.push({ isl: I, x, y: h + hh + 1.6, z, c: [1, 0.72, 0.4], size: 3.4 + rng() * 2, mode: 0, per: 1, ph: rng() });
        });
        [wm, rm].forEach(m => { grp.add(m); I.parts.push({ m, whole: true }); });
      }
    }
    // lighthouse on the outermost low point
    let lh = null, bd = 0;
    if (style !== 'greek') for (let t = 0; t < 900; t++) { const a = rng() * 6.283, rr = (0.5 + rng() * 0.8) * I.R; const lx = Math.cos(a) * rr, lz = Math.sin(a) * rr, h = sampleI(I, lx, lz); if (h > 2.5 && h < 25 && rr > bd && grad(lx, lz) < 0.35) { bd = rr; lh = [lx, h, lz]; } }
    if (lh) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.0, 15, 12), patch(new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.7 })));
      tower.position.set(lh[0], lh[1] + 6.5, lh[2]); grp.add(tower);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 2.6, 10), patch(new THREE.MeshStandardMaterial({ color: 0x9b2c22, roughness: 0.6 })));
      top.position.set(lh[0], lh[1] + 15.3, lh[2]); grp.add(top);
      glowPts.push({ isl: I, x: lh[0], y: lh[1] + 17.4, z: lh[2], c: ii % 2 ? [1, 0.3, 0.25] : [1, 0.95, 0.85], size: 26, mode: 1, per: 4 + (ii % 4) * 1.5, ph: rng() });
      I.light = lh;
    } else I.light = null;
  });
  const at = new THREE.DataTexture(atlas, AN * 128, 128, THREE.RGBAFormat); at.magFilter = at.minFilter = THREE.LinearFilter; at.needsUpdate = true;
  return at;
}

// ---------- icebergs (arctic)
const BERG_SHOW = 24;
let iceSmall = null; const iceBits = [];
function bergColor(y, H, n) {
  const band = smooth(0.55, 0.8, Math.abs(Math.sin(y * 0.9 + n * 6)));
  let c = [lerp(0.9, 0.72, band * 0.6), lerp(0.95, 0.88, band * 0.5), 0.99];
  if (y < 3.5) { const t = smooth(3.5, -1, y); c = [lerp(c[0], 0.45, t), lerp(c[1], 0.8, t), lerp(c[2], 0.86, t)]; }
  return srgb(...c);
}
function tabularGeo(rng, R, H, sd) {
  const A = 200, lv = [-14, -1.5, 0.3, 1.6, 3, H * 0.2, H * 0.4, H * 0.6, H * 0.8, H * 0.97, H], rf = [0.94, 0.97, 0.92, 0.94, 0.995, 1, 1, 1, 1, 0.997, 0.985];
  const pos = [], col = [], idx = [], rad = [], groove = [];
  for (let j = 0; j < A; j++) { const a = j / A * 6.283; rad.push(R * (1 + 0.22 * fbm(Math.cos(a) * 1.6, Math.sin(a) * 1.6, sd, 4) + 0.05 * vnoise(a * 9, 0, sd + 3))); groove.push(vnoise(j * 0.9, 0, sd + 11) * 0.55 + vnoise(j * 2.7, 0, sd + 12) * 0.45); }
  lv.forEach((y, i) => {
    const mid = i > 3 && i < lv.length - 1 ? 1 : 0;
    for (let j = 0; j <= A; j++) {
      const a = j / A * 6.283, gv = groove[j % A], r = rad[j % A] * rf[i] + mid * (2.2 * gv + 0.5 * vnoise(j * 3.1, i * 1.7, sd + 9));
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      const c = bergColor(y, H, vnoise(j * 0.7, i * 0.4, sd + 13)), dk = mid ? smooth(0.1, -0.5, gv) * 0.35 : 0;
      col.push(c[0] * (1 - dk), c[1] * (1 - dk * 0.6), c[2]);
    }
  });
  for (let i = 0; i < lv.length - 1; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + 1, c = a + A + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const rings = [0.985, 0.8, 0.6, 0.35, 0.1], top0 = (lv.length - 1) * (A + 1);
  let prev = top0;
  rings.slice(1).forEach((f, k) => {
    const st = pos.length / 3;
    for (let j = 0; j <= A; j++) { const a = j / A * 6.283, r = rad[j % A] * f; pos.push(Math.cos(a) * r, H + 1.2 * fbm(Math.cos(a) * f * 3, Math.sin(a) * f * 3, sd + 20, 3) * (1 - f) * 2, Math.sin(a) * r); col.push(...srgb(0.93, 0.96, 0.99)); }
    for (let j = 0; j < A; j++) { const o = prev + j, o1 = o + 1, ii = st + j, i1 = ii + 1; idx.push(o, ii, o1, ii, i1, o1); }
    prev = st;
  });
  const cI = pos.length / 3; pos.push(0, H + 0.6, 0); col.push(...srgb(0.93, 0.96, 0.99));
  for (let j = 0; j < A; j++) idx.push(prev + j, cI, prev + j + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return { g, r: Math.min(...rad) * 0.9 };
}
function domeGeo(rng, R, H, sd) {
  const g = new THREE.IcosahedronGeometry(1, 4), P = g.attributes.position, col = [];
  const peaks = [0, 1, 2].map(() => [rng() * 6.283, 0.4 + rng() * 0.6]);
  for (let k = 0; k < P.count; k++) {
    let x = P.getX(k), y = P.getY(k), z = P.getZ(k);
    const n = fbm(x * 1.7 + sd, z * 1.7 + y, sd, 4), n2 = vnoise(x * 6 + y * 3, z * 6, sd + 5);
    const lon = Math.atan2(z, x);
    let ht = 0.45; for (const [pa, ph] of peaks) ht += ph * Math.pow(Math.max(0, Math.cos(lon - pa)), 6) * 0.8;
    const rr = R * (1 + 0.32 * n + 0.06 * n2);
    if (y > 0) { const up = Math.pow(y, 0.7); x *= rr * (1 - 0.55 * up * up); z *= rr * (1 - 0.55 * up * up); y = up * H * ht * 1.3 * (0.85 + 0.3 * n) + 0.5; }
    else { x *= rr * 1.02; z *= rr * 1.02; y = y * Math.min(30, H * 0.8); }
    P.setXYZ(k, x, y, z); col.push(...bergColor(y, H, n));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return { g, r: R * 0.72 };
}
function buildBergs(rng) {
  BERGS.length = 0; iceBits.length = 0;
  if (MAP.style !== 'arctic') return;
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, flatShading: true }));
  const ok = (x, z, r) => { for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; if (depthAt(x + Math.cos(a) * r * 1.6, z + Math.sin(a) * r * 1.6) > -25) return false; } return depthAt(x, z) < -25; };
  for (let t = 0; t < 600 && BERGS.length < 60; t++) {
    let x, z;
    if (t < 160 && BERGS.length < 14) { const I = ISL[0], a = rng() * 6.283, d = I.R * 1.05 + 400 + rng() * 4500; x = I.x + Math.cos(a) * d; z = I.z + Math.sin(a) * d; }
    else if (rng() < 0.65) { const I = ISL[Math.floor(rng() * ISL.length)], a = rng() * 6.283, d = I.R * (1.1 + rng() * 0.6) + rng() * 7000; x = I.x + Math.cos(a) * d; z = I.z + Math.sin(a) * d; }
    else { x = -32000 + rng() * 70000; z = -34000 + rng() * 64000; }
    const tab = rng() < 0.42, R = tab ? 70 + rng() * 170 : 25 + rng() * 65, H = tab ? 16 + rng() * 26 : 22 + rng() * 45;
    if (!ok(x, z, R)) continue;
    const sd = 900 + BERGS.length * 7, { g, r } = tab ? tabularGeo(rng, R, H, sd) : domeGeo(rng, R, H, sd);
    const m = new THREE.Mesh(g, mat); m.rotation.y = rng() * 6.283; m.castShadow = false; m.receiveShadow = false; world.add(m);
    BERGS.push({ x, z, r, R, H, mesh: m, ph: rng() * 6.283 });
  }
  // brash ice & bergy bits around the big bergs
  const bg = new THREE.IcosahedronGeometry(1, 1), BP = bg.attributes.position;
  for (let k = 0; k < BP.count; k++) BP.setXYZ(k, BP.getX(k) * (0.8 + Math.random() * 0.4), BP.getY(k) * (0.6 + Math.random() * 0.3), BP.getZ(k) * (0.8 + Math.random() * 0.4));
  bg.computeVertexNormals(); bg.deleteAttribute('uv');
  for (const b of BERGS) {
    const n = Math.round(12 + b.R / 6);
    for (let i = 0; i < n; i++) { const a = rng() * 6.283, d = b.R * (1.15 + rng() * rng() * 4); const x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; if (depthAt(x, z, true) < -3) iceBits.push({ x, z, s: 0.5 + Math.pow(rng(), 3) * 7, a: rng() * 6.283, ph: rng() * 6.283 }); }
  }
  iceSmall = new THREE.InstancedMesh(bg, patch(new THREE.MeshStandardMaterial({ color: 0xe6f1f7, roughness: 0.5, flatShading: true })), Math.max(1, iceBits.length));
  iceSmall.count = iceBits.length; iceSmall.frustumCulled = false; world.add(iceSmall);
}
const _m4 = new THREE.Matrix4(), _qq = new THREE.Quaternion(), _e = new THREE.Euler(), _s3 = new THREE.Vector3(), _p3 = new THREE.Vector3();
function updateIce(t, cx, cz) {
  for (const b of BERGS) { b.mesh.position.set(b.x - O.x, Math.sin(t * 0.08 + b.ph) * 0.25, b.z - O.z); }
  if (!iceSmall) return;
  iceBits.forEach((p, i) => {
    const lx = p.x - O.x, lz = p.z - O.z, near = Math.abs(lx - cx) < 1600 && Math.abs(lz - cz) < 1600;
    const h = near ? waveH(lx, lz) : 0, ti = near ? 0.25 * Math.sin(t * 0.7 + p.ph) : 0;
    _e.set(ti, p.a, ti * 0.7); _qq.setFromEuler(_e); _m4.compose(_p3.set(lx, h - p.s * 0.12, lz), _qq, _s3.set(p.s, p.s, p.s)); iceSmall.setMatrixAt(i, _m4);
  });
  iceSmall.instanceMatrix.needsUpdate = true;
}

// ---------- glow points (lighthouses, villages, nav lights)
const GLOW_V = `attribute vec3 color; attribute vec4 aP; uniform float uPx,uTime,uNight,uFogD; varying vec3 vC; varying float vA;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main(){ vec4 w=modelMatrix*vec4(position,1.0); vec2 cd=w.xz-cameraPosition.xz; w.y-=dot(cd,cd)*7.848e-8;
    vec4 mv=viewMatrix*w; gl_Position=projectionMatrix*mv; float d=length(mv.xyz);
    float on=1.0, nt=uNight; if(aP.y>1.5){ on=0.72+0.18*sin(uTime*aP.z+aP.w*40.0)+0.1*sin(uTime*aP.z*2.7+aP.w*17.0); nt=max(uNight,0.22); } else if(aP.y>0.5){ float f=fract(uTime/aP.z+aP.w); on=smoothstep(0.0,0.02,f)*(1.0-smoothstep(0.09,0.15,f))+0.04; }
    vA=on*nt*exp(-d*uFogD*0.45); vC=color;
    gl_PointSize=aP.x*uPx*clamp(220.0/d,0.25,2.5)+2.0;
    #include <logdepthbuf_vertex>
  }`;
const GLOW_F = `varying vec3 vC; varying float vA;
  #include <logdepthbuf_pars_fragment>
  void main(){
    #include <logdepthbuf_fragment>
    float r=length(gl_PointCoord-0.5)*2.0; float a=(exp(-r*r*14.0)*1.5+exp(-r*r*3.5)*0.35)*vA; if(a<0.004) discard;
    gl_FragColor=vec4(vC*a,1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
function glowMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTime: U.uTime, uNight: { value: 1 }, uFogD: U.uFogD }, vertexShader: GLOW_V, fragmentShader: GLOW_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
}
function glowPoints(list, mat) {
  const g = new THREE.BufferGeometry(), p = [], c = [], a = [];
  list.forEach(o => { p.push(o.x, o.y, o.z); c.push(...o.c); a.push(o.size, o.mode, o.per, o.ph); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(a, 4));
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; return pts;
}

// ---------- rain: streaks in a box that travels with the camera (each drop wraps round it), falling at ~6 m/s and
// carried by the wind; lit by the sky. Only drawn while it rains; uRain thins them out.
const RAIN = (() => {
  const N = LOWQ ? 1400 : 3000, BOX = 34, p = new Float32Array(N * 2 * 4);
  for (let i = 0; i < N; i++) { const x = Math.random(), y = Math.random(), z = Math.random(), r = Math.random(); for (let e = 0; e < 2; e++) p.set([x, y, z, e ? -r - 1 : r], (i * 2 + e) * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(p, 4));
  const u = { uOff: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3(0, -6, 0) }, uBox: { value: BOX }, uRain: U.uRain, uAmb: U.uAmb, uZen: U.uZen, uSunCol: U.uSunCol, uSunE: U.uSunE };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform vec3 uOff, uVel; uniform float uBox, uRain; attribute vec4 aP; varying float vA;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        float r=aP.w<0.0 ? -aP.w-1.0 : aP.w, tail=aP.w<0.0 ? 1.0 : 0.0;
        vec3 p=mod(aP.xyz*uBox+uOff-cameraPosition,uBox)-uBox*0.5; // wrapped round the camera
        float d=length(p); p+=cameraPosition-uVel*tail*0.045;   // the streak: where the drop was a moment ago
        vA=(r<uRain ? 1.0 : 0.0)*smoothstep(0.6,2.0,d)*(1.0-smoothstep(uBox*0.3,uBox*0.5,d));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `uniform vec3 uAmb, uZen, uSunCol; uniform float uSunE; varying float vA;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        if(vA<0.01) discard;
        gl_FragColor=vec4((uAmb*1.6+uZen*1.2+uSunCol*uSunE*0.03)*3.2,vA*0.3);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.LineSegments(g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 5; scene.add(mesh);
  return { mesh, u, N };
})();
function updateRain(dt, wx, wz) {
  const on = U.uRain.value > 0.02; RAIN.mesh.visible = on; if (!on) return;
  const v = RAIN.u.uVel.value.set(wx * 0.55, -6.2, wz * 0.55), o = RAIN.u.uOff.value, bx = RAIN.u.uBox.value, w = a => ((a % bx) + bx) % bx;
  o.addScaledVector(v, dt); o.set(w(o.x), w(o.y), w(o.z));
}
