/* =========================================================
   滚动渐显（语言长廊、美的维度共用）
   - 带 .reveal 的元素滚动到时渐显一次；样式在 css/languages.css 里（.js .reveal）。
     页面要在 <head> 里先给 <html> 加上 js 类，没有 JS 时内容本来就全部可见
   - 进页面时，页首后面的那一节（用引入本脚本的 data-intro 属性给出选择器）要先出现，
     不能让读者面对一片空白：整体先等一小会儿再开始，文字先升起；
     代码卡片在文字下面（上下排列）时，等文字升到约 70% 再跟上；
     在文字旁边（左右并排）时，两块同时在视野里，卡片几乎同时跟上，免得显得拖沓；
     并且等浏览器把"隐藏的样子"画出第一帧之后再开始，过渡才会真正播放，不会直接弹出来
   - 用法：<script src="js/reveal.js" data-intro=".xxx-hero + .xxx-section"></script>
   - 浏览器不支持 IntersectionObserver 时，全部直接显示
   - Safari 在页面滚动时播放 CSS 过渡会一顿一顿，所以 Safari 里淡入和上移改由脚本逐帧驱动；
     时长、延迟、曲线仍从样式表读取，其他浏览器照旧用 CSS 过渡
   ========================================================= */
(() => {
  'use strict';

  // 进页面时的节奏（单位：秒），想调只改这里：
  // INTRO_DELAY    整体先等一小会儿再开始（只等一点点）
  // INTRO_CARD_LAG 卡片在文字下面（上下排列）时，比文字晚多久开始。文字的上移约 0.21 秒走完 70%
  //                （此时透明度因为起步慢，约 38%），取 0.21 秒，大约就是文字升到七成的时候
  // INTRO_CARD_LAG_SIDE 卡片在文字旁边（左右并排）时的延迟：两块同时在视野里，晚太多会显得拖沓，
  //                只留一点点错开的层次
  const INTRO_DELAY = 0.15;
  const INTRO_CARD_LAG = 0.21;
  const INTRO_CARD_LAG_SIDE = 0.06;

  const items = Array.from(document.querySelectorAll('.reveal'));

  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  /* ---------- 点亮一个块 ---------- */
  const SCRIPTED = navigator.vendor === 'Apple Computer, Inc.';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  // CSS 缓动曲线：给定时间比例 x，返回进度
  function bezier(x1, y1, x2, y2) {
    const at = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
    return (x) => {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 24; i += 1) {
        const mid = (lo + hi) / 2;
        if (at(x1, x2, mid) < x) lo = mid;
        else hi = mid;
      }
      return at(y1, y2, (lo + hi) / 2);
    };
  }

  // 按逗号拆分计算后的样式列表（cubic-bezier 括号里的逗号不拆）
  const list = (value) => value.split(/,(?![^(]*\))/).map((item) => item.trim());

  // delay（秒）只在进页面时给出；不给就用样式表里的延迟
  function show(el, delay) {
    if (!SCRIPTED || reduced.matches) {
      if (delay !== undefined) {
        el.style.transitionDelay = `${delay}s`;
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
      return;
    }

    const style = getComputedStyle(el);
    const props = list(style.transitionProperty);
    const durations = list(style.transitionDuration);
    const delays = list(style.transitionDelay);
    const easings = list(style.transitionTimingFunction);
    const pick = (name) => {
      const i = props.indexOf(name);
      if (i < 0) return { duration: 0, wait: 0, ease: (x) => x };
      const easing = easings[i % easings.length];
      const points = easing.startsWith('cubic-bezier')
        ? easing.slice(easing.indexOf('(') + 1, -1).split(',').map(Number)
        : [0.25, 0.1, 0.25, 1]; // 关键字 ease
      return {
        duration: parseFloat(durations[i % durations.length]),
        wait: delay !== undefined ? delay : parseFloat(delays[i % delays.length]),
        ease: bezier(...points),
      };
    };
    const fade = pick('opacity');
    const move = pick('transform');
    const fromOpacity = parseFloat(style.opacity);
    const fromY = style.transform === 'none' ? 0 : new DOMMatrixReadOnly(style.transform).m42;

    // 先停在起点，并只关掉这两个属性的过渡（悬停等其他过渡保留）
    const mute = (values) =>
      props
        .map((name, i) => (name === 'opacity' || name === 'transform' ? '0s' : values[i % values.length]))
        .join(', ');
    el.style.opacity = fromOpacity;
    el.style.transform = `translateY(${fromY}px)`;
    el.style.transitionDuration = mute(durations);
    el.style.transitionDelay = mute(delays);
    el.classList.add('is-visible');

    const progress = (part, seconds) => {
      const x = part.duration ? (seconds - part.wait) / part.duration : 1;
      return x >= 1 ? 1 : x <= 0 ? 0 : part.ease(x);
    };
    const end = Math.max(fade.wait + fade.duration, move.wait + move.duration);
    let start = null;
    const step = (now) => {
      if (start === null) start = now;
      const seconds = (now - start) / 1000;
      if (seconds < end) {
        el.style.opacity = fromOpacity + (1 - fromOpacity) * progress(fade, seconds);
        el.style.transform = `translateY(${fromY * (1 - progress(move, seconds))}px)`;
        requestAnimationFrame(step);
        return;
      }
      el.style.opacity = '';
      el.style.transform = '';
      el.style.transitionDuration = '';
      el.style.transitionDelay = '';
    };
    requestAnimationFrame(step);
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

    // 卡片是在文字下面还是旁边：不写死窗口宽度，直接比位置，布局在哪个宽度切换都适用。
    // 此时所有块的"隐藏的样子"都下移了同样的距离，比较的结果不受影响
    const textBottom = Math.max(
      0,
      ...intro
        .filter((el) => !el.matches('.code-card, .pair'))
        .map((el) => el.getBoundingClientRect().bottom)
    );

    intro.forEach((el) => {
      const isCard = el.matches('.code-card, .pair');
      let lag = 0;
      if (isCard) {
        const below = el.getBoundingClientRect().top >= textBottom - 2;
        lag = below ? INTRO_CARD_LAG : INTRO_CARD_LAG_SIDE;
      }
      show(el, INTRO_DELAY + lag);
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
        show(entry.target);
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
