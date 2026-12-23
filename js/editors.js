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

/* 第 01 章右侧的图：随滚动从一个孔，拉远到一张卡，再到一大叠卡 */
(() => {
  'use strict';
  const section = document.querySelector('.punch');
  if (!section) return;
  const camera = section.querySelector('.punch__camera');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';
  const deck = document.createElementNS(NS, 'g');
  camera.appendChild(deck);

  function add(d, x, y, isKey) {
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', d);
    el.setAttribute('transform', `translate(${x} ${y})`);
    deck.appendChild(el);
    if (isKey) el.dataset.key = '';
  }
  // 周围 5×5 的卡片；固定的几张也用到了 NAME
  for (let r = -2; r <= 2; r += 1) {
    for (let c = -2; c <= 2; c += 1) {
      if (!r && !c) continue;
      const n = (r + 2) * 5 + c + 2;
      const holes = Array.from({ length: 8 }, (_, k) => `M${80 + 38 * k} ${40 + 17 * ((n * 3 + k * 5) % 12)}v8`).join('');
      add('M22 36L50 8H458V258H22Z', c * 500, r * 290, false);
      add(holes, c * 500, r * 290, [1, 8, 11, 17, 23].includes(n));
    }
  }

  const step = (p, from, to) => {
    const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  function draw() {
    const run = section.offsetHeight - section.firstElementChild.offsetHeight;
    const p = still.matches || run <= 0 ? 0.5 : Math.min(1, Math.max(0, -section.getBoundingClientRect().top / run));
    const card = step(p, 0.08, 0.42);
    const many = step(p, 0.55, 0.9);
    const scale = 9 ** (1 - card) * 0.22 ** many;
    // 起点对准 U 那一列的第一个孔
    const x = 80 + 160 * card;
    const y = 78 + 57 * card;
    camera.setAttribute('transform', `translate(240 135) scale(${scale}) translate(${-x} ${-y})`);
    deck.style.opacity = many;
    deck.querySelectorAll('[data-key]').forEach((el) => el.classList.toggle('sketch__key', p > 0.85));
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

/* 第 02 章右侧的图：从一个光标，拉远到代码，再到带编译结果的整个窗口 */
(() => {
  'use strict';
  const section = document.querySelector('.merge');
  if (!section) return;
  const camera = section.querySelector('.zoom__camera');
  const compile = section.querySelector('.merge__compile');
  const miss = section.querySelector('.merge__miss');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');

  const step = (p, from, to) => {
    const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  const mix = (from, to, t) => from + (to - from) * t;

  function draw() {
    const run = section.offsetHeight - section.firstElementChild.offsetHeight;
    const p = still.matches || run <= 0 ? 1 : Math.min(1, Math.max(0, -section.getBoundingClientRect().top / run));
    const near = step(p, 0.08, 0.42);
    const whole = step(p, 0.55, 0.85);
    const scale = 9 ** (1 - near) * 2.2 ** (near * (1 - whole));
    const x = mix(mix(172, 170, near), 240, whole);
    const y = mix(mix(80, 95, near), 135, whole);
    camera.setAttribute('transform', `translate(240 135) scale(${scale}) translate(${-x} ${-y})`);
    compile.style.opacity = whole;
    miss.classList.toggle('sketch__key-fill', p > 0.8);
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

/* 第 03 章右侧的图：一个词缩回原位，其余代码浮现；上色、查错、改正拼写、一起改名（全部跟随滚动） */
(() => {
  'use strict';
  const section = document.querySelector('.know');
  if (!section) return;
  const svg = section.querySelector('svg');
  const camera = section.querySelector('.zoom__camera');
  const error = section.querySelector('.know__error');
  const links = section.querySelector('.know__links');
  const typo = section.querySelector('.know__typo');
  const names = section.querySelectorAll('.know__name');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const STAGES = ['name', 'uName', 'usName', 'useName', 'userName'];
  let t = 0;
  let progress = 0;

  const step = (p, from, to) => {
    const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  // 依次：改正拼写（波浪线消失）→ 四处同时逐字改名 → 连线从第一行往下画出
  function paint() {
    const fixed = t >= 0.2;
    const stage = Math.round(step(t, 0.3, 0.72) * (STAGES.length - 1));
    typo.textContent = fixed ? 'print' : 'pritn';
    error.style.opacity = fixed ? 0 : step(progress, 0.52, 0.56);
    names.forEach((el) => {
      el.textContent = STAGES[stage];
      el.classList.toggle('sketch__key-fill', stage > 0);
    });
    const grow = step(t, 0.7, 1);
    const end = 45 + 135 * grow;
    const ticks = [[90, 80], [135, 80], [180, 99]]
      .filter(([y]) => y <= end)
      .map(([y, x]) => `M66 ${y}H${x}`)
      .join('');
    links.setAttribute('d', `M80 45H66V${end}${ticks}`);
    links.style.opacity = grow > 0 ? 1 : 0;
  }

  function draw() {
    const run = section.offsetHeight - section.firstElementChild.offsetHeight;
    progress = still.matches || run <= 0 ? 1 : Math.min(1, Math.max(0, -section.getBoundingClientRect().top / run));
    const out = step(progress, 0.08, 0.36);
    const scale = 6 ** (1 - out);
    // name 从画框正中沿直线缩回第一行的原位置，全程不超出画框
    const x = 240 - 64 * out;
    const y = 135 - 90 * out;
    camera.setAttribute('transform', `translate(${x} ${y}) scale(${scale}) translate(-176 -45)`);
    // 缩到位后其余代码才浮现
    svg.style.setProperty('--rest', step(progress, 0.36, 0.46));
    svg.classList.toggle('is-lit', progress > 0.48);
    // 改正拼写、改名、连线按滚动位置推进，结束后留一段停顿
    t = Math.min(1, Math.max(0, (progress - 0.6) / 0.26));
    paint();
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

/* 第 04 章右侧的图：一个编辑器缩回原位，连上语言服务，再接入更多编辑器，一起改名（全部跟随滚动） */
(() => {
  'use strict';
  const section = document.querySelector('.lsp');
  if (!section) return;
  const camera = section.querySelector('.zoom__camera');
  const server = section.querySelector('.lsp__server');
  const trunk = section.querySelector('.lsp__trunk');
  const left = section.querySelector('.lsp__left');
  const right = section.querySelector('.lsp__right');
  const sides = section.querySelectorAll('.lsp__side');
  const names = section.querySelectorAll('.lsp__name');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const STAGES = ['name', 'uName', 'usName', 'useName', 'userName'];

  const step = (p, from, to) => {
    const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  // 两侧连线：从主干分叉点先横向、再向下，按长度逐渐画出
  function branch(path, direction, k) {
    const length = 200 * k;
    const h = Math.min(155, length);
    const v = Math.max(0, length - 155);
    path.setAttribute('d', `M240 125H${240 + direction * h}V${125 + v}`);
    path.style.opacity = k > 0 ? 1 : 0;
  }

  function draw() {
    const run = section.offsetHeight - section.firstElementChild.offsetHeight;
    const p = still.matches || run <= 0 ? 1 : Math.min(1, Math.max(0, -section.getBoundingClientRect().top / run));
    // Editor B 从画框正中缩回原位，全程不超出画框
    const out = step(p, 0.08, 0.32);
    camera.setAttribute('transform', `translate(240 ${135 + 75 * out}) scale(${2.5 ** (1 - out)}) translate(-240 -210)`);
    const up = step(p, 0.34, 0.46);
    trunk.setAttribute('d', `M240 170V${170 - 90 * up}`);
    trunk.style.opacity = up > 0 ? 1 : 0;
    server.style.opacity = step(p, 0.42, 0.5);
    const spread = step(p, 0.52, 0.66);
    branch(left, -1, spread);
    branch(right, 1, spread);
    sides.forEach((el) => { el.style.opacity = step(p, 0.62, 0.72); });
    const stage = Math.round(step(p, 0.76, 0.88) * (STAGES.length - 1));
    names.forEach((el) => {
      el.textContent = STAGES[stage];
      el.classList.toggle('sketch__key-fill', stage > 0);
    });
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

/* 第 05 章右侧的图：一个待确认的字母缩回原位，长成整段补全建议，按 Tab 收下（全部跟随滚动） */
(() => {
  'use strict';
  const section = document.querySelector('.suggest');
  if (!section) return;
  const svg = section.querySelector('svg');
  const camera = section.querySelector('.zoom__camera');
  const typed = section.querySelector('.know__rest');
  const keys = section.querySelector('.suggest__keys');
  const ghosts = Array.from(section.querySelectorAll('.suggest__ghost'), (el) => ({ el, text: el.textContent }));
  const total = ghosts.reduce((sum, g) => sum + g.text.length, 0);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');

  const step = (p, from, to) => {
    const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  function draw() {
    const run = section.offsetHeight - section.firstElementChild.offsetHeight;
    const p = still.matches || run <= 0 ? 1 : Math.min(1, Math.max(0, -section.getBoundingClientRect().top / run));
    // userN 从画框正中缩回原位，全程不超出画框
    const out = step(p, 0.08, 0.32);
    camera.setAttribute('transform', `translate(${240 - 53 * out} ${135 - 95 * out}) scale(${5 ** (1 - out)}) translate(-187 -40)`);
    typed.style.fillOpacity = step(p, 0.32, 0.38);
    // 开头只有一个待确认字母，其余按顺序补出来
    let left = 1 + Math.round((total - 1) * step(p, 0.4, 0.68));
    ghosts.forEach(({ el, text }) => {
      el.textContent = text.slice(0, Math.max(0, left));
      left -= text.length;
    });
    keys.style.opacity = step(p, 0.68, 0.74);
    svg.classList.toggle('is-accepted', p > 0.82);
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

/* 第 06 章右侧的图：对话框里打出一句话，拉远成工具界面，一步步执行，停在等人验收（全部跟随滚动） */
(() => {
  'use strict';
  const section = document.querySelector('.section.agent');
  if (!section) return;
  const camera = section.querySelector('.zoom__camera');
  const frame = section.querySelector('.agent__window');
  const box = section.querySelector('.agent__box');
  const input = section.querySelector('.agent__input');
  const cursor = section.querySelector('.agent__cursor');
  const items = section.querySelectorAll('[data-at]');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const PROMPT = 'Rename name to userName';

  const step = (p, from, to) => {
    const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  function draw() {
    const run = section.offsetHeight - section.firstElementChild.offsetHeight;
    const p = still.matches || run <= 0 ? 1 : Math.min(1, Math.max(0, -section.getBoundingClientRect().top / run));
    // 对话框从画框正中缩回底部并变宽，全程不超出画框
    const out = step(p, 0.24, 0.4);
    camera.setAttribute('transform', `translate(240 ${135 + 105 * out}) scale(${1.65 ** (1 - out)}) translate(-240 -240)`);
    const left = 105 - 70 * out;
    const width = 270 + 140 * out;
    box.setAttribute('d', `M${left + 10} 224h${width - 20}q10 0 10 10v12q0 10-10 10H${left + 10}q-10 0-10-10v-12q0-10 10-10z`);
    // 逐字打出指令，发送后清空
    const typed = p < 0.44 ? PROMPT.slice(0, Math.round(PROMPT.length * Math.min(1, p / 0.2))) : '';
    input.textContent = `> ${typed}`;
    input.setAttribute('x', left + 14);
    const end = left + 14 + input.getComputedTextLength() + 3;
    cursor.setAttribute('d', `M${end} 232v16`);
    frame.style.opacity = step(p, 0.3, 0.4);
    items.forEach((el) => {
      const at = Number(el.dataset.at);
      el.style.opacity = step(p, at, at + 0.03);
    });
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
