/* Prestige Park Street case study: interactions.
   Each effect is a dependency-free port of a component from React Bits (reactbits.dev),
   21st.dev or Uiverse (uiverse.io), rewritten in plain JavaScript for a static site.
   React Bits components: MIT + Commons Clause, © David Haz. */

(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* Spring integrator, as used inside React Bits TiltedCard */
  const step = (state, key, target, omega, zeta, dt) => {
    const vk = 'v' + key;
    const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      state[vk] += (omega * omega * (target - state[key]) - 2 * zeta * omega * state[vk]) * h;
      state[key] += state[vk] * h;
    }
    const settled = Math.abs(target - state[key]) < 0.001 && Math.abs(state[vk]) < 0.01;
    if (settled) { state[key] = target; state[vk] = 0; }
    return !settled;
  };

  /* ------------------------------------------------------------------
     1. Grainient (React Bits Backgrounds/Grainient): WebGL2 grainy
        gradient that drifts slowly and stirs under the cursor.
     ------------------------------------------------------------------ */
  function grainient(container, opts) {
    const o = Object.assign({ colors: ['#101413', '#18241c', '#203025', '#41462b', '#7d6c3f'], angle: 55, bands: 1, speed: 0.8, flow: 0.8, scale: 1, softness: 1, silk: 0.35, grain: 0.07, grainSize: 1.2, contrast: 1, saturation: 1, stir: 1 }, opts);
    const canvas = document.createElement('canvas');
    container.appendChild(canvas);
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
    if (!gl) { canvas.remove(); return; }

    const VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
    const FIELD = `#version 300 es
precision highp float;
precision highp int;
uniform float uAspect; uniform float uTime; uniform vec3 uRamp[8]; uniform int uCount; uniform int uType;
uniform vec2 uDir; uniform float uExtent; uniform float uBands; uniform float uSoftness; uniform float uFlow;
uniform float uScale; uniform float uSilk; uniform vec4 uStir[24]; uniform float uStirWeight[24];
uniform vec2 uSeed; uniform float uContrast; uniform float uSaturation; uniform float uSettle; uniform float uReveal;
in vec2 vUv; out vec4 outColor;
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0; }
float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(hash2(i), f); float b = dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)); float d = dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return 0.5 + 0.5 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y); }
vec2 drift(vec2 p, float t) {
  vec2 w1 = vec2(noise(p * 0.85 + vec2(t * 0.11, t * 0.07)), noise(p * 0.85 + vec2(4.1, 1.7) - vec2(t * 0.08, t * 0.12)));
  vec2 w2 = vec2(noise(p * 1.55 + w1 * 1.8 + vec2(1.3, 7.1) + t * 0.05), noise(p * 1.55 + w1 * 1.8 + vec2(6.4, 2.2) - t * 0.06));
  return (w1 - 0.5) * 1.1 + (w2 - 0.5) * 0.55; }
vec2 warp(vec2 p) { vec2 q = p / uScale; q += vec2(-uDir.y, uDir.x) * uTime * 0.45; return p + drift(q + uSeed, uTime) * uFlow * uScale * uSettle; }
float coord(vec2 p) { vec2 w = warp(p); return dot(w, uDir) / uExtent + 0.5; }
vec3 labToRgb(vec3 lab) {
  float l = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
  float m = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
  float s = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  return vec3(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s); }
vec3 encode(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  for (int i = 0; i < 24; i++) { float w = uStirWeight[i]; if (w <= 0.0) continue; vec2 d = p - uStir[i].xy; p -= uStir[i].zw * w * exp(-dot(d, d) / 0.045); }
  float raw = coord(p); float s = raw;
  if (uBands > 1.0) { s *= uBands; float cycle = floor(s); s = fract(s); if (mod(cycle, 2.0) > 0.5) s = 1.0 - s; }
  s = clamp(s, 0.0, 1.0);
  float scaled = s * float(uCount - 1);
  int index = int(min(floor(scaled), float(uCount - 2)));
  float f = scaled - float(index);
  float edge = max(uSoftness * 0.5, fwidth(scaled) * 0.75);
  float shaped = smoothstep(0.5 - edge, 0.5 + edge, f);
  vec3 from = uRamp[0]; vec3 to = uRamp[1];
  for (int i = 0; i < 7; i++) { if (i == index) { from = uRamp[i]; to = uRamp[i + 1]; } }
  vec3 lab = mix(from, to, shaped);
  if (uSilk > 0.0) {
    vec2 grad = vec2(coord(p + vec2(0.004, 0.0)) - raw, coord(p + vec2(0.0, 0.004)) - raw) / 0.004;
    vec2 slope = grad * sin(3.14159265 * clamp(raw, 0.0, 1.0) * uBands) * uSilk * 4.0;
    vec3 normal = normalize(vec3(-slope, 1.0)); vec3 light = normalize(vec3(-uDir.y, uDir.x, 1.2));
    float diffuse = dot(normal, light) - light.z;
    lab = uRamp[0] + (lab - uRamp[0]) * (1.0 + (diffuse * 0.35 + max(diffuse, 0.0) * diffuse * 0.6) * uSilk);
  }
  lab = mix(uRamp[0], lab, smoothstep(0.0, 1.0, uReveal * 1.5 - length(vUv - 0.5) * 0.6));
  lab.x = (lab.x - 0.55) * uContrast + 0.55; lab.yz *= uSaturation;
  outColor = vec4(encode(labToRgb(lab)), 1.0);
}`;
    const COMPOSITE = `#version 300 es
precision highp float;
uniform sampler2D uField; uniform float uGrain; uniform float uGrainSize; uniform float uFrame;
in vec2 vUv; out vec4 outColor;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float clump(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }
void main() {
  vec3 color = texture(uField, vUv).rgb;
  vec2 pixel = gl_FragCoord.xy + uFrame * vec2(17.0, 59.0);
  float fine = hash(pixel) + hash(pixel + 7.13) - 1.0;
  float coarse = (clump(pixel / max(uGrainSize, 1.0)) - 0.5) * 2.0;
  float grain = mix(fine, coarse, clamp(uGrainSize - 1.0, 0.0, 1.0) * 0.8);
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color += grain * uGrain * (0.45 + 2.2 * luma * (1.0 - luma));
  outColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`;
    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const link = frag => {
      const v = compile(gl.VERTEX_SHADER, VERTEX), f = compile(gl.FRAGMENT_SHADER, frag), p = gl.createProgram();
      if (!v || !f) return null;
      gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); }
      return { program: p, u };
    };
    const field = link(FIELD), comp = link(COMPOSITE);
    if (!field || !comp) { canvas.remove(); return; }

    const toLinear = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const toLab = hex => {
      const n = parseInt(hex.slice(1), 16); const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(c => toLinear(c / 255));
      const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
      const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
      const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
      return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
    };
    const ramp = new Float32Array(24); o.colors.forEach((c, i) => ramp.set(toLab(c), i * 3));
    const stirs = new Float32Array(96), weights = new Float32Array(24);
    const vao = gl.createVertexArray(), tex = gl.createTexture(), fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    const view = { w: 1, h: 1, ratio: 1 }, fsize = { w: 0, h: 0 };
    const trail = [], pointer = { x: .5, y: .5, sx: .5, sy: .5, inside: false, fresh: true };
    let time = 0, intro = 0, frameSeed = 0, grainClock = 0, raf = 0, last = 0, visible = true;

    const draw = () => {
      const aspect = view.w / view.h, rad = o.angle * Math.PI / 180;
      gl.bindVertexArray(vao);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, fsize.w, fsize.h);
      gl.useProgram(field.program); const u = field.u;
      gl.uniform1f(u.uAspect, aspect); gl.uniform1f(u.uTime, time); gl.uniform3fv(u.uRamp, ramp); gl.uniform1i(u.uCount, o.colors.length);
      gl.uniform1i(u.uType, 0); gl.uniform2f(u.uDir, Math.sin(rad), Math.cos(rad));
      gl.uniform1f(u.uExtent, aspect * Math.abs(Math.sin(rad)) + Math.abs(Math.cos(rad)));
      gl.uniform1f(u.uBands, o.bands); gl.uniform1f(u.uSoftness, o.softness); gl.uniform1f(u.uFlow, o.flow); gl.uniform1f(u.uScale, o.scale); gl.uniform1f(u.uSilk, o.silk);
      gl.uniform4fv(u.uStir, stirs); gl.uniform1fv(u.uStirWeight, weights); gl.uniform2f(u.uSeed, 0, 0);
      gl.uniform1f(u.uContrast, o.contrast); gl.uniform1f(u.uSaturation, o.saturation);
      gl.uniform1f(u.uSettle, intro * intro * (3 - 2 * intro)); gl.uniform1f(u.uReveal, intro);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(comp.program); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(comp.u.uField, 0); gl.uniform1f(comp.u.uGrain, o.grain); gl.uniform1f(comp.u.uGrainSize, o.grainSize * view.ratio); gl.uniform1f(comp.u.uFrame, frameSeed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const resize = () => {
      view.w = Math.max(1, container.clientWidth); view.h = Math.max(1, container.clientHeight);
      view.ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(view.w * view.ratio); canvas.height = Math.round(view.h * view.ratio);
      const w = Math.max(1, Math.round(canvas.width / 2)), h = Math.max(1, Math.round(canvas.height / 2));
      if (w !== fsize.w || h !== fsize.h) {
        fsize.w = w; fsize.h = h;
        gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      draw(); wake();
    };
    const touches = (dt, aspect) => {
      const follow = 1 - Math.exp(-dt / 0.06), px = pointer.sx, py = pointer.sy;
      pointer.sx += (pointer.x - pointer.sx) * follow; pointer.sy += (pointer.y - pointer.sy) * follow;
      const vx = ((pointer.sx - px) / dt) * aspect, vy = (pointer.sy - py) / dt;
      trail.forEach(t => { if (t.done) t.age += dt; });
      const head = trail[0];
      if (pointer.inside && Math.hypot(vx, vy) > 0.02 && !reduce) {
        if (!head || head.done) { trail.unshift({ x: 0, y: 0, vx: 0, vy: 0, age: 0, grow: 0, done: false }); if (trail.length > 24) trail.pop(); }
        const live = trail[0];
        live.x = (pointer.sx - .5) * aspect; live.y = pointer.sy - .5; live.vx = vx; live.vy = vy;
        live.grow = Math.min(1, live.grow + dt / 0.06); live.done = live.grow >= 1;
      } else if (head) head.done = true;
      while (trail.length && trail[trail.length - 1].age > 1.3) trail.pop();
      for (let i = 0; i < 24; i++) {
        const t = trail[i]; if (!t) { weights[i] = 0; continue; }
        const fade = 1 - t.age / 1.3, cap = Math.min(1, 2.2 / Math.max(Math.hypot(t.vx, t.vy), 0.001));
        stirs.set([t.x, t.y, t.vx * cap, t.vy * cap], i * 4); weights[i] = fade * fade * t.grow * o.stir * 0.05;
      }
    };
    const frame = now => {
      raf = 0; if (!visible || document.hidden) return;
      const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 1 / 60; last = now;
      time += dt * o.speed * (reduce ? 0.07 : 0.16);
      if (intro < 1) intro = Math.min(1, intro + dt / 1.6);
      grainClock += dt; if (!reduce && grainClock > 1 / 24) { grainClock = 0; frameSeed = (frameSeed + 1) % 97; }
      touches(dt, view.w / view.h); draw();
      raf = requestAnimationFrame(frame);
    };
    function wake() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }
    const locate = e => {
      const r = container.getBoundingClientRect();
      const x = (e.clientX - r.left) / Math.max(1, r.width), y = 1 - (e.clientY - r.top) / Math.max(1, r.height);
      pointer.inside = x >= 0 && x <= 1 && y >= 0 && y <= 1; pointer.x = x; pointer.y = y;
      if (pointer.fresh || !pointer.inside) { pointer.sx = x; pointer.sy = y; pointer.fresh = false; }
    };
    window.addEventListener('pointermove', e => { if (!visible) return; locate(e); if (pointer.inside || trail.length) wake(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { pointer.inside = false; });
    document.addEventListener('visibilitychange', () => { last = 0; wake(); });
    new ResizeObserver(resize).observe(container);
    new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); if (visible) { last = 0; wake(); } }).observe(container);
    resize();
  }

  /* ------------------------------------------------------------------
     2. SplitText (React Bits TextAnimations/SplitText): characters
        rise out of a mask, staggered. The motion itself lives in CSS.
     ------------------------------------------------------------------ */
  function splitText(el) {
    const text = el.textContent.trim();
    let i = 0;
    const words = text.split(' ').map(w => `<span class="w">${Array.from(w).map(c => `<span class="c" style="--i:${i++}">${c}</span>`).join('')}</span>`);
    el.innerHTML = `<span class="sr-only">${text}</span><span aria-hidden="true">${words.join(' ')}</span>`;
    const go = () => el.classList.add('go');
    Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 1200))]).then(() => requestAnimationFrame(go));
  }

  /* ------------------------------------------------------------------
     3. ScrollReveal (React Bits TextAnimations/ScrollReveal): words
        brighten, sharpen and the line straightens as you scroll.
     ------------------------------------------------------------------ */
  function scrollReveal(el) {
    const text = el.textContent.trim();
    el.innerHTML = `<span class="sr-only">${text}</span><span aria-hidden="true">${text.split(/(\s+)/).map(w => (w.trim() ? `<span class="wd">${w}</span>` : w)).join('')}</span>`;
    const pieces = $$('.wd', el);
    const span = 0.5, gap = 0.05, base = reduce ? 0.3 : 0.12, blur = reduce ? 0 : 4, rot = reduce ? 0 : 3;
    const total = span + (pieces.length - 1) * gap;
    const last = pieces.map(() => -1);
    return vh => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      const startTop = vh - 0.2 * Math.min(r.height, vh), endTop = vh * 0.42 - r.height / 2;
      const p = clamp((startTop - r.top) / Math.max(1, startTop - endTop), 0, 1);
      const pr = clamp((vh - r.top) / Math.max(1, vh - endTop), 0, 1);
      el.style.transform = `rotate(${(rot * (1 - pr)).toFixed(3)}deg)`;
      const at = p * total;
      pieces.forEach((w, i) => {
        const t = clamp((at - i * gap) / span, 0, 1);
        if (t === last[i]) return; last[i] = t;
        w.style.opacity = t >= 1 ? '' : (base + (1 - base) * t).toFixed(3);
        w.style.filter = t < 1 && blur ? `blur(${(blur * (1 - t)).toFixed(2)}px)` : '';
      });
    };
  }

  /* ------------------------------------------------------------------
     4. Container Scroll (21st.dev, Aceternity UI "container-scroll-animation"):
        the creative tilts back and settles flat as it scrolls into view.
     ------------------------------------------------------------------ */
  function containerScroll(el) {
    const card = el.querySelector('.cscroll-card'), head = el.querySelector('.cscroll-head');
    if (reduce) return null;
    return vh => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const p = clamp((vh - r.top) / (vh * 0.85), 0, 1);
      const e = 1 - Math.pow(1 - p, 2);
      const mobile = window.innerWidth < 768;
      card.style.setProperty('--rx', `${(20 * (1 - e)).toFixed(2)}deg`);
      card.style.setProperty('--s', (mobile ? 0.9 + 0.1 * e : 1.04 - 0.04 * e).toFixed(4));
      head.style.transform = `translateY(${((mobile ? -14 : -36) * e).toFixed(1)}px)`;
    };
  }

  function parallax(el) {
    const img = el.querySelector('img');
    if (reduce) return null;
    return vh => {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      const p = clamp((vh - r.top) / (vh + r.height), 0, 1);
      img.style.setProperty('--py', `${(-12.3 * (1 - p)).toFixed(2)}%`);
    };
  }

  /* ------------------------------------------------------------------
     5. ScrollVelocity (React Bits TextAnimations/ScrollVelocity):
        a looping band that speeds up, and turns round, with your scroll.
     ------------------------------------------------------------------ */
  const scroll = { y: window.scrollY, v: 0, smooth: 0 };
  function velocityRow(row) {
    const track = row.querySelector('.v-track');
    const base = parseFloat(row.dataset.speed) || 50;
    const set = document.createElement('div'); set.className = 'v-set';
    while (track.firstChild) set.appendChild(track.firstChild);
    track.appendChild(set);
    let width = 0, x = 0, dir = 1, skew = 0;
    const fill = () => {
      width = set.offsetWidth;
      $$('.v-set', track).slice(1).forEach(n => n.remove());
      const copies = Math.ceil((window.innerWidth * 2) / Math.max(1, width)) + 1;
      for (let i = 0; i < copies; i++) { const c = set.cloneNode(true); c.setAttribute('aria-hidden', 'true'); track.appendChild(c); }
    };
    fill(); new ResizeObserver(fill).observe(row);
    if (reduce) {
      return (vh, dt) => {
        x -= Math.sign(base) * Math.abs(base) * 0.65 * dt;
        if (width) x = ((x % width) - width) % width;
        const r = row.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      };
    }
    return (vh, dt) => {
      const factor = (scroll.smooth / 1000) * 5;
      if (factor < 0) dir = -1; else if (factor > 0) dir = 1;
      let move = dir * base * dt; move += dir * move * factor;
      x -= move;
      if (width) x = ((x % width) - width) % width;
      const surge = Math.tanh(Math.abs(scroll.smooth) / 1600);
      skew += (-Math.sign(move || base) * 7 * surge - skew) * (1 - Math.exp(-dt / 0.11));
      const r = row.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      track.style.transform = `translate3d(${x.toFixed(2)}px,0,0) skewX(${skew.toFixed(2)}deg)`;
    };
  }

  /* ------------------------------------------------------------------
     6. TiltedCard (React Bits Components/TiltedCard): spring-driven 3D tilt,
        moving glare, parallax artwork and a caption that follows the cursor.
     ------------------------------------------------------------------ */
  function tiltedCard(fig) {
    const body = fig.querySelector('.tc-body'), shade = fig.querySelector('.tc-shadow'), cap = fig.querySelector('.tc-caption');
    const amp = reduce ? 4 : 13, scaleOn = 1.05, glare = 0.9, shadowK = 0.55;
    const s = { rx: 0, vrx: 0, ry: 0, vry: 0, lift: 0, vlift: 0, shown: 0, vshown: 0, tip: 0, vtip: 0, tx: 0, tyy: 0 };
    const p = { nx: 0, ny: 0, x: 0, y: 0, inside: false, vx: 0, last: 0 };
    let raf = 0, last = 0;
    const omega = 20 * Math.pow(0.2, 0.6), zeta = 1 - 0.3 * 0.6;
    const frame = now => {
      raf = 0;
      const dt = clamp((now - last) / 1000 || 0, 0, 0.05); last = now;
      let busy = false;
      const ix = p.inside ? p.nx : 0, iy = p.inside ? p.ny : 0;
      busy = step(s, 'rx', -iy * amp, omega, zeta, dt) || busy;
      busy = step(s, 'ry', ix * amp, omega, zeta, dt) || busy;
      busy = step(s, 'lift', p.inside ? 1 : 0, omega, 0.85, dt) || busy;
      fig.toggleAttribute('data-active', s.lift > 0.01);
      const scale = 1 + (scaleOn - 1) * s.lift, radX = s.rx * Math.PI / 180, radY = s.ry * Math.PI / 180;
      body.style.transform = `rotateX(${s.rx.toFixed(3)}deg) rotateY(${s.ry.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
      body.style.setProperty('--tc-px', Math.sin(radY).toFixed(4));
      body.style.setProperty('--tc-py', (-Math.sin(radX)).toFixed(4));
      body.style.setProperty('--tc-gx', `${(50 + (s.ry / amp) * 46).toFixed(2)}%`);
      body.style.setProperty('--tc-gy', `${(50 - (s.rx / amp) * 46).toFixed(2)}%`);
      body.style.setProperty('--tc-glare', (glare * Math.max(s.lift, Math.min(1, Math.hypot(s.rx, s.ry) / amp))).toFixed(3));
      shade.style.transform = `translate3d(${(-Math.sin(radY) * 22).toFixed(2)}px, ${(12 + 16 * s.lift + Math.sin(radX) * 18).toFixed(2)}px, 0) scale(${(scale * (0.86 + 0.04 * s.lift)).toFixed(4)})`;
      shade.style.opacity = (shadowK * (0.6 + 0.4 * s.lift) * Math.min(1, s.lift * 3)).toFixed(3);
      busy = step(s, 'shown', p.inside ? 1 : 0, 16, 1, dt) || busy;
      const follow = 1 - Math.exp(-dt / 0.035);
      s.tx += (p.x - s.tx) * follow; s.tyy += (p.y - s.tyy) * follow;
      if (Math.abs(p.x - s.tx) + Math.abs(p.y - s.tyy) > 0.2) busy = true;
      p.vx *= Math.exp(-dt / 0.08);
      busy = step(s, 'tip', reduce ? 0 : clamp(-p.vx * 0.012, -14, 14), 18, 0.62, dt) || busy;
      cap.style.transform = `translate3d(${(s.tx + 14).toFixed(1)}px, ${(s.tyy + 16).toFixed(1)}px, 0) rotate(${s.tip.toFixed(2)}deg)`;
      cap.style.opacity = Math.max(0, s.shown).toFixed(3);
      if (busy) raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const track = e => {
      const r = fig.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = performance.now();
      const el = Math.max(8, now - (p.last || now - 16)) / 1000;
      p.vx += ((x - p.x) / el - p.vx) * 0.5; p.last = now; p.x = x; p.y = y;
      p.nx = clamp((x - r.width / 2) / (r.width / 2), -1, 1); p.ny = clamp((y - r.height / 2) / (r.height / 2), -1, 1);
    };
    fig.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      p.inside = true; const r = fig.getBoundingClientRect(); p.x = s.tx = e.clientX - r.left; p.y = s.tyy = e.clientY - r.top; p.vx = 0; track(e); wake();
    });
    fig.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return; p.inside = true; track(e); wake(); });
    fig.addEventListener('pointerleave', () => { p.inside = false; p.vx = 0; wake(); });
  }

  /* ------------------------------------------------------------------
     7. Lens (21st.dev, Aceternity UI "lens"): a magnifier for the print ads.
     ------------------------------------------------------------------ */
  function lens(a) {
    if (!finePointer) return;
    const img = a.querySelector('img'), glass = document.createElement('span'), zoom = 2.6, R = 110;
    glass.className = 'lens-glass'; a.appendChild(glass);
    const move = e => {
      const r = img.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      glass.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
      glass.style.backgroundSize = `${r.width * zoom}px ${r.height * zoom}px`;
      glass.style.backgroundPosition = `${-(x * zoom - R)}px ${-(y * zoom - R)}px`;
      glass.style.left = `${x}px`; glass.style.top = `${y}px`;
    };
    a.addEventListener('pointerenter', e => { move(e); a.classList.add('on'); });
    a.addEventListener('pointermove', move);
    a.addEventListener('pointerleave', () => a.classList.remove('on'));
  }

  /* ------------------------------------------------------------------
     8. Road signs: planted with a spring as they scroll in, then sway a
        little when you scroll fast (shares the velocity from section 5).
     ------------------------------------------------------------------ */
  function sign(el) {
    if (reduce) {
      new IntersectionObserver((es, io) => es.forEach(e => { if (e.isIntersecting) { el.classList.add('up'); io.disconnect(); } }), { threshold: 0.35 }).observe(el);
      return null;
    }
    const s = { up: 0.2, vup: 0, a: 0, va: 0 };
    let planted = false, delay = 0;
    new IntersectionObserver((es, io) => es.forEach(e => {
      if (e.isIntersecting) { planted = true; delay = performance.now() + (parseFloat(el.style.getPropertyValue('--d')) || 0) * 160; el.classList.add('up'); io.disconnect(); }
    }), { threshold: 0.35 }).observe(el);
    return (vh, dt) => {
      if (!planted) return;
      const target = performance.now() >= delay ? 1 : 0.2;
      step(s, 'up', target, 13, 0.42, dt);
      step(s, 'a', clamp(-scroll.smooth / 900, -1, 1) * 2.4, 9, 0.25, dt);
      el.style.opacity = target === 1 ? '1' : '0';
      el.style.transform = `rotate(${s.a.toFixed(3)}deg) translateY(${((1 - s.up) * 40).toFixed(2)}px) scaleY(${clamp(s.up, 0, 1.2).toFixed(4)})`;
    };
  }

  /* ------------------------------------------------------------------
     9. Sighting card: flip card and animated checkboxes (Uiverse patterns),
        with the sales-lounge stamp once all six are spotted.
     ------------------------------------------------------------------ */
  function sighting() {
    const card = document.querySelector('[data-card]'), btn = document.querySelector('[data-flip]');
    if (!card || !btn) return;
    const front = card.querySelector('.front'), back = card.querySelector('.back'), stamp = card.querySelector('[data-stamp]');
    const tryNote = document.querySelector('[data-try]'), live = document.querySelector('[data-live]');
    const boxes = $$('input[type=checkbox]', card);
    const d = new Date(), months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    card.querySelector('[data-stamp-date]').textContent = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
    const set = on => {
      card.classList.toggle('flipped', on);
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? 'Turn it back over' : 'Turn the card over';
      front.inert = on; back.inert = !on;
      tryNote.hidden = !on || boxes.every(b => b.checked);
      if (on) setTimeout(() => boxes[0].focus({ preventScroll: true }), reduce ? 0 : 650);
    };
    btn.addEventListener('click', () => set(!card.classList.contains('flipped')));
    front.addEventListener('click', () => set(true));
    boxes.forEach(b => b.addEventListener('change', () => {
      const n = boxes.filter(x => x.checked).length;
      if (n === boxes.length) {
        stamp.classList.add('down'); tryNote.hidden = true;
        live.textContent = 'All six spotted. The card is stamped with today’s date.';
      } else {
        stamp.classList.remove('down');
        if (card.classList.contains('flipped')) tryNote.hidden = false;
        tryNote.textContent = n ? `${n} of 6 spotted.` : 'Now tick off all six.';
      }
    }));
  }

  /* ------------------------------------------------------------------
     Wire-up: one animation loop drives every scroll-linked effect.
     ------------------------------------------------------------------ */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal').forEach(el => io.observe(el));

  $$('[data-grainient]').forEach(el => grainient(el));
  $$('[data-split]').forEach(splitText);
  $$('[data-tilt]').forEach(tiltedCard);
  $$('[data-lens]').forEach(lens);
  sighting();

  const updaters = [
    ...$$('[data-scroll-reveal]').map(scrollReveal),
    ...$$('[data-container-scroll]').map(containerScroll),
    ...$$('[data-parallax]').map(parallax),
    ...$$('[data-velocity] .v-row').map(velocityRow),
    ...$$('[data-sign]').map(sign)
  ].filter(Boolean);

  let lastT = performance.now();
  const loop = now => {
    const dt = clamp((now - lastT) / 1000, 0.001, 0.05); lastT = now;
    const y = window.scrollY;
    scroll.v = (y - scroll.y) / dt; scroll.y = y;
    scroll.smooth += (scroll.v - scroll.smooth) * (1 - Math.exp(-dt / 0.12));
    if (Math.abs(scroll.smooth) < 0.5) scroll.smooth = 0;
    const vh = window.innerHeight;
    for (const u of updaters) u(vh, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();

/* Back to the top: on long pages, the button appears once you are 75% of the way down */
(() => {
  const b = document.querySelector('.to-top');
  if (!b) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let queued = false;
  const paint = () => {
    queued = false;
    const H = document.documentElement.scrollHeight, room = H - innerHeight;
    b.classList.toggle('show', H > innerHeight * 2.2 && room > 0 && scrollY / room >= 0.75);
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true });
  addEventListener('resize', paint);
  paint();
  b.addEventListener('click', e => {
    scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    if (e.detail === 0) { const first = document.querySelector('header a'); if (first) first.focus({ preventScroll: true }); }
  });
})();
