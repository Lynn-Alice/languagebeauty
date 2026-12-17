/* =========================================================
   探索页：展示轮播（只展示，不跳转）
   - 横向滑动、吸附到整张卡片由浏览器的 scroll-snap 负责（触屏、触控板、键盘都能用）
   - 本脚本负责：生成圆点与播放 / 暂停按钮、自动播放、圆点与滚动位置同步
   - 没有本脚本时，卡片仍可横向滑动，只是没有圆点和按钮
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 手感参数 ---------- */
  const AUTOPLAY_MS = 5000; // 每张卡片的停留时间（暂定 5 秒，要和 css/guide.css 的圆点填充动画保持同一个值，这里会写进 CSS 变量）
  const SETTLE_MS = 150;    // 程序触发的滚动停下后，等多久再恢复"按滚动位置判断当前张"

  const root = document.querySelector('[data-showcase]');
  if (!root) return;

  const track = root.querySelector('.showcase__track');
  const cards = Array.prototype.slice.call(track.children);
  const COUNT = cards.length;
  if (COUNT < 2) return;

  const mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() {
    return !!(mqReduce && mqReduce.matches);
  }

  let index = 0;           // 当前第几张（从 0 数起）
  let playing = !reduced(); // 用户是否开着自动播放；系统要求减少动态效果时默认关闭
  let visible = true;      // 轮播是否在屏幕里
  let navigating = false;  // 正在由脚本滚动：这期间不根据滚动位置改当前张，避免 7 → 1 时圆点一路闪过
  let settleTimer = 0;
  let scrollFrame = 0;
  const dots = [];

  root.style.setProperty('--showcase-dur', AUTOPLAY_MS + 'ms');

  /* ---------- 生成控件 ---------- */
  const controls = document.createElement('div');
  controls.className = 'showcase__controls';

  const pill = document.createElement('div');
  pill.className = 'showcase__pill';
  pill.setAttribute('role', 'group');
  pill.setAttribute('aria-label', '选择展示卡片');

  cards.forEach(function (_, i) {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'showcase__dot';
    dot.setAttribute('aria-label', '第 ' + (i + 1) + ' 张，共 ' + COUNT + ' 张');
    dot.innerHTML = '<span class="showcase__dot-mark"><span class="showcase__dot-fill"></span></span>';
    dot.addEventListener('click', function () {
      goTo(i, true);
    });
    pill.appendChild(dot);
    dots.push(dot);
  });

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'showcase__toggle';
  toggle.innerHTML =
    '<svg class="showcase__icon-pause" viewBox="0 0 20 20" aria-hidden="true">' +
      '<rect x="4" y="3" width="4" height="14" rx="1"/><rect x="12" y="3" width="4" height="14" rx="1"/></svg>' +
    '<svg class="showcase__icon-play" viewBox="0 0 20 20" aria-hidden="true">' +
      '<path d="M6 3.6v12.8a.8.8 0 0 0 1.2.7l10.2-6.4a.8.8 0 0 0 0-1.4L7.2 2.9A.8.8 0 0 0 6 3.6z"/></svg>';
  toggle.addEventListener('click', function () {
    playing = !playing;
    sync();
  });

  controls.appendChild(pill);
  controls.appendChild(toggle);
  root.appendChild(controls);

  /* ---------- 状态同步 ---------- */

  // 当前张的圆点拉长，其余收成小圆点
  function setActive(i) {
    index = i;
    dots.forEach(function (dot, k) {
      const on = k === i;
      dot.classList.toggle('is-active', on);
      if (on) {
        dot.setAttribute('aria-current', 'true');
      } else {
        dot.removeAttribute('aria-current');
      }
    });
  }

  // 自动播放是否真的在走：用户开着、轮播在屏幕里、标签页在前台
  function sync() {
    const running = playing && visible && !document.hidden;
    root.classList.toggle('is-running', running);
    root.classList.toggle('is-paused', !playing);
    toggle.setAttribute('aria-label', playing ? '暂停自动播放' : '开始自动播放');
  }

  /* ---------- 滚动 ---------- */

  // 相邻两张卡片的左缘间距（卡片宽度 + 间隙）；随窗口缩放而变，所以每次现算
  function step() {
    return cards[1].offsetLeft - cards[0].offsetLeft;
  }

  function clamp(i) {
    return Math.max(0, Math.min(COUNT - 1, i));
  }

  function armSettle() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(function () {
      navigating = false;
    }, SETTLE_MS);
  }

  function goTo(i, smooth) {
    i = clamp(i);
    setActive(i);
    navigating = true;
    armSettle(); // 目标位置就是当前位置时不会有滚动事件，靠这个定时器解除标记
    track.scrollTo({
      left: i * step(),
      behavior: smooth && !reduced() ? 'smooth' : 'auto'
    });
  }

  // 自动播放：走到最后一张后回到第一张
  function advance() {
    goTo(index + 1 >= COUNT ? 0 : index + 1, true);
  }

  // 用手滑动时，按滚动位置判断当前是哪一张
  track.addEventListener('scroll', function () {
    if (navigating) {
      armSettle();
      return;
    }
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(function () {
      scrollFrame = 0;
      const i = clamp(Math.round(track.scrollLeft / step()));
      if (i !== index) setActive(i);
    });
  }, { passive: true });

  // 当前圆点的填充走完 = 这一张停留够久了
  root.addEventListener('animationend', function (e) {
    if (e.animationName === 'showcase-fill') advance();
  });

  // 键盘：轨道获得焦点后，左右方向键翻页，Home / End 到头尾
  track.addEventListener('keydown', function (e) {
    let target = null;
    if (e.key === 'ArrowLeft') target = index - 1;
    else if (e.key === 'ArrowRight') target = index + 1;
    else if (e.key === 'Home') target = 0;
    else if (e.key === 'End') target = COUNT - 1;
    if (target === null) return;
    e.preventDefault();
    goTo(target, true);
  });

  // 窗口缩放后卡片宽度变了，把当前张重新对齐（不做动画）
  window.addEventListener('resize', function () {
    goTo(index, false);
  });

  /* ---------- 暂停条件 ---------- */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      sync();
    }, { threshold: 0.3 }).observe(root);
  }

  document.addEventListener('visibilitychange', sync);

  // 运行中系统切到"减少动态效果"：停止自动播放
  if (mqReduce && mqReduce.addEventListener) {
    mqReduce.addEventListener('change', function () {
      if (reduced()) {
        playing = false;
        sync();
      }
    });
  }

  setActive(0);
  sync();
})();
