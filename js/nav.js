/* =========================================================
   顶部菜单栏：窄屏折叠成菜单按钮（样式见 css/base.css 的"导航栏"一节）

   - 只在窄屏（≤ 48rem，与 base.css 里的媒体查询保持一致）才折叠；更宽时菜单一直是一排
   - 点按钮展开时，菜单栏本身长高成整屏（见 css/base.css），同时锁住页面滚动（给 <html> 加 is-nav-open）；
     展开 / 收起的动画期间 .nav 带 is-animating
   - 点按钮展开 / 收起；点菜单里的链接、按 Esc、点菜单栏以外的地方，都会收起
   - 窗口变宽（越过折叠宽度）时自动收起，避免回到宽屏后状态不对
   - 页面离开最顶部时给 .nav 加上 is-scrolled，打开毛玻璃；回到最顶部就关闭（页面顶部背后没有内容，模糊只会拖慢缩放窗口时的绘制）
   - 没有这个脚本时，菜单不折叠，一直保持一排，也没有毛玻璃
   - 首页没有菜单栏，不需要引入它
   ========================================================= */
(() => {
  'use strict';

  const nav = document.querySelector('.nav');
  const toggle = nav && nav.querySelector('.nav__toggle');
  const menu = nav && nav.querySelector('.nav__links');

  // 毛玻璃按需开启：只在页面离开最顶部时才加 is-scrolled（scroll 监听是 passive 的，只在跨过 0 时改一次类名）
  if (nav) {
    let scrolled = null;
    const updateScrolled = () => {
      const next = window.scrollY > 0;
      if (next === scrolled) return;
      scrolled = next;
      nav.classList.toggle('is-scrolled', next);
    };
    window.addEventListener('scroll', updateScrolled, { passive: true });
    updateScrolled();
  }

  if (!toggle || !menu) return;

  const narrow = window.matchMedia('(max-width: 48rem)');
  const root = document.documentElement;
  let animTimer = 0;

  nav.classList.add('is-collapsible');

  // 展开 / 收起期间给 .nav 加 is-animating：这段时间保留毛玻璃、面板里不能滚动；动画结束后去掉
  function endAnimating() {
    clearTimeout(animTimer);
    nav.classList.remove('is-animating');
  }

  function startAnimating() {
    nav.classList.add('is-animating');
    clearTimeout(animTimer);
    animTimer = setTimeout(endAnimating, 700); // 兜底：万一没有收到 transitionend
  }

  menu.addEventListener('transitionend', (event) => {
    if (event.target === menu && event.propertyName === 'height') endAnimating();
  });

  // instant 为 true 时不做动画（窗口变宽越过折叠宽度时，面板马上就不再是折叠样式了）
  function setOpen(open, instant = false) {
    const wasOpen = nav.classList.contains('is-open');
    nav.classList.toggle('is-open', open);
    root.classList.toggle('is-nav-open', open); // 展开时锁住页面滚动
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    if (instant) endAnimating();
    else if (open !== wasOpen) startAnimating();
  }

  toggle.addEventListener('click', () => {
    setOpen(!nav.classList.contains('is-open'));
  });

  // 点了菜单里的链接：收起（页面马上会跳转，也避免锚点跳转后面板还开着）
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });

  document.addEventListener('click', (event) => {
    if (!nav.contains(event.target)) setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });

  narrow.addEventListener('change', () => setOpen(false, true));
})();
