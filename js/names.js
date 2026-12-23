/* =========================================================
   名从何来：个别卡片的名字进入视野时，从旧名演变成现名（只播一次）
   - 在 h3 上用 data-evolve 写旧名，h3 里的文字是现名
   - 旧名去掉若干字母就是现名（SEQUEL → SQL）：去掉的字母落下，其余靠拢
   - 否则（Oak → Java）：旧名划掉后上移淡出，现名升上来
   - 没有 JS、浏览器不支持或开了“减少动态效果”时，直接显示现名
   ========================================================= */
(() => {
  'use strict';

  if (!('IntersectionObserver' in window) || !('animate' in Element.prototype)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';
  const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

  const span = (text, className) => {
    const el = document.createElement('span');
    el.textContent = text;
    if (className) el.className = className;
    el.setAttribute('aria-hidden', 'true');
    return el;
  };

  // 在现名里按顺序匹配旧名的字母；全部匹配上才算“删字母”，返回每个旧字母是否保留
  const keptLetters = (from, to) => {
    let next = 0;
    const kept = Array.from(from, (ch) => {
      if (ch !== to[next]) return false;
      next += 1;
      return true;
    });
    return next === to.length ? kept : null;
  };

  const run = (el, frames, delay, duration, easing = EASE) =>
    el.animate(frames, { delay, duration, easing, fill: 'both' });

  const prepare = (title) => {
    const from = title.dataset.evolve;
    const to = title.textContent;
    const kept = keptLetters(from, to);
    title.setAttribute('aria-label', to);
    title.classList.add('evolve');

    if (kept) {
      const letters = Array.from(from, (ch) => span(ch, 'evolve__letter'));
      title.replaceChildren(...letters);
      return () => {
        const accent = getComputedStyle(title).getPropertyValue('--accent').trim();
        const ink = getComputedStyle(title).color;
        const animations = [];
        let gone = 0;
        let order = 0;
        letters.forEach((letter, i) => {
          if (kept[i]) {
            animations.push(run(letter, [{ transform: 'translateX(0)' }, { transform: `translateX(${-gone}px)` }], 2150, 700));
            return;
          }
          gone += letter.getBoundingClientRect().width;
          animations.push(run(letter, [{ color: ink }, { color: accent }], 1000 + order * 90, 300));
          animations.push(run(letter, [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(0.45em)' }], 1650 + order * 90, 450));
          order += 1;
        });
        return animations;
      };
    }

    const old = span(from, 'evolve__old');
    const cut = document.createElement('i');
    cut.className = 'evolve__cut';
    old.append(cut);
    const now = span(to, 'evolve__new');
    title.replaceChildren(old, now);
    return () => [
      run(cut, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], 1000, 450),
      run(old, [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-0.5em)' }], 1700, 500),
      run(now, [{ opacity: 0, transform: 'translateY(0.5em)' }, { opacity: 1, transform: 'translateY(0)' }], 1900, 700, EASE_OUT),
    ];
  };

  const starts = new Map();

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const title = entry.target;
      observer.unobserve(title);
      const finished = starts.get(title)().map((animation) => animation.finished);
      // 播完换回纯文字，之后缩放窗口改变字号也不会错位
      Promise.all(finished).then(() => {
        title.textContent = title.getAttribute('aria-label');
        title.classList.remove('evolve');
      });
    });
  }, { threshold: 1, rootMargin: '0px 0px -8% 0px' });

  document.querySelectorAll('.name-card h3[data-evolve]').forEach((title) => {
    starts.set(title, prepare(title));
    observer.observe(title);
  });
})();
