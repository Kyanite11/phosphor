// ============================================================
// 3D Model source: bring your own mesh (.glb / .obj / .stl), lit with the same studio materials
// as 3D Object, turning with the timeline and (optionally) the cursor. Rasterised with a depth buffer.
// Parsers are written from scratch; Draco-compressed GLBs are not supported.
// ============================================================
const MODEL = { name: 'Torus knot (built in)', custom: false, version: 0, pos: null, nrm: null, idx: null };

// ---------- geometry helpers ----------
function computeNormals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; // area-weighted
    for (const k of [a, b, c]) { n[k] += nx; n[k + 1] += ny; n[k + 2] += nz; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}
// center on the bounding box and scale to a unit radius, so any model frames the same way
function normalizeMesh(m) {
  const p = m.pos; let x0 = 1e30, y0 = 1e30, z0 = 1e30, x1 = -1e30, y1 = -1e30, z1 = -1e30;
  for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2; let r = 1e-9;
  for (let i = 0; i < p.length; i += 3) { p[i] -= cx; p[i + 1] -= cy; p[i + 2] -= cz; r = Math.max(r, Math.hypot(p[i], p[i + 1], p[i + 2])); }
  for (let i = 0; i < p.length; i++) p[i] /= r;
  return m;
}
function torusKnotMesh(P = 2, Q = 3, seg = 260, ring = 28) {
  const pos = [], idx = [], R = 0.62, tube = 0.17;
  const at = (t) => { const r = R * (0.65 + 0.35 * Math.cos(Q * t)); return [r * Math.cos(P * t), r * Math.sin(P * t), 0.35 * R * Math.sin(Q * t)]; };
  for (let i = 0; i <= seg; i++) {
    const t = (i / seg) * Math.PI * 2, c = at(t), d = at(t + 0.001), T = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    const tl = Math.hypot(...T); T[0] /= tl; T[1] /= tl; T[2] /= tl;
    let Nn = [c[0] + d[0], c[1] + d[1], c[2] + d[2]]; let B = [T[1] * Nn[2] - T[2] * Nn[1], T[2] * Nn[0] - T[0] * Nn[2], T[0] * Nn[1] - T[1] * Nn[0]];
    const bl = Math.hypot(...B); B = B.map((v) => v / bl); Nn = [B[1] * T[2] - B[2] * T[1], B[2] * T[0] - B[0] * T[2], B[0] * T[1] - B[1] * T[0]];
    for (let j = 0; j <= ring; j++) { const a = (j / ring) * Math.PI * 2, ca = Math.cos(a) * tube, sa = Math.sin(a) * tube; pos.push(c[0] + Nn[0] * ca + B[0] * sa, c[1] + Nn[1] * ca + B[1] * sa, c[2] + Nn[2] * ca + B[2] * sa); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < ring; j++) { const a = i * (ring + 1) + j, b = a + ring + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const m = { pos: new Float32Array(pos), idx: new Uint32Array(idx) }; m.nrm = computeNormals(m.pos, m.idx);
  return normalizeMesh(m);
}

// ---------- parsers ----------
function parseOBJ(text) {
  const v = [], vn = [], pos = [], nrm = [], idx = []; let hasN = true; const cache = new Map();
  for (const line of text.split('\n')) {
    const t = line.trim().split(/\s+/);
    if (t[0] === 'v') v.push([+t[1], +t[2], +t[3]]);
    else if (t[0] === 'vn') vn.push([+t[1], +t[2], +t[3]]);
    else if (t[0] === 'f') {
      const ids = t.slice(1).filter(Boolean).map((s) => {
        const [a, , c] = s.split('/'); const vi = +a < 0 ? v.length + +a : +a - 1, ni = c ? (+c < 0 ? vn.length + +c : +c - 1) : -1;
        const key = vi + '/' + ni; if (cache.has(key)) return cache.get(key);
        const P = v[vi]; if (!P) return -1; pos.push(P[0], P[1], P[2]);
        if (ni >= 0 && vn[ni]) nrm.push(vn[ni][0], vn[ni][1], vn[ni][2]); else { hasN = false; nrm.push(0, 0, 0); }
        const id = pos.length / 3 - 1; cache.set(key, id); return id;
      });
      for (let k = 1; k + 1 < ids.length; k++) if (ids[0] >= 0 && ids[k] >= 0 && ids[k + 1] >= 0) idx.push(ids[0], ids[k], ids[k + 1]);
    }
  }
  if (!idx.length) throw new Error('No faces found in this OBJ');
  const m = { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
  m.nrm = hasN ? new Float32Array(nrm) : computeNormals(m.pos, m.idx);
  return m;
}
function parseSTL(buf) {
  const head = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(512, buf.byteLength)));
  const dv = new DataView(buf); const nTri = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0;
  const pos = [], nrm = [];
  if (/^\s*solid/.test(head) && 84 + nTri * 50 !== buf.byteLength) {
    const text = new TextDecoder().decode(buf); let n = [0, 0, 1];
    for (const line of text.split('\n')) { const t = line.trim().split(/\s+/); if (t[0] === 'facet') n = [+t[2], +t[3], +t[4]]; else if (t[0] === 'vertex') { pos.push(+t[1], +t[2], +t[3]); nrm.push(...n); } }
  } else {
    for (let i = 0; i < nTri; i++) {
      const o = 84 + i * 50, n = [dv.getFloat32(o, true), dv.getFloat32(o + 4, true), dv.getFloat32(o + 8, true)];
      for (let k = 0; k < 3; k++) { pos.push(dv.getFloat32(o + 12 + k * 12, true), dv.getFloat32(o + 16 + k * 12, true), dv.getFloat32(o + 20 + k * 12, true)); nrm.push(...n); }
    }
  }
  if (!pos.length) throw new Error('No triangles found in this STL');
  const idx = new Uint32Array(pos.length / 3).map((_, i) => i);
  const m = { pos: new Float32Array(pos), idx };
  // many STLs carry zero normals: rebuild flat ones
  m.nrm = nrm.every((x) => x === 0) ? computeNormals(m.pos, m.idx) : new Float32Array(nrm);
  return m;
}
function parseGLB(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('Not a GLB file');
  let off = 12, json = null, bin = null;
  while (off < buf.byteLength) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len)));
    else if (type === 0x004e4942) bin = new Uint8Array(buf, off + 8, len);
    off += 8 + len;
  }
  if (!json || !bin) throw new Error('This GLB has no embedded geometry');
  if ((json.extensionsUsed || []).includes('KHR_draco_mesh_compression') || (json.extensionsUsed || []).includes('EXT_meshopt_compression')) throw new Error('Compressed GLBs are not supported yet. Export without Draco/Meshopt compression.');
  const read = (ai) => {
    const a = json.accessors[ai], bv = json.bufferViews[a.bufferView ?? 0], comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const C = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array, 5122: Int16Array, 5120: Int8Array }[a.componentType];
    const start = bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || comps * C.BYTES_PER_ELEMENT;
    const out = new Float64Array(a.count * comps), d = new DataView(bin.buffer);
    const get = { 5126: (o) => d.getFloat32(o, true), 5125: (o) => d.getUint32(o, true), 5123: (o) => d.getUint16(o, true), 5121: (o) => d.getUint8(o), 5122: (o) => d.getInt16(o, true), 5120: (o) => d.getInt8(o) }[a.componentType];
    for (let i = 0; i < a.count; i++) for (let k = 0; k < comps; k++) out[i * comps + k] = get(start + i * stride + k * C.BYTES_PER_ELEMENT);
    return out;
  };
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const trs = (n) => {
    if (n.matrix) return n.matrix.slice();
    const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * sx, (2 * (x * y + z * w)) * sx, (2 * (x * z - y * w)) * sx, 0, (2 * (x * y - z * w)) * sy, (1 - 2 * (x * x + z * z)) * sy, (2 * (y * z + x * w)) * sy, 0, (2 * (x * z + y * w)) * sz, (2 * (y * z - x * w)) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
  };
  const pos = [], nrm = [], idx = [];
  const visit = (ni, parent) => {
    const node = json.nodes[ni], M = mul(parent, trs(node));
    if (node.mesh != null) for (const prim of json.meshes[node.mesh].primitives) {
      if (prim.mode != null && prim.mode !== 4) continue;
      const P = read(prim.attributes.POSITION), N = prim.attributes.NORMAL != null ? read(prim.attributes.NORMAL) : null, base = pos.length / 3, n = P.length / 3;
      for (let i = 0; i < n; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        pos.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]);
        if (N) { const a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2]; const nx = M[0] * a + M[4] * b + M[8] * c, ny = M[1] * a + M[5] * b + M[9] * c, nz = M[2] * a + M[6] * b + M[10] * c, l = Math.hypot(nx, ny, nz) || 1; nrm.push(nx / l, ny / l, nz / l); } else nrm.push(0, 0, 0);
      }
      const I = prim.indices != null ? read(prim.indices) : Array.from({ length: n }, (_, i) => i);
      for (let i = 0; i < I.length; i++) idx.push(base + I[i]);
      // primitives without normals get their own (others in the file may have them)
      if (!N) { const pn = computeNormals(new Float32Array(pos.slice(base * 3)), Uint32Array.from(I)); for (let i = 0; i < pn.length; i++) nrm[base * 3 + i] = pn[i]; }
    }
    for (const c of node.children || []) visit(c, M);
  };
  const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const roots = json.scenes?.[json.scene || 0]?.nodes || json.nodes.map((_, i) => i);
  roots.forEach((r) => visit(r, I4));
  if (!idx.length) throw new Error('No triangle meshes found in this GLB');
  const m = { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
  m.nrm = nrm.every((v) => v === 0) ? computeNormals(m.pos, m.idx) : new Float32Array(nrm);
  return m;
}
async function parseModelFile(file) {
  const name = file.name || 'model', ext = (name.split('.').pop() || '').toLowerCase(), buf = await file.arrayBuffer();
  let m;
  if (ext === 'glb') m = parseGLB(buf);
  else if (ext === 'obj') m = parseOBJ(new TextDecoder().decode(buf));
  else if (ext === 'stl') m = parseSTL(buf);
  else throw new Error('Use a .glb, .obj or .stl file');
  if (m.pos.length / 3 > 2e6) throw new Error('That model is over 2 million vertices. Decimate it first.');
  return normalizeMesh(m);
}
function setModel(m, name, custom = true) { Object.assign(MODEL, { pos: m.pos, nrm: m.nrm, idx: m.idx, name, custom, version: MODEL.version + 1 }); }
// pack / unpack for project files and web embeds (base64 of [nv, ni, pos, nrm, idx])
function packModel() {
  const nv = MODEL.pos.length / 3, ni = MODEL.idx.length, buf = new ArrayBuffer(8 + nv * 24 + ni * 4), dv = new DataView(buf);
  dv.setUint32(0, nv, true); dv.setUint32(4, ni, true);
  new Float32Array(buf, 8, nv * 3).set(MODEL.pos); new Float32Array(buf, 8 + nv * 12, nv * 3).set(MODEL.nrm); new Uint32Array(buf, 8 + nv * 24, ni).set(MODEL.idx);
  let s = ''; const u8 = new Uint8Array(buf); for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return { name: MODEL.name, data: btoa(s) };
}
function unpackModel(o) {
  const bin = atob(o.data), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const dv = new DataView(u8.buffer), nv = dv.getUint32(0, true), ni = dv.getUint32(4, true);
  setModel({ pos: new Float32Array(u8.buffer.slice(8, 8 + nv * 12)), nrm: new Float32Array(u8.buffer.slice(8 + nv * 12, 8 + nv * 24)), idx: new Uint32Array(u8.buffer.slice(8 + nv * 24, 8 + nv * 24 + ni * 4)) }, o.name, true);
}

// ---------- rendering ----------
const VERT_MODEL = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN;
uniform mat3 uR; uniform float uS; uniform vec2 uF; out vec3 vN, vP, vObj;
void main(){
  vec3 p = uR * aP * uS; vObj = aP; vN = uR * aN; vP = p;
  vec3 e = p - vec3(0., 0., 3.2);                                   // camera at z = 3.2 looking down -z (like 3D Object)
  gl_Position = vec4(e.x * uF.x, e.y * uF.y, (-e.z) * 0.2 - 0.6, -e.z);
}`;
const FRAG_MODEL = `#version 300 es
precision highp float;
in vec3 vN, vP, vObj; out vec4 outColor;
uniform int u_mat; uniform float u_light, u_height, u_ambient, u_gloss, u_rim, uPhase; uniform vec3 u_obj, u_bg, u_bg2, uLamp;
uniform int u_lamp, u_flat;
#define TAU 6.28318530718
vec3 hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1., 2./3., 1./3.))*6. - 3.); return c.z*mix(vec3(1.), clamp(p-1., 0., 1.), c.y); }
float h31(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y), mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm3(vec3 p){ float s = 0., a = 0.5; for (int i = 0; i < 4; i++){ s += a*vnoise(p); p *= 2.03; a *= 0.5; } return s; }
vec3 studioEnv(vec3 r, vec3 l){
  vec3 c = mix(vec3(0.035), vec3(0.42), smoothstep(-0.55, 0.25, r.y));
  c += vec3(0.55) * exp(-pow((r.y - 0.05) * 5., 2.));
  c = mix(c, vec3(0.62), smoothstep(0.3, 1., r.y));
  c += vec3(1.25) * smoothstep(0.7, 0.92, dot(r, l));
  c += vec3(0.9) * smoothstep(0.93, 0.995, dot(r, normalize(vec3(-l.x, 0.15, -l.z + 0.2))));
  return c * mix(vec3(1.), u_bg2 * 2.2 + 0.55, 0.18);
}
void main(){
  vec3 n = normalize(u_flat == 1 ? cross(dFdx(vP), dFdy(vP)) : vN); vec3 rd = normalize(vP - vec3(0., 0., 3.2));
  if (dot(n, rd) > 0.) n = -n;                                          // double-sided
  float la = radians(u_light), lh = radians(u_height);
  vec3 l = normalize(vec3(cos(la)*cos(lh), sin(lh), sin(la)*cos(lh)));
  if (u_lamp == 1 && uLamp.z > 0.01) l = normalize(mix(l, normalize(vec3(uLamp.x*1.6, -uLamp.y*1.6, 1.1)), clamp(uLamp.z, 0., 1.)));
  if (u_mat == 3) { float a = uPhase*TAU; vec3 q = vObj*3. + vec3(cos(a), sin(a), 0.)*0.5; vec2 e = vec2(0.03, 0.);
    n = normalize(n + 0.5*vec3(fbm3(q+e.xyy)-fbm3(q-e.xyy), fbm3(q+e.yxy)-fbm3(q-e.yxy), fbm3(q+e.yyx)-fbm3(q-e.yyx))/0.06*0.12); }
  float dif = max(dot(n, l), 0.), ndv = max(dot(n, -rd), 0.), fr = pow(1. - ndv, 5.);
  float spec = pow(max(dot(reflect(-l, n), -rd), 0.), 6. + u_gloss*90.)*u_gloss*1.4, rim = pow(1. - ndv, 3.)*u_rim;
  vec3 R = reflect(rd, n), col;
  if (u_mat == 0) col = u_obj*(u_ambient + dif*(1. - u_ambient)) + vec3(spec) + u_obj*rim;
  else if (u_mat == 1 || u_mat == 3) col = studioEnv(R, l)*mix(u_obj, vec3(1.), fr) + u_obj*dif*0.08 + vec3(spec)*0.6;
  else if (u_mat == 2) col = studioEnv(R, l)*mix(vec3(0.9), vec3(1.), fr)*mix(vec3(1.), u_obj, 0.25) + vec3(spec)*0.5;
  else if (u_mat == 4) { vec3 T = refract(rd, n, 0.68); col = mix(studioEnv(T, l)*u_obj*0.85, studioEnv(R, l), 0.04 + 0.96*fr) + vec3(spec)*1.2 + u_obj*rim*0.5; }
  else if (u_mat == 5) { float wrap = clamp((dot(n, l) + 0.6)/1.6, 0., 1.); float v = fbm3(vObj*3.5);
    vec3 base = mix(u_obj*0.55, u_obj*1.25, smoothstep(0.3, 0.7, v)); col = base*(0.18 + 0.82*wrap) + u_obj*u_obj*(1. - ndv)*0.45 + vec3(spec)*0.5; }
  else if (u_mat == 6) { vec3 film = hsv2rgb(vec3(fract(ndv*1.4 + vObj.y*0.25 + uPhase), 0.65, 1.)); col = studioEnv(R, l)*film*0.85 + film*dif*0.15 + vec3(spec)*0.7; }
  else { float wrap = clamp((dot(n, l) + 0.35)/1.35, 0., 1.); col = u_obj*(0.12 + 0.88*wrap); }
  outColor = vec4(clamp(col, 0., 1.), 1.);
}`;
const FRAG_MODEL_BG = frag(GEN_CENTER + `uniform vec3 u_bg, u_bg2; void main(){ float g = length(P()); outColor = vec4(mix(u_bg2, u_bg, smoothstep(0., 0.75, g)), 1.); }`);
const MODEL_GPU = new WeakMap();
function modelBuffers(G) {
  const gl = G.gl; let b = MODEL_GPU.get(G);
  if (!MODEL.pos) setModel(torusKnotMesh(), 'Torus knot (built in)', false);
  if (b && b.version === MODEL.version) return b;
  if (b) { gl.deleteBuffer(b.vp); gl.deleteBuffer(b.vn); gl.deleteBuffer(b.ib); gl.deleteVertexArray(b.vao); }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const mk = (data, loc) => { const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0); return buf; };
  const vp = mk(MODEL.pos, 0), vn = mk(MODEL.nrm, 1);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, MODEL.idx, gl.STATIC_DRAW);
  gl.bindVertexArray(G.vao);
  b = { vao, vp, vn, ib, count: MODEL.idx.length, version: MODEL.version }; MODEL_GPU.set(G, b);
  return b;
}
// a colour target with a depth buffer, per GL context and size
const MODEL_FBO = new WeakMap();
function modelTarget(G, w, h) {
  const gl = G.gl; let t = MODEL_FBO.get(G);
  if (t && t.w === w && t.h === h) return t;
  if (t) { G.destroy(t); gl.deleteRenderbuffer(t.depth); }
  t = G.target(w, h, {}); t.depth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, t.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.depth); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  MODEL_FBO.set(G, t); return t;
}
const rotM3 = (ax, ay) => { const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay); return [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]; }; // Rx(ax)·Ry(ay), column-major

defGen({
  id: 'model', name: '3D Model', icon: 'cube', desc: 'Your own 3D model (.glb, .obj or .stl) with studio materials. Drop a file anywhere, or use the built-in knot.',
  params: [
    { k: 'mat', l: 'Material', t: 'select', def: 'metal', opts: [['studio', 'Studio'], ['metal', 'Metal'], ['chrome', 'Chrome'], ['liquid', 'Liquid metal'], ['glass', 'Glass'], ['jade', 'Jade'], ['iridescent', 'Iridescent'], ['clay', 'Clay']] },
    { k: 'obj', l: 'Color', t: 'color', def: '#f0b03f' },
    { k: 'size', l: 'Size', t: 'range', min: 0.3, max: 2, step: 0.01, def: 1.1 },
    { k: 'spinY', l: 'Spin', t: 'range', min: -6, max: 6, step: 1, def: 1, unit: '×', tip: 'Full turns per loop. Integers loop perfectly.' },
    { k: 'tilt', l: 'Tilt', t: 'range', min: -90, max: 90, step: 1, def: 15, unit: '°' },
    { k: 'yaw', l: 'Turn', t: 'range', min: -180, max: 180, step: 1, def: 0, unit: '°' },
    { k: 'follow', l: 'Follow cursor', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4 },
    { k: 'lamp', l: 'Cursor light', t: 'bool', def: false },
    { k: 'flat', l: 'Faceted', t: 'bool', def: false, tip: 'Flat-shaded faces, for a low-poly look.' },
    { k: 'light', l: 'Light angle', t: 'range', min: 0, max: 360, step: 1, def: 128, unit: '°' },
    { k: 'height', l: 'Light height', t: 'range', min: -60, max: 85, step: 1, def: 32, unit: '°' },
    { k: 'ambient', l: 'Ambient', t: 'range', min: 0, max: 1, step: 0.01, def: 0.1 },
    { k: 'gloss', l: 'Gloss', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
    { k: 'rim', l: 'Rim light', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.35 },
    { k: 'bg', l: 'Background', t: 'color', def: '#05070b' },
    { k: 'bg2', l: 'Glow', t: 'color', def: '#1b2333' },
  ],
  run(ctx, p) {
    const G = ctx.G, gl = G.gl, { w, h } = ctx;
    const t = modelTarget(G, w, h), mb = modelBuffers(G);
    G.draw(G.program('model:bg', FRAG_MODEL_BG), { ...ctx.common, u_bg: hex01(p.bg), u_bg2: hex01(p.bg2) }, t);
    const live = ctx.ns === 'main';
    const lx = live ? IX.mouseX * p.follow : 0, ly = live ? IX.mouseY * p.follow : 0;
    const R = rotM3(radians(p.tilt) - ly * 0.5, ctx.phase * TAU * p.spinY + radians(p.yaw) - lx * 0.7);
    const prog = G.program('model:draw', FRAG_MODEL, VERT_MODEL);
    // same lens as the 3D Object ray-marcher: focal 1.25 over half of the shorter side
    const m = Math.min(w, h);
    G.bind(prog, { uR: R, uS: p.size, uF: [2.5 * m / w, 2.5 * m / h], uPhase: ctx.phase, u_mat: optIndex(GENS.model.paramMap.mat, p.mat), u_light: p.light, u_height: p.height, u_ambient: p.ambient, u_gloss: p.gloss, u_rim: p.rim, u_obj: hex01(p.obj), u_bg: hex01(p.bg), u_bg2: hex01(p.bg2), u_lamp: p.lamp ? 1 : 0, u_flat: p.flat ? 1 : 0, uLamp: p.lamp && live ? [IX.mouseX, IX.mouseY, IX.hover] : [0, 0, 0] }, t, mb.vao);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (prog.prog) gl.drawElements(gl.TRIANGLES, mb.count, gl.UNSIGNED_INT, 0);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(G.vao);
    return ctx.copy(t);
  },
});
const radians = (d) => (d * Math.PI) / 180;
