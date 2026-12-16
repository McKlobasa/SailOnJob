// ---------- wake ribbon
const WAKE_N = 160;
const wake = { pts: [], geo: new THREE.BufferGeometry() };
{
  const pos = new Float32Array(WAKE_N * 2 * 3), at = new Float32Array(WAKE_N * 2 * 3), idx = [];
  for (let i = 0; i < WAKE_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  wake.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); wake.geo.setAttribute('aW', new THREE.BufferAttribute(at, 3)); wake.geo.setIndex(idx);
  wake.mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: Object.assign({ uNorm: { value: null } }, U),
    vertexShader: `attribute vec3 aW; varying vec3 vA; varying vec2 vXZ;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){ vA=aW; vXZ=position.xz; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `uniform sampler2D uNorm; uniform vec3 uAmb,uSunCol,uSun; uniform float uSunE; varying vec3 vA; varying vec2 vXZ;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        float age=vA.x, s=vA.y, str=vA.z;
        float n=texture2D(uNorm,vXZ/3.0).z*0.6+texture2D(uNorm,vXZ/1.3).z*0.4;
        float edge=smoothstep(1.0,0.55,abs(s));
        float core=smoothstep(0.5,0.0,abs(s))*0.6;
        float a=(edge*0.55+core)*pow(1.0-age,1.6)*smoothstep(0.3+age*0.4,0.8,n+0.25)*str;
        vec3 l=uAmb*0.9+uSunCol*uSunE*max(uSun.y,0.0)*0.25;
        gl_FragColor=vec4(l,clamp(a,0.0,0.85));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  wake.mesh = new THREE.Mesh(wake.geo, wake.mat); wake.mesh.frustumCulled = false; wake.mesh.renderOrder = 2; scene.add(wake.mesh);
}
function updateWake(b, simT, lx, lz) {
  // b: boat state (abs coords), lx/lz: local position of stern
  const P = wake.pts, last = P[P.length - 1];
  if (!last || Math.hypot(last.x - lx, last.z - lz) > 2.2 * BT.wakeW) { P.push({ x: lx, z: lz, t: simT, s: Math.min(1, Math.max(0, b.u - 0.3) / 3), h: b.heading }); if (P.length > WAKE_N) P.shift(); }
  const pos = wake.geo.attributes.position.array, aw = wake.geo.attributes.aW.array;
  const n = P.length;
  for (let i = 0; i < WAKE_N; i++) {
    const p = P[Math.max(0, n - 1 - i)] || { x: lx, z: lz, t: simT, s: 0, h: b.heading };
    const q = i === 0 ? { x: lx, z: lz, t: simT, s: p.s, h: b.heading } : p;
    const age = Math.min(1, (simT - q.t) / 110), w = (0.9 + Math.sqrt(Math.max(0, simT - q.t)) * 0.9) * BT.wakeW;
    const a = q.h * D2R, rx = Math.cos(a), rz = Math.sin(a);
    for (let s = 0; s < 2; s++) {
      const sg = s ? 1 : -1, x = q.x + rx * w * sg, z = q.z + rz * w * sg, k = (i * 2 + s) * 3;
      pos[k] = x; pos[k + 1] = waveH(x, z) + 0.04; pos[k + 2] = z;
      aw[k] = age; aw[k + 1] = sg; aw[k + 2] = i >= n ? 0 : q.s;
    }
  }
  wake.geo.attributes.position.needsUpdate = true; wake.geo.attributes.aW.needsUpdate = true;
}
function shiftWake(dx, dz) { for (const p of wake.pts) { p.x -= dx; p.z -= dz; } }
