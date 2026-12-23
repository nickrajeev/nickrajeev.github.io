/* Paper Boat Swing · #SwingForward: small, dependency-free scroll transitions.
   With reduced motion, elements fade in place and nothing travels. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const fontsReady = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 1200))]);

  /* Line icons */
  const P = {
    ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.3" cy="6.7" r=".7" fill="currentColor"/>',
    yt: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10.2 9.3v5.4l4.6-2.7z" fill="currentColor"/>',
    in: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 10.5V16M8 7.7v.1M11.5 16v-5.5M11.5 13c0-1.6 1-2.6 2.4-2.6s2.1.9 2.1 2.6V16"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    shop: '<path d="M4 9.5 5.5 4h13L20 9.5M4 9.5h16M4 9.5c0 1.6 1.2 2.6 2.7 2.6s2.6-1 2.6-2.6c0 1.6 1.1 2.6 2.7 2.6s2.7-1 2.7-2.6c0 1.6 1.1 2.6 2.6 2.6S20 11.1 20 9.5M5.5 12v8h13v-8M10 20v-4.5h4V20"/>',
    ticket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2z"/><path d="M14 6v12" stroke-dasharray="2 2.4"/>',
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.6 6-5.6s6 2.3 6 5.6"/><path d="M15.5 4.9a3.2 3.2 0 0 1 0 6.2M17.5 14.6c2.1.6 3.5 2.6 3.5 5.4"/>',
    chart: '<path d="M3 20h18M5 16l5-5 3.5 3.5L20 8"/><path d="M15 8h5v5"/>',
    loop: '<path d="M4 11a8 8 0 0 1 14-5l2 2M20 13a8 8 0 0 1-14 5l-2-2"/><path d="M20 3v5h-5M4 21v-5h5"/>',
    mega: '<path d="M3 10v4h3l8 5V5L6 10z"/><path d="M17.5 9a4 4 0 0 1 0 6M7 14l1.5 5h2.5l-1-4.4"/>',
    coins: '<ellipse cx="9" cy="6" rx="6" ry="2.6"/><path d="M3 6v4c0 1.4 2.7 2.6 6 2.6s6-1.2 6-2.6V6M3 10v4c0 1.4 2.7 2.6 6 2.6"/><ellipse cx="15" cy="15" rx="6" ry="2.6"/><path d="M9 15v3.4c0 1.4 2.7 2.6 6 2.6s6-1.2 6-2.6V15"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.8.6 1.1 1.4 1.1 2.2h5c0-.8.3-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>'
  };
  $$('svg.ico[data-i]').forEach(s => { s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = P[s.dataset.i] || ''; });

  /* Stagger the small pieces inside a card */
  $$('.chips, .dots').forEach(list => $$('li', list).forEach((li, k) => li.style.setProperty('--k', k)));

  /* Headline: letters rise in one after another */
  $$('[data-split]').forEach(el => {
    const text = el.textContent.trim();
    let i = 0;
    const words = text.split(' ').map(w => `<span class="w">${Array.from(w).map(c => `<span class="c" style="--i:${i++}">${c}</span>`).join('')}</span>`);
    el.classList.add('split');
    el.innerHTML = `<span class="sr-only">${text}</span><span aria-hidden="true">${words.join(' ')}</span>`;
    fontsReady.then(() => requestAnimationFrame(() => el.classList.add('go')));
  });

  /* Likes count up when the post arrives */
  const countUp = el => {
    const to = +el.dataset.countTo, t0 = performance.now(), dur = 1400;
    const step = t => { const p = clamp((t - t0) / dur, 0, 1); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    el.textContent = '0';
    setTimeout(() => requestAnimationFrame(step), 900);
  };

  /* Everything marked arrives as it comes into view */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target;
    el.classList.add('in');
    $$('[data-count-to]', el).forEach(countUp);
    io.unobserve(el);
  }), { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
  $$('[data-r], [data-group]').forEach(el => io.observe(el));

  /* Closing line: each word lights up as you scroll past it */
  const q = $('[data-light]');
  let qWords = [];
  if (q) {
    const lime = new Set(['swinging', 'forward.”']);
    const text = q.textContent.trim();
    q.innerHTML = `<span class="sr-only">${text}</span>` + text.split(/(\s+)/).map(t => /\s+/.test(t) ? t : `<span class="wd${lime.has(t) ? ' lime' : ''}" aria-hidden="true">${t}</span>`).join('');
    qWords = $$('.wd', q);
  }

  /* Scroll-linked touches: the hero pouch lifts, section numbers drift, the target pouches turn */
  const swinger = $('.swinger'), nums = $$('[data-drift]'), cluster = $('[data-spin]');
  let queued = false;
  const paint = () => {
    queued = false;
    const vh = innerHeight;
    if (!reduce) {
      if (swinger) swinger.style.setProperty('--py', `${clamp(scrollY * -0.12, -90, 0)}px`);
      nums.forEach(n => { const r = n.getBoundingClientRect(); if (r.bottom > -100 && r.top < vh + 100) n.style.setProperty('--dy', `${((r.top + r.height / 2) - vh / 2) * 0.08}px`); });
      if (cluster) { const r = cluster.getBoundingClientRect(); cluster.style.setProperty('--rot', `${clamp(8 + ((r.top - vh / 2) / vh) * -22, -14, 30)}deg`); }
    }
    if (qWords.length) {
      const r = q.getBoundingClientRect();
      const p = reduce ? (r.top < vh * 0.8 ? 1 : 0) : clamp((vh * 0.85 - r.top) / (vh * 0.55 + r.height * 0.4), 0, 1);
      const lit = Math.round(p * qWords.length);
      qWords.forEach((w, i) => w.classList.toggle('lit', i < lit));
    }
  };
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  paint();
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
