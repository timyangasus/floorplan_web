// 0_010 home demo block: an auto-playing feature preview (not an editor). An isometric sample home
// (drawing ported from the ASUS_Advisor_Grouped_History_Demo_v2.5 concept) plus a mock UI card per
// step; a fake cursor drags the devices so it reads as a recording. Illustration only.
(function () {
  const ROOMS = [{ name: '客廳', y: 12, h: 176, cx: 125 }, { name: '主臥室', y: 12, h: 125, cx: 320 }, { name: '書房', y: 149, h: 159, cx: 320 }, { name: '餐廚區', y: 200, h: 108, cx: 120 }];
  // Floor plans by total area (坪). Index 0 = the original drawing (2房1廳). Others are drawn in their own
  // W×D units and shrunk by K so every plan fills the same footprint on screen (more area → more rooms).
  // kind: living / dining / open (餐廚, open to the living room) / kitchen / bed / study.
  const LAYOUTS = [
    { name: '2房1廳', max: 25 },
    { name: '3房1廳', max: 35, W: 470, D: 358, rooms: [
      ['客廳', 'living', 0, 0, 240, 200], ['餐廚區', 'open', 0, 200, 240, 158],
      ['主臥室', 'bed', 240, 0, 230, 140], ['次臥', 'bed', 240, 140, 230, 118], ['書房', 'study', 240, 258, 230, 100]] },
    { name: '3房2廳', max: 45, W: 525, D: 400, rooms: [
      ['客廳', 'living', 0, 0, 270, 215], ['餐廳', 'dining', 0, 215, 180, 185], ['廚房', 'kitchen', 180, 215, 90, 185],
      ['主臥室', 'bed', 270, 0, 255, 150], ['次臥', 'bed', 270, 150, 255, 130], ['書房', 'study', 270, 280, 255, 120]] },
    { name: '4房2廳', max: 55, W: 575, D: 438, rooms: [
      ['客廳', 'living', 0, 0, 280, 220], ['餐廳', 'dining', 0, 220, 190, 218], ['廚房', 'kitchen', 190, 220, 90, 218],
      ['主臥室', 'bed', 280, 0, 295, 150], ['次臥', 'bed', 280, 150, 148, 150], ['小孩房', 'bed', 428, 150, 147, 150], ['書房', 'study', 280, 300, 295, 138]] },
    { name: '5房2廳', max: Infinity, W: 630, D: 480, rooms: [
      ['客廳', 'living', 0, 0, 290, 230], ['餐廳', 'dining', 0, 230, 190, 130], ['廚房', 'kitchen', 190, 230, 100, 130], ['客房', 'bed', 0, 360, 290, 120],
      ['主臥室', 'bed', 290, 0, 340, 160], ['次臥', 'bed', 290, 160, 170, 160], ['小孩房', 'bed', 460, 160, 170, 160], ['書房', 'study', 290, 320, 340, 160]] },
  ];
  const layoutIndex = ping => (ping > 0 ? LAYOUTS.findIndex(l => ping < l.max) : 0);
  // Which room each use case sits in (first name found), for the generated plans.
  const USE_ROOMS = [null, ['小孩房', '次臥', '書房'], ['書房'], ['客廳'], ['次臥', '客房', '主臥室'], ['廚房', '餐廚區', '餐廳']];
  const STEP_MS = 4200;
  // Each start shows three steps. moves: device positions the cursor drags through (index 0 moves).
  const DEMOS = {
    rec: [
      { pill: '填寫需求', title: '你的需求，化成合適的配置', sub: '室內面積 · 樓層 · 6 種使用情境', nodes: [{ x: 190, y: 150 }], range: 100, card: 'form' },
      { pill: '查看推薦', title: '機種排行＋配置套組', sub: '依面積估算台數，主機＋Node 一次搭好', nodes: [{ x: 170, y: 160 }, { x: 330, y: 80 }], labels: ['GT-BE19000AI', 'BT8'], range: 115, card: 'rank' },
      { pill: '模擬擺放', title: '換個位置，看看差別', sub: '拖曳設備，覆蓋即時更新', nodes: [{ x: 110, y: 250 }, { x: 330, y: 80 }], moves: [{ x: 110, y: 250 }, { x: 150, y: 190 }, { x: 175, y: 160 }], cover: [78, 89, 96], range: 115, card: 'meter' },
    ],
    plan: [
      { pill: '建立空間', title: '讓空間成為規劃的起點', sub: '預設格局 · 上傳圖檔 · 積木拼平面圖', nodes: [], range: 0, card: 'source' },
      { pill: '選擇設備', title: '挑選機種與台數', sub: '主路由器＋Mesh 節點，自由增減', nodes: [{ x: 312, y: 219 }], range: 120, card: 'devices' },
      { pill: '模擬擺放', title: '移動設備，探索覆蓋變化', sub: '2D／3D 切換，一眼看出訊號死角', nodes: [{ x: 330, y: 260 }, { x: 110, y: 90 }], moves: [{ x: 330, y: 260 }, { x: 300, y: 200 }, { x: 290, y: 150 }], cover: [74, 86, 95], range: 120, card: 'meter' },
    ],
  };
  const CARDS = {
    // 填寫需求: a checklist that ticks itself off, so the page moves as soon as it opens
    form: () => '<div class="dc-head">你的需求清單</div>' + [['室內面積', '30 坪'], ['樓層', '2 層'], ['使用情境', '全屋覆蓋・居家工作'], ['你還在意', '家庭管理與安全']].map(([k, v], i) => `<div class="dc-check" style="--d:${.35 + i * .6}s"><span class="dc-box"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4 6.6 11.3 12.6 4.8"/></svg></span><span>${k}</span><b>${v}</b></div>`).join('')
      + '<div class="dc-done" style="--d:2.85s">✓ 已完成，估算 2 台</div>',
    // option rows: --in appear, --h pointer passes over, --s gets selected (radio fills, 已選 badge)
    rank: () => '<div class="dc-head">推薦機種排行</div>' + [['GT-BE19000AI', '本期主打'], ['BT8', 'Mesh 套組'], ['GT-BE98', '四頻']].map(([m, t], i) => `<div class="dc-opt" style="--in:${.2 + i * .3}s;${i === 1 ? '--h:1.3s;' : ''}${i === 0 ? '--h:1.9s;--s:2.3s' : ''}"><span class="dc-no">${i + 1}</span><b>${m}</b><small>${t}</small><span class="dc-radio"></span><em class="dc-picked">已選</em></div>`).join('')
      + '<div class="dc-done" style="--d:2.9s">→ 套組 GT-BE19000AI＋BT8</div>',
    source: () => '<div class="dc-head">平面圖從哪裡來？</div>' + [['預設格局', '依面積自動產生'], ['上傳圖檔', '使用你家的平面圖'], ['積木拼平面圖', '拖拉房間拼出格局']].map(([t, sub], i) => `<div class="dc-opt" style="--in:${.15 + i * .25}s;--h:${[1.9, .9, 1.4][i]}s;${i === 0 ? '--s:2.4s' : ''}"><span class="dc-radio"></span><b>${t}</b><small>${sub}</small><em class="dc-picked">已選</em></div>`).join(''),
    devices: () => '<div class="dc-head">選擇主路由器</div><div class="dc-tiles">' + [['GT-BE19000AI', '電競'], ['RT-BE88U', '效能'], ['BT8', 'Mesh']].map(([m, t], i) => `<div class="dc-tile" style="--in:${.15 + i * .2}s;--h:${[1.0, .55, 0][i] || 99}s;${i === 0 ? '--s:1.2s' : ''}"><span class="dc-dev"></span><b>${m}</b><small>${t}</small></div>`).join('') + '</div>'
      + '<div class="dc-row dc-node"><span>Mesh 節點</span><b class="dc-count">BT8 × <i>0</i></b><span class="dc-plus">＋</span></div><div class="dc-row dc-total"><span>共</span><b><i>1</i> 台</b></div>',
    meter: () => '<div class="dc-row"><span>全屋覆蓋（估算）</span><b class="dc-pct">—</b></div><div class="dc-bar"><i></i></div>',
  };

  // opts.static: questionnaire side visual (v2.5 style) — one router, a note card, no autoplay.
  // ── coverage, same rule as home-scene-3d.js (used when the 3D view is not available) ──
  // A device covers a disc of its effective area (A m² × .85) at the plan's scale; coverage = share of room points covered.
  const COV_SPOTS = [[[190, 140]], [[130, 105], [320, 235]], [[110, 90], [330, 85], [270, 255]], [[100, 85], [330, 80], [300, 260], [90, 255]]];
  const covRooms = li => { const L = LAYOUTS[li] || LAYOUTS[0], K = 420 / L.W; return L.rooms.map(([, , x, y, w, d]) => ({ x, y, w, d, K })); };
  function coverageOf(rms, floors, floorM2) {
    if (!rms || !rms.length || !(floorM2 > 0)) return null;
    const P = rms.reduce((t, r) => t + r.w * r.d * r.K * r.K, 0), per = [];
    const inside = (x, y) => rms.some(r => x >= r.x * r.K && x <= (r.x + r.w) * r.K && y >= r.y * r.K && y <= (r.y + r.d) * r.K);
    let hitT = 0, allT = 0;
    floors.forEach(devs => {
      const r2 = devs.map(d => d.a * .85 * P / floorM2 / Math.PI);
      let hit = 0, all = 0;
      for (let y = 4; y < 320; y += 6) for (let x = 4; x < 420; x += 6) {
        if (!inside(x, y)) continue;
        all++; if (devs.some((d, i) => (d.x - x) ** 2 + (d.y - y) ** 2 <= r2[i])) hit++;
      }
      per.push(all ? Math.round(hit / all * 100) : 0); hitT += hit; allT += all;
    });
    return allT ? { total: Math.round(hitT / allT * 100), per } : null;
  }
  const covStart = (k, f) => (k === 0 ? [] : f > 0 && k === 1 ? [[310, 230]] : (COV_SPOTS[Math.min(k, 4) - 1] || []).slice(0, k));
  function estimateCoverage({ floorUnits, areas, floorM2, ping }) {
    return coverageOf(covRooms(layoutIndex(ping)), floorUnits.map((k, f) => covStart(k, f).map(([x, y], i) => ({ x, y, a: f === 0 && i === 0 ? areas[0] : areas[1] }))), floorM2);
  }

  function mount(root, opts = {}) {
    const st = { mode: 'rec', step: 0, flat: false, pos: [], seg: 0 };
    const STATIC = { range: 115 };
    if (opts.static) root.innerHTML = `<div class="scene-top"><span class="scene-caption">MY CONNECTED HOME${opts.draggable ? '<em class="q-live"><i></i>可互動</em>' : ''}</span><div class="view-toggle" aria-label="住宅顯示方式"><button data-flat="0" class="selected">3D</button><button data-flat="1">2D</button></div></div>
      <div class="q-note${opts.draggable ? ' q-note-cov' : ''}" aria-live="polite"><b></b><span></span>${opts.draggable ? '<div class="q-cov" hidden><small></small><b></b><i><em></em></i><span class="q-cov-f"></span></div>' : ''}</div>${opts.action ? `<button class="q-go" type="button"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>${opts.action.label}</button>` : ''}
      <svg class="scene-svg" viewBox="0 30 740 560" preserveAspectRatio="xMidYMid meet" role="img" aria-label="住宅與 Wi-Fi 覆蓋示意"><defs></defs><g class="hs-house"></g><g class="hs-dyn"></g><g class="hs-cursor"></g><g class="hs-up"></g><g class="hs-top"></g></svg>
      <div class="q-floors" aria-label="樓層"></div><div class="q-stack"></div><div class="q-foot-note">示意，非實際量測</div>`;
    else
    // Two rows: top = what this step does (pills, text) + 3D/2D; bottom = the home scene with the mock UI card.
    root.innerHTML = `<div class="demo-left">
        <div class="scene-step" role="tablist" aria-label="功能特色"></div>
        <div class="float-note" aria-live="polite"><span class="fn-step"></span><b></b><span class="fn-sub"></span></div>
        <div class="view-toggle" aria-label="住宅顯示方式"><button data-flat="0" class="selected">3D</button><button data-flat="1">2D</button></div>
      </div>
      <div class="demo-right">
        <div class="demo-card" aria-hidden="true"></div>
        <svg class="scene-svg" viewBox="30 100 690 450" preserveAspectRatio="xMidYMid meet" role="img" aria-label="功能預覽動畫：住宅與 Wi-Fi 覆蓋示意"><defs></defs><g class="hs-house"></g><g class="hs-dyn"></g><g class="hs-cursor"></g></svg>
      </div>`;
    const svg = root.querySelector('.scene-svg'), gHouse = svg.querySelector('.hs-house'), gDyn = svg.querySelector('.hs-dyn'), gCur = svg.querySelector('.hs-cursor');
    const p = (x, y, z = 0) => (st.flat ? [112 + x * 1.2, 160 + y * 1.0 - z * .12] : [326 + (x - y) * .91, 194 + (x + y) * .40 - z * .85]);
    let K = 1; // house-drawing scale (generated plans only)
    const pts = c => c.map(v => p(v[0] * K, v[1] * K, (v[2] || 0) * K).join(',')).join(' ');
    const poly = (c, fill, stroke = 'none', sw = 1) => `<polygon points="${pts(c)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    const box = (x, y, w, d, h, top = '#fff', side = '#dce3ed', front = '#ecf0f6', z = 0) =>
      poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], front)
      + poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], side)
      + poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], top, '#c6d1e044', .7);
    const txt = (x, y, z, t) => { const q = p(x * K, y * K, z * K); return `<text x="${q[0]}" y="${q[1]}" fill="#56667d" font-size="12" text-anchor="middle" font-family="inherit">${t}</text>`; };

    function drawHouse() {
      svg.querySelector('defs').innerHTML = `<filter id="hsShadow" x="-50%" y="-50%" width="200%" height="220%"><feGaussianBlur stdDeviation="16"/></filter>
        <radialGradient id="hsCloud"><stop offset="0" stop-color="#38bc97" stop-opacity=".4"/><stop offset=".38" stop-color="#63c9a7" stop-opacity=".3"/><stop offset=".68" stop-color="#dfd378" stop-opacity=".21"/><stop offset=".87" stop-color="#e9ad78" stop-opacity=".13"/><stop offset="1" stop-color="#e9ad78" stop-opacity="0"/></radialGradient>
        <linearGradient id="hsWall" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#e8eef7"/></linearGradient>
        <clipPath id="hsFloor">${poly([[0, 0, 1], [420, 0, 1], [420, 320, 1], [0, 320, 1]], '#fff')}</clipPath>`;
      const W = st.flat ? 5 : 80, iw = st.flat ? 5 : 36, lw = st.flat ? 5 : 26;
      if (st.layout) return drawPlan(LAYOUTS[st.layout], W, iw, lw);
      let s = `<ellipse cx="370" cy="${st.flat ? 495 : 497}" rx="235" ry="31" fill="#7187a6" opacity=".16" filter="url(#hsShadow)"/>`;
      s += box(-12, -12, 444, 344, 15, '#fafcff', '#d9e1ed', '#e7edf6', -15) + poly([[0, 0, 1], [420, 0, 1], [420, 320, 1], [0, 320, 1]], '#edf1f5');
      for (let x = 0; x < 420; x += 35) s += poly([[x, 0, 2], [x + .8, 0, 2], [x + .8, 320, 2], [x, 320, 2]], '#dfe5ed');
      for (let y = 0; y < 320; y += 40) s += poly([[0, y, 2], [420, y, 2], [420, y + .7, 2], [0, y + .7, 2]], '#e1e7ef');
      s += box(0, 0, 420, 8, W, '#fff', '#d3dce9', 'url(#hsWall)') + box(0, 8, 8, 312, W, '#fff', '#e1e8f1', '#eaf0f6');
      if (!st.flat) s += poly([[35, 9, 30], [170, 9, 30], [170, 9, 65], [35, 9, 65]], '#d9e8f4', '#c8d8e8') + poly([[39, 10, 33], [98, 10, 33], [98, 10, 61], [39, 10, 61]], '#eef7fc') + poly([[104, 10, 33], [166, 10, 33], [166, 10, 61], [104, 10, 61]], '#e9f3fa');
      s += box(47, 75, 132, 100, 1, '#dce5ef', '#dce5ef', '#dce5ef') + box(29, 28, 145, 43, 20, '#acbbd0', '#91a5bd', '#a4b5ca') + box(29, 28, 145, 10, 38, '#c6d2e0', '#9eb0c6', '#bdcadc')
        + box(29, 38, 10, 33, 29, '#c6d2e0', '#a9bacf', '#b9c8db') + box(164, 38, 10, 33, 29, '#c6d2e0', '#9dacc1', '#b9c8db') + box(43, 41, 56, 26, 22, '#c6d2e1', '#a6b7ca', '#bac9da') + box(103, 41, 56, 26, 22, '#cbd6e4', '#a6b7ca', '#bac9da')
        + box(89, 105, 58, 35, 13, '#fafcff', '#d5dfeb', '#e0e7f0') + box(102, 110, 20, 13, 14, '#9fb6d4', '#9fb6d4', '#9fb6d4') + box(193, 66, 17, 91, 17, '#f9fcff', '#d0dae6', '#e5ebf3') + box(197, 75, 5, 70, 49, '#34435a', '#34435a', '#43556e');
      s += box(260, 25, 112, 98, 13, '#c9d6e3', '#b3c3d4', '#b8cada') + box(260, 25, 112, 8, 31, '#bccbdb', '#aebed0', '#b6c8db') + box(264, 40, 104, 78, 22, '#f6f9fd', '#d1dce9', '#e4ebf4')
        + box(268, 43, 43, 22, 27, '#fff', '#d3dfec', '#edf3fa') + box(320, 43, 43, 22, 27, '#fff', '#d3dfec', '#edf3fa') + box(264, 81, 104, 37, 24, '#b1cad5', '#98b6c5', '#a4becd');
      s += box(288, 181, 98, 43, 28, '#dae4f0', '#b5c4d7', '#c9d6e5') + box(322, 183, 44, 6, 53, '#344d6a', '#344d6a', '#4f6d8f') + box(321, 202, 32, 11, 30, '#a1b8d2', '#a1b8d2', '#a1b8d2')
        + box(321, 237, 35, 30, 17, '#94a8c3', '#7e96b7', '#91a9c6') + box(321, 262, 35, 6, 39, '#9bafc9', '#7c94b2', '#8da5c2');
      s += box(20, 242, 25, 59, 31, '#e1e8f1', '#b9c8da', '#c9d5e4') + box(51, 242, 112, 40, 28, '#f6f9fc', '#d0dce9', '#dce5ef');
      [[64, 225], [120, 225], [64, 287], [120, 287]].forEach(([x, y]) => (s += box(x, y, 27, 13, 17, '#aec0d4', '#9aadc4', '#a8bbd0')));
      s += box(220, 8, 8, 80, iw) + box(220, 117, 8, 95, iw) + box(220, 250, 8, 70, iw) + box(228, 138, 120, 8, iw) + box(380, 138, 40, 8, iw) + box(8, 192, 85, 8, lw) + box(150, 192, 70, 8, lw);
      const pl = p(390, 290, 30);
      s += box(379, 280, 19, 20, 20, '#eef3f7', '#c2cfdd', '#dce5ed') + `<ellipse cx="${pl[0]}" cy="${pl[1] - 10}" rx="15" ry="22" fill="#86ac9d"/><ellipse cx="${pl[0] - 9}" cy="${pl[1] - 5}" rx="10" ry="15" fill="#a4c4b5"/>`;
      ROOMS.forEach(rm => (s += txt(rm.cx, rm.y + rm.h - 9, 3, rm.name)));
      st.rooms = null;
      gHouse.innerHTML = s;
    }

    // Generated plan: same look as the original (floor, back walls, furniture), rooms from LAYOUTS.
    function drawPlan(L, W, iw, lw) {
      K = 420 / L.W;
      const X = L.W, Y = L.D;
      let s = `<ellipse cx="370" cy="${st.flat ? 495 : 497}" rx="235" ry="31" fill="#7187a6" opacity=".16" filter="url(#hsShadow)"/>`;
      s += box(-12 / K, -12 / K, X + 24 / K, Y + 24 / K, 15 / K, '#fafcff', '#d9e1ed', '#e7edf6', -15 / K) + poly([[0, 0, 1], [X, 0, 1], [X, Y, 1], [0, Y, 1]], '#edf1f5');
      for (let x = 0; x < X; x += 35) s += poly([[x, 0, 2], [x + 1, 0, 2], [x + 1, Y, 2], [x, Y, 2]], '#dfe5ed');
      for (let y = 0; y < Y; y += 40) s += poly([[0, y, 2], [X, y, 2], [X, y + 1, 2], [0, y + 1, 2]], '#e1e7ef');
      s += box(0, 0, X, 8, W, '#fff', '#d3dce9', 'url(#hsWall)') + box(0, 8, 8, Y - 8, W, '#fff', '#e1e8f1', '#eaf0f6');
      const rooms = L.rooms.map(([name, kind, x, y, w, d]) => ({ name, kind, x, y, w, d }));
      // furniture, in each room's own corner; f() scales a piece to fit the room
      rooms.forEach(r => {
        const B = (s0, ox, oy) => (x, y, w, d, h, ...c) => box(ox + x * s0, oy + y * s0, w * s0, d * s0, h * s0, ...c);
        if (r.kind === 'living') {
          const k = Math.min(1, r.w / 215, r.d / 180), b = B(k, r.x + (r.w - 215 * k) / 2, r.y);
          if (!st.flat && r.y === 0) s += poly([[r.x + 35, 9, 30], [r.x + 170, 9, 30], [r.x + 170, 9, 65], [r.x + 35, 9, 65]], '#d9e8f4', '#c8d8e8') + poly([[r.x + 39, 10, 33], [r.x + 98, 10, 33], [r.x + 98, 10, 61], [r.x + 39, 10, 61]], '#eef7fc') + poly([[r.x + 104, 10, 33], [r.x + 166, 10, 33], [r.x + 166, 10, 61], [r.x + 104, 10, 61]], '#e9f3fa');
          s += b(47, 75, 132, 100, 1, '#dce5ef', '#dce5ef', '#dce5ef') + b(29, 28, 145, 43, 20, '#acbbd0', '#91a5bd', '#a4b5ca') + b(29, 28, 145, 10, 38, '#c6d2e0', '#9eb0c6', '#bdcadc')
            + b(29, 38, 10, 33, 29, '#c6d2e0', '#a9bacf', '#b9c8db') + b(164, 38, 10, 33, 29, '#c6d2e0', '#9dacc1', '#b9c8db') + b(43, 41, 56, 26, 22, '#c6d2e1', '#a6b7ca', '#bac9da') + b(103, 41, 56, 26, 22, '#cbd6e4', '#a6b7ca', '#bac9da')
            + b(89, 105, 58, 35, 13, '#fafcff', '#d5dfeb', '#e0e7f0') + b(102, 110, 20, 13, 14, '#9fb6d4', '#9fb6d4', '#9fb6d4') + b(193, 66, 17, 91, 17, '#f9fcff', '#d0dae6', '#e5ebf3') + b(197, 75, 5, 70, 49, '#34435a', '#34435a', '#43556e');
        } else if (r.kind === 'dining' || r.kind === 'open') {
          const k = Math.min(1, r.w / 175, r.d / 125), b = B(k, r.x, r.y + Math.max(0, (r.d - 125 * k) / 2) - 25 * k);
          s += b(20, 50, 25, 59, 31, '#e1e8f1', '#b9c8da', '#c9d5e4') + b(51, 50, 112, 40, 28, '#f6f9fc', '#d0dce9', '#dce5ef');
          [[64, 33], [120, 33], [64, 95], [120, 95]].forEach(([x, y]) => (s += b(x, y, 27, 13, 17, '#aec0d4', '#9aadc4', '#a8bbd0')));
        } else if (r.kind === 'kitchen') {
          s += box(r.x + 12, r.y + 14, r.w - 24, 22, 30, '#eef3f8', '#bccada', '#d3dde8') + box(r.x + 12, r.y + 36, 22, r.d - 80, 30, '#eef3f8', '#bccada', '#d3dde8')
            + box(r.x + r.w - 38, r.y + r.d - 62, 24, 24, 52, '#f6f9fc', '#c3d0de', '#dbe4ee');
        } else if (r.kind === 'bed') {
          const k = Math.min(1, (r.w - 24) / 112, (r.d - 34) / 98), b = B(k, r.x + (r.w - 112 * k) / 2, r.y + 16);
          s += b(0, 0, 112, 98, 13, '#c9d6e3', '#b3c3d4', '#b8cada') + b(0, 0, 112, 8, 31, '#bccbdb', '#aebed0', '#b6c8db') + b(4, 15, 104, 78, 22, '#f6f9fd', '#d1dce9', '#e4ebf4')
            + b(8, 18, 43, 22, 27, '#fff', '#d3dfec', '#edf3fa') + b(60, 18, 43, 22, 27, '#fff', '#d3dfec', '#edf3fa') + b(4, 56, 104, 37, 24, '#b1cad5', '#98b6c5', '#a4becd');
        } else if (r.kind === 'study') {
          const k = Math.min(1, (r.w - 24) / 98, (r.d - 30) / 90), b = B(k, r.x + 16, r.y + 14);
          s += b(0, 0, 98, 43, 28, '#dae4f0', '#b5c4d7', '#c9d6e5') + b(34, 2, 44, 6, 53, '#344d6a', '#344d6a', '#4f6d8f') + b(33, 21, 32, 11, 30, '#a1b8d2', '#a1b8d2', '#a1b8d2')
            + b(33, 56, 35, 30, 17, '#94a8c3', '#7e96b7', '#91a9c6') + b(33, 81, 35, 6, 39, '#9bafc9', '#7c94b2', '#8da5c2');
        }
      });
      // interior walls: each room's right and bottom edge, with a door gap; 餐廚區 is open to the living room (low wall, wide gap)
      const wall = (x, y, w, d, h) => (s += box(x, y, w, d, h));
      rooms.forEach(r => {
        const open = r.kind === 'open' || rooms.some(o => o.kind === 'open' && o.y === r.y + r.d && o.x < r.x + r.w && o.x + o.w > r.x);
        if (r.x + r.w < X) { const gx = r.x + r.w - 4, g0 = r.y + r.d * .45, g1 = g0 + 32; wall(gx, Math.max(8, r.y), 8, g0 - Math.max(8, r.y), iw); wall(gx, g1, 8, r.y + r.d - g1, iw); }
        if (r.y + r.d < Y) { const h = open ? lw : iw, gy = r.y + r.d - 4, g0 = r.x + r.w * (open ? .35 : .5), g1 = g0 + (open ? 70 : 34); wall(Math.max(8, r.x), gy, g0 - Math.max(8, r.x), 8, h); wall(g1, gy, r.x + r.w - g1, 8, h); }
      });
      const pl = p((X - 30) * K, (Y - 30) * K, 30 * K);
      s += box(X - 41, Y - 40, 19, 20, 20, '#eef3f7', '#c2cfdd', '#dce5ed') + `<ellipse cx="${pl[0]}" cy="${pl[1] - 10}" rx="${15 * K}" ry="${22 * K}" fill="#86ac9d"/><ellipse cx="${pl[0] - 9 * K}" cy="${pl[1] - 5 * K}" rx="${10 * K}" ry="${15 * K}" fill="#a4c4b5"/>`;
      rooms.forEach(r => (s += txt(r.x + r.w / 2, r.y + r.d - 9, 3, r.name)));
      st.rooms = rooms;
      gHouse.innerHTML = s;
      K = 1;
    }

    // results page: bold device tag — host filled blue, node white with a blue frame, little pointer to the device
    const tag = (top, lbl, host) => {
      const w = [...lbl].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 13 : 7.4), 0) + 22, x = top[0] - w / 2, y = top[1] - 34;
      return `<g filter="drop-shadow(0 3px 5px #1d3a7a33)"><rect x="${x}" y="${y}" width="${w}" height="26" rx="7" fill="${host ? '#2459ed' : '#fff'}" stroke="#2459ed" stroke-width="1.6"/>`
        + `<path d="M${top[0] - 6} ${y + 25} L${top[0]} ${y + 32} L${top[0] + 6} ${y + 25}" fill="${host ? '#2459ed' : '#fff'}" stroke="#2459ed" stroke-width="1.6" stroke-linejoin="round"/><rect x="${top[0] - 6.5}" y="${y + 23}" width="13" height="2.5" fill="${host ? '#2459ed' : '#fff'}"/>`
        + `<text x="${top[0]}" y="${y + 17.5}" font-size="12.5" font-weight="700" fill="${host ? '#fff' : '#2459ed'}" text-anchor="middle">${lbl}</text></g>`;
    };
    // Coverage clouds, devices and the fake cursor (redrawn while devices glide).
    // 推薦結果: whole-home estimated coverage in the note card (tells the page too, so the picked card follows)
    function covUpdate() {
      const box = root.querySelector('.q-cov'); if (!box) return;
      const counts = cfg.floorUnits || [];
      const res = cfg.areas && st.posBy ? coverageOf(covRooms(st.layout || 0), counts.map((k, f) => (st.posBy[f] || []).slice(0, k).map((q, i) => ({ x: q.x, y: q.y, a: f === 0 && i === 0 ? cfg.areas[0] : cfg.areas[1] }))), cfg.floorM2) : null;
      if (!res) { box.hidden = true; return; }
      box.hidden = false; box.dataset.lv = res.total >= 80 ? 'good' : res.total >= 50 ? 'ok' : 'low';
      box.querySelector('small').textContent = '全屋估計覆蓋率';
      box.querySelector('b').textContent = res.total + '%';
      box.querySelector('em').style.width = res.total + '%';
      if (opts.onCoverage && res.total !== covUpdate.last) { covUpdate.last = res.total; opts.onCoverage(res.total); }
    }
    function drawDyn(dragging) {
      const d = opts.static ? STATIC : DEMOS[st.mode][st.step], r = d.range * 1.25;
      let s = '';
      const nodes = opts.noDevices ? [] : st.pos; // 1_010: the home only, no devices yet
      nodes.forEach(n => {
        const c = p(n.x, n.y, 5), rx = r * 1.5, ry = st.flat ? r : r * .58;
        s += `<g clip-path="url(#hsFloor)"><ellipse cx="${c[0]}" cy="${c[1]}" rx="${rx}" ry="${ry}" fill="url(#hsCloud)"/></g>`;
        if (!st.flat) s += `<ellipse cx="${c[0]}" cy="${c[1] - 32}" rx="${rx * .83}" ry="${ry * 1.26}" fill="url(#hsCloud)" opacity=".55"/>`;
      });
      nodes.forEach((n, i) => {
        const c = p(n.x, n.y, 3), top = p(n.x, n.y, 39), lbl = (d.labels && d.labels[i]) || (i === 0 ? 'Router' : 'Mesh ' + i), w = Math.max(56, [...lbl].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 11 : 6.6), 0) + 16);
        const sel = dragging === true ? i === 0 : dragging === i;
        s += `<g class="hs-node${n.fresh ? ' fresh' : ''}${opts.draggable ? ' drag' : ''}" data-i="${i}"><ellipse cx="${c[0]}" cy="${c[1]}" rx="26" ry="${st.flat ? 22 : 12}" fill="${sel ? '#2459ed22' : '#2459ed0c'}" stroke="${sel ? '#2459ed' : '#a4bff2'}" stroke-width="${sel ? 2 : 1.3}"/>`
          + box(n.x - 10, n.y - 10, 20, 20, 31, '#fff', '#c4d3e8', '#f5f9ff', 3)
          + `<circle cx="${c[0] - 3}" cy="${c[1] - 10}" r="2" fill="#3974fa"/>` + (opts.draggable ? tag(top, lbl, i === 0 && st.vf === 0) : `<rect x="${top[0] - w / 2}" y="${top[1] - 23}" width="${w}" height="19" rx="5" fill="white" stroke="#dce5f2"/><text x="${top[0]}" y="${top[1] - 10}" font-size="10" fill="#46618c" text-anchor="middle">${lbl}</text>`) + `</g>`;
      });
      // results page: devices on the other floors as faint markers (click = go to that floor)
      if (opts.static && st.ghosts) st.ghosts.forEach(g => {
        const c = p(g.x, g.y, 3), w = [...g.label].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 11 : 6.6), 0) + 16;
        s += `<g class="hs-ghost" data-vf="${g.f}"><title>切換到 ${g.f + 1}F</title><ellipse cx="${c[0]}" cy="${c[1]}" rx="20" ry="${st.flat ? 17 : 9}" fill="#ffffff88" stroke="#8fa6cc" stroke-width="1.2" stroke-dasharray="3 3"/><rect x="${c[0] - w / 2}" y="${c[1] - 30}" width="${w}" height="17" rx="5" fill="#ffffffcc" stroke="#d3ddeb" stroke-dasharray="3 2"/><text x="${c[0]}" y="${c[1] - 18}" font-size="11" font-weight="600" fill="#4d6280" text-anchor="middle">${g.label}</text></g>`;
      });
      gDyn.innerHTML = s;
      if (d.moves && st.pos[0]) {
        const c = p(st.pos[0].x, st.pos[0].y, 20);
        gCur.innerHTML = `<g transform="translate(${c[0] + 6} ${c[1] - 4}) scale(${dragging ? .9 : 1})"><path d="M0 0 L0 22 L6 16 L10 26 L14 24 L10 14 L18 14 Z" fill="#1d2633" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></g>`;
      } else gCur.innerHTML = '';
      if (opts.draggable) covUpdate();
    }

    function setCard(d) {
      const el = root.querySelector('.demo-card');
      el.className = 'demo-card dc-' + d.card;
      el.innerHTML = CARDS[d.card]();
      if (d.card === 'devices') setTimeout(() => { const i = el.querySelector('.dc-count i'), t = el.querySelector('.dc-total i'), plus = el.querySelector('.dc-plus'); if (i) i.textContent = '1'; if (t) { t.textContent = '2'; t.parentElement.classList.add('bump'); } if (plus) plus.classList.add('hit'); }, 2100);
      if (d.card === 'meter') setMeter(d.cover[0]);
    }
    function setMeter(v) {
      const el = root.querySelector('.demo-card'), b = el.querySelector('.dc-bar i'), t = el.querySelector('.dc-pct');
      if (b) b.style.width = v + '%';
      if (t) t.textContent = v + '%';
    }

    // Glide device 0 to a new spot, cursor attached.
    let raf = 0;
    function glide(to, ms, done) {
      cancelAnimationFrame(raf);
      const from = { ...st.pos[0] }, t0 = performance.now();
      const ease = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
      const frame = now => {
        const t = Math.min(1, (now - t0) / ms), e = ease(t);
        st.pos[0] = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
        drawDyn(t < 1);
        if (t < 1) raf = requestAnimationFrame(frame); else if (done) done();
      };
      raf = requestAnimationFrame(frame);
    }

    let timers = [];
    const later = (fn, ms) => timers.push(setTimeout(() => { if (document.body.contains(root)) fn(); }, ms));
    function play(step) {
      timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf);
      st.step = step;
      const list = DEMOS[st.mode], d = list[step];
      st.pos = d.nodes.map(n => ({ ...n, fresh: true }));
      root.querySelector('.fn-step').textContent = `0${step + 1} / 0${list.length}`;
      root.querySelector('.float-note b').textContent = d.title;
      root.querySelector('.fn-sub').textContent = d.sub;
      root.querySelector('.scene-step').innerHTML = list.map((x, i) => `<button class="pill${i === step ? ' on' : i < step ? ' done' : ''}" role="tab" aria-selected="${i === step}" data-step="${i}"><span>${x.pill}</span><i style="animation-duration:${STEP_MS}ms"></i></button>`).join('');
      setCard(d);
      drawDyn(false);
      st.pos.forEach(n => (n.fresh = false));
      if (d.moves) d.moves.slice(1).forEach((m, k) => later(() => glide(m, 900, () => setMeter(d.cover[k + 1])), 600 + k * 1500));
      later(() => play((step + 1) % list.length), STEP_MS);
    }

    // going up: the new floor drops in from above; going down: it rises from below (gentle: 46px + fade)
    const floorSlide = up => { svg.classList.remove('floor-up', 'floor-down'); void svg.getBBox(); svg.classList.add(up ? 'floor-up' : 'floor-down'); };
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-step]'), f = e.target.closest('[data-flat]'), v = e.target.closest('[data-vf]');
      if (v) {
        const to = +v.dataset.vf, from = st.vf || 0;
        if (to === from) { st.litF = null; drawStatic(); return; }
        st.vf = to; st.litF = null; lastFloors = cfg.floors; drawStatic();
        // going up: the new floor drops in from above; going down: it rises from below
        floorSlide(to > from);
        return;
      }
      if (b) play(+b.dataset.step);
      if (f) { st.flat = f.dataset.flat === '1'; root.querySelectorAll('[data-flat]').forEach(x => x.classList.toggle('selected', x === f)); drawHouse(); if (opts.static) drawStatic(); else drawDyn(false); }
    });
    // ── Questionnaire scene: reacts to the answers (use cases → devices in rooms, floors → stacked slabs, est. units → nodes) ──
    const SPOTS = [[[190, 140]], [[130, 105], [320, 235]], [[110, 90], [330, 85], [270, 255]], [[100, 85], [330, 80], [300, 260], [90, 255]]];
    const USES = [
      { at: [395, 60], label: '全屋覆蓋' },
      { at: [360, 280], label: '遊戲' },
      { at: [300, 200], label: '居家工作' },
      { at: [200, 108], label: '影音串流' },
      { at: [70, 135], label: '直播／內容創作' },
      { at: [120, 255], label: '智慧家庭' },
    ];
    // generated plans: the icon sits in its room (scaled to screen units); several in one room step aside
    const useAt = i => {
      const L = LAYOUTS[st.layout || 0];
      if (!L.rooms || !USE_ROOMS[i]) return USES[i].at;
      const k = 420 / L.W, names = USE_ROOMS[i], r = names.map(n => (st.rooms || []).find(o => o.name === n)).find(Boolean);
      if (!r) return USES[i].at;
      const before = cfg.p.filter(j => j < i && USE_ROOMS[j] && USE_ROOMS[j].map(n => st.rooms.find(o => o.name === n)).find(Boolean) === r).length;
      // icons are drawn at a fixed screen size, so ones sharing a room stay a full icon apart
      return [(r.x + r.w * .5) * k + before * 48 / zoomFor(cfg.ping), (r.y + r.d * .42) * k];
    };
    const cfg = { p: [], top: 0, floors: 1, n: 1, ping: 0, floorUnits: null, names: null };
    let shownUses = new Set(), lastFloors = 1;
        const perFloor = () => { const F = Math.max(1, cfg.floors), out = []; for (let f = 0; f < F; f++) out.push(Math.floor(cfg.n / F) + (f < cfg.n % F ? 1 : 0)); return out; };
    const spots = k => (SPOTS[Math.min(k, 4) - 1] || []).slice(0, k);
    function drawStatic() {
      const counts = cfg.floorUnits && cfg.floorUnits.length === cfg.floors ? cfg.floorUnits : perFloor();
      st.vf = Math.min(st.vf || 0, cfg.floors - 1);
      STATIC.range = cfg.p.includes(0) ? 140 : 115;
      const labelsFor = f => (cfg.names ? Array.from({ length: counts[f] }, (_, i) => (f === 0 && i === 0 ? '主機 ' + cfg.names[0] : '節點 ' + cfg.names[1])) : null);
      const posFor = f => { st.posBy = st.posBy || {}; if (!st.posBy[f] || st.posBy[f].length !== counts[f]) st.posBy[f] = (f > 0 && counts[f] === 1 ? [[310, 230]] : spots(counts[f])).map(([x, y]) => ({ x, y })); /* upper floors start elsewhere so their marker does not sit on the 1F host */ return st.posBy[f]; };
      STATIC.labels = labelsFor(st.vf);
      st.pos = posFor(st.vf);
      st.ghosts = opts.draggable && cfg.names ? counts.flatMap((k, f) => (f === st.vf ? [] : posFor(f).map((q, i) => ({ x: q.x, y: q.y, f, label: `${f + 1}F · ${labelsFor(f)[i]}` })))) : null;
      drawDyn(false);
      // mini floor stack (bottom left, above the floor buttons): one slab per floor. A floor just added
      // (e.g. 2 → 3 層) lights up in solid blue until a floor is picked (only that one is highlighted); otherwise the floor on screen is outlined.
      if (!opts.draggable && st.allowLit && cfg.floors > lastFloors) st.litF = cfg.floors - 1; // not on first paint
      if (st.litF != null && st.litF >= cfg.floors) st.litF = null;
      const sw = 92, sh = 26, lift = 15, H = sh + (cfg.floors - 1) * lift + 6;
      let ms = `<svg viewBox="0 0 ${sw + 40} ${H}" width="${sw + 40}" height="${H}" aria-hidden="true">`;
      for (let f = 0; f < cfg.floors; f++) {
        const y = H - sh - 3 - f * lift, lit = f === st.litF, on = st.litF == null && f === st.vf, cls = [f >= lastFloors ? 'hs-drop' : '', lit ? 'hs-lit' : ''].filter(Boolean).join(' ');
        ms += `<g${cls ? ` class="${cls}"` : ''}><polygon points="${sw / 2},${y} ${sw},${y + sh / 2} ${sw / 2},${y + sh} 0,${y + sh / 2}" fill="${lit ? '#2459ed' : on ? '#dbe6ff' : '#f4f7fc'}" fill-opacity="${lit ? .85 : 1}" stroke="${lit || on ? '#2459ed' : '#c9d5e6'}" stroke-width="${lit ? 1.8 : 1.3}"/><text x="${sw + 8}" y="${y + sh / 2 + 4}" font-size="${lit ? 12.5 : 11}" font-weight="800" fill="${lit || on ? '#2459ed' : '#6a7a90'}">${f + 1}F</text></g>`;
      }
      root.querySelector('.q-stack').innerHTML = cfg.floors > 1 ? ms + '</svg>' : '';
      gUp.innerHTML = '';
      // use cases: one small icon in its room; the most important one in blue
      let top = '';
      // results page (draggable) shows devices only, no use-case icons
      // every selected use case is shown (on whichever floor is on screen): dark grey with a white icon,
      // the most important one (★) in yellow
      (opts.draggable || opts.noDevices ? [] : cfg.p).forEach(i => {
        const u = USES[i], at = useAt(i), q = p(at[0], at[1], 30), main = cfg.top === i, fresh = shownUses.has(i) ? '' : ' hs-pop';
        const ico = (opts.icons && opts.icons[i] || '').replace('<svg ', `<svg x="${q[0] - 11}" y="${q[1] - 11}" width="22" height="22" fill="none" stroke="${main ? '#3a2a05' : '#fff'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" `);
        const zs = 1 / zoomFor(cfg.ping); // keep the icons the same size on screen when the home is shown smaller
        top += `<g class="hs-use${fresh}" style="transform-origin:${q[0]}px ${q[1]}px"><title>${u.label}${main ? '（最重要）' : ''}</title><g transform="translate(${q[0]} ${q[1]}) scale(${zs}) translate(${-q[0]} ${-q[1]})"><circle cx="${q[0]}" cy="${q[1]}" r="19" fill="${main ? '#f5b82e' : '#3d4859'}" stroke="#fff" stroke-width="2" filter="drop-shadow(0 3px 5px #1d2a3d40)"/>${ico}${main ? `<circle cx="${q[0] + 16}" cy="${q[1] - 16}" r="8" fill="#fff" stroke="#f5b82e" stroke-width="1.6"/><text x="${q[0] + 16}" y="${q[1] - 12.2}" font-size="10.5" fill="#d48a00" text-anchor="middle">★</text>` : ''}</g></g>`;
      });
      gTop.innerHTML = top;
      shownUses = new Set(cfg.p); lastFloors = cfg.floors;
      root.querySelector('.q-floors').innerHTML = counts.map((k, f) => `<button data-vf="${f}" class="${f === st.vf ? 'on' : ''}" aria-pressed="${f === st.vf}"><b>${f + 1}F</b>${k} 台</button>`).join('');
    }
    // Questionnaire: the home's size on screen follows the area (60 坪+ fills the frame, 20 坪 ≈ 62%),
    // by widening the view box around the house; glides between sizes so the change is felt.
    const VB = [0, 30, 740, 560], VC = [VB[0] + VB[2] / 2, VB[1] + VB[3] / 2 + 10];
    let zoomCur = null, zoomRaf = 0;
    const zoomFor = ping => (ping > 0 ? Math.max(.78, Math.min(1, .78 + (ping - 20) / 40 * .22)) : .85);
    // z = 1 fills the free part of the panel (between the top bar and the floor buttons / action button)
    // as far as it goes without spilling out; smaller homes are shown at z of that.
    const fitVB = z => {
      const r = svg.getBoundingClientRect(), b = gHouse.getBBox();
      if (!r.width || !r.height || !b.width) return null;
      const box = sel => { const e = root.querySelector(sel); return e && e.offsetParent ? e.getBoundingClientRect() : null; };
      const topBar = box('.scene-top'), note = box('.q-note'), floors = box('.q-floors'), go = box('.q-go');
      const T0 = (topBar ? topBar.bottom - r.top : 60) + 6;
      // size: also leave room under the note (it may overlap the empty back corner a little); centre: between the top bar and the floor buttons
      const T = Math.max(T0, note ? note.bottom - r.top - 34 : 0);
      const B = Math.min(floors ? floors.top - r.top : r.height - 60, go ? go.top - r.top : 1e9) - 6;
      const L = 18, Rr = r.width - 18;
      const k = Math.min((Rr - L) / b.width, (B - T) / b.height) * z * .98; // px per svg unit (a little air so the summary card never touches a wall)
      const cx = b.x + b.width / 2, cy = b.y + b.height / 2, sx = (L + Rr) / 2, sy = (T0 + B) / 2;
      return `${cx - sx / k} ${cy - sy / k} ${r.width / k} ${r.height / k}`;
    };
    const setVB = z => svg.setAttribute('viewBox', fitVB(z) || `${VC[0] - VB[2] / z / 2} ${VC[1] - VB[3] / z / 2} ${VB[2] / z} ${VB[3] / z}`);
    if (opts.static && window.ResizeObserver) new ResizeObserver(() => { if (zoomCur !== null) setVB(zoomCur); }).observe(svg);
    function zoomTo(ping) {
      const to = zoomFor(ping);
      if (zoomCur === null) { zoomCur = to; setVB(to); return; }
      if (Math.abs(to - zoomCur) < .001) return;
      cancelAnimationFrame(zoomRaf);
      const from = zoomCur, t0 = performance.now(), ms = 550;
      const stepZ = now => { const t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3); zoomCur = from + (to - from) * e; setVB(zoomCur); if (t < 1) zoomRaf = requestAnimationFrame(stepZ); };
      zoomRaf = requestAnimationFrame(stepZ);
    }
    const gUp = svg.querySelector('.hs-up'), gTop = svg.querySelector('.hs-top');
    if (opts.static) {
      const setNote = (t, sub) => { root.querySelector('.q-note > b').textContent = t; root.querySelector('.q-note > span').textContent = sub || ''; };
      setNote(opts.title || '', opts.sub);
      drawHouse(); drawStatic();
      if (opts.draggable) { zoomCur = 1; setVB(1); } // 推薦結果: as large as the panel allows
      let primed = false;
      if (opts.action) root.querySelector('.q-go').onclick = () => opts.action.onClick();
      // drag hint: a bubble under the host device (until the user has dragged once)
      const HINT_KEY = 'fpw_drag_hint_done';
      let hintEl = null;
      let demoRaf = 0, demoHome = null;
      const stopDemo = (keepPos) => {
        if (demoRaf) cancelAnimationFrame(demoRaf);
        if (demoHome && !keepPos) { Object.assign(demoHome.n, { x: demoHome.x, y: demoHome.y }); drawDyn(false); }
        demoRaf = 0; demoHome = null;
      };
      const hideHint = () => { stopDemo(); if (hintEl) { hintEl.remove(); hintEl = null; } };
      // the hint rides above the host's label, wherever the host is
      const placeHint = () => {
        const host = st.pos[0]; if (!hintEl || !host) return;
        const q = p(host.x, host.y, 39), pt = svg.createSVGPoint(); pt.x = q[0]; pt.y = q[1] - 34; // top of the host's name tag
        const c = pt.matrixTransform(svg.getScreenCTM()), b = root.getBoundingClientRect(), half = hintEl.offsetWidth / 2;
        const x = Math.max(half + 10, Math.min(b.width - half - 10, c.x - b.left));
        hintEl.style.left = x + 'px'; hintEl.style.top = (c.y - b.top - 10) + 'px';
        hintEl.style.setProperty('--arrow', (c.x - b.left - x) + 'px'); // keep the arrow on the router when the bubble is pushed in from an edge
      };
      // a short self-demo: the host nudges in one small, slow figure-8 (coverage follows), then rests where it started
      const demoMove = () => {
        const host = st.pos[0]; if (!host || demoRaf || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const bx = host.x, by = host.y, ax = bx + 26 > 400 ? -26 : 26, ay = by + 14 > 300 ? -14 : 14, ms = 3200, loops = 1, /* a small, slow nudge */ t0 = performance.now();
        demoHome = { n: host, x: bx, y: by };
        st.pos.forEach(n => (n.fresh = false));
        const ease = e => e * e * (3 - 2 * e); // each loop starts and ends slowly
        const frame = now => {
          const u = Math.min(loops, (now - t0) / ms), a = Math.PI * 2 * (Math.floor(u) + ease(u - Math.floor(u)));
          const done = u >= loops;
          host.x = done ? bx : bx + ax * Math.sin(a); host.y = done ? by : by + ay * .5 * Math.sin(2 * a);
          drawDyn(done ? false : 0); placeHint();
          if (done) {
            demoRaf = 0; demoHome = null;
            // the nudge is over: let the hint go too (fade out shortly after the router settles)
            const el = hintEl;
            setTimeout(() => { if (el && el === hintEl) { el.classList.add('q-hint-out'); setTimeout(() => { if (el === hintEl) hideHint(); }, 300); } }, 700);
          } else demoRaf = requestAnimationFrame(frame);
        };
        demoRaf = requestAnimationFrame(frame);
      };
      const showHint = () => {
        if (!opts.draggable || hintEl) return;
        const host = st.pos[0]; if (!host) return;
        // place from the plan coordinates (not the element box, which moves during the drop-in animation)
        hintEl = document.createElement('div');
        hintEl.className = 'q-hint q-hint-above';
        hintEl.innerHTML = '<span class="q-hint-hand" aria-hidden="true">☝</span><span><b>拖曳裝置試試看</b>訊號範圍會跟著變化</span><button type="button" aria-label="關閉提示">✕</button>';
        hintEl.querySelector('button').onclick = () => { hideHint(); try { localStorage.setItem(HINT_KEY, '1'); } catch (e) { /* ignore */ } };
        root.appendChild(hintEl);
        placeHint(); demoMove();
      };
      if (opts.draggable) {
        svg.addEventListener('pointerdown', ev => { if (ev.target.closest('.hs-node.drag')) { hideHint(); try { localStorage.setItem(HINT_KEY, '1'); } catch (e) { /* ignore */ } } });
        root.addEventListener('click', e => { if (e.target.closest('[data-vf], [data-flat]')) hideHint(); });
        let seen = false; try { seen = localStorage.getItem(HINT_KEY) === '1'; } catch (e) { /* ignore */ }
        // intro (arriving from the questionnaire): the home rises from the floor, devices drop in, clouds spread, then the hint
        if (opts.intro) {
          svg.classList.add('scene-intro');
          setTimeout(() => svg.classList.remove('scene-intro'), 2600);
          setTimeout(showHint, 2650); // after the intro classes are gone (the demo redraws the devices)
        } else if (!seen) setTimeout(showHint, 400);
      }
      if (opts.draggable) {
        // drag a device: screen point → house floor coords (inverse of p at z=3); clouds and coverage follow
        const toHouse = ev => {
          const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
          const q = pt.matrixTransform(svg.getScreenCTM().inverse());
          let x, y;
          if (st.flat) { x = (q.x - 112) / 1.2; y = q.y - 160 + 3 * .12; }
          else { const a = (q.x - 326) / .91, b = (q.y - 194 + 3 * .85) / .40; x = (a + b) / 2; y = (b - a) / 2; }
          return { x: Math.max(14, Math.min(406, x)), y: Math.max(14, Math.min(306, y)) };
        };
        let drag = null;
        svg.addEventListener('pointerdown', ev => {
          const g = ev.target.closest('.hs-node.drag'); if (!g) return;
          stopDemo(true); drag = +g.dataset.i; svg.setPointerCapture(ev.pointerId); svg.classList.add('dragging'); ev.preventDefault();
        });
        svg.addEventListener('pointermove', ev => {
          if (drag === null) return;
          Object.assign(st.pos[drag], toHouse(ev)); st.pos[drag].fresh = false;
          drawDyn(drag);
        });
        const end = () => { if (drag === null) return; drag = null; svg.classList.remove('dragging'); drawDyn(false); };
        svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
      }
      return {
        setNote,
        // replay the drop-in (used when the user picks another set or model)
        drop() { svg.classList.remove('scene-drop'); void svg.getBBox(); svg.classList.add('scene-drop'); clearTimeout(this._t); this._t = setTimeout(() => svg.classList.remove('scene-drop'), 1100); },
        update(c) {
          if (!opts.draggable) zoomTo(c.ping);
          const before = cfg.p.slice();
          const sig = JSON.stringify([c.floorUnits, c.names, c.floors]);
          if (sig !== st.sig) { st.sig = sig; st.posBy = {}; }
          const prevFloors = cfg.floors;
          Object.assign(cfg, c);
          const li = layoutIndex(cfg.ping);
          if (li !== (st.layout || 0)) { st.layout = li; drawHouse(); if (primed) { svg.classList.remove('plan-swap'); void svg.getBBox(); svg.classList.add('plan-swap'); } }
          st.allowLit = primed;
          if (!primed) { primed = true; drawStatic(); return; }
          // 1_010 picking 1 層 / 2 層 / …: show the new top floor, sliding the same way as the floor buttons
          const fromVf = st.vf || 0, toVf = cfg.floors - 1, floorsChanged = !opts.draggable && cfg.floors !== prevFloors;
          if (floorsChanged) st.vf = toVf;
          drawStatic();
          if (floorsChanged && toVf !== fromVf) floorSlide(toVf > fromVf);
          if (opts.draggable) placeHint();
        },
      };
    }
    drawHouse(); play(0);
    return { setMode(m) { if (m === st.mode || !DEMOS[m]) return; st.mode = m; play(0); } };
  }
  window.FPWHomeScene = { mount, estimateCoverage, layoutName: ping => LAYOUTS[layoutIndex(ping)].name,
    // shared with the 3D background (home-scene-3d.js), which falls back to this 2D drawing
    _data: { LAYOUTS, USE_ROOMS, DEMOS, CARDS, STEP_MS, layoutIndex } };
})();
