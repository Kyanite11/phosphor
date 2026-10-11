// any JavaScript error while the app starts or runs is recorded too (a startup crash must never pass)
window.__jsErrs = [];
window.addEventListener('error', (e) => { if (window.__jsErrs.length < 10) window.__jsErrs.push(String(e.message || e).slice(0, 200)); });
window.addEventListener('unhandledrejection', (e) => { if (window.__jsErrs.length < 10) window.__jsErrs.push('promise: ' + String(e.reason && e.reason.message || e.reason).slice(0, 200)); });
window.__glErrs = [];
const proto = WebGL2RenderingContext.prototype, da = proto.drawArrays, ge = proto.getError;
proto.drawArrays = function (...a) {
  const gl = this, r = da.apply(gl, a), e = ge.call(gl);
  if (e && window.__glErrs.length < 3) {
    const prog = gl.getParameter(gl.CURRENT_PROGRAM), n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS), fb = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    const att = fb ? gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME) : null;
    const samplers = []; const act = gl.getParameter(gl.ACTIVE_TEXTURE);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(prog, i); if (u.type !== gl.SAMPLER_2D) continue; const unit = gl.getUniform(prog, gl.getUniformLocation(prog, u.name)); gl.activeTexture(gl.TEXTURE0 + unit); const t = gl.getParameter(gl.TEXTURE_BINDING_2D); samplers.push(u.name + '@' + unit + (t && t === att ? ' FEEDBACK' : t ? '' : ' (none)')); }
    gl.activeTexture(act);
    window.__glErrs.push({ err: e, samplers, fsHead: (gl.getShaderSource(gl.getAttachedShaders(prog)[1]) || '').split('\n').filter((l) => /uniform/.test(l)).slice(-4).join(' / ').slice(0, 300) });
  }
  return r;
};
