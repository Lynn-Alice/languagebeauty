/* =========================================================
   代码卡片右上角的复制按钮（通用：页面里有 .code-card 就会自动加上）

   - 平时是一个"复制"图标，指针放上去显示"复制"
   - 点击后把代码复制到剪贴板，图标变成打勾（带绘制动画），约 1.8 秒后恢复
   - 按钮由脚本生成：没有 JS 时代码卡片照常显示，只是没有按钮
   ========================================================= */
(() => {
  'use strict';

  const RESET_MS = 1800; // 打勾提示停留多久

  // 图标：两个叠在一起的方块（复制），以及一个对勾（成功）。
  // 对勾的 pathLength 设为 1，CSS 里用 stroke-dashoffset 就能做出"一笔画出来"的动画
  const ICON = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect class="ic-copy" x="9" y="9" width="11" height="11" rx="2.5"></rect>
      <path class="ic-copy" d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"></path>
      <path class="ic-check" d="M5.5 12.8l4.4 4.4L18.8 7.6" pathLength="1"></path>
    </svg>`;

  // 复制到剪贴板：优先用现代接口，不行（比如 file:// 打开、旧浏览器）再用兜底方案
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (err) {
        // 被拒绝时继续走兜底方案
      }
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    area.remove();
    return ok;
  }

  document.querySelectorAll('.code-card__bar').forEach((bar) => {
    const card = bar.closest('.code-card');
    const code = card && card.querySelector('pre');
    if (!code) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.setAttribute('aria-label', '复制代码');
    btn.dataset.tip = '复制';
    btn.innerHTML = ICON;

    // 给读屏软件的提示（看不见）
    const status = document.createElement('span');
    status.className = 'sr-only';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    bar.append(btn, status);

    let timer = 0;
    btn.addEventListener('click', async () => {
      const ok = await copyText(code.textContent);
      clearTimeout(timer);

      btn.classList.toggle('is-copied', ok);
      btn.classList.toggle('is-failed', !ok);
      btn.dataset.tip = ok ? '已复制' : '复制失败';
      status.textContent = ok ? '已复制到剪贴板' : '复制失败';

      timer = setTimeout(() => {
        btn.classList.remove('is-copied', 'is-failed');
        btn.dataset.tip = '复制';
        status.textContent = '';
      }, RESET_MS);
    });
  });
})();
