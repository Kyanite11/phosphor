// ============================================================
// Thin WebGL2 layer: programs, textures, render targets, pool
// ============================================================

const VERT = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.,1.); }`;

// A program that is still compiling. Drawing with it does nothing; the frame it was part of is thrown away (Engine.render).
const PENDING = Object.freeze({ prog: null, uniforms: Object.freeze({}), key: '(pending)', ready: false });

// Windows browsers (Chrome, Edge, Firefox) run WebGL through ANGLE on Direct3D and compile every shader with
// Microsoft's FXC compiler, which fully unrolls any loop whose bound is a constant and inlines every call inside it.
// A `for(i<8){ if(i>=oct) break; … }` around noise became tens of thousands of instructions and took seconds to compile
// (measured 2026-11-12: 7.4 s for one program on an RTX 4090). Mac, iPhone and Android drivers don't do this.
// Fix, applied only where FXC is the compiler: every loop bound gets `+ uZero_`, a uniform that is never set and so
// is always 0. The maths is unchanged, but FXC can no longer unroll it. PH_FXC also switches gnoise to its looped form.
function fxcSafe(src) {
  if (!/^\s*#version 300 es/.test(src)) return src;
  let s = src.replace(/(#version 300 es[^\n]*\n)/, '$1#define PH_FXC 1\nuniform highp int uZero_;\n');
  s = s.replace(/for\s*\(\s*int\s+(\w+)\s*=\s*([^;]+);\s*\1\s*(<=?)\s*([^;&|<>=!?]+);/g, (m, v, a, op, b) => `for(int ${v}=${a};${v}${op}(${b})+uZero_;`);
  s = s.replace(/for\s*\(\s*float\s+(\w+)\s*=\s*([^;]+);\s*\1\s*(<=?)\s*([^;&|<>=!?]+);/g, (m, v, a, op, b) => `for(float ${v}=${a};${v}${op}(${b})+float(uZero_);`);
  return s;
}

class GLContext {
  // o.preserve: keep the drawing buffer between frames (the editor reads pixels back from its canvas; embeds don't)
  constructor(canvas, o = {}) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: o.preserve !== false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    this.gl = gl;
    this.canvas = canvas;
    this.programs = new Map();
    this.pool = [];
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.floatOK = !!gl.getExtension('EXT_color_buffer_float');
    this.hdr = this.floatOK;                 // pooled render targets are half-float when the GPU can render to them
    gl.getExtension('OES_texture_float_linear');
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'WebGL2';
    // Direct3D (ANGLE on Windows) compiles with FXC: see fxcSafe. Vulkan/OpenGL backends on Windows don't.
    const r = this.renderer + ' ' + (gl.getParameter(gl.RENDERER) || '');
    this.fxc = /Direct3D|D3D1\d/i.test(r) || (/Windows/i.test(navigator.userAgent) && !/Vulkan|OpenGL/i.test(r));
    // Compile in the background where the browser can. With `async` on (the live view, thumbnails, web embeds), a
    // program that hasn't finished compiling comes back PENDING instead of making the whole page wait for it;
    // `waiting` collects those so the caller knows when to try again. Exports and other one-off reads leave
    // `async` off and wait for the compiler as before.
    this.par = gl.getExtension('KHR_parallel_shader_compile');
    this.async = false;
    this.pending = false;
    this.waiting = [];
  }

  program(key, frag, vert = VERT) {
    let p = this.programs.get(key);
    if (p && p.ready) return p;
    if (!p) { p = this.compile(key, frag, vert, this.fxc); this.programs.set(key, p); }
    for (;;) {
      if (this.async && !this.done(p)) { this.pending = true; if (!this.waiting.includes(p)) this.waiting.push(p); return PENDING; }
      const r = this.finish(p);
      if (r) return r;   // null: the Windows rewrite didn't compile here, so p was restarted as written
    }
  }
  // Start compiling and linking without asking for the result (asking makes the page wait for the compiler).
  compile(key, frag, vert, fxc) {
    const gl = this.gl;
    const f = fxc ? fxcSafe(frag) : frag, v = fxc ? fxcSafe(vert) : vert;
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram(), vs = mk(gl.VERTEX_SHADER, v), fs = mk(gl.FRAGMENT_SHADER, f);
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    return { key, prog, vs, fs, src: [f, v], orig: [frag, vert], uniforms: {}, ready: false, err: null };
  }
  // Has this program finished compiling? Never waits.
  done(p) {
    if (p.ready || p.err || !this.par) return true;
    return !!this.gl.getProgramParameter(p.prog, this.par.COMPLETION_STATUS_KHR);
  }
  // Are all of these programs ready to use? (polls; finishes the ones that are done)
  allDone(list) { return !list || list.every((p) => this.done(p)); }
  // Collect a compiled program: check it, read its uniforms. Waits for the compiler if it isn't done yet.
  finish(p) {
    if (p.ready) return p;
    if (p.err) throw p.err;
    const gl = this.gl;
    if (!gl.getProgramParameter(p.prog, gl.LINK_STATUS)) {
      const vsOK = gl.getShaderParameter(p.vs, gl.COMPILE_STATUS), fsOK = gl.getShaderParameter(p.fs, gl.COMPILE_STATUS);
      const log = (!fsOK && gl.getShaderInfoLog(p.fs)) || (!vsOK && gl.getShaderInfoLog(p.vs)) || gl.getProgramInfoLog(p.prog);
      if (p.src[0] !== p.orig[0] || p.src[1] !== p.orig[1]) {
        console.warn(`Phosphor: "${p.key}" compiled as written (${log})`);
        gl.deleteProgram(p.prog); gl.deleteShader(p.vs); gl.deleteShader(p.fs);
        Object.assign(p, this.compile(p.key, p.orig[0], p.orig[1], false));
        return null;
      }
      if (!fsOK || !vsOK) {
        const src = !fsOK ? p.src[0] : p.src[1];
        const lines = src.split('\n').map((l, i) => `${String(i + 1).padStart(4)}: ${l}`).join('\n');
        console.error(`[shader ${p.key}]\n${log}\n${lines}`);
        p.err = new Error(`Shader "${p.key}" failed: ${log}`);
      } else p.err = new Error(`Link "${p.key}": ${log}`);
      throw p.err;
    }
    gl.deleteShader(p.vs); gl.deleteShader(p.fs); p.vs = p.fs = null;
    const uniforms = {};
    const n = gl.getProgramParameter(p.prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p.prog, i);
      const name = info.name.replace(/\[0\]$/, '');
      uniforms[name] = { loc: gl.getUniformLocation(p.prog, info.name), type: info.type, size: info.size };
    }
    p.uniforms = uniforms; p.ready = true; p.src = p.orig = null;
    return p;
  }

  texture(w, h, opts = {}) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    // 32-bit float textures are sampled nearest (linear filtering of RGBA32F is an optional extension)
    const f = opts.filter === 'nearest' || opts.float === 32 ? gl.NEAREST : gl.LINEAR;
    const wr = opts.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    if (opts.float === 32) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
    else if (opts.float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, opts.data || null);
    t.w = w; t.h = h;
    return t;
  }

  // Upload an image/video/canvas into a texture (flipped so uv(0,0) = bottom-left).
  uploadSource(tex, src) {
    const gl = this.gl;
    // WebGL ignores UNPACK_FLIP_Y for ImageBitmap, so route bitmaps through a canvas
    if (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap) {
      const c = (this._bmpCanvas ||= document.createElement('canvas'));
      if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height; }
      const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0);
      src = c;
    }
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    tex.w = src.videoWidth || src.naturalWidth || src.width;
    tex.h = src.videoHeight || src.naturalHeight || src.height;
  }

  // Raw RGBA bytes, bottom-up rows (GL order).
  uploadBytes(tex, w, h, data) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    tex.w = w; tex.h = h;
  }

  target(w, h, opts) {
    const gl = this.gl;
    const tex = this.texture(w, h, opts);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fbo, w, h, filter: opts?.filter || 'linear', float: !!opts?.float };
  }

  blank() {
    if (!this._blank) { const gl = this.gl; this._blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this._blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
    return this._blank;
  }

  // Pooled temporaries -------------------------------------------------
  acquire(w, h, filter = 'linear') {
    const i = this.pool.findIndex((t) => t.w === w && t.h === h && t.filter === filter);
    if (i >= 0) return this.pool.splice(i, 1)[0];
    return this.target(w, h, { filter, float: this.hdr });
  }
  release(t) { if (t && t.fbo) { this.pool.push(t); if (this.pool.length > 48) this.destroy(this.pool.shift()); } }
  destroy(t) { if (!t) return; this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fbo); }
  trimPool() { this.pool.forEach((t) => this.destroy(t)); this.pool = []; }

  // Run a full-screen pass. target = null renders to the canvas.
  draw(p, uniforms, target) {
    if (!p.prog) return;   // still compiling
    this.bind(p, uniforms, target, this.vao);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }
  // Draw `count` points whose vertex shader positions them from gl_VertexID (no attributes needed).
  points(p, uniforms, target, count, blend = 'premul') {
    if (!p.prog) return;   // still compiling
    const gl = this.gl;
    this.vao0 ||= gl.createVertexArray();
    this.bind(p, uniforms, target, this.vao0);
    if (blend) { gl.enable(gl.BLEND); if (blend === 'add') gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    gl.drawArrays(gl.POINTS, 0, count);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);
  }
  bind(p, uniforms, target, vao) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    const w = target ? target.w : gl.drawingBufferWidth, h = target ? target.h : gl.drawingBufferHeight;
    gl.viewport(0, 0, w, h);
    gl.useProgram(p.prog);
    gl.bindVertexArray(vao);
    let unit = 0;
    const U = p.uniforms;
    if (U.uRes) gl.uniform2f(U.uRes.loc, w, h);
    for (const name in uniforms) {
      const u = U[name];
      if (!u) continue;
      let v = uniforms[name];
      switch (u.type) {
        case gl.SAMPLER_2D: {
          const tex = v && v.tex ? v.tex : v;
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, tex || null);
          gl.uniform1i(u.loc, unit++);
          break;
        }
        case gl.FLOAT: u.size > 1 ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, +v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
        case gl.INT: case gl.BOOL: u.size > 1 ? gl.uniform1iv(u.loc, v) : gl.uniform1i(u.loc, typeof v === 'boolean' ? +v : Math.round(v)); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, v); break;
      }
    }
    // Samplers this pass didn't set would read unit 0, which may hold the very texture being drawn into
    // (a feedback loop: WebGL drops the draw). Point them at a 1×1 blank instead.
    for (const name in U) {
      const u = U[name];
      if (u.type !== gl.SAMPLER_2D || (uniforms[name] && (uniforms[name].tex || uniforms[name] instanceof WebGLTexture))) continue;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, this.blank());
      gl.uniform1i(u.loc, unit++);
    }
  }

  read(target, x = 0, y = 0, w = target.w, h = target.h) {
    const gl = this.gl;
    const out = new Uint8Array(w * h * 4);
    // float targets go through one dithered 8-bit copy first (readPixels can't return bytes from them)
    let tmp = null;
    if (target.float) {
      tmp = this._read8 && this._read8.w === target.w && this._read8.h === target.h ? this._read8 : (this._read8 && this.destroy(this._read8), (this._read8 = this.target(target.w, target.h, {})));
      this.draw(this.program('__out', FRAG_OUT), { uSrc: target.tex }, tmp);
      target = tmp;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return out;
  }
}

// Flip GL bottom-up rows to top-down (or back). Returns a new array.
function flipRows(src, w, h) {
  const out = new Uint8ClampedArray(src.length), row = w * 4;
  for (let y = 0; y < h; y++) out.set(src.subarray((h - 1 - y) * row, (h - y) * row), y * row);
  return out;
}
