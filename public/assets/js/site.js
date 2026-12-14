// van Vlerken — общий скрипт: Lenis + motion-kit, заголовки «Tring», флажки-перебор, шапка «Kassastrook», шторка «De Lade», курсор «Toets»,
// корзина «Bon» (localStorage), прелоадер «Kassa telt» (честный счёт), секции главной, страницы, ?demo=1 автопрогон.
import { MK } from '/assets/vendor/motion-kit.js';
const VV = window.VV || {}; window.VV = VV;
const g = window.gsap, ST = window.ScrollTrigger;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOB = matchMedia('(max-width: 900px)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const page = document.body.dataset.page;
const ss01 = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const QP = new URLSearchParams(location.search), DEMO = QP.get('demo') === '1';
g.registerPlugin(...[ST, window.Flip, window.ScrambleTextPlugin, window.DrawSVGPlugin].filter(Boolean));

// ---------- Tring: слова выскакивают из щели ----------
function splitWords(el) {
  if (el._tw) return el._tw;
  const out = [];
  const walk = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const parts = n.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
        parts.forEach(w => {
          if (!w) return;
          if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(' ')); return; }
          const o = document.createElement('span'); o.className = 'tw'; const i = document.createElement('span'); i.textContent = w; o.appendChild(i); frag.appendChild(o); out.push(i);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
  };
  walk(el); el._tw = out; el.classList.add('shine');
  const sh = document.createElement('i'); sh.className = 'tring-shine'; sh.setAttribute('aria-hidden', 'true'); el.appendChild(sh); el._sh = sh;
  return out;
}
function tring(el, on = true, quick = false) {
  const w = splitWords(el);
  g.killTweensOf(w); g.killTweensOf(el);
  if (RM) { g.set(w, { opacity: on ? 1 : 0, rotateX: 0 }); return; }
  if (!on) { g.to(w, { rotateX: 70, opacity: 0, duration: quick ? .2 : .35, stagger: .02, ease: 'power2.in' }); return; }
  const tl = g.timeline();
  tl.fromTo(w, { rotateX: -95, yPercent: 35, opacity: 0 }, { rotateX: 0, yPercent: 0, opacity: 1, duration: .75, ease: 'back.out(1.6)', stagger: .07 })
    .fromTo(el._sh, { xPercent: -120, opacity: 1 }, { xPercent: 260, duration: .55, ease: 'power2.inOut' }, '-=.25').set(el._sh, { opacity: 0 })
    .to(el, { y: 2, duration: .06, yoyo: true, repeat: 1, ease: 'power1.inOut' }, '<');
  return tl;
}
VV.tring = tring;
VV.tringCap = (cap, on) => { const h = cap.querySelector('[data-tring-cap]'); if (h) tring(h, on, true);
  const rest = $$('.cap-lbl,.cap-p,.cap-cta', cap); g.killTweensOf(rest);
  if (RM) return; on ? g.fromTo(rest, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: .6, stagger: .08, delay: .15, ease: 'power3.out' }) : g.to(rest, { opacity: 0, duration: .2 }); };

// ---------- флажки: перебор 0–9 сверху вниз, как в кассовом окошке ----------
function flip(el, delay = 0) {
  $$('.fl-c', el).forEach((c, i) => {
    const d = +c.dataset.d; if (RM) { c.textContent = d; return; }
    const roll = document.createElement('span'); roll.className = 'fl-roll';
    const n = 10 + d; for (let k = 0; k <= n; k++) { const s = document.createElement('span'); s.textContent = k % 10; roll.appendChild(s); }
    c.textContent = ''; c.appendChild(roll);
    g.fromTo(roll, { yPercent: 0 }, { yPercent: -100 * n / (n + 1), duration: 1.1 + i * .18, delay, ease: 'power3.out', onComplete: () => { c.textContent = d; } });
  });
}
VV.flipEl = el => { if (RM) return; g.fromTo(el, { yPercent: -60, opacity: .3 }, { yPercent: 0, opacity: 1, duration: .45, ease: 'back.out(2.2)' }); };

// ---------- корзина «Bon» ----------
const BON_KEY = 'vv-bon';
const bon = { get() { try { return JSON.parse(localStorage.getItem(BON_KEY)) || {}; } catch (e) { return {}; } },
  set(o) { localStorage.setItem(BON_KEY, JSON.stringify(o)); bonBadge(); document.dispatchEvent(new CustomEvent('bon')); },
  add(id, n = 1) { const o = this.get(); o[id] = Math.max(0, (o[id] || 0) + n); if (!o[id]) delete o[id]; this.set(o); },
  count() { return Object.values(this.get()).reduce((a, b) => a + b, 0); } };
VV.bon = bon;
function bonBadge() { const n = bon.count(); $$('[data-bon-count]').forEach(e => { if (e.textContent !== String(n)) { e.textContent = n; VV.flipEl(e); } e.closest('.ks-bon')?.classList.toggle('has', n > 0); }); }
function flyTo(img, btn) {
  const tgt = $('.ks-bon'); if (!tgt || RM || !img) return;
  const a = img.getBoundingClientRect(), b = tgt.getBoundingClientRect();
  const f = document.createElement('img'); f.src = img.currentSrc || img.src; f.className = 'fly'; f.alt = ''; $('.fly-layer').appendChild(f);
  g.set(f, { x: a.left + a.width / 2 - 35, y: a.top + a.height / 2 - 35, scale: 1.4 });
  g.timeline({ onComplete: () => f.remove() })
    .to(f, { x: b.left + b.width / 2 - 35, duration: .8, ease: 'power1.inOut' })
    .to(f, { y: b.top + b.height / 2 - 35, scale: .25, duration: .8, ease: 'back.in(1.4)' }, 0)
    .to(tgt, { y: 4, duration: .08, yoyo: true, repeat: 1 }, .75);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-add]'); if (!b) return;
  bon.add(b.dataset.add, 1); flyTo(b.closest('.pc')?.querySelector('img'), b);
  b.classList.add('done'); b.textContent = VV.s.added; clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('done'); b.textContent = VV.s.add; }, 1600);
});

// ---------- шапка ----------
function header() {
  const ks = $('[data-ks]'), prog = $('[data-prog]'); let lastY = 0;
  const upd = () => {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    ks.classList.toggle('is-solid', y > 40);
    ks.classList.toggle('is-hide', y > 300 && y > lastY + 2 && !document.body.classList.contains('menu-open'));
    if (y < lastY - 2) ks.classList.remove('is-hide');
    lastY = y; if (prog) prog.style.transform = `scaleX(${h > 0 ? (y / h).toFixed(4) : 0})`;
  };
  addEventListener('scroll', upd, { passive: true }); upd();
  const btn = $('.ks-menu'), menu = $('#lade-menu'), front = $('.lm-front');
  if (!btn) return;
  g.set(front, { yPercent: 105 });
  const set = open => {
    btn.setAttribute('aria-expanded', open); menu.setAttribute('aria-hidden', !open); document.body.classList.toggle('menu-open', open);
    btn.querySelector('span').textContent = open ? (VV.lang === 'nl' ? 'Sluit' : 'Close') : 'Menu';
    if (open) { menu.classList.add('is-open'); MK.lenis && MK.lenis.stop(); g.fromTo(front, { yPercent: 105 }, { yPercent: 0, duration: RM ? 0 : .55, ease: 'power4.out' }); g.from('.lm-a', { y: 30, opacity: 0, stagger: .06, delay: .2, duration: .4 }); }
    else { MK.lenis && MK.lenis.start(); g.to(front, { yPercent: 105, duration: RM ? 0 : .4, ease: 'power3.in', onComplete: () => menu.classList.remove('is-open') }); }
  };
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', e => { if (e.target === menu) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') set(false); });
}

// ---------- шторка «De Lade» ----------
function lade() {
  const L = $('.lade'), front = $('.lade-front'), name = $('[data-lade-name]');
  if (document.documentElement.classList.contains('lade-in')) {
    sessionStorage.removeItem('vv-lade');
    L.classList.add('on');
    g.fromTo(front, { yPercent: 0 }, { yPercent: -102, duration: RM ? .01 : .5, delay: .08, ease: 'power3.in', onComplete: () => { L.classList.remove('on'); document.documentElement.classList.remove('lade-in'); g.set(front, { yPercent: 102 }); } });
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute('download')) return;
    const href = a.getAttribute('href'); if (!href || href.startsWith('#') || /^(tel|mailto|https?):/.test(href)) return;
    const u = new URL(href, location.href); if (u.origin !== location.origin) return;
    if (u.pathname === location.pathname) { if (u.hash) return; }
    e.preventDefault();
    const key = Object.entries({ shop: ['/assortiment/', '/en/shop/'], lunch: ['/lunchroom/', '/en/lunchroom/'], about: ['/over-ons/', '/en/about/'], contact: ['/contact/', '/en/contact/'], home: ['/', '/en/'] }).find(([k, v]) => v.includes(u.pathname));
    name.textContent = key ? (VV.pageNames[key[0]] || 'van Vlerken') : 'van Vlerken';
    if (a.hasAttribute('hreflang')) name.textContent = a.getAttribute('hreflang') === 'en' ? 'English' : 'Nederlands';
    sessionStorage.setItem('vv-lade', '1');
    L.classList.add('on');
    if (RM) { location.href = u.href; return; }
    g.timeline({ onComplete: () => { location.href = u.href; } })
      .fromTo(front, { yPercent: 102 }, { yPercent: -1.5, duration: .55, ease: 'power4.out' })
      .to(front, { yPercent: 0, duration: .18, ease: 'power2.out' })
      .add(() => { L.classList.add('ring'); setTimeout(() => L.classList.remove('ring'), 180); }, '-=.1')
      .from('.lade-cups i', { scaleY: 0, transformOrigin: '50% 0', stagger: .04, duration: .25 }, .2);
  });
  addEventListener('pageshow', e => { if (e.persisted) { L.classList.remove('on'); g.set(front, { yPercent: 102 }); } });
}

// ---------- курсор «Toets» ----------
function cursor() {
  const c = $('.toets'); if (!c || !FINE || RM) return;
  const lbl = $('.toets-lbl', c), flag = $('.toets-flag', c);
  const x = g.quickTo(c, 'x', { duration: .25, ease: 'power3' }), y = g.quickTo(c, 'y', { duration: .25, ease: 'power3' });
  addEventListener('pointermove', e => { x(e.clientX); y(e.clientY); c.classList.add('on'); }, { passive: true });
  document.addEventListener('pointerleave', () => c.classList.remove('on'));
  document.addEventListener('pointerover', e => {
    const a = e.target.closest('a,button,[data-tilt],input,textarea');
    c.classList.toggle('press', !!a);
    const f = e.target.closest('[data-flag]'); c.classList.toggle('flag', !!f); if (f) flag.textContent = f.dataset.flag.toUpperCase();
  });
  VV.cursorLabel = t => { c.classList.toggle('lbl', !!t); if (t) lbl.textContent = t; };
}

// ---------- прелоадер «Kassa telt» (только главная, первый визит за сессию) ----------
function preloader(tasks) {
  const pre = $('[data-pre]'); if (!pre) return Promise.resolve();
  const seen = sessionStorage.getItem('vv-pre') && !DEMO;
  if (seen || RM) { pre.remove(); return Promise.resolve(); }
  sessionStorage.setItem('vv-pre', '1');
  document.documentElement.style.overflow = 'hidden';
  const pf = $$('[data-pf]', pre); let shown = 0, target = 0, done = false, t0 = performance.now(), skip = false;
  const prog = {}; const setP = (k, v) => { prog[k] = v; target = Object.entries(tasks).reduce((a, [kk, w]) => a + w * (prog[kk] || 0), 0); };
  const show = v => { const s = String(Math.round(v)).padStart(3, '0'); pf.forEach((e, i) => { if (e.textContent !== s[i]) e.textContent = s[i]; }); };
  const sk = () => { if (performance.now() - t0 > 1000) skip = true; };
  ['wheel', 'touchstart', 'click', 'keydown'].forEach(ev => addEventListener(ev, sk, { passive: true }));
  return { setP, run: () => new Promise(res => {
    let last = performance.now();
    (function tick(now) {
      const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
      shown = Math.min(target * 100, shown + dt * 140);   // медленный кадр двигает счётчик максимум на 1/30 с
      show(shown);
      if ((shown >= 99.5 || skip || now - t0 > 9000) && !done) {
        done = true; show(100);
        ['wheel', 'touchstart', 'click', 'keydown'].forEach(ev => removeEventListener(ev, sk));
        document.documentElement.style.overflow = '';
        g.timeline({ onComplete: () => { pre.remove(); res(); } })
          .to(pf, { yPercent: -18, duration: .12, stagger: .05, yoyo: true, repeat: 1, ease: 'power2.out' })
          .to('.pre-mid', { opacity: 0, scale: .96, duration: .3 })
          .to('.pre-shut--t', { yPercent: -101, duration: .8, ease: 'expo.inOut' }, '-=.1')
          .to('.pre-shut--b', { yPercent: 101, duration: .8, ease: 'expo.inOut' }, '<');
        return;
      }
      requestAnimationFrame(tick);
    })(last);
  }) };
}

// ---------- секции главной ----------
async function home() {
  const P = preloader({ fonts: .1, film: .3, three: .6 });
  const fontsP = document.fonts.ready.then(() => P.setP && P.setP('fonts', 1));
  const { initFilm } = await import('/assets/js/film.js');
  const film = initFilm($('#film'), VV);
  film.ready.then(() => P.setP && P.setP('film', 1));
  // 3D
  const ksec = $('#kassa'), kcv = $('.kassa-cv', ksec), iris = $('.kassa-iris', ksec), kb = $('[data-kb]');
  const kps = $$('[data-kp]', ksec), labels = $$('.klabel', ksec);
  const iris2 = document.createElement('div'); iris2.className = 'kassa-iris2'; iris2.setAttribute('aria-hidden', 'true');
  Object.assign(iris2.style, { position: 'absolute', inset: 0, background: '#E7DCC6', zIndex: 5, pointerEvents: 'none', clipPath: 'circle(0% at 50% 42%)' });
  $('.kassa-stick', ksec).appendChild(iris2);
  let kp = 'intro';
  const onFrame = (p, B) => {
    const r = Math.max(0, 1 - p / .07) ;   // ирис открывается из точки
    iris.style.clipPath = 'none';
    iris.style.opacity = r > 0 ? 1 : 0;
    iris.style.webkitMaskImage = iris.style.maskImage = `radial-gradient(circle at 50% 46%, transparent ${(1 - r) * 120}%, #000 ${(1 - r) * 120 + .5}%)`;
    const c = Math.max(0, (p - .975) / .025); const bx = B ? B.bx.toFixed(1) : 50, by = B ? B.by.toFixed(1) : 42; iris2.style.clipPath = c > 0 ? `circle(${(c * c * 150).toFixed(2)}% at ${bx}% ${by}%)` : 'circle(0% at 50% 50%)';
    if (kb) kb.style.transform = `scaleY(${p.toFixed(4)})`;
    const T0 = .34, TD = .105;
    let id = p < T0 ? 'intro' : p < T0 + TD * 4 ? 't' + Math.min(3, Math.floor((p - T0) / TD)) : p > .87 ? 'end' : 'none';
    if (id !== kp) { kps.forEach(e => e.classList.toggle('is-on', e.dataset.kp === id)); const on = kps.find(e => e.dataset.kp === id); if (on) { const h = $('.kp-h', on); h && tring(h); } kp = id; }
  };
  const names = VV.lang === 'nl' ? ['Kast', 'Toetsen', 'Vlaggen', 'Zwengel', 'Lade', 'Bel', 'Marmer'] : ['Case', 'Keys', 'Flags', 'Crank', 'Drawer', 'Bell', 'Marble'];
  import('/assets/js/kassa3d.js').then(({ initKassa }) => initKassa({ canvas: kcv, mode: 'full', section: ksec, labels, partNames: names, onFrame,
    onHover: n => VV.cursorLabel && VV.cursorLabel(n), onProgress: f => P.setP && P.setP('three', f) }))
    .catch(err => { console.info('3D niet beschikbaar:', err.message); ksec.classList.add('no3d'); P.setP && P.setP('three', 1); });
  if (P.run) await P.run();
  // hero-заголовок
  const h = $('.cap.is-on [data-tring-cap]'); if (h) tring(h);
  // OASE — слова загораются скрабом
  $$('[data-words]').forEach(p => { const w = $$('.w', p); g.to(w, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: p, start: 'top 75%', end: 'bottom 35%', scrub: true } }); });
  // VITRINE — прогресс горизонтальной ленты + курсор «Scroll →»
  const vit = $('.vit'), vprog = $('[data-vprog]');
  if (vit && vprog && !MOB) { const tr = $('.track', vit); ST.create({ trigger: vit, start: 'top top', end: () => '+=' + (tr.scrollWidth - innerWidth), onUpdate: s => vprog.style.transform = `scaleX(${s.progress.toFixed(4)})` }); }
  if (vit) { vit.addEventListener('pointerenter', () => VV.cursorLabel && VV.cursorLabel(vit.dataset.cursorLabel)); vit.addEventListener('pointerleave', () => VV.cursorLabel && VV.cursorLabel(null)); }
  // VITRINE → OASE: ящик «De Lade» выдвигается к зрителю — ореховая рама + латунная ручка, наклон и масштаб схлопываются скраб-скроллом
  const oase = $('.oase'), rail = $('.oase-rail');
  if (oase && !RM) ST.create({ trigger: oase, start: 'top bottom', end: 'top 10%', scrub: true, onUpdate: s => {
    const k = 1 - ss01(s.progress);
    oase.style.transform = `perspective(1400px) rotateX(${(k * 24).toFixed(2)}deg) scale(${(1 - k * .32).toFixed(4)})`;
    oase.style.boxShadow = `inset 0 0 0 ${(k * 46).toFixed(1)}px #3c2617, inset 0 ${(k * 60).toFixed(1)}px 0 ${(k * 46).toFixed(1)}px rgba(0,0,0,.25)`;
    oase.style.borderRadius = (k * 18).toFixed(1) + 'px';
    rail.style.opacity = (k > .02 ? 1 : 0); rail.style.transform = `translateY(${(k * 10).toFixed(1)}px)`;
  } });
  // CIJFERS — вход «щелью», столбики, флажки
  const cij = $('.cijfers');
  if (!RM) g.fromTo(cij, { clipPath: 'inset(46% 0% 46% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: cij, start: 'top bottom', end: 'top 25%', scrub: true } });
  ST.create({ trigger: cij, start: 'top 60%', once: true, onEnter: () => { $$('.cij-big [data-flip]', cij).forEach((f, i) => flip(f, i * .3)); g.from('.bar i', { scaleX: 0, stagger: .1, duration: 1.2, ease: 'power3.out' }); } });
  // CIJFERS → KOM LANGS: диагональная шторка слева направо
  const langs = $('.langs');
  if (langs && !RM) g.fromTo(langs, { clipPath: 'polygon(0% 0%, 0% 0%, -30% 100%, 0% 100%)' }, { clipPath: 'polygon(0% 0%, 130% 0%, 100% 100%, 0% 100%)', ease: 'none', scrollTrigger: { trigger: langs, start: 'top bottom', end: 'top 30%', scrub: true } });
  // KOM LANGS — карта рисуется
  const line = $('.smap [data-draw]');
  if (line && window.DrawSVGPlugin && !RM) g.from(line, { drawSVG: '0%', ease: 'none', scrollTrigger: { trigger: '.smap', start: 'top 80%', end: 'center 50%', scrub: true } });
  // demo
  if (DEMO) demo();
}

// ---------- ?demo=1: детерминированный прогон главной для записи ----------
function demo() {
  const L = MK.lenis; const D = window.__demo = { t: 0, done: false };
  const film = $('#film'), ks = $('#kassa');
  const yF = film.offsetTop + film.offsetHeight - innerHeight, yK = ks.offsetTop + ks.offsetHeight - innerHeight, yEnd = document.documentElement.scrollHeight - innerHeight;
  const steps = [[yF, 30], [yK, 26], [yEnd, 18]]; let i = 0; const t0 = performance.now();
  (function next() {
    if (i >= steps.length) { D.done = true; return; }
    const [y, d] = steps[i++];
    if (L) L.scrollTo(y, { duration: d, easing: x => x, onComplete: next, lock: true, force: true });
    else { g.to(window, { duration: d, ease: 'none', onUpdate() {}, onComplete: next }); window.scrollTo(0, y); }
  })();
  (function tk() { D.t = (performance.now() - t0) / 1000; if (!D.done) requestAnimationFrame(tk); })();
}

// ---------- общие: футер, часы, флажки ----------
function common() {
  $$('[data-tring]').forEach(el => { splitWords(el); if (RM) return; g.set(el._tw, { opacity: 0 }); ST.create({ trigger: el, start: 'top 86%', once: true, onEnter: () => tring(el) }); });
  $$('[data-flip]').forEach(el => { if (el.closest('.cijfers')) return; ST.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => flip(el) }); });
  // сегодня в таблице часов (Europe/Amsterdam)
  try { const wd = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', weekday: 'short' }).format(new Date()); const idx = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(wd);
    $$(`.hr[data-day="${idx}"]`).forEach(e => e.classList.add('today')); } catch (e) {}
  // футер: буквы поднимаются, флажки 1·1·6 выпрыгивают
  const ft = $('[data-ft]');
  if (ft && !RM) {
    g.fromTo($$('.ft-big span', ft), { yPercent: 105, rotate: 6 }, { yPercent: 0, rotate: 0, stagger: .06, ease: 'none', scrollTrigger: { trigger: ft, start: 'top 85%', end: 'center 70%', scrub: true } });
    ST.create({ trigger: ft, start: 'top 70%', once: true, onEnter: () => g.fromTo($$('.ff', ft), { scaleY: 0, y: 40 }, { scaleY: 1, y: 0, duration: .6, stagger: .12, ease: 'back.out(2)' }) });
  }
  // блик карточек за курсором
  $$('.pc-img').forEach(el => el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); el.style.setProperty('--gx', ((e.clientX - r.left) / r.width * 100) + '%'); el.style.setProperty('--gy', ((e.clientY - r.top) / r.height * 100) + '%'); }));
}

// ---------- assortiment: Flip-фильтр, bon, оформление ----------
function shop() {
  const grid = $('[data-grid]'), tabs = $$('[data-filter]');
  tabs.forEach(t => t.addEventListener('click', () => {
    const f = t.dataset.filter; const state = window.Flip ? Flip.getState('.sh-grid .pc') : null;
    tabs.forEach(x => { x.classList.toggle('is-on', x === t); x.setAttribute('aria-pressed', x === t); });
    $$('.pc', grid).forEach(c => c.classList.toggle('is-hidden', f !== 'all' && c.dataset.cat !== f && c.dataset.cat !== 'all'));
    if (state && !RM) Flip.from(state, { duration: .6, ease: 'power3.inOut', scale: true, absolute: true, onEnter: el => g.fromTo(el, { opacity: 0, scale: .9 }, { opacity: 1, scale: 1, duration: .5 }), onLeave: el => g.to(el, { opacity: 0, scale: .9, duration: .3 }) });
    ST.refresh();
  }));
  const list = $('[data-bon-list]'), total = $('[data-bon-total]'), S = VV.s;
  const render = () => {
    const o = bon.get(), ids = Object.keys(o);
    list.innerHTML = ids.length ? ids.map(id => `<li data-id="${id}"><span class="bi-n">${VV.products[id]?.name || id}</span><span class="bi-q"><button type="button" data-q="-1" aria-label="−">−</button><b aria-label="${S.qty}">${o[id]}</b><button type="button" data-q="1" aria-label="+">+</button></span><button type="button" class="bi-x" data-x>${S.remove}</button></li>`).join('') : `<li class="empty">${S.bon_empty}</li>`;
    total.textContent = bon.count();
  };
  list.addEventListener('click', e => { const li = e.target.closest('li[data-id]'); if (!li) return; const id = li.dataset.id;
    if (e.target.closest('[data-q]')) bon.add(id, +e.target.closest('[data-q]').dataset.q); if (e.target.closest('[data-x]')) { const o = bon.get(); delete o[id]; bon.set(o); } });
  document.addEventListener('bon', render); render();
  // мини-чек внизу: виден, когда на bon что-то есть и форма не на экране
  const mb = $('[data-minibon]'); let bonVis = false;
  let lastSY = scrollY, goingDown = false;
  addEventListener('scroll', () => { const d = scrollY - lastSY; if (Math.abs(d) > 6) { goingDown = d > 0; lastSY = scrollY; mbUp(); } }, { passive: true });
  const mbUp = () => mb && mb.classList.toggle('on', bon.count() > 0 && !bonVis && !goingDown);
  new IntersectionObserver(([e]) => { bonVis = e.isIntersecting; mbUp(); }, { threshold: .15 }).observe($('#bon'));
  document.addEventListener('bon', () => { goingDown = false; mbUp(); }); mbUp();
  mb && mb.addEventListener('click', e => { e.preventDefault(); MK.lenis ? MK.lenis.scrollTo('#bon', { offset: -70 }) : $('#bon').scrollIntoView(); setTimeout(() => form.elements.name.focus({ preventScroll: true }), 900); });
  const form = $('[data-bon-form]'), err = $('[data-err]'), ok = $('[data-ok]');
  const text = () => { const o = bon.get(), fd = new FormData(form);
    return [S.order_head + ' — Heuvelstraat 116, Tilburg', ...Object.keys(o).map(id => `• ${o[id]} × ${VV.products[id]?.name || id}`), '', `${S.form_name}: ${fd.get('name')}`, `${S.form_phone}: ${fd.get('phone')}`, `${S.form_when}: ${fd.get('when')}`, fd.get('note') ? `${S.form_note}: ${fd.get('note')}` : ''].filter(Boolean).join('\n'); };
  const valid = () => {
    err.textContent = ''; ok.textContent = '';
    if (!bon.count()) { err.textContent = S.form_err_empty; return false; }
    let good = true; ['name', 'phone', 'when'].forEach(n => { const i = form.elements[n]; const v = i.value.trim().length > 1 && (n !== 'phone' || /^[0-9+ ()-]{8,}$/.test(i.value.trim())); i.classList.toggle('invalid', !v); i.setAttribute('aria-invalid', !v); if (!v) good = false; });
    if (!good) err.textContent = S.form_err; return good;
  };
  const copy = async () => { const t = text(); try { await navigator.clipboard.writeText(t); } catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) {} ta.remove(); } ok.textContent = S.copied; };
  form.addEventListener('submit', async e => { e.preventDefault(); if (!valid()) return; await copy(); setTimeout(() => { location.href = 'tel:' + VV.tel; }, 400); });
  $('[data-act="copy"]', form).addEventListener('click', async () => { if (!valid()) return; await copy(); });
}

// ---------- over ons: idle-касса, клавиши, ручка ----------
function about() {
  const wrap = $('.ab-3d'), cv = $('.kassa-cv--idle');
  if (cv) {
    let sp = 0; ST.create({ trigger: '.ab-hero', start: 'top top', end: 'bottom top', onUpdate: s => sp = s.progress });
    const names = VV.lang === 'nl' ? ['Kast', 'Toetsen', 'Vlaggen', 'Zwengel', 'Lade', 'Bel', 'Marmer'] : ['Case', 'Keys', 'Flags', 'Crank', 'Drawer', 'Bell', 'Marble'];
    import('/assets/js/kassa3d.js').then(({ initKassa }) => initKassa({ canvas: cv, mode: 'idle', spin: () => -.5 + sp * 1.6 + performance.now() / 1000 * .12 % 6.283, getP: () => 0, partNames: names, onHover: n => VV.cursorLabel && VV.cursorLabel(n) }))
      .catch(() => wrap.classList.add('no3d'));
  }
  $$('.key').forEach((k, i) => ST.create({ trigger: k, start: 'top 80%', once: true, onEnter: () => { setTimeout(() => { k.classList.add('down'); setTimeout(() => k.classList.remove('down'), 260); }, i * 140); } }));
  const cr = $('[data-crank]');
  if (cr) {
    const arm = $('.crank-arm', cr), fl = $('[data-crank-words]', cr), words = fl.dataset.crankWords.split('|'); let cur = 0;
    ST.create({ trigger: cr, start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: s => {
      arm.style.transform = `rotate(${(s.progress * 360 * (words.length - 1)).toFixed(1)}deg)`;
      const i = Math.min(words.length - 1, Math.floor(s.progress * words.length));
      if (i !== cur) { cur = i; if (window.ScrambleTextPlugin && !RM) g.to(fl, { duration: .5, scrambleText: { text: words[i], chars: '0123456789', speed: .6 } }); else fl.textContent = words[i]; VV.flipEl(fl); }
    } });
  }
}

// ---------- старт ----------
(async function start() {
  if (MOB) $$('[data-horizontal]').forEach(e => e.removeAttribute('data-horizontal'));
  lade(); header(); cursor(); bonBadge();
  MK.init({ three: false });
  if (RM) { document.documentElement.classList.add('rm'); }
  common();
  if (page === 'home') await home();
  if (page === 'shop') shop();
  if (page === 'about') about();
  if (location.hash) { const t = $(location.hash); if (t) setTimeout(() => MK.lenis ? MK.lenis.scrollTo(t, { offset: -70, immediate: true }) : t.scrollIntoView(), 300); }
  addEventListener('load', () => ST.refresh());
})();
