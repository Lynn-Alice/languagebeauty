/* =========================================================
   探索页：展示轮播（只展示，不跳转）
   - 手滑、触控板、键盘切换时，吸附到整张卡片由浏览器的 scroll-snap 负责
   - 点圆点、自动播放、方向键触发的切换，由本脚本用贝塞尔曲线驱动滚动
     （浏览器自带的平滑滚动无法自定义曲线，手感偏快偏硬）
   - 本脚本还负责：生成圆点与播放 / 暂停 / 重播按钮、自动播放、圆点与滚动位置同步
   - 自动播放播完一轮（第 7 张走完）后停在最后一张，按钮变成"重播"
   - 没有本脚本时，卡片仍可横向滑动，只是没有圆点和按钮
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 手感参数 ---------- */
  const AUTOPLAY_MS = 7000;         // 每张卡片的停留时间（会写进 CSS 变量，圆点填充动画与它同步）
  const MOVE_MS = 900;              // 切换一张的动画时长：卡片滑动与圆点变形共用
  const MOVE_EASE = [0.4, 0, 0.2, 1]; // 切换动画的贝塞尔曲线（先缓后快再缓）；同样写进 CSS 变量
  const SETTLE_MS = 150;            // 程序触发的滚动停下后，等多久再恢复"按滚动位置判断当前张"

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

  let index = 0;            // 当前第几张（从 0 数起）
  let playing = !reduced(); // 自动播放是否开着；系统要求减少动态效果时默认关闭
  let finished = false;     // 是否已经播完一轮（停在最后一张，按钮显示"重播"）
  let visible = true;       // 轮播是否在屏幕里
  let navigating = false;   // 正在由脚本滚动：这期间不根据滚动位置改当前张，避免 7 → 1 时圆点一路闪过
  let settleTimer = 0;
  let scrollFrame = 0;
  let slideFrame = 0;       // 脚本滚动动画的 requestAnimationFrame 编号，0 表示没有在滚
  const dots = [];

  root.style.setProperty('--showcase-dur', AUTOPLAY_MS + 'ms');
  root.style.setProperty('--showcase-move', MOVE_MS + 'ms');
  root.style.setProperty('--showcase-ease', 'cubic-bezier(' + MOVE_EASE.join(', ') + ')');

  /* ---------- 贝塞尔曲线（与 CSS 的 cubic-bezier() 同一条曲线） ---------- */
  function cubicBezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sampleX = function (t) { return ((ax * t + bx) * t + cx) * t; };
    const sampleY = function (t) { return ((ay * t + by) * t + cy) * t; };
    const slopeX = function (t) { return (3 * ax * t + 2 * bx) * t + cx; };
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 8; i++) { // 先用牛顿法求 x 对应的 t
        const err = sampleX(t) - x;
        if (Math.abs(err) < 1e-6) return sampleY(t);
        const slope = slopeX(t);
        if (Math.abs(slope) < 1e-6) break;
        t -= err / slope;
      }
      let lo = 0, hi = 1; // 牛顿法不收敛时退回二分法
      t = x;
      for (let i = 0; i < 24; i++) {
        const v = sampleX(t);
        if (Math.abs(v - x) < 1e-6) break;
        if (v < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return sampleY(t);
    };
  }
  const ease = cubicBezier(MOVE_EASE[0], MOVE_EASE[1], MOVE_EASE[2], MOVE_EASE[3]);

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
    // 三个图标都画在 32×32 的画布上（显示尺寸 2rem，1 个单位 = 1px），尺寸、粗细、圆角按 Apple 官网实测重绘：
    // 暂停 = 两根 7.4×20.6 的圆角竖条；播放 = 约 19×21 的圆角三角形（重心对准圆心）；重播 = 半径 10、线宽 3.4 的弧线加箭头
    '<svg class="showcase__icon-pause" viewBox="0 0 32 32" aria-hidden="true">' +
      '<rect x="7.2" y="5.7" width="7.4" height="20.6" rx="2.2"/><rect x="17.4" y="5.7" width="7.4" height="20.6" rx="2.2"/></svg>' +
    // 播放：三角形顶点已向内缩 2.6，再用 2×2.6 的描边加圆角连接，得到圆角半径 2.6 的外轮廓（样式见 css/guide.css）
    '<svg class="showcase__icon-play" viewBox="0 0 32 32" aria-hidden="true">' +
      '<path d="M12.27 9.91V22.09L23.29 16Z"/></svg>' +
    '<svg class="showcase__icon-replay" viewBox="0 0 32 32" aria-hidden="true">' +
      '<path d="M25.96 16.87A10 10 0 1 1 18.59 6.34"/><path d="M18.9 2.3L21.7 7.2L16.8 10"/></svg>';
  toggle.addEventListener('click', function () {
    if (finished) { // 重播：回到第一张，重新开始自动播放
      finished = false;
      playing = true;
      goTo(0, true);
      sync();
      return;
    }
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
    root.classList.toggle('is-finished', finished);
    toggle.setAttribute('aria-label', finished ? '重新播放' : playing ? '暂停自动播放' : '开始自动播放');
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

  // 停掉脚本滚动动画，并恢复整张吸附
  function stopSlide() {
    if (!slideFrame) return;
    cancelAnimationFrame(slideFrame);
    slideFrame = 0;
    track.style.scrollSnapType = '';
  }

  // 读者用手、触控板接管时：停掉动画，之后按滚动位置判断当前张
  function takeOver() {
    stopSlide();
    navigating = false;
    clearTimeout(settleTimer);
  }

  // 用贝塞尔曲线把 scrollLeft 滚到 left。动画期间临时关掉吸附，否则每一帧都会被吸回最近的一张
  function slideTo(left) {
    stopSlide();
    const from = track.scrollLeft;
    const dist = left - from;
    if (Math.abs(dist) < 1) {
      track.scrollLeft = left;
      return;
    }
    track.style.scrollSnapType = 'none';
    const t0 = performance.now();
    function frame(now) {
      const p = Math.max(0, Math.min(1, (now - t0) / MOVE_MS));
      track.scrollLeft = from + dist * ease(p);
      if (p < 1) {
        slideFrame = requestAnimationFrame(frame);
      } else {
        slideFrame = 0;
        track.scrollLeft = left;
        track.style.scrollSnapType = '';
      }
    }
    slideFrame = requestAnimationFrame(frame);
  }

  function goTo(i, smooth) {
    i = clamp(i);
    if (finished && i !== COUNT - 1) { // 播完后读者翻去了别的卡片：按钮从"重播"变回"播放"
      finished = false;
      sync();
    }
    setActive(i);
    navigating = true;
    armSettle(); // 目标位置就是当前位置时不会有滚动事件，靠这个定时器解除标记
    if (smooth && !reduced()) {
      slideTo(i * step());
    } else {
      stopSlide();
      track.scrollLeft = i * step();
    }
  }

  // 自动播放：走到下一张；第 7 张走完就停在最后一张，不再回到第一张
  function advance() {
    if (index >= COUNT - 1) {
      playing = false;
      finished = true;
      sync();
      return;
    }
    goTo(index + 1, true);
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

  // 读者伸手滑动时，立刻中止脚本动画
  track.addEventListener('pointerdown', takeOver);
  track.addEventListener('touchstart', takeOver, { passive: true });
  track.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) takeOver(); // 只有横向滚动才算接管，竖向滚页面不打断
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
        takeOver();
        playing = false;
        sync();
      }
    });
  }

  setActive(0);
  sync();
})();
