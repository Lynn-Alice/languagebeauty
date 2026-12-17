/* =========================================================
   滚动渐显（语言长廊、美的维度共用）
   - 带 .reveal 的元素滚动到时渐显一次；样式在 css/languages.css 里（.js .reveal）。
     页面要在 <head> 里先给 <html> 加上 js 类，没有 JS 时内容本来就全部可见
   - 进页面时，页首后面的那一节（用引入本脚本的 data-intro 属性给出选择器）要先出现，
     不能让读者面对一片空白：整体先等一小会儿再开始，文字先升起，
     代码卡片在文字升到约 70% 时跟上；并且等浏览器把"隐藏的样子"画出第一帧之后再开始，
     过渡才会真正播放，不会直接弹出来
   - 用法：<script src="js/reveal.js" data-intro=".xxx-hero + .xxx-section"></script>
   - 浏览器不支持 IntersectionObserver 时，全部直接显示
   ========================================================= */
(() => {
  'use strict';

  // 进页面时的节奏（单位：秒），想调只改这里：
  // INTRO_DELAY    整体先等一小会儿再开始（只等一点点）
  // INTRO_CARD_LAG 代码卡片比文字晚多久开始。文字的上移约 0.21 秒走完 70%（此时透明度因为起步慢，约 38%），
  //                取 0.21 秒，大约就是文字升到七成的时候
  const INTRO_DELAY = 0.15;
  const INTRO_CARD_LAG = 0.21;

  const items = Array.from(document.querySelectorAll('.reveal'));

  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  /* ---------- 1. 进页面时先出现的那一节 ---------- */
  const script = document.currentScript;
  const introSelector = script ? script.dataset.intro : '';
  const introSection = introSelector ? document.querySelector(introSelector) : null;
  const intro = introSection ? Array.from(introSection.querySelectorAll('.reveal')) : [];

  let introShown = false;
  function showIntro() {
    if (introShown) return;
    introShown = true;
    intro.forEach((el) => {
      const isCard = el.classList.contains('code-card');
      el.style.transitionDelay = `${INTRO_DELAY + (isCard ? INTRO_CARD_LAG : 0)}s`;
      // 只在进页面这一次延迟，播完就还给样式表
      el.addEventListener(
        'transitionend',
        () => {
          el.style.transitionDelay = '';
        },
        { once: true }
      );
      el.classList.add('is-visible');
    });
  }

  // 连等两帧：第一帧把隐藏的样子画出来，第二帧再点亮。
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
