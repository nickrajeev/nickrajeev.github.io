/* Prestige Olive Oak campaign page: small, dependency-free interactions.
   Motion eases off when the visitor's device asks for reduced motion. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* Headline: characters rise in, one after another */
  $$('[data-split]').forEach(el => {
    const text = el.textContent.trim();
    let i = 0;
    const words = text.split(' ').map(w => `<span class="w">${Array.from(w).map(c => `<span class="c" style="--i:${i++}">${c}</span>`).join('')}</span>`);
    el.innerHTML = `<span class="sr-only">${text}</span><span aria-hidden="true">${words.join(' ')}</span>`;
    const go = () => el.classList.add('go');
    Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 1200))]).then(() => requestAnimationFrame(go));
  });

  /* Sections and cards fade in as they arrive */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.16, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal').forEach(el => io.observe(el));

  /* Insight: each word brightens as you scroll past it */
  const insight = $('[data-scroll-reveal]');
  let words = [];
  if (insight) {
    insight.innerHTML = insight.textContent.trim().split(/(\s+)/).map(t => /\s+/.test(t) ? t : `<span class="wd">${t}</span>`).join('');
    words = $$('.wd', insight);
  }
  function paintInsight() {
    if (!insight) return;
    const r = insight.getBoundingClientRect(), vh = innerHeight;
    const p = clamp((vh * 0.88 - r.top) / (vh * 0.62), 0, 1);
    const n = words.length;
    words.forEach((w, i) => {
      const t = clamp((p * (n + 4) - i) / 4, 0, 1);
      w.style.opacity = (0.16 + 0.84 * t).toFixed(3);
    });
  }

  /* Hero gate eases back and drifts as you scroll away */
  const gate = $('[data-drift]');
  function paintGate() {
    if (!gate || reduce) return;
    const y = Math.min(scrollY, innerHeight);
    const f = y / innerHeight;
    gate.style.setProperty('--z', (1.08 - 0.06 * f).toFixed(4));
    gate.style.setProperty('--gy', (f * 4).toFixed(2) + '%');
  }

  /* Billboard mockups: slow parallax inside their frames */
  const pars = $$('[data-parallax]');
  function paintParallax() {
    if (reduce) return;
    const vh = innerHeight;
    pars.forEach(img => {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      const p = clamp((vh - r.top) / (vh + r.height), 0, 1);
      img.style.setProperty('--py', (-10 + p * 10).toFixed(2) + '%');
    });
  }

  /* Teaser extension: the route fills in, and each stop lights up as the line reaches it */
  const route = $('[data-route]');
  const stops = route ? $$('.stop', route) : [];
  function paintRoute() {
    if (!route) return;
    const r = route.getBoundingClientRect(), vh = innerHeight;
    const mark = vh * 0.62;
    const p = clamp((mark - r.top - 26) / Math.max(1, r.height - 52), 0, 1);
    route.style.setProperty('--p', p.toFixed(4));
    stops.forEach(s => {
      const pr = s.getBoundingClientRect();
      s.classList.toggle('reached', pr.top + 26 <= mark);
    });
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { paintInsight(); paintGate(); paintParallax(); paintRoute(); ticking = false; });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* Launch: drag across the picture to wipe from the teaser to the launch */
  const cmp = $('[data-compare]');
  if (cmp) {
    const range = $('.c-range', cmp);
    const set = v => {
      v = clamp(v, 0, 100);
      cmp.style.setProperty('--pos', v + '%');
      cmp.style.setProperty('--p', v);
      range.value = Math.round(v);
      range.setAttribute('aria-valuetext', v < 15 ? 'Showing the launch' : v > 85 ? 'Showing the teaser' : `${Math.round(v)}% teaser, ${100 - Math.round(v)}% launch`);
    };
    const fromEvent = e => {
      const r = cmp.getBoundingClientRect();
      return ((e.clientX - r.left) / r.width) * 100;
    };
    let dragging = false, started = false;
    cmp.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      dragging = true; started = true; cmp.classList.add('dragging');
      cmp.setPointerCapture(e.pointerId);
      set(fromEvent(e));
    });
    cmp.addEventListener('pointermove', e => {
      if (dragging) set(fromEvent(e));
    });
    const end = () => { dragging = false; cmp.classList.remove('dragging'); };
    cmp.addEventListener('pointerup', end);
    cmp.addEventListener('pointercancel', end);
    range.addEventListener('input', () => { started = true; set(+range.value); });
    set(50);

    /* A one-time sweep the first time it comes into view, so people know it moves */
    if (!reduce) {
      const hint = new IntersectionObserver(es => {
        if (!es[0].isIntersecting) return;
        hint.disconnect();
        const t0 = performance.now(), dur = 1800;
        const frame = now => {
          if (started) return;
          const k = clamp((now - t0) / dur, 0, 1);
          const v = 50 + Math.sin(k * Math.PI * 2) * 22 * (1 - k);
          set(v);
          if (k < 1) requestAnimationFrame(frame);
        };
        setTimeout(() => requestAnimationFrame(frame), 500);
      }, { threshold: 0.6 });
      hint.observe(cmp);
    }
  }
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
