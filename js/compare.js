/* =========================================================
   同题异写：量化对比图（Apple 对比页风格的横向条形图）

   - 页面里每个带 data-compare 的章节，都会根据章节内 .code-card 里的代码，
     自动统计三项"书写量"，并在题目说明之后插入一块对比面板：
       1. 代码行数（不含空行）
       2. 字符数（去掉所有空白）
       3. 词法单元数（近似）：字符串、标识符、数字、单个符号各算一个
   - 数字直接从页面上的代码数出来，不手写，所以不会和代码对不上
   - 每项指标里的条形按排名从浅到深着色（最短最浅，最长最深，数值相同的同色），最短的一条另外加粗；每一项指标（一组条形）各自在滚动进入视野时才从 0 长出来
   - 没有 JS 时不显示对比面板，代码卡片照常显示
   - 这里比的是"写得多短"，不是运行速度；写得短不代表一定更好
   ========================================================= */
(() => {
  'use strict';

  const BAR_STAGGER_MS = 70; // 同一组里相邻条形错开多久开始生长
  const MIN_BAR = 0.04; // 条形最短占比，避免最小值的条形看不见
  const VISIBLE_RATIO = 0.6; // 一组条形露出多少就开始播放生长动画
  const VIEW_FILL = 0.9; // 屏幕比一组条形还矮、露不到 VISIBLE_RATIO 时，改为露出到占满屏幕高度的这个比例

  const METRICS = [
    { key: 'lines', title: '代码行数', note: '不含空行', unit: '行' },
    { key: 'chars', title: '字符数', note: '不含空白', unit: '个' },
    { key: 'tokens', title: '词法单元数', note: '近似统计', unit: '个' },
  ];

  // 字符串（整体算一个）、标识符、数字、其余的单个符号
  const TOKEN_RE = /"[^"]*"|[A-Za-z_][A-Za-z0-9_]*|\d+(?:\.\d+)?|[^\sA-Za-z0-9_"]/g;

  function measure(code) {
    const text = code.replace(/\s+$/, '');
    return {
      lines: text.split('\n').filter((line) => line.trim() !== '').length,
      chars: text.replace(/\s/g, '').length,
      tokens: (text.match(TOKEN_RE) || []).length,
    };
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // 一项指标：按数值从小到大排列的一组条形
  function buildMetric(metric, items) {
    const sorted = items
      .map((item, index) => ({ item, index }))
      .sort((a, b) => a.item.m[metric.key] - b.item.m[metric.key] || a.index - b.index)
      .map((entry) => entry.item);
    const min = sorted[0].m[metric.key];
    const max = sorted[sorted.length - 1].m[metric.key];
    // 不同的数值从小到大排名，换算成 0（最短）到 1（最长）；数值相同的并列同一档，颜色按它从浅到深
    const distinct = [...new Set(sorted.map((item) => item.m[metric.key]))];

    const group = el('div', 'cmp-metric');
    const title = el('h3', 'cmp-metric__title', metric.title);
    title.append(el('span', 'cmp-metric__note', metric.note));
    const list = el('ol', 'cmp-bars');

    sorted.forEach((item, i) => {
      const value = item.m[metric.key];
      const row = el('li', 'cmp-bar');
      if (value === min) row.classList.add('is-best');
      row.style.setProperty('--v', Math.max(value / max, MIN_BAR).toFixed(4));
      row.style.setProperty('--rank', (distinct.length > 1 ? distinct.indexOf(value) / (distinct.length - 1) : 0).toFixed(4));
      row.style.setProperty('--delay', `${i * BAR_STAGGER_MS}ms`);

      const track = el('span', 'cmp-bar__track');
      const fill = el('span', 'cmp-bar__fill');
      fill.setAttribute('aria-hidden', 'true');
      track.append(fill);

      row.append(
        el('span', 'cmp-bar__name', item.lang),
        track,
        el('span', 'cmp-bar__val', `${value} ${metric.unit}`)
      );
      list.append(row);
    });

    group.append(title, list);
    return group;
  }

  // 面板顶部的大字亮点：字符数最少的语言
  function buildStat(items) {
    const min = Math.min(...items.map((item) => item.m.chars));
    const best = items.filter((item) => item.m.chars === min).map((item) => item.lang);

    const stat = el('div', 'cmp-stat');
    stat.append(
      el('p', 'cmp-stat__label', best.length > 1 ? '用字最少（并列）' : '用字最少'),
      el('p', 'cmp-stat__name', best.join(' · ')),
      el('p', 'cmp-stat__sub', `只用了 ${min} 个字符（不含空白）`)
    );
    return stat;
  }

  function buildPanel(items) {
    const panel = el('div', 'cmp-panel');
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', '各语言写法的长短对比');

    const metrics = el('div', 'cmp-metrics');
    METRICS.forEach((metric) => metrics.append(buildMetric(metric, items)));

    panel.append(
      buildStat(items),
      metrics,
      el(
        'p',
        'cmp-foot',
        '词法单元按“字符串、标识符、数字、单个符号各算一个”的简单规则近似统计。数字越小只代表写得越短，不代表越好。'
      )
    );
    return panel;
  }

  const charts = []; // 每一项指标（一组条形）

  document.querySelectorAll('[data-compare]').forEach((section) => {
    const items = [];
    section.querySelectorAll('.code-card').forEach((card) => {
      const pre = card.querySelector('pre');
      if (!pre || !card.dataset.lang) return;
      items.push({ lang: card.dataset.lang, m: measure(pre.textContent) });
    });
    const head = section.querySelector('.cmp-head');
    if (items.length < 2 || !head) return;

    const panel = buildPanel(items);
    head.after(panel);
    charts.push(...panel.querySelectorAll('.cmp-metric'));
  });

  // 每一项指标各自露出到屏幕里才播放生长动画；浏览器不支持时直接显示。
  // 窄屏下三项指标上下排列，不能整块面板一起播放，否则下面的几项还在屏幕外时动画就放完了
  if ('IntersectionObserver' in window) {
    const steps = [];
    for (let i = 0; i <= 20; i += 1) steps.push(i / 20); // 每 5% 通知一次，才能在“露出到足够多”的那一刻判断
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          // 屏幕太矮、装不下 VISIBLE_RATIO 时，按屏幕能露出的最大比例判断，避免一直不播放
          const need = Math.min(
            VISIBLE_RATIO,
            (window.innerHeight * VIEW_FILL) / entry.boundingClientRect.height
          );
          if (entry.intersectionRatio < need - 0.01) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: steps }
    );
    charts.forEach((chart) => observer.observe(chart));
  } else {
    charts.forEach((chart) => chart.classList.add('is-visible'));
  }
})();
