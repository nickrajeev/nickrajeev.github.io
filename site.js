/* Menu button on phones, writing filters, and the cover preview on the writing list. */
{
  const btn = document.querySelector('.menu-btn');
  const nav = document.querySelector('.nav');
  if (btn && nav) {
    btn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
  }

  const filters = document.querySelector('[data-filters]');
  const items = Array.from(document.querySelectorAll('[data-kind]'));
  const count = document.querySelector('[data-count]');
  if (filters && items.length) {
    filters.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      filters.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      const kind = b.dataset.show;
      let shown = 0;
      items.forEach(li => { const on = kind === 'all' || li.dataset.kind === kind; li.hidden = !on; if (on) shown++; });
      if (count) count.textContent = shown === 1 ? '1 piece' : shown + ' pieces';
    });
  }

  const peek = document.querySelector('.peek');
  if (peek && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const img = peek.querySelector('img');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const p = { x: 0, y: 0, tx: 0, ty: 0, on: false };
    let raf = 0, edge = 0;
    const loop = () => {
      const k = reduce ? 1 : 0.2;
      p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k;
      peek.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      raf = p.on || Math.abs(p.tx - p.x) > 0.5 ? requestAnimationFrame(loop) : 0;
    };
    const place = e => {
      const w = peek.offsetWidth || 260, h = peek.offsetHeight || 170;
      const x = Math.max(e.clientX + 28, edge + 24);
      p.tx = x + w > innerWidth - 10 ? e.clientX - 28 - w : x;
      p.ty = Math.min(Math.max(e.clientY - h / 2, 10), innerHeight - h - 10);
    };
    document.querySelectorAll('[data-img]').forEach(a => {
      a.addEventListener('pointerenter', e => {
        if (e.pointerType !== 'mouse') return;
        edge = a.querySelector('.t').getBoundingClientRect().right;
        if (img.getAttribute('src') !== a.dataset.img) img.src = a.dataset.img;
        place(e);
        if (!p.on) { p.x = p.tx; p.y = p.ty; }
        p.on = true; peek.classList.add('on');
        if (!raf) raf = requestAnimationFrame(loop);
      });
      a.addEventListener('pointermove', place);
      a.addEventListener('pointerleave', () => { p.on = false; peek.classList.remove('on'); });
    });
  }
}

/* Back to the top: a plain arrow on the site's own pages */
{
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'to-top';
  b.setAttribute('aria-label', 'Back to the top'); b.title = 'Back to the top';
  b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 19V5.5M5.75 11.25 12 5l6.25 6.25" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  document.body.append(b);
}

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
