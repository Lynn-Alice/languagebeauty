/* =========================================================
   顶部菜单栏：窄屏折叠成菜单按钮（样式见 css/base.css 的"导航栏"一节）

   - 只在窄屏（≤ 40rem，与 base.css 里的媒体查询保持一致）才折叠
   - 点按钮展开 / 收起；点菜单里的链接、按 Esc、点菜单栏以外的地方，都会收起
   - 窗口变宽（越过折叠宽度）时自动收起，避免回到宽屏后状态不对
   - 没有这个脚本时，菜单不折叠，一直保持一排
   - 首页没有菜单栏，不需要引入它
   ========================================================= */
(() => {
  'use strict';

  const nav = document.querySelector('.nav');
  const toggle = nav && nav.querySelector('.nav__toggle');
  const menu = nav && nav.querySelector('.nav__links');
  if (!toggle || !menu) return;

  const narrow = window.matchMedia('(max-width: 40rem)');

  nav.classList.add('is-collapsible');

  function setOpen(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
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

  narrow.addEventListener('change', () => setOpen(false));
})();
