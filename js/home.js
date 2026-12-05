/* =========================================================
   首页开场动画：Hello, World! 镜头拉远
   一条时间轴驱动全部画面：缩放、景深、代码渐显、语言轮换
   跳过与重播不会"秒切"：画面会从当前状态顺滑地过渡到目标状态
   ========================================================= */
(() => {
  'use strict';

  /* ---------- 时间轴（毫秒） ---------- */
  const HOLD = 500; // 开场：Hello, World! 直接出现，静静停留
  const END = 4000; // 拉远结束，整个动画约 4 秒
  const COPY_AT = 3300; // 标题与导航栏开始淡入
  const CODE_IN = 650; // 周围代码开始渐显
  const CODE_IN_DUR = 1100;
  const LANG_STEP = 560; // 动画期间，每种语言停留的时长
  const AMBIENT_STEP = 3200; // 动画结束后，背景语言缓慢轮换的间隔

  /* ---------- 镜头与景深参数 ---------- */
  const CODE_OPACITY = 0.5; // 周围代码的亮度（Hello, World! 始终是 1）
  const CLEAR_START = 0.26; // 清晰区域半径 ÷ 屏幕半对角线：起始（只围着 Hello, World!）
  const CLEAR_END = 0.62; // 清晰区域半径：结束（镜头拉开后，清晰区域扩大到大半个屏幕）

  /* ---------- 手感参数 ----------
     cubicBezier(x1, y1, x2, y2) 和 CSS 的 cubic-bezier 用法一致 */
  // 开场拉远：缓缓起步 → 加速 → 长长地减速到停下
  const zoomEase = cubicBezier(0.6, 0, 0.1, 1);
  // 点击跳过：从当前位置顺滑地滑向最终画面（起步轻柔，因为镜头此刻可能正在运动）
  const SKIP_MS = 1200;
  const skipEase = cubicBezier(0.3, 0.1, 0.1, 1);
  // 重播开场：镜头先平稳地推回起点，Hello, World! 归位，再开始新一轮
  const REWIND_MS = 1000;
  const rewindEase = cubicBezier(0.6, 0, 0.15, 1);

  /* ---------- 小工具 ---------- */
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const lerp = (a, b, x) => a + (b - a) * x;
  const easeOut = (x, n) => 1 - Math.pow(1 - x, n);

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

  /* ---------- 元素 ---------- */
  const body = document.body;
  const stage = document.getElementById('stage');
  const codeLayer = document.getElementById('codeLayer');
  const hwLayer = document.getElementById('hwLayer');
  const replayBtn = document.getElementById('replay');
  const snippets = Array.from(document.querySelectorAll('.snippet'));

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let raf = 0; // 开场时间轴的动画帧
  let glideRaf = 0; // 过渡（跳过 / 重播）的动画帧
  let t0 = 0;
  let running = false; // 开场时间轴正在播放
  let gliding = false; // 正在做跳过 / 重播的过渡
  let current = -2; // 当前亮着的语言下标
  let half = 600; // 屏幕半对角线（px）
  let hwWidth = 0; // 缩放前 Hello, World! 的宽度（px）
  let hintTimer = 0;
  let ambientTimer = 0;

  // 当前画面状态，每次渲染都会更新。过渡动画就是从它出发：
  //   s  镜头缩放    op  周围代码的亮度    rf  清晰区域半径（占半对角线的比例）
  let pose = { s: 1, op: 0, rf: CLEAR_START };

  /* ---------- 初始化：每一行的出现延迟，离 Hello, World! 越远越晚 ---------- */
  function setup() {
    snippets.forEach((snippet) => {
      const lines = Array.from(snippet.querySelectorAll('.line'));
      const center = lines.findIndex((l) => l.classList.contains('line--hw'));
      lines.forEach((l, i) => {
        l.style.setProperty('--d', `${Math.abs(i - center) * 70}ms`);
      });
    });
  }

  /* ---------- 拉远到多远 ----------
     让结束时 Hello, World! 约占屏宽的 25%（手机上不小于 150px），
     横屏、竖屏、超宽屏上，最终画面的比例都协调 */
  function endScale() {
    const target = Math.max(150, window.innerWidth * 0.25);
    return Math.min(0.8, Math.max(0.3, target / (hwWidth || 1)));
  }

  /* ---------- 随窗口变化的尺寸（拖动窗口时每帧都会更新） ---------- */
  function measure() {
    half = Math.hypot(stage.clientWidth, stage.clientHeight) / 2;
    hwWidth = hwLayer.offsetWidth; // offsetWidth 不受 transform 影响
  }

  /* ---------- 对齐：让每份代码里的占位恰好落在画面正中 ----------
     偏移量用 em 记录：等宽字体下，占位中心到代码块左上角的距离是字号的固定倍数，
     所以不管窗口怎么拖、字号怎么变，对齐都由 CSS（translate 用 em 单位）自动保持，
     只需要在字体加载完成后量一次，不需要在每次 resize 时重算 */
  function alignSnippets() {
    snippets.forEach((snippet) => {
      const line = snippet.querySelector('.line--hw');
      const ph = snippet.querySelector('.ph');
      if (!line || !ph) return;
      const fs = parseFloat(getComputedStyle(snippet).fontSize);
      const hx = ph.offsetLeft + ph.offsetWidth / 2;
      const hy = line.offsetTop + line.offsetHeight / 2;
      snippet.style.setProperty('--hx', (hx / fs).toFixed(4));
      snippet.style.setProperty('--hy', (hy / fs).toFixed(4));
    });
  }

  function langIndexAt(t) {
    if (t < CODE_IN) return -1;
    return Math.min(snippets.length - 1, Math.floor((t - CODE_IN) / LANG_STEP));
  }

  /* ---------- 画面状态 ---------- */
  // 时间轴上 t 毫秒时的画面状态
  function poseAt(t) {
    // u：镜头拉远的进度（0 → 1），带"缓起步、长减速"的非线性手感
    const u = zoomEase(clamp01((t - HOLD) / (END - HOLD)));
    return {
      s: Math.exp(lerp(0, Math.log(endScale()), u)), // 在对数空间里缩放，视觉上变化更均匀
      op: CODE_OPACITY * easeOut(clamp01((t - CODE_IN) / CODE_IN_DUR), 2),
      rf: lerp(CLEAR_START, CLEAR_END, u),
    };
  }

  // 两个状态之间的插值（缩放同样在对数空间里插值）
  function mixPose(a, b, e) {
    return {
      s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), e)),
      op: lerp(a.op, b.op, e),
      rf: lerp(a.rf, b.rf, e),
    };
  }

  // 把一个状态画到屏幕上
  function renderPose(p) {
    pose = p;
    hwLayer.style.transform = `translate(-50%, -50%) scale(${p.s})`;
    codeLayer.style.transform = `scale(${p.s})`;
    codeLayer.style.opacity = p.op;
    // 景深：清晰区域的半径随镜头拉开而扩大，最终和镜头一起停下
    stage.style.setProperty('--r', `${(p.rf * half).toFixed(1)}px`);
  }

  const render = (t) => renderPose(poseAt(t));

  function activate(i) {
    if (i === current) return;
    current = i;
    snippets.forEach((s, n) => s.classList.toggle('on', n === i));
  }

  /* ---------- 过渡：从当前画面顺滑地滑向目标 ----------
     toFn 每一帧重新取目标，所以过渡途中改变窗口大小也不会错位 */
  function glide(toFn, duration, ease, onDone) {
    cancelAnimationFrame(glideRaf);
    const from = pose;
    const tStart = performance.now();
    gliding = true;
    const step = (now) => {
      const x = clamp01((now - tStart) / duration);
      renderPose(mixPose(from, toFn(), ease(x)));
      if (x < 1) {
        glideRaf = requestAnimationFrame(step);
      } else {
        gliding = false;
        if (onDone) onDone();
      }
    };
    glideRaf = requestAnimationFrame(step);
  }

  function stopGlide() {
    cancelAnimationFrame(glideRaf);
    gliding = false;
  }

  /* ---------- 播放控制 ---------- */
  function tick(now) {
    const t = now - t0;
    render(t);
    activate(langIndexAt(t));

    if (t >= COPY_AT && !body.classList.contains('is-done')) {
      body.classList.remove('is-intro', 'hint-on');
      body.classList.add('is-done');
    }

    if (t >= END) {
      running = false;
      render(END);
      startAmbient();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function start() {
    stopAmbient();
    stopGlide();
    cancelAnimationFrame(raf);
    clearTimeout(hintTimer);

    body.classList.remove('is-done', 'hint-on');
    body.classList.add('is-intro');
    current = -2;
    activate(-1);
    render(0); // Hello, World! 直接出现在正中，不淡入

    hintTimer = setTimeout(() => body.classList.add('hint-on'), 1400);

    running = true;
    t0 = performance.now();
    raf = requestAnimationFrame(tick);
  }

  // 跳过：从当前画面顺滑地滑向最终画面
  function finish() {
    cancelAnimationFrame(raf);
    clearTimeout(hintTimer);
    running = false;
    body.classList.remove('is-intro', 'hint-on');
    body.classList.add('is-done'); // 标题与导航栏随之淡入
    activate(langIndexAt(END));

    if (reduceMotion) {
      render(END);
      startAmbient();
      return;
    }
    glide(() => poseAt(END), SKIP_MS, skipEase, startAmbient);
  }

  // 重播：镜头平稳地推回起点（Hello, World! 归位），再开始新一轮开场
  function replay() {
    if (reduceMotion) return;
    stopAmbient();
    cancelAnimationFrame(raf);
    clearTimeout(hintTimer);
    running = false;

    body.classList.remove('is-done', 'hint-on'); // 标题与导航栏淡出
    body.classList.add('is-intro');
    current = -2;
    activate(-1); // 周围的代码淡出

    glide(() => poseAt(0), REWIND_MS, rewindEase, start);
  }

  // 动画结束后，背景里的语言继续缓慢轮换，让页面一直"活着"
  function startAmbient() {
    stopAmbient();
    if (reduceMotion) return;
    ambientTimer = setInterval(() => {
      if (document.hidden || running || gliding) return;
      activate((current + 1) % snippets.length);
    }, AMBIENT_STEP);
  }

  function stopAmbient() {
    clearInterval(ambientTimer);
  }

  /* ---------- 事件 ---------- */
  stage.addEventListener('click', () => {
    if (running && body.classList.contains('is-intro')) finish();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && running) finish();
  });

  replayBtn.addEventListener('click', replay);

  // 拖动窗口时每一帧都更新尺寸并重绘，画面始终跟手
  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      measure();
      if (!running && !gliding) render(END);
    });
  });

  /* ---------- 启动 ---------- */
  setup();
  const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  ready.then(() => {
    alignSnippets();
    measure();
    if (reduceMotion) {
      (replayBtn.closest('li') || replayBtn).hidden = true;
      finish();
    } else {
      start();
    }
  });
})();
