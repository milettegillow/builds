const $ = (s, el = document) => el.querySelector(s);
const pad = (n) => String(n).padStart(2, '0');
const build = (n) => BUILDS.find((b) => b.week === n);

const make = (tag, props = {}, ...children) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.filter(Boolean));
  return el;
};

// 5.67 -> 5h40, 6.5 -> 6.5h
const time = (h) => {
  if (h == null) return '';
  const m = Math.round(h * 60);
  return m % 30 === 0 ? `${m / 60}h` : `${Math.floor(m / 60)}h${pad(m % 60)}`;
};

const stamp = () => make('span', { className: 'stamp', textContent: 'LATE' });

const screenshot = (b, sizes, eager) => {
  const box = make('span', { className: 'picture' });
  if (b.noImage) {
    box.append(make('span', { className: 'words', textContent: b.name }));
  } else {
    const img = make('img', { alt: `Screenshot of ${b.name}`, width: 1600, height: 1000 });
    img.loading = eager ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.sizes = sizes;
    img.srcset = `images/${pad(b.week)}-small.webp 800w, images/${pad(b.week)}.webp 1600w`;
    img.src = `images/${pad(b.week)}.webp`;
    box.append(img);
  }
  return box;
};

/* ---------- Cards ---------- */

const card = (b, grid, i) => {
  const fav = grid === favourites;
  const box = screenshot(b, fav ? (i ? '(max-width: 1050px) 92vw, 46vw' : '92vw') : '(max-width: 700px) 92vw, (max-width: 1050px) 46vw, 23vw', fav && !i);
  if (b.late) box.append(stamp());
  const el = make('button', { type: 'button', className: 'card' },
    box,
    make('span', { className: 'caption' },
      make('span', { textContent: b.week }),
      make('b', { textContent: b.name }),
      make('span', { textContent: time(b.hours) })),
    fav && b.lead && make('span', { className: 'lead', textContent: b.lead }));
  el.dataset.week = b.week;
  el.setAttribute('aria-expanded', 'false');
  el.addEventListener('click', () => (el.getAttribute('aria-expanded') === 'true' ? shut(true) : show(grid, b.week)));
  return el;
};

const favourites = $('.favourites');
const every = $('.every');
favourites.append(...FAVOURITES.map((n, i) => card(build(n), favourites, i)));

const orders = {
  Newest: (a, b) => b.week - a.week,
  Oldest: (a, b) => a.week - b.week,
  Longest: (a, b) => (b.hours ?? -1) - (a.hours ?? -1),
  Quickest: (a, b) => (a.hours ?? 999) - (b.hours ?? 999),
};
const sortBy = (name) => {
  shut();
  every.replaceChildren(...[...BUILDS].sort(orders[name]).map((b, i) => card(b, every, i)));
  for (const b of $('.sort').children) b.setAttribute('aria-pressed', b.textContent === name);
};
$('.sort').append(...Object.keys(orders).map((name) => {
  const b = make('button', { type: 'button', textContent: name });
  b.addEventListener('click', () => sortBy(name));
  return b;
}));

/* ---------- An opened build ---------- */

let panel = null;

const setHash = (hash) => history.replaceState(null, '', hash || location.pathname + location.search);

function shut(focus) {
  if (!panel) return;
  const from = panel.from;
  panel.remove();
  panel = null;
  from.setAttribute('aria-expanded', 'false');
  setHash('');
  if (focus) from.focus({ preventScroll: true });
}

function show(grid, week) {
  shut();
  const b = build(week);
  const from = $(`.card[data-week="${week}"]`, grid);
  const cards = [...grid.querySelectorAll('.card')];
  const at = cards.indexOf(from);

  const facts = make('dl');
  const fact = (k, v) => v && facts.append(make('div', {}, make('dt', { textContent: k }), make('dd', {}, v)));
  fact('Time', b.timeNote || time(b.hours));
  fact('My guess', b.guess);
  if (b.week < 52) fact(b.verb || 'Shipped', b.late ? stamp() : 'On time');
  fact('Built in', b.where);
  fact('Made with', b.stack);

  const close = make('button', { type: 'button', className: 'close', textContent: '×' });
  close.setAttribute('aria-label', 'Close');
  close.addEventListener('click', () => shut(true));

  const buttons = make('div', { className: 'buttons' });
  const link = (href, textContent, className = '') => href && buttons.append(make('a', { href, textContent, className, target: '_blank', rel: 'noopener' }));
  link(b.link, b.linkText || 'Try it', 'main');
  link(b.post, 'LinkedIn post');

  const step = (to, before, after) => {
    if (!to) return make('span');
    const s = make('button', { type: 'button', textContent: before + build(+to.dataset.week).name + after });
    s.addEventListener('click', () => show(grid, +to.dataset.week));
    return s;
  };

  panel = make('article', { className: 'open', tabIndex: -1 },
    close,
    make('div', { className: 'columns' },
      make('div', { className: 'left' }, screenshot(b, '(max-width: 900px) 92vw, 52vw', true), facts),
      make('div', { className: 'right' },
        make('div', { className: 'week', textContent: `Week ${b.week}` }),
        make('h3', { textContent: b.name }),
        make('div', { className: 'text' }, ...b.text.map((t) => make('p', { textContent: t }))),
        buttons.children.length && buttons)),
    b.photos.length && make('div', { className: 'photos' }, ...b.photos.map((p, i) => {
      const img = make('img', { src: `images/${p.src}`, width: p.w, height: p.h, alt: `Photo ${i + 1} from week ${b.week}, ${b.name}` });
      const btn = make('button', { type: 'button' }, img);
      btn.addEventListener('click', () => view(img));
      return btn;
    })),
    make('div', { className: 'steps' }, step(cards[at - 1], '← ', ''), step(cards[at + 1], '', ' →')));
  panel.setAttribute('aria-label', b.name);
  panel.from = from;
  from.after(panel);
  from.setAttribute('aria-expanded', 'true');
  setHash(`#week-${week}`);
  panel.focus({ preventScroll: true });
  panel.scrollIntoView({ block: 'start' });
}

/* ---------- Photo viewer ---------- */

const viewer = $('#viewer');
const view = (img) => {
  const big = $('img', viewer);
  big.src = img.src;
  big.alt = img.alt;
  viewer.showModal();
};
viewer.addEventListener('click', () => viewer.close());
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !viewer.open) shut(true);
});

/* ---------- Numbers ---------- */

const timed = BUILDS.filter((b) => b.hours != null);
const counted = timed.filter((b) => !b.overlaps);
const total = counted.reduce((sum, b) => sum + b.hours, 0);
const longest = Math.max(...timed.map((b) => b.hours));
const stats = {
  total: Math.round(total),
  average: Math.round(total / counted.length),
  long: timed.filter((b) => b.hours > 20).length,
  ontime: Math.round((100 * BUILDS.filter((b) => !b.late).length) / BUILDS.length) + '%',
};
for (const [k, v] of Object.entries(stats)) $(`[data-stat="${k}"]`).textContent = v;

$('.bars').append(...BUILDS.map((b) => {
  const bar = make('i', { className: b.hours == null ? 'none' : b.late ? 'late' : '', title: `${b.week} ${b.name} ${time(b.hours)}` });
  bar.style.height = `${b.hours == null ? 5 : (100 * b.hours) / longest}%`;
  return bar;
}));

sortBy('Newest');
const linked = location.hash.match(/^#week-(\d+)$/);
if (linked && build(+linked[1])) show(every, +linked[1]);
