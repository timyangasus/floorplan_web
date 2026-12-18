(function () {
  const E = window.FPW_ENGINE;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ── State (per-viewer convenience only; works without storage) ──
  const STORE = 'fpw_flow_state';
  const initial = () => ({ p: [0], top: 0, s: [], styles: [], brands: [], tiers: [], bBrands: [], bTiers: [], mSort: 'fit', bSort: 'fit', includeTravel: false, area: 30 * 3.3058, areaUnit: 'ping', floors: 2, bh: 'wired', country: 'TW', sort: 'balanced', bundleId: null, modelId: null, seededKey: null, decisionsSeen: {}, prefsDone: false, brandOn: false, tierOn: false });
  let state = initial();
  try { Object.assign(state, JSON.parse(localStorage.getItem(STORE)) || {}); } catch (e) { /* ignore */ }
  state.brands = (state.brands || []).filter(b => ['ASUS', 'ROG', 'TUF'].includes(b));
  if (!Array.isArray(state.styles)) state.styles = state.style && state.style !== 'none' ? [state.style] : [];
  delete state.style;
  state.bBrands = (state.bBrands || []).filter(b => ['ASUS', 'ROG', 'TUF'].includes(b)); state.bTiers = state.bTiers || []; state.mSort = state.mSort || 'fit'; state.bSort = state.bSort || 'fit';
  if (state.brands.length) state.brandOn = true;
  if ((state.tiers || []).length) state.tierOn = true;
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* ignore */ } };

  function engineInput() {
    return { p: state.p, s: state.s, top: state.p.includes(state.top) ? state.top : state.p[0], style: state.styles.length === 2 ? 'both' : state.styles[0] || 'none', modelBrands: state.brands, bundleBrands: state.bBrands, modelTiers: state.tiers, bundleTiers: state.bTiers, includeTravel: state.includeTravel, country: state.country, area: state.area, floors: state.floors, sort: 'balanced', bh: state.bh };
  }
  function results() {
    const c = E.catalog(), u = engineInput();
    // each list has its own sort (PM spec §20): fit = 建議排序, cost = 較低參考成本優先
    const calc = E.calculate(c, { ...u, sort: state.bSort === 'cost' ? 'cost' : 'balanced' });
    // bundles = Top 10 shown in the list; allBundles = every valid combination (for trying any ranked model).
    return { u, models: E.modelRank(c, { ...u, sort: state.mSort === 'cost' ? 'cost' : 'balanced' }), bundles: calc.rows, allBundles: calc.all };
  }
  const PING = 3.3058; // 1 坪 = 3.3058 m²
  const areaText = m2 => (state.areaUnit === 'ping' ? `${(m2 / PING).toFixed(1).replace(/\.0$/, '')} 坪` : `${Math.round(m2)} m²`);
  const bundleKey = b => b.r.id + '|' + (b.N > 1 ? b.n.id : '') + '|' + b.N;
  function currentBundle(bundles) {
    return bundles.find(b => bundleKey(b) === state.bundleId) || bundles[0] || null;
  }

  // ── Icons ──
  const I = {
    plans: '<svg viewBox="0 0 24 24"><rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3.5h6v1"/><path d="M8.5 10l1.3 1.3L12 9M8.5 15l1.3 1.3L12 14M14 10.3h2.5M14 15.3h2.5"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7v8.5a.5.5 0 0 1-.5.5H15v-6H9v6H4.5a.5.5 0 0 1-.5-.5z"/></svg>',
    prefs: '<svg viewBox="0 0 24 24"><path d="M6 4v6M6 14v6M12 4v2M12 10v10M18 4v10M18 18v2M4 12h4M10 8h4M16 16h4"/></svg>',
    rank: '<svg viewBox="0 0 24 24"><path d="M5 20v-6M12 20V6M19 20v-9M3 20h18"/></svg>',
    plan: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><path d="M3.5 11h7v8.5M14 4.5v6h6.5M10.5 14H8"/></svg>',
    admin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>',
    help: '<svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14v3a2 2 0 0 0 2 2h1v-6H6a2 2 0 0 0-2 2zM20 14v3a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2z"/></svg>',
    account: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3.2"/><path d="M6.2 18.4a6.5 6.5 0 0 1 11.6 0"/></svg>',
    wifi: '<svg viewBox="0 0 24 24"><path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.2" r=".9"/></svg>',
    game: '<svg viewBox="0 0 24 24"><path d="M7 9h10a4 4 0 0 1 4 4v1.5a2.5 2.5 0 0 1-4.6 1.4L15 14H9l-1.4 1.9A2.5 2.5 0 0 1 3 14.5V13a4 4 0 0 1 4-4zM8 11.5v3M6.5 13h3M15.5 12.5h.01M17.5 14h.01"/></svg>',
    work: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 17v3"/></svg>',
    stream: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="13" rx="2"/><path d="m10 9 5 2.5-5 2.5z"/></svg>',
    live: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2.5"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.6 4.6a10.5 10.5 0 0 0 0 14.8M19.4 4.6a10.5 10.5 0 0 1 0 14.8"/></svg>',
    smart: '<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7v9H4z"/><circle cx="12" cy="14" r="2"/><path d="M12 16v2"/></svg>',
    router: '<svg viewBox="0 0 24 24"><rect x="3" y="13" width="18" height="6" rx="1.5"/><path d="M7 13 5 5M17 13l2-8M7 16h.01M10 16h.01"/></svg>',
    cart: '<svg viewBox="0 0 24 24"><path d="M3 4h2l2.4 11h10.2L20 7H6.2"/><circle cx="9" cy="19.5" r="1.2"/><circle cx="17" cy="19.5" r="1.2"/></svg>',
  };
  const primaryIcons = [I.wifi, I.game, I.work, I.stream, I.live, I.smart];

  // Recommendation model id → floor plan app catalog model name
  const FP_MODEL = { 'BT8': 'BT8', 'GT-BE98': 'GT-BE98', 'GT-BE19000AI': 'GT-BE19000AI', 'TUF-AX6000': 'TUF-BE6500', 'RT-AX86U Pro': 'RT-AX86U_Pro', 'PRT-BE5000': 'PRT-BE59', 'RT-BE58 Go': 'RT-BE58_Go', 'RT-AX57 Go': 'PRT-AX57_Go', 'BD4 Outdoor': 'BD4_OD', 'BD5 Outdoor': 'BD4_OD' };
  const fpModel = id => FP_MODEL[id] || 'BT8';
  // Product icons: same ASUS CDN the floor plan app already uses.
  const PRODUCT_IMG = { 'BT8': 'ZenWiFi_BT8', 'GT-BE98': 'GT-BE98', 'GT-BE19000AI': 'GT-BE19000AI', 'TUF-AX6000': 'TUF-AX6000', 'RT-AX86U Pro': 'RT-AX86U_Pro', 'PRT-BE5000': 'PRT-BE5000', 'RT-BE58 Go': 'RT-BE58_Go', 'RT-AX57 Go': 'RT-AX57_Go', 'BD4 Outdoor': 'ZenWiFi_BD4_Outdoor', 'BD5 Outdoor': 'ZenWiFi_BD5_Outdoor' };
  // Buy entry: cart icon button (the secondary path, ~30% of users).
  const cartBtn = (attrs, extra = '') => `<button class="cart-btn ${extra}" ${attrs} title="前往購買" aria-label="前往購買">${I.cart}</button>`;
  function setBuy(kind, id) { state.buy = { kind, id }; save(); }
  // Recommendation rank as a star tag (language neutral): #1 filled orange, others outlined.
  const rankTag = n => `<span class="tag ${n === 1 ? 'tag-rank1' : 'tag-rank'}" title="推薦 ${n}">★${n}</span>`;
  const productImg = id => 'https://nw-dlcdnet.asus.com/plugin/productIcons/' + (PRODUCT_IMG[id] || id.replace(/ /g, '_')) + '.png';

  // ── Screens ──
  const SCREENS = [
    { id: 'home', code: '0_010', rail: 'home', description: '首頁（v2.5 樣式）：左側標題＋兩種開始方式（需求分析與推薦／自行配置與模擬），右側自動播放的上下兩列示意動畫（上：步驟說明與 3D／2D；下：住宅圖＋介面卡）：每步有進度條、模擬游標拖曳設備與小型介面卡，非實際操作，可切 3D／2D', render: renderHome },
    { id: 'home-size', code: '1_010', rail: 'prefs', description: '偏好 1/2（v2.5 版型）：先認識你的家（面積、樓層、回程、地區），右側住宅同步樓層與估算台數', render: renderHomeSize },
    { id: 'needs', code: '1_020', rail: 'prefs', description: '偏好 2/2（v2.5 版型）：使用情境（★ 最重要的是）＋你還在意什麼，右側住宅出現對應圖示', render: renderNeeds },
    { id: 'results', code: '2_010', rail: 'rank', description: '推薦結果：品牌／產品定位快速篩選＋機種排行＋配置套組，看到即完成；可在我家試擺（約 70%）或購物車前往購買（約 30%）', render: renderResults },
    { id: 'model', code: '2_020', rail: 'rank', description: '機種詳情：規格、功能與需求適配度，可前往購買或試擺', render: renderModel },
    { id: 'exit', code: '2_030', rail: 'rank', description: '購買（約 30%）：列出所選配置，按鈕開新分頁前往 ASUS 線上購物', render: renderExit },
    { id: 'floorplan', code: '3_010', rail: 'plan', description: 'Floor plan 操作環境（約 70%）：自動存成方案；「試其他套組」右側選單直接替換本方案裝置，「重置擺放」讓機器回預設位置', render: renderFloorplan },
    { id: 'plans', code: '4_010', rail: 'plans', description: '我的規劃紀錄：需求分析與推薦（每次查看推薦一筆）在前、自行配置與模擬（每個平面圖方案一張卡，含從推薦試擺的方案；換裝置更新同一張卡）', render: renderPlans },
  ];
  const screenById = Object.fromEntries(SCREENS.map(s => [s.id, s]));

  // ── Demo decisions ──
  // Demo branch decisions (none at the moment: the results page offers both paths itself).
  const DECISIONS = {};
  let decisions = [];

  function go(id) { location.hash = id; }

  // ── Rail ──
  // The rail holds global destinations only; the planning flow itself is linear (see stepper).
  let lastRail = null;
  function renderRail(active) {
    lastRail = active;
    // 依 RD 版：左上 logo＋品牌（點了回首頁）；右上「我的規劃紀錄」、語言、深淺色
    $('rail').innerHTML = `<button class="tb-brand" data-to="home" aria-label="ASUS Signal Plan 首頁"><span class="tb-logo">${I.wifi || '<svg viewBox="0 0 24 24"><path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.2a9.5 9.5 0 0 1 13 0M8.6 15.4a5 5 0 0 1 6.8 0"/><circle cx="12" cy="18.6" r="1.1"/></svg>'}</span><b>Signal Plan</b><small>ASUS</small></button>`;
    $('rail').querySelector('[data-to]').onclick = () => go('home');
    const acts = $('tbActs');
    acts.innerHTML = `<button class="tb-pill${active === 'plans' ? ' on' : ''}" data-to="plans" aria-label="我的規劃紀錄${hasNewPlans() ? '（有新資料）' : ''}">${I.plans}<span>我的規劃紀錄</span>${hasNewPlans() ? '<span class="rail-dot"></span>' : ''}</button>
      <button class="tb-round" id="tbHelp" aria-label="使用說明" title="使用說明"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6"/><circle cx="12" cy="17" r=".6"/></svg></button>
      <button class="tb-round" id="railSettings" aria-label="設定" aria-haspopup="dialog" title="設定（語言、外觀主題）">${I.admin}</button>`;
    acts.querySelector('[data-to]').onclick = () => go('plans');
    $('railSettings').onclick = e => { e.stopPropagation(); toggleSettings(); };
    $('tbHelp').onclick = () => toast('示意：開啟使用說明');
  }
  // 設定: app-wide preferences (moved here from the editor's own rail: 深淺色、語言) + 後台 link.
  const SETTINGS = { theme: '淺色', lang: '繁體中文', unit: '公制' };
  try { Object.assign(SETTINGS, JSON.parse(localStorage.getItem('fpw_settings')) || {}); } catch (e) { /* ignore */ }
  function toggleSettings(force) {
    let pop = $('setPop');
    if (pop || force === false) { if (pop) pop.remove(); return; }
    pop = document.createElement('div');
    pop.className = 'set-pop'; pop.id = 'setPop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', '設定');
    const seg = (k, opts) => `<div class="seg seg-sm">${opts.map(o => `<button data-set="${k}" class="${SETTINGS[k] === o ? 'on' : ''}">${o}</button>`).join('')}</div>`;
    pop.innerHTML = `<h3>設定</h3>
      <div class="set-row"><span>語言</span><select data-set-lang>${['繁體中文', 'English', '简体中文', '日本語'].map(o => `<option${SETTINGS.lang === o ? ' selected' : ''}>${o}</option>`).join('')}</select></div>
      <div class="set-row"><span>外觀主題</span>${seg('theme', ['淺色', '深色', '跟隨系統'])}</div>
      <div class="set-row"><span>長度單位</span>${seg('unit', ['公制', '英制'])}</div>
      <button class="set-link" data-href="router_recommendation_wireframe%201.html"><span>後台：機種資料與權重</span><span>↗</span></button>`;
    document.body.appendChild(pop);
    const r = $('railSettings').getBoundingClientRect();
    pop.style.left = Math.max(10, r.right - pop.offsetWidth) + 'px';
    pop.style.top = (r.bottom + 8) + 'px';
    const keep = () => { try { localStorage.setItem('fpw_settings', JSON.stringify(SETTINGS)); } catch (e) { /* ignore */ } };
    pop.querySelectorAll('[data-set]').forEach(b => (b.onclick = () => {
      SETTINGS[b.dataset.set] = b.textContent; keep();
      pop.querySelectorAll(`[data-set="${b.dataset.set}"]`).forEach(x => x.classList.toggle('on', x === b));
      toast(`示意：${b.dataset.set === 'theme' ? '外觀' : '長度單位'}已設為「${b.textContent}」`);
    }));
    pop.querySelector('[data-set-lang]').onchange = e => { SETTINGS.lang = e.target.value; keep(); toast(`示意：語言已設為「${e.target.value}」`); };
    pop.querySelector('[data-href]').onclick = e => window.open(e.currentTarget.dataset.href, '_blank');
  }
  document.addEventListener('click', e => { if ($('setPop') && !e.target.closest('#setPop, #railSettings')) toggleSettings(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('setPop')) toggleSettings(false); });

  // A fresh round of planning: default answers and a new round id, so it always makes a new
  // 推薦紀錄 (saved records/plans stay as they are).
  function startFresh() { needRoom('rec').then(ok => ok && startFreshNow()); }
  function startFreshNow() {
    capturePlan();
    const d = initial();
    PREF_KEYS.forEach(k => (state[k] = d[k]));
    state.round = 'r' + Date.now();
    Object.assign(state, { prefsDone: false, bundleId: null, newPlanFrom: null, inProgress: false, editingRecId: null });
    save(); go('home-size');
  }

  // The two ways in (推薦機種 / 居家配置), shared by 首頁 and 我的規劃's empty state.
  let tryReturn = null; // page to stay on while the 居家配置 dialog is open
  // The two ways to start (text from the v2.5 concept). Hover/focus also switches the home demo block.
  const ROUTE_ICON = {
    rec: '<svg viewBox="0 0 26 26"><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="m20 16 .8 2.2L23 19l-2.2.8L20 22l-.8-2.2L17 19l2.2-.8Z"/></svg>',
    plan: '<svg viewBox="0 0 26 26"><path d="m3 9 9-6 9 6v12H3Z"/><path d="M9 21v-8h6v8M7 9h10"/></svg>',
  };
  function homeChoices() {
    const route = (id, k, title, desc, tag, on) => `<button class="route${on ? ' active' : ''}" id="${id}" data-demo="${k}"><span class="route-ico">${ROUTE_ICON[k]}</span><span class="route-text"><strong>${title}</strong><small>${desc}</small></span><span class="route-id">${tag}</span></button>`;
    return `<div class="routes">
        ${route('start', 'rec', '需求分析與推薦', '根據住宅與使用需求，推薦機種排行與配置套組。', '從需求開始', true)}
        ${route('startPlan', 'plan', '自行配置與模擬', '從 10 款示範機種挑選設備與台數，看看訊號如何覆蓋。', '從空間開始', false)}
      </div>`;
  }
  function bindChoices(el) {
    el.querySelectorAll('#start, [data-go-rec]').forEach(b => (b.onclick = startFresh));
    el.querySelectorAll('#startPlan, [data-go-plan]').forEach(b => (b.onclick = () => { tryReturn = location.hash || '#home'; go('try'); }));
  }

  // ── 0_010 Home ──
  function renderHome(el) {
    el.innerHTML = `<div class="home2">
      <section class="home2-left">
        <div class="home2-brand"><span class="home2-brand-mark">ASUS</span><i class="home2-brand-sep" aria-hidden="true"></i><span class="home2-brand-name">Signal Plan</span></div>
        <div class="home2-eyebrow">PLAN YOUR PERFECT WI-FI</div>
        <h1 class="home2-title">你的空間，<br><span>理想的連線</span></h1>
        <p class="home2-intro">找到適合你家的 Wi-Fi 配置。<br>從需求出發，或直接探索設備的最佳位置。</p>
        ${homeChoices()}
      </section>
      <section class="home2-demo" id="homeDemo" aria-label="功能特色展示"></section>
    </div>`;
    bindChoices(el);
    // Right side: demo block showing the selling points of the hovered start.
    const demo = window.FPWHomeScene ? window.FPWHomeScene.mount($('homeDemo')) : null;
    el.querySelectorAll('.route').forEach(b => {
      const pick = () => { el.querySelectorAll('.route').forEach(x => x.classList.toggle('active', x === b)); if (demo) demo.setMode(b.dataset.demo); };
      b.addEventListener('mouseenter', pick); b.addEventListener('focus', pick);
    });
  }


  // Questionnaire pages: questions left, the v2.5 house scene right (illustration that stays put).
  function withScene(el, sub, extra = {}) {
    const page = el.querySelector('.page'), main = document.createElement('div'), vis = document.createElement('section');
    main.className = 'q-main';
    while (page.firstChild) main.appendChild(page.firstChild);
    vis.className = 'home2-demo q-visual';
    vis.setAttribute('aria-label', '住宅示意');
    page.classList.add('q-split');
    page.append(main, vis);
    const scene = window.FPWHomeScene ? window.FPWHomeScene.mount(vis, { ...extra, static: true, icons: primaryIcons, title: '規劃，從認識你的家開始', sub: sub || sceneSub() }) : null;
    syncScene(scene);
    return scene;
  }
  // Units the engine would suggest for the current answers (top bundle), so the scene matches the results page.
  function estUnits() {
    try { const b = results().bundles[0]; if (b) return b.N; } catch (e) { /* fall back below */ }
    return Math.max(state.floors, Math.ceil(state.area / PING / 25));
  }
  const sceneSub = () => state.area > 0 ? `${areaText(state.area)}${window.FPWHomeScene ? ' · ' + window.FPWHomeScene.layoutName(state.area / PING) : ''} · ${state.floors} 層 · 估算 ${estUnits()} 台` : '請先完成室內面積';
  function syncScene(scene) {
    if (!scene) return;
    scene.update({ p: state.p, top: state.top, floors: state.floors, n: state.area > 0 ? estUnits() : 1, ping: state.area / PING });
    scene.setNote('規劃，從認識你的家開始', sceneSub());
  }

  // v2.5 panel layout for the questionnaire (2 steps, chips, step dots, full-width button).
  const BACK_ICO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>';
  const v25Head = (step, title, intro, back) => `<button class="v25-back" id="back">${BACK_ICO}${back}</button>
      <div class="v25-eyebrow">FIND YOUR FIT</div><h2 class="v25-h2">${title}</h2><p class="v25-intro">${intro}</p>
      <div class="v25-steps"><i class="on"></i><i class="${step > 1 ? 'on' : ''}"></i></div>`;
  const v25Chip = (attr, label, on, small) => `<button class="v25-choice${small ? ' small' : ''}${on ? ' selected' : ''}" aria-pressed="${on}" ${attr}>${label}</button>`;
  const v25Seg = (attr, opts, cur) => `<div class="v25-seg">${opts.map(([v, l]) => `<button class="${cur === v ? 'selected' : ''}" aria-pressed="${cur === v}" ${attr}="${v}">${l}</button>`).join('')}</div>`;

  // ── 1_010 先認識你的家 ──
  function renderHomeSize(el) {
    el.innerHTML = `<div class="page"><div class="v25">${v25Head(1, '先認識你的家', '室內面積與各樓層，用來估算需要的設備台數。', '上一頁')}
      <div id="form"></div><button class="v25-primary" id="next"></button></div></div>`;
    const scene = withScene(el, null, { noDevices: true });
    const quick = () => (state.areaUnit === 'm2' ? [66, 99, 132, 165, 198] : [20, 30, 40, 50, 60]);
    const shown = () => (state.areaUnit === 'ping' ? +(state.area / PING).toFixed(1) : +state.area.toFixed(1));
    // the other unit, next to the input (坪 ↔ m²)
    const sumText = () => state.area > 0 ? (state.areaUnit === 'ping' ? `≈ ${state.area.toFixed(1)} m²` : `≈ ${(state.area / PING).toFixed(1)} 坪`) : '';
    const refresh = () => {
      $('areaSum').textContent = sumText();
      $('quick').querySelectorAll('[data-q]').forEach(b => b.classList.toggle('selected', state.area > 0 && Math.abs(shown() - +b.dataset.q) < 1e-9));
      $('next').disabled = !(state.area > 0);
      $('next').textContent = state.area > 0 ? '下一步：使用需求' : '請先完成室內面積';
      syncScene(scene);
    };
    // Three groups: area (input + unit + common sizes) / floors / backhaul + region side by side.
    const draw = () => {
      const un = state.areaUnit === 'ping' ? '坪' : 'm²';
      $('form').innerHTML = `<section class="hs-sec">
          <span class="v25-label">室內實際使用面積</span>
          <p class="hs-hint">需要 WiFi 覆蓋的室內面積，不含公設、車位；多樓層填各層合計。</p>
          <div class="hs-area">
            <div class="hs-input"><input id="area" type="number" min="0.01" step="any" inputmode="decimal" placeholder="輸入面積" value="${state.area > 0 ? shown() : ''}" aria-label="室內合計面積">${v25Seg('data-unit', [['ping', '坪'], ['m2', 'm²']], state.areaUnit)}</div>
            <span class="hs-conv" id="areaSum" aria-live="polite"></span>
          </div>
          <div class="hs-quick" id="quick"><span>常見</span>${quick().map(v => `<button class="hs-q" data-q="${v}">${v} ${un}</button>`).join('')}</div>
        </section>
        <section class="hs-sec">
          <span class="v25-label" id="flLbl">你家有幾層？</span>
          <div class="hs-step-row">
            <div class="hs-step" role="group" aria-labelledby="flLbl">
              <button data-fs="-1" aria-label="少一層" ${state.floors <= 1 ? 'disabled' : ''}>−</button>
              <output aria-live="polite"><b>${state.floors}</b> 層</output>
              <button data-fs="1" aria-label="多一層" ${state.floors >= 6 ? 'disabled' : ''}>＋</button>
            </div>
            <p class="hs-hint">共 ${state.floors} 層${state.floors > 1 ? '，右側可逐層預覽' : ''}</p>
          </div>
        </section>
        <section class="hs-sec hs-two">
          <div><span class="v25-label">回程<span class="opt">主機與 Node 怎麼連</span></span>${v25Seg('data-bh', [['wired', '有線'], ['wireless', '無線']], state.bh)}</div>
          <div><span class="v25-label">購買地區</span><select class="v25-select" id="country"><option value="TW">台灣</option><option value="CN">中國</option><option value="DE">歐洲 · 德國</option><option value="US">美洲 · 美國</option></select></div>
          <p class="hs-hint hs-span">目前只有台灣有可推薦機種與價表。</p>
        </section>`;
      $('country').value = state.country;
      $('form').querySelectorAll('[data-unit]').forEach(b => (b.onclick = () => { state.areaUnit = b.dataset.unit; save(); draw(); }));
      $('form').querySelectorAll('[data-fs]').forEach(b => (b.onclick = () => { state.floors = Math.min(6, Math.max(1, state.floors + +b.dataset.fs)); save(); draw(); const nb = $('form').querySelector(`[data-fs="${b.dataset.fs}"]`); if (nb && !nb.disabled) nb.focus(); }));
      $('form').querySelectorAll('[data-q]').forEach(b => (b.onclick = () => { const v = +b.dataset.q; state.area = state.areaUnit === 'ping' ? v * PING : v; save(); $('area').value = v; refresh(); }));
      $('form').querySelectorAll('[data-bh]').forEach(b => (b.onclick = () => { state.bh = b.dataset.bh; save(); draw(); }));
      $('area').oninput = () => { const v = +$('area').value; state.area = v > 0 ? (state.areaUnit === 'ping' ? v * PING : v) : 0; save(); refresh(); };
      $('country').onchange = () => { state.country = $('country').value; save(); };
      refresh();
    };
    draw();
    $('back').onclick = () => go('home');
    $('next').onclick = () => {
      if (!(state.area > 0)) return toast('請先完成室內面積');
      if (!state.prefsDone) { state.inProgress = true; save(); }
      go('needs');
    };
  }

  // ── 1_020 你怎麼使用網路？（使用情境＋你還在意什麼）──
  function renderNeeds(el) {
    el.innerHTML = `<div class="page"><div class="v25">${v25Head(2, '你怎麼使用網路？', '選擇使用情境，對應的功能會自動納入評估。', '上一步')}
      <div id="form"></div><button class="v25-primary" id="next"></button><button class="v25-back" id="back2" style="margin-top:14px">${BACK_ICO}上一步</button></div></div>`;
    const scene = withScene(el);
    const draw = () => {
      if (!state.p.includes(state.top)) state.top = state.p[0];
      let h = `<span class="v25-label">使用情境<span class="opt">可複選</span></span><div class="v25-choices">${E.primaryNames.map((n, i) => v25Chip(`data-p="${i}"`, n, state.p.includes(i))).join('')}</div>`;
      if (state.p.length > 1) h += `<span class="v25-mini">最重要的是</span><div class="v25-choices">${state.p.map(i => `<button class="v25-choice small v25-star${state.top === i ? ' selected' : ''}" aria-pressed="${state.top === i}" data-top="${i}">${state.top === i ? '★' : '☆'} ${E.primaryNames[i]}</button>`).join('')}</div>`;
      h += `<span class="v25-label">你還在意什麼？<span class="opt">選填</span></span><div class="v25-choices">${E.secondaryNames.map((n, i) => v25Chip(`data-s="${i}"`, n, state.s.includes(i), true)).join('')}${v25Chip('data-travel', '納入旅行系列', state.includeTravel, true)}</div>`;
      if (state.s.includes(4)) h += `<span class="v25-mini">外觀偏好<span class="opt">可複選</span></span><div class="v25-choices">${[['quiet', '內置天線造型'], ['rgb', 'RGB 燈效']].map(([k, t]) => v25Chip(`data-style="${k}"`, t, state.styles.includes(k), true)).join('')}</div><p class="v25-hint">希望同時具備所選特徵；未選表示無特別偏好、不計分。</p>`;
      if (state.s.includes(7)) h += `<p class="v25-hint">宅外環境耐受：在機種排行作加分偏好；配置套組依實際戶外安裝位置檢查資格，不按戶外機種占比加分。</p>`;
      $('form').innerHTML = h;
      $('next').disabled = !state.p.length;
      $('next').textContent = state.p.length ? '查看推薦' : '請至少選擇一個使用情境';
      const f = $('form'), on = (sel, fn) => f.querySelectorAll(sel).forEach(b => (b.onclick = () => { fn(b); save(); draw(); }));
      on('[data-p]', b => { const i = +b.dataset.p; state.p = state.p.includes(i) ? state.p.filter(x => x !== i) : [...state.p, i].sort(); });
      on('[data-top]', b => { state.top = +b.dataset.top; });
      on('[data-s]', b => { const i = +b.dataset.s; state.s = state.s.includes(i) ? state.s.filter(x => x !== i) : [...state.s, i].sort(); if (i === 4) state.styles = state.s.includes(4) ? ['quiet'] : []; });
      on('[data-travel]', () => { state.includeTravel = !state.includeTravel; });
      on('[data-style]', b => { const v = b.dataset.style; state.styles = state.styles.includes(v) ? state.styles.filter(x => x !== v) : [...state.styles, v]; if (!state.styles.length) state.s = state.s.filter(x => x !== 4); });
      syncScene(scene);
    };
    draw();
    $('back').onclick = $('back2').onclick = () => go('home-size');
    $('next').onclick = () => {
      if (!state.p.length) return;
      if (!(state.area > 0)) { toast('請先完成室內面積'); return go('home-size'); }
      if (newRecNeeded() && !canAdd('rec')) return needRoom('rec').then(ok => ok && $('next') && $('next').onclick());
      state.bundleId = null; state.prefsDone = true; if (state.seededKey === 'blank') state.seededKey = null; save(); try { sessionStorage.setItem('fpw_intro', '1'); } catch (e) { /* ignore */ } go('results');
    };
  }


  // ── 2_010 Results（v2.5 版型：左側「推薦配置套組／推薦機種排行」兩個 tab，預設套組；右側住宅圖顯示所選套組）──
  const BRANDS = ['ASUS', 'ROG', 'TUF'], TIERS = ['入門', '中階', '高階'];
  const RS_FILTERS = { brand: ['brands', BRANDS], tier: ['tiers', TIERS], bbrand: ['bBrands', BRANDS], btier: ['bTiers', TIERS] };
  let rsTab = 'bundle', rsFilterOpen = false; // filters start folded (PM: less on screen) // 推薦配置套組 / 推薦機種排行 tabs; opens on the bundles
  function renderResults(el) {
    const { u, models, bundles, allBundles } = results();
    const bestFor = id => allBundles.find(b => b.r.id === id) || null;
    const tried = state.newPlanFrom ? new Map() : new Map(triedPlans(prefsOf()).map(x => [x.bundleId, x]));
    const tryLabel = b => (b && tried.has(bundleKey(b)) ? '開啟方案' : '在我家試擺');
    if (u.country === 'TW') recordRecommendation(models, bundles);
    if (state.inProgress) { state.inProgress = false; save(); }
    const sel = currentBundle(bundles);
    let ctaBundle = sel;
    const label = b => `${esc(b.r.id)}${b.N > 1 ? `＋${esc(b.n.id)}` : ''}`;
    // which one is the host and which one is the node
    const roleLabel = b => `<span class="rs-role">主機</span>${esc(b.r.id)}${b.N > 1 ? `<span class="rs-plus">＋</span><span class="rs-role node">節點</span>${esc(b.n.id)}` : ''}`;
    const req = [areaText(u.area), `${u.floors} 層`, u.p.map(i => E.primaryNames[i] + (i === u.top && u.p.length > 1 ? '★' : '')).join('、'), ...u.s.map(i => E.secondaryNames[i])].filter(Boolean).join(' · ');
    const chips = (g, opts, cur, name) => `<div class="rs-row"><span class="rs-lbl">${name}</span><div class="rs-chips"><button class="rs-chip${cur.length ? '' : ' on'}" data-f="${g}" data-v="">全部</button>${opts.map(([v, t]) => `<button class="rs-chip${cur.includes(v) ? ' on' : ''}" data-f="${g}" data-v="${v}">${t}</button>`).join('')}</div></div>`;
    const sortSeg = (k, opts, cur, extra = '') => `<div class="rs-row rs-row-sort"><span class="rs-lbl">排序方式</span><div class="rs-chips">${v25Seg(`data-sort-${k}`, opts, cur)}${extra}</div></div>`;
    // filters + sort as one aligned panel (label column | options); the long rules fold into 「篩選與排序說明」
    // filters + sort fold behind one 「篩選與排序」 line (summary shows what is set); the rules sit inside it
    const panel = (rows, note, sum) => `<details class="rs-filter"${rsFilterOpen ? ' open' : ''}><summary><span>篩選與排序</span><em>${sum}</em></summary><div class="rs-panel">${rows}</div><p class="rs-note">${note}</p></details>`;
    const fSum = (picked, sortName) => [picked.length ? picked.join('、') : '全部', sortName].join(' · ');
    const brandOpts = BRANDS.map(v => [v, v]), tierOpts = TIERS.map(v => [v, E.tierNames[v]]);
    const spec = m => [`WiFi ${m.wifi}`, `${m.bands} 頻`, m.ai ? 'AI 核心' : '', m.special !== '無' ? m.special : ''].filter(Boolean).join(' · ');
    const bundleCard = (b, i) => `<article class="rs-card${sel && bundleKey(b) === bundleKey(sel) ? ' on' : ''}" data-pick="${i}" tabindex="0">
        <div class="rs-no">${String(i + 1).padStart(2, '0')}</div>
        <div class="rs-body"><h3>${roleLabel(b)}${b.boost || b.reserved ? '<span class="rs-promo">本期主打</span>' : ''}</h3>
          <span class="rs-line">共 ${b.N} 台${b.floorUnits.length > 1 ? ` · ${b.floorUnits.map((k, f) => `${f + 1}F ${k} 台`).join(' · ')}` : b.N > 1 ? ` · 1 主機＋${b.N - 1} 節點` : ''}</span>
        </div>
        <div class="rs-side">${covBox(covB(b))}</div>
        <div class="rs-actions"><button class="btn btn-sm btn-ghost" data-try="${i}">${tryLabel(b)}</button>${cartBtn(`data-buy-bundle="${i}"`)}</div>
      </article>`;
    // 機種榜：一型一筆、不顯示台數（spec §12.5）；右側是只放 1 台時的全屋覆蓋率
    // 覆蓋率：與右側住宅圖同一套算法（FPWHomeScene.estimateCoverage，裝置在預設位置時的全屋估計），所以選到的卡片
    // 和住宅圖數字一致；拖曳裝置後，選中卡片跟著住宅圖更新。沒有 3D 時退回面積模型（有效面積 ÷ 室內面積）
    const covFor = (floorUnits, areas) => {
      const S = window.FPWHomeScene;
      const r = S && S.estimateCoverage ? S.estimateCoverage({ floorUnits, areas, floorM2: u.area / u.floors, ping: u.area / PING }) : null;
      return r ? r.total : Math.min(100, Math.round(floorUnits.reduce((t, k, f) => t + k * (f === 0 ? areas[0] : areas[1]), 0) * .85 / Math.max(1, u.area) * 100));
    };
    const modelUnits = () => Array.from({ length: u.floors }, (_, f) => (f === 0 ? 1 : 0));
    const covB = b => covFor(b.floorUnits, [b.r.area, b.n.area]), covM = m => covFor(modelUnits(), [m.m.area, m.m.area]);
    const covBox = v => `<span class="rs-cov"><small>覆蓋率</small><b>${v}%</b></span>`;
    const modelCard = (m, i) => `<article class="rs-card rs-model" data-pickm="${i}" tabindex="0">
        <div class="rs-no">${i + 1}</div>
        <img class="rs-img" src="${productImg(m.id)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
        <div class="rs-body"><h3>${esc(m.id)}${m.active ? '<span class="rs-promo">本期主打</span>' : ''}</h3>
          <span class="rs-line">${spec(m.m)}</span>
        </div>
        <div class="rs-side">${covBox(covM(m))}</div>
        <div class="rs-actions">${bestFor(m.id) ? `<button class="btn btn-sm btn-ghost" data-try-model="${esc(m.id)}">${tryLabel(bestFor(m.id))}</button>` : ''}<button class="rs-detail" data-model="${esc(m.id)}">查看機種詳情</button>${cartBtn(`data-buy-model="${esc(m.id)}"`)}</div>
      </article>`;
    const B_SHOW = 3, M_SHOW = 3; // both lists: top 3, the rest folded
    el.innerHTML = `<div class="page"><div class="v25 rs">
      <button class="v25-back" id="back">${BACK_ICO}上一步</button>
      <div class="v25-eyebrow">CHOOSE. PLACE. COMPARE.</div>
      <div class="rs-title"><h2 class="v25-h2">為你的家推薦的設備</h2><button class="rs-edit" id="edit">修改需求</button></div>
      <p class="rs-req">你的需求：${esc(req)}</p>
      ${u.country !== 'TW' ? '<div class="card empty">此地區尚未建立價表與可推薦機種，請改選台灣。</div>' : `
      <div class="rs-tabs" role="tablist" aria-label="推薦內容">
        <button role="tab" id="rsTabB" aria-controls="rsSecB" aria-selected="${rsTab === 'bundle'}" class="${rsTab === 'bundle' ? 'on' : ''}" data-rs-tab="bundle">推薦配置套組<span>${bundles.length}</span></button>
        <button role="tab" id="rsTabM" aria-controls="rsSecM" aria-selected="${rsTab === 'model'}" class="${rsTab === 'model' ? 'on' : ''}" data-rs-tab="model">推薦機種排行<span>${models.length}</span></button>
      </div>
      <section class="rs-sec" id="rsSecB" role="tabpanel" aria-labelledby="rsTabB"${rsTab === 'bundle' ? '' : ' hidden'}>
        ${panel(chips('bbrand', brandOpts, state.bBrands, '主機品牌／系列') + chips('btier', tierOpts, state.bTiers, '主機產品定位') + sortSeg('b', [['fit', '建議排序'], ['cost', '較低整組參考成本優先']], state.bSort),
          `僅篩選主路由器；Node 依空間與需求搭配，可跨系列與定位。${state.bSort === 'cost' ? '成本排序：依整組參考成本由低到高（不顯示金額），主打不插隊。' : '建議排序：依需求適配、整組參考成本與本期主打加權。'}台數為面積模型估算（每層至少 1 台、最多 6 台），非實測保證。全屋覆蓋率依每台有效覆蓋面積與預設擺放位置估算，和右側住宅圖同步；拖曳裝置會更新。`, fSum([...state.bBrands, ...state.bTiers.map(v => E.tierNames[v])], state.bSort === 'cost' ? '成本優先' : '建議排序'))}
        ${bundles.length ? `<div class="rs-list">${bundles.slice(0, showBundles ? 10 : B_SHOW).map(bundleCard).join('')}</div>
        ${bundles.length > B_SHOW ? `<button class="rs-more" id="moreBundles">${showBundles ? '收起 ▴' : `查看全部 ${bundles.length} 組 ▾`}</button>` : ''}` : '<div class="card empty">沒有符合目前主機篩選的配置；請放寬篩選。</div>'}
      </section>
      <section class="rs-sec" id="rsSecM" role="tabpanel" aria-labelledby="rsTabM"${rsTab === 'model' ? '' : ' hidden'}>
        ${panel(chips('brand', brandOpts, state.brands, '品牌／系列') + chips('tier', tierOpts, state.tiers, '產品定位') + sortSeg('m', [['fit', '建議排序'], ['cost', '較低參考成本優先']], state.mSort, `<label class="rs-check"><input type="checkbox" id="travel" ${state.includeTravel ? 'checked' : ''}>納入旅行系列</label>`),
          `先選擇產品定位，再決定排列方式；成本排序只比較符合篩選條件的候選。${state.mSort === 'cost' ? '成本排序：依滿足室內面積所需的同型配置參考成本由低到高（並非單台售價、不顯示金額），主打與技術世代不插隊。' : '建議排序：本期主打 → 技術世代（WiFi＋AI 核心）→ 需求與成本綜合分；主打與技術世代優先會調整順位。'}機種排行代表優先考慮哪一型號，不代表一台就能覆蓋；覆蓋率＝只放 1 台時，全屋室內有多少比例收得到訊號（依有效覆蓋面積估算，非實測）。所需台數請看「推薦配置套組」。`, fSum([...state.brands, ...state.tiers.map(v => E.tierNames[v])], state.mSort === 'cost' ? '成本優先' : '建議排序'))}
        ${models.length ? `<div class="rs-list">${models.slice(0, showMoreModels ? 10 : M_SHOW).map(modelCard).join('')}</div>
        ${models.length > M_SHOW ? `<button class="rs-more" id="moreModels">${showMoreModels ? '收起 ▴' : `查看全部 ${models.length} 款 ▾`}</button>` : ''}` : '<div class="card empty">沒有符合目前品牌與定位篩選的機種；請放寬篩選。</div>'}
      </section>
      <p class="v25-hint">機種能力參考官方規格；有效覆蓋、混搭相容與定價為示範假設值，結果不顯示金額。</p>`}
    </div></div>`;
    // right: the home with the selected bundle (router + nodes per floor)
    // the scene's own button opens the real floor plan (3_010 居家配置) with the selected set
    let intro = false; try { intro = sessionStorage.getItem('fpw_intro') === '1'; sessionStorage.removeItem('fpw_intro'); } catch (e) { /* ignore */ }
    const scene = withScene(el, null, { draggable: true, intro, onCoverage: v => { const b = el.querySelector('.rs-card.on .rs-cov b'); if (b) b.textContent = v + '%'; }, action: { label: '進入居家配置 →', onClick: () => { pickBundle(ctaBundle || currentBundle(bundles)); go('floorplan'); } } });
    const show = b => {
      if (!scene) return;
      scene.update({ p: state.p, top: state.top, floors: state.floors, n: b ? b.N : 1, ping: state.area / PING, floorUnits: b ? b.floorUnits : null, names: b ? [b.r.id, b.N > 1 ? b.n.id : b.r.id] : null, areas: b ? [b.r.area, b.n.area] : null, floorM2: state.area / state.floors });
      scene.setNote(b ? `主機 ${b.r.id}${b.N > 1 ? ` ＋ 節點 ${b.n.id}` : ''}` : '推薦配置預覽', b ? `${areaText(state.area)} · ${state.floors} 層 · 共 ${b.N} 台${b.N > 1 ? `（1 主機＋${b.N - 1} 節點）` : ''}` : '沒有符合條件的配置');
    };
    // a ranked model: v2.5 starts the trial with 1 unit (the ranking never states unit counts; see the bundles for that)
    const showModel = m => {
      if (!scene) return;
      scene.update({ p: state.p, top: state.top, floors: state.floors, n: 1, ping: state.area / PING, floorUnits: Array.from({ length: state.floors }, (_, f) => (f === 0 ? 1 : 0)), names: [m.id, m.id], areas: [m.m.area, m.m.area], floorM2: state.area / state.floors });
      scene.setNote(`機種 ${m.id}`, '從 1 台開始試擺 · 所需台數請看「推薦配置套組」');
    };
    if (rsTab === 'model' && models[0]) { showModel(models[0]); ctaBundle = bestFor(models[0].id); } else show(sel);
    $('back').onclick = () => go('needs');
    $('edit').onclick = () => go('home-size');
    el.querySelectorAll('.rs-filter').forEach(d => (d.ontoggle = () => { rsFilterOpen = d.open; el.querySelectorAll('.rs-filter').forEach(x => { if (x !== d) x.open = d.open; }); }));
    el.querySelectorAll('[data-rs-tab]').forEach(b => (b.onclick = () => {
      if (rsTab === b.dataset.rsTab) return;
      rsTab = b.dataset.rsTab;
      el.querySelectorAll('[data-rs-tab]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
      $('rsSecB').hidden = rsTab !== 'bundle'; $('rsSecM').hidden = rsTab !== 'model';
      // the house follows the tab: the chosen set, or the top-ranked model
      if (rsTab === 'bundle') { show(ctaBundle = currentBundle(bundles)); el.querySelectorAll('[data-pick]').forEach(c => c.classList.toggle('on', bundles[+c.dataset.pick] === ctaBundle)); }
      else if (models[0]) { const c = el.querySelector('[data-pickm="0"]'); el.querySelectorAll('.rs-card').forEach(x => x.classList.toggle('on', x === c)); showModel(models[0]); ctaBundle = bestFor(models[0].id); }
      if (scene) scene.drop();
    }));
    el.querySelectorAll('[data-f]').forEach(b => (b.onclick = () => {
      const [key, all] = RS_FILTERS[b.dataset.f], v = b.dataset.v;
      if (!v) state[key] = [];
      else { const next = state[key].includes(v) ? state[key].filter(x => x !== v) : all.filter(x => state[key].includes(x) || x === v); state[key] = next.length === all.length ? [] : next; }
      state.brandOn = !!state.brands.length; state.tierOn = !!state.tiers.length;
      save(); rerenderKeepScroll();
    }));
    el.querySelectorAll('[data-sort-b]').forEach(b => (b.onclick = () => { state.bSort = b.dataset.sortB; save(); rerenderKeepScroll(); }));
    el.querySelectorAll('[data-sort-m]').forEach(b => (b.onclick = () => { state.mSort = b.dataset.sortM; save(); rerenderKeepScroll(); }));
    if ($('travel')) $('travel').onchange = () => { state.includeTravel = $('travel').checked; save(); rerenderKeepScroll(); };
    // pick a bundle → highlight + show it on the home (buttons inside the card keep their own action)
    el.querySelectorAll('[data-pick]').forEach(c => (c.onclick = e => {
      if (e.target.closest('button')) return;
      const b = bundles[+c.dataset.pick]; pickBundle(b); ctaBundle = b;
      el.querySelectorAll('.rs-card').forEach(x => x.classList.toggle('on', x === c));
      show(b); if (scene) scene.drop();
    }));
    // pick a ranked model → same behaviour: highlight + show it on the home; details sit behind their own button
    el.querySelectorAll('[data-pickm]').forEach(c => (c.onclick = e => {
      if (e.target.closest('button')) return;
      const m = models[+c.dataset.pickm];
      el.querySelectorAll('.rs-card').forEach(x => x.classList.toggle('on', x === c));
      showModel(m); if (scene) scene.drop(); ctaBundle = bestFor(m.id);
    }));
    el.querySelectorAll('[data-model]').forEach(b => (b.onclick = () => { state.modelId = b.dataset.model; save(); go('model'); }));
    el.querySelectorAll('[data-try]').forEach(b => (b.onclick = () => { pickBundle(bundles[+b.dataset.try]); go('floorplan'); }));
    el.querySelectorAll('[data-try-model]').forEach(b => (b.onclick = () => { pickBundle(bestFor(b.dataset.tryModel)); go('floorplan'); }));
    el.querySelectorAll('[data-buy-model]').forEach(b => (b.onclick = () => { const bb = bestFor(b.dataset.buyModel); if (bb) setBuy('bundle', bundleKey(bb)); else setBuy('model', b.dataset.buyModel); go('exit'); }));
    el.querySelectorAll('[data-buy-bundle]').forEach(b => (b.onclick = () => { setBuy('bundle', bundleKey(bundles[+b.dataset.buyBundle])); go('exit'); }));
    if ($('moreModels')) $('moreModels').onclick = () => { showMoreModels = !showMoreModels; rerenderKeepScroll(); };
    if ($('moreBundles')) $('moreBundles').onclick = () => { showBundles = !showBundles; rerenderKeepScroll(); };
  }

  let showMoreModels = false, showBundles = false;
  // In-page toggles re-render the screen; keep the scroll position so the page does not jump to the top.
  function rerenderKeepScroll() { const sc = $('screen'), y = sc.scrollTop; render(); sc.scrollTop = y; }
  function pickBundle(b) { if (b) { state.bundleId = bundleKey(b); save(); } }

  // ── 2_020 Model detail ──
  function renderModel(el) {
    const { u, models, bundles, allBundles } = results();
    const c = E.catalog();
    const m = c.products.find(p => p.id === state.modelId) || (models[0] && models[0].m);
    if (!m) { el.innerHTML = '<div class="page"><div class="card empty">尚未選擇機種</div></div>'; return; }
    const rankRow = models.find(x => x.id === m.id);
    const x = E.ability(m), d = E.demands(x);
    const best = allBundles.find(b => b.r.id === m.id) || allBundles.find(b => b.n.id === m.id && b.N > 1);
    el.innerHTML = `<div class="page">
      <button class="link-btn" id="back">‹ 推薦結果</button>
      <div class="res-head" style="margin-top:14px"><div><div class="eyebrow">${esc(m.series)} · ${esc(E.tierNames[m.positioning] || '')}</div><h1 class="hero-title" style="font-size:56px;margin-top:6px">${esc(m.id)}</h1>
        <div class="summary-tags">${rankRow ? `<span>${rankTag(models.indexOf(rankRow) + 1)}</span><span>你家最少 ${rankRow.N} 台</span>` : '<span>不在目前條件的排行內</span>'}<span>WiFi ${m.wifi}</span><span>${m.bands} 頻段</span><span>有線 ${m.port} Gbps</span></div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-ghost" id="buy">${I.cart.replace('<svg', '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7"')} 前往購買</button><button class="btn" id="try" ${best ? '' : 'disabled'}>在我家試擺</button></div></div>
      <div class="detail-grid">
        <div class="card"><h3 class="card-title">規格</h3><table class="spec-table" style="margin-top:10px">
          <tr><td>系列</td><td>${esc(m.series)}</td></tr><tr><td>WiFi 世代</td><td>WiFi ${m.wifi}</td></tr><tr><td>頻段數</td><td>${m.bands}</td></tr>
          <tr><td>有線速率上限</td><td>${m.port} Gbps</td></tr><tr><td>單台有效覆蓋（假設）</td><td>${m.area} m²</td></tr><tr><td>特殊系列</td><td>${esc(m.special)}</td></tr></table>
          <h3 class="card-title" style="margin-top:22px">功能</h3><div class="feature-list" style="margin-top:12px">${E.booleans.map(([k, l]) => `<span class="${m[k] ? 'yes' : 'no'}">${l}</span>`).join('')}</div></div>
        <div class="card"><h3 class="card-title">與你的用途適配度</h3><p class="muted small">依各用途需求計算的能力分（0–100），★ 為你選的用途</p>
          <div class="demand-bars">${d.map((v, i) => `<div><span>${u.p.includes(i) ? '★ ' : ''}${E.primaryNames[i]}</span><i><span style="width:${(100 * v).toFixed(0)}%"></span></i><span>${(100 * v).toFixed(0)}</span></div>`).join('')}</div>
          ${best ? `<h3 class="card-title" style="margin-top:22px">包含這台的最佳套組</h3><p style="margin:8px 0 0">${esc(best.r.id)} × 1${best.N > 1 ? ` ＋ Node ${esc(best.n.id)} × ${best.N - 1}` : ''} <span class="muted">· 共 ${best.N} 台</span></p>` : ''}
        </div>
      </div></div>`;
    $('back').onclick = () => go('results');
    $('buy').onclick = () => { setBuy('model', m.id); go('exit'); };
    $('try').onclick = () => { pickBundle(best); go('floorplan'); };
  }

  // ── 2_030 Exit ──
  // Temporary destination until per-model product URLs are available.
  const ASUS_STORE = 'https://www.asus.com/tw/store/networking-iot-servers/';
  function renderExit(el) {
    const { bundles, models, allBundles } = results();
    const buy = state.buy || {};
    const bundle = buy.kind === 'bundle' ? allBundles.find(x => bundleKey(x) === buy.id) : null;
    const model = buy.kind === 'model' ? buy.id : null;
    const items = bundle ? (bundle.N > 1 && bundle.n.id !== bundle.r.id ? [[bundle.r.id, 1], [bundle.n.id, bundle.N - 1]] : [[bundle.r.id, bundle.N]]) : model ? [[model, (models.find(x => x.id === model) || {}).N || 1]] : [];
    const planBundle = bundle || (model && allBundles.find(x => x.r.id === model)) || bundles[0];
    el.innerHTML = `<div class="page"><div class="exit-wrap">
      <div class="exit-ico">${I.cart}</div>
      <h1 class="page-title">${items.length ? '你選的配置' : '前往 ASUS 線上購物'}</h1>
      ${items.length ? `<div class="buy-items">${items.map(([id, qty]) => `<div class="buy-item"><img src="${productImg(id)}" alt="" onerror="this.style.visibility='hidden'"><span>${esc(id)}</span><b>× ${qty}</b></div>`).join('')}</div>` : ''}
      <a class="btn exit-store" href="${ASUS_STORE}" target="_blank" rel="noopener">${I.cart.replace('<svg', '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"')}前往 ASUS 線上購物</a>
      <p class="exit-try">買之前想先看看家裡怎麼擺？<button class="link-btn" id="plan" ${planBundle ? '' : 'disabled'}>在我家試擺 ›</button></p>
      <button class="link-btn" id="back" style="margin-top:28px">‹ 回推薦結果</button>
    </div></div>`;
    $('plan').onclick = () => { pickBundle(planBundle); go('floorplan'); };
    $('back').onclick = () => go('results');
  }

  // Loading screen while the editor opens: house outline drawing itself + progress steps; stays at least ~1.4 s
  // so it reads as a step, and fades once the editor frame has loaded.
  let edLoadT0 = 0, edFresh = false; // edFresh: a plan was just created → show the loading screen once
  function edLoading(plan) {
    edLoadT0 = Date.now();
    const name = plan ? esc(plan.name) : '居家配置';
    return `<div class="ed-loading" id="edLoading" role="status" aria-live="polite">
      <div class="ed-ld-card">
        <svg class="ed-ld-house" viewBox="0 0 120 96" aria-hidden="true"><path class="ed-ld-wall" d="M10 88V40L60 8l50 32v48Z"/><path class="ed-ld-room" d="M10 56h44V88M54 56V40h56M80 40v48"/><circle class="ed-ld-dev" cx="34" cy="72" r="4"/><circle class="ed-ld-dev d2" cx="95" cy="64" r="4"/></svg>
        <b>正在準備${name}</b>
        <ol class="ed-ld-steps"><li>建立平面圖</li><li>擺放裝置</li><li>計算訊號覆蓋</li></ol>
        <i class="ed-ld-bar"><em></em></i>
      </div></div>`;
  }
  function edLoaded() {
    const box = $('edLoading'); if (!box) return;
    setTimeout(() => { box.classList.add('done'); setTimeout(() => box.remove(), 400); }, Math.max(0, 1400 - (Date.now() - edLoadT0)));
  }

  // ── 3_010 Floor plan (embedded standalone app) ──
  const FP_SRC = 'dist-standalone/floorplan-demo.html';
  // New editor layout (方向 A, layout only, no real editing). ?editor=old brings back the embedded standalone app.
  const NEW_EDITOR = new URLSearchParams(location.search).get('editor') !== 'old';
  const ED_SRC = 'editor_layout_prototype.html?v=20261219u#embed'; // bump ?v when the editor prototype changes
  const AUTH_KEYS = ['aae_cusid', 'aae_deviceid', 'aae_deviceticket'];
  // The app opens its 積木拼平面圖 builder when this draft exists and the floor has no walls yet.
  const BLOCK_KEY = 'floorplan_blockDraft_demo';

  function clearFloorplanProject() { try { localStorage.removeItem('standalone_projects'); } catch (e) { /* ignore */ } }

  // Build a simple house (exterior + a few interior walls) per floor and drop the bundle's
  // units onto it, so the app opens with the recommendation already placed. 100 units = 1 m.
  // The app frames the view on the floor image ("縮放至全圖"); a plain white sheet gives the
  // generated house a sensible initial zoom.
  const blankCache = {};
  function blankImage(w, h) {
    const k = w + 'x' + h;
    if (!blankCache[k]) {
      try { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); blankCache[k] = c.toDataURL('image/jpeg', 0.6); }
      catch (e) { blankCache[k] = ''; }
    }
    return blankCache[k];
  }
  // 新增方案 → 積木 → 兩房／三房: interior walls per layout (0–1 of the floor's width/depth, gaps = doors);
  // drawn to match the picture on the layout card. Exterior walls are always added.
  const TPL_WALLS = {
    two: [
      [0, .56, .15, .56, 'brick'], [.25, .56, .40, .56, 'brick'], [.47, .56, .70, .56, 'brick'], [.80, .56, 1, .56, 'brick'],
      [.63, 0, .63, .20, 'brick'], [.63, .34, .63, .56, 'brick'],
      [.36, .56, .36, 1, 'drywall'], [.61, .56, .61, 1, 'drywall'],
    ],
    three: [
      [0, .48, .05, .48, 'brick'], [.55, .48, .75, .48, 'brick'], [.85, .48, 1, .48, 'brick'], [.70, 0, .70, .48, 'brick'],
      [0, .61, .10, .61, 'drywall'], [.20, .61, .40, .61, 'drywall'], [.50, .61, .65, .61, 'drywall'], [.74, .61, .82, .61, 'drywall'], [.88, .61, 1, .61, 'drywall'],
      [.30, .61, .30, 1, 'drywall'], [.60, .61, .60, 1, 'drywall'], [.79, .61, .79, 1, 'drywall'], [.89, .61, .89, 1, 'drywall'],
    ],
  };
  function buildProject(b, u, tpl) {
    const perFloor = u.area / u.floors, w = Math.sqrt(perFloor * 4 / 3), d = perFloor / w;
    const W = w * 100, D = d * 100, x0 = -W / 2, y0 = -D / 2;
    const wall = (ax, ay, bx, by, type) => ({ start: { x: Math.round(ax), y: Math.round(ay) }, end: { x: Math.round(bx), y: Math.round(by) }, type });
    let node = 0;
    const floors = b.floorUnits.map((k, f) => {
      const outer = [wall(x0, y0, x0 + W, y0, 'concrete'), wall(x0 + W, y0, x0 + W, y0 + D, 'concrete'), wall(x0 + W, y0 + D, x0, y0 + D, 'concrete'), wall(x0, y0 + D, x0, y0, 'concrete')];
      const walls = TPL_WALLS[tpl] ? outer.concat(TPL_WALLS[tpl].map(([ax, ay, bx, by, t]) => wall(x0 + W * ax, y0 + D * ay, x0 + W * bx, y0 + D * by, t))) : outer.concat([
        wall(x0 + W * .55, y0, x0 + W * .55, y0 + D * .6, 'brick'),
        wall(x0, y0 + D * .5, x0 + W * .35, y0 + D * .5, 'drywall'),
        wall(x0 + W * .55, y0 + D * .6, x0 + W * .8, y0 + D * .6, 'drywall'),
      ]);
      const routers = Array.from({ length: k }, (_, i) => {
        const isMain = f === 0 && i === 0, model = isMain ? b.r.id : b.n.id;
        const label = isMain ? '主機 · ' + model : 'Node ' + (++node) + ' · ' + model;
        return { name: fpModel(model), displayName: label, position: { x: Math.round(x0 + W * (i + .5) / k), y: Math.round(y0 + D * (f % 2 ? .3 : .7)) }, height: 1, rotate: 0, meshGroup: null, meshRole: null, mac: null };
      });
      return { id: 'f_' + (f + 1), floorNumber: f + 1, order: f, name: (f + 1) + 'F', floorHeight: 250, ceilingThickness: 20, ceilingType: 'concrete', anchor: { x: 0, y: 0 }, rotation: 0, scale: 1, imageWidth: Math.round(W * 1.3), imageHeight: Math.round(D * 1.3), floorplanImg: blankImage(Math.round(W * 1.3), Math.round(D * 1.3)), walls, routers, ceilingRegions: [], clients: [] };
    });
    const name = `推薦配置 · ${b.r.id}${b.N > 1 ? ' ＋ ' + b.n.id : ''} × ${b.N}`;
    return { demo: { projectName: name, version: 3, scale: 100, scaleSet: true, floors } };
  }

  function seedFloorplan(b, u) {
    try {
      AUTH_KEYS.forEach(k => localStorage.setItem(k, 'standalone'));
      localStorage.setItem('standalone_projects', JSON.stringify(buildProject(b, u)));
      localStorage.removeItem('aae_active_floor_demo'); // open a freshly seeded plan on 1F
      return true;
    } catch (e) { return false; }
  }

  // ── 我的規劃：one home, several 方案 (each keeps its own prefs, bundle and floor plan) ──
  // Stored in this browser only. Each plan holds a full copy of the floor plan project, so a
  // new plan copies the layout of its source and the two can then be edited independently.
  const PLANS_KEY = 'fpw_plans';
  // 'round' marks one planning run: 開始規劃 starts a new one, so the same answers still make a new 推薦紀錄.
  const PREF_KEYS = ['round', 'p', 'top', 's', 'styles', 'brands', 'tiers', 'bBrands', 'bTiers', 'mSort', 'bSort', 'brandOn', 'tierOn', 'includeTravel', 'area', 'areaUnit', 'floors', 'bh', 'country', 'sort'];
  let store = { activeId: null, seq: 0, plans: [] };
  try { Object.assign(store, JSON.parse(localStorage.getItem(PLANS_KEY)) || {}); } catch (e) { /* ignore */ }
  function savePlans() {
    try { localStorage.setItem(PLANS_KEY, JSON.stringify(store)); return true; }
    catch (e) { toast('瀏覽器儲存空間不足，請到「我的規劃」刪除舊方案'); return false; }
  }
  // Two kinds of entries: 'plan' (went into 居家配置, has a floor plan) and 'rec' (只看推薦: prefs + top picks).
  const isPlan = x => x.kind !== 'rec';
  const hasNewPlans = () => store.plans.some(x => x.createdAt > (store.seenAt || 0));
  const activePlan = () => store.plans.find(x => x.id === store.activeId && isPlan(x)) || null;
  const FILTER_KEYS = ['sort', 'brands', 'tiers', 'bBrands', 'bTiers', 'mSort', 'bSort', 'brandOn', 'tierOn'];
  const prefSig = pr => JSON.stringify(Object.fromEntries(PREF_KEYS.filter(k => !FILTER_KEYS.includes(k)).map(k => [k, pr[k]])));
  const samePrefs = (a, b) => prefSig(a) === prefSig(b);
  // Plans tried from the same recommendation (same prefs), keyed by bundle.
  const triedPlans = prefs => store.plans.filter(x => isPlan(x) && !x.free && samePrefs(x.prefs, prefs));
  // A 推薦紀錄 keeps the signatures of earlier answers too (it can be reopened and edited), so plans tried
  // before the edit still belong to it.
  const recSigs = rec => [prefSig(rec.prefs), ...(rec.oldSigs || [])];
  const recOf = plan => (plan.free ? null : store.plans.find(x => x.kind === 'rec' && recSigs(x).includes(prefSig(plan.prefs))) || null);
  const recPlans = rec => { const sg = recSigs(rec); return store.plans.filter(x => isPlan(x) && !x.free && sg.includes(prefSig(x.prefs))); };
  // A 自由配置 plan (made from 首頁「居家配置」) is open and no bundle is picked.
  const freeOpen = () => { const p = activePlan(); return !!p && !!p.free && !state.bundleId; };

  // Viewing the results counts as finishing (the ~30% who only want to know what to buy):
  // keep a 推薦紀錄 for these prefs unless a plan with the same prefs already exists.
  function recordRecommendation(models, bundles) {
    if (!models.length && !bundles.length) return;
    const prefs = prefsOf();
    const top = models.slice(0, 3).map(m => m.id), bundle = bundles[0] ? bundleLabel(bundles[0]) : '';
    // Reopened from 我的規劃 and the answers changed: overwrite that record (no new card).
    const editing = state.editingRecId && store.plans.find(x => x.id === state.editingRecId && x.kind === 'rec');
    const rec = editing || store.plans.find(x => x.kind === 'rec' && samePrefs(x.prefs, prefs)) || roundRec();
    if (rec) {
      if (!samePrefs(rec.prefs, prefs)) { rec.oldSigs = [...new Set([...(rec.oldSigs || []), prefSig(rec.prefs)])]; }
      // another record may now have the same answers: keep both cards (the user may not remember the other one)
      rec.top = top; rec.bundle = bundle; rec.prefs = prefs; rec.updatedAt = Date.now();
    }
    else {
      if (!canAdd('rec')) return; // 未登入只能保留 1 筆（入口已先提示登入）
      store.recSeq = (store.recSeq || 0) + 1;
      store.plans.unshift({ id: 'rc_' + Date.now(), kind: 'rec', name: '推薦紀錄 ' + store.recSeq, createdAt: Date.now(), updatedAt: Date.now(), prefs, top, bundle });
    }
    store.plans.sort((x, y) => y.updatedAt - x.updatedAt);
    savePlans();
  }
  function openRecord(id, thenTry) {
    const rec = store.plans.find(x => x.id === id);
    if (!rec) return;
    capturePlan();
    Object.assign(state, JSON.parse(JSON.stringify(rec.prefs)), { round: rec.prefs.round });
    state.prefsDone = true; state.bundleId = null; state.newPlanFrom = null; state.inProgress = false; state.editingRecId = rec.id; save();
    if (thenTry) { pickBundle(results().bundles[0]); go('floorplan'); } else go('results');
  }
  // Undefined fields (e.g. no planning round yet) are skipped: JSON.parse(JSON.stringify(undefined)) throws.
  const prefsOf = () => Object.fromEntries(PREF_KEYS.filter(k => state[k] !== undefined).map(k => [k, JSON.parse(JSON.stringify(state[k]))]));
  const bundleLabel = b => `${b.r.id} × 1${b.N > 1 ? ` ＋ Node ${b.n.id} × ${b.N - 1}` : ''}`;
  const fmtTime = ts => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

  // Pull the app's latest edits (it autosaves to standalone_projects) back into the open plan.
  function capturePlan() {
    const plan = activePlan();
    if (!plan || state.loadedPlanId !== plan.id) return;
    try {
      const proj = (JSON.parse(localStorage.getItem('standalone_projects')) || {}).demo;
      const draft = JSON.parse(localStorage.getItem(BLOCK_KEY) || 'null');
      const changed = (proj && JSON.stringify(proj) !== JSON.stringify(plan.project)) || JSON.stringify(draft) !== JSON.stringify(plan.blockDraft || null);
      if (changed) { if (proj) { plan.project = proj; syncDevices(plan); } plan.blockDraft = draft; plan.updatedAt = Date.now(); savePlans(); }
    } catch (e) { /* ignore */ }
  }
  // The card shows what is actually in the editor (devices added or removed there included).
  const FP_REV = Object.fromEntries(Object.entries(FP_MODEL).map(([k, v]) => [v, k]));
  function syncDevices(plan) {
    const rs = (plan.project.floors || []).flatMap(f => f.routers || []);
    if (!rs.length) { if (plan.free) { plan.label = '自由配置'; plan.units = 0; } return; }
    const model = r => (r.displayName && r.displayName.includes(' · ') ? r.displayName.split(' · ').pop() : FP_REV[r.name] || r.name);
    const main = model(rs[0]), nodes = {};
    rs.slice(1).forEach(r => { const m = model(r); nodes[m] = (nodes[m] || 0) + 1; });
    plan.label = `${main} × 1${Object.entries(nodes).map(([m, n]) => ` ＋ Node ${m} × ${n}`).join('')}`;
    plan.units = rs.length;
  }
  // 試其他套組: swap the devices of the open plan in place (walls and floor plan stay; no new plan).
  function swapBundle(plan, b) {
    capturePlan();
    const { u } = results();
    plan.project = placeOnLayout(b, u, plan.project).project;
    plan.bundleId = bundleKey(b); plan.label = bundleLabel(b); plan.units = b.N; plan.updatedAt = Date.now();
    state.bundleId = plan.bundleId; state.loadedPlanId = null;
    savePlans(); save(); render();
    toast(`${plan.name} 已換成 ${bundleLabel(b)}`);
  }
  function loadPlanIntoApp(plan) {
    try {
      AUTH_KEYS.forEach(k => localStorage.setItem(k, 'standalone'));
      localStorage.setItem('standalone_projects', JSON.stringify({ demo: plan.project }));
      localStorage.removeItem('aae_active_floor_demo');
      if (plan.blockDraft) localStorage.setItem(BLOCK_KEY, JSON.stringify(plan.blockDraft)); else localStorage.removeItem(BLOCK_KEY);
      state.loadedPlanId = plan.id; save();
      return true;
    } catch (e) { toast('瀏覽器儲存空間不足，無法開啟方案'); return false; }
  }

  // Put a bundle's devices onto an existing layout (keeps walls and floor plan images).
  // Falls back to a freshly generated house when the floor count differs.
  function placeOnLayout(b, u, layout) {
    const fresh = buildProject(b, u).demo;
    if (!layout || !(layout.floors || []).length) return { project: fresh, rebuilt: !!layout };
    const project = JSON.parse(JSON.stringify(layout));
    project.projectName = fresh.projectName;
    // Floors the layout lacks are added from the generated house; extra floors are kept, without devices.
    fresh.floors.forEach((ff, i) => { if (!project.floors[i]) project.floors.push(ff); });
    project.floors.forEach((f, i) => {
      const gen = fresh.floors[i] ? fresh.floors[i].routers : [];
      const pts = (f.walls || []).flatMap(w => [w.start, w.end]);
      if (!pts.length || !gen.length) {
        // No walls (e.g. an uploaded plan): spread the devices over the image, else keep generated spots.
        f.routers = f.imageWidth && f.floorplanImg ? gen.map((r, k) => ({ ...r, position: { x: Math.round((-0.5 + (k + 0.5) / gen.length) * f.imageWidth * 0.6), y: 0 } })) : gen;
        return;
      }
      const xs = pts.map(q => q.x), ys = pts.map(q => q.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      f.routers = gen.map((r, k) => ({ ...r, position: { x: Math.round(x0 + (x1 - x0) * (k + .5) / gen.length), y: Math.round(y0 + (y1 - y0) * (i % 2 ? .3 : .7)) } }));
    });
    return { project, rebuilt: false };
  }

  // ── 新增方案 setup: 預設格局 / 上傳圖檔 / 積木拼平面圖 ──
  const freeBundle = u => ({ r: { id: '' }, n: { id: '' }, N: 0, floorUnits: Array.from({ length: Math.max(1, u.floors) }, () => 0) });
  function blockDraftFor(u) {
    const perFloor = u.area / Math.max(1, u.floors), w = Math.max(8, Math.ceil(Math.sqrt(perFloor * 4 / 3)) + 4), h = Math.max(6, Math.ceil(perFloor / Math.sqrt(perFloor * 4 / 3)) + 4);
    return { floorId: 'f_1', size: { w, h }, rooms: [] };
  }
  // Project for an upload / blocks setup: same floors and devices as the generated house, no walls.
  function projectFromSetup(b, u, setup) {
    const proj = buildProject(b, u).demo;
    proj.projectName = setup.name || proj.projectName;
    if (setup.source === 'blocks') {
      const d = blockDraftFor(u);
      proj.floors.forEach(f => { f.walls = []; f.imageWidth = d.size.w * 100; f.imageHeight = d.size.h * 100; });
    } else if (setup.source === 'upload' && setup.image) {
      const { url, w, h } = setup.image;
      proj.scaleSet = false; // the app asks for the scale on an uploaded plan
      proj.floors.forEach((f, i) => {
        f.walls = [];
        if (i === 0) Object.assign(f, { floorplanImg: url, imageWidth: w, imageHeight: h, userImg: true });
        f.routers.forEach((r, k, a) => (r.position = { x: Math.round((-0.5 + (k + 0.5) / a.length) * w * 0.6), y: 0 }));
      });
    }
    return proj;
  }
  function createFreePlan(setup) {
    const u = engineInput(), fb = freeBundle(u);
    const project = setup.source === 'default' ? buildProject(fb, u, setup.template).demo : projectFromSetup(fb, u, setup);
    store.seq += 1;
    project.projectName = setup.name || '方案 ' + store.seq;
    const plan = { id: 'pl_' + Date.now(), free: true, name: project.projectName, createdAt: Date.now(), updatedAt: Date.now(), prefs: prefsOf(), bundleId: '', label: '自由配置', units: 0, project, blockDraft: setup.source === 'blocks' ? blockDraftFor(u) : null };
    store.plans.unshift(plan); store.activeId = plan.id; edFresh = true;
    state.openGroups = ['other'];
    savePlans();
    return plan;
  }

  function readImage(blob, cb) {
    const rd = new FileReader();
    rd.onload = () => { const im = new Image(); im.onload = () => cb({ url: rd.result, w: im.naturalWidth, h: im.naturalHeight }); im.src = rd.result; };
    rd.readAsDataURL(blob);
  }
  // Dialog shown before a new plan opens in the editor. Resolves to the setup, or null when cancelled.
  function planSetupDialog({ needCountry, layoutFrom }) {
    return new Promise(resolve => {
      const wrap = document.createElement('div');
      wrap.className = 'ask-wrap';
      const def = '方案 ' + (store.seq + 1);
      // two ways in (per PM mock): 上傳圖檔 (default) / 積木拼平面圖; 積木 starts from a layout close to your home
      let source = 'upload', template = 'two', image = null, sampleOff = false; // 上傳圖檔 first (PM)
      const TPL = [
        ['two', '兩房', '兩房一廳一衛', '<rect x="1" y="1" width="46" height="34" fill="#F1DCA6"/><rect x="47" y="1" width="26" height="34" fill="#CFDDF2"/><rect x="1" y="35" width="26" height="26" fill="#EBCBBE"/><rect x="27" y="35" width="18" height="26" fill="#CBE6DE"/><rect x="45" y="35" width="28" height="26" fill="#CFDDF2"/>'],
        ['three', '三房', '三房兩廳兩衛', '<rect x="1" y="1" width="32" height="30" fill="#F1DCA6"/><rect x="33" y="1" width="24" height="30" fill="#F4E5BF"/><rect x="57" y="1" width="24" height="30" fill="#CFDDF2"/><rect x="1" y="31" width="80" height="8" fill="#E6E9EE"/><rect x="1" y="39" width="24" height="24" fill="#CFDDF2"/><rect x="25" y="39" width="24" height="24" fill="#CFDDF2"/><rect x="49" y="39" width="16" height="24" fill="#EBCBBE"/><rect x="65" y="39" width="8" height="24" fill="#CBE6DE"/><rect x="73" y="39" width="8" height="24" fill="#CBE6DE"/>'],
        ['blank', '空白', '從空白畫布開始', ''],
      ];
      const tplCard = ([v, name, sub, rects]) => `<button type="button" class="np-tpl${template === v ? ' on' : ''}" data-tpl="${v}" aria-pressed="${template === v}">
          <span class="np-tpl-pic">${rects ? `<svg viewBox="0 0 ${v === 'three' ? 82 : 74} ${v === 'three' ? 64 : 62}">${rects.replace(/<rect /g, '<rect stroke="#5b6472" stroke-width=".8" ')}</svg>` : '<i></i>'}</span>
          <b>${name}</b><small>${sub}</small></button>`;
      const srcBtn = (v, ico, label) => `<button type="button" class="np-src" data-src="${v}">${ico}<span>${label}</span></button>`;
      wrap.innerHTML = `<div class="np" role="dialog" aria-modal="true" aria-labelledby="npTitle">
        <div class="np-head"><h2 id="npTitle">新增方案</h2><button class="np-x" data-a="0" aria-label="關閉">×</button></div>
        <div class="np-body">
          <div class="np-left">
            <label class="np-label" for="npName">方案名稱</label><input id="npName" class="np-input" maxlength="30" value="${esc(def)}">
            ${needCountry ? `<label class="np-label" for="npCountry">國家</label><select id="npCountry" class="np-input"><option value="TW">台灣</option><option value="CN">中國</option><option value="DE">歐洲 · 德國</option><option value="US">美洲 · 美國</option></select><p class="np-note">之後可以在方案中修改。</p>` : ''}
          </div>
          <div class="np-right">
            <div class="np-srcs">${srcBtn('upload', '<svg viewBox="0 0 24 24"><path d="M7 18a4 4 0 0 1-.6-7.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9H7z"/><path d="M12 15V10m-2.5 2.5L12 10l2.5 2.5"/></svg>', '上傳圖檔')}${srcBtn('blocks', '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="9" rx="1"/><rect x="13" y="4" width="7" height="5" rx="1"/><rect x="13" y="11" width="7" height="9" rx="1"/><rect x="4" y="15" width="7" height="5" rx="1"/></svg>', '積木拼平面圖')}</div>
            <div class="np-pane" id="npPane"></div>
          </div>
        </div>
        <div class="np-foot"><button class="btn btn-ghost btn-sm" data-a="0">取消</button><button class="btn btn-sm" data-a="1" id="npOk">建立</button></div>
      </div>`;
      const q = sel => wrap.querySelector(sel);
      if (needCountry) q('#npCountry').value = state.country || 'TW';
      const pane = () => {
        wrap.querySelectorAll('.np-src').forEach(b => b.classList.toggle('on', b.dataset.src === source));
        const P = q('#npPane');
        if (source === 'default') P.innerHTML = `<div class="np-info"><b>${layoutFrom ? `沿用「${esc(layoutFrom.name)}」的格局` : '使用示意格局'}</b><p>${layoutFrom ? '牆面與平面圖沿用目前方案，裝置換成這一組。' : needCountry ? '自動產生簡單的示意格局，進入後可放置路由器並調整牆面。' : '依你填的坪數與樓層自動產生簡單格局，裝置已擺好，可直接拖曳調整。'}</p></div>`;
        else if (source === 'blocks') {
          P.innerHTML = `<div class="np-label np-tpl-lbl">選一個接近你家的格局</div><div class="np-tpls">${TPL.map(tplCard).join('')}</div>`;
          P.querySelectorAll('[data-tpl]').forEach(b => (b.onclick = () => { template = b.dataset.tpl; pane(); }));
        }
        else if (!image && !sampleOff && window.FPW_SAMPLE_PLAN) {
          // Upload starts with a sample floor plan; × swaps it for the user's own file.
          image = { ...window.FPW_SAMPLE_PLAN, sample: true }; pane(); return;
        } else P.innerHTML = image
          ? `<div class="np-preview"><img src="${image.url}" alt="平面圖預覽"><button class="np-clear" id="npClear" aria-label="移除圖檔">×</button></div><p class="np-dim">${image.sample ? '示範平面圖 · ' : ''}${image.w} × ${image.h} px${image.sample ? ' · 按 × 換成自己的圖' : ''}</p>`
          : `<label class="np-drop" id="npDrop"><input type="file" accept="image/png,image/jpeg" id="npFile" hidden><svg viewBox="0 0 24 24"><path d="M7 18a4 4 0 0 1-.6-7.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9H7z"/><path d="M12 15V10m-2.5 2.5L12 10l2.5 2.5"/></svg><b>選擇平面圖檔案</b><span>PNG 或 JPG，建議寬度至少 1000px；進入後需設定比例尺</span></label>${window.FPW_SAMPLE_PLAN ? '<button type="button" class="link-btn np-use-sample" id="npSample">改用示範平面圖</button>' : ''}`;
        q('#npOk').disabled = source === 'upload' && !image;
        const file = q('#npFile');
        if (file) {
          const take = f => {
            if (!f || !/^image\/(png|jpeg)$/.test(f.type)) return toast('請選擇 PNG 或 JPG 圖檔');
            readImage(f, im => { image = im; pane(); });
          };
          file.onchange = () => take(file.files[0]);
          const drop = q('#npDrop');
          drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
          drop.ondragleave = () => drop.classList.remove('over');
          drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]); };
        }
        if (q('#npSample')) q('#npSample').onclick = () => { sampleOff = false; image = null; pane(); };
        if (q('#npClear')) q('#npClear').onclick = () => { image = null; sampleOff = true; pane(); };
      };
      wrap.querySelectorAll('.np-src').forEach(b => (b.onclick = () => { source = b.dataset.src; pane(); }));
      const done = ok => {
        document.removeEventListener('keydown', onKey); wrap.remove();
        if (!ok) return resolve(null);
        // 兩房／三房 open as a ready house (walls drawn); 空白 opens the empty 積木 canvas
        const src = source === 'blocks' && template !== 'blank' ? 'default' : source;
        resolve({ name: q('#npName').value.trim() || def, country: needCountry ? q('#npCountry').value : null, source: src, template: source === 'blocks' ? template : null, image });
      };
      const onKey = e => { if (e.key === 'Escape') done(false); };
      document.addEventListener('keydown', onKey);
      wrap.querySelectorAll('[data-a]').forEach(b => (b.onclick = () => { if (b.dataset.a === '1' && b.disabled) return; done(b.dataset.a === '1'); }));
      document.body.appendChild(wrap);
      pane();
      q('#npName').select();
    });
  }

  function createPlan(b, u, layout, setup) {
    const built = setup && setup.source !== 'default' ? { project: projectFromSetup(b, u, setup), rebuilt: false }
      : setup && setup.template ? { project: buildProject(b, u, setup.template).demo, rebuilt: false } // 兩房／三房: that layout, not the current plan's
      : placeOnLayout(b, u, layout);
    const { project, rebuilt } = built;
    store.seq += 1;
    const plan = { id: 'pl_' + Date.now(), name: (setup && setup.name) || '方案 ' + store.seq, createdAt: Date.now(), updatedAt: Date.now(), prefs: prefsOf(), bundleId: bundleKey(b), label: bundleLabel(b), units: b.N, project, blockDraft: setup && setup.source === 'blocks' ? blockDraftFor(u) : null };
    if (!store.plans.some(x => x.kind === 'rec' && samePrefs(x.prefs, plan.prefs))) { const r = results(); recordRecommendation(r.models, r.bundles); }
    store.plans.unshift(plan); store.activeId = plan.id; edFresh = true;
    delete state.openGroups; // 我的規劃 opens the group holding this plan next time
    savePlans();
    return { plan, rebuilt };
  }

  // Open a saved plan: restore its prefs and bundle, load its floor plan.
  function openPlan(id) {
    capturePlan();
    const plan = store.plans.find(x => x.id === id);
    if (!plan) return;
    Object.assign(state, JSON.parse(JSON.stringify(plan.prefs)), { round: plan.prefs.round });
    swapOpen = false; swapTab = null;
    state.bundleId = plan.bundleId || null; state.prefsDone = !plan.free || state.prefsDone; state.newPlanFrom = null; state.seededKey = null; state.editingRecId = null;
    store.activeId = plan.id; savePlans();
    loadPlanIntoApp(plan);
    go('floorplan');
  }

  // Start a new plan that copies the layout of `fromId`; prefs are pre-filled for editing.
  function startNewPlan(fromId) {
    const src = store.plans.find(x => x.id === fromId);
    const needRec = !(src && src.prefs && roundRec(src.prefs.round));
    needRoom('plan').then(ok => ok && (needRec ? needRoom('rec') : true)).then(ok => ok && startNewPlanNow(fromId));
  }
  function startNewPlanNow(fromId) {
    capturePlan();
    const src = store.plans.find(x => x.id === fromId);
    if (src) Object.assign(state, JSON.parse(JSON.stringify(src.prefs)));
    state.newPlanFrom = src ? src.id : null; state.bundleId = null; state.prefsDone = true; state.inProgress = true; state.editingRecId = null; save();
    go('home-size');
  }

  // Small SVG preview of a plan's first floor (walls + devices).
  function planThumb(plan) {
    const f = plan.project && plan.project.floors && plan.project.floors[0];
    const walls = (f && f.walls) || [], routers = (f && f.routers) || [];
    const pts = walls.flatMap(w => [w.start, w.end]).concat(routers.map(r => r.position));
    if (!pts.length) {
      // Uploaded plan: show it; a 自由配置 with nothing yet: the plan icon instead of a broken product image.
      if (f && f.floorplanImg && (f.userImg || !/^data:image\/jpeg/.test(f.floorplanImg))) return `<img src="${f.floorplanImg}" alt="" style="object-fit:contain;width:100%;height:100%">`;
      const id = (plan.bundleId || '').split('|')[0];
      return id ? `<img src="${productImg(id)}" alt="">` : `<span class="quick-ico" style="width:44px;height:44px">${I.plan}</span>`;
    }
    const xs = pts.map(q => q.x), ys = pts.map(q => q.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
    const w = Math.max(1, Math.max(...xs) - x0), h = Math.max(1, Math.max(...ys) - y0), pad = Math.max(w, h) * .08, sw = Math.max(w, h) / 70;
    return `<svg viewBox="${x0 - pad} ${y0 - pad} ${w + pad * 2} ${h + pad * 2}" preserveAspectRatio="xMidYMid meet">`
      + walls.map(l => `<line x1="${l.start.x}" y1="${l.start.y}" x2="${l.end.x}" y2="${l.end.y}" stroke="#7c8794" stroke-width="${sw}" stroke-linecap="round"/>`).join('')
      + routers.map(r => `<circle cx="${r.position.x}" cy="${r.position.y}" r="${sw * 3.2}" fill="#1982ff" fill-opacity=".18"/><circle cx="${r.position.x}" cy="${r.position.y}" r="${sw * 1.4}" fill="#1982ff"/>`).join('')
      + '</svg>';
  }

  // ── 4_010 我的規劃紀錄 ──
  // One card per entry, two sources (colors follow the home page's two ways in):
  //   需求分析與推薦 = a 推薦紀錄: every visit to the results page keeps one (see recordRecommendation).
  //   自行配置與模擬 = a plan (a floor plan with devices). 試擺 from the results page also lands here;
  //   changing devices inside (試其他套組 or the editor) updates the same card, it never adds one.
  const ORIGIN = { recommend: '需求分析與推薦', free: '自行配置與模擬' };
  const originTag = o => `<span class="hx-origin hx-origin-${o}"><i>${o === 'recommend' ? ROUTE_ICON.rec : ROUTE_ICON.plan}</i>${ORIGIN[o]}</span>`;
  const hxArea = pr => (pr.areaUnit === 'ping' ? (pr.area / PING).toFixed(0) + ' 坪' : Math.round(pr.area) + ' m²');
  const hxTime = ts => new Intl.DateTimeFormat('zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts));
  function copyPlanEntry(pl, extra = {}) {
    const n = JSON.parse(JSON.stringify(pl));
    store.seq = (store.seq || 0) + 1;
    Object.assign(n, { id: 'pl_' + Date.now() + '_' + store.seq, createdAt: Date.now(), updatedAt: Date.now() }, extra);
    return n;
  }

  function renderPlans(el) {
    capturePlan();
    // New since the last visit: worked out once when entering the page, so badges stay during this visit.
    if (screenEntered || !plansVisitNew) {
      const seen = store.seenAt || 0;
      plansVisitNew = new Set(store.plans.filter(x => x.createdAt > seen).map(x => x.id));
      store.seenAt = Date.now(); savePlans();
      renderRail('plans');
    }
    const isNew = x => plansVisitNew.has(x.id);
    const items = store.plans.map(x => ({ x, origin: isPlan(x) ? 'free' : 'recommend' })).sort((a, b) => b.x.updatedAt - a.x.updatedAt);
    const filter = state.hxFilter || 'all', q = (state.hxQuery || '').trim().toLowerCase();
    const nRec = items.filter(i => i.origin === 'recommend').length;
    const needs = pr => (pr.p || []).map(i => E.primaryNames[i]).join('、');
    const list = items.filter(({ x, origin }) => (filter === 'all' || origin === filter) && [x.name, x.label || '', x.bundle || '', ...(x.top || []), needs(x.prefs)].join(' ').toLowerCase().includes(q));
    // Card = what you would set up: the devices (pictures + names) lead; home size, total and time in one quiet line.
    const combo = lbl => { const m = /^(.+?) × \d+(?:\s*[＋+]\s*Node (.+?) × (\d+))?$/.exec(lbl || ''); return m ? { r: m[1], n: m[2] || '', nN: +(m[3] || 0) } : null; };
    const devPics = c => `<div class="hx-devs"><figure><img src="${productImg(c.r)}" alt="" onerror="this.style.visibility='hidden'"></figure>${c.n ? `<span class="hx-plus" aria-hidden="true">＋</span><figure class="hx-node"><img src="${productImg(c.n)}" alt="" onerror="this.style.visibility='hidden'"><b>×${c.nN}</b></figure>` : ''}</div>`;
    const card = (x, origin, c, units, actions) => `<article class="hx-card hx-card-${origin === 'recommend' ? 'recommend' : 'free'}${isNew(x) ? ' is-new' : ''}" ${origin === 'recommend' ? 'data-card-rec' : 'data-card-open'}="${x.id}">
        <div class="hx-preview ${origin === 'recommend' ? 'hx-recommend' : 'hx-free'}">${c ? devPics(c) : planThumb(x)}${originTag(origin)}${isNew(x) ? '<span class="tag tag-new">NEW</span>' : ''}</div>
        <div class="hx-body">
          <div class="hx-name"><span class="plan-name">${esc(x.name)}</span><button class="plan-icon" data-rename="${x.id}" title="改名" aria-label="改名">✎</button><i>${hxTime(x.updatedAt)}</i></div>
          <h2 class="hx-title">${c ? `${esc(c.r)}${c.n ? `<span>＋ ${esc(c.n)}</span>` : ''}` : '尚未放置設備'}</h2>
          <p class="hx-meta">${hxArea(x.prefs)} · ${x.prefs.floors} 層 · 共 ${units} 台</p>
          <div class="hx-foot">${actions}</div>
        </div></article>`;
    const recCard = x => { const c = combo(x.bundle); return card(x, 'recommend', c, c ? 1 + c.nN : '—',
      `<div class="hx-actions"><button class="link-btn hx-del" data-del="${x.id}">刪除</button><button class="btn btn-sm hx-main" data-rec="${x.id}">查看推薦</button></div>`); };
    const planCard = x => card(x, 'free', combo(x.label), x.units || 0,
      `<div class="hx-actions"><button class="link-btn" data-copy="${x.id}">複製</button><button class="link-btn hx-del" data-del="${x.id}">刪除</button><button class="btn btn-sm hx-main" data-open="${x.id}">繼續模擬</button></div>`);
    el.innerHTML = `<div class="page hx-page">
      <div class="hx-head"><div><div class="eyebrow">YOUR WI-FI PLANS</div><h1 class="page-title">我的規劃紀錄</h1><p class="page-sub">依照開始的方式，找回每一份推薦與擺放方案。</p>${loggedIn() ? '' : `<p class="hx-guest">未登入：需求分析與推薦、自行配置與模擬各可保留 1 組。<button class="link-btn" data-login>登入</button>後不限數量。</p>`}</div>
        <button class="btn hx-new" ${filter === 'recommend' ? 'data-go-rec' : filter === 'free' ? 'data-go-plan' : 'data-go-home'}>＋ 新增規劃</button></div>
      <div class="hx-tools"><div class="hx-tabs" role="tablist" aria-label="紀錄來源">${[['all', '全部', items.length], ['recommend', '需求分析與推薦', nRec], ['free', '自行配置與模擬', items.length - nRec]].map(([v, t, n]) => `<button role="tab" class="hx-tab-${v}${filter === v ? ' selected' : ''}" aria-selected="${filter === v}" data-hxf="${v}">${v === 'all' ? '' : `<i>${v === 'recommend' ? ROUTE_ICON.rec : ROUTE_ICON.plan}</i>`}${t}<span>${n}</span></button>`).join('')}</div>
        <div class="hx-tools-right"><input class="hx-search" id="hxSearch" aria-label="搜尋住宅、需求或機種" placeholder="搜尋住宅、需求或機種" value="${esc(state.hxQuery || '')}"></div></div>
      ${list.length ? `<div class="hx-grid">${list.map(i => (i.origin === 'recommend' ? recCard(i.x) : planCard(i.x))).join('')}</div>`
        : items.length ? `<div class="hx-sec-empty">${q ? '沒有符合搜尋的紀錄' : filter === 'recommend' ? '還沒有推薦紀錄。' : '還沒有配置方案。'}</div>`
        : `<div class="hx-empty hx-empty2"><div class="hx-e-text"><div class="home2-eyebrow">START YOUR FIRST PLAN</div><h2>還沒有規劃紀錄</h2><p>選一種方式開始。查看推薦結果、或選好設備進入模擬，都會自動存在這裡。</p><ul class="hx-e-list"><li><b>需求分析與推薦</b>每次查看推薦存成一筆</li><li><b>自行配置與模擬</b>每個平面圖方案一張卡</li></ul></div>${homeChoices()}</div>`}
    </div>`;
    el.querySelectorAll('[data-go-home]').forEach(b => (b.onclick = () => go('home')));
    el.querySelectorAll('[data-login]').forEach(b => (b.onclick = () => openLogin().then(ok => ok && render())));
    el.querySelectorAll('[data-hxf]').forEach(b => (b.onclick = () => { state.hxFilter = b.dataset.hxf; save(); rerenderKeepScroll(); }));
    const search = $('hxSearch');
    search.oninput = () => { state.hxQuery = search.value; const pos = search.selectionStart; rerenderKeepScroll(); const s2 = $('hxSearch'); s2.focus(); s2.setSelectionRange(pos, pos); };
    el.querySelectorAll('[data-rec]').forEach(b => (b.onclick = () => openRecord(b.dataset.rec)));
    el.querySelectorAll('[data-open]').forEach(b => (b.onclick = () => openPlan(b.dataset.open)));
    // the whole card opens it too (same as its main button); buttons, links and the name field keep their own action
    el.querySelectorAll('[data-card-rec], [data-card-open]').forEach(c => (c.onclick = e => {
      if (e.target.closest('button, a, input, textarea, select, [contenteditable]')) return;
      if (getSelection && String(getSelection())) return; // selecting text is not a click
      if (c.dataset.cardRec) openRecord(c.dataset.cardRec); else openPlan(c.dataset.cardOpen);
    }));
    el.querySelectorAll('[data-copy]').forEach(b => (b.onclick = () => {
      const src = store.plans.find(x => x.id === b.dataset.copy); if (!src) return;
      if (!canAdd('plan')) return needRoom('plan').then(ok => ok && b.onclick());
      store.plans.unshift(copyPlanEntry(src, { name: (src.name + '（副本）').slice(0, 30) }));
      savePlans(); rerenderKeepScroll(); toast(`已複製「${src.name}」`);
    }));
    el.querySelectorAll('[data-del]').forEach(b => (b.onclick = async () => {
      const x = store.plans.find(y => y.id === b.dataset.del); if (!x) return;
      const n = isPlan(x) ? 0 : recPlans(x).length;
      if (!(await askConfirm(`刪除「${x.name}」？`, n ? `從這份推薦試擺的 ${n} 個方案會保留在「自行配置與模擬」。` : '刪除後無法復原。'))) return;
      store.plans = store.plans.filter(y => y.id !== x.id);
      if (store.activeId === x.id) { store.activeId = null; state.loadedPlanId = null; save(); }
      savePlans(); rerenderKeepScroll(); toast(`已刪除「${x.name}」`);
    }));
    el.querySelectorAll('[data-rename]').forEach(b => (b.onclick = () => {
      const x = store.plans.find(y => y.id === b.dataset.rename);
      const span = b.parentElement.querySelector('.plan-name');
      const input = document.createElement('input');
      input.className = 'plan-name-input'; input.value = x.name; input.maxLength = 30;
      span.replaceWith(input); b.hidden = true; input.focus(); input.select();
      const done = ok => { if (ok && input.value.trim()) { x.name = input.value.trim(); savePlans(); } rerenderKeepScroll(); };
      input.onkeydown = e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); };
      input.onblur = () => done(true);
    }));
    bindChoices(el);
  }

  function renderFloorplan(el) {
    const { u, bundles, allBundles } = results();
    const blank = state.seededKey === 'blank' && !state.bundleId && !freeOpen();
    try { AUTH_KEYS.forEach(k => localStorage.setItem(k, 'standalone')); } catch (e) { /* ignore */ }
    let plan = null, fresh = false, note = '';
    const b = allBundles.find(x => bundleKey(x) === state.bundleId) || null;
    if (!blank) {
      capturePlan();
      const cur = activePlan();
      const prefsMatch = cur && samePrefs(cur.prefs, prefsOf());
      const existing = triedPlans(prefsOf()).find(x => x.bundleId === state.bundleId);
      if (freeOpen()) {
        plan = cur;
        if (state.loadedPlanId !== cur.id) fresh = loadPlanIntoApp(cur);
      } else if (state.newPlanFrom && b) {
        if (!canAdd('plan')) return planGate(el);
        // Explicit 新增方案: copy the source plan's layout.
        const src = store.plans.find(x => x.id === state.newPlanFrom);
        const r = createPlan(b, u, src && src.project);
        plan = r.plan; state.newPlanFrom = null; save();
        note = r.rebuilt ? `已建立${plan.name}；樓層數不同，已重新產生示意格局` : `已建立${plan.name}，沿用「${src ? src.name : '原方案'}」的格局`;
        fresh = loadPlanIntoApp(plan);
      } else if (cur && cur.bundleId === state.bundleId && prefsMatch) {
        plan = cur;
        if (state.loadedPlanId !== cur.id) fresh = loadPlanIntoApp(cur);
      } else if (existing) {
        // Already tried this bundle for this recommendation: reopen that plan instead of duplicating it.
        capturePlan();
        plan = existing; store.activeId = existing.id; savePlans();
        fresh = loadPlanIntoApp(existing);
        note = `已開啟${existing.name}`;
      } else if (b && !planSetup) {
        if (!canAdd('plan')) return planGate(el);
        // New plan: ask for its name and floor plan source first.
        el.innerHTML = '<div class="page-full"></div>';
        planSetupDialog({ needCountry: false, layoutFrom: cur }).then(setup => {
          if (location.hash !== '#floorplan') return;
          if (!setup) { go('results'); return; }
          planSetup = setup; render();
        });
        return;
      } else if (b) {
        // Different bundle or prefs: keep the current plan, save this one as a new plan.
        const setup = planSetup; planSetup = null;
        const r = createPlan(b, u, cur && cur.project, setup);
        plan = r.plan;
        if (cur) note = r.rebuilt ? `已另存為${plan.name}；樓層數不同，已重新產生示意格局` : `已另存為${plan.name}，「${cur.name}」保留在我的規劃`;
        if (setup && setup.source === 'upload') note = '請先設定比例尺：在平面圖上標出一段已知長度';
        fresh = loadPlanIntoApp(plan);
      } else if (cur) {
        plan = cur;
        if (state.loadedPlanId !== cur.id) fresh = loadPlanIntoApp(cur);
      }
    }
    // Plans whose 推薦紀錄 was deleted (自由配置) stay as they are: no 試其他套組.
    const orphan = !!plan && !plan.free && !recOf(plan);
    const ids = plan ? plan.bundleId.split('|') : [];
    const mapped = ids.slice(0, 2).filter((id, i, a) => id && a.indexOf(id) === i && FP_MODEL[id] && FP_MODEL[id] !== id);
    if (NEW_EDITOR) {
      const canSwap = !!plan && !plan.free && !orphan;
      edView = editorView(plan, canSwap);
      el.innerHTML = `<div class="page-full"><div class="ed-stage">${canSwap ? swapDrawer(plan) : ''}<iframe class="ed-frame" id="edFrame" title="居家配置編輯頁" src="${ED_SRC}"></iframe>${edFresh ? edLoading(plan) : ''}</div></div>`;
      edFresh = false;
      $('edFrame').onload = () => { sendEditor(); edLoaded(); };
      bindSwapDrawer(plan, allBundles);
      if (plan && plan.project.floors.length > 1) note = [note, `這組分在 ${plan.project.floors.length} 個樓層，點左上角的樓層切換查看`].filter(Boolean).join('；');
      if (note) pendingToasts.push(setTimeout(() => toast(note), $('edLoading') ? 1900 : 900)); // after the loading screen, if any
      return;
    }
    // Devices sit on different floors; the app only shows one floor at a time, so offer a floor switcher.
    const floorList = plan && plan.project.floors.length > 1 ? plan.project.floors.map(f => ({ id: f.id, name: f.name, devices: (f.routers || []).map(r => (r.displayName || r.name).replace(' · ', ' ')) })) : [];
    el.innerHTML = `<div class="page-full">
      <div class="fp-bar">
        <span class="quick-ico" style="width:38px;height:38px">${I.plan}</span>
        <div><div class="fp-bar-title">${plan ? `<span class="fp-plan-name">${esc(plan.name)}</span>${esc(plan.label)}` : '自由試用'}</div>
          <div class="fp-bar-meta">${plan && plan.free ? '自動儲存 · 可放置路由器、上傳或拼出自家平面圖' : plan ? `共 ${plan.units} 台 · ${areaText(u.area)} · ${u.floors} 層 · 自動儲存，可拖曳調整或上傳自家平面圖${mapped.length ? `<span class="fp-sim">　以 ${mapped.map(id => esc(FP_MODEL[id])).join('、')} 模擬</span>` : ''}` : '未帶入推薦套組；可上傳平面圖並自行放置路由器'}</div>
          ${floorList.length ? `<div class="fp-floors">${floorList.map((f, i) => `<button class="fp-floor${i === 0 ? ' on' : ''}" data-floor="${f.id}"><b>${f.name}</b>${esc(f.devices.join('、'))}</button>`).join('')}</div>` : ''}</div>
        <span class="spacer"></span>
        ${plan && b ? '<button class="link-btn fp-reset" id="reseed">重置擺放</button>' : ''}
        ${plan && !plan.free && !orphan ? `<button class="btn btn-sm${swapOpen ? ' on' : ''}" id="swap">試其他套組</button>` : ''}
      </div>
      <div class="fp-stage">${plan && !plan.free && !orphan ? swapDrawer(plan) : ''}
      <iframe class="fp-frame" id="fpFrame" title="ASUS WiFi Floorplan" src="${FP_SRC}${fresh ? '?t=' + Date.now() : ''}"></iframe></div>
    </div>`;
    if ($('swap')) $('swap').onclick = () => { swapOpen = !swapOpen; $('swapDrawer').classList.toggle('open', swapOpen); $('swap').classList.toggle('on', swapOpen); };
    // Drawer handlers; switching tabs redraws only the drawer so the editor is not reloaded.
    const bindDrawer = () => {
      if (!$('swapDrawer')) return;
      $('swapClose').onclick = () => { swapOpen = false; $('swapDrawer').classList.remove('open'); $('swap').classList.remove('on'); };
      $('swapDrawer').querySelectorAll('[data-swap-tab]').forEach(t => (t.onclick = () => {
        swapTab = t.dataset.swapTab;
        const tmp = document.createElement('div'); tmp.innerHTML = swapDrawer(plan);
        $('swapDrawer').replaceWith(tmp.firstElementChild); bindDrawer();
      }));
      $('swapDrawer').querySelectorAll('[data-swap]').forEach(btn => (btn.onclick = () => {
        const nb = allBundles.find(x => bundleKey(x) === btn.dataset.swap);
        if (nb && plan && bundleKey(nb) !== plan.bundleId) swapBundle(plan, nb);
      }));
    };
    bindDrawer();
    if ($('reseed')) $('reseed').onclick = async () => {
      if (!await askConfirm('重置擺放？', '機器會回到預設位置，你調整過的位置會被取代；牆和平面圖會保留。', '重置')) return;
      capturePlan();
      plan.project = placeOnLayout(b, u, plan.project).project; plan.updatedAt = Date.now(); savePlans();
      loadPlanIntoApp(plan); $('fpFrame').src = FP_SRC + '?t=' + Date.now(); toast('已重置擺放');
    };
    // Keep the plan in sync with the app's autosave while this page is open.
    clearInterval(captureTimer);
    if (plan) captureTimer = setInterval(() => { if (!document.body.contains($('fpFrame'))) return clearInterval(captureTimer); capturePlan(); }, 3000);
    if (floorList.length) {
      const frameDoc = () => { try { return $('fpFrame').contentDocument; } catch (e) { return null; } };
      el.querySelectorAll('[data-floor]').forEach(btn => (btn.onclick = () => {
        const item = frameDoc() && frameDoc().querySelector(`.floor-item[data-floor-id="${btn.dataset.floor}"]`);
        if (!item) return toast('Floor plan 還在載入，請稍候');
        item.click(); syncFloor();
      }));
      // Keep the switcher in sync when the user changes floor inside the app.
      const syncFloor = () => {
        const active = frameDoc() && frameDoc().querySelector('.floor-item.active');
        if (active) el.querySelectorAll('[data-floor]').forEach(btn => btn.classList.toggle('on', btn.dataset.floor === active.dataset.floorId));
      };
      clearInterval(floorSyncTimer);
      floorSyncTimer = setInterval(() => { if (!document.body.contains(el.querySelector('.fp-floors'))) return clearInterval(floorSyncTimer); syncFloor(); }, 700);
    }
    const msg = [note, floorList.length ? `這組分在 ${floorList.length} 個樓層，點上方樓層切換查看` : ''].filter(Boolean);
    msg.forEach((m, i) => pendingToasts.push(setTimeout(() => toast(m), 900 + i * 2200)));
  }
  let floorSyncTimer, captureTimer, pendingToasts = [], planSetup = null, swapOpen = false, swapTab = null, edView = null;
  // What the new editor layout shows: floors with image or walls, and the devices on them.
  function editorView(plan, canSwap) {
    const floors = (plan ? plan.project.floors : []).map(f => {
      const w = f.imageWidth || 1300, h = f.imageHeight || 1000;
      const real = !!f.floorplanImg && (f.userImg || !/^data:image\/jpeg/.test(f.floorplanImg));
      let walls = (f.walls || []).map(x => [x.start.x, x.start.y, x.end.x, x.end.y, x.type]);
      if (!walls.length && !real) {
        // 積木拼平面圖 / empty floor: the layout demo shows a sample house instead of the builder.
        const W = w / 1.3, D = h / 1.3, x0 = -W / 2, y0 = -D / 2;
        walls = [[x0, y0, x0 + W, y0, 'concrete'], [x0 + W, y0, x0 + W, y0 + D, 'concrete'], [x0 + W, y0 + D, x0, y0 + D, 'concrete'], [x0, y0 + D, x0, y0, 'concrete'],
          [x0 + W * .55, y0, x0 + W * .55, y0 + D * .6, 'brick'], [x0, y0 + D * .5, x0 + W * .35, y0 + D * .5, 'drywall'], [x0 + W * .55, y0 + D * .6, x0 + W * .8, y0 + D * .6, 'drywall']];
      }
      const devs = (f.routers || []).map(r => ({ label: r.displayName || r.name, x: r.position.x, y: r.position.y }));
      // 沒有上傳平面圖的樓層：編輯頁改用預設格局圖（與新增方案的範例圖相同），裝置位置依比例換算
      const S = window.FPW_SAMPLE_PLAN;
      if (!real && S && !(f.walls || []).some(x => x.userDrawn)) {
        const kx = S.w / w, ky = S.h / h;
        return { name: f.name, w: S.w, h: S.h, img: S.url, walls: [], k: [kx, ky], devices: devs.map(d => ({ ...d, x: Math.round(d.x * kx), y: Math.round(d.y * ky) })) };
      }
      return { name: f.name, w, h, img: real ? f.floorplanImg : '', walls, devices: devs };
    });
    if (!floors.length) floors.push({ name: '1F', w: 1300, h: 1000, img: '', walls: [], devices: [] });
    return { id: plan ? plan.id : '', name: plan ? plan.name : '自由試用', label: plan ? plan.label : '', canSwap, swapOpen, floors };
  }
  function sendEditor() {
    const f = $('edFrame');
    if (f && edView) { edView.swapOpen = swapOpen; f.contentWindow.postMessage({ type: 'fpw-plan', view: edView }, '*'); }
  }
  function setSwapOpen(v) {
    swapOpen = v;
    if ($('swapDrawer')) $('swapDrawer').classList.toggle('open', v);
    if ($('swap')) $('swap').classList.toggle('on', v);
    if ($('edFrame')) $('edFrame').contentWindow.postMessage({ type: 'fpw-swap', open: v }, '*');
  }
  // Drawer handlers; switching tabs redraws only the drawer so the editor is not reloaded.
  function bindSwapDrawer(plan, allBundles) {
    if (!$('swapDrawer')) return;
    $('swapClose').onclick = () => setSwapOpen(false);
    $('swapDrawer').querySelectorAll('[data-swap-tab]').forEach(t => (t.onclick = () => {
      swapTab = t.dataset.swapTab;
      const tmp = document.createElement('div'); tmp.innerHTML = swapDrawer(plan);
      $('swapDrawer').replaceWith(tmp.firstElementChild); bindSwapDrawer(plan, allBundles);
    }));
    $('swapDrawer').querySelectorAll('[data-swap]').forEach(btn => (btn.onclick = () => {
      const nb = allBundles.find(x => bundleKey(x) === btn.dataset.swap);
      if (nb && plan && bundleKey(nb) !== plan.bundleId) swapBundle(plan, nb);
    }));
  }
  // Messages from the embedded editor layout.
  window.addEventListener('message', e => {
    const d = e.data || {};
    if (d.type !== 'fpw-ed') return;
    if (d.action === 'ready') sendEditor();
    if (d.action === 'back') go('plans');
    if (d.action === 'home') go('home');
    if (d.action === 'swap') setSwapOpen(!swapOpen);
    if (d.action === 'login') loginFromTop();
    // a router dragged in the editor: keep its new spot in the plan (auto-save)
    // a router placed in the editor (拖曳或點選放置): add it to the plan (auto-save)
    if (d.action === 'add') {
      const plan = activePlan(), fl = plan && plan.project.floors[d.floor];
      const fv = edView && edView.floors[d.floor], k = (fv && fv.k) || [1, 1];
      if (fl) { (fl.routers = fl.routers || []).push({ name: d.model, displayName: d.label, position: { x: Math.round(d.x / k[0]), y: Math.round(d.y / k[1]) }, height: 1, rotate: 0, meshGroup: null, meshRole: null, mac: null }); plan.updatedAt = Date.now(); savePlans(); }
      if (fv) fv.devices.push({ label: d.label, x: d.x, y: d.y });
    }
    if (d.action === 'move') {
      const plan = activePlan(), r = plan && plan.project.floors[d.floor] && plan.project.floors[d.floor].routers[d.index];
      const fv = edView && edView.floors[d.floor], k = (fv && fv.k) || [1, 1];
      if (r) { r.position = { x: Math.round(d.x / k[0]), y: Math.round(d.y / k[1]) }; plan.updatedAt = Date.now(); savePlans(); }
      const v = fv && fv.devices[d.index];
      if (v) { v.x = d.x; v.y = d.y; }
    }
  });
  // Right-side drawer listing the recommendation's bundles; picking one swaps the plan's devices.
  function swapDrawer(plan) {
    const { models, bundles, allBundles } = results();
    // 推薦機種: best config of each top model (same as the results cards); 推薦組合: the top bundles.
    const modelList = models.slice(0, 3).map(m => allBundles.find(b => b.r.id === m.id)).filter(Boolean);
    const lists = { model: modelList, bundle: bundles };
    if (!swapTab) swapTab = !modelList.some(b => bundleKey(b) === plan.bundleId) && bundles.some(b => bundleKey(b) === plan.bundleId) ? 'bundle' : 'model';
    const item = (b, i) => {
      const on = bundleKey(b) === plan.bundleId;
      return `<button class="swap-item${on ? ' on' : ''}" data-swap="${esc(bundleKey(b))}" ${on ? 'aria-current="true"' : ''}>
        <img src="${productImg(b.r.id)}" alt="" onerror="this.style.visibility='hidden'">
        <span class="swap-main"><span class="swap-name">${i < 3 ? rankTag(i + 1) : ''}${esc(b.r.id)}${b.N > 1 ? ` <span class="muted">＋ ${esc(b.n.id)}</span>` : ''}</span>
        <span class="swap-meta">共 ${b.N} 台 · 各樓層 ${b.floorUnits.join(' / ')} 台</span></span>
        ${on ? '<span class="swap-cur">目前</span>' : ''}
      </button>`;
    };
    const tabBtn = (k, label) => `<button class="${swapTab === k ? 'on' : ''}" data-swap-tab="${k}">${label}</button>`;
    return `<aside class="swap-drawer${swapOpen ? ' open' : ''}" id="swapDrawer" aria-label="試其他套組">
      <div class="swap-head"><div><b>試其他套組</b><div class="muted small">選一組直接替換「${esc(plan.name)}」的裝置，牆面與平面圖保留</div></div><button class="np-x" id="swapClose" aria-label="關閉">×</button></div>
      <div class="swap-tabs"><div class="seg seg-sm">${tabBtn('model', '推薦機種')}${tabBtn('bundle', '推薦組合')}</div></div>
      <div class="swap-list">${lists[swapTab].length ? lists[swapTab].map(item).join('') : '<p class="muted small" style="padding:8px">沒有符合條件的組合</p>'}</div>
    </aside>`;
  }

  // ── Simple confirm dialog ──
  function askConfirm(title, detail, okLabel = '刪除') {
    return new Promise(resolve => {
      const wrap = document.createElement('div');
      wrap.className = 'ask-wrap';
      wrap.innerHTML = `<div class="ask" role="alertdialog" aria-modal="true"><div class="ask-title"></div><div class="ask-detail"></div><div class="ask-actions"><button class="btn btn-ghost btn-sm" data-a="0">取消</button><button class="btn btn-sm ask-danger" data-a="1"></button></div></div>`;
      wrap.querySelector('.ask-title').textContent = title;
      wrap.querySelector('.ask-detail').textContent = detail || '';
      wrap.querySelector('[data-a="1"]').textContent = okLabel;
      const done = v => { document.removeEventListener('keydown', onKey); wrap.remove(); resolve(v); };
      const onKey = e => { if (e.key === 'Escape') done(false); if (e.key === 'Enter') done(true); };
      wrap.onclick = e => { if (e.target === wrap) done(false); const a = e.target.closest('[data-a]'); if (a) done(a.dataset.a === '1'); };
      document.addEventListener('keydown', onKey);
      document.body.appendChild(wrap);
      wrap.querySelector('[data-a="1"]').focus();
    });
  }

  // ── 登入（示意，不連後端）──
  // 預設不登入；未登入時「需求分析與推薦」「自行配置與模擬」各只能保留 1 組，要新增第 2 組就請他登入。
  const AUTH_KEY = 'fpw_auth', GUEST_MAX = 1;
  let auth = null;
  try { auth = JSON.parse(localStorage.getItem(AUTH_KEY)); } catch (e) { /* ignore */ }
  const loggedIn = () => !!auth;
  const KIND_NAME = { rec: '需求分析與推薦', plan: '自行配置與模擬' };
  const countOf = kind => store.plans.filter(x => (kind === 'rec' ? x.kind === 'rec' : isPlan(x))).length;
  const canAdd = kind => loggedIn() || countOf(kind) < GUEST_MAX;
  // Going to the results would add a 推薦紀錄 (not editing one, and no record has these answers yet).
  // 未登入且已滿：這一輪（修改需求、從方案新增）改答案就覆蓋這一輪的推薦紀錄，不會到「查看推薦」才被擋。
  const roundRec = (round = state.round) => (canAdd('rec') ? null : store.plans.find(x => x.kind === 'rec' && x.prefs.round === round) || null);
  const newRecNeeded = () => (state.country || 'TW') === 'TW'
    && !(state.editingRecId && store.plans.some(x => x.id === state.editingRecId))
    && !roundRec()
    && !store.plans.some(x => x.kind === 'rec' && samePrefs(x.prefs, prefsOf()));
  function setAuth(a) {
    auth = a;
    try { a ? localStorage.setItem(AUTH_KEY, JSON.stringify(a)) : localStorage.removeItem(AUTH_KEY); } catch (e) { /* ignore */ }
    renderAuth();
  }
  // Resolves true when there is room (or the user logged in), false when they cancelled.
  function needRoom(kind) {
    if (canAdd(kind)) return Promise.resolve(true);
    return new Promise(resolve => {
      const wrap = document.createElement('div');
      wrap.className = 'ask-wrap';
      wrap.innerHTML = `<div class="ask ask-login" role="alertdialog" aria-modal="true" aria-labelledby="alTitle" aria-describedby="alDetail">
        <div class="ask-login-ico"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></div>
        <div class="ask-title" id="alTitle">登入後才能新增第 2 組<br>「${KIND_NAME[kind]}」</div>
        <div class="ask-detail" id="alDetail">未登入狀態下只能保留 1 組，你已經有 1 組了。<br>要繼續使用「${KIND_NAME[kind]}」，請先登入 ASUS 帳號，登入後不限數量。</div>
        <div class="ask-login-acts"><button class="btn" data-a="1">登入 ASUS 帳號</button><button class="btn btn-ghost" data-a="0">先不要</button></div></div>`;
      const done = v => { document.removeEventListener('keydown', onKey); wrap.remove(); if (v) openLogin().then(resolve); else resolve(false); };
      const onKey = e => { if (e.key === 'Escape') done(false); };
      wrap.onclick = e => { if (e.target === wrap) done(false); const a = e.target.closest('[data-a]'); if (a) done(a.dataset.a === '1'); };
      document.addEventListener('keydown', onKey);
      document.body.appendChild(wrap);
      wrap.querySelector('[data-a="1"]').focus();
    });
  }
  // 居家配置 would make a new plan but there is no room: ask first; cancel goes back to the results.
  function planGate(el) {
    el.innerHTML = '<div class="page-full"></div>';
    needRoom('plan').then(ok => { if (location.hash !== '#floorplan') return; if (ok) render(); else { state.newPlanFrom = null; save(); go('results'); } });
  }
  // Full-screen sign-in page (layout after Site Manager 1_SIGN_IN). Resolves true once signed in.
  const PROVIDERS = [
    ['asus', 'ASUS', 'A', '#2f5fd0'], ['google', 'Google', 'G', '#e4513d'], ['facebook', 'Facebook', 'f', '#1877f2'],
    ['apple', 'Apple', '', '#111'], ['wechat', 'WeChat', 'W', '#3fb950'],
  ];
  const APPLE_SVG = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.9-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.8zM14.1 5.8c.6-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.5 2.8-1.3z"/></svg>';
  let loginOpen = null;
  function openLogin() {
    if (loginOpen) return loginOpen;
    loginOpen = new Promise(resolve => {
      const pg = document.createElement('div');
      pg.className = 'login-page';
      pg.setAttribute('role', 'dialog'); pg.setAttribute('aria-modal', 'true'); pg.setAttribute('aria-labelledby', 'lgTitle');
      pg.innerHTML = `<button class="login-close" data-close aria-label="關閉，不登入">×</button>
        <div class="login-main">
          <div class="login-eyebrow">ASUS Signal Plan</div>
          <h1 class="login-hero">讓每個角落都有好訊號</h1>
          <p class="login-tags">需求分析與推薦 ｜ 自行配置與模擬 ｜ 規劃紀錄雲端保存</p>
          <div class="login-card">
            <h2 id="lgTitle">登入</h2>
            <p>登入 ASUS 帳號，保存不限數量的規劃紀錄。</p>
            <div class="login-providers">${PROVIDERS.map(([k, n, ch, c]) => `<button class="login-prov" data-prov="${k}"><span class="login-prov-ico" style="background:${c}">${k === 'apple' ? APPLE_SVG : ch}</span><span>${n}</span></button>`).join('')}</div>
          </div>
        </div>`;
      const done = ok => { document.removeEventListener('keydown', onKey); pg.classList.add('out'); setTimeout(() => pg.remove(), 200); loginOpen = null; resolve(ok); };
      const onKey = e => { if (e.key === 'Escape') done(false); };
      pg.querySelectorAll('[data-close]').forEach(b => (b.onclick = () => done(false)));
      pg.querySelectorAll('[data-prov]').forEach(b => (b.onclick = () => {
        if (pg.querySelector('.oa-wrap')) return;
        accountChooser(pg, PROVIDERS.find(x => x[0] === b.dataset.prov)).then(acct => {
          if (!acct) { b.focus(); return; }
          setAuth(acct); done(true);
        });
      }));
      document.addEventListener('keydown', onKey);
      document.body.appendChild(pg);
      pg.querySelector('.login-prov').focus();
    });
    return loginOpen;
  }
  // 第三方登入視窗（以 Google 的樣式為主）：選擇帳戶 → 登入中 → 登入成功。Resolves to the account, or null.
  const DEMO_ACCTS = [['王小明', 'xiaoming.wang', '#1a73e8'], ['林雅婷', 'yating.lin', '#d93025']];
  const GOOGLE_G = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.2-2.7l-3.5-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.2v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.2a11 11 0 0 0 0 9.9z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1A11 11 0 0 0 2.2 7.1l3.6 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>';
  function accountChooser(host, [k, n, ch, c]) {
    return new Promise(resolve => {
      const domain = k === 'google' ? 'gmail.com' : k === 'asus' ? 'asus.com' : 'example.com';
      const accts = DEMO_ACCTS.map(([name, user, color]) => ({ name, email: `${user}@${domain}`, color }));
      const mark = k === 'google' ? GOOGLE_G : `<span class="oa-mark" style="background:${c}">${k === 'apple' ? APPLE_SVG : ch}</span>`;
      const w = document.createElement('div');
      w.className = 'oa-wrap';
      w.innerHTML = `<div class="oa" role="dialog" aria-modal="true" aria-labelledby="oaTitle">
        <div class="oa-bar" aria-hidden="true"></div>
        <div class="oa-top">${mark}<span>使用 ${n} 帳戶登入</span><button class="oa-x" data-x aria-label="取消">×</button></div>
        <div class="oa-body" id="oaBody"></div></div>`;
      const body = w.querySelector('#oaBody');
      const close = v => { document.removeEventListener('keydown', onKey); w.classList.add('out'); setTimeout(() => w.remove(), 180); resolve(v); };
      const onKey = e => { if (e.key === 'Escape' && !w.classList.contains('busy')) close(null); };
      const av = a => `<span class="oa-av" style="background:${a.color}">${esc(a.name[0].toUpperCase())}</span>`;
      const choose = () => {
        body.innerHTML = `<h2 id="oaTitle">選擇帳戶</h2><p class="oa-sub">以繼續前往 <b>ASUS Signal Plan</b></p>
          <ul class="oa-list">${accts.map((a, i) => `<li><button data-acct="${i}">${av(a)}<span><b>${esc(a.name)}</b><small>${esc(a.email)}</small></span></button></li>`).join('')}
            <li><button data-other><span class="oa-av oa-av-add"><svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="4"/><path d="M3 20a7 7 0 0 1 12.5-4.3M18 14v6m-3-3h6"/></svg></span><span><b>使用其他帳戶</b></span></button></li></ul>
          <p class="oa-legal">為了繼續操作，${n} 會將你的姓名、電子郵件地址和個人資料相片提供給 ASUS Signal Plan。（示意畫面，不會真的連線）</p>`;
        body.querySelectorAll('[data-acct]').forEach(b => (b.onclick = () => signIn(accts[+b.dataset.acct])));
        body.querySelector('[data-other]').onclick = other;
        body.querySelector('[data-acct]').focus();
      };
      const other = () => {
        body.innerHTML = `<h2 id="oaTitle">登入</h2><p class="oa-sub">繼續前往 <b>ASUS Signal Plan</b></p>
          <label class="oa-field"><input id="oaEmail" type="email" placeholder=" " value="demo.user@${domain}" autocomplete="off"><span>電子郵件地址或電話號碼</span></label>
          <div class="oa-acts"><button class="oa-link" data-back>返回</button><button class="oa-next" data-next>繼續</button></div>`;
        const inp = body.querySelector('#oaEmail'); inp.focus(); inp.select();
        const go2 = () => { const em = inp.value.trim(); if (!/.+@.+/.test(em)) { inp.parentElement.classList.add('err'); return; } signIn({ name: em.split('@')[0], email: em, color: '#188038' }); };
        body.querySelector('[data-next]').onclick = go2; inp.onkeydown = e => { if (e.key === 'Enter') go2(); };
        body.querySelector('[data-back]').onclick = choose;
      };
      const signIn = a => {
        w.classList.add('busy');
        body.innerHTML = `<div class="oa-wait">${av(a)}<b>${esc(a.name)}</b><small>${esc(a.email)}</small><p class="oa-status" aria-live="polite">正在登入…</p></div>`;
        const st = body.querySelector('.oa-status');
        setTimeout(() => { st.textContent = '正在確認帳戶權限…'; }, 900);
        setTimeout(() => {
          w.classList.remove('busy'); w.classList.add('ok');
          body.innerHTML = `<div class="oa-done"><svg class="oa-check" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="m15 27 7 7 15-16"/></svg><b>登入成功</b><small>歡迎，${esc(a.name)}</small></div>`;
          setTimeout(() => { close({ provider: k, providerName: n, name: a.name, email: a.email, color: a.color, at: Date.now() }); }, 1100);
        }, 1900);
      };
      w.querySelector('[data-x]').onclick = () => { if (!w.classList.contains('busy')) close(null); };
      document.addEventListener('keydown', onKey);
      host.appendChild(w);
      choose();
    });
  }
  // 右上角／側欄登入：登入完回到首頁。
  function loginFromTop() { openLogin().then(ok => { if (ok) { if (currentId() === 'home') render(); else go('home'); } }); }
  // Top right: 登入 button, or the account avatar with 登出.
  function renderAuth() {
    const slot = $('authSlot'); if (!slot) return;
    if (!auth) {
      slot.innerHTML = '<button class="tb-round tb-acct" id="loginBtn" aria-label="帳號：登入" title="帳號・登入"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3.2"/><path d="M6.2 18.4a6.5 6.5 0 0 1 11.6 0"/></svg></button>';
      $('loginBtn').onclick = loginFromTop;
      return;
    }
    const p = PROVIDERS.find(x => x[0] === auth.provider) || PROVIDERS[0];
    const ini = esc((auth.name || '?')[0].toUpperCase());
    slot.innerHTML = `<button class="acct-btn" id="acctBtn" aria-haspopup="true" aria-expanded="false" aria-label="帳號：${esc(auth.name)}"><span style="background:${auth.color || p[3]}">${ini}</span></button>
      <div class="acct-pop" id="acctPop" hidden><span class="acct-pop-av" style="background:${auth.color || p[3]}">${ini}</span><b>${esc(auth.name)}</b>${auth.email ? `<small>${esc(auth.email)}</small>` : ''}<small class="acct-via">以 ${esc(p[1])} 帳號登入</small><button class="acct-out" id="acctOut">登出</button></div>`;
    const pop = $('acctPop'), btn = $('acctBtn');
    btn.onclick = e => { e.stopPropagation(); pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden)); };
    $('acctOut').onclick = () => { setAuth(null); toast('已登出'); if (currentId() === 'plans') render(); };
  }
  document.addEventListener('click', e => { const pop = $('acctPop'); if (pop && !pop.hidden && !e.target.closest('#authSlot')) { pop.hidden = true; $('acctBtn').setAttribute('aria-expanded', 'false'); } });
  renderAuth();

  // ── Toast ──
  let toastTimer;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1800); }

  // ── Demo bar ──
  function updateDemoBar(s) { $('demo-bar-pagenum').textContent = s.code; $('demo-bar-desc').textContent = s.description; $('demo-bar-desc').title = s.description; }
  function renderPageList(cur) {
    const list = $('demo-bar-pagelist');
    list.replaceChildren(...SCREENS.map(s => {
      const item = document.createElement('div');
      item.className = 'demo-bar-pagelist-item' + (s.id === cur ? ' current' : '');
      item.innerHTML = '<span class="demo-bar-pagelist-num"></span><span class="demo-bar-pagelist-desc"></span>';
      item.children[0].textContent = s.code; item.children[1].textContent = s.description;
      item.onclick = () => { list.classList.remove('show'); unlockFor(s.id); go(s.id); };
      return item;
    }));
  }
  $('demo-bar-pagenum-btn').onclick = () => { if ($('demo-bar-pagelist').classList.toggle('show')) renderPageList(currentId()); };
  document.addEventListener('click', e => { if (!e.target.closest('.demo-bar-pagenum-wrap')) $('demo-bar-pagelist').classList.remove('show'); });
  $('demo-bar-reset').onclick = () => {
    state = initial(); save(); clearFloorplanProject();
    store = { activeId: null, seq: 0, plans: [] }; savePlans();
    setAuth(null);
    decisions = []; renderDecisionBar(); closeDecision();
    if (currentId() === 'home') render(); else go('home');
  };

  // Demo data for meetings: 2 推薦紀錄 (2 + 1 plans) and 3 自由配置 (plans without a record).
  function seedDemo() {
    const day = 86400000;
    const scenarios = [
      { rec: true, prefs: { p: [0] }, tries: [0, 1] },                                        // 全屋覆蓋
      { rec: true, prefs: { p: [0, 1], top: 1, s: [2] }, tries: [0] },                        // 全屋覆蓋＋遊戲
      { rec: false, prefs: { p: [2], s: [0] }, tries: [0] },                                  // 居家工作
      { rec: false, prefs: { p: [3], s: [4], styles: ['quiet'] }, tries: [0] },               // 影音串流
      { rec: false, prefs: { p: [5], s: [1], area: 40 * PING, floors: 3 }, tries: [0] },      // 智慧家庭 3 層
    ];
    store = { activeId: null, seq: 0, recSeq: 0, plans: [] };
    let ts = Date.now() - 6 * day, layout = null, lastAttached = null;
    scenarios.forEach(sc => {
      state = Object.assign(initial(), sc.prefs, { prefsDone: true, decisionsSeen: { next: true } });
      const { u, models, bundles } = results();
      if (sc.rec) {
        store.recSeq += 1;
        store.plans.push({ id: 'rc_demo' + store.recSeq, kind: 'rec', name: '推薦紀錄 ' + store.recSeq, createdAt: ts, updatedAt: ts + sc.tries.length * .6 * day, prefs: prefsOf(), top: models.slice(0, 3).map(m => m.id), bundle: bundles[0] ? bundleLabel(bundles[0]) : '' });
      }
      sc.tries.forEach(i => {
        const b = bundles[i];
        if (!b) return;
        ts += .6 * day;
        const same = layout && layout.floors.length === b.floorUnits.length ? layout : null;
        const { project } = placeOnLayout(b, u, same);
        if (!layout) layout = project;
        // Vary the main unit's spot a little so each demo plan looks like a different placement.
        const main = project.floors[0].routers[0], shift = [[0, 0], [-170, -90], [150, 60], [-120, 80], [160, -100], [60, 110]][store.seq % 6];
        if (main) main.position = { x: Math.round(main.position.x + shift[0]), y: Math.round(main.position.y + shift[1]) };
        store.seq += 1;
        const plan = { id: 'pl_demo' + store.seq, name: '方案 ' + store.seq, createdAt: ts, updatedAt: ts, prefs: prefsOf(), bundleId: bundleKey(b), label: bundleLabel(b), units: b.N, project };
        store.plans.push(plan);
        if (sc.rec) lastAttached = plan;
      });
      ts += .4 * day;
    });
    // Open the newest plan that belongs to a record; 我的規劃 expands its group.
    const cur = lastAttached;
    state = Object.assign(initial(), JSON.parse(JSON.stringify(cur.prefs)), { prefsDone: true, bundleId: cur.bundleId, decisionsSeen: { next: true } });
    store.activeId = cur.id;
    const newestPlan = store.plans.filter(isPlan).sort((a, b) => b.createdAt - a.createdAt)[0];
    store.seenAt = newestPlan.createdAt - 1; plansVisitNew = null; // 方案 6 shows as new
    clearFloorplanProject(); savePlans(); save();
    decisions = []; renderDecisionBar(); closeDecision();
    if (currentId() === 'home') render(); else go('home');
    toast('已載入示範資料：2 筆推薦紀錄、6 個方案（我的規劃有 1 筆新資料）');
  }
  $('demo-bar-sample').onclick = seedDemo;

  function openDecision(name) {
    const d = DECISIONS[name];
    $('flow-decision-title').textContent = d.title;
    $('flow-decision-options').replaceChildren(...d.options.map(o => {
      const btn = document.createElement('button');
      btn.className = 'flow-decision-option'; btn.textContent = o.label;
      btn.onclick = () => chooseDecision(name, o.value);
      return btn;
    }));
    const el = $('flow-decision'); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  function closeDecision() { $('flow-decision').classList.remove('show'); }
  function chooseDecision(name, value) {
    const d = DECISIONS[name], opt = d.options.find(o => o.value === value);
    decisions = decisions.slice(0, d.index); decisions[d.index] = { name, value };
    renderDecisionBar(); closeDecision();
    if (opt.to === 'floorplan' && !state.bundleId) pickBundle(results().bundles[0]);
    if (opt.to) go(opt.to);
  }
  function renderDecisionBar() {
    $('demo-bar-decisions').replaceChildren(...decisions.filter(Boolean).map(({ name, value }) => {
      const d = DECISIONS[name], sel = document.createElement('select');
      sel.className = 'demo-bar-decision'; sel.title = d.title;
      d.options.forEach(o => sel.add(new Option(`${d.label}: ${o.short}`, o.value, false, o.value === value)));
      sel.onchange = () => chooseDecision(name, sel.value);
      return sel;
    }));
  }
  $('flow-decision-close').onclick = closeDecision;

  // ── Linear flow: 偏好設定 → 推薦結果 → 居家配置 ──
  const FLOW = [
    { key: 'prefs', label: '偏好設定', to: 'home-size' },
    { key: 'rank', label: '推薦結果', to: 'results' },
    { key: 'plan', label: '居家配置', to: 'floorplan' },
  ];
  // Highest step the user has unlocked: prefs always; results after finishing the
  // questionnaire; floor plan once a bundle was picked on the results page.
  function unlocked() { return state.bundleId || state.seededKey === 'blank' || freeOpen() ? 2 : state.prefsDone ? 1 : 0; }
  function stepOf(s) { return FLOW.findIndex(f => f.key === s.rail); }

  function renderStepper(s) {
    const nav = $('flowSteps'), cur = stepOf(s);
    // The editor page gets the full height: no stepper once the floor plan is open.
    nav.hidden = cur < 0 || s.id === 'floorplan';
    nav.parentElement.classList.toggle('has-steps', !nav.hidden); // the steps replace the page title in the top bar
    if (nav.hidden) return;
    const max = unlocked();
    const hints = ['', '', '拖曳調整位置，查看訊號覆蓋'];
    const finished = i => (i === 0 ? state.prefsDone : i === 1 ? !!state.bundleId : false);
    const op = activePlan(), orphanOpen = s.id === 'floorplan' && op && !op.free && state.loadedPlanId === op.id && !recOf(op);
    nav.innerHTML = FLOW.map((f, i) => {
      const cls = i === cur ? 'current' : i <= max ? 'done' : 'locked';
      const off = cls === 'locked' || (orphanOpen && i < cur);
      return (i ? `<span class="fs-line${finished(i - 1) ? ' done' : ''}"></span>` : '')
        + `<button class="fs-step ${cls}" data-to="${f.to}" ${off ? 'disabled' : ''} title="${cls === 'locked' ? '請先完成前一步' : orphanOpen && i < cur ? '此方案的推薦紀錄已刪除' : f.label}"><span class="fs-dot">${i !== cur && finished(i) ? '✓' : i + 1}</span><span class="fs-label">${f.label}</span></button>`;
    }).join('') + (state.newPlanFrom && cur < 2
      ? `<span class="fs-hint fs-newplan">新增方案中：沿用「${esc((store.plans.find(x => x.id === state.newPlanFrom) || {}).name || '')}」的格局 <button class="link-btn" id="cancelNew">取消</button></span>`
      : `<span class="fs-hint">${hints[cur]}</span>`);
    const cancel = nav.querySelector('#cancelNew');
    if (cancel) cancel.onclick = () => { const id = state.newPlanFrom; state.newPlanFrom = null; save(); openPlan(id); };
    nav.querySelectorAll('.fs-step:not([disabled])').forEach(b => (b.onclick = () => { if (b.dataset.to !== location.hash.slice(1)) go(b.dataset.to); }));
  }

  // Demo page list may jump anywhere: fill in prerequisites with defaults.
  function unlockFor(id) {
    const need = stepOf(screenById[id]);
    if (need >= 1) state.prefsDone = true;
    if (need >= 2 && !state.bundleId && state.seededKey !== 'blank') pickBundle(results().bundles[0]);
    save();
  }

  // ── Router ──
  function currentId() { const id = location.hash.slice(1); return screenById[id] ? id : SCREENS[0].id; }
  let prevScreen = null, screenEntered = true, plansVisitNew = null;
  function render() {
    let s = screenById[currentId()];
    if (prevScreen === 'floorplan' && s.id !== 'floorplan') capturePlan();
    pendingToasts.forEach(clearTimeout); pendingToasts = [];
    screenEntered = prevScreen !== s.id;
    prevScreen = s.id;
    const need = stepOf(s), max = unlocked();
    if (need > max) {
      toast(max === 0 ? '請先完成偏好設定' : '請先在推薦結果選一組套組');
      location.replace('#' + FLOW[max].to);
      return;
    }
    if (s.id !== 'results') closeDecision();
    renderStepper(s);
    updateDemoBar(s);
    renderRail(s.rail);
    const el = $('screen');
    el.scrollTop = 0;
    s.render(el);
    renderRail(s.rail); // pages may add records/plans while rendering: refresh the new-data dot
    const TITLES = { home: '首頁', needs: '偏好設定', care: '偏好設定', 'home-size': '偏好設定', results: '推薦結果', model: '機種詳情', exit: '前往購買', plans: '我的規劃', floorplan: '居家配置' };
    $('pageTitle').textContent = TITLES[s.id] || '';
    document.querySelector('.app').classList.toggle('editor', s.id === 'floorplan' && NEW_EDITOR);
    document.title = 'ASUS Signal Plan';
  }
  if (new URLSearchParams(location.search).get('demo') === '0') document.body.classList.add('no-demo');
  // '#try' = free floor plan trial without a recommendation (used by the landing page)
  function route() {
    // leaving for 首頁 / 我的規劃 ends "editing a 推薦紀錄": a later run must not overwrite that card
    if (state.editingRecId && ['#home', '#plans', '#try', ''].includes(location.hash)) { state.editingRecId = null; save(); }
    if (location.hash === '#try') {
      location.replace(tryReturn || '#home'); tryReturn = null;
      needRoom('plan').then(ok => ok && planSetupDialog({ needCountry: true, layoutFrom: null })).then(setup => {
        if (!setup) return;
        capturePlan();
        if (setup.country) state.country = setup.country;
        const plan = createFreePlan(setup);
        state.bundleId = null; state.seededKey = null; save();
        loadPlanIntoApp(plan);
        go('floorplan');
        if (setup.source === 'upload') setTimeout(() => toast('請先設定比例尺：在平面圖上標出一段已知長度'), 900);
      });
      return;
    }
    render();
  }
  // Unfinished questionnaire is not kept across visits: back to the open plan's prefs, or defaults.
  if (state.inProgress || !state.prefsDone) {
    const cur = activePlan();
    if (cur && !cur.free) state = Object.assign(state, JSON.parse(JSON.stringify(cur.prefs)), { round: cur.prefs.round, bundleId: cur.bundleId, prefsDone: true });
    else state = Object.assign(initial(), { decisionsSeen: state.decisionsSeen || {}, seededKey: state.seededKey === 'blank' ? 'blank' : null });
    state.newPlanFrom = null; state.inProgress = false; save();
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeunload', () => capturePlan());
  // first paint after the 3D background is ready (or gave up), so the scene panels use it
  // paint right away; the 3D background (a module that needs a moment) swaps into the scene panels when ready
  route();
  if (window.FPW3D_READY) window.FPW3D_READY.then(() => {
    document.documentElement.classList.remove('wait-3d');
    if (window.FPWHomeScene && window.FPWHomeScene.is3D && document.querySelector('.home2-demo')) render();
  });
})();
