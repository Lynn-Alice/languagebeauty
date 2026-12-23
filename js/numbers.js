/* 数里行间：按当前年份计算语言年龄；没有 JS 时显示页面里写好的 2026 年数值 */
(() => {
  'use strict';

  const now = new Date().getFullYear();
  const oldest = now - 1958;

  document.querySelectorAll('[data-year]').forEach((el) => {
    const age = now - Number(el.dataset.year);
    el.querySelector('[data-age]').textContent = age;
    if (el.classList.contains('age')) el.style.setProperty('--w', (age / oldest).toFixed(3));
  });

  // 两个大数字：进入视野后从 0 递增，先快后慢，同时停在各自的年龄上
  const pair = document.querySelector('.pair');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!pair || reduced || !('IntersectionObserver' in window)) return;

  const DURATION = 1800; // 毫秒
  const START_DELAY = 400; // 等数字浮现出来再开始数
  const nums = Array.from(pair.querySelectorAll('[data-age]'), (el) => ({ el, target: Number(el.textContent) }));
  nums.forEach(({ el }) => { el.textContent = 0; });

  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect(); // 只播一次

    let start;
    const tick = (time) => {
      if (start === undefined) start = time;
      const t = Math.min((time - start) / DURATION, 1);
      const eased = 1 - (1 - t) ** 3;
      nums.forEach(({ el, target }) => { el.textContent = Math.round(target * eased); });
      if (t < 1) requestAnimationFrame(tick);
    };
    setTimeout(() => requestAnimationFrame(tick), START_DELAY);
  }, { threshold: 0.6 });
  observer.observe(pair);
})();
