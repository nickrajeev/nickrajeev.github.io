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

  /* Hand-drawn flowers, scattered at random: in loose clusters, at mixed sizes and angles,
     sometimes tucked behind the edge of a picture, but never over a line of text.
     Each one deepens from light to dark pink as you scroll down the page. */
  const petals = $('.petals');
  let blooms = [], lastW = 0;
  function plant() {
    if (!petals) return;
    const main = petals.parentElement, mr = main.getBoundingClientRect();
    const W = main.clientWidth, H = main.scrollHeight, narrow = W < 640;
    if (W === lastW && blooms.length) return;
    lastW = W;
    const rel = r => [r.left - mr.left, r.top - mr.top, r.right - mr.left, r.bottom - mr.top];
    /* every line of text, measured tightly, with breathing room around it */
    const px = narrow ? 8 : 14, py = narrow ? 10 : 18, text = [];
    [document.querySelector('.site-head'), main].forEach(root => {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeValue.trim() && !n.parentElement.closest('.petals, .sr-only') ? 1 : 2 });
      const range = document.createRange();
      for (let n; (n = walk.nextNode());) {
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) if (r.width > 1) { const b = rel(r); text.push([b[0] - px, b[1] - py - 28, b[2] + px, b[3] + py]); }
      }
    });
    /* the headline's letters are still rising when this runs, so protect its whole box */
    $$('.hero h1').forEach(el => { const b = rel(el.getBoundingClientRect()); text.push([b[0] - px, b[1] - py, b[2] + px, b[3] + py]); });
    /* pictures and cards: a flower may tuck behind an edge, but most of it must stay in view */
    const solid = $$('.art-frame, .zframe, .lframe, .moment').map(el => rel(el.getBoundingClientRect()));
    const area = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

    const rnd = Math.random;
    const [smin, smax] = narrow ? [24, 70] : [32, 128];
    const target = Math.round(H / (narrow ? 190 : 115));
    const placed = [];
    for (let tries = 0; tries < 900 && placed.length < target; tries++) {
      const cx = -40 + rnd() * (W + 80), cy = rnd() * H;
      const members = 1 + Math.floor(Math.pow(rnd(), 1.8) * 4);
      for (let m = 0; m < members && placed.length < target; m++) {
        const s = smin + (smax - smin) * Math.pow(rnd(), 2.2);
        const ang = rnd() * Math.PI * 2, dist = m ? (0.45 + rnd() * 0.5) * (s + (narrow ? 30 : 60)) : 0;
        const x = cx + Math.cos(ang) * dist - s / 2, y = cy + Math.sin(ang) * dist - s / 2;
        if (y < 0 || y + s > H || x < -s * 0.45 || x + s > W + s * 0.45) continue;
        const box = [x + s * 0.12, y + s * 0.12, x + s * 0.88, y + s * 0.88];
        if (text.some(b => area(box, b) > 0)) continue;
        if (solid.reduce((sum, b) => sum + area(box, b), 0) > 0.4 * (s * 0.76) ** 2) continue;
        if (placed.some(f => Math.hypot(f.x + f.s / 2 - x - s / 2, f.y + f.s / 2 - y - s / 2) < (f.s + s) * 0.4)) continue;
        placed.push({ x, y, s, k: Math.floor(rnd() * 8), rot: Math.round(rnd() * 360 - 180), flip: rnd() < 0.5 ? -1 : 1, off: rnd() * 0.3 });
      }
    }
    petals.textContent = '';
    blooms = placed.map(f => {
      const el = document.createElement('span');
      el.className = 'fl';
      el.style.cssText = `left:${f.x.toFixed(1)}px;top:${f.y.toFixed(1)}px;width:${f.s.toFixed(1)}px;height:${f.s.toFixed(1)}px;--rot:${f.rot}deg;--flip:${f.flip}`;
      el.innerHTML = `<img src="assets/bougainvillea/flowers/m${f.k}-l.webp" alt="" width="256" height="256" decoding="async"><img class="dk" src="assets/bougainvillea/flowers/m${f.k}-d.webp" alt="" width="256" height="256" decoding="async">`;
      petals.appendChild(el);
      return { dk: el.lastChild, off: f.off };
    });
    paintBlooms();
    requestAnimationFrame(() => petals.classList.add('ready'));
  }
  function paintBlooms() {
    if (!blooms.length) return;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const p = clamp(scrollY / max, 0, 1);
    blooms.forEach(b => { b.dk.style.opacity = clamp(p * 1.3 - b.off, 0, 1).toFixed(3); });
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { paintInsight(); paintArt(); paintZoom(); paintLeaf(); paintBlooms(); ticking = false; });
  }
  fontsReady.then(plant);
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(plant, 200); });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
})();
