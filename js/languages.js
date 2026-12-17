/* =========================================================
   语言长廊：
   1. 滚动到哪里，哪里渐显（第一章进页面时整体先等一小会儿，文字先、代码卡片稍后）
   2. 点击年表胶囊时，平滑地滚动到对应章节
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

  /* ---------- 1. 滚动渐显 ---------- */
  // 进页面时的节奏（单位：秒），想调只改这里：
  // INTRO_DELAY    整体先等一小会儿再开始（只等一点点）
  // INTRO_CARD_LAG 第一章里代码卡片比文字晚多久开始。文字的上移约 0.21 秒走完 70%（此时透明度因为起步慢，约 38%），
  //                取 0.21 秒，大约就是文字升到七成的时候
  const INTRO_DELAY = 0.15;
  const INTRO_CARD_LAG = 0.21;

  const items = Array.from(document.querySelectorAll('.reveal'));

  if (!('IntersectionObserver' in window)) {
    // 浏览器太老、不支持 IntersectionObserver：直接全部显示
    items.forEach((el) => el.classList.add('is-visible'));
  } else {
    // 进页面时第一章（紧跟在页首后面的那一章）就要出现，不能让读者面对一片空白；
    // 等浏览器把"隐藏的样子"画出第一帧之后再开始，过渡才会真正播放，不会直接弹出来
    const firstChapter = document.querySelector('.lang-hero + .chapter');
    const intro = firstChapter ? Array.from(firstChapter.querySelectorAll('.reveal')) : [];

    let introShown = false;
    const showIntro = () => {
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
    };
    // 连等两帧；万一浏览器暂停了动画帧（例如页面在后台标签里打开），1 秒后也要显示
    requestAnimationFrame(() => requestAnimationFrame(showIntro));
    setTimeout(showIntro, 1000);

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
  }

  /* ---------- 2. 年表：平滑滚动到对应章节 ---------- */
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

  document.querySelectorAll('a.chip[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const id = link.getAttribute('href').slice(1);
      const section = document.getElementById(id);
      if (!section) return;
      e.preventDefault();

      // 对齐到章节内容的顶部，并留出导航栏的高度，避开章节上方那一大片留白
      const target = section.querySelector('.chapter__grid') || section;
      const top =
        target.getBoundingClientRect().top + window.scrollY - (nav ? nav.offsetHeight : 0) - 32;
      scrollToY(top);
      history.replaceState(null, '', `#${id}`);
    });
  });
})();
