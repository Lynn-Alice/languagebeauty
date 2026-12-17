/* =========================================================
   美的维度：滚动到哪里，哪里渐显（和语言长廊一样）
   - 带 .reveal 的元素（每个维度的文字、代码卡片，以及结语）在滚动到时渐显一次
   - 渐显的样式在 css/languages.css 里（.js .reveal），本页直接复用
   - 第一个维度（紧跟在页首后面的那一节）进页面就直接显示，不让读者面对一片空白
   - 浏览器不支持 IntersectionObserver 时，全部直接显示；没有 JS 时本来就全部可见
   ========================================================= */
(() => {
  'use strict';

  const items = Array.from(document.querySelectorAll('.reveal'));

  const firstSection = document.querySelector('.bty-hero + .bty-section');
  if (firstSection) {
    firstSection.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-visible'));
  }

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
    // 元素刚露出一点点就开始渐显，不会出现"已经滚到了却还是一片空白"
    { threshold: 0, rootMargin: '0px 0px -4% 0px' }
  );
  items.forEach((el) => {
    if (!el.classList.contains('is-visible')) observer.observe(el);
  });
})();
