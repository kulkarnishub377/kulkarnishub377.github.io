/* Shared by every page in /blog: menu, theme, reading progress, contents, sharing, article search. */
(function () {
  'use strict';
  const root = document.documentElement;
  const $ = id => document.getElementById(id);

  /* Menu */
  const nav = $('nav'), burger = $('burger');
  const setMenu = open => {
    nav.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.textContent = open ? 'Close' : 'Menu';
    document.body.style.overflow = open ? 'hidden' : '';
  };
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  $('menu').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); burger.focus(); } });
  matchMedia('(min-width:901px)').addEventListener('change', () => setMenu(false));

  /* Theme: same key as the home page */
  $('themeToggle').addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* private mode: the choice lasts for this visit */ }
    document.dispatchEvent(new Event('themechange'));
  });
  $('year').textContent = new Date().getFullYear();

  /* Reading progress */
  const bar = $('readProgress');
  if (bar) {
    const show = () => {
      const total = root.scrollHeight - innerHeight;
      bar.style.setProperty('--read', (total > 0 ? Math.min(100, scrollY / total * 100) : 0) + '%');
    };
    addEventListener('scroll', show, { passive: true });
    addEventListener('resize', show);
    show();
  }

  /* Contents: open beside the text on wide screens, folded above it on small ones */
  const toc = document.querySelector('.toc');
  if (toc) {
    const wide = matchMedia('(min-width:1121px)');
    const fit = () => { toc.open = wide.matches; };
    wide.addEventListener('change', fit);
    fit();
    const links = [...toc.querySelectorAll('a[href^="#"]')];
    toc.addEventListener('click', e => { if (e.target.closest('a') && !wide.matches) toc.open = false; });
    const spy = new IntersectionObserver(entries => entries.forEach(en => {
      const a = links.find(l => l.hash === '#' + en.target.id);
      if (a) en.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    }), { rootMargin: '-25% 0px -74%' });
    links.forEach(l => { const s = $(decodeURIComponent(l.hash.slice(1))); if (s) spy.observe(s); });
  }

  /* Sharing */
  const share = {
    linkedin: u => 'https://www.linkedin.com/sharing/share-offsite/?url=' + u,
    twitter: (u, t) => 'https://twitter.com/intent/tweet?url=' + u + '&text=' + t,
    whatsapp: (u, t) => 'https://api.whatsapp.com/send?text=' + t + '%20' + u
  };
  document.querySelectorAll('.share-btn[data-platform]').forEach(btn => btn.addEventListener('click', () => {
    const url = share[btn.dataset.platform](encodeURIComponent(location.href), encodeURIComponent(document.title));
    window.open(url, '_blank', 'noopener,width=600,height=500');
  }));
  document.querySelectorAll('.copy-link-btn').forEach(btn => btn.addEventListener('click', () => {
    const say = text => { btn.textContent = text; setTimeout(() => { btn.textContent = 'Copy link'; }, 2000); };
    if (!navigator.clipboard) return say('Copy it from the address bar');
    navigator.clipboard.writeText(location.href).then(() => say('Link copied'), () => say('Copy it from the address bar'));
  }));

  /* Article search and topic filter, on the blog index */
  const list = $('blogGrid'), search = $('blogSearch');
  if (list && search) {
    const posts = [...list.querySelectorAll('.post')];
    const text = new Map(posts.map(p => [p, (p.dataset.keywords + ' ' + p.textContent).toLowerCase()]));
    const topics = [...document.querySelectorAll('.filter-btn')];
    let topic = 'all';
    const apply = () => {
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
      let n = 0;
      posts.forEach(p => {
        const ok = (topic === 'all' || p.dataset.category === topic) && words.every(w => text.get(p).includes(w));
        p.hidden = !ok;
        if (ok) n++;
      });
      $('visibleArticleCount').textContent = n;
      $('noResultsBox').hidden = n > 0;
    };
    const pick = value => { topic = value; topics.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === value))); apply(); };
    topics.forEach(b => b.addEventListener('click', () => pick(b.dataset.filter)));
    search.addEventListener('input', apply);
    $('resetSearchBtn').addEventListener('click', () => { search.value = ''; pick('all'); search.focus(); });
    const q = new URLSearchParams(location.search).get('q');
    if (q) { search.value = q; }
    apply();
  }
})();
