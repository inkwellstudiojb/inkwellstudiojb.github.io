// Studio Inkwell 官网访客统计（Umami）。每一页只引用这支；要换别家，改这里就好。
(() => {
  // 自己人不计：在每台装置的浏览器打开一次 inkwellstudio.my/?nocount=1（?nocount=0 恢复）
  const own = new URLSearchParams(location.search).get('nocount');
  try { if (own === '1') localStorage.setItem('umami.disabled', '1'); else if (own === '0') localStorage.removeItem('umami.disabled'); } catch (e) {}

  if (location.hostname === 'inkwellstudio.my') {   // 本机预览不计
    const s = document.createElement('script');
    s.defer = true; s.src = 'https://cloud.umami.is/script.js';
    s.dataset.websiteId = '9ac72fe4-f070-46c4-ba2a-9938cd31a1b4';
    document.head.append(s);
  }

  // 只送按钮名称，不送客人填写的内容
  const track = name => { try { window.umami?.track(name); } catch (e) {} };
  const seen = new Set(), once = name => { if (!seen.has(name)) { seen.add(name); track(name); } };
  const PLAN = { web1: 'A', web2: 'B', web3: 'C' };
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href], [data-ind], [data-pick]'); if (!a) return;
    const href = a.getAttribute('href') || '';
    if (href.startsWith('https://wa.me/')) track('WhatsApp');
    else if (href.startsWith('mailto:')) track('Email');
    else if (a.dataset.ind) once('报价-开始');
    else if (a.dataset.pick) track('报价-选方案' + (PLAN[a.dataset.pick] || ''));
  }, true);

  // 报价页：方案单出现 = 走完
  const ask = document.getElementById('ask');
  if (ask) new MutationObserver(() => { if (ask.querySelector('.receipt')) once('报价-完成'); }).observe(ask, { childList: true });
})();
