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

  // 大数字和卡片里的数字：进入视野后从 0 递增，先慢、再快、再慢；同一组同时开始、同时停下
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) return;

  const DURATION = 1800; // 毫秒
  const START_DELAY = 400; // 等数字浮现出来再开始数

  // 贝塞尔曲线 cubic-bezier(0.4, 0, 0.15, 1)：数字跳动很快提起速来，最后慢慢停下
  // 改总时长时，收尾减速的时间约为 (1 - 0.15) × DURATION
  const bezier = (p1, p2, u) => 3 * p1 * u * (1 - u) ** 2 + 3 * p2 * u ** 2 * (1 - u) + u ** 3;
  const ease = (x) => {
    let low = 0;
    let high = 1;
    // 二分求出横坐标为 x 时的参数，再算纵坐标
    for (let i = 0; i < 20; i += 1) {
      const mid = (low + high) / 2;
      if (bezier(0.4, 0.15, mid) < x) low = mid;
      else high = mid;
    }
    return x >= 1 ? 1 : bezier(0, 1, low);
  };

  // 每一块各自观察：窄屏下卡片上下排列时，滚到哪张才数哪张
  document.querySelectorAll('.pair, .num-card').forEach((block) => {
    const nums = Array.from(block.querySelectorAll('[data-age], [data-count]'), (el) => {
      const text = el.textContent;
      const digits = (text.split('.')[1] || '').length;
      return { el, target: Number(text), digits };
    });
    nums.forEach(({ el, digits }) => { el.textContent = (0).toFixed(digits); });

    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect(); // 只播一次

      let start;
      const tick = (time) => {
        if (start === undefined) start = time;
        const t = Math.min((time - start) / DURATION, 1);
        const eased = ease(t);
        nums.forEach(({ el, target, digits }) => { el.textContent = (target * eased).toFixed(digits); });
        if (t < 1) requestAnimationFrame(tick);
      };
      setTimeout(() => requestAnimationFrame(tick), START_DELAY);
    }, { threshold: 0.6 });
    observer.observe(block);
  });
})();
