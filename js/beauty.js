/* =========================================================
   美的维度：滚动到哪里，哪里渐显（和语言长廊一样）
   - 带 .reveal 的元素（每个维度的文字、代码卡片，以及结语）在滚动到时渐显一次
   - 渐显的样式在 css/languages.css 里（.js .reveal），本页直接复用
   - 第一个维度（紧跟在页首后面的那一节）进页面就显示，不让读者面对一片空白；
     为了不显得操之过急：等浏览器把"隐藏的样子"画出第一帧之后再开始，
     并且文字先升起，代码卡片再等一小会儿（小窗口里两者上下叠放，同时开始会很乱）
   - 浏览器不支持 IntersectionObserver 时，全部直接显示；没有 JS 时本来就全部可见
   ========================================================= */
(() => {
  'use strict';

  // 刚进页面时，代码卡片比文字晚多少秒开始升起；想调节奏只改这里
  const INTRO_CARD_DELAY = 0.4;

  const items = Array.from(document.querySelectorAll('.reveal'));

  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  /* ---------- 1. 进页面时的第一个维度 ---------- */
  const firstSection = document.querySelector('.bty-hero + .bty-section');
  const intro = firstSection ? Array.from(firstSection.querySelectorAll('.reveal')) : [];

  let introShown = false;
  function showIntro() {
    if (introShown) return;
    introShown = true;
    intro.forEach((el) => {
      if (el.classList.contains('code-card')) {
        el.style.transitionDelay = `${INTRO_CARD_DELAY}s`;
        // 只在进页面这一次延迟，播完就还给样式表
        el.addEventListener(
          'transitionend',
          () => {
            el.style.transitionDelay = '';
          },
          { once: true }
        );
      }
      el.classList.add('is-visible');
    });
  }

  // 连等两帧：第一帧把隐藏的样子画出来，第二帧再点亮，过渡才会真正播放，不会直接弹出来。
  // 万一浏览器暂停了动画帧（例如页面在后台标签里打开），1 秒后也要显示，不能一直空白
  requestAnimationFrame(() => requestAnimationFrame(showIntro));
  setTimeout(showIntro, 1000);

  /* ---------- 2. 其余的块：滚动到才渐显 ---------- */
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
    if (!intro.includes(el)) observer.observe(el);
  });
})();
