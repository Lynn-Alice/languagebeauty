/* =========================================================
   语言长廊：滚动到哪里，哪里渐显
   ========================================================= */
(() => {
  'use strict';

  const items = Array.from(document.querySelectorAll('.reveal'));

  // 浏览器太老、不支持 IntersectionObserver：直接全部显示
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target); // 只渐显一次
      });
    },
    // 元素露出一小截、且离底边有一点距离时才触发，渐显更自然
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
  );

  items.forEach((el) => observer.observe(el));
})();
