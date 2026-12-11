/* BORODACH — франшиза, v2. Сцены, привязанные к прокрутке, калькулятор, мелкие реакции. */
(window as any).__fr = 1;
const root = document.documentElement;
const still = () => root.classList.contains('still');
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T | null;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll(s)) as T[];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rub = (n: number) => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ');
const mln = (n: number) => (n / 1e6).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + ' млн ₽';
const hh = () => parseFloat(getComputedStyle(root).getPropertyValue('--hh')) || 82;

function tween(from: number, to: number, render: (v: number) => void, ms = 900, delay = 0) {
  if (still() || from === to) { render(to); return; }
  const t0 = performance.now() + delay;
  const step = (now: number) => {
    const k = clamp((now - t0) / ms);
    render(from + (to - from) * (1 - Math.pow(1 - k, 4)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function countUp(el: HTMLElement, delay = 0) {
  const to = parseFloat(el.dataset.count || '0');
  const dec = parseInt(el.dataset.dec || '0', 10);
  const fmt = (v: number) => dec ? v.toLocaleString('ru-RU', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : rub(v);
  tween(0, to, (v) => (el.textContent = fmt(v)), 1400, delay);
}
function onSeen(els: Element[], cb: (el: HTMLElement) => void, margin = '0px 0px -12% 0px') {
  if (!('IntersectionObserver' in window)) { els.forEach((e) => cb(e as HTMLElement)); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); cb(e.target as HTMLElement); } }), { rootMargin: margin });
  els.forEach((e) => io.observe(e));
}
/* прогресс закреплённого блока: 0 — верх блока у шапки, 1 — низ блока у низа экрана */
function pinRun(el: HTMLElement) { return el.getBoundingClientRect().height - (innerHeight - hh()); }
function pinProgress(el: HTMLElement) {
  const run = pinRun(el);
  return run > 0 ? clamp((hh() - el.getBoundingClientRect().top) / run) : 0;
}

/* ---------- шапка ---------- */
const head = $('#fhead');
const menu = $('.fh__menu');
const nav = $('#fnav');
function setMenu(open: boolean) { menu?.setAttribute('aria-expanded', String(open)); head?.classList.toggle('open', open); }
menu?.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
nav?.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) setMenu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && head?.classList.contains('open')) { setMenu(false); menu?.focus(); } });
const navLinks = nav ? $$<HTMLAnchorElement>('a', nav) : [];
const spy = navLinks.map((a) => [a, $(a.hash)] as const).filter((x): x is readonly [HTMLAnchorElement, HTMLElement] => !!x[1]);

/* ---------- показ при прокрутке ---------- */
onSeen($$('[data-rv], .fr-h2'), (el) => el.classList.add('in'));
onSeen($$('[data-scene], .fr-rail'), (el) => el.classList.add('play'), '0px 0px -20% 0px');
onSeen($$('[data-count]'), (el) => countUp(el));

/* ---------- манифест: слова темнеют по мере прокрутки ---------- */
const man = $('[data-words]');
const words = man ? $$('.w', man) : [];
function manifest() {
  if (!man) return;
  const r = man.getBoundingClientRect();
  const p = clamp((innerHeight * .85 - r.top) / (r.height + innerHeight * .35));
  const n = Math.round(p * words.length);
  words.forEach((w, i) => w.classList.toggle('on', i < n));
}

/* ---------- формула: лента едет вбок ---------- */
const rail = $('[data-rail]');
const track = rail ? $('[data-track]', rail) : null;
let railRun = 0;
function railSize() {
  if (!rail || !track) return;
  const pin = innerWidth >= 900 && !still();
  rail.classList.toggle('is-pinned', pin);
  if (!pin) { rail.style.removeProperty('--rail-h'); track.style.removeProperty('--tx'); return; }
  railRun = Math.max(0, track.scrollWidth - innerWidth);
  rail.style.setProperty('--rail-h', `${railRun + innerHeight}px`);
}
function railTick() {
  if (!rail || !track) return;
  if (rail.classList.contains('is-pinned')) {
    const p = pinProgress(rail);
    track.style.setProperty('--tx', String(Math.round(p * railRun)));
    rail.style.setProperty('--rp', String(.12 + p * .88));
  } else {
    const max = track.scrollWidth - track.clientWidth;
    rail.style.setProperty('--rp', String(max > 0 ? .12 + .88 * track.scrollLeft / max : 1));
  }
}
track?.addEventListener('scroll', railTick, { passive: true });

/* ---------- шаги по неделям ---------- */
type Step = [string, string, string, string, string, number, number];
const stData: Step[] = JSON.parse($('#st-data')?.textContent || '[]');
const stPin = $('[data-weeks]');
const gantt = $('.fr-gantt');
const rows = $$('.fr-gantt__row');
const wkEl = $('[data-wk]');
const wkLbl = $('[data-wk-label]');
const nowBox = $('[data-now]');
let stKey = '';
function stRender(wk: number) {
  gantt?.style.setProperty('--wk', wk.toFixed(3));
  const w = Math.min(16, Math.floor(wk));
  if (wkEl) wkEl.textContent = String(w);
  const active: number[] = [];
  rows.forEach((r, i) => {
    const s = stData[i]; if (!s) return;
    const start = s[5], dur = s[6];
    const f = dur ? clamp((wk - start) / dur) : wk >= start ? 1 : 0;
    r.style.setProperty('--f', f.toFixed(3));
    const now = dur ? wk >= start && wk < start + dur : wk >= start;
    r.classList.toggle('now', now);
    r.classList.toggle('done', f >= 1 && !now);
    if (now) active.push(i);
  });
  const lead = active.length ? active.reduce((m, i) => (stData[i][5] >= stData[m][5] ? i : m), active[0]) : -1;
  if (wkLbl) wkLbl.textContent = wk >= 16 ? 'Первые гости' : wk < .4 ? 'Подписываем договор' : lead >= 0 ? stData[lead][0] : '';
  const key = active.join(',');
  if (key !== stKey && nowBox) {
    stKey = key;
    const s = lead >= 0 ? stData[lead] : null;
    const rest = active.filter((i) => i !== lead).map((i) => stData[i][0]);
    nowBox.innerHTML = (s ? `<div class="fr-now"><b>${lead + 1}. ${s[0]}</b><dl><dt>Вы</dt><dd>${s[2]}</dd><dt>Мы</dt><dd>${s[3]}</dd></dl></div>` : '')
      + (rest.length ? `<p class="fr-par">Параллельно идут: <b>${rest.join(', ')}</b></p>` : '');
  }
}
function stTick() { if (stPin) stRender(still() ? 16 : pinProgress(stPin) * 16); }

/* ---------- кому подходит ---------- */
const fitLis = $$('[data-fit]');
const fitImgs = $$('.fr-fit__ph img');
function fitTick() {
  if (!fitLis.length) return;
  const mid = innerHeight * .55;
  let best = 0;
  fitLis.forEach((li, i) => { if (li.getBoundingClientRect().top < mid) best = i; });
  fitLis.forEach((li, i) => li.classList.toggle('on', i <= best));
  fitImgs.forEach((im, i) => im.classList.toggle('on', i === best));
}

/* ---------- общий цикл прокрутки ---------- */
let ticking = false;
function frame() {
  ticking = false;
  const max = root.scrollHeight - innerHeight;
  head?.style.setProperty('--p', String(max > 0 ? scrollY / max : 0));
  let cur: HTMLAnchorElement | null = null;
  for (const [a, s] of spy) if (s.getBoundingClientRect().top < innerHeight * .4) cur = a;
  navLinks.forEach((a) => a === cur ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  manifest(); railTick(); stTick(); fitTick();
}
function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { railSize(); onScroll(); });
railSize();
if (still()) words.forEach((w) => w.classList.add('on'));
frame();

/* ---------- калькулятор ---------- */
const CITY: Record<string, { rent: number; inv: number; pay: number }> = {
  m: { rent: 260000, inv: 3400000, pay: 1.15 }, r: { rent: 150000, inv: 2700000, pay: 1 }, s: { rent: 90000, inv: 2500000, pay: .88 },
};
const cityEl = $<HTMLSelectElement>('#city');
const loadEl = $<HTMLInputElement>('#load');
const chkEl = $<HTMLInputElement>('#chk');
const mgrEl = $<HTMLSelectElement>('#mgr');
const bars = $('#bars');
const flag = $('#flag');
const zero = $('.fr-chart__zero');
const att = $('#att');
const calcOut = $('.fr-calc__out');
let chairs = 4, scn = 1, calcN = 0;
const last = { prof: 0, pb: 0, inv: 0 };

if (bars) bars.innerHTML = Array.from({ length: 36 }, (_, m) => `<i style="--m:${m}"><b></b></i>`).join('');
const barEls = bars ? $$('i', bars) : [];

function model(load: number) {
  const c = CITY[cityEl?.value || 'r'];
  const chk = clamp(Number(chkEl?.value) || 1700, 500, 6000);
  const mg = mgrEl?.value === '1';
  const rev = chairs * 12 * 30 * (load / 100) * (60 / 45) * chk;
  const net = 46000, other = 45000;
  const barbers = rev * .45, mat = rev * .06;
  const admin = (70000 + (mg ? 90000 : 0)) * c.pay;
  const fixed = c.rent + admin + other + net;
  const prof = rev - barbers - mat - fixed;
  const inv = c.inv + (chairs - 4) * 300000;
  let acc = 0, pb = 0;
  const cum: number[] = [];
  for (let k = 1; k <= 60; k++) {
    const f = Math.min(1, .3 + .7 * k / 18);
    acc += rev * f * (1 - .51) - fixed;
    if (k <= 36) cum.push(acc - inv);
    if (!pb && acc >= inv) pb = k;
  }
  const parts: [string, number][] = [['Барберы, 45%', barbers], ['Аренда', c.rent], [mg ? 'Администраторы и управляющий' : 'Администраторы', admin], ['Материалы, 6%', mat], ['Роялти и маркетинг сети', net], ['Прочее', other]];
  return { rev, prof, inv, pb, cum, parts };
}

function calc() {
  const base = Number(loadEl?.value || 55);
  const load = clamp(base + [-15, 0, 12][scn], 35, 85);
  loadEl?.style.setProperty('--f', `${((base - 35) / 45) * 100}%`);
  const lv = $('#loadv'); if (lv) lv.textContent = `${base}%`;
  const m = model(load);
  const cl = $('#cLoad'); if (cl) cl.textContent = String(load);
  const pEl = $('#cProf'), pbEl = $('#cPb'), iEl = $('#cInv');
  const sign = (v: number) => `${v < 0 ? '−' : ''}${rub(Math.abs(v))} ₽`;
  tween(calcN ? last.prof : m.prof, m.prof, (v) => { if (pEl) pEl.textContent = `≈ ${sign(Math.round(v / 1000) * 1000)}`; }, 700);
  if (pbEl) {
    if (m.pb) tween(calcN && last.pb ? last.pb : m.pb, m.pb, (v) => (pbEl.textContent = `${Math.round(v)} мес.`), 700);
    else pbEl.textContent = 'больше 5 лет';
  }
  tween(calcN ? last.inv : m.inv, m.inv, (v) => { if (iEl) iEl.textContent = mln(v); }, 700);
  Object.assign(last, { prof: m.prof, pb: m.pb, inv: m.inv });

  /* график: столбик = накоплено минус вложения; ноль — момент, когда вложения вернулись */
  const lo = Math.min(0, ...m.cum), hi = Math.max(0, ...m.cum);
  const span = hi - lo || 1;
  const z = -lo / span;
  const zb = `calc((100% - 24px) * ${z.toFixed(4)} + 24px)`;
  if (zero) zero.style.bottom = zb;
  barEls.forEach((el, i) => {
    const v = m.cum[i];
    const h = (Math.abs(v) / span) * 100;
    const b = el.firstElementChild as HTMLElement;
    b.style.height = `${Math.max(h, .8)}%`;
    b.style.bottom = `${(v >= 0 ? z * 100 : z * 100 - h).toFixed(2)}%`;
    el.classList.toggle('pos', v >= 0 && i + 1 !== m.pb);
    el.classList.toggle('pb', i + 1 === m.pb);
  });
  const yT = $('#yTop'), yB = $('#yBot');
  const short = (v: number) => `${v < 0 ? '−' : '+'}${(Math.abs(v) / 1e6).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} млн`;
  if (yT) yT.textContent = hi > 0 ? short(hi) : '';
  if (yB) yB.textContent = lo < 0 ? short(lo) : '';
  if (flag) {
    const inRange = m.pb > 0 && m.pb <= 36;
    flag.style.opacity = inRange ? '1' : '0';
    if (inRange) {
      flag.style.left = `calc(64px + (100% - 64px) * ${((m.pb - .5) / 36).toFixed(4)})`;
      flag.style.bottom = zb;
      const b = $('b', flag); if (b) b.textContent = `${m.pb}-й мес. — в ноль`;
      flag.classList.toggle('l', m.pb > 22);
    }
  }
  $('#chart')?.setAttribute('aria-label', m.pb ? `Накопленный результат по месяцам: вложения окупаются на ${m.pb}-й месяц` : 'Накопленный результат по месяцам: за 3 года вложения не окупаются');

  const parts = $('#parts');
  if (parts) {
    const mx = m.rev || 1;
    const row = (t: string, v: number, c = '') => `<div class="${c}"><dt>${t}</dt><i><b style="--w:${clamp(v / mx).toFixed(3)}"></b></i><dd>${sign(v)}</dd></div>`;
    parts.innerHTML = row('Выручка', m.rev) + m.parts.map(([t, v]) => row(t, v)).join('') + row('Прибыль', m.prof, 'p');
  }
  if (att) {
    att.textContent = `К заявке приложим ваш расчёт: ${cityEl?.selectedOptions[0]?.text.toLowerCase()}, ${chairs} кресла, загрузка ${load}%, чек ${rub(Number(chkEl?.value) || 0)} ₽.`;
    if (calcN) { att.classList.remove('upd'); void att.offsetWidth; att.classList.add('upd'); }
  }
  calcN++;
}
function seg(el: HTMLElement | null, onPick: (btn: HTMLButtonElement) => void) {
  if (!el) return;
  const btns = $$<HTMLButtonElement>('button', el);
  btns.forEach((b, i) => b.addEventListener('click', () => {
    btns.forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    el.style.setProperty('--k', String(i));
    onPick(b);
  }));
}
seg($('#chairs'), (b) => { chairs = Number(b.textContent); calc(); });
seg($('#scn'), (b) => { scn = Number(b.dataset.s); calc(); });
[cityEl, mgrEl].forEach((e) => e?.addEventListener('change', calc));
loadEl?.addEventListener('input', calc);
chkEl?.addEventListener('input', calc);
calc();
if (calcOut) onSeen([calcOut], () => calcOut.classList.add('in'));

/* ---------- риски: открыт один ---------- */
const risks = $$('.fr-risk');
risks.forEach((r) => $('.fr-risk__btn', r)?.addEventListener('click', () => {
  const open = !r.classList.contains('open');
  risks.forEach((x) => { x.classList.remove('open'); $('.fr-risk__btn', x)?.setAttribute('aria-expanded', 'false'); });
  if (open) { r.classList.add('open'); $('.fr-risk__btn', r)?.setAttribute('aria-expanded', 'true'); }
}));

/* ---------- заявка ---------- */
const form = $<HTMLFormElement>('#lead');
form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $<HTMLButtonElement>('button[type="submit"]', form);
  const status = $('#ok');
  if (!button || !status || button.disabled) return;

  const payload = new FormData(form);
  if (att?.textContent) payload.set('calculation', att.textContent);
  button.disabled = true;
  status.hidden = false;
  status.textContent = 'Отправляем заявку…';

  try {
    const response = await fetch(form.action, {
      method: 'POST',
      body: payload,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error('Lead submission failed');
    form.reset();
    status.textContent = 'Заявка отправлена.';
  } catch {
    status.textContent = 'Заявка не отправилась. Попробуйте ещё раз.';
  } finally {
    button.disabled = false;
  }
});

/* ---------- подвал ---------- */
const foot = $('[data-foot]');
if (foot) onSeen([foot], () => foot.classList.add('is-in'), '0px 0px -10% 0px');
