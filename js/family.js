// 语言家谱：节点与关系。关系只表示“受其影响”，方向为 来源 → 后代
(() => {
  // id, 名称, 年份, x, y, 大节点, 说明（年份为 0 表示长廊之外的“祖先”节点）
  const NODES = [
    ['algol', 'ALGOL', 0, 800, 340, 1, '一脉过程式语言的老祖先。'],
    ['lisp', 'Lisp', 1958, 590, 420, 1, '函数与列表的传统，Ruby 的闭包向它致意。'],
    ['simula', 'Simula', 0, 1030, 340, 0, '把“类”和“对象”带进语言，C++ 从这里取经。'],
    ['smalltalk', 'Smalltalk', 0, 1040, 570, 1, '“一切皆对象、给对象发消息”的代表。'],
    ['c', 'C', 1972, 800, 660, 1, '语法被许多后来者沿用。'],
    ['sql', 'SQL', 1974, 560, 580, 0, '源自关系模型，在这张图里自成一支。'],
    ['objc', 'Objective-C', 1984, 1240, 650, 0, '在 C 上加入 Smalltalk 式的消息传递。'],
    ['cpp', 'C++', 1985, 1070, 790, 1, '在 C 上加入类与对象。'],
    ['perl', 'Perl', 0, 500, 250, 0, '擅长处理文本的脚本语言。'],
    ['python', 'Python', 1991, 560, 750, 0, '还受 ABC 语言影响。'],
    ['java', 'Java', 1995, 1250, 420, 1, '取了 C++ 的语法样貌，接口借鉴 Objective-C。'],
    ['js', 'JavaScript', 1995, 1050, 180, 1, '还受 Scheme（Lisp 的一支）和 Self 影响。'],
    ['php', 'PHP', 1995, 570, 120, 0, '为网页而生的脚本语言。'],
    ['ruby', 'Ruby', 1995, 310, 340, 1, '融合了 Perl、Smalltalk、Lisp 等的长处。'],
    ['csharp', 'C#', 2000, 1450, 560, 0, 'C 家族成员，与 Java 渊源很深。'],
    ['go', 'Go', 2009, 800, 890, 0, '语法属 C 家族，声明与包借鉴 Pascal 一脉。'],
    ['kotlin', 'Kotlin', 2011, 1450, 300, 0, '运行在 Java 平台上，也吸收了 C# 等的想法。'],
    ['ts', 'TypeScript', 2012, 1290, 90, 0, '在 JavaScript 上加入静态类型。'],
    ['swift', 'Swift', 2014, 210, 600, 0, '汲取了 Objective-C、Rust、Ruby、Python、C# 等的想法。'],
    ['rust', 'Rust', 2015, 340, 860, 0, '借鉴 C++ 的内存管理手法，还受 Haskell、ML 影响。'],
  ];
  const EDGES = ('algol-c algol-simula c-cpp simula-cpp c-objc smalltalk-objc cpp-java objc-java smalltalk-java ' +
    'java-js perl-ruby smalltalk-ruby lisp-ruby lisp-js c-python c-php perl-php java-php java-csharp cpp-csharp ' +
    'c-go java-kotlin csharp-kotlin js-ts objc-swift rust-swift ruby-swift python-swift csharp-swift ' +
    'cpp-rust swift-rust ruby-rust csharp-rust').split(' ').map((e) => e.split('-'));

  const svg = document.querySelector('.tree__map');
  const list = document.querySelector('.tree__list');
  const card = document.querySelector('.tree__card');
  if (!svg || !list || !card) return;

  const byId = Object.fromEntries(NODES.map((n) => [n[0], n]));
  const make = (tag, attrs, parent) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    parent.appendChild(el);
    return el;
  };
  const sources = (id) => EDGES.filter((e) => e[1] === id).map((e) => e[0]);
  const heirs = (id) => EDGES.filter((e) => e[0] === id).map((e) => e[1]);
  const names = (ids) => ids.map((i) => byId[i][1]).join('、') || '—';

  // 按两端节点当前的位置摆放连线，两端留白不压住文字
  const place = ({ a, b, el }, off) => {
    const [x1, y1] = [byId[a][3] + off[a][0], byId[a][4] + off[a][1]];
    const [x2, y2] = [byId[b][3] + off[b][0], byId[b][4] + off[b][1]];
    const t = Math.min(58 / Math.hypot(x2 - x1, y2 - y1), 0.3);
    el.setAttribute('x1', x1 + (x2 - x1) * t);
    el.setAttribute('y1', y1 + (y2 - y1) * t);
    el.setAttribute('x2', x2 - (x2 - x1) * t);
    el.setAttribute('y2', y2 - (y2 - y1) * t);
  };
  const still = Object.fromEntries(NODES.map((n) => [n[0], [0, 0]]));
  const lines = EDGES.map(([a, b]) => {
    const line = { a, b, el: make('line', { pathLength: 1, class: byId[a][5] && byId[b][5] ? 'is-trunk' : '' }, svg) };
    place(line, still);
    return line;
  });

  let selected = null;
  const nodes = {};
  const select = (id) => {
    selected = id;
    const near = selected ? [selected, ...sources(selected), ...heirs(selected)] : [];
    svg.classList.toggle('has-selection', !!selected);
    Object.entries(nodes).forEach(([k, g]) => {
      g.classList.toggle('is-lit', near.includes(k));
      g.setAttribute('aria-pressed', String(k === selected));
    });
    lines.forEach(({ a, b, el }) => el.classList.toggle('is-lit', a === selected || b === selected));
    card.hidden = !selected;
    if (!selected) return;
    const [, name, year, , , , note] = byId[selected];
    card.querySelector('h2').textContent = year ? `${name} · ${year}` : name;
    card.querySelector('[data-note]').textContent = note;
    card.querySelector('[data-from]').textContent = names(sources(selected));
    card.querySelector('[data-to]').textContent = names(heirs(selected));
    const link = card.querySelector('a');
    link.hidden = !year;
    link.href = `languages.html#${selected}`;
  };

  const toggle = (id) => select(id === selected ? null : id); // 触屏轻点、键盘用

  // 鼠标悬停 0.5 秒触发；指着节点时暂停漂移，免得它从指针下溜走
  const HOVER_MS = 500;
  let timer;
  let hovering = false;
  let touching = false;
  const stopHover = () => { hovering = false; clearTimeout(timer); };
  svg.addEventListener('pointerdown', (e) => { touching = e.pointerType === 'touch'; });

  NODES.forEach(([id, name, year, x, y, big]) => {
    const g = make('g', {
      class: `node${big ? ' node--big' : ''}${year ? '' : ' node--ancestor'}`,
      tabindex: 0, role: 'button', 'aria-pressed': 'false',
    }, svg);
    make('text', { x, y }, g).textContent = name;
    g.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      hovering = true;
      clearTimeout(timer);
      timer = setTimeout(() => select(id), HOVER_MS);
    });
    g.addEventListener('pointerleave', stopHover);
    g.addEventListener('click', (e) => { e.stopPropagation(); if (touching) toggle(id); });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(id); }
    });
    nodes[id] = g;
  });
  svg.addEventListener('click', () => select(null));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && select(null));
  // 指针离开图和说明卡片所在区域才复原，这样能移过去点卡片里的链接
  svg.parentElement.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    stopHover();
    select(null);
  });

  // 微动：每个节点按自己的周期（5～9 秒）和相位缓缓漂移，连线跟着走
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const AMP = 8; // 漂移幅度（SVG 单位）
  const waves = NODES.map(([id], i) => [id, 5 + ((i * 7) % 9) / 2, 5 + ((i * 4) % 9) / 2, i * 2.4, i * 1.7]);
  let elapsed = 0;
  let last = null;
  const drift = (now) => {
    requestAnimationFrame(drift);
    const delta = last === null ? 0 : now - last;
    last = now;
    if (hovering || reduced.matches || !svg.clientWidth) return;
    elapsed += delta;
    const t = elapsed / 1000;
    const ease = Math.min(t / 2, 1); // 开头两秒逐渐放开，避免跳动
    const off = {};
    waves.forEach(([id, tx, ty, px, py]) => {
      off[id] = [
        AMP * ease * Math.sin((t / tx) * 2 * Math.PI + px),
        AMP * ease * Math.sin((t / ty) * 2 * Math.PI + py),
      ];
      nodes[id].setAttribute('transform', `translate(${off[id][0]} ${off[id][1]})`);
    });
    lines.forEach((line) => place(line, off));
  };
  requestAnimationFrame(drift);

  // 窄屏：按年代排成列表
  [...NODES].filter((n) => n[2]).forEach(([id, name, year, , , , note]) => {
    const li = document.createElement('li');
    li.innerHTML = `<h2>${name} <small>${year}</small></h2><p>${note}</p>` +
      `<p>来自：${names(sources(id))}</p><p>传给：${names(heirs(id))}</p>`;
    list.appendChild(li);
  });
})();
