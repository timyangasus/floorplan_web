// 0_010 home demo block: isometric sample home with Wi-Fi coverage (drawing ported from the
// ASUS_Advisor_Grouped_History_Demo_v2.5 concept). It cycles through the selling points of the
// chosen start (需求分析與推薦 / 自行配置與模擬); illustration only, not a measurement.
(function () {
  const ROOMS = [{ name: '客廳', x: 12, y: 12, w: 208, h: 176, cx: 125 }, { name: '主臥室', x: 232, y: 12, w: 176, h: 125, cx: 320 }, { name: '書房', x: 232, y: 149, w: 176, h: 159, cx: 320 }, { name: '餐廚區', x: 12, y: 200, w: 208, h: 108, cx: 120 }];
  // Each start shows three selling points; each point has its own note, devices and range.
  const DEMOS = {
    rec: [
      { pill: '填寫需求', title: '你的需求，化成合適的配置', sub: '室內面積 · 樓層 · 6 種使用情境', nodes: [{ x: 190, y: 150 }], range: 105 },
      { pill: '查看推薦', title: '機種排行＋配置套組', sub: '依面積估算台數，主機＋Node 一次搭好', nodes: [{ x: 170, y: 160 }, { x: 330, y: 80 }], labels: ['GT-BE19000AI', 'BT8'], range: 115 },
      { pill: '模擬擺放', title: '換個位置，看看差別', sub: '拖曳設備，覆蓋圈依機種有效覆蓋換算', nodes: [{ x: 170, y: 160 }, { x: 330, y: 80 }], moves: [[{ x: 170, y: 160 }, { x: 330, y: 80 }], [{ x: 120, y: 230 }, { x: 320, y: 230 }], [{ x: 200, y: 100 }, { x: 340, y: 170 }]], range: 115 },
    ],
    plan: [
      { pill: '建立空間', title: '讓空間成為規劃的起點', sub: '預設格局 · 上傳圖檔 · 積木拼平面圖', nodes: [], range: 0 },
      { pill: '選擇設備', title: '挑選機種與台數', sub: '主路由器＋Mesh 節點，自由增減', nodes: [{ x: 312, y: 219 }], range: 120 },
      { pill: '模擬擺放', title: '移動設備，探索覆蓋變化', sub: '2D／3D 切換，一眼看出訊號死角', nodes: [{ x: 312, y: 219 }, { x: 110, y: 90 }], moves: [[{ x: 312, y: 219 }, { x: 110, y: 90 }], [{ x: 250, y: 120 }, { x: 90, y: 250 }], [{ x: 330, y: 70 }, { x: 130, y: 170 }]], range: 120 },
    ],
  };

  function mount(root) {
    const st = { mode: 'rec', step: 0, flat: false, move: 0, hover: false };
    root.innerHTML = `<div class="scene-top"><span class="scene-caption">MY CONNECTED HOME</span><div class="view-toggle" aria-label="住宅顯示方式"><button data-flat="0" class="selected">3D</button><button data-flat="1">2D</button></div></div>
      <div class="float-note" aria-live="polite"><b></b><span></span></div>
      <svg class="scene-svg" viewBox="0 0 740 610" role="img" aria-label="住宅與 Wi-Fi 覆蓋示意"></svg>
      <div class="scene-step" role="tablist" aria-label="功能特色"></div>
      <div class="scene-note"><span>覆蓋效果示意，非實際量測</span><div class="legend"><span>弱</span><span class="legend-bar"></span><span>強</span></div></div>`;
    const svg = root.querySelector('svg');
    const p = (x, y, z = 0) => (st.flat ? [112 + x * 1.2, 160 + y * 1.0 - z * .12] : [326 + (x - y) * .91, 194 + (x + y) * .40 - z * .85]);
    const pts = c => c.map(v => p(...v).join(',')).join(' ');
    const poly = (c, fill, stroke = 'none', sw = 1) => `<polygon points="${pts(c)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    const box = (x, y, w, d, h, top = '#fff', side = '#dce3ed', front = '#ecf0f6', z = 0) =>
      poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], front)
      + poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], side)
      + poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], top, '#c6d1e044', .7);
    const txt = (x, y, z, t) => { const q = p(x, y, z); return `<text x="${q[0]}" y="${q[1]}" fill="#7a8ca5" font-size="11" text-anchor="middle" font-family="inherit">${t}</text>`; };

    function house() {
      const W = st.flat ? 5 : 80, iw = st.flat ? 5 : 36, lw = st.flat ? 5 : 26;
      let s = box(-12, -12, 444, 344, 15, '#fafcff', '#d9e1ed', '#e7edf6', -15) + poly([[0, 0, 1], [420, 0, 1], [420, 320, 1], [0, 320, 1]], '#edf1f5');
      for (let x = 0; x < 420; x += 35) s += poly([[x, 0, 2], [x + .8, 0, 2], [x + .8, 320, 2], [x, 320, 2]], '#dfe5ed');
      for (let y = 0; y < 320; y += 40) s += poly([[0, y, 2], [420, y, 2], [420, y + .7, 2], [0, y + .7, 2]], '#e1e7ef');
      s += box(0, 0, 420, 8, W, '#fff', '#d3dce9', 'url(#hsWall)') + box(0, 8, 8, 312, W, '#fff', '#e1e8f1', '#eaf0f6');
      if (!st.flat) s += poly([[35, 9, 30], [170, 9, 30], [170, 9, 65], [35, 9, 65]], '#d9e8f4', '#c8d8e8') + poly([[39, 10, 33], [98, 10, 33], [98, 10, 61], [39, 10, 61]], '#eef7fc') + poly([[104, 10, 33], [166, 10, 33], [166, 10, 61], [104, 10, 61]], '#e9f3fa');
      // living room
      s += box(47, 75, 132, 100, 1, '#dce5ef', '#dce5ef', '#dce5ef') + box(29, 28, 145, 43, 20, '#acbbd0', '#91a5bd', '#a4b5ca') + box(29, 28, 145, 10, 38, '#c6d2e0', '#9eb0c6', '#bdcadc')
        + box(29, 38, 10, 33, 29, '#c6d2e0', '#a9bacf', '#b9c8db') + box(164, 38, 10, 33, 29, '#c6d2e0', '#9dacc1', '#b9c8db') + box(43, 41, 56, 26, 22, '#c6d2e1', '#a6b7ca', '#bac9da') + box(103, 41, 56, 26, 22, '#cbd6e4', '#a6b7ca', '#bac9da')
        + box(89, 105, 58, 35, 13, '#fafcff', '#d5dfeb', '#e0e7f0') + box(102, 110, 20, 13, 14, '#9fb6d4', '#9fb6d4', '#9fb6d4') + box(193, 66, 17, 91, 17, '#f9fcff', '#d0dae6', '#e5ebf3') + box(197, 75, 5, 70, 49, '#34435a', '#34435a', '#43556e');
      // bedroom
      s += box(260, 25, 112, 98, 13, '#c9d6e3', '#b3c3d4', '#b8cada') + box(260, 25, 112, 8, 31, '#bccbdb', '#aebed0', '#b6c8db') + box(264, 40, 104, 78, 22, '#f6f9fd', '#d1dce9', '#e4ebf4')
        + box(268, 43, 43, 22, 27, '#fff', '#d3dfec', '#edf3fa') + box(320, 43, 43, 22, 27, '#fff', '#d3dfec', '#edf3fa') + box(264, 81, 104, 37, 24, '#b1cad5', '#98b6c5', '#a4becd');
      // study
      s += box(288, 181, 98, 43, 28, '#dae4f0', '#b5c4d7', '#c9d6e5') + box(322, 183, 44, 6, 53, '#344d6a', '#344d6a', '#4f6d8f') + box(321, 202, 32, 11, 30, '#a1b8d2', '#a1b8d2', '#a1b8d2')
        + box(321, 237, 35, 30, 17, '#94a8c3', '#7e96b7', '#91a9c6') + box(321, 262, 35, 6, 39, '#9bafc9', '#7c94b2', '#8da5c2');
      // dining
      s += box(20, 242, 25, 59, 31, '#e1e8f1', '#b9c8da', '#c9d5e4') + box(51, 242, 112, 40, 28, '#f6f9fc', '#d0dce9', '#dce5ef');
      [[64, 225], [120, 225], [64, 287], [120, 287]].forEach(([x, y]) => (s += box(x, y, 27, 13, 17, '#aec0d4', '#9aadc4', '#a8bbd0')));
      // interior walls
      s += box(220, 8, 8, 80, iw) + box(220, 117, 8, 95, iw) + box(220, 250, 8, 70, iw) + box(228, 138, 120, 8, iw) + box(380, 138, 40, 8, iw) + box(8, 192, 85, 8, lw) + box(150, 192, 70, 8, lw);
      const pl = p(390, 290, 30);
      s += box(379, 280, 19, 20, 20, '#eef3f7', '#c2cfdd', '#dce5ed') + `<ellipse cx="${pl[0]}" cy="${pl[1] - 10}" rx="15" ry="22" fill="#86ac9d"/><ellipse cx="${pl[0] - 9}" cy="${pl[1] - 5}" rx="10" ry="15" fill="#a4c4b5"/>`;
      return s;
    }

    function draw() {
      const d = DEMOS[st.mode][st.step], nodes = d.moves ? d.moves[st.move % d.moves.length] : d.nodes;
      let s = `<defs><filter id="hsShadow" x="-50%" y="-50%" width="200%" height="220%"><feGaussianBlur stdDeviation="16"/></filter>
        <radialGradient id="hsCloud"><stop offset="0" stop-color="#38bc97" stop-opacity=".4"/><stop offset=".38" stop-color="#63c9a7" stop-opacity=".3"/><stop offset=".68" stop-color="#dfd378" stop-opacity=".21"/><stop offset=".87" stop-color="#e9ad78" stop-opacity=".13"/><stop offset="1" stop-color="#e9ad78" stop-opacity="0"/></radialGradient>
        <linearGradient id="hsWall" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#e8eef7"/></linearGradient>
        <clipPath id="hsFloor">${poly([[0, 0, 1], [420, 0, 1], [420, 320, 1], [0, 320, 1]], '#fff')}</clipPath></defs>`;
      s += `<ellipse cx="370" cy="${st.flat ? 495 : 497}" rx="235" ry="31" fill="#7187a6" opacity=".16" filter="url(#hsShadow)"/>` + house();
      const r = d.range * 1.25;
      nodes.forEach(n => {
        const c = p(n.x, n.y, 5), rx = r * 1.5, ry = st.flat ? r : r * .58;
        s += `<g clip-path="url(#hsFloor)"><ellipse cx="${c[0]}" cy="${c[1]}" rx="${rx}" ry="${ry}" fill="url(#hsCloud)"/></g>`;
        if (!st.flat) s += `<ellipse cx="${c[0]}" cy="${c[1] - 32}" rx="${rx * .83}" ry="${ry * 1.26}" fill="url(#hsCloud)" opacity=".55"/>`;
      });
      ROOMS.forEach(rm => (s += txt(rm.cx, rm.y + rm.h - 9, 3, rm.name)));
      nodes.forEach((n, i) => {
        const c = p(n.x, n.y, 3), top = p(n.x, n.y, 39), lbl = (d.labels && d.labels[i]) || (i === 0 ? 'Router' : 'Mesh ' + i), w = Math.max(56, lbl.length * 7 + 14);
        s += `<g class="hs-node"><ellipse cx="${c[0]}" cy="${c[1]}" rx="26" ry="${st.flat ? 22 : 12}" fill="#2459ed0c" stroke="#a4bff2" stroke-width="1.3"/>`
          + box(n.x - 10, n.y - 10, 20, 20, 31, '#fff', '#c4d3e8', '#f5f9ff', 3)
          + `<circle cx="${c[0] - 3}" cy="${c[1] - 10}" r="2" fill="#3974fa"/><rect x="${top[0] - w / 2}" y="${top[1] - 23}" width="${w}" height="19" rx="5" fill="white" stroke="#dce5f2"/><text x="${top[0]}" y="${top[1] - 10}" font-size="10" fill="#46618c" text-anchor="middle">${lbl}</text></g>`;
      });
      svg.innerHTML = s;
      root.querySelector('.float-note b').textContent = d.title;
      root.querySelector('.float-note span').textContent = d.sub;
      root.querySelector('.scene-step').innerHTML = DEMOS[st.mode].map((x, i) => `<button class="pill${i === st.step ? ' on' : ''}" role="tab" aria-selected="${i === st.step}" data-step="${i}">${x.pill}</button>`).join('');
    }

    // Selling points advance on their own; the 模擬擺放 point also moves the devices around.
    let timer = null;
    const tick = () => {
      if (st.hover || !document.body.contains(root)) return;
      const d = DEMOS[st.mode][st.step];
      if (d.moves && st.move < d.moves.length - 1) st.move++;
      else { st.step = (st.step + 1) % DEMOS[st.mode].length; st.move = 0; }
      draw();
    };
    const restart = () => { clearInterval(timer); timer = setInterval(() => { if (!document.body.contains(root)) return clearInterval(timer); tick(); }, 2600); };
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-step]'), f = e.target.closest('[data-flat]');
      if (b) { st.step = +b.dataset.step; st.move = 0; draw(); restart(); }
      if (f) { st.flat = f.dataset.flat === '1'; root.querySelectorAll('[data-flat]').forEach(x => x.classList.toggle('selected', x === f)); draw(); }
    });
    root.addEventListener('mouseenter', () => (st.hover = true));
    root.addEventListener('mouseleave', () => (st.hover = false));
    draw(); restart();
    return { setMode(m) { if (m === st.mode || !DEMOS[m]) return; st.mode = m; st.step = 0; st.move = 0; draw(); restart(); } };
  }
  window.FPWHomeScene = { mount };
})();
