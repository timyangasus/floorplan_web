/* 開場動畫（移植自 RD home-t22）：從首頁進站時播放，結束後接到首頁兩個大按鈕 */
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const h = location.hash;
  if (reduce || (h && h !== '#home')) return;
  const HTML = "<div id=\"pre\" role=\"dialog\" aria-label=\"ASUS Signal Plan 開場動畫\"><div class=\"t22-grid\" aria-hidden=\"true\"></div><div class=\"t22-bg\" aria-hidden=\"true\"></div><div class=\"pre-c\"><div class=\"pre-stage\"><div class=\"pre-sh\"></div><svg class=\"pre-plan t22\" viewBox=\"0 0 180 180\" aria-hidden=\"true\"><defs><linearGradient id=\"t22g\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#DCEBFF\"/><stop offset=\"1\" stop-color=\"#6FAFFF\"/></linearGradient></defs><rect class=\"t22-tile\" x=\"0\" y=\"0\" width=\"180\" height=\"180\" rx=\"34.5\" fill=\"#DCEBFF\"/><defs><clipPath id=\"t22in\"><rect x=\"41.2836\" y=\"0\" width=\"200\" height=\"140.5970\"/></clipPath><clipPath id=\"t22out\"><path clip-rule=\"evenodd\" d=\"M0 0H200V200H0Z M41.2836 0H200V140.5970H41.2836Z\"/></clipPath></defs><g transform=\"translate(13.5 13.5) scale(.85)\"><path class=\"t22-line\" pathLength=\"1\" d=\"M51.9552 129.9254V68.7019L93.6717 42.1966L135.3881 68.7019V129.9254Z\"/><path class=\"t22-house\" fill-rule=\"evenodd\" d=\"M93.6717 30.0000L146.0597 62.9851V140.5970H41.2836V62.9851Z M93.6717 54.3932L124.7165 74.4187V119.2538H62.6269V74.4187Z\"/><g clip-path=\"url(#t22in)\"><circle class=\"t22-c c3 in\" cx=\"45.1636\" cy=\"134.7770\" r=\"45\"/><circle class=\"t22-c c2 in\" cx=\"45.1636\" cy=\"134.7770\" r=\"25\"/><circle class=\"t22-c c1 in\" cx=\"45.1636\" cy=\"134.7770\" r=\"13\"/></g><g clip-path=\"url(#t22out)\"><circle class=\"t22-c c2 out\" cx=\"45.1636\" cy=\"134.7770\" r=\"25\"/><circle class=\"t22-c c1 out\" cx=\"45.1636\" cy=\"134.7770\" r=\"13\"/></g></g></svg></div><div class=\"pre-mark\" aria-hidden=\"true\"><span class=\"w1\"></span><span class=\"w2\"></span><i class=\"ul\"></i></div><div class=\"pre-flow tlx\"><svg class=\"tlx-svg\" viewBox=\"0 0 720 230\" aria-hidden=\"true\"><path class=\"base\" d=\"M250 50C345 50 335 110 430 110\"/><path class=\"base\" d=\"M250 170C345 170 335 110 430 110\"/><path class=\"base\" d=\"M430 110H640\"/><path class=\"fill br\" pathLength=\"1\" d=\"M250 50C345 50 335 110 430 110\"/><path class=\"fill br\" pathLength=\"1\" d=\"M250 170C345 170 335 110 430 110\"/><path class=\"fill mn\" pathLength=\"1\" d=\"M430 110H640\"/></svg> <b class=\"tlx-hd br\" style=\"offset-path:path('M250 50C345 50 335 110 430 110');margin:-3.5px 0 0 -3.5px\"></b><b class=\"tlx-hd br\" style=\"offset-path:path('M250 170C345 170 335 110 430 110');margin:-3.5px 0 0 -3.5px\"></b><b class=\"tlx-hd mn\" style=\"offset-path:path('M430 110H640');margin:-3.5px 0 0 -3.5px\"></b><div class=\"tl-s en\" data-k=\"up\" style=\"top:50px;--d:.45s\" data-d=\".45s\"><span class=\"tl-ill\"><svg viewBox=\"0 0 64 44\" aria-hidden=\"true\"><path d=\"M14 30v8h36v-8\"/><g class=\"up-sh\"><path class=\"sf\" d=\"M22 4h15l5 5v25H22z\"/><path d=\"M37 4v5h5\"/><path d=\"M26 14h12M26 14v14h12V14M32 14v7h6\"/></g></svg></span><span class=\"tx\"><span class=\"tl-k\">01</span><span class=\"tl-t\">上傳平面圖</span><span class=\"tl-c\">拍照、圖檔或 PDF 皆可</span></span><span class=\"tl-n\"></span></div><div class=\"tl-s en\" data-k=\"bk\" style=\"top:170px;--d:.45s\" data-d=\".45s\"><span class=\"tl-ill\"><svg viewBox=\"0 0 64 44\" aria-hidden=\"true\"><rect class=\"bk bk1 tint\" x=\"12\" y=\"6\" width=\"22\" height=\"15\" rx=\"1\" style=\"--j:0\"/><rect class=\"bk bk1\" x=\"12\" y=\"6\" width=\"22\" height=\"15\" rx=\"1\" style=\"--j:0\"/><rect class=\"bk bk2\" x=\"36\" y=\"6\" width=\"16\" height=\"15\" rx=\"1\" style=\"--j:1\"/><rect class=\"bk bk3 tint\" x=\"12\" y=\"23\" width=\"40\" height=\"15\" rx=\"1\" style=\"--j:2\"/><rect class=\"bk bk3\" x=\"12\" y=\"23\" width=\"40\" height=\"15\" rx=\"1\" style=\"--j:2\"/></svg></span><span class=\"tx\"><span class=\"tl-k\">01</span><span class=\"tl-t\">積木拼出格局</span><span class=\"tl-c\">沒有平面圖，拖曳房間拼出來</span></span><span class=\"tl-n\"></span></div><div class=\"tl-s ch\" data-k=\"w3\" style=\"left:430px;top:110px;--d:1.3s\" data-d=\"1.3s\"><span class=\"tl-n\"></span><span class=\"tl-ill\"><svg viewBox=\"0 0 64 44\" aria-hidden=\"true\"><path class=\"tint\" d=\"M32 42 56 31 32 20 8 31z\"/><path d=\"M32 42 56 31 32 20 8 31z\" stroke-dasharray=\"2 2.5\" opacity=\".5\"/><path class=\"w3v\" d=\"M8 31V19M32 42V30M56 31V19\"/><path class=\"w3t sf\" d=\"M32 30 56 19 32 8 8 19z\"/><path class=\"w3t\" d=\"M20 13.5 44 24.5\" opacity=\".6\"/></svg></span><span class=\"tx\"><span class=\"tl-k\">02</span><span class=\"tl-t\">牆體長成 3D</span><span class=\"tl-c\">2D 牆線自動立體化</span></span></div><div class=\"tl-s ch\" data-k=\"wf\" style=\"left:640px;top:110px;--d:2.25s\" data-d=\"2.25s\"><span class=\"tl-n\"></span><span class=\"tl-ill\"><svg viewBox=\"0 0 64 44\" aria-hidden=\"true\"><circle class=\"wf-g\" cx=\"32\" cy=\"34\" r=\"9\"/><path class=\"wf-a\" pathLength=\"1\" d=\"M25.5 27.5a9 9 0 0 1 13 0\" style=\"--j:0\"/><path class=\"wf-a\" pathLength=\"1\" d=\"M20.5 22.5a16 16 0 0 1 23 0\" style=\"--j:1\"/><path class=\"wf-a\" pathLength=\"1\" d=\"M15.5 17.5a23 23 0 0 1 33 0\" style=\"--j:2\"/><circle class=\"wf-r\" cx=\"32\" cy=\"34\" r=\"3\"/></svg></span><span class=\"tx\"><span class=\"tl-k\">03</span><span class=\"tl-t\">擺放看訊號</span><span class=\"tl-c\">放上路由器，即時看覆蓋</span></span></div></div><button type=\"button\" class=\"pre-go\"><span class=\"pg-t\">開始規劃</span><span class=\"pg-a\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 12h14M13 6l6 6-6 6\"/></svg></span></button></div><button type=\"button\" class=\"pre-skip\">略過</button> <span class=\"pre-wh\"><b></b><span>滾動可快轉／倒轉</span></span></div>";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fit = () => document.documentElement.style.setProperty('--s', Math.min(innerWidth / 1128, innerHeight / 635));
  function start() {
    document.body.insertAdjacentHTML('beforeend', HTML);
    const A = $('#pre'), ALL = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'];
    fit(); addEventListener('resize', fit);
    const chars = (t, o) => [...t].map((c, i) => `<span class="ch" style="--i:${i + o}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
    $('.w1', A).innerHTML = chars('ASUS', 0); $('.w2', A).innerHTML = chars('Signal Plan', 4);
    // 首頁先藏起來，等開場結束再依序浮現
    let home = null;
    const holdHome = () => {
      home = $('.home2'); if (!home) return;
      const items = [...$$('.home2-left > *', home).flatMap(x => x.classList.contains('routes') ? [...x.children] : [x]), $('.home2-demo', home)].filter(Boolean);
      items.forEach((x, i) => { x.classList.add('r'); x.style.setProperty('--i', i); });
      home.classList.add('fpw-hold');
    };
    holdHome();
    const keep = new MutationObserver(() => { if (!done && (!home || !home.isConnected || !home.classList.contains('fpw-hold'))) holdHome(); });
    keep.observe(document.body, { childList: true, subtree: true });
    const reveal = delay => setTimeout(() => {
      if (!home || !home.isConnected || !home.classList.contains('fpw-hold')) holdHome();
      if (!home) return;
      const h0 = home; void h0.offsetWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => h0.classList.add('in')));
      setTimeout(() => { h0.classList.remove('fpw-hold', 'in'); $$('.r', h0).forEach(x => x.classList.remove('r')); }, 1700);
    }, delay);
    let done = false;
    (async () => {
      for (const [ms, c] of [[150, 'p1'], [750, 'p5'], [400, 'p6'], [600, 'p8']]) {
        await wait(ms); if (done) return;
        A.classList.add(c); if (c === 'p6') A.classList.remove('p5');
      }
    })();
    const finish = async skip => {
      if (done) return; done = true;
      // 離場：不再跳完所有段落、也不用圓形收合；整層淡出並輕微放大模糊，首頁同時往上浮現
      keep.disconnect(); holdHome(); A.classList.add('leave'); reveal(skip ? 200 : 380);
      setTimeout(() => { A.parentNode && A.parentNode.removeChild(A); removeEventListener('resize', fit); }, 800);
    };
    $('.pre-go', A).onclick = () => finish(false);
    $('.pre-skip', A).onclick = () => finish(true);
    addEventListener('keydown', function k(e) {
      if (done) return removeEventListener('keydown', k);
      if (e.key === 'Enter') finish(false); else if (e.key === 'Escape') finish(true);
    });
    addEventListener('wheel', e => {
      if (done) return; const now = performance.now(); if (now - (A._wt || 0) < 240) return; A._wt = now;
      if (e.deltaY > 0) { const c = ALL.find(x => !A.classList.contains(x)); if (c) { A.classList.add(c); if (c === 'p6') A.classList.remove('p5'); } }
      else { const on = ALL.filter(x => A.classList.contains(x)), c = on[on.length - 1]; if (c && c !== 'p1') { A.classList.remove(c); if (c === 'p6') A.classList.add('p5'); } }
    }, { passive: true });
    A.addEventListener('pointerdown', e => {
      const t = e.target.closest('.pre-go'); if (!t) return;
      const r = t.getBoundingClientRect(), d = 2.2 * Math.max(r.width, r.height), s = document.createElement('span');
      s.className = 'rip'; Object.assign(s.style, { width: d + 'px', height: d + 'px', left: e.clientX - r.left - d / 2 + 'px', top: e.clientY - r.top - d / 2 + 'px' });
      t.appendChild(s); setTimeout(() => s.parentNode && s.parentNode.removeChild(s), 700);
    }, true);
    // 流程圖（p7）每 9 秒重播；滑過單一步驟重播該步驟
    const C = $('.pre-flow', A); let n = 0;
    const replay = () => {
      if (!done && A.classList.contains('p7')) {
        C.style.opacity = '.18';
        setTimeout(() => { $$('.tl-s', C).forEach(x => x.style.setProperty('--d', x.dataset.d)); C.classList.add('rs'); void C.offsetWidth; C.classList.toggle('rs', false); C.style.opacity = ''; n = setTimeout(replay, 9000); }, 480);
      } else n = 0;
    };
    new MutationObserver(() => { const on = A.classList.contains('p7'); if (on && !n) n = setTimeout(replay, 9000); if (!on && n) { clearTimeout(n); n = 0; } }).observe(A, { attributes: true, attributeFilter: ['class'] });
    $$('.tl-s', C).forEach(t => t.addEventListener('pointerenter', () => {
      if (!A.classList.contains('p7') || t._b) return; t._b = 1; setTimeout(() => { t._b = 0; }, 900);
      t.style.setProperty('--d', '0s'); const els = $$('.tl-ill *', t); els.forEach(x => { x.style.animation = 'none'; }); void t.offsetWidth; els.forEach(x => { x.style.animation = ''; });
    }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
