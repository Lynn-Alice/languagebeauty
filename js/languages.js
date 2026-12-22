/* =========================================================
   语言长廊：点击年表胶囊时，平滑地滚动到对应章节
   （滚动渐显在 js/reveal.js 里，和美的维度共用）
   ========================================================= */
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 小工具：和 CSS 的 cubic-bezier 用法一致 ---------- */
  function cubicBezier(x1, y1, x2, y2) {
    const bez = (a, b, t) =>
      3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 28; i++) {
        const mid = (lo + hi) / 2;
        if (bez(x1, x2, mid) < x) lo = mid;
        else hi = mid;
      }
      return bez(y1, y2, (lo + hi) / 2);
    };
  }

  /* ---------- 年表：平滑滚动到对应章节 ---------- */
  const nav = document.querySelector('.nav');
  const scrollEase = cubicBezier(0.45, 0, 0.1, 1); // 缓缓起步，长长地减速到停下
  let scrollRaf = 0;

  function cancelScroll() {
    cancelAnimationFrame(scrollRaf);
    scrollRaf = 0;
  }

  function scrollToY(targetY) {
    cancelScroll();
    const from = window.scrollY;
    const maxY = document.documentElement.scrollHeight - window.innerHeight;
    const to = Math.min(Math.max(0, targetY), maxY);
    const dist = Math.abs(to - from);

    if (reduceMotion || dist < 2) {
      window.scrollTo({ top: to, behavior: 'instant' });
      return;
    }

    // 距离越远用时越长，但不超过 1.5 秒
    const duration = Math.min(1500, Math.max(650, 450 + dist * 0.28));
    const t0 = performance.now();
    const step = (now) => {
      const x = Math.min(1, (now - t0) / duration);
      window.scrollTo({ top: from + (to - from) * scrollEase(x), behavior: 'instant' });
      scrollRaf = x < 1 ? requestAnimationFrame(step) : 0;
    };
    scrollRaf = requestAnimationFrame(step);
  }

  // 读者自己动手滚动（滚轮、触摸、键盘）时，立刻让出控制权
  ['wheel', 'touchstart', 'keydown'].forEach((type) => {
    window.addEventListener(type, cancelScroll, { passive: true });
  });

  // 平滑滚到某一章；语言版图的节点也调用它
  function goToChapter(id) {
    const section = document.getElementById(id);
    if (!section) return false;

    // 对齐到章节内容的顶部，并留出导航栏的高度，避开章节上方那一大片留白
    const target = section.querySelector('.chapter__grid, .story') || section;
    const top =
      target.getBoundingClientRect().top + window.scrollY - (nav ? nav.offsetHeight : 0) -
      (target.matches('.story') ? 60 : 32); // 版图的故事多留一点上方空白
    scrollToY(top);
    history.replaceState(null, '', `#${id}`);
    return true;
  }
  window.goToChapter = goToChapter;

  document.querySelectorAll('a.chip[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      if (goToChapter(link.getAttribute('href').slice(1))) e.preventDefault();
    });
  });
})();
