/* Prestige Bougainvillea Gardens campaign page: small, dependency-free interactions.
   Motion eases off when the visitor's device asks for reduced motion. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const fontsReady = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 1200))]);

  /* Headline: characters rise in, one after another */
  $$('[data-split]').forEach(el => {
    const text = el.textContent.trim();
    let i = 0;
    const words = text.split(' ').map(w => `<span class="w">${Array.from(w).map(c => `<span class="c" style="--i:${i++}">${c}</span>`).join('')}</span>`);
    el.innerHTML = `<span class="sr-only">${text}</span><span aria-hidden="true">${words.join(' ')}</span>`;
    fontsReady.then(() => requestAnimationFrame(() => el.classList.add('go')));
  });

  /* Sections and cards fade in as they arrive */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.16, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal, .lframe').forEach(el => io.observe(el));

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

  /* Hero: the bougainvillea bed eases back and drifts as you scroll away */
  const art = $('[data-drift]');
  function paintArt() {
    if (!art || reduce) return;
    const f = Math.min(scrollY, innerHeight) / innerHeight;
    art.style.setProperty('--z', (1.08 - 0.06 * f).toFixed(4));
    art.style.setProperty('--gy', (f * 4).toFixed(2) + '%');
  }

  /* Teaser: the creative settles from a close crop to the full frame */
  const zoom = $('[data-zoom]');
  function paintZoom() {
    if (!zoom || reduce) return;
    const r = zoom.parentElement.getBoundingClientRect(), vh = innerHeight;
    if (r.bottom < -50 || r.top > vh + 50) return;
    const p = clamp((vh - r.top) / (vh * 0.8), 0, 1);
    zoom.style.setProperty('--s', (1.1 - 0.1 * smooth(0, 1, p)).toFixed(4));
  }

  /* Launch: the creative opens out of a bougainvillea flower as it reaches the middle of the screen */
  const leaf = $('[data-leaf-open]');
  if (leaf && !reduce) leaf.classList.add('masked');
  function paintLeaf() {
    if (!leaf || reduce) return;
    const r = leaf.getBoundingClientRect(), vh = innerHeight;
    const p = clamp((vh - r.top) / (vh * 0.5 + r.height * 0.5), 0, 1);
    const open = p >= 0.995;
    leaf.classList.toggle('masked', !open);
    if (!open) leaf.style.setProperty('--ms', (24 + 256 * smooth(0.08, 1, p)).toFixed(2) + '%');
  }

  /* The two corner flowers deepen from light to dark pink as you scroll down the page */
  const blooms = $$('.corner .dk');
  function paintBlooms() {
    if (!blooms.length) return;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const p = clamp(scrollY / max * 1.15, 0, 1).toFixed(3);
    blooms.forEach(b => { b.style.opacity = p; });
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { paintInsight(); paintArt(); paintZoom(); paintLeaf(); paintBlooms(); ticking = false; });
  }

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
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
