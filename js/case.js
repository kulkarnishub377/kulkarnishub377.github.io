/* Case-study pages: menu, theme, enlarged screenshots and the small figure at the top of each page. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), all = (s, r) => [...(r || document).querySelectorAll(s)];
  const nav = $('nav'), burger = $('burger'), root = document.documentElement;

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

  // Same key as the home page, so the choice carries over.
  $('themeToggle').addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* private mode: the choice lasts for this visit */ }
  });
  $('year').textContent = new Date().getFullYear();

  // A group of buttons where one is chosen; pointing at one is enough on a mouse.
  const choose = (buttons, show) => {
    const pick = b => { buttons.forEach(x => x.setAttribute('aria-pressed', String(x === b))); show(b); };
    buttons.forEach(b => {
      b.addEventListener('click', () => pick(b));
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pick(b); });
      b.addEventListener('focus', () => { if (b.matches(':focus-visible')) pick(b); });
    });
  };

  // VIDES: each line of the record points at the pixels it came from. Boxes are x, y, w, h on the 1186 x 534 crop.
  const rec = $('rec');
  if (rec) {
    const marks = all('.rec-in i', rec), W = 1186, H = 534;
    const place = b => ['seen', 'field'].forEach((k, n) => {
      const [x, y, w, h] = b.dataset[k].split(',').map(Number);
      Object.assign(marks[n].style, { left: x / W * 100 + '%', top: y / H * 100 + '%', width: w / W * 100 + '%', height: h / H * 100 + '%' });
    });
    const list = all('button', rec);
    choose(list, place);
    place(list.find(b => b.getAttribute('aria-pressed') === 'true'));
  }

  // VIDS: seven frames, one at a time.
  const view = $('view');
  if (view) {
    const pics = all('.view-pic img', view), say = $('viewSay');
    choose(all('button', view), b => {
      pics.forEach((p, i) => p.classList.toggle('on', i === +b.dataset.i));
      say.textContent = b.dataset.say;
    });
  }

  // TMCS: 26 streams, and now and then one of them raises an incident.
  const wall = $('wall');
  if (wall && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const cams = all('i', wall), out = $('wallSay');
    const rules = ['Stopped vehicle', 'Animal on road', 'Queue', 'Wrong-way driving', 'Debris', 'Pedestrian on highway', 'Parked vehicle'];
    let n = 0, seen = false, held = false;
    new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(wall);
    const stop = document.createElement('button');
    stop.type = 'button'; stop.textContent = 'Pause';
    stop.addEventListener('click', () => { held = !held; stop.textContent = held ? 'Play' : 'Pause'; });
    out.after(stop);
    setInterval(() => {
      if (!seen || held || document.hidden) return;
      n++;
      const c = (n * 11 + 7) % cams.length;
      cams.forEach((x, i) => x.classList.toggle('on', i === c));
      out.textContent = 'Camera ' + (c + 1) + ': ' + rules[n % rules.length].toLowerCase();
    }, 2600);
  }

  // Enlarged screenshots. Without a dialog the link simply opens the image.
  const dlg = $('dlg');
  if (dlg && dlg.showModal) {
    const im = dlg.querySelector('img'), cap = dlg.querySelector('p');
    all('a[data-big]').forEach(a => a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      im.src = a.href; im.alt = a.querySelector('img').alt; im.className = a.dataset.big; cap.textContent = a.title;
      dlg.showModal();
    }));
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('button')) dlg.close(); });
  }
})();
