/* 执笔之器：滚动推进的一小段，一个点长成整篇代码，再收回一个点 */
(() => {
  'use strict';
  const section = document.querySelector('.dots');
  if (!section) return;
  const group = section.querySelector('g');
  const words = Array.from(section.querySelectorAll('.dots__words p'));
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');

  // 每行：[起点, 长度, 是否为要改名的那一段]；要改名的段后面留出变长的空位
  const rows = [
    [[-170, 60], [-90, 120]], [[-140, 90], [-30, 50], [40, 70]],
    [[-140, 40], [-80, 32, 1], [5, 100]], [[-110, 130], [40, 50]],
    [[-110, 70], [-20, 90]], [[-170, 80], [-16, 32, 1], [66, 80]],
    [[-140, 110], [-10, 60]], [[-140, 50], [-70, 32, 1], [14, 70]],
    [[-110, 90], [0, 120]], [[-140, 32, 1], [-56, 130]], [[-170, 40], [-110, 90]]
  ];
  const segs = [];
  rows.forEach((row, i) => row.forEach(([x, len, key]) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    group.appendChild(el);
    const y = (i - 5) * 30;
    segs.push({ el, x, y, len, key: !!key, seed: y === 0 && !!key });
  }));

  // 把滚动进度里的 [from, to] 一段换算成 0～1，两头放慢
  const step = (p, from, to) => {
    const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  function draw() {
    const box = section.getBoundingClientRect();
    const run = box.height - section.firstElementChild.offsetHeight;
    const p = still.matches || run <= 0 ? 0.78 : Math.min(1, Math.max(0, -box.top / run));
    const grow = step(p, 0.1, 0.45);
    const rename = step(p, 0.62, 0.76);
    const back = step(p, 0.83, 0.96);
    const open = grow * (1 - back);
    group.setAttribute('transform', `scale(${5 - 4 * open})`);
    segs.forEach((s) => {
      const full = s.key ? s.len * (1 + rename) : s.len;
      const len = Math.max(0.01, full * open);
      // 中心那一段从正中的点长出，收起时回到正中
      const x = s.seed ? s.x * open : s.x + (s.len * (1 - open)) / 2;
      s.el.setAttribute('d', `M${x} ${s.y}h${len}`);
      s.el.style.opacity = s.seed ? 1 : open;
      s.el.classList.toggle('is-key', s.key && p > 0.48 && back < 0.5);
    });
    const now = [0.15, 0.48, 0.62, 0.83].filter((edge) => p >= edge).length;
    words.forEach((w, i) => w.classList.toggle('on', i === now));
  }

  let waiting = false;
  const ask = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; draw(); });
  };
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', ask);
  still.addEventListener('change', ask);
  draw();
})();

/* 第 03 章右侧的图：一颗胶囊缩回原位，笔触浮现并染色，起伏的一行被抚平，胶囊依次舒展（跟随滚动，带缓冲） */
(() => {
  'use strict';
  const section = document.querySelector('.know');
  if (!section) return;
  const camera = section.querySelector('.zoom__camera');
  const rest = section.querySelectorAll('.soft__rest');
  const tints = section.querySelectorAll('.soft__tint');
  const wave = section.querySelector('.soft__wave');
  const pills = Array.from(section.querySelectorAll('.soft__pill'), (el) => ({
    el,
    place: el.getAttribute('transform'),
    x: Number(el.getAttribute('transform').match(/[\d.]+/)[0]),
    rect: el.querySelector('rect'),
    old: el.querySelector('.soft__old'),
    next: el.querySelector('.soft__new')
  }));
  const tails = section.querySelectorAll('[data-tail]');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let shown = null;

  const step = (p, from, to) => {
    const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  function paint(p) {
    // 胶囊从画框正中缩回原位，全程不超出画框
    const out = step(p, 0.08, 0.36);
    camera.setAttribute('transform', `translate(${240 - 56 * out} ${135 - 90 * out}) scale(${5 ** (1 - out)}) translate(-184 -45)`);
    rest.forEach((el) => { el.style.opacity = step(p, 0.34, 0.48); });
    // 颜色从左到右、从上到下慢慢晕开
    tints.forEach((el, i) => el.classList.toggle('is-tinted', p > 0.48 + 0.015 * i));
    const height = 9 * step(p, 0.5, 0.58) * (1 - step(p, 0.62, 0.74));
    wave.setAttribute('d', `M90 225q10 ${-height} 20 0${'t20 0'.repeat(7)}`);
    wave.classList.toggle('is-tinted', height > 0.5);
    pills.forEach((pill, i) => {
      const k = step(p, 0.72 + 0.04 * i, 0.84 + 0.04 * i);
      const width = 56 + 36 * k;
      pill.rect.setAttribute('width', width);
      pill.old.setAttribute('x', width / 2);
      pill.next.setAttribute('x', width / 2);
      pill.old.setAttribute('opacity', Math.max(0, 1 - 2 * k));
      pill.next.setAttribute('opacity', Math.max(0, 2 * k - 1));
      const tail = tails[i];
      tail.setAttribute('d', tail.getAttribute('d').replace(/^M[\d.]+/, `M${pill.x + width + 16}`));
    });
  }

  let waiting = false;
  function draw() {
    waiting = false;
    const run = section.offsetHeight - section.firstElementChild.offsetHeight;
    const target = still.matches || run <= 0 ? 1 : Math.min(1, Math.max(0, -section.getBoundingClientRect().top / run));
    // 画面稍稍跟在滚动后面，动作更舒缓
    shown = shown === null || still.matches ? target : shown + (target - shown) * 0.12;
    if (Math.abs(target - shown) < 0.001) shown = target;
    paint(shown);
    if (shown !== target) ask();
  }

  function ask() {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(draw);
  }
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', ask);
  still.addEventListener('change', ask);
  draw();
})();

/* 第 01、02、04～06 章：共用的柔和动画，画面由各元素的 data-* 描述（跟随滚动，带缓冲） */
document.querySelectorAll('.zoom.soft').forEach((section) => {
  'use strict';
  const camera = section.querySelector('.zoom__camera');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const [cx, cy, zoom, begin = 0.08] = section.dataset.cam.split(',').map(Number);
  const all = (name) => Array.from(section.querySelectorAll(`[data-${name}]`));
  const nums = (text) => text.split(',').map(Number);
  const step = (p, from, to) => {
    const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  function paint(p) {
    const out = step(p, begin, begin + 0.2);
    camera.setAttribute('transform', `translate(${240 + (cx - 240) * out} ${135 + (cy - 135) * out}) scale(${zoom ** (1 - out)}) translate(${-cx} ${-cy})`);
    all('in').forEach((el) => {
      const k = step(p, ...nums(el.dataset.in));
      const [x, y] = nums(el.dataset.from || '0,8');
      el.style.opacity = k;
      el.setAttribute('transform', `translate(${x * (1 - k)} ${y * (1 - k)})`);
    });
    all('tint').forEach((el) => el.classList.toggle('is-tinted', p > Number(el.dataset.tint)));
    all('swap').forEach((el) => {
      const k = step(p, ...nums(el.dataset.swap));
      const [from, to] = nums(el.dataset.w);
      const width = from + (to - from) * k;
      el.querySelector('rect').setAttribute('width', width);
      el.querySelectorAll('text').forEach((t) => t.setAttribute('x', width / 2));
      el.querySelector('.soft__old').setAttribute('opacity', Math.max(0, 1 - 2 * k));
      el.querySelector('.soft__new').setAttribute('opacity', Math.max(0, 2 * k - 1));
    });
    all('type').forEach((el) => {
      const text = el.dataset.type;
      el.textContent = text.slice(0, Math.round(text.length * Math.min(1, p / 0.16)));
    });
  }

  let shown = null;
  let waiting = false;
  function ask() {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(draw);
  }
  function draw() {
    waiting = false;
    const run = section.offsetHeight - section.firstElementChild.offsetHeight;
    const target = still.matches || run <= 0 ? 1 : Math.min(1, Math.max(0, -section.getBoundingClientRect().top / run));
    shown = shown === null || still.matches ? target : shown + (target - shown) * 0.12;
    if (Math.abs(target - shown) < 0.001) shown = target;
    paint(shown);
    if (shown !== target) ask();
  }
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', ask);
  still.addEventListener('change', ask);
  draw();
});
