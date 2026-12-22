// 语言家谱：节点与关系。关系只表示“受其影响”，方向为 来源 → 后代
(() => {
  // id, 名称, 年份, x, y, 层级, 说明（年份为 0 表示长廊之外的“祖先”节点）
  // 层级：2 中心（C），1 围成一圈的大节点，0 外侧的小节点
  const NODES = [
    ['algol', 'ALGOL', 0, 825, 230, 1, '一脉过程式语言的老祖先。'],
    ['lisp', 'Lisp', 1958, 522, 360, 1, '函数与列表的传统，Ruby 的闭包向它致意。'],
    ['simula', 'Simula', 0, 980, 175, 0, '把“类”和“对象”带进语言，C++ 从这里取经。'],
    ['smalltalk', 'Smalltalk', 0, 522, 620, 1, '“一切皆对象、给对象发消息”的代表。'],
    ['c', 'C', 1972, 825, 490, 2, '语法被许多后来者沿用。'],
    ['sql', 'SQL', 1974, 1300, 860, 0, '源自关系模型，在这张图里自成一支。'],
    ['objc', 'Objective-C', 1984, 575, 770, 0, '在 C 上加入 Smalltalk 式的消息传递。'],
    ['cpp', 'C++', 1985, 825, 750, 1, '在 C 上加入类与对象。'],
    ['perl', 'Perl', 0, 315, 273, 0, '擅长处理文本的脚本语言。'],
    ['python', 'Python', 1991, 270, 627, 0, '还受 ABC 语言影响。'],
    ['java', 'Java', 1995, 1128, 620, 1, '取了 C++ 的语法样貌，接口借鉴 Objective-C。'],
    ['js', 'JavaScript', 1995, 1128, 360, 1, '还受 Scheme（Lisp 的一支）和 Self 影响。'],
    ['php', 'PHP', 1995, 612, 180, 0, '为网页而生的脚本语言。'],
    ['ruby', 'Ruby', 1995, 334, 514, 0, '融合了 Perl、Smalltalk、Lisp 等的长处。'],
    ['csharp', 'C#', 2000, 1330, 726, 0, 'C 家族成员，与 Java 渊源很深。'],
    ['go', 'Go', 2009, 1033, 852, 0, '语法属 C 家族，声明与包借鉴 Pascal 一脉。'],
    ['kotlin', 'Kotlin', 2011, 1380, 524, 0, '运行在 Java 平台上，也吸收了 C# 等的想法。'],
    ['ts', 'TypeScript', 2012, 1353, 217, 0, '在 JavaScript 上加入静态类型。'],
    ['swift', 'Swift', 2014, 385, 841, 0, '汲取了 Objective-C、Rust、Ruby、Python、C# 等的想法。'],
    ['rust', 'Rust', 2015, 510, 860, 0, '借鉴 C++ 的内存管理手法，还受 Haskell、ML 影响。'],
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
    const line = { a, b, el: make('line', { pathLength: 1 }, svg) };
    place(line, still);
    return line;
  });

  let pinned = null; // 点击固定的语言；固定时悬停不改变画面
  const nodes = {};
  // 高亮一种语言和它的直接来源、直接后代，其余淡出；传 null 复原
  const highlight = (id) => {
    const near = id ? [id, ...sources(id), ...heirs(id)] : [];
    svg.classList.toggle('has-selection', !!id);
    Object.entries(nodes).forEach(([k, g]) => g.classList.toggle('is-lit', near.includes(k)));
    lines.forEach(({ a, b, el }) => el.classList.toggle('is-lit', a === id || b === id));
  };
  // 固定高亮并显示说明卡片；传 null 取消
  const pin = (id) => {
    pinned = id;
    highlight(id);
    Object.entries(nodes).forEach(([k, g]) => g.setAttribute('aria-pressed', String(k === id)));
    card.hidden = !id;
    if (!id) return;
    const [, name, year, , , , note] = byId[id];
    card.querySelector('h2').textContent = year ? `${name} · ${year}` : name;
    card.querySelector('[data-note]').textContent = note;
    card.querySelector('[data-from]').textContent = names(sources(id));
    card.querySelector('[data-to]').textContent = names(heirs(id));
    const link = card.querySelector('a');
    link.hidden = !year;
    link.href = `languages.html#${id}`;
  };
  const toggle = (id) => pin(id === pinned ? null : id);

  // 悬停稍等片刻才高亮，移开稍等片刻才复原，在节点间移动时不会闪一下全亮
  const ENTER_MS = 100;
  const LEAVE_MS = 200;
  let timer;
  let hovering = false; // 指着节点时暂停漂移，免得它从指针下溜走
  const later = (id, ms) => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (!pinned) highlight(id); }, ms);
  };

  NODES.forEach(([id, name, year, x, y, big]) => {
    const g = make('g', {
      class: `node${big ? ' node--big' : ''}${big === 2 ? ' node--hub' : ''}${year ? '' : ' node--ancestor'}`,
      tabindex: 0, role: 'button', 'aria-pressed': 'false',
    }, svg);
    make('text', { x, y }, g).textContent = name;
    g.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      hovering = true;
      later(id, ENTER_MS);
    });
    g.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch') return;
      hovering = false;
      later(null, LEAVE_MS);
    });
    g.addEventListener('click', (e) => { e.stopPropagation(); clearTimeout(timer); toggle(id); });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(id); }
    });
    nodes[id] = g;
  });
  svg.addEventListener('click', () => pin(null));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && pin(null));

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
