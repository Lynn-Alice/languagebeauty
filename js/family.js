// 语言版图：中心 → 主要用途 → 语言。每种语言只放在一个主要用途下
(() => {
  // id（同 languages.html 的锚点）, 名称, 年份, x, y, 主要用途, 说明
  const GROUPS = [
    ['web', 'Web', 825, 255, [
      ['javascript', 'JavaScript', 1995, 660, 140, '网页交互 · 浏览器应用', '还受 Scheme（Lisp 的一支）和 Self 影响。'],
      ['typescript', 'TypeScript', 2012, 990, 140, '大型前端项目 · 类型检查', '在 JavaScript 上加入静态类型。'],
    ]],
    ['server', 'Server', 1150, 385, [
      ['java', 'Java', 1995, 1150, 205, '企业系统 · 后台服务', '取了 C++ 的语法样貌，接口借鉴 Objective-C。'],
      ['php', 'PHP', 1995, 1365, 265, '动态网站 · 内容管理', '为网页而生的脚本语言。'],
      ['ruby', 'Ruby', 1995, 1420, 425, '网站开发 · 脚本工具', '融合了 Perl、Smalltalk、Lisp 等的长处。'],
      ['go', 'Go', 2009, 1345, 545, '云服务 · 网络程序', '语法属 C 家族，声明与包借鉴 Pascal 一脉。'],
    ]],
    ['app', 'Apps', 1085, 675, [
      ['swift', 'Swift', 2014, 1370, 670, 'iPhone 应用 · Mac 应用', '汲取了 Objective-C、Rust、Ruby、Python、C# 等的想法。'],
      ['kotlin', 'Kotlin', 2011, 1325, 800, '安卓应用 · 跨平台开发', '运行在 Java 平台上，也吸收了 C# 等的想法。'],
      ['objc', 'Objective-C', 1984, 1095, 855, '早期苹果应用 · 旧项目维护', '在 C 上加入 Smalltalk 式的消息传递。'],
      ['csharp', 'C#', 2000, 875, 820, 'Windows 应用 · Unity 游戏', 'C 家族成员，与 Java 渊源很深。'],
    ]],
    ['system', 'Systems', 565, 675, [
      ['rust', 'Rust', 2015, 640, 855, '系统工具 · 安全基础设施', '借鉴 C++ 的内存管理手法，还受 Haskell、ML 影响。'],
      ['cpp', 'C++', 1985, 385, 820, '游戏引擎 · 高性能计算', '在 C 上加入类与对象。'],
      ['c', 'C', 1972, 295, 670, '操作系统 · 嵌入式', '语法被许多后来者沿用。'],
    ]],
    ['data', 'Data & AI', 500, 385, [
      ['lisp', 'Lisp', 1958, 300, 525, '人工智能研究 · 编辑器扩展', '函数与列表的传统，Ruby 的闭包向它致意。'],
      ['sql', 'SQL', 1974, 255, 370, '数据查询 · 报表统计', '源自关系模型。'],
      ['python', 'Python', 1991, 385, 225, '数据分析 · 机器学习', '还受 ABC 语言影响。'],
    ]],
  ];
  const ROOT = { id: 'root', name: 'Languages', x: 825, y: 490, size: 72 };

  // 影响关系（来源 → 后代），只显示在卡片和列表里
  const EDGES = ('algol-c algol-simula c-cpp simula-cpp c-objc smalltalk-objc cpp-java objc-java smalltalk-java ' +
    'java-javascript perl-ruby smalltalk-ruby lisp-ruby lisp-javascript c-python c-php perl-php java-php java-csharp ' +
    'cpp-csharp c-go java-kotlin csharp-kotlin javascript-typescript objc-swift rust-swift ruby-swift python-swift ' +
    'csharp-swift cpp-rust swift-rust ruby-rust csharp-rust').split(' ').map((e) => e.split('-'));

  const svg = document.querySelector('.tree__map');
  const list = document.querySelector('.tree__list');
  const card = document.querySelector('.tree__card');
  if (!svg || !list || !card) return;

  const nodes = [ROOT];
  const links = [];
  const langs = {};
  GROUPS.forEach(([gid, gname, gx, gy, items]) => {
    const group = { id: gid, name: gname, x: gx, y: gy, size: 36, members: items.map((i) => i[0]) };
    nodes.push(group);
    links.push({ a: ROOT, b: group, trunk: true });
    items.forEach(([id, name, year, x, y, use, note]) => {
      const lang = { id, name, year, x, y, size: 22, use, note, group };
      langs[id] = lang;
      nodes.push(lang);
      links.push({ a: group, b: lang });
    });
  });

  const nameOf = (id) => (langs[id] ? langs[id].name : { algol: 'ALGOL', simula: 'Simula', smalltalk: 'Smalltalk', perl: 'Perl' }[id]);
  const sources = (id) => EDGES.filter((e) => e[1] === id).map((e) => e[0]);
  const heirs = (id) => EDGES.filter((e) => e[0] === id).map((e) => e[1]);
  const names = (ids) => ids.map(nameOf).join('、') || '—';

  const make = (tag, attrs, parent) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    parent.appendChild(el);
    return el;
  };

  // 文字占的半宽、半高（按字数估算：汉字 1em，西文 0.55em），连线停在这个框外
  nodes.forEach((n) => {
    const em = [...n.name].reduce((sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 1 : 0.55), 0);
    n.hw = (em * n.size) / 2 + 14;
    n.hh = n.size / 2 + 10;
    n.off = [0, 0];
  });
  const place = ({ a, b, el }) => {
    const [x1, y1] = [a.x + a.off[0], a.y + a.off[1]];
    const [x2, y2] = [b.x + b.off[0], b.y + b.off[1]];
    const [dx, dy] = [x2 - x1, y2 - y1];
    const edge = (n) => Math.min(n.hw / Math.abs(dx), n.hh / Math.abs(dy), 0.45);
    const [s, t] = [edge(a), edge(b)];
    el.setAttribute('x1', x1 + dx * s);
    el.setAttribute('y1', y1 + dy * s);
    el.setAttribute('x2', x2 - dx * t);
    el.setAttribute('y2', y2 - dy * t);
  };
  // 从里到外显示：中间铺开得快，越往外越慢、淡入越柔，像一束光散成一片
  const reveal = (el, x, y) => {
    const r = Math.min(Math.hypot(x - ROOT.x, y - ROOT.y) / 600, 1); // 0 为中心，1 为最外圈
    el.style.setProperty('--d', `${0.7 * r * r}s`);
    el.style.setProperty('--t', `${0.2 + 0.5 * r}s`);
  };

  links.forEach((link) => {
    reveal(link.el = make('line', { pathLength: 1, class: link.trunk ? 'is-trunk' : '' }, svg), (link.a.x + link.b.x) / 2, (link.a.y + link.b.y) / 2);
    place(link);
  });

  let pinned = null; // 点击固定的节点；固定时悬停不改变画面
  // 响应式：宽窗口为放射图（只压缩水平间距），窄窗口改为竖向串联
  const narrow = window.matchMedia('(max-width: 900px)');
  const trunks = links.filter((l) => l.trunk);
  nodes.forEach((n) => { n.base = [n.x, n.y, n.size]; });
  // 竖向布局的坐标（画布宽 400）：分类左右交错，语言排在另一侧
  const column = new Map([[ROOT, [200, 50, 46]]]);
  const order = new Map();
  let top = 150;
  GROUPS.forEach(([gid, , , , items], g) => {
    const side = g % 2 ? 1 : -1;
    const height = (items.length - 1) * 52;
    const group = nodes.find((n) => n.id === gid);
    column.set(group, [200 + side * 80, top + height / 2, 26]);
    order.set(group, 0);
    items.forEach(([id], i) => {
      const bend = i === 0 || i === items.length - 1 ? 16 : 0;
      column.set(langs[id], [200 - side * (120 - bend), top + i * 52, 16]);
      order.set(langs[id], i + 1);
    });
    top += height + 100;
  });
  // 分类：留下整支；语言：只留它和所属分类；传 null 复原
  const highlight = (node) => {
    let near = [];
    if (node) near = ['root', ...(node.members ? [node.id, ...node.members] : [node.group.id, node.id])];
    svg.classList.toggle('has-selection', !!node);
    nodes.forEach((n) => {
      n.el.classList.toggle('is-lit', near.includes(n.id));
      n.el.classList.toggle('is-focus', !!node && n.id === node.id);
    });
    links.forEach(({ b, trunk, el }) => el.classList.toggle('is-lit', near.includes(b.id) && (trunk || near.includes(b.group.id))));
  };
  // 固定高亮；语言同时显示说明卡片
  const pin = (node) => {
    pinned = node;
    highlight(node);
    nodes.slice(1).forEach((n) => { if (!document.getElementById(n.id)) n.el.setAttribute('aria-pressed', String(n === node)); });
    card.hidden = !node || !!node.members;
    if (card.hidden) return;
    const { id, name, year, use, note } = node;
    card.querySelector('h2').textContent = `${name} · ${year}`;
    card.querySelector('[data-use]').textContent = use;
    card.querySelector('[data-note]').textContent = note;
    card.querySelector('[data-from]').textContent = names(sources(id));
    card.querySelector('[data-to]').textContent = names(heirs(id));
    card.querySelector('a').href = `languages.html#${id}`;
  };
  // 下方已有故事的节点：点击跳过去；还没写的沿用说明卡片
  const toggle = (node) => {
    const chapter = node.members ? node.id : node.group.id;
    if (!document.getElementById(chapter)) { pin(node === pinned ? null : node); return; }
    pin(null);
    window.goToChapter(chapter); // 分类和它的语言都滚到章节开头
  };

  // 悬停稍等片刻才高亮，移开稍等片刻才复原
  const ENTER_MS = 100;
  const LEAVE_MS = 200;
  let timer;
  let hovering = false; // 指着节点时暂停漂移
  const later = (node, ms) => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (!pinned) highlight(node); }, ms);
  };

  nodes.forEach((n) => {
    const kind = n === ROOT ? 'root' : n.members ? 'cat' : 'lang';
    const attrs = n === ROOT ? {} : document.getElementById(n.id) ? { tabindex: 0, role: 'link' } : { tabindex: 0, role: 'button', 'aria-pressed': 'false' };
    const g = make('g', { class: `node node--${kind}`, ...attrs }, svg);
    make('text', { x: n.x, y: n.y }, g).textContent = n.name;
    n.el = g;
    if (n === ROOT) return;
    reveal(g, n.x, n.y);
    // 用途写在远离中心的一侧
    if (n.use) make('text', { x: n.x, y: n.y + (n.y < ROOT.y ? -32 : 32), class: 'node__use' }, g).textContent = n.use;
    g.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      hovering = true;
      later(n, ENTER_MS);
    });
    g.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch') return;
      hovering = false;
      later(null, LEAVE_MS);
    });
    g.addEventListener('mousedown', (e) => e.preventDefault());
    g.addEventListener('click', (e) => { e.stopPropagation(); clearTimeout(timer); toggle(n); });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggle(n); }
    });
  });
  // 竖向时滚到哪里，哪里出现
  const watcher = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    [target, ...links.filter((l) => l.b.el === target).map((l) => l.el)].forEach((el) => el.classList.remove('is-waiting'));
    watcher.unobserve(target);
  }), { rootMargin: '0px 0px -8% 0px' });

  const layout = () => {
    const small = narrow.matches;
    const k = Math.min(1, Math.max(0.75, window.innerWidth / 1400)); // 水平间距的压缩比例
    nodes.forEach((n) => {
      const [bx, by, size] = n.base;
      [n.x, n.y, n.size] = small ? column.get(n) : [ROOT.base[0] + (bx - ROOT.base[0]) * k, by, size];
      const em = [...n.name].reduce((sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 1 : 0.55), 0);
      n.hw = (em * n.size) / 2 + (small ? 8 : 14);
      n.hh = n.size / 2 + (small ? 6 : 10);
      const [name, use] = n.el.querySelectorAll('text');
      name.setAttribute('x', n.x);
      name.setAttribute('y', n.y);
      if (!use) return;
      use.setAttribute('x', n.x);
      use.setAttribute('y', n.y + (small ? -20 : n.y < ROOT.y ? -32 : 32));
    });
    // 竖向时主干线依次串起各分类，宽窗口时都从中心出发
    trunks.forEach((link, i) => { link.a = small && i ? trunks[i - 1].b : ROOT; });
    links.forEach(place);
    svg.setAttribute('viewBox', small ? `0 0 400 ${top - 60}` : `${ROOT.base[0] - 725 * k} 50 ${1450 * k} 880`);
  };
  const arrange = () => {
    layout();
    watcher.disconnect();
    links.forEach(({ b, el }) => {
      if (narrow.matches) {
        const delay = `${order.get(b) * 0.08}s`;
        [el, b.el].forEach((e) => { e.style.setProperty('--d', delay); e.style.setProperty('--t', '0.45s'); e.classList.add('is-waiting'); });
        watcher.observe(b.el);
      } else {
        [el, b.el].forEach((e) => e.classList.remove('is-waiting'));
      }
    });
  };
  arrange();
  narrow.addEventListener('change', arrange);
  window.addEventListener('resize', layout);

  svg.addEventListener('click', () => pin(null));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && pin(null));

  // 微动：中心不动，其余节点按各自周期（5～9 秒）缓缓漂移，连线跟着走
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const AMP = 6; // 漂移幅度（SVG 单位）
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
    nodes.slice(1).forEach((n, i) => {
      n.off = [
        AMP * ease * Math.sin((t / (5 + ((i * 7) % 9) / 2)) * 2 * Math.PI + i * 2.4),
        AMP * ease * Math.sin((t / (5 + ((i * 4) % 9) / 2)) * 2 * Math.PI + i * 1.7),
      ];
      n.el.setAttribute('transform', `translate(${n.off[0]} ${n.off[1]})`);
    });
    links.forEach(place);
  };
  requestAnimationFrame(drift);

  // 窄屏：按用途排成列表
  GROUPS.forEach(([gid, gname, , , items]) => {
    if (document.getElementById(gid)) return; // 已有故事章节的分类不再重复列出
    const li = document.createElement('li');
    li.innerHTML = `<h2>${gname}</h2>` + items.map(([id, name, year, , , use, note]) =>
      `<h3>${name} <small>${year}</small></h3><p>${use}</p><p>${note}</p>` +
      `<p>来自：${names(sources(id))}　传给：${names(heirs(id))}</p>`).join('');
    list.appendChild(li);
  });
})();
