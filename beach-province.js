/* Beach Province campaign page: small, dependency-free interactions.
   Big movement eases off when the visitor's device asks for reduced motion. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const fontsReady = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 1200))]);

  /* Headline: characters rise in, one after another */
  $$('[data-split]').forEach(el => {
    const text = el.textContent.trim();
    let i = 0;
    const words = text.split(' ').map(w => `<span class="w">${Array.from(w).map(c => `<span class="c" style="--i:${i++}">${c}</span>`).join('')}</span>`);
    el.innerHTML = `<span class="sr-only">${text}</span><span aria-hidden="true">${words.join(' ')}</span>`;
    fontsReady.then(() => requestAnimationFrame(() => el.classList.add('go')));
  });

  /* Sections fade in as they arrive */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal').forEach(el => io.observe(el));

  /* Departure board: each status flips through letters and lands on CANCELLED, row by row */
  const board = $('[data-board]');
  if (board) {
    const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const cells = $$('.s', board).map(s => {
      const word = s.dataset.status;
      s.textContent = '';
      return [...word].map(ch => { const f = document.createElement('span'); f.className = 'flap'; f.textContent = '\u00a0'; s.appendChild(f); return { f, ch }; });
    });
    const settle = () => cells.forEach(row => row.forEach(({ f, ch }) => { f.textContent = ch; f.classList.add('set'); }));
    const run = () => {
      if (reduce) { setTimeout(settle, 900); return; }
      const t0 = performance.now();
      const plan = cells.map((row, r) => row.map((c, k) => ({ ...c, at: 1100 + r * 520 + k * 70 + Math.random() * 120 })));
      const tick = now => {
        let busy = false;
        plan.forEach(row => row.forEach(c => {
          if (c.done) return;
          const el = now - t0;
          if (el >= c.at) { c.f.textContent = c.ch; c.f.classList.add('set'); c.done = true; }
          else { busy = true; if (el > c.at - 650) c.f.textContent = ABC[Math.floor(Math.random() * 26)]; }
        }));
        if (busy) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    fontsReady.then(run);
  }

  /* The enemy: beliefs are struck out one by one as you scroll past, then the answer arrives */
  const beliefs = $$('[data-beliefs] li'), answer = $('[data-answer]');
  function paintBeliefs() {
    if (!beliefs.length) return;
    const vh = innerHeight;
    beliefs.forEach(li => {
      const r = li.getBoundingClientRect();
      const p = clamp((vh * 0.78 - r.top) / (vh * 0.14), 0, 1);
      li.firstElementChild.style.setProperty('--k', (p * 100).toFixed(1) + '%');
      li.classList.toggle('x', p >= 1);
    });
    if (answer && beliefs[beliefs.length - 1].classList.contains('x')) answer.classList.add('in');
  }

  /* The ladder: each rung lights as it reaches the reading line */
  const rungs = $$('[data-ladder] li');
  function paintLadder() {
    const line = innerHeight * 0.72;
    rungs.forEach(li => li.classList.toggle('lit', li.getBoundingClientRect().top < line));
  }

  /* Teaser billboard: settles from a close crop to the full frame */
  const zoom = $('[data-zoom]');
  function paintZoom() {
    if (!zoom || reduce) return;
    const r = zoom.parentElement.getBoundingClientRect(), vh = innerHeight;
    if (r.bottom < -50 || r.top > vh + 50) return;
    const p = clamp((vh - r.top) / (vh * 0.8), 0, 1);
    zoom.style.setProperty('--s', (1.1 - 0.1 * p * p * (3 - 2 * p)).toFixed(4));
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { paintBeliefs(); paintLadder(); paintZoom(); ticking = false; });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
  $$('details.fold').forEach(d => d.addEventListener('toggle', onScroll));

  /* Research tabs (arrow keys move between them) */
  const tabs = $$('[role="tab"]');
  const pick = t => {
    tabs.forEach(b => { const on = b === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('#' + b.getAttribute('aria-controls')).hidden = !on; });
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const n = tabs[(i + d + tabs.length) % tabs.length]; pick(n); n.focus();
    });
  });

  /* Tickets: the plan on top goes to the back */
  const stack = $('[data-tickets]');
  if (stack) {
    const imgs = $$('img', stack), now = $('[data-ticket-now]');
    let order = imgs.map((_, i) => i);
    const paint = () => { order.forEach((idx, pos) => imgs[idx].dataset.pos = pos); now.textContent = imgs[order[0]].dataset.name; };
    const next = () => { order.push(order.shift()); paint(); };
    paint();
    stack.addEventListener('click', next);
    $('[data-ticket-next]').addEventListener('click', next);
  }

  /* Revised / first pitch switch */
  $$('[data-swap]').forEach(fig => {
    const imgs = $$('.swap-frame img', fig), btns = $$('.swap-btns button', fig), line = $('.line', fig);
    btns.forEach((b, i) => b.addEventListener('click', () => {
      btns.forEach((x, j) => x.setAttribute('aria-pressed', i === j));
      imgs.forEach((im, j) => { im.classList.toggle('on', i === j); if (i === j && im.loading === 'lazy') im.loading = 'eager'; });
      if (line && imgs[i].dataset.line) line.textContent = imgs[i].dataset.line;
    }));
  });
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
