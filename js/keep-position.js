/* =========================================================
   窗口缩放时保持阅读位置（长页面通用）

   问题：窗口变大变小（包括切换全屏）时，页面各章节的高度会变化，
   但浏览器保留的是"滚动了多少像素"，于是读者原本在看的章节会跑到别处，
   比如小窗口时在看 Java，全屏后变成了 JavaScript。

   做法：平时记住"视口 40% 高度处那条线，落在哪个章节的哪个位置"；
   窗口大小一变，就把滚动位置调整到让这条线仍然落在同一章节的同一位置。
   页面由 <main> 下的若干 <section> 组成即可使用。
   ========================================================= */
(() => {
  'use strict';

  const sections = Array.from(document.querySelectorAll('main > section'));
  if (!sections.length) return;

  const LINE = 0.4; // 读者正在看的那条线：距视口顶部 40% 处
  const lineY = () => window.innerHeight * LINE;

  let anchor = null; // { el: 章节, frac: 这条线在该章节里的相对位置（0 ~ 1）}
  let ticking = false;

  function capture() {
    // 在页面最顶部时不需要锚点：缩放后依然停在最顶部
    if (window.scrollY <= 1) {
      anchor = null;
      return;
    }
    const y = lineY();
    for (const el of sections) {
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.top <= y && r.bottom > y) {
        anchor = { el, frac: (y - r.top) / r.height };
        return;
      }
    }
  }

  function restore() {
    if (!anchor) return;
    const r = anchor.el.getBoundingClientRect();
    const target = window.scrollY + r.top + anchor.frac * r.height - lineY();
    window.scrollTo({ top: Math.max(0, target), behavior: 'instant' });
  }

  // 滚动时（每帧最多一次）更新锚点
  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        capture();
      });
    },
    { passive: true }
  );

  // 窗口大小一变，就按锚点把位置补回来（拖动窗口时每一帧都会补）
  window.addEventListener('resize', restore);

  capture();
})();
