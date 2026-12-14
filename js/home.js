/* =========================================================
   首页开场动画：Hello, World! 镜头拉远
   一条时间轴驱动全部画面：缩放、景深、代码渐显、标题浮现、语言轮换
   跳过与重播不会"秒切"：画面会从当前状态顺滑地过渡到目标状态
   ========================================================= */
(() => {
  'use strict';

  /* ---------- 时间轴（毫秒） ---------- */
  const HOLD = 500; // 开场：Hello, World! 直接出现，静静停留
  const END = 4000; // 拉远结束，整个动画约 4 秒
  const CODE_IN = 650; // 周围代码开始渐显
  const CODE_IN_DUR = 1100;
  // 开场期间，语言依次亮起：一共闪过 4 种（从全部语言里随机挑），即亮起 1 次、再切换 3 次。
  // 切换的节奏由一条"慢 → 快 → 慢"的贝塞尔曲线决定（见下方"手感参数"里的 LANG_SCHEDULE）。
  // 最后一次切换必须赶在标题开始浮现（约 2.1s）之前结束：
  // 从标题出现到镜头、标题一起停稳，背后的代码不再切换
  const LANG_COUNT = 4; // 开场闪过几种语言
  const LANG_FIRST = 650; // 第一种语言亮起的时刻
  const LANG_LAST = 1900; // 最后一次切换的时刻（要早于标题开始浮现的约 2.1s）
  const AMBIENT_FIRST = 600; // 镜头与标题停稳之后，等多久开始第一次慢速切换
  const AMBIENT_STEP = 3200; // 之后每隔多久慢速切换一次

  /* ---------- 镜头与景深参数 ---------- */
  const CODE_OPACITY = 0.5; // 周围代码的亮度（Hello, World! 始终是 1）
  const CLEAR_START = 0.26; // 清晰区域半径 ÷ 屏幕半对角线：起始（只围着 Hello, World!）
  const CLEAR_END = 0.62; // 清晰区域半径：结束（镜头拉开后，清晰区域扩大到大半个屏幕）

  /* ---------- 标题浮现：由镜头的拉远进度驱动，不再是单独的定时器 ----------
     镜头进入收尾减速（拉远进度 72%，约 2.1s）时，标题就开始浮现，持续约 1.4s，
     镜头完全停稳的那一刻，标题正好就位：背景还在动的时候标题就来了，没有"先停、顿一下、再出现"。
     标题出现之前，背后的代码已经定格（见 LANG_SCHEDULE），所以镜头、标题、代码是一起停下的 */
  const HERO_FROM = 0.72; // 拉远进度到 72%（约 2.1s）：标题开始浮现
  const HERO_TO = 1; // 拉远进度到 100%：标题和镜头一起完全停稳
  const HERO_INTERACTIVE = 0.55; // 标题浮现过半后，导航与链接才可以点击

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
  // 开场语言切换的节奏：先慢 → 再快 → 再减慢
  const langEase = cubicBezier(0.45, 0, 0.55, 1);
  // 把"进度均分"换算成时刻：曲线陡的中段进度走得快，切换就密；两头平缓，切换就疏
  const LANG_SCHEDULE = Array.from({ length: LANG_COUNT }, (_, k) =>
    Math.round(LANG_FIRST + (LANG_LAST - LANG_FIRST) * invertEase(langEase, k / (LANG_COUNT - 1)))
  );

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

  // 缓动函数的反函数：已知进度 y，求对应的时间比例 x（缓动函数单调递增，用二分法）
  function invertEase(ease, y) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 28; i++) {
      const mid = (lo + hi) / 2;
      if (ease(mid) < y) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  /* ---------- 元素 ---------- */
  const body = document.body;
  const stage = document.getElementById('stage');
  const codeLayer = document.getElementById('codeLayer');
  const hwLayer = document.getElementById('hwLayer');
  const replayBtn = document.getElementById('replay');
  const dofs = Array.from(document.querySelectorAll('.dof')); // 景深层
  const pblurs = Array.from(document.querySelectorAll('.pblur')); // 标题后的渐进模糊层
  const veilBottom = document.querySelector('.veil--bottom'); // 底部渐隐
  const navEl = document.querySelector('.nav');
  const heroItems = Array.from(document.querySelectorAll('.hero-copy > *')); // 小标题、大标题、副标题、链接
  const snippets = Array.from(document.querySelectorAll('.snippet'));

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let raf = 0; // 开场时间轴的动画帧
  let glideRaf = 0; // 过渡（跳过 / 重播）的动画帧
  let t0 = 0;
  let running = false; // 开场时间轴正在播放
  let gliding = false; // 正在做跳过 / 重播的过渡
  let current = -2; // 当前亮着的是"本轮顺序"里的第几种语言
  let order = snippets.map((_, i) => i); // 本轮的语言顺序：每次播放都重新洗牌
  let half = 600; // 屏幕半对角线（px）
  let hwWidth = 0; // 缩放前 Hello, World! 的宽度（px）
  let hintTimer = 0;
  let ambientTimer = 0;

  // 当前画面状态，每次渲染都会更新。过渡动画就是从它出发：
  //   s     镜头缩放
  //   op    周围代码的亮度
  //   rf    清晰区域半径（占半对角线的比例）
  //   hero  标题区的浮现程度（0 = 完全隐藏，1 = 完全就位）
  let pose = { s: 1, op: 0, rf: CLEAR_START, hero: 0 };

  /* ---------- 初始化：每一行的出现延迟，离 Hello, World! 越远越晚 ---------- */
  function setup() {
    snippets.forEach((snippet) => {
      const lines = Array.from(snippet.querySelectorAll('.line'));
      const center = lines.findIndex((l) => l.classList.contains('line--hw'));
      lines.forEach((l, i) => {
        l.style.setProperty('--d', `${Math.abs(i - center) * 40}ms`);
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
    let idx = -1;
    for (let i = 0; i < LANG_SCHEDULE.length && i < snippets.length; i++) {
      if (t >= LANG_SCHEDULE[i]) idx = i;
    }
    return idx;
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
      hero: clamp01((u - HERO_FROM) / (HERO_TO - HERO_FROM)), // 标题跟着镜头走
    };
  }

  // 两个状态之间的插值（缩放同样在对数空间里插值）
  function mixPose(a, b, e) {
    return {
      s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), e)),
      op: lerp(a.op, b.op, e),
      rf: lerp(a.rf, b.rf, e),
      hero: lerp(a.hero, b.hero, e),
    };
  }

  // 标题区各元素开始浮现的时刻（占标题浮现进度的比例），错开 0.12；
  // HERO_SPEED 表示每个元素约用 64% 的进度就位，所以浮现过程是连贯拉长的；
  // 最后一个元素（0.36）恰好在进度 = 1（镜头完全停稳）时就位
  const HERO_STAGGER = [0, 0.12, 0.24, 0.36];
  const HERO_SPEED = 1.56;
  const smooth = (x) => x * x * (3 - 2 * x); // smoothstep 缓动
  let lastHero = -1;

  // 直接给少数几个元素写 opacity / transform，不用自定义属性，也不碰其他元素
  function renderHero(h) {
    if (h === lastHero) return; // 没变化就不碰 DOM
    lastHero = h;
    const veil = smooth(clamp01((h - 0.1) * 2)); // 渐进模糊与底部渐隐：比标题略早，先把底铺好
    veilBottom.style.opacity = veil;
    for (const el of pblurs) el.style.opacity = veil;
    heroItems.forEach((el, i) => {
      const p = smooth(clamp01((h - (HERO_STAGGER[i] || 0)) * HERO_SPEED));
      el.style.opacity = p;
      el.style.transform = `translateY(${((1 - p) * 22).toFixed(2)}px)`;
    });
    const n = smooth(clamp01((h - 0.5) * 3)); // 导航栏
    navEl.style.opacity = n;
    navEl.style.transform = `translateY(${((1 - n) * -8).toFixed(2)}px)`;
    replayBtn.style.opacity = n; // 右上角的重播按钮，和导航栏同步浮现
  }

  // 把一个状态画到屏幕上
  function renderPose(p) {
    pose = p;
    hwLayer.style.transform = `translate(-50%, -50%) scale(${p.s})`;
    codeLayer.style.transform = `scale(${p.s})`;
    codeLayer.style.opacity = p.op;
    // 景深：清晰区域的半径随镜头拉开而扩大，最终和镜头一起停下。
    // 只写在景深层自己身上：自定义属性会被所有子元素继承，写在 stage 上
    // 会让整棵代码树（十几份、上百行）每一帧都重算一遍样式
    const r = `${(p.rf * half).toFixed(1)}px`;
    for (const el of dofs) el.style.setProperty('--r', r);

    // 标题区、导航栏、标题后的渐进模糊
    renderHero(p.hero);
    const done = p.hero >= HERO_INTERACTIVE;
    body.classList.toggle('hero-on', p.hero > 0.001); // 开始浮现：不再隐藏
    body.classList.toggle('is-done', done); // 浮现过半：可以点击
    body.classList.toggle('is-intro', !done);
  }

  const render = (t) => renderPose(poseAt(t));

  // 每次播放前把语言顺序重新洗牌（Fisher–Yates），所以每一次开场都不一样
  function shuffleOrder() {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  }

  // 亮起"本轮顺序"里的第 i 种语言（-1 表示全部熄灭）
  function activate(i) {
    if (i === current) return;
    current = i;
    snippets.forEach((s, n) => s.classList.toggle('on', i >= 0 && n === order[i]));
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

    body.classList.remove('hint-on');
    // 预热：在最初的静止阶段，让渐进模糊层先"画"一下（几乎透明），
    // 提前完成图层创建与着色器编译，避免标题浮现那一刻卡一下
    body.classList.add('warm');
    setTimeout(() => body.classList.remove('warm'), 450);
    shuffleOrder(); // 本轮的语言顺序随机
    current = -2;
    activate(-1);
    render(0); // Hello, World! 直接出现在正中，不淡入

    hintTimer = setTimeout(() => body.classList.add('hint-on'), 1400);

    running = true;
    t0 = performance.now();
    raf = requestAnimationFrame(tick);
  }

  // 跳过：从当前画面顺滑地滑向最终画面（标题也随镜头一起浮现）
  function finish() {
    cancelAnimationFrame(raf);
    clearTimeout(hintTimer);
    body.classList.remove('hint-on');
    running = false;
    activate(langIndexAt(END));

    if (reduceMotion) {
      render(END);
      startAmbient();
      return;
    }
    glide(() => poseAt(END), SKIP_MS, skipEase, startAmbient);
  }

  // 重播：镜头平稳地推回起点（标题随之淡出，Hello, World! 归位），再开始新一轮开场
  function replay() {
    if (reduceMotion) return;
    stopAmbient();
    cancelAnimationFrame(raf);
    clearTimeout(hintTimer);
    body.classList.remove('hint-on');
    running = false;
    current = -2;
    activate(-1); // 周围的代码淡出

    glide(() => poseAt(0), REWIND_MS, rewindEase, start);
  }

  // 一切停稳之后：稍等片刻，背景里的语言按顺序慢速轮换，让页面一直"活着"
  function startAmbient() {
    stopAmbient();
    if (reduceMotion) return;
    const next = () => {
      if (!document.hidden && !running && !gliding) {
        activate((current + 1) % snippets.length);
      }
      ambientTimer = setTimeout(next, AMBIENT_STEP);
    };
    ambientTimer = setTimeout(next, AMBIENT_FIRST);
  }

  function stopAmbient() {
    clearTimeout(ambientTimer);
  }

  /* ---------- 事件 ---------- */
  stage.addEventListener('click', () => {
    if (running) finish();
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
