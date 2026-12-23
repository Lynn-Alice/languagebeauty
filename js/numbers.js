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
})();
