/* =========================================================
   探索页：展示轮播（只展示，不跳转）
   - 手滑、触控板、键盘切换时，吸附到整张卡片由浏览器的 scroll-snap 负责
   - 点圆点、自动播放、方向键触发的切换，由本脚本驱动滚动：缓动用 easeInOutQuad、时长 1 秒（对照 Apple iPad Air 页重点轮播的脚本）
      （浏览器自带的平滑滚动无法自定义曲线，手感偏快偏硬）
   - 给当前卡加 .is-current：卡片里展示图样的镜头动画靠它触发（见 css/guide.css 的"展示图样"）
   - 本脚本还负责：生成圆点与播放 / 暂停 / 重播按钮、自动播放、圆点与滚动位置同步
   - 自动播放播完一轮（第 7 张走完）后停在最后一张，按钮变成"重播"
   - 没有本脚本时，卡片仍可横向滑动，只是没有圆点和按钮
   - 指示器（圆点胶囊 + 按钮）只在轮播区块进入滚动范围时出现，出现 / 消失带动画（含陶土色提示光环），见 setupIndicatorMotion
   - 语言长廊卡片的“字墙”由本脚本开头的 buildWall 生成：把 16 条“年份·语言名”用固定随机序重复排成 19 行 × 11 列，动画见 css/guide.css 的“字墙”
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 手感参数 ---------- */
  const AUTOPLAY_MS = 8500;         // 每张卡片的停留时间（会写进 CSS 变量，圆点填充动画与它同步）
  const MOVE_MS = 900;              // 圆点变形的时长（写进 CSS 变量）；卡片滑动另用 SLIDE_MS
  const MOVE_EASE = [0.4, 0, 0.2, 1]; // 圆点变形的贝塞尔曲线（先缓后快再缓）；同样写进 CSS 变量
  const SLIDE_MS = 1000;            // 卡片滑动一张的时长：Apple 重点轮播的 --hlts-autoplay-transition-duration: 1s
  // 卡片滑动的缓动：easeInOutQuad，公式与 Apple 脚本里的完全一致（前半段 2t²，后半段对称）。
  // 它是对称的缓入缓出，峰值速度只有平均速度的 2 倍，比 [0.4, 0, 0.2, 1]（2.7 倍、偏前冲）更慢更匀
  function slideEase(e) {
    if (e <= 0) return 0;
    if (e >= 1) return 1;
    return e < 0.5 ? 2 * e * e : (4 - 2 * e) * e - 1;
  }

  /* ---------- 语言长廊卡片的字墙（2026-12-19，用户要求，取代原来的横轴图样） ----------
     数据源是 guide.html 里 [data-wall] 下的 16 条“年份·语言名”。这里用固定随机序把它们重复排成 ROWS 行 × PER_ROW 列（共 209 条），
     字号一样；每行有一点横向错位，两端被图样框截断。随机用固定种子（SEED），每次打开页面排列都一样，方便对照调整。
     209 个位置分两类（2026-12-19，用户提出）：约一半是“背景”（.is-bg），开头就在，卡片滑入后整体淡入；其余是“空位”（.is-fly），
     开头是空的，之后由飞入的字补上。这样飞入的字有背景作参照，看得出速度。空位撒得开：同一行、同一列最多连着 2 个，也没有 2×2 的大块空白。
     每条空位带变量交给 css/guide.css 的动画：--d 飞入的错开延迟（秒，越靠近中心越早，镜头拉远时由里向外铺开），
     --fx / --fy 飞行起点相对落位的偏移（单位 em，朝外，距离随深度变化）；--s 起点放大倍数、--t 单条飞行时长（都随深度变化：近的又大又快）；
     --bl 起点的模糊半径（px，随深度：近的更糊）、--st 沿飞行方向的拉伸倍数（随离中心的远近：越远越大，中心附近几乎不变）、--ang 飞行方向的角度（rad），
     飞行中模糊与拉伸一起回到 0 与 1，落位时消失（2026-12-19，用户要求）；
     每条背景带 --bd（淡入的错开延迟，中心略早于边缘）。
     没有本脚本时，HTML 里的 16 条按 4×4 静态显示。 */
  (function buildWall() {
    const ROWS = 19;       // 行数：多出来的被图样框截掉，保证大窗口和手机竖屏都铺得满
    const PER_ROW = 11;    // 每行条数：保证每行都比图样框宽
    const SEED = 20261219; // 固定随机种子（改它就换一种排列）
    const SPREAD = 2.9;    // 飞入这批字的错开范围（秒）：最后一条约 0.8 + 0.6 + 2.9 + 2.4 ≈ 7 秒落位，与镜头拉远（6 秒，从 0.8 秒起）基本同时停稳，之后静止约 1.5 秒（每张停留 8.5 秒）
    const FLY_START = 0.6; // 第一批飞入的延迟（秒，从卡片滑入后的 0.8 秒起算）：先让背景淡入一会儿，再开始有字飞来补空位
    const BG_RATIO = 0.35; // 先按这个概率随机定背景；“避免大块空白”的规则会把一部分空位改回背景，所以最终空位略少于一半（模拟：91 条空位 / 118 条背景，约 44%）
    const BG_STAGGER = 0.5; // 背景淡入时，边缘比中心晚多少秒（0 = 完全同时）
    const WAVE = 0.3;      // 出场分批的间隔（秒）：同一批几乎同时飞进来，形成一阵一阵的爆发，而不是均匀地一条条出现
    const NEAR = 32;       // 最近一条（深度 1）飞行起点离落位的距离（em）；最远一条（深度 0）约 8em（字号比之前小，同样的 em 在屏幕上更短，所以加大）
    const FAR = 8;
    const SCALE_FAR = 1.3;  // 最远一条起点放大倍数
    const SCALE_NEAR = 3.6; // 最近一条起点放大倍数（落位时都回到 1 倍，字号保持一致）
    const DUR_FAR = 2.4;    // 最远一条的飞行时长（秒）
    const DUR_NEAR = 1.6;   // 最近一条的飞行时长（秒）：近的仍然比远的快，但不再一闪而过
    const BLUR_MIN_Z = 0.4; // 只给深度达到这个值的字做模糊（约占飞入字的一半）；更远的字模糊本来就很小，不做，省掉一半的 filter 动画（2026-12-19，掉帧后加）
    const BLUR_FAR = 1.2;   // 刚好达到 BLUR_MIN_Z 的那一条起点的模糊半径（px，是字自己的坐标系里的值，会随放大倍数一起变大）；近的更糊，像镜头前虚焦的东西
    const BLUR_NEAR = 3.2;  // 最近一条起点的模糊半径（px）；模糊随飞行逐渐减弱，落位时归零
    const STRETCH_MAX = 1.0;  // 离中心最远处的最大额外拉伸（1.0 = 起点处被沿飞行方向拉长到 2 倍，落位时回到 1 倍）
    const STRETCH_DIST = 1.2; // 离中心多远（归一化后的距离）时拉伸达到最大；比它近的按幂函数缓缓增大
    const STRETCH_POW = 1.6;  // 幂指数：越大，中心附近越“老实”，拉伸越集中在边缘
    // 下面四个是估算值（单位 em），只用来算“这一条离中心多远”，不影响排版
    const HALF_W = 39;     // 画面半宽
    const HALF_H = 16;     // 画面半高
    const COL_EM = 8.7;    // 每列宽度
    const ROW_EM = 2.3;    // 每行高度

    const wall = document.querySelector('[data-wall]');
    if (!wall) return;
    const src = Array.prototype.slice.call(wall.querySelectorAll('.wall__item')).map(function (el) {
      return { y: el.querySelector('.wall__y').textContent, yc: el.querySelector('.wall__y').className, n: el.querySelector('.wall__n').textContent };
    });
    const N = src.length;
    if (N < 2) return;

    // 固定种子的随机数（mulberry32）
    let state = SEED >>> 0;
    function rand() {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    // 洗牌袋：16 条各出现一次再洗下一袋，所以每条出现的次数几乎相同；
    // 挑的时候避开左边两个和正上方那个，袋里没有合适的就取第一个
    const picks = [];
    let bag = [];
    for (let k = 0; k < ROWS * PER_ROW; k++) {
      if (!bag.length) {
        for (let i = 0; i < N; i++) bag.push(i);
        for (let i = N - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          const tmp = bag[i];
          bag[i] = bag[j];
          bag[j] = tmp;
        }
      }
      let at = 0;
      for (let b = 0; b < bag.length; b++) {
        const c = bag[b];
        if (c !== picks[k - 1] && c !== picks[k - 2] && c !== picks[k - PER_ROW]) {
          at = b;
          break;
        }
      }
      picks.push(bag.splice(at, 1)[0]);
    }

    function span(className, text) {
      const el = document.createElement('span');
      el.className = className;
      el.textContent = text;
      return el;
    }

    const frag = document.createDocumentFragment();
    const order = []; // 每条和它离中心的远近，下面按这个排队分配延迟
    const gaps = [];  // 每个位置是不是空位（true = 空位，由飞入的字补上；false = 背景）
    for (let r = 0; r < ROWS; r++) {
      const row = document.createElement('div');
      row.className = 'wall__row';
      const line = document.createElement('div');
      line.className = 'wall__line';
      line.style.setProperty('--shift', ((rand() * 2 - 1) * 4).toFixed(2) + 'em');
      for (let c = 0; c < PER_ROW; c++) {
        const s = src[picks[r * PER_ROW + c]];
        const x = (c - (PER_ROW - 1) / 2) * COL_EM; // 相对中心的位置（em）
        const y = (r - (ROWS - 1) / 2) * ROW_EM;
        const dist = Math.sqrt(Math.pow(x / HALF_W, 2) + Math.pow(y / HALF_H, 2));
        const item = document.createElement('span');
        // 背景还是空位：约一半是背景；同一行已经连着 2 个空位、同一列已经连着 2 个空位、或左边与正上方都是空位时，这一个改成背景，避免大块空白
        const k = r * PER_ROW + c;
        let gap = rand() >= BG_RATIO;
        const leftGap = c > 0 && gaps[k - 1];
        const left2Gap = c > 1 && gaps[k - 2];
        const aboveGap = r > 0 && gaps[k - PER_ROW];
        const above2Gap = r > 1 && gaps[k - 2 * PER_ROW];
        if (gap && ((leftGap && left2Gap) || (leftGap && aboveGap) || (aboveGap && above2Gap))) gap = false;
        gaps[k] = gap;
        if (gap) {
          item.className = 'wall__item is-fly';
          // 深度：0 最远，1 最近（取幂让近的少一些，更显得“偶尔有一个擦着眼睛飞过”）
          const z = Math.pow(rand(), 1.5);
          // 飞行方向：从画面中心指向这一条（正中间的没有方向，随机取一个），再加一点角度的随机
          let nx;
          let ny;
          if (dist < 0.08) {
            const a = rand() * Math.PI * 2;
            nx = Math.cos(a);
            ny = Math.sin(a);
          } else {
            nx = x / HALF_W / dist;
            ny = y / HALF_H / dist;
          }
          const reach = FAR + (NEAR - FAR) * z * z; // 距离随深度加速变大：近的一条飞得很远
          const fx = (nx + (rand() - 0.5) * 0.5) * reach;
          const fy = (ny + (rand() - 0.5) * 0.5) * reach * 0.6; // 画面比较扁，纵向少飞一点
          item.style.setProperty('--fx', fx.toFixed(2));
          item.style.setProperty('--fy', fy.toFixed(2));
          item.style.setProperty('--s', (SCALE_FAR + (SCALE_NEAR - SCALE_FAR) * z).toFixed(2));
          item.style.setProperty('--t', (DUR_FAR - (DUR_FAR - DUR_NEAR) * z).toFixed(2) + 's');
          // 飞行时的模糊与拉伸（2026-12-19，用户要求）。下面只用 z、dist、fx、fy 算出来，没有再调用 rand()，所以固定种子下整面字墙的排列与延迟都不变。
          // 模糊：近的起点更糊，随飞行减弱，落位时归零（动画见 css/guide.css 的 wall-focus）；
          // 拉伸：沿飞行方向（fx、fy 连线）拉长，倍数随这一条离镜头中心的远近：越近越小、越远越大；落位时回到 1 倍（动画见 wall-fly）
          // 只有够近的字才带 is-blur（CSS 只给它们挂 wall-focus）；半径从 BLUR_FAR 按深度线性涨到 BLUR_NEAR
          if (z >= BLUR_MIN_Z) {
            item.classList.add('is-blur');
            item.style.setProperty('--bl', (BLUR_FAR + (BLUR_NEAR - BLUR_FAR) * (z - BLUR_MIN_Z) / (1 - BLUR_MIN_Z)).toFixed(2) + 'px');
          }
          item.style.setProperty('--st', (1 + STRETCH_MAX * Math.pow(Math.min(dist / STRETCH_DIST, 1), STRETCH_POW)).toFixed(2));
          item.style.setProperty('--ang', Math.atan2(fy, fx).toFixed(3) + 'rad');
        } else {
          item.className = 'wall__item is-bg';
          item.style.setProperty('--bd', (BG_STAGGER * Math.min(1, dist)).toFixed(2) + 's');
        }
        item.appendChild(span(s.yc, s.y));
        item.appendChild(span('wall__d', '·'));
        item.appendChild(span('wall__n', s.n));
        line.appendChild(item);
        if (gap) order.push({ item: item, key: dist + rand() * 0.3 }); // 只给空位排队；随机量加大一点，免得飞入的顺序一圈一圈太规整
      }
      row.appendChild(line);
      frag.appendChild(row);
    }
    // 空位按离中心的远近排队，再按排名分配延迟：越靠中心越早；指数 0.6 让越往后到得越密（出现节奏由疏到密），
    // 再把延迟吸附到最近的一“批”（WAVE），同批的几乎同时飞进来
    order.sort(function (p, q) { return p.key - q.key; });
    order.forEach(function (o, i) {
      const t = SPREAD * Math.pow(i / (order.length - 1), 0.6);
      const d = FLY_START + Math.round(t / WAVE) * WAVE + rand() * 0.12;
      o.item.style.setProperty('--d', d.toFixed(2) + 's');
    });
    wall.textContent = '';
    wall.appendChild(frag);
    wall.classList.add('is-built');
  })();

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
  let everPlayed = playing; // 自动播放是否开始过；从没开始过（例如系统要求减少动态效果）时，当前条显示走满，不显示成空条
  let visible = true;       // 轮播是否在屏幕里
  let pageScrolling = false; // 页面是否正在上下滚动（期间动画定格）
  let pageScrollTimer = 0;
  const PAGE_SCROLL_IDLE_MS = 200; // 滚动事件停多久算停下
  let navigating = false;   // 正在由脚本滚动：这期间不根据滚动位置改当前张，避免 7 → 1 时圆点一路闪过
  let releaseFrame = 0;     // 到达目标位置后，等待解除 navigating 的帧编号
  let rewindTimer = 0;      // 倒带过渡的计时器（2026-12-20）
  const REWIND_MS = 1000;   // 倒带过渡时长，取首页重播的 REWIND_MS（js/home.js），要和 css/guide.css 里 wall-rewind 等倒带动画的时长对上
  const REPLAY_DELAY = '0.3s'; // 倒带停稳后到正式开播之间的短暂停顿（首页重播也是推回起点后先静一小会儿）：没有滑入过程，不需要原来的 0.8 秒
  let scrollFrame = 0;
  let slideFrame = 0;       // 脚本滚动动画的 requestAnimationFrame 编号，0 表示没有在滚
  const dots = [];
  let draggedAt = -1000;    // 读者最近一次手动滚动的时刻
  let anchor = 0;           // 上次停稳处（以“张”为单位）：手动滚到它左边才算往回翻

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
    // 个别卡片停得更久（guide.html 里的 data-stay，毫秒），进度条跟着放慢
    if (cards[i].dataset.stay) dot.style.setProperty('--showcase-dur', cards[i].dataset.stay + 'ms');
    dot.innerHTML = '<span class="showcase__dot-mark"><span class="showcase__dot-fill"></span></span>';
    dot.addEventListener('click', function () {
      if (i <= index) playing = false; // 往后选卡接着播；往回选（或点当前张）暂停
      goTo(i, true);
      sync();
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
      everPlayed = true;
      cards.forEach(function (card) { card.classList.remove('is-seen'); }); // 重播：每张卡都重新从第一帧播
      stopResume();
      cards.forEach(function (card) { card.classList.remove('has-played', 'is-held'); endReplayState(card); });
      goTo(0, true);
      sync();
      return;
    }
    playing = !playing;
    if (playing) {
      everPlayed = true;
      rewindCurrent(); // 当前卡是播过的（静止尾帧）：先倒带回第一帧再重播；没播过或播到一半暂停的，照常接着播
    }
    sync();
  });

  controls.appendChild(pill);
  controls.appendChild(toggle);
  root.appendChild(controls);

  // 鼠标或手指点过控件后，焦点仍留在按钮上（空格照常可用），但随后按键盘时不画焦点框；
  // 按 Tab 说明读者在用键盘找焦点，恢复显示
  controls.addEventListener('pointerdown', function () {
    root.setAttribute('data-pointer', '');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Tab') root.removeAttribute('data-pointer');
  });

  /* ---------- 状态同步 ---------- */

  // 这张卡的图样动画一走出等待期（animationstart）就打上 .has-played；滚动驱动的视差不算。
  // 不用 getAnimations() 事后查：动画只有 backwards 填充，播完就不再“生效”，查不到（2026-12-20，手动拉回仍切回首帧的原因）
  root.addEventListener('animationstart', function (e) {
    const card = e.target.closest ? e.target.closest('.showcase__card') : null;
    if (!card || card.classList.contains('is-rewinding')) return; // 倒带动画不算“播过”
    const anim = e.target.getAnimations ? e.target.getAnimations().filter(function (a) { return a.animationName === e.animationName; })[0] : null;
    if (anim && anim.timeline && anim.timeline !== document.timeline) return;
    if (anim && anim.effect.getTiming().iterations === Infinity) return; // 光标闪烁这类常驻动画不算“播过”
    card.classList.add('has-played');
  });

  // 倒带重播（2026-12-20，用户要求）：当前卡是播过的（.is-seen，静止尾帧），读者点“播放”时，
  // 先用约 1 秒平稳地倒回第一帧（镜头推近、飞入字淡出、四边模糊收起，曲线和手感照首页的“重播”），停一小会儿再从头正式播；不是硬切，也不是整体淡入。
  // 倒带结束的状态和正式动画的第一帧一致，所以交接时没有跳变。只重置当前这一张，其他卡不动
  function rewindCurrent() {
    const card = cards[index];
    if (!card.classList.contains('is-seen') || reduced()) return;
    card.classList.add('is-rewinding');
    root.classList.add('is-resuming'); // 倒带不占停留时间：这期间圆点进度条停住
    clearTimeout(rewindTimer);
    rewindTimer = setTimeout(function () {
      rewindTimer = 0;
      root.classList.remove('is-resuming');
      card.classList.remove('is-rewinding', 'is-seen', 'has-played');
      const art = card.querySelector('.showcase__art');
      if (art) art.style.setProperty('--art-delay', REPLAY_DELAY);
    }, REWIND_MS);
  }

  // 离开一张卡（或整轮重播）时，收掉倒带状态和缩短的等待时间，下次正常滑入时仍是原来的 0.8 秒
  // 定格中的卡例外：改 --art-delay 会让停住的画面跳到别的时间点
  function endReplayState(card) {
    if (cards[index] === card) {
      clearTimeout(rewindTimer);
      rewindTimer = 0;
    }
    card.classList.remove('is-rewinding');
    const art = card.querySelector('.showcase__art');
    if (art && !card.classList.contains('is-held')) art.style.removeProperty('--art-delay');
  }

  // 播到一半被切走的卡：画面和圆点进度停在原处（.is-held），回来后接着播
  const RESUME_MS = 800;   // 回来后先停一下（卡片基本滑到位）再接着播
  const heldProgress = []; // 各张卡离开时圆点进度条走到的时间（毫秒）
  let resumeTimer = 0;

  function stopResume() {
    clearTimeout(resumeTimer);
    root.classList.remove('is-resuming');
  }

  function fillAnimation(i) {
    const fill = dots[i].querySelector('.showcase__dot-fill');
    return fill.getAnimations ? fill.getAnimations()[0] : null;
  }

  // 图样里还有没播完的动画（滚动驱动的视差不算）
  function unfinished(card) {
    const art = card.querySelector('.showcase__art');
    if (!art || !art.getAnimations) return false;
    return art.getAnimations({ subtree: true }).some(function (a) {
      return a.timeline === document.timeline && a.playState !== 'finished';
    });
  }

  // 当前张的圆点拉长，其余收成小圆点
  function setActive(i) {
    // 离开一张已经开始播过的卡：没播完就定格（.is-held）；播完了（或正在倒带）标记 is-seen，以后再回到它就停在尾帧，
    // 不从第一帧重播（css/guide.css 的动画选择器里排除了 .is-seen）。
    // 要在换 .is-current 之前判断，因为一换动画就被摘掉了；只是路过、没开始播的卡不标记
    const changed = i !== index;
    if (changed) {
      stopResume();
      const leaving = cards[index];
      if (leaving.classList.contains('has-played')) {
        if (!leaving.classList.contains('is-rewinding') && !leaving.classList.contains('is-seen') && unfinished(leaving)) {
          const progress = fillAnimation(index);
          heldProgress[index] = progress ? progress.currentTime : 0;
          leaving.classList.add('is-held');
        } else {
          leaving.classList.remove('is-held');
          leaving.classList.add('is-seen');
        }
      }
      endReplayState(leaving);
    }
    index = i;
    cards.forEach(function (card, k) {
      card.classList.toggle('is-current', k === i);
    });
    dots.forEach(function (dot, k) {
      const on = k === i;
      dot.classList.toggle('is-active', on);
      if (on) {
        dot.setAttribute('aria-current', 'true');
      } else {
        dot.removeAttribute('aria-current');
      }
    });
    // 回到定格的卡：恢复进度条；自动播放开着就稍停后接着播，暂停着就保持定格，等读者点“播放”
    const card = cards[i];
    if (changed && card.classList.contains('is-held')) {
      const progress = fillAnimation(i);
      if (progress) progress.currentTime = heldProgress[i];
      if (playing) {
        root.classList.add('is-resuming');
        resumeTimer = setTimeout(function () {
          card.classList.remove('is-held');
          stopResume();
        }, RESUME_MS);
      } else {
        card.classList.remove('is-held');
      }
    }
    // 自动播放开着时回到播过的卡：按钮此时已是“暂停”，读者没有“播放”可点，所以等卡片基本滑到位后自动倒带重播
    if (changed && playing && card.classList.contains('is-seen')) {
      root.classList.add('is-resuming');
      resumeTimer = setTimeout(function () {
        stopResume();
        if (playing && !card.classList.contains('is-rewinding')) rewindCurrent();
      }, RESUME_MS);
    }
  }

  // 自动播放是否真的在走：用户开着、轮播在屏幕里、标签页在前台
  function sync() {
    const running = playing && visible && !document.hidden;
    const live = running && !pageScrolling;
    root.classList.toggle('is-running', live);
    root.classList.toggle('is-paused', !playing || pageScrolling); // 页面滚动期间按钮也显示“播放”
    root.classList.toggle('is-finished', finished);
    root.classList.toggle('is-idle', !playing && !everPlayed);
    toggle.setAttribute('aria-label', finished ? '重新播放' : playing ? '暂停自动播放' : '开始自动播放');
  }

  /* ---------- 滚动 ---------- */

  // 相邻两张卡片的左缘间距（卡片宽度 + 间隙）；随窗口缩放而变，所以每次现算
  function step() {
    return cards[1].offsetLeft - cards[0].offsetLeft;
  }

  // 第 i 张的滚动位置：直接量这一张。offsetLeft 是整数，用间距乘张数会把舍入误差累积起来
  function positionOf(i) {
    return cards[i].offsetLeft - cards[0].offsetLeft;
  }

  function clamp(i) {
    return Math.max(0, Math.min(COUNT - 1, i));
  }

  // 到达目标位置后才解除 navigating。等两帧：最后一次程序滚动的事件在下一帧派发，早于第二次回调。
  // 不用定时器：掉帧时定时器会先到期，把程序自己的滚动当成读者在拖动
  function releaseNavigating() {
    cancelAnimationFrame(releaseFrame);
    releaseFrame = requestAnimationFrame(function () {
      releaseFrame = requestAnimationFrame(function () {
        releaseFrame = 0;
        navigating = false;
      });
    });
  }

  // 滚动位置是否就停在当前张上（最后一张可能受最大滚动距离限制）
  function aligned() {
    const target = Math.min(positionOf(index), track.scrollWidth - track.clientWidth);
    return Math.abs(track.scrollLeft - target) <= 2;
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
    if (slideFrame) anchor = track.scrollLeft / step(); // 半路接管：从当前位置判断方向
    stopSlide();
    navigating = false;
    cancelAnimationFrame(releaseFrame);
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
      const p = Math.max(0, Math.min(1, (now - t0) / SLIDE_MS));
      track.scrollLeft = from + dist * slideEase(p);
      if (p < 1) {
        slideFrame = requestAnimationFrame(frame);
      } else {
        slideFrame = 0;
        track.scrollLeft = left;
        track.style.scrollSnapType = '';
        releaseNavigating();
      }
    }
    slideFrame = requestAnimationFrame(frame);
  }

  // 播完之后读者翻去了别的卡片（点圆点、方向键、手滑、触控板都算）：按钮从"重播"变回"播放"
  function leaveFinished(i) {
    if (finished && i !== COUNT - 1) {
      finished = false;
      sync();
    }
  }

  function goTo(i, smooth) {
    i = clamp(i);
    leaveFinished(i);
    setActive(i);
    anchor = i;
    navigating = true;
    cancelAnimationFrame(releaseFrame); // 上一次跳转的解除不能作用到这一次
    if (smooth && !reduced()) {
      slideTo(positionOf(i));
    } else {
      stopSlide();
      track.scrollLeft = positionOf(i);
    }
    if (!slideFrame) releaseNavigating(); // 直接跳转，或本来就在目标位置
  }

  // 自动播放：走到下一张；第 7 张走完就停在最后一张，不再回到第一张
  function advance() {
    if (index >= COUNT - 1) {
      playing = false;
      finished = true;
      cards[index].classList.add('is-seen'); // 最后一张已经走完：之后再回来也停在尾帧
      sync();
      return;
    }
    if (performance.now() - draggedAt < 300) { // 读者正在滑（只看时间，不看位置，避免一直等下去）：稍后再看，免得抢手势、连跳两张
      const at = index;
      setTimeout(function () {
        if (index === at && playing) advance();
      }, 300);
      return;
    }
    goTo(index + 1, true);
  }

  // 用手滑动时，按滚动位置判断当前是哪一张
  track.addEventListener('scroll', function () {
    if (navigating) return;
    if (aligned()) {
      anchor = index;
      return;
    }
    draggedAt = performance.now();
    // 读者用手、触控板拖动：往后翻不打断播放；往回翻立刻暂停（当前卡的动画和圆点填充条停在当前帧）
    if (playing && track.scrollLeft < anchor * step() - 4) {
      playing = false;
      sync();
    }
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(function () {
      scrollFrame = 0;
      const i = clamp(Math.round(track.scrollLeft / step()));
      if (i !== index) {
        leaveFinished(i);
        setActive(i);
      }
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
    playing = false; // 方向键切卡同样暂停
    goTo(target, true);
    sync();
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

  // 页面上下滚动期间定格，停下约 0.2 秒后从定格处接着播（减轻滚动卡顿）。
  // 只监听 window：轨道左右滑动的 scroll 事件不会传到这里；用户手动暂停的仍保持暂停
  // 续播时缓起：当前卡的动画和圆点进度条用同一个播放速率，约 0.8 秒内从接近 0 平滑提到 1，时间进度连续、彼此不脱节
  const EASE_IN_MS = 800;
  let easeInFrame = 0;
  let easing = [];

  function stopEaseIn() {
    cancelAnimationFrame(easeInFrame);
    easing.forEach(function (a) { a.playbackRate = 1; });
    easing = [];
  }

  function easeIn() {
    stopEaseIn();
    const card = cards[index];
    if (!card.getAnimations || card.classList.contains('is-rewinding')) return;
    // 只取按时间走的动画；滚动驱动的视差不动
    easing = card.getAnimations({ subtree: true }).filter(function (a) { return a.timeline === document.timeline; });
    const fill = fillAnimation(index);
    if (fill) easing.push(fill);
    const at = index;
    const start = performance.now();
    function frame(now) {
      const x = Math.min(1, Math.max(0, (now - start) / EASE_IN_MS));
      // 中途切卡、暂停或开始倒带：恢复正常速率并结束
      if (x >= 1 || index !== at || !root.classList.contains('is-running') || card.classList.contains('is-rewinding')) {
        stopEaseIn();
        return;
      }
      const rate = Math.max(0.02, x * x * (3 - 2 * x));
      easing.forEach(function (a) { a.playbackRate = rate; });
      easeInFrame = requestAnimationFrame(frame);
    }
    frame(start);
  }

  window.addEventListener('scroll', function () {
    clearTimeout(pageScrollTimer);
    pageScrollTimer = setTimeout(function () {
      pageScrolling = false;
      sync();
      if (root.classList.contains('is-running')) easeIn();
    }, PAGE_SCROLL_IDLE_MS);
    if (!pageScrolling) {
      pageScrolling = true;
      stopEaseIn();
      sync();
    }
  }, { passive: true });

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

  /* ---------- 指示器的出现 / 消失（对照 Apple iPad Air 页） ----------
     触发是单一滚动范围：区块上缘升到"窗口底边往上 60% 区块高度"处进场，区块下缘升到窗口 75% 处退场；
     动画没播完范围又变了，就等播完再补播相反的一段。区块不在场时控件 visibility: hidden，所以 Tab 不到。
     动画用 Web Animations API 分段编排（浏览器不支持时指示器一直显示）；弹簧曲线按阻尼弹簧公式采样成关键帧。
     进场约 2 秒：整体从窗口底边外升起 + 放大（0–0.8 秒，弹簧）→ 陶土色光环放大再收掉（0.1–0.8 秒）
     → 圆分裂成胶囊和按钮（0.7–1.6 秒，弹簧带过冲：像有一股力把胶囊撑开，按钮冲过终点一点、胶囊被撑大一点，再一起回落到正常大小，
       幅度见 SPLIT_DAMPING 与 STRETCH）→ 圆点与图标淡入（1.0–1.5 秒）；
     退场 1 秒：圆点淡出 → 合并成一个圆 → 缩小消失。
     系统开启"减少动态效果"时只做淡入淡出。胶囊与按钮是毛玻璃（blur 7px，样式在 css/guide.css，数值取自 Apple） */
  function setupIndicatorMotion() {
    if (!controls.animate) return;

    const RANGE_START = 0.6;  // 进场：区块上缘升到窗口底边往上"这个比例 × 区块高度"处
    const RANGE_END = 0.75;   // 退场：区块下缘升到窗口高度的这个比例处
    const FRAMES = 28;        // 弹簧曲线的采样帧数
    const SPLIT_DURATION = 900; // 圆分裂（撑开并回落）的总时长，毫秒
    const SPLIT_DAMPING = 12;   // 分裂弹簧的阻尼：越小过冲越大、晃得越久（12 约过冲 9.5%，15 约 2.8%，几乎看不出）
    const STRETCH = 0.5;        // 胶囊与按钮被撑大的程度：过冲量 × 这个系数 = 额外放大比例（0 = 不撑大，只有按钮冲出去）
    const OUT_CURVE = 'cubic-bezier(0.8, 0, 0.4, 1)';
    const outEase = cubicBezier(0.8, 0, 0.4, 1);

    const section = root.closest('.guide-showcase') || root;

    // 提示光环：以指示器中心为圆心、与按钮同大的圆环，用主题陶土色（不是 Apple 的蓝色）
    const halo = document.createElement('span');
    halo.className = 'showcase__halo';
    halo.setAttribute('aria-hidden', 'true');
    controls.appendChild(halo);

    const fadeTargets = dots.concat(Array.prototype.slice.call(toggle.querySelectorAll('svg')));

    let shown = false; // 指示器当前（或最近一次播完后）是否在场
    let busy = false;  // 正在播进场 / 退场
    let anims = [];
    let rafId = 0;

    root.classList.add('is-ctl-away'); // 没有进入范围之前先藏起来

    // 阻尼弹簧（质量 1、初速度 0）：进度 p（0～1）→ 位移比例。p 按弹簧"几乎停稳"的时间折算，保证 p = 1 时落在终点
    function spring(stiffness, damping) {
      const w0 = Math.sqrt(stiffness);
      const zeta = damping / (2 * w0);
      const settle = 7 / (Math.min(zeta, 1) * w0);
      return function (p) {
        if (p >= 1) return 1;
        if (p <= 0) return 0;
        const t = p * settle;
        if (zeta >= 1) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
        const wd = w0 * Math.sqrt(1 - zeta * zeta);
        return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t));
      };
    }
    const rise = spring(100, 15); // 升起、放大、分裂共用（Apple 的 spring(100, 1, 15, 0)；分裂那段它没写，暂用同一条）
    const hint = spring(100, 20); // 光环放大（Apple 的 spring(100, 1, 20, 0)）
    const split = spring(100, SPLIT_DAMPING); // 圆分裂：阻尼比升起那条小，终点处有可见的过冲（超过 1 再回落）

    // 把"进度 → 一帧属性"的函数采样成关键帧
    function frames(make) {
      const list = [];
      for (let i = 0; i <= FRAMES; i++) {
        const f = make(i / FRAMES);
        f.offset = i / FRAMES;
        list.push(f);
      }
      return list;
    }

    function add(el, keyframes, delay, duration, easing) {
      const a = el.animate(keyframes, { delay: delay, duration: duration, fill: 'both', easing: easing || 'linear' });
      anims.push(a);
      return a;
    }

    // 胶囊收成圆时的几何：圆与按钮同大、同在整个指示器的中心
    function geometry() {
      const h = toggle.offsetWidth;
      const gap = parseFloat(getComputedStyle(controls).columnGap) || 0;
      const half = (pill.offsetWidth + gap) / 2; // 圆心到胶囊最终中心的距离，也是按钮要挪的距离
      return { h: h, half: half, right: pill.offsetWidth - half - h };
    }

    function clip(g, s) { // s = 1 是收成圆，0 是完整胶囊
      s = Math.max(0, s);
      return 'inset(0px ' + g.right * s + 'px 0px ' + g.half * s + 'px round ' + g.h / 2 + 'px)';
    }

    function buildIn() {
      if (reduced()) return add(controls, [{ opacity: 0 }, { opacity: 1 }], 0, 300, 'ease-out');

      const g = geometry();
      const dy = window.innerHeight - controls.getBoundingClientRect().top + 24; // 从窗口底边外升起

      add(controls, frames(function (p) { return { translate: '0px ' + dy * (1 - rise(p)) + 'px' }; }), 0, 800);
      add(controls, frames(function (p) { return { scale: String(0.01 + 0.99 * rise(p)) }; }), 0, 800);

      // 光环：0.1–0.5 秒放大到 1.75 倍，0.5–0.8 秒缩回（合成一段，避免两段动画互相覆盖）
      add(halo, frames(function (p) {
        const t = p * 700;
        if (t <= 400) return { opacity: String(t / 400), scale: String(1.75 * hint(t / 400)) };
        return { opacity: '1', scale: String(1.75 * (1 - outEase((t - 400) / 300))) };
      }), 100, 700);

      // 圆分裂：胶囊向左展开，按钮向右移到位，并且带着一股劲：
      // 弹簧值 e 在终点处会冲到 1 以上再回落。按钮的位移直接用 e，所以会冲过终点一点再回来；
      // 裁剪只能把形状开到 100%，开不过头，所以胶囊多出来的那一点用整体放大表现（放大 = 1 + STRETCH × 过冲量），
      // 按钮同样放大，两者一起被撑大、再一起回到正常大小。
      add(toggle, frames(function (p) {
        const e = split(p);
        const grow = 1 + STRETCH * Math.max(0, e - 1);
        return { translate: -g.half * (1 - e) + 'px 0px', scale: String(grow) };
      }), 700, SPLIT_DURATION);
      const splitAnim = add(pill, frames(function (p) {
        const e = split(p);
        const grow = 1 + STRETCH * Math.max(0, e - 1);
        return { clipPath: clip(g, Math.min(1, Math.max(0, 1 - e))), scale: String(grow) };
      }), 700, SPLIT_DURATION);

      fadeTargets.forEach(function (el) {
        add(el, [{ opacity: 0 }, { opacity: 1 }], 1000, 500, 'ease-out');
      });

      // 分裂（0.7–1.6 秒）是最晚结束的一段，作为"整个进场的结束"返回
      return splitAnim;
    }

    function buildOut() {
      if (reduced()) return add(controls, [{ opacity: 1 }, { opacity: 0 }], 0, 200, 'ease-in');

      const g = geometry();
      fadeTargets.forEach(function (el) {
        add(el, [{ opacity: 1 }, { opacity: 0 }], 0, 250);
      });
      // 0–0.5 秒：胶囊收窄、按钮靠拢，合并成一个圆；0.5–1.0 秒：缩小到 0.01 倍消失
      add(pill, [{ clipPath: clip(g, 0) }, { clipPath: clip(g, 1) }], 0, 500, OUT_CURVE);
      add(toggle, [{ translate: '0px 0px' }, { translate: -g.half + 'px 0px' }], 0, 500, OUT_CURVE);
      return add(controls, [{ scale: '1' }, { scale: '0.01' }], 500, 500, OUT_CURVE);
    }

    function inRange() {
      const r = section.getBoundingClientRect();
      const vh = window.innerHeight;
      return r.top <= vh - RANGE_START * r.height && r.bottom >= RANGE_END * vh;
    }

    function play(show) {
      busy = true;
      anims.forEach(function (a) { a.cancel(); });
      anims = [];
      root.classList.remove('is-ctl-away');
      const last = show ? buildIn() : buildOut();
      const done = function () {
        anims.forEach(function (a) { a.cancel(); }); // 终点状态就是样式表里的原样，不需要再保留动画效果
        anims = [];
        root.classList.toggle('is-ctl-away', !show);
        shown = show;
        busy = false;
        update(); // 播放期间范围又变了：补播相反的一段
      };
      if (last.finished) last.finished.then(done, function () {});
      else last.onfinish = done;
    }

    function update() {
      if (busy) return;
      const want = inRange();
      if (want !== shown) play(want);
    }

    function schedule() {
      if (rafId) return;
      rafId = requestAnimationFrame(function () {
        rafId = 0;
        update();
      });
    }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    update();
  }

  setupIndicatorMotion();

  setActive(0);
  sync();
})();

/* ---------- 执笔之器卡片：叠放 → 铺成一行 → 镜头略侧、贴近后程序坞式放大扫过 → 后撤时直接叠回（时间取自 .tool-clock） ---------- */
(function () {
  'use strict';

  const art = document.querySelector('[data-art="tools"]');
  if (!art || !art.getAnimations) return;

  const clock = art.querySelector('.tool-clock');
  const box = art.querySelector('.showcase__back');
  const tools = Array.prototype.slice.call(art.querySelectorAll('.tool'));
  const inks = tools.map(function (el) { return el.querySelector('svg'); });
  const GAP = 0.14;    // 相邻两张的间距（以卡片宽为单位）
  const MAGNIFY = 0.7; // 焦点处额外放大的倍数
  const CLOSE = 0.32;  // 贴近时卡片的基准宽度（占画面宽）
  const LEAD = 0.13;   // 起步时第一张偏左多少（占画面宽），扫过中归零
  // 图案动态模糊上限（屏幕上的像素）；卡片边框始终清晰。WebKit 里模糊重画跟不上运动，不加
  const BLUR = navigator.vendor === 'Apple Computer, Inc.' ? 0 : 2.5;
  // 视角（度）：略微侧看，前方的卡片向远处收
  const TURN_X = 8;
  const TURN_Y = 20;
  const TURN_Z = -4;
  let frame = 0;

  function clamp01(v) { return Math.min(1, Math.max(0, v)); }
  function mix(a, b, k) { return a + (b - a) * k; }
  // v 在 from～to 之间时由 0 柔和地升到 1
  function soft(v, from, to) {
    const k = clamp01((v - from) / (to - from));
    return k * k * (3 - 2 * k);
  }
  // 按 cubic-bezier(x1, y1, x2, y2) 取 from～to 之间的进度
  function curve(t, from, to, x1, y1, x2, y2) {
    const x = clamp01((t - from) / (to - from));
    function at(s, a, b) { return 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s; }
    let low = 0;
    let high = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (low + high) / 2;
      if (at(mid, x1, x2) < x) low = mid; else high = mid;
    }
    return at(low, y1, y2);
  }

  // 镜头焦点的速度曲线：[时刻, 第几张, 当时的速度（张 / 秒）]，先慢、扫过时快、末尾收住
  const PATH = [[0.4, 0, 0], [1.5, 0.5, 0.9], [2.7, 3, 3], [4.2, 5, 0]];
  function focusAt(t) {
    if (t <= PATH[0][0]) return 0;
    for (let i = 1; i < PATH.length; i++) {
      const a = PATH[i - 1];
      const b = PATH[i];
      if (t > b[0]) continue;
      const d = b[0] - a[0];
      const s = (t - a[0]) / d;
      return (2 * s * s * s - 3 * s * s + 1) * a[1] + (s * s * s - 2 * s * s + s) * d * a[2] +
        (3 * s * s - 2 * s * s * s) * b[1] + (s * s * s - s * s) * d * b[2];
    }
    return 5;
  }

  function rest() {
    tools.forEach(function (el) {
      el.style.transform = el.style.transformOrigin = el.style.zIndex = '';
    });
    inks.forEach(function (ink) { ink.style.filter = ''; });
  }

  function draw(t) {
    if (t <= 0 || t >= 5.5) { rest(); return; }
    const W = box.clientWidth;
    const w = tools[0].offsetWidth;
    const h = tools[0].offsetHeight;
    const H = box.clientHeight;
    // 三段时间彼此重叠，中途不停
    const zoom = curve(t, 0, 1.3, 0.45, 0, 0.15, 1); // 快速扎近，再慢慢收住
    const cam = mix(1, CLOSE * W / w, zoom);
    const focus = focusAt(t);
    const sweep = focus / 5;
    function backAt(at) { return curve(at, 3.6, 5.5, 0.45, 0, 0.15, 1); }
    const back = backAt(t); // 拉远时一路放慢
    // 模糊跟着扫过的速度走，慢下来和拉远时自动变清晰
    const speed = (focusAt(t + 0.03) - focusAt(t - 0.03)) / 0.06; // 张 / 秒
    const smear = BLUR * soft(speed, 0.3, 3) * (1 - back);
    // 归位时焦点已经不动，改按每张卡自己收回的速度给模糊，落稳前自动清晰
    const pull = (backAt(t + 0.03) - backAt(t - 0.03)) / 0.06;

    const sizes = tools.map(function (el, i) {
      const d = Math.min(2, Math.abs(i - focus));
      return cam * (1 + MAGNIFY * zoom * (Math.cos(Math.PI * d / 2) + 1) / 2);
    });
    // 像程序坞一样：放大的卡片把两边的推开
    const centers = [];
    let edge = 0;
    sizes.forEach(function (s) {
      centers.push(edge + s * w / 2);
      edge += s * w + GAP * cam * w;
    });
    const low = Math.floor(focus);
    const camX = mix(centers[low], centers[Math.min(5, low + 1)], focus - low) + LEAD * W * (1 - sweep);
    const base = 0.02 * H + h * cam * (1 + MAGNIFY) / 2; // 长排的底边

    tools.forEach(function (el, i) {
      // 1 = 在长排里，0 = 叠放；扫完后从特写直接回到叠放
      const row = zoom * (1 - back);
      const turn = row;
      const stackX = (i - 2.5) * 0.36 * w;
      const stackY = (i - 2.5) * 0.14 * h;
      const rowX = centers[i] - camX;
      const rowY = base - h * sizes[i] / 2;
      const x = mix(stackX, rowX, row);
      // 放大时底边对齐，向上长高
      const y = mix(stackY, rowY, row);
      // 这张卡收回时要走的路程（含缩小），换算成每秒几个画面宽
      const travel = Math.hypot(rowX - stackX, rowY - stackY) + Math.abs(sizes[i] - 1) * w / 2;
      const retreat = BLUR * soft(travel * pull / W, 0, 2.3);
      el.style.transformOrigin = '0 0';
      el.style.transform = 'perspective(' + 1.6 * W + 'px) rotateZ(' + TURN_Z * turn + 'deg) rotateX(' + TURN_X * turn + 'deg) rotateY(' + TURN_Y * turn + 'deg) ' +
        'translate3d(' + x + 'px,' + y + 'px,0) scale(' + mix(1, sizes[i], row) + ') translate(-50%,-50%)';
      // 扫到最后时越靠后越大，层次与叠放一致，收回时不用换层
      el.style.zIndex = row > 0.7 ? Math.round(sizes[i] * 100) : i + 1;
      // 焦点那张几乎保持清楚；滤镜会随缩放放大，所以除以缩放倍数
      const blur = Math.max(smear * (0.2 + 0.8 * Math.min(1, Math.abs(i - focus))), retreat);
      // 播放中滤镜一直挂着（可以是 0），避免开关滤镜时画面跳一下；停住时由 rest() 清掉
      inks[i].style.filter = BLUR ? 'blur(' + (blur / Math.max(1, sizes[i])).toFixed(2) + 'px)' : '';
    });
  }

  function tick() {
    const anim = clock.getAnimations()[0];
    if (!anim) { // 没在播：停在叠放状态
      frame = 0;
      rest();
      return;
    }
    draw((anim.currentTime - anim.effect.getTiming().delay) / 1000);
    frame = requestAnimationFrame(tick);
  }

  clock.addEventListener('animationstart', function () {
    if (!frame) tick();
  });
})();

/* ---------- 语言版图卡片：一个进度、一条曲线，长镜头里旋开（时间取自 .map-clock） ---------- */
(function () {
  'use strict';

  const art = document.querySelector('[data-art="map"]');
  if (!art || !art.getAnimations) return;

  const clock = art.querySelector('.map-clock');
  const stage = art.querySelector('.map');
  const lines = Array.prototype.slice.call(art.querySelectorAll('.map__line'));
  const dots = Array.prototype.slice.call(art.querySelectorAll('.map__dot'));
  const labels = Array.prototype.slice.call(art.querySelectorAll('.map__label'));
  const root = art.querySelector('.map__root');
  const DURATION = 6; // 秒，与 css/guide.css 里 map-clock 的时长一致
  const ORIGIN = [500, 360];
  const NEAR = 0.7;                 // 起点离中心的远近（终点为 1）
  const TURN = -45 * Math.PI / 180; // 起点比终点少转的角度
  // 各节点的终点（1000×625 坐标），与 guide.html 一致；五个点大致落在同一个椭圆上
  const ENDS = [[500, 170], [770, 313], [660, 515], [340, 515], [230, 313]];
  const RX = 270;
  const RY = 180;
  let frame = 0;

  function clamp01(v) { return Math.min(1, Math.max(0, v)); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function ease(x, x1, y1, x2, y2) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    function at(s, a, b) { return 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s; }
    let low = 0;
    let high = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (low + high) / 2;
      if (at(mid, x1, x2) < x) low = mid; else high = mid;
    }
    return at(low, y1, y2);
  }

  function place(el, dx, dy, scale) {
    el.style.transform = 'translate(-50%, -50%) translate(' + dx + 'px, ' + dy + 'px) scale(' + scale + ')';
  }

  // g：唯一的进度，0 = 首帧，1 = 完整版图。画面上的一切只由它决定，中途没有分段
  function draw(g) {
    const unit = stage.clientWidth / 1000;
    const cam = 1 - g; // 1 = 镜头贴近，0 = 拉远到位
    const rootScale = 1 + 0.5 * cam;
    const reach = mix(NEAR, 1, g);
    const turn = TURN * cam;
    const seen = clamp01((g - 0.1) / 0.6);
    const shown = seen * seen * (3 - 2 * seen);
    place(root, 0, 0, rootScale);

    ENDS.forEach(function (end, i) {
      const u = (end[0] - ORIGIN[0]) / RX;
      const v = (end[1] - ORIGIN[1]) / RY;
      const angle = Math.atan2(v, u) + turn;
      const r = Math.hypot(u, v) * reach;
      const x = ORIGIN[0] + RX * r * Math.cos(angle);
      const y = ORIGIN[1] + RY * r * Math.sin(angle);
      const dx = (x - end[0]) * unit;
      const dy = (y - end[1]) * unit;
      place(dots[i], dx, dy, 1 + cam);
      place(labels[i], dx, dy, rootScale);
      labels[i].style.opacity = shown;
      labels[i].style.filter = shown < 1 ? 'blur(' + (6 * (1 - shown)).toFixed(2) + 'px)' : '';

      // 枝条从中心字样的外沿弯向圆点，弯向旋转的反方向；首帧到尾帧始终是弧线
      const vx = x - ORIGIN[0];
      const vy = y - ORIGIN[1];
      const k = Math.min(1, 1 / Math.hypot(vx / (125 * rootScale), vy / (36 * rootScale)));
      const sx = ORIGIN[0] + vx * k;
      const sy = ORIGIN[1] + vy * k;
      const cx = (sx + x) / 2 + (y - sy) * 0.14;
      const cy = (sy + y) / 2 - (x - sx) * 0.14;
      lines[i].setAttribute('d', 'M' + sx + ' ' + sy + 'Q' + cx + ' ' + cy + ' ' + x + ' ' + y);
      lines[i].style.strokeWidth = 2 + 1.5 * cam;
    });
  }

  const card = art.closest('.showcase__card');
  const showcase = art.closest('.showcase');
  const mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  // 静止画面：自动播放用过、这张还没开始播时停在首帧（进度 0），滑进来到开播之间不跳变；
  // 其余情况（播过、整轮播完、从没开过自动播放、减少动态效果）停在完整版图（进度 1）。
  // 两种画面与动画首尾帧是同一段代码画出来的
  function rest() {
    const waiting = !(mqReduce && mqReduce.matches) &&
      !showcase.matches('.is-idle, .is-finished') &&
      !card.matches('.has-played, .is-seen');
    draw(waiting ? 0 : 1);
  }

  // 没在逐帧绘制时，状态或窗口宽度变了要重画静止画面（首帧的偏移量按像素算）
  function refresh() {
    if (!frame) rest();
  }

  function tick() {
    const anim = clock.getAnimations().filter(function (a) { return a.animationName !== 'map-arm'; })[0];
    if (!anim) { // 没在播：停在完整版图
      frame = 0;
      rest();
      return;
    }
    const passed = (anim.currentTime - anim.effect.getTiming().delay) / 1000;
    if (anim.animationName === 'map-rewind') {
      draw(1 - ease(passed, 0.6, 0, 0.15, 1)); // 直接从尾帧平稳地收回首帧，手感同第 1 张卡
    } else {
      draw(ease(passed / DURATION, 0.45, 0, 0.2, 1)); // 曲线同第 1 张卡的镜头
    }
    frame = requestAnimationFrame(tick);
  }

  clock.addEventListener('animationstart', function () {
    cancelAnimationFrame(frame);
    tick();
  });
  const observer = new MutationObserver(refresh);
  observer.observe(card, { attributes: true, attributeFilter: ['class'] });
  observer.observe(showcase, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', refresh);
  rest();
})();

/* ---------- 名从何来卡片：一条时间线里三次改名（时间取自 .names-clock） ---------- */
(function () {
  'use strict';

  const art = document.querySelector('[data-art="names"]');
  if (!art || !art.getAnimations) return;

  const card = art.closest('.showcase__card');
  const showcase = art.closest('.showcase');
  const mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const clock = art.querySelector('.names-clock');
  const box = art.querySelector('.rename');
  const words = art.querySelectorAll('.rename__word');
  const borrow = art.querySelector('.rename__borrow');
  const script = art.querySelector('.rename__script');
  const prefix = art.querySelector('.rename__prefix');
  const old = art.querySelector('.rename__old');
  const cut = art.querySelector('.rename__cut');
  const now = art.querySelector('.rename__new');
  const letters = Array.prototype.slice.call(art.querySelectorAll('.rename__letter'));
  const DURATION = 5; // 秒，与 css/guide.css 里 names-clock 的时长一致
  let frame = 0;

  box.classList.add('is-live');

  function clamp01(v) { return Math.min(1, Math.max(0, v)); }
  function ease(x, x1, y1, x2, y2) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    function at(s, a, b) { return 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s; }
    let low = 0;
    let high = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (low + high) / 2;
      if (at(mid, x1, x2) < x) low = mid; else high = mid;
    }
    return at(low, y1, y2);
  }

  // t 在 from～to 秒之间时由 0 升到 1：起步干脆，收尾利落
  function move(t, from, to) {
    return ease((t - from) / (to - from), 0.6, 0, 0.2, 1);
  }

  // 滚动换词：at 是偏移了几个行高（负数向上）；裁切框反向移动，只在原来那一行里露出
  function roll(el, at) {
    el.style.transform = 'translateY(' + 100 * at + '%)';
    el.style.clipPath = at ? 'inset(' + -100 * at + '% -0.1em ' + 100 * at + '% -0.1em)' : '';
  }

  // p：唯一的进度，0 = 旧名，1 = 现名。三行依次进行、前后衔接，不做缩放
  function draw(p) {
    const t = p * DURATION;

    cut.style.transform = 'scaleX(' + move(t, 0, 0.5) + ')';
    const turn = ease((t - 0.4) / 0.9, 0.4, 0, 0.2, 1); // 旧名滚出、现名滚入，同一条曲线
    old.style.opacity = now.style.opacity = 1;
    roll(old, -turn);
    roll(now, 1 - turn);

    // 第一行的 Java 分出一份落到第二行，顶掉 Live
    const fly = move(t, 1.45, 2.6);
    const dx = script.offsetWidth / 2 * (1 - fly);
    const dy = (words[0].offsetTop - words[1].offsetTop) * (1 - fly);
    borrow.style.opacity = t < 1.45 ? 0 : 1;
    borrow.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
    const push = move(t, 1.6, 2.05);
    prefix.style.opacity = 1 - push;
    prefix.style.transform = 'translateY(' + 0.45 * push + 'em)';
    script.style.transform = 'translateX(' + (prefix.offsetWidth - borrow.offsetWidth) / 2 * (1 - move(t, 2.05, 2.75)) + 'px)';

    const tint = Math.round(100 * move(t, 2.8, 3.3));
    const close = move(t, 3.9, 5);
    const total = letters.reduce(function (sum, el) {
      return el.classList.contains('rename__gone') ? sum + el.offsetWidth : sum;
    }, 0);
    let before = 0; // 这个字母左边已经去掉的宽度
    let order = 0;
    letters.forEach(function (el) {
      if (!el.classList.contains('rename__gone')) {
        el.style.transform = 'translateX(' + (total / 2 - before) * close + 'px)';
        return;
      }
      before += el.offsetWidth;
      const fall = move(t, 3.25 + order * 0.12, 3.95 + order * 0.12);
      order += 1;
      el.style.color = 'color-mix(in srgb, var(--accent) ' + tint + '%, var(--card-ink))';
      el.style.opacity = 1 - fall;
      el.style.transform = 'translateY(' + 0.45 * fall + 'em)';
    });
  }

  // 静止画面：与语言版图卡同一套判断，还没开始播停在首帧，其余停在尾帧
  function rest() {
    const waiting = !(mqReduce && mqReduce.matches) &&
      !showcase.matches('.is-idle, .is-finished') &&
      !card.matches('.has-played, .is-seen');
    clearRewind();
    draw(waiting ? 0 : 1);
  }

  // 倒带时临时复制的现名（上移淡出的那一份）
  let ghosts = [];

  function clearRewind() {
    ghosts.forEach(function (el) { el.remove(); });
    ghosts = [];
    Array.prototype.forEach.call(words, function (el) { el.style.transform = el.style.clipPath = ''; });
  }

  // 倒带：从上到下逐行换回旧名（现名向上滚出、旧名从下滚入），不划线
  function rewind(passed) {
    if (!ghosts.length) {
      draw(1);
      ghosts = Array.prototype.map.call(words, function (el) {
        const ghost = el.cloneNode(true);
        ghost.style.position = 'absolute';
        ghost.style.left = el.offsetLeft + 'px';
        ghost.style.top = el.offsetTop + 'px';
        ghost.style.width = el.offsetWidth + 'px';
        return ghost;
      });
      draw(0); // 原来的元素换成旧名
      ghosts.forEach(function (ghost) { words[0].parentNode.appendChild(ghost); });
    }
    ghosts.forEach(function (ghost, i) {
      const from = i * 0.25; // 秒；三行各 0.5s，合计 1s
      const turn = ease((passed - from) / 0.5, 0.4, 0, 0.2, 1);
      roll(ghost, -turn);
      roll(words[i], 1 - turn);
    });
  }

  function refresh() {
    if (!frame) rest();
  }

  function tick() {
    const anim = clock.getAnimations().filter(function (a) { return a.animationName !== 'names-arm'; })[0];
    if (!anim) {
      frame = 0;
      rest();
      return;
    }
    const passed = (anim.currentTime - anim.effect.getTiming().delay) / 1000;
    if (anim.animationName === 'names-rewind') {
      rewind(passed);
    } else {
      clearRewind();
      draw(clamp01(passed / DURATION));
    }
    frame = requestAnimationFrame(tick);
  }

  clock.addEventListener('animationstart', function () {
    cancelAnimationFrame(frame);
    tick();
  });
  const observer = new MutationObserver(refresh);
  observer.observe(card, { attributes: true, attributeFilter: ['class'] });
  observer.observe(showcase, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', refresh);
  if (document.fonts) document.fonts.ready.then(refresh); // 字母宽度随字体加载而变
  rest();
})();

/* ---------- 数里行间卡片：五种语言沿跑道按年龄赛跑，镜头在后上方追着跑，同时从 Rust 一侧向左平移（时间取自 .years-clock） ---------- */
(function () {
  'use strict';

  const art = document.querySelector('[data-art="years"]');
  if (!art || !art.getAnimations) return;

  const card = art.closest('.showcase__card');
  const showcase = art.closest('.showcase');
  const mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const clock = art.querySelector('.years-clock');
  const box = art.querySelector('.showcase__back');
  const NOW = new Date().getFullYear();
  // 起算年份与 numbers.html 一致；从上到下由老到新
  const RUNNERS = [['Lisp', 1958, 100], ['C', 1972, 62], ['Python', 1991, 48], ['Java', 1995, 36], ['Rust', 2015, 26]];
  const MAX = NOW - RUNNERS[0][1];
  const END = 5.5;   // 秒，与 css/guide.css 里 years-clock 的时长一致
  let frame = 0;

  function clamp01(v) { return Math.min(1, Math.max(0, v)); }
  function mix(a, b, k) { return a + (b - a) * k; }
  // 按 cubic-bezier 取 from～to 之间的进度
  function curve(t, from, to, x1, y1, x2, y2) {
    const x = clamp01((t - from) / (to - from));
    function at(s, a, b) { return 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s; }
    let low = 0;
    let high = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (low + high) / 2;
      if (at(mid, x1, x2) < x) low = mid; else high = mid;
    }
    return at(low, y1, y2);
  }

  function add(parent, name, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return parent.appendChild(el);
  }
  const svg = add(box, 'svg', { class: 'race', 'aria-hidden': 'true' });
  // 地面上每 10 年一道刻度线，迎面掠过
  const marks = [];
  for (let y = 0; y <= MAX + 20; y += 10) marks.push({ years: y, el: add(svg, 'line', { class: 'race__mark' }) });
  const rows = RUNNERS.map(function (item) {
    const bar = add(svg, 'polygon');
    bar.style.fill = bar.style.stroke = 'color-mix(in srgb, var(--accent) ' + item[2] + '%, var(--card-bg))';
    return { bar: bar, name: item[0], years: NOW - item[1] };
  });
  rows.forEach(function (row) {
    row.age = add(svg, 'text', { class: 'race__age' });
    row.unit = add(svg, 'text', { class: 'race__unit' });
    row.unit.textContent = 'years old';
    row.label = add(svg, 'text');
    row.label.textContent = row.name;
  });

  // years：领跑者的年数；pan：0 = 镜头在 Rust 一侧，1 = 移到左侧；over：0 = 在后上方追着跑，1 = 拉高俯视全局
  function paint(years, pan, over) {
    const W = box.clientWidth;
    const H = box.clientHeight;
    const unit = 0.18 * W;                           // 目标点处一条跑道间距的像素
    const D = 2.2 * Math.min(2.3, Math.max(1, H / W * 1.6)); // 镜头到目标点的距离（窄屏放远，地平线才够高）
    const pitch = mix(30, 90, over) * Math.PI / 180; // 俯角
    const cos = Math.cos(pitch);
    const sin = Math.sin(pitch);
    const perYear = mix(6.5 / MAX, 0.48 * H / unit / MAX, over); // 一年在地面上的长度
    const target = mix(years * perYear, MAX * perYear / 2, over);
    const cy = mix(0.66, 0.685, over) * H;
    const near = cos > 0.01 ? target - (D - 0.6) / cos : -Infinity; // 比这更靠后的部分已到镜头身后
    const side = mix(mix(1.3, -1.1, pan), 0, over);   // 镜头的横向位置（以跑道为单位），只平移不转向
    function project(x, z) {
      const depth = D + (z - target) * cos;
      const k = unit * D / depth;
      return { x: W / 2 + (x - side) * k, y: cy - (z - target) * sin * k, k: k };
    }

    marks.forEach(function (mark) {
      const z = mark.years * perYear;
      mark.el.style.display = z < near || (over > 0.5 && mark.years > MAX) ? 'none' : '';
      if (z < near) return;
      const a = project(mix(-4.5, -2.6, over), z);
      const b = project(mix(4.5, 2.6, over), z);
      mark.el.setAttribute('x1', a.x);
      mark.el.setAttribute('y1', a.y);
      mark.el.setAttribute('x2', b.x);
      mark.el.setAttribute('y2', b.y);
      mark.el.style.opacity = clamp01(a.k / unit) * (1 - 0.6 * over);
    });

    rows.forEach(function (row, i) {
      const value = Math.min(years, row.years);
      const x = i - 2;
      const HALF = 0.27; // 半个柱宽
      const R = 0.14;    // 圆角半径
      const end = Math.max(value * perYear, 2 * R);
      const gone = end <= near;
      row.bar.style.display = row.age.style.display = row.unit.style.display = row.label.style.display = gone ? 'none' : '';
      if (gone) return;
      // 圆角矩形：在地面上依次描四个角（圆心横坐标、纵向位置、起始角），再逐点做透视
      const points = [];
      [[HALF - R, end - R, 0], [R - HALF, end - R, 0.5], [R - HALF, R, 1], [HALF - R, R, 1.5]].forEach(function (corner) {
        for (let n = 0; n <= 8; n++) {
          const a = Math.PI * (corner[2] + n / 16);
          const p = project(x + corner[0] + R * Math.cos(a), Math.max(near, corner[1] + R * Math.sin(a)));
          points.push(p.x.toFixed(1) + ',' + p.y.toFixed(1));
        }
      });
      row.bar.setAttribute('points', points.join(' '));
      // 名字和数字固定在跑道中线上居中，数字变化时不会左右晃
      const tip = project(x, end);
      const size = Math.min(0.24 * tip.k, 0.075 * W);
      // 数字、单位、语言名各占一行、各自居中，数字变化时另外两行不动
      row.age.setAttribute('x', tip.x);
      row.age.setAttribute('y', tip.y - 2.35 * size);
      row.age.style.fontSize = 1.15 * size + 'px';
      row.age.textContent = Math.round(value);
      row.unit.setAttribute('x', tip.x);
      row.unit.setAttribute('y', tip.y - 1.7 * size);
      row.unit.style.fontSize = 0.5 * size + 'px';
      row.label.setAttribute('x', tip.x);
      row.label.setAttribute('y', tip.y - 0.65 * size);
      row.label.style.fontSize = 0.85 * size + 'px';
    });
  }

  // t：正式动画走到第几秒。前进和平移用同一条贯穿全程的曲线，俯视看是一条向左上的直线
  function draw(t) {
    const run = curve(t, 0.3, 4.8, 0.45, 0.05, 0.35, 1);
    paint(MAX * run, run, curve(t, 3.7, END, 0.45, 0, 0.15, 1));
  }

  // 静止画面：还没开始播停在首帧，其余停在尾帧
  function rest() {
    const waiting = !(mqReduce && mqReduce.matches) &&
      !showcase.matches('.is-idle, .is-finished') &&
      !card.matches('.has-played, .is-seen');
    draw(waiting ? 0 : END);
  }

  function refresh() {
    if (!frame) rest();
  }

  function tick() {
    const anim = clock.getAnimations().filter(function (a) { return a.animationName !== 'years-arm'; })[0];
    if (!anim) {
      frame = 0;
      rest();
      return;
    }
    const passed = (anim.currentTime - anim.effect.getTiming().delay) / 1000;
    // 倒带：横条收回起点，镜头同时从俯视退回首帧的位置
    if (anim.animationName === 'years-rewind') {
      const k = curve(passed, 0, 1, 0.6, 0, 0.15, 1);
      paint(MAX * (1 - k), 1 - k, 1 - k);
    } else draw(passed);
    frame = requestAnimationFrame(tick);
  }

  clock.addEventListener('animationstart', function () {
    cancelAnimationFrame(frame);
    tick();
  });
  const observer = new MutationObserver(refresh);
  observer.observe(card, { attributes: true, attributeFilter: ['class'] });
  observer.observe(showcase, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', refresh);
  rest();
})();

/* ---------- 同题异写卡片：圆点吞下 Hello，代码放大快切，再吐出 olleH（时间取自 .flip-clock） ---------- */
(function () {
  'use strict';

  const art = document.querySelector('[data-art="flip"]');
  if (!art || !art.getAnimations) return;

  const card = art.closest('.showcase__card');
  const showcase = art.closest('.showcase');
  const mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const clock = art.querySelector('.flip-clock');
  const box = art.querySelector('.flip');
  const word = art.querySelector('.flip__word');
  // 页面里写的是结果 olleH（无脚本时显示）；脚本按原词 Hello 的顺序排回去
  const letters = Array.prototype.slice.call(word.children).reverse();
  letters.forEach(function (el) { word.appendChild(el); });
  const nameRow = art.querySelector('.flip__names');
  const names = nameRow.children;
  const code = art.querySelector('.flip__code');
  const pre = art.querySelector('.flip__pre');
  const str = art.querySelector('.flip__str');
  const posts = art.querySelector('.flip__posts').children;
  const cursor = art.querySelector('.flip__cursor');
  const STRING = '"Hello"';
  const PRE = pre.textContent;
  const LINES = Array.prototype.map.call(posts, function (el, i) {
    return { pre: i === 3 ? PRE : '', post: el.textContent };
  });
  const DURATION = 5.9; // 秒，与 css/guide.css 里 flip-clock 的时长一致
  // 打字节奏：每个字符的停留权重，引号闭合后和点号后稍作停顿
  const WEIGHTS = [1.6, 0.9, 0.8, 1.1, 0.8, 1, 1.3, 2.6, 1.5, 0.9, 0.8, 1, 0.8, 0.9, 1.1];
  let frame = 0;

  const dot = document.createElement('span'); // 吞字、吐字的圆点
  dot.className = 'flip__dot';
  dot.appendChild(document.createElement('span'));
  word.appendChild(dot);

  box.classList.add('is-live');

  function clamp01(v) { return Math.min(1, Math.max(0, v)); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function ease(x) { // cubic-bezier(0.55, 0, 0.25, 1)
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    function at(s, a, b) { return 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s; }
    let low = 0;
    let high = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (low + high) / 2;
      if (at(mid, 0.55, 0.25) < x) low = mid; else high = mid;
    }
    return at(low, 0, 1);
  }
  function span(t, from, to) { return ease((t - from) / (to - from)); }

  // 上下滚动换内容：at 为偏移的行高数，裁切框反向移动
  function roll(el, at) {
    const shown = Math.abs(at) < 1;
    el.style.visibility = shown ? '' : 'hidden';
    el.style.transform = shown ? 'translateY(' + 100 * at + '%)' : '';
    el.style.clipPath = shown && at ? 'inset(' + -100 * at + '% -0.2em ' + 100 * at + '% -0.2em)' : '';
  }

  // 吞下 → 越切越快冲到顶 → 戛然而止 → 静一下 → 打个嗝吐出。switches 为代码换写法的起点（秒），越来越密，最后停在 JavaScript
  const SWITCHES = [2, 2.36, 2.66, 2.9, 3.09, 3.24, 3.36];
  function easeIn(x) { const k = clamp01(x); return k * k * k; }

  // s.typed：代码打出的字数比例；s.eat：按当前从左到右的位置，每个字母进肚的程度（0 在原位，1 在点里）；
  // s.charge：蓄力（代码上移放大）；s.beat：代码切换节拍；s.from/to/f：代码从哪种写法滚到哪种；s.lift / s.sink：起跳与落回正中
  function paint(s) {
    const W = box.clientWidth;
    const H = box.clientHeight;
    const big = Math.min(0.2 * W, 0.22 * H);
    const small = Math.min(0.88 * W / 26, 0.055 * H); // 按最长的 Rust 一行定字号
    word.style.fontSize = big + 'px';
    word.style.top = 0.47 * H + 'px';
    code.style.fontSize = small + 'px';
    code.style.top = 0.8 * H + 'px';
    nameRow.style.fontSize = 0.72 * small + 'px';
    nameRow.style.top = 0.715 * H + 'px';

    const widths = letters.map(function (el) { return el.offsetWidth; });
    const total = widths.reduce(function (a, c) { return a + c; }, 0);
    const order = s.flipped ? [4, 3, 2, 1, 0] : [0, 1, 2, 3, 4];
    const d = 0.24 * big;
    const homeX = total + 0.1 * big + d / 2; // 圆点在单词右边时的圆心
    const homeY = 0.69 * big;
    function low(i) { // 起跳：从左到右依次弹起，冲过落点一点再落回
      if (s.sink !== undefined) return 0.13 * H * s.sink;
      const r = clamp01((s.lift - 0.08 * i) / 0.68) - 1;
      return -(3.2 * r * r * r + 2.2 * r * r) * 0.13 * H;
    }
    // 圆点位置：place 为 0 时在单词右边，为 1 时在单词正中
    const c = s.charge;
    const x = mix(homeX, total / 2, s.place);
    const y = mix(homeY + low(4), 0.6 * big, s.place);
    let run = 0;
    let full = 0;
    order.forEach(function (i, k) {
      const el = letters[i];
      const eat = s.eat[k];
      const cx = run + widths[i] / 2;
      run += widths[i];
      full += clamp01(eat) / 5;
      const dx = mix(cx, x, eat) - widths[i] / 2 - (el.offsetLeft - letters[0].offsetLeft);
      const dy = mix(low(i), y - 0.6 * big, eat);
      el.style.opacity = clamp01((1 - eat) / 0.35);
      el.style.transform = 'translate(' + dx + 'px, ' + dy + 'px) scale(' + (1 - 0.85 * eat) + ')';
    });

    // 圆点只是配角：始终是小点，吞完略鼓；代码每换一次轻轻跳一下，吐字前打个嗝
    const size = d * (1 + 0.35 * full + 0.45 * s.swell); // swell：静场时憋着慢慢鼓起
    const wide = 0.14 * s.beat * c + 0.35 * s.hiccup;
    const tall = -0.1 * s.beat * c - 0.28 * s.hiccup;
    dot.style.width = dot.style.height = size + 'px';
    dot.style.top = '0px';
    dot.style.transform = 'translate(' + (x - size / 2) + 'px, ' +
      (y - size / 2 - 0.25 * d * s.beat * c) + 'px) scale(' + (1 + wide) + ', ' + (1 + tall) + ')';
    dot.classList.toggle('is-breathing', s.typed === 0);

    // 代码行：四种写法共用同一个 "Hello"，随每行长度平滑挪位
    str.textContent = STRING;
    const cw = str.offsetWidth / STRING.length;
    function length(i) { return LINES[i].pre.length + STRING.length + LINES[i].post.length; }
    function start(i) { // 第 i 种写法里 "Hello" 的左边缘
      return (W - length(i) * cw) / 2 + LINES[i].pre.length * cw;
    }
    const left = mix(start(s.from), start(s.to), s.f);
    const last = s.from === 3 && s.f === 0;
    const line = last ? PRE + STRING + LINES[3].post : STRING + LINES[0].post;
    const count = Math.round(s.typed * line.length);
    const preLength = last ? PRE.length : 0;
    function offset(i) { // 正在滚出的在 -f，正在滚入的在 1-f，其余藏起
      if (i === s.from) return -s.f;
      return i === s.to && s.f > 0 ? 1 - s.f : 2;
    }
    str.textContent = STRING.slice(0, Math.max(0, count - preLength));
    str.style.left = left + 'px';
    pre.textContent = last ? PRE.slice(0, count) : PRE;
    pre.style.left = left - PRE.length * cw + 'px';
    roll(pre, offset(3));
    Array.prototype.forEach.call(posts, function (el, i) {
      const text = LINES[i].post;
      const typing = s.typed < 1 && i === (last ? 3 : 0);
      el.textContent = typing ? text.slice(0, Math.max(0, count - preLength - STRING.length)) : text;
      el.style.left = left + STRING.length * cw + 'px';
      roll(el, offset(i));
    });
    Array.prototype.forEach.call(names, function (el, i) {
      roll(el, offset(i));
      el.style.opacity = clamp01((s.typed - 0.3) * 3);
    });
    cursor.style.display = s.typed > 0 && s.typed < 1 ? 'block' : 'none';
    cursor.style.left = left - preLength * cw + count * cw + 'px';

    // 代码与圆同一条曲线：上移、放大（不超出卡片），越满抖得越厉害
    // 放大上限按这一行此刻实际伸到多远来算（切换途中会偏离中心）；滚入的行提早生效，滚出的行延后失效
    function room(i, weight) {
      const x0 = left - LINES[i].pre.length * cw - W / 2;
      const reach = Math.max(-x0, x0 + length(i) * cw);
      return mix(1.8, Math.min(1.8, 0.47 * W / reach), weight);
    }
    const limit = Math.min(room(s.from, 1 - s.f * s.f * s.f), room(s.to, Math.min(1, 3 * s.f)));
    const scale = mix(1, Math.max(1, limit), c);
    const shake = 0.07 * small * s.shake * Math.pow(c, 4) * Math.sin(s.clock * 70);
    const lift = (0.69 * H - (0.8 * H + 0.8 * small)) * s.rise;
    // 静场时代码跟着圆点微微鼓起，打嗝时一起颤一下
    const breath = scale * (1 + 0.06 * s.swell + 0.04 * s.hiccup);
    code.style.transform = 'translate(' + shake + 'px, ' + lift + 'px) scale(' + breath + ')';
    nameRow.style.transform = 'translate(' + shake + 'px, ' + (lift - (breath - 1) * small) + 'px) scale(' + (1 + 0.06 * s.swell) + ')';
  }

  // 打到第几个字
  function typedAt(t) {
    const sum = WEIGHTS.reduce(function (a, b) { return a + b; }, 0);
    let left = clamp01(t / 0.95) * sum;
    let n = 0;
    while (n < WEIGHTS.length && left >= WEIGHTS[n] - 1e-6) {
      left -= WEIGHTS[n];
      n += 1;
    }
    return n / WEIGHTS.length;
  }

  // t：正式动画走到第几秒
  function draw(t) {
    const flipped = t >= 3.5;
    const eat = [0, 1, 2, 3, 4].map(function (k) {
      if (!flipped) return easeIn((t - 0.95 - 0.13 * (4 - k)) / 0.42); // 从右边的 o 吞起
      return Math.pow(1 - clamp01((t - 4.55 - 0.02 * k) / 0.3), 3); // 静一下之后一口气吐出 // 先吐出 o，飞到最左边
    });
    let n = 0;
    while (n < SWITCHES.length && t >= SWITCHES[n]) n += 1;
    let f = 0;
    if (n) {
      const gap = n < SWITCHES.length ? SWITCHES[n] - SWITCHES[n - 1] : 0.14;
      f = ease((t - SWITCHES[n - 1]) / Math.min(0.14, gap));
    }
    let from = n ? (n - 1) % 4 : 0;
    const to = n % 4;
    if (f === 1) { from = to; f = 0; }
    let beat = 0; // 跟着代码切换的节拍（0～1）
    SWITCHES.forEach(function (at) { beat += Math.sin(Math.PI * clamp01((t - at) / 0.14)); });
    const charge = t < 4
      ? Math.pow(clamp01((t - 1.8) / 1.7), 1.6) : 1 - span(t, 4, 4.4);
    paint({
      beat: beat, typed: typedAt(t), flipped: flipped, eat: eat, clock: t, from: from, to: to, f: f,
      // 蓄力只加速不收尾；到顶后和圆点一起再鼓一下（swell），4s 起用同一条曲线嗖地缩回原处
      charge: charge, rise: t < 4 ? ease(2 * charge) : charge, shake: 1 - span(t, 3.4, 3.6),
      place: flipped ? (t < 4.55 ? 1 : Math.pow(1 - clamp01((t - 4.55) / 0.3), 3)) : span(t, 1.8, 2.4),
      swell: span(t, 3.45, 4) * (1 - span(t, 4, 4.4)),
      hiccup: Math.sin(Math.PI * clamp01((t - 4.4) / 0.17)), lift: clamp01(t / 0.55)
    });
  }

  // 倒带（k：0～1）：olleH 吸回点里，再吐出 Hello，同时退格删掉代码、落回正中
  function rewind(k) {
    if (k >= 1) {
      draw(0);
      return;
    }
    const flipped = k < 0.46;
    const eat = [0, 1, 2, 3, 4].map(function (j) {
      return flipped ? easeIn((k - 0.04 * (4 - j)) / 0.28) : 1 - ease((k - 0.5 - 0.05 * j) / 0.28);
    });
    paint({
      beat: 0, hiccup: 0, swell: 0, rise: 0, shake: 0, place: 0, typed: 1 - clamp01(k / 0.65), flipped: flipped, eat: eat, clock: k, from: 3, to: 3, f: 0,
      charge: 0, lift: 1, sink: ease((k - 0.45) / 0.55)
    });
  }

  // 静止画面：还没开始播停在首帧，其余停在尾帧
  function rest() {
    const waiting = !(mqReduce && mqReduce.matches) &&
      !showcase.matches('.is-idle, .is-finished') &&
      !card.matches('.has-played, .is-seen');
    draw(waiting ? 0 : DURATION);
  }

  function refresh() {
    if (!frame) rest();
  }

  function tick() {
    const anim = clock.getAnimations().filter(function (a) { return a.animationName !== 'flip-arm'; })[0];
    if (!anim) {
      frame = 0;
      rest();
      return;
    }
    const passed = (anim.currentTime - anim.effect.getTiming().delay) / 1000;
    if (anim.animationName === 'flip-rewind') rewind(clamp01(passed));
    else draw(Math.max(0, Math.min(DURATION, passed)));
    frame = requestAnimationFrame(tick);
  }

  clock.addEventListener('animationstart', function () {
    cancelAnimationFrame(frame);
    tick();
  });
  const observer = new MutationObserver(refresh);
  observer.observe(card, { attributes: true, attributeFilter: ['class'] });
  observer.observe(showcase, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', refresh);
  if (document.fonts) document.fonts.ready.then(refresh); // 字宽随字体加载而变
  rest();
})();

/* ---------- 美的维度卡片：正俯视，一个进度决定灯的偏转、镜头和五个词，停稳后闪光灯一闪进入亮场（时间取自 .light-clock） ---------- */
(function () {
  'use strict';

  const art = document.querySelector('[data-art="light"]');
  if (!art || !art.getAnimations) return;

  const clock = art.querySelector('.light-clock');
  const canvas = art.querySelector('.light__canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  art.classList.add('is-live');

  const card = art.closest('.showcase__card');
  // 闪光层盖在整张卡片上，标题也一起变白
  const flash = document.createElement('div');
  flash.className = 'light__flash';
  flash.setAttribute('aria-hidden', 'true');
  card.appendChild(flash);
  const showcase = art.closest('.showcase');
  const title = card.querySelector('.showcase__title');
  const mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  // 正放：扫光与镜头在 MOTION 秒走完；DAY_AT 起闪光灯瞬间全白，在白光下换成亮场，再慢慢淡出。
  // css/guide.css 里 light-clock 的时长（8.3 秒）要盖住整段闪光；本卡停留时间见 guide.html 的 data-stay
  const MOTION = 5.2;
  const CHARGE_AT = 4.4; // 扫光缓动到末段、看着快停住时蓄一下力：光斑略收紧、变亮
  const CHARGE_TIME = 0.34;
  const DAY_AT = 4.8;
  const FLASH_IN = 0.06; // 亮起（到这一刻全白）
  const BLOOM_LEAD = 0.14; // 起闪前光斑就开始扩散，与 FLASH_IN 合成一段连续的过渡
  const FLASH_HOLD = 0.5; // 全白停留（眼前一片白，什么都看不见）
  const FLASH_OUT = 2.8; // 视觉恢复
  // 倒带：像切换深色模式那样暗下来，同时推近回首帧，两者共用一个进度。
  // 时长和曲线同首页重播（js/home.js 的 REWIND_MS、rewindEase），末段长长地减速到停下
  const DUSK_TIME = 1;
  const CODE = 'print("Hello, World!")';
  const WORDS = ['Simplicity', 'Expressiveness', 'Abstraction', 'Consistency', 'Constraint'];
  // 代码影子的形态：at 是光的角度（度）；drop 灯偏到位时影子伸出多远（字号倍数）、tall 拉长、blur 虚化（字号倍数）、
  // block 化为色块、echo 等距重影、box 被边框截住（后三项 0～1）
  const PLAIN = { drop: 0.35, tall: 1, blur: 0.45, block: 0, echo: 0, box: 0 }; // 首帧与灯回正后
  const SHAPES = [
    { at: -45, drop: 0.35, tall: 1, blur: 0.45, block: 0, echo: 0, box: 0 },
    { at: 0, drop: 0.47, tall: 1, blur: 0.06, block: 0, echo: 0, box: 0 }, // 简洁：短而干净
    { at: 72, drop: 1.2, tall: 1.9, blur: 0.16, block: 0, echo: 0, box: 0 }, // 表达力：拉长
    { at: 144, drop: 1, tall: 1.3, blur: 0.12, block: 1, echo: 0, box: 0 }, // 抽象：色块
    { at: 216, drop: 0.6, tall: 1, blur: 0.06, block: 0, echo: 1, box: 0 }, // 一致性：重影
    { at: 288, drop: 1, tall: 1.7, blur: 0.1, block: 0, echo: 0, box: 1 } // 约束：截在框内
  ];
  // 代码按词法分段：[起始字符, 字符数]
  const TOKENS = [[0, 5], [5, 1], [6, 7], [14, 6], [20, 1]];
  // 英文衬线斜体：Mac 上是 Didot，其他系统依次回退到全站自带的衬线字体
  const WORD_FONT = 'Didot, "Bodoni 72", "Iowan Old Style", "LB Serif", serif';
  let frame = 0;

  function clamp01(v) { return Math.min(1, Math.max(0, v)); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function smooth(v) { const k = clamp01(v); return k * k * (3 - 2 * k); }
  function ease(x, x1, y1, x2, y2) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    function at(s, a, b) { return 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s; }
    let low = 0;
    let high = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (low + high) / 2;
      if (at(mid, x1, x2) < x) low = mid; else high = mid;
    }
    return at(low, y1, y2);
  }

  // 光单独算在一张小画布上再放大：边缘天然柔和，不会出现硬边
  const lamp = document.createElement('canvas');
  const lampCtx = lamp.getContext('2d');
  const CELL = 6; // 小画布一个像素对应的画面像素
  // 亮场地面的中心色与边缘色（叠颗粒后整体还会暗约 8 级）
  const LIT = [255, 254, 250];
  const RIM = [240, 235, 225];

  // 地面的细颗粒：让光落在有质感的表面上，而不是一块光滑色片
  const grit = document.createElement('canvas');
  grit.width = grit.height = 128;
  (function () {
    const g2 = grit.getContext('2d');
    const img = g2.createImageData(128, 128);
    let seed = 7;
    for (let p = 0; p < img.data.length; p += 4) {
      seed = (seed * 16807) % 2147483647;
      img.data[p] = img.data[p + 1] = img.data[p + 2] = 64 + seed % 128;
      img.data[p + 3] = 255;
    }
    g2.putImageData(img, 0, 0);
  })();

  // 有厚度的字：侧面一层层朝画面正中收（正俯视下的透视）；drop 是额外的下沉量，让正中的字也看得出厚
  // k：0 = 暗场里的米白字，1 = 亮场里的墨色字（侧面同时换成浅暖灰）
  function solid(text, x, y, cx, cy, q, drop, alpha, k) {
    const depth = 24; // 层距要小于一个设备像素，否则高分屏上能看出台阶
    for (let layer = depth; layer > 0; layer--) {
      const p = layer / depth;
      const s = 1 - q * p;
      ctx.save();
      ctx.translate(cx, cy + drop * p);
      ctx.scale(s, s);
      ctx.translate(-cx, -cy);
      ctx.globalAlpha = alpha * alpha * alpha; // 侧面层层叠加，取三次方，暗下去的词才真的浅
      ctx.fillStyle = 'rgb(' + Math.round(mix(mix(176, 78, p), mix(214, 180, p), k)) + ',' +
        Math.round(mix(mix(163, 66, p), mix(207, 170, p), k)) + ',' +
        Math.round(mix(mix(143, 54, p), mix(195, 155, p), k)) + ')';
      ctx.fillText(text, x, y);
      ctx.restore();
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgb(' + Math.round(mix(250, 20, k)) + ',' + Math.round(mix(249, 20, k)) + ',' + Math.round(mix(245, 19, k)) + ')';
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  }

  // 闪光后的视觉恢复：u 从 0 到 1。起初白色退得很慢，中段画面浮现，末尾放缓收住
  function glare(u) { return 1 - smooth(Math.pow(clamp01(u), 1.8)); }

  // 光转到 phi 时代码影子的形态；back（0～1）让它回到普通影子
  function shapeAt(phi, back) {
    let i = 0;
    while (i < SHAPES.length - 2 && phi > SHAPES[i + 1].at) i += 1;
    const a = SHAPES[i];
    const b = SHAPES[i + 1];
    const k = smooth((phi - a.at) / (b.at - a.at));
    const shape = {};
    Object.keys(PLAIN).forEach(function (key) {
      shape[key] = mix(mix(a[key], b[key], k), PLAIN[key], back);
    });
    return shape;
  }

  // 代码的影子：灯在哪一侧，影子就倒向反面；away 是影子方向乘以灯的偏离程度，为 0 时影子藏在字的正下方。
  // 本体画到画布外，只留下 shadow（Safari 不支持 ctx.filter）
  function codeShadow(shape, away, cx, cy, size, far, scale, ink) {
    const total = ctx.measureText(CODE).width;
    const unit = total / CODE.length;
    const strength = mix(0.85, 0.26, ink);
    // 一行字很宽，横向要多挪一些，方向才看得出来
    const offX = away.x * size * 1.3;
    const offY = away.y * size;
    const stretchX = 1.08 * (1 + (shape.tall - 1) * 0.2 * away.x * away.x);
    const stretchY = 1.08 * (1 + (shape.tall - 1) * away.y * away.y);
    // 在影子方向上 reach 处盖一层
    function stamp(reach, alpha) {
      ctx.save();
      ctx.translate(cx - far + offX * reach, cy + offY * reach);
      ctx.scale(stretchX, stretchY);
      if (shape.block < 0.999) {
        ctx.globalAlpha = alpha * (1 - shape.block);
        ctx.fillText(CODE, 0, 0);
      }
      if (shape.block > 0.001) {
        ctx.globalAlpha = alpha * shape.block;
        TOKENS.forEach(function (token) {
          ctx.fillRect(-total / 2 + token[0] * unit, -size * 0.4, token[1] * unit - unit * 0.3, size * 0.8);
        });
      }
      ctx.restore();
    }
    ctx.save();
    if (shape.box > 0.001) {
      // 裁剪范围从远处收拢到边框，影子伸向哪边都在框上截住
      const spare = size * 6 * (1 - shape.box);
      ctx.beginPath();
      ctx.rect(cx - total * 0.58 - spare, cy - size * 1.4 - spare, total * 1.16 + spare * 2, size * 2.8 + spare * 2);
      ctx.clip();
    }
    ctx.shadowColor = 'rgba(0,0,0,' + strength + ')';
    ctx.shadowBlur = size * shape.blur * scale;
    ctx.shadowOffsetX = far * scale;
    ctx.fillStyle = '#000';
    // 拉长：从字下面到影子末端连续铺几层淡影，朝任何方向都看得出长度
    const smear = clamp01((shape.tall - 1) / 0.9);
    if (smear > 0.001) {
      for (let j = 1; j <= 5; j++) stamp(shape.drop * j / 6, 0.3 * smear);
    }
    const copies = shape.echo > 0.001 ? 4 : 1;
    for (let n = copies - 1; n >= 0; n--) {
      const fade = n ? shape.echo * (1 - n * 0.22) : 1;
      stamp(shape.drop + n * 0.55 * shape.echo, fade);
    }
    ctx.restore();
    if (shape.box > 0.001) {
      ctx.save();
      ctx.strokeStyle = 'rgba(250,249,245,' + 0.5 * shape.box * (1 - ink) + ')';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - total * 0.58, cy - size * 1.4, total * 1.16, size * 2.8);
      ctx.restore();
    }
  }

  // 正俯视：镜头在代码正上方；灯从正上方偏出去绕一圈再回正，所有影子都按它的位置算。g 是唯一的进度，
  // 0 = 首帧（光与视线平行，只见圆光斑），1 = 灯回正（只照中间的代码，五个词留在暗处）
  // day 是明暗外观：0 = 暗场，1 = 亮场。它按时间单独给出，切换时画面保持静止
  // white 是闪光层中央的浓度：0 = 没有，1 = 全白；edge 是四周的浓度，恢复时比中央退得早
  // bloom（0～1）是全白之前的过渡：光斑一边向外扩一边变亮，走完正好是全白
  function draw(g, day, white, edge, bloom, charge = 0) {
    flash.style.opacity = white || 0;
    if (bloom > 0) {
      const w = card.clientWidth;
      const h = card.clientHeight;
      const spot = w < 600 ? w * 0.33 : h * 0.23; // 同首帧圆光斑半径
      const at = h * (w < 600 ? 0.59 : 0.55);
      // 终点让实心部分（渐变的前 55%）盖过最远的角
      const radius = mix(spot * 0.95, Math.hypot(w / 2, Math.max(at, h - at)) / 0.55, bloom);
      flash.style.opacity = bloom;
      flash.style.background = 'radial-gradient(circle ' + radius.toFixed(1) + 'px at 50% ' + at.toFixed(1) +
        'px, #fff 55%, rgba(255,252,244,0) 100%)';
    } else if (white) {
      const rim = 'rgba(255,255,255,' + clamp01(edge / white).toFixed(3) + ')';
      flash.style.background = 'radial-gradient(55% 50% at 50% 55%, #fff 25%, ' + rim + ' 100%)';
    }
    const W = card.clientWidth;
    const H = card.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = W * 1.4;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(H * dpr);
    }

    const narrow = W < 600;
    const cx = cw / 2;
    const cy = H * (narrow ? 0.59 : 0.55);
    // 五个词排在一个向卡片四周撑开的椭圆上
    const RX = W * (narrow ? 0.29 : 0.31);
    const RY = Math.min(W * 0.5, H * 0.33);
    const size = W * (narrow ? 0.046 : 0.027);
    const r0 = narrow ? W * 0.33 : H * 0.23; // 首帧圆光斑半径

    const tilt = smooth(g / 0.18) * (1 - smooth((g - 0.82) / 0.18)); // 灯偏离竖直的程度
    const ink = day; // 底色、字、侧面、影子、标题同一进度，没有谁先谁后
    const phi = -45 + 375 * g; // 从正上方起顺时针，单位为度
    const rad = phi * Math.PI / 180;
    const vx = RX * Math.sin(rad);
    const vy = -RY * Math.cos(rad);
    const reach = Math.hypot(vx, vy);
    const ux = vx / reach;
    const uy = vy / reach;
    const zoom = mix(1.25, 1, g);
    const started = smooth(g / 0.1);
    const near = mix(1.1, 1, g) / zoom; // 词的推近幅度比代码小，免得出框
    const back = smooth((g - 0.88) / 0.12); // 灯回正：词退回暗处，代码影子复原
    const spots = WORDS.map(function (word, i) {
      const at = i * 72;
      const arrive = smooth((phi - at + 50) / 55) * started;
      const left = Math.max(smooth((phi - at - 25) / 60), back); // 光转走了
      const lit = arrive * (1 - left); // 此刻被光照着的程度
      return {
        word: word,
        x: cx + RX * near * Math.sin(at * Math.PI / 180),
        y: cy - RY * near * Math.cos(at * Math.PI / 180),
        lit: lit,
        // 看得见的程度：扫过后只留约 12% 的痕迹，天亮时五个词一起清楚
        seen: mix(arrive * mix(1, 0.12, left), 1, day)
      };
    });

    // 一、光场
    const lw = Math.ceil(cw / CELL);
    const lh = Math.ceil(H / CELL);
    if (lamp.width !== lw || lamp.height !== lh) {
      lamp.width = lw;
      lamp.height = lh;
    }
    const image = lampCtx.createImageData(lw, lh);
    const data = image.data;
    // 只有一盏灯，地上也只有一片光：偏转时整片光变散、缓缓挪过去，只带来轻微的明暗变化
    const spread = tilt; // 0 = 边缘清楚的圆光斑，1 = 很散的光
    const rad2 = mix(r0, RY * 1.55, spread) * (1 - 0.05 * charge); // 光斑半径，蓄力时收紧
    const wide = mix(1, RY / RX, spread); // 散开时横向更宽
    const ox = ux * reach * 0.3 * tilt;
    const oy = uy * reach * 0.3 * tilt;
    const inner = mix(0.83, 0.15, spread);
    const feather = mix(0.34, 1.35, spread);
    const power = mix(0.46, 0.52, spread) + 0.07 * charge; // 扫光时地面够亮，影子才看得出；蓄力时更亮
    const glow = Math.pow(W * 0.065, 2);
    let n = 0;
    for (let j = 0; j < lh; j++) {
      const dy = (j * CELL + CELL / 2 - cy) / zoom;
      for (let i = 0; i < lw; i++, n += 4) {
        const dx = (i * CELL + CELL / 2 - cx) / zoom;
        const e = Math.hypot((dx - ox) * wide, dy - oy) / rad2;
        let dark = 1 - power * (1 - smooth((e - inner) / feather));
        for (let k = 0; k < spots.length; k++) {
          const s = spots[k];
          if (s.lit <= 0.001) continue;
          const ax = dx + cx - s.x;
          const ay = dy + cy - s.y;
          dark *= 1 - 0.25 * s.lit * Math.exp(-(ax * ax / 4 + ay * ay) / (glow * 2));
        }
        const light = 1 - dark;
        // 亮场：同一块地面开了灯，代码附近最亮，向四周缓缓过渡到稍深的纸色
        const fall = smooth((Math.hypot((i * CELL + CELL / 2 - cx) / (W * 0.62), (j * CELL + CELL / 2 - cy) / (H * 0.7)) - 0.15) / 0.85);
        const grain = ((i * 73 + j * 151) % 17) / 17 - 0.5; // 打散色阶
        data[n] = mix(20 + 232 * light, mix(LIT[0], RIM[0], fall), day) + grain;
        data[n + 1] = mix(20 + 218 * Math.pow(light, 1.1), mix(LIT[1], RIM[1], fall), day) + grain;
        data[n + 2] = mix(19 + 200 * Math.pow(light, 1.22), mix(LIT[2], RIM[2], fall), day) + grain;
        data[n + 3] = 255;
      }
    }
    lampCtx.putImageData(image, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(lamp, 0, 0, lw * CELL, lh * CELL);
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = ctx.createPattern(grit, 'repeat');
    ctx.globalAlpha = 0.14 * (1 - day);
    ctx.fillRect(0, 0, cw, H);
    // 浅底上叠加模式几乎看不出颗粒，亮场改用正片叠底，保留同一块地面的质感
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.065 * day;
    ctx.fillRect(0, 0, cw, H);
    ctx.restore();

    // 二、代码与五个维度
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);

    const family = window.getComputedStyle(art).getPropertyValue('--font-code') || 'monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = size + 'px ' + family;

    const far = cw * 3;
    const away = { x: -Math.sin(rad) * tilt, y: Math.cos(rad) * tilt };
    codeShadow(shapeAt(phi, back), away, cx, cy, size, far, zoom * dpr, ink);

    solid(CODE, cx, cy, cx, cy, 0.04, size * 0.2, 1, ink);

    // 五个维度：排在暗处，光到了才显出来，光转走又暗下去
    const wordSize = Math.max(narrow ? 15 : 18, W * (narrow ? 0.045 : 0.043)) * near;
    ctx.font = 'italic ' + wordSize + 'px ' + WORD_FONT;
    // 灯在画面上的投影位置
    const lampX = cx + RX * near * Math.sin(rad) * tilt;
    const lampY = cy - RY * near * Math.cos(rad) * tilt;
    spots.forEach(function (s) {
      if (s.seen <= 0.001) return;
      // 词的影子背着灯落：正被照着的短，离灯远的长
      const nx = (s.x - lampX) / RX;
      const ny = (s.y - lampY) / RY;
      const reachWord = wordSize * 0.6 * Math.min(1, 1.3 / (Math.hypot(nx, ny) || 1)); // 远处的影子长度封顶
      const dx = nx * reachWord;
      const dy = ny * reachWord;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,' + mix(0.8, 0.28, ink) * s.seen + ')';
      ctx.shadowBlur = wordSize * mix(0.2, 0.14, ink) * zoom * dpr;
      ctx.shadowOffsetX = far * zoom * dpr;
      ctx.fillStyle = '#000';
      ctx.fillText(s.word, s.x + dx - far, s.y + dy);
      ctx.restore();
      solid(s.word, s.x, s.y, cx, cy, 0.042, 0, s.seen, ink);
    });
    ctx.restore();

    // 标题是网页文字，颜色由样式表按 --lit 在两套配色间过渡
    title.style.setProperty('--lit', ink.toFixed(3));
    // 卡片底色一起过渡，免得尾帧圆角边缘漏出深色细边
    card.style.backgroundColor = 'rgb(' + Math.round(mix(20, RIM[0] - 8, day)) + ',' + Math.round(mix(20, RIM[1] - 8, day)) + ',' + Math.round(mix(19, RIM[2] - 8, day)) + ')';
  }

  // 倒带：只在开始时画两张图（亮的尾帧盖在暗的首帧上面），之后只改透明度和缩放，交给合成层，不逐帧重画。
  // 两层的缩放始终相差 1.25 倍，代码位置重合，不会出现重影
  const last = document.createElement('canvas');
  last.className = 'light__canvas light__last';
  last.setAttribute('aria-hidden', 'true');
  canvas.after(last);
  let swap = null;

  function startSwap() {
    draw(1, 1);
    last.width = canvas.width;
    last.height = canvas.height;
    if (last.width && last.height) last.getContext('2d').drawImage(canvas, 0, 0);
    draw(0, 0);
    const origin = '50% ' + (card.clientWidth < 600 ? 59 : 55) + '%'; // 与 draw 里的代码中心一致
    last.style.transformOrigin = canvas.style.transformOrigin = origin;
    const timing = { duration: DUSK_TIME * 1000, easing: 'cubic-bezier(0.6, 0, 0.15, 1)', fill: 'forwards' };
    swap = [
      last.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.25)' }], timing),
      canvas.animate([{ transform: 'scale(0.8)' }, { transform: 'scale(1)' }], timing)
    ];
  }

  function endSwap() {
    if (!swap) return;
    swap.forEach(function (a) { a.cancel(); });
    swap = null;
  }

  // 静止画面：与语言版图卡同一套判断，还没开始播停在首帧，其余停在尾帧
  function rest() {
    endSwap();
    const waiting = !(mqReduce && mqReduce.matches) &&
      !showcase.matches('.is-idle, .is-finished') &&
      !card.matches('.has-played, .is-seen');
    const end = waiting ? 0 : 1;
    draw(end, end);
  }

  function refresh() {
    if (!frame) rest();
  }

  function tick() {
    const anim = clock.getAnimations().filter(function (a) { return a.animationName !== 'light-arm'; })[0];
    if (!anim) {
      frame = 0;
      rest();
      return;
    }
    const passed = (anim.currentTime - anim.effect.getTiming().delay) / 1000;
    if (anim.animationName === 'light-rewind') {
      if (!swap) startSwap();
      // 标题是网页文字，单独跟着同一条曲线换色
      title.style.setProperty('--lit', (1 - ease(passed / DUSK_TIME, 0.6, 0, 0.15, 1)).toFixed(3));
    } else {
      endSwap();
      // 缓起长收，中段不过快
      const since = passed - DAY_AT;
      const rising = since < FLASH_IN;
      // 先慢后猛，像闪光弹炸开：前半段只隐隐发亮，最后一瞬冲到全白
      const bloom = rising ? ease((since + BLOOM_LEAD) / (BLOOM_LEAD + FLASH_IN), 0.75, 0, 0.95, 0.35) : 0;
      const charge = smooth((passed - CHARGE_AT) / CHARGE_TIME);
      const u = (since - FLASH_IN - FLASH_HOLD) / FLASH_OUT;
      const white = rising ? 0 : glare(u);
      const edge = rising ? white : glare(u * 1.2); // 直视处的残影消得最晚
      draw(ease(passed / MOTION, 0.42, 0, 0.25, 1), rising ? 0 : 1, white, edge, bloom, charge);
    }
    frame = requestAnimationFrame(tick);
  }

  clock.addEventListener('animationstart', function () {
    cancelAnimationFrame(frame);
    tick();
  });
  const observer = new MutationObserver(refresh);
  observer.observe(card, { attributes: true, attributeFilter: ['class'] });
  observer.observe(showcase, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', refresh);
  if (document.fonts) document.fonts.ready.then(refresh);
  rest();
})();

/* ---------- 图标行两侧的小箭头：那一侧还有入口时才显示，点一下翻过一屏 ---------- */
(function () {
  'use strict';

  const nav = document.querySelector('.guide-nav');
  if (!nav) return;

  const row = nav.querySelector('.guide-row');
  const prev = nav.querySelector('.guide-arrow--prev');
  const next = nav.querySelector('.guide-arrow--next');
  const last = row.lastElementChild;

  function update() {
    prev.hidden = row.scrollLeft <= 1;
    next.hidden = last.getBoundingClientRect().right <= nav.getBoundingClientRect().right + 1;
  }

  function page(direction) {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // 减去两侧箭头占掉的宽度，避免翻页后有入口正好落在箭头下面被跳过
    const distance = Math.max(row.clientWidth - 2 * (next.offsetWidth || prev.offsetWidth) - last.offsetWidth, last.offsetWidth);
    row.scrollBy({ left: direction * distance, behavior: smooth ? 'smooth' : 'auto' });
  }

  prev.addEventListener('click', function () { page(-1); });
  next.addEventListener('click', function () { page(1); });
  row.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
