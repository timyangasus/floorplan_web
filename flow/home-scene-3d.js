// 3D background for the home / questionnaire / results scenes (replaces the framed 2D drawing).
// One full-screen WebGL canvas sits behind the whole app; each page's scene panel only tells it
// where the house should sit (its own box on screen) and what to show: the layout for the area,
// the floor on screen, the devices and their coverage. The page's own UI floats on top as acrylic.
// Same API as home-scene.js (mount → setMode / setNote / update / drop); falls back to that 2D
// drawing when WebGL is not available, and for the login page art.
// Loaded as a classic (deferred) script, not a module: Chrome blocks local module files when the page is
// opened straight from disk (file://), which silently dropped the 3D scene back to the 2D drawing.
// Classic scripts load fine there, and import() still resolves 'three' through the page's import map.
(async () => {
'use strict';
const A = 'three/addons/';
const [THREE, { RoundedBoxGeometry }, { RoomEnvironment }, { EffectComposer }, { RenderPass }, { ShaderPass }, { OutputPass },
  { HorizontalTiltShiftShader }, { VerticalTiltShiftShader }] = await Promise.all([
  import('three'), import(A + 'geometries/RoundedBoxGeometry.js'), import(A + 'environments/RoomEnvironment.js'),
  import(A + 'postprocessing/EffectComposer.js'), import(A + 'postprocessing/RenderPass.js'), import(A + 'postprocessing/ShaderPass.js'),
  import(A + 'postprocessing/OutputPass.js'), import(A + 'shaders/HorizontalTiltShiftShader.js'), import(A + 'shaders/VerticalTiltShiftShader.js'),
]);

const SVG = window.FPWHomeScene;
try { if (SVG && SVG._data) boot(); } catch (e) { console.warn('3D 場景無法使用，改用平面插圖', e); }
if (window.__fpw3d) window.__fpw3d();

function boot() {
  const { LAYOUTS, USE_ROOMS, DEMOS, CARDS, STEP_MS, layoutIndex } = SVG._data;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the original 2房1廳 drawing, as rooms (same 420 × 320 footprint as the generated plans)
  const L0 = { W: 420, D: 320, rooms: [['客廳', 'living', 0, 0, 220, 192], ['餐廚區', 'open', 0, 192, 220, 128], ['主臥室', 'bed', 220, 0, 200, 138], ['書房', 'study', 220, 138, 200, 182]] };
  const planOf = li => (li ? LAYOUTS[li] : L0);
  const HALL = [232, 212]; // results: the lone main router rests in the open centre of the plan, clear of furniture
  const SPOTS = [[[190, 140]], [[130, 105], [320, 235]], [[110, 90], [330, 85], [270, 255]], [[100, 85], [330, 80], [300, 260], [90, 255]]];
  const USES = [{ at: [395, 60], label: '全屋覆蓋' }, { at: [360, 280], label: '遊戲' }, { at: [300, 200], label: '居家工作' }, { at: [200, 108], label: '影音串流' }, { at: [70, 135], label: '直播／內容創作' }, { at: [120, 255], label: '智慧家庭' }];

  // plan space (what the pages use: 420 × 320, devices included) → metres, house centred on the origin
  const S = 12 / 420, HW = 6, HD = 320 * S / 2, WALL_H = 1.15;
  const wx = u => u * S - HW, wz = v => v * S - HD;

  // ── renderer (one for the whole app) ──
  const host = document.createElement('div');
  host.id = 'bg3d'; host.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  host.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  document.body.prepend(host);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  const BG = new THREE.Color('#eef0f4');
  const scene = new THREE.Scene();
  scene.background = BG;
  // Questionnaire backdrop: a soft coloured "mica" gradient with light blobs, so the acrylic cards on top read as layers
  const bgTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d');
    const lin = g.createLinearGradient(0, 0, 512, 320); lin.addColorStop(0, '#dfe6fb'); lin.addColorStop(.55, '#e7e3f8'); lin.addColorStop(1, '#d9eef0');
    g.fillStyle = lin; g.fillRect(0, 0, 512, 320);
    // colour only behind the question panel (left); fades to light grey toward the floor plan
    [[60, 60, 190, 'rgba(120,150,255,.6)'], [170, 260, 180, 'rgba(170,140,250,.45)'], [230, 40, 140, 'rgba(110,210,205,.4)'], [40, 300, 140, 'rgba(255,190,210,.35)']].forEach(([x, y, r, col]) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 512, 320);
    });
    const fade = g.createLinearGradient(0, 0, 512, 0); fade.addColorStop(.3, 'rgba(242,243,247,0)'); fade.addColorStop(.58, 'rgba(242,243,247,1)'); fade.addColorStop(1, 'rgba(242,243,247,1)');
    g.fillStyle = fade; g.fillRect(0, 0, 512, 320);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  void RoomEnvironment; // no PMREM environment: it costs ~1 s of shader work at start; the lights below carry the clay look

  const world = new THREE.Group(); scene.add(world); // the floor on screen (slides when the floor changes)
  const houseG = new THREE.Group(), devG = new THREE.Group(), fx = new THREE.Group(), plates = new THREE.Group();
  world.add(houseG, devG, fx); scene.add(plates);

  const clay = (c, r = .92) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });
  const M = {
    slab: clay('#dfe1e6'), floor: clay('#f2f3f5'), wall: clay('#fbfbfc'), cap: clay('#c4c8d0', .8),
    soft: clay('#e4e5e9'), mid: clay('#d2d4da'), dark: clay('#9a9ea8', .7), screen: clay('#3a3e47', .35),
    rug: clay('#e8e9ed', 1), green: clay('#c9cfc9'),
  };
  // per-theme tints: 'base' = neutral clay (home, results); 'q' = the same grey clay over the coloured questionnaire backdrop
  const THEMES = {
    base: { slab: '#dfe1e6', floor: '#f2f3f5', wall: '#fbfbfc', cap: '#c4c8d0', soft: '#e4e5e9', mid: '#d2d4da', dark: '#9a9ea8', rug: '#e8e9ed', green: '#c9cfc9', hemi: '#cfd3dc', shadow: .15 },
    q: { slab: '#d3d6dc', floor: '#efefee', wall: '#fdfdfd', cap: '#b4b9c2', soft: '#e3e4e6', mid: '#c9ccd2', dark: '#878c96', rug: '#e6e5e2', green: '#c2c9c4', hemi: '#cbcfd6', shadow: .2 }, // refined grey clay; only the backdrop differs from home
  };
  let theme = '';
  function setTheme(name) {
    if (name === theme) return; theme = name; const t = THEMES[name];
    Object.keys(M).forEach(k => { if (t[k]) M[k].color.set(t[k]); });
    hemi.groundColor.set(t.hemi); ground.material.opacity = t.shadow;
    scene.background = name === 'q' ? bgTex : BG;
    wake(400);
  }
  const box = (w, h, d, m, r = .04) => { const g = r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  const grp = (...parts) => { const g = new THREE.Group(); parts.forEach(([o, x, y, z]) => { o.position.set(x, y, z); g.add(o); }); return g; };

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: .15 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.42; ground.receiveShadow = true; scene.add(ground);
  // Soft grounding under the house: a wide, very blurred shadow (nudged toward the viewer, so it shows
  // under the front edges) plus a tight darker contact band at the slab's foot — the model sits on a floor instead of floating.
  const softShadow = (w, d, blur, alpha) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * d / w); const g = c.getContext('2d');
    const px = 512 / w, pad = blur * px * 1.1, rw = c.width - pad * 2, rh = c.height - pad * 2;
    g.shadowColor = `rgba(24, 32, 56, ${alpha})`; g.shadowBlur = blur * px; g.shadowOffsetX = 4000; g.fillStyle = '#000';
    g.beginPath(); g.roundRect(pad - 4000, pad, rw, rh, Math.min(rw, rh) * .08); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  };
  const FW = 12.6, FD = HD * 2 + .6;
  const shadowWide = softShadow(FW + 14, FD + 14, 4.6, .3), shadowContact = softShadow(FW + 2, FD + 2, .7, .3);
  shadowWide.position.set(1.2, -.415, 1.5); shadowContact.position.set(.15, -.412, .2); // pushed toward the viewer so it shows below the house
  [shadowWide, shadowContact].forEach((m, i) => { m.rotation.x = -Math.PI / 2; m.renderOrder = -2 + i; world.add(m); });
  // Tech grid on the floor around the house: blue lines (fine every .4 m, brighter every 2 m) fading out
  // from the house walls, with small light pulses running along the bright lines
  const gridMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uCol: { value: new THREE.Color('#4f6cf0') }, uTime: { value: 0 }, uHalf: { value: new THREE.Vector2(FW / 2, FD / 2) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 uCol; uniform float uTime; uniform vec2 uHalf; varying vec2 vP;
      float lineX(float v, float st, float wpx){ float g = abs(fract(v / st - .5) - .5) / fwidth(v / st); return 1. - smoothstep(wpx * .5, wpx * .5 + 1., g); }
      float hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
      // a short bright dash travelling along one family of major lines (each line has its own speed, phase, direction)
      float pulses(float along, float across, float st){
        float row = floor(across / st + .5), h = hash(row), dir = h > .5 ? 1. : -1.;
        float u = fract((along * dir + uTime * (2.2 + h * 2.2)) / 18. + h * 7.);
        return smoothstep(.0, .09, u) * (1. - smoothstep(.09, .13, u)) * step(.3, hash(row + 3.1)); // ~2.3 m comet: fades in, sharp head
      }
      void main(){
        const float F = .4, MJ = 2.;
        float fine = max(lineX(vP.x, F, .5), lineX(vP.y, F, .5));
        float mx = lineX(vP.x, MJ, 1.), my = lineX(vP.y, MJ, 1.), major = max(mx, my);
        // wider soft halo around the pulses so they read as glowing light, not just a coloured line
        float hx = lineX(vP.x, MJ, 7.), hy = lineX(vP.y, MJ, 7.);
        float px = pulses(vP.x, vP.y, MJ), py = pulses(vP.y + 9., vP.x, MJ);
        float glow = min(my * px + mx * py, 1.), halo = min(hy * px + hx * py, 1.);
        // fade by distance from the house footprint (not its centre), so the band hugging the walls is always the
        // strongest part whatever the camera zoom; slightly quicker toward the viewer
        vec2 o = max(abs(vP) - uHalf, 0.); o.y *= vP.y < 0. ? 1.3 : 1.;
        float fade = pow(1. - smoothstep(0., 8., length(o)), 1.6); // strongest right around the house, gone well before the edges
        vec3 c = mix(uCol, vec3(.25, .72, 1.), max(glow, halo * .8));
        float a = (fine * .17 + major * .36 + halo * .25 + glow * .85) * fade;
        if (a < .004) discard;
        gl_FragColor = vec4(c, a);
      }`,
  });
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), gridMat);
  grid.rotation.x = -Math.PI / 2; grid.position.y = -.418; grid.renderOrder = 0; world.add(grid); // drawn after the soft shadows, so the lines stay crisp inside them

  const hemi = new THREE.HemisphereLight('#ffffff', '#cfd3dc', 1.7); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 2.4);
  sun.position.set(-9, 16, 7); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 7; sun.shadow.blurSamples = 16; sun.shadow.bias = -.0004;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 });
  scene.add(sun);

  // ── the house for a layout: slab, walls (door gaps), clay furniture per room ──
  let walls = [], items = [], layoutNow = -1;
  const dispose = g => { g.traverse(o => o.geometry && o.geometry.dispose()); g.clear(); };
  function furnish(r, add) {
    const cx = r.x0 + r.w / 2, cz = r.z0 + r.d / 2;
    if (r.kind === 'living') {
      const k = Math.min(1, r.w / 6, r.d / 5.2);
      add(grp([box(2.4 * k, .45, .42, M.soft, .05), 0, .225, 0], [box(1.6 * k, .85, .05, M.screen, .02), 0, .92, -.08]), cx, r.z0 + .38);
      add(box(3 * k, .02, 2 * k, M.rug, 0), cx, r.z0 + r.d * .5, .05);
      add(grp([box(1.2 * k, .06, .65 * k, M.soft, .03), 0, .38, 0], [box(.06, .36, .06, M.dark, 0), -.5 * k, .18, -.25 * k], [box(.06, .36, .06, M.dark, 0), .5 * k, .18, .25 * k], [box(.06, .36, .06, M.dark, 0), -.5 * k, .18, .25 * k], [box(.06, .36, .06, M.dark, 0), .5 * k, .18, -.25 * k]), cx, r.z0 + r.d * .5);
      add(grp([box(2.8 * k, .42, .9, M.mid, .12), 0, .21, 0], [box(2.8 * k, .48, .24, M.mid, .1), 0, .54, .34], [box(.24, .3, .9, M.mid, .1), -1.3 * k, .5, 0], [box(.24, .3, .9, M.mid, .1), 1.3 * k, .5, 0]), cx, Math.min(r.z0 + r.d - .7, r.z0 + r.d * .5 + 1.5 * k));
      add(grp([box(.4, .4, .4, M.mid, .12), 0, .2, 0], [new THREE.Mesh(new THREE.IcosahedronGeometry(.4, 1), M.green), 0, .74, 0]), r.x0 + .5, r.z0 + .5);
    } else if (r.kind === 'dining' || r.kind === 'open') {
      const k = Math.min(1, r.w / 4.2, r.d / 3.2);
      const chair = () => grp([box(.42, .05, .42, M.mid, .03), 0, .46, 0], [box(.42, .48, .05, M.mid, .03), 0, .72, .19], [box(.36, .44, .36, M.dark, .03), 0, .22, 0]);
      add(grp([box(1.5 * k, .05, .88 * k, M.soft, .03), 0, .76, 0], [box(.12, .74, .12, M.dark, .04), 0, .37, 0], [box(.7 * k, .04, .5 * k, M.dark, .02), 0, .065, 0]), cx, cz); // foot plate above the floor top (.04): flush faces flickered
      [[-.4, -.75, Math.PI], [.4, -.75, Math.PI], [-.4, .75, 0], [.4, .75, 0]].forEach(([x, z, ry]) => add(chair(), cx + x * k, cz + z * k, 0, ry));
      if (r.kind === 'open') add(grp([box(.6, .9, Math.min(2.6, r.d - .6), M.soft, .04), 0, .45, 0], [box(.64, .04, Math.min(2.64, r.d - .56), M.mid, .02), 0, .92, 0]), r.x0 + .4, cz);
    } else if (r.kind === 'kitchen') {
      add(grp([box(r.w - .3, .9, .6, M.soft, .04), 0, .45, 0], [box(r.w - .26, .04, .64, M.mid, .02), 0, .92, 0]), cx, r.z0 + .4);
      add(grp([box(.6, .9, Math.max(.6, r.d - 1.9), M.soft, .04), 0, .45, 0]), r.x0 + .4, cz + .2);
      add(box(.7, 1.05, .66, M.wall, .06), r.x0 + r.w - .5, r.z0 + r.d - .5, .525);
    } else if (r.kind === 'bed') {
      const k = Math.min(1, (r.w - .5) / 2.2, (r.d - .6) / 2.5);
      add(grp([box(2 * k, .42, 2.2 * k, M.mid, .1), 0, .21, 0], [box(1.9 * k, .18, 2.05 * k, M.soft, .08), 0, .5, .05], [box(2 * k, .85, .12, M.mid, .05), 0, .66, -1.06 * k], [box(.7 * k, .14, .38, M.wall, .06), -.45 * k, .66, -.78 * k], [box(.7 * k, .14, .38, M.wall, .06), .45 * k, .66, -.78 * k]), cx, r.z0 + .2 + 1.1 * k);
      if (r.w > 3) { add(box(.45, .48, .42, M.soft, .05), cx - 1.35 * k, r.z0 + .35, .24); add(box(.45, .48, .42, M.soft, .05), cx + 1.35 * k, r.z0 + .35, .24); }
      if (r.d > 3.2) add(box(Math.min(1.8, r.w - .8), 1.05, .58, M.soft, .04), cx, r.z0 + r.d - .42, .525);
    } else if (r.kind === 'study') {
      const k = Math.min(1, (r.w - .6) / 2, (r.d - .5) / 2.2);
      add(grp([box(1.7 * k, .05, .72, M.soft, .03), 0, .75, 0], [box(.05, .73, .66, M.dark, 0), -.8 * k, .37, 0], [box(.05, .73, .66, M.dark, 0), .8 * k, .37, 0], [box(.6, .36, .04, M.screen, .02), 0, .98, -.18]), cx, r.z0 + .45);
      add(grp([box(.5, .06, .5, M.mid, .04), 0, .48, 0], [box(.5, .55, .06, M.mid, .04), 0, .8, .24], [box(.08, .45, .08, M.dark, .04), 0, .22, 0]), cx, r.z0 + 1.25);
      add(grp([box(.38, 1.05, Math.min(1.6, r.d - .6), M.soft, .03), 0, .525, 0], [box(.34, .04, Math.min(1.5, r.d - .7), M.mid, 0), .02, .5, 0]), r.x0 + r.w - .3, cz);
    }
  }
  function buildHouse(li) {
    dispose(houseG); walls = []; items = []; layoutNow = li;
    const L = planOf(li), K = 420 / L.W, X = L.W, Y = L.D, Dm = HD * 2;
    const slab = box(12.6, .42, Dm + .6, M.slab, .12); slab.position.y = -.21; houseG.add(slab);
    const floor = box(12, .04, Dm, M.floor, 0); floor.position.y = .02; houseG.add(floor);
    const seg = (x1, y1, x2, y2, t, h = WALL_H) => {
      const ax = wx(x1 * K), az = wz(y1 * K), bx = wx(x2 * K), bz = wz(y2 * K), horiz = Math.abs(az - bz) < 1e-6;
      const len = Math.hypot(bx - ax, bz - az) + t; if (len < t + .05) return;
      const g = new THREE.Group();
      const body = box(horiz ? len : t, h, horiz ? t : len, M.wall, .02); body.position.y = h / 2; g.add(body);
      const cap = box(horiz ? len : t, .03, horiz ? t : len, M.cap, 0); cap.position.y = h + .015; g.add(cap);
      g.position.set((ax + bx) / 2, 0, (az + bz) / 2); g.userData.d = Math.hypot(g.position.x, g.position.z);
      houseG.add(g); walls.push(g);
    };
    seg(0, 0, X, 0, .22); seg(0, Y, X, Y, .22); seg(0, 0, 0, Y, .22); seg(X, 0, X, Y, .22);
    const rooms = L.rooms.map(([name, kind, x, y, w, d]) => ({ name, kind, x, y, w, d }));
    rooms.forEach(r => {
      const open = r.kind === 'open' || rooms.some(o => o.kind === 'open' && o.y === r.y + r.d && o.x < r.x + r.w && o.x + o.w > r.x);
      if (r.x + r.w < X) { const gx = r.x + r.w, g0 = r.y + r.d * .45, g1 = g0 + 32; seg(gx, r.y, gx, g0, .12); seg(gx, g1, gx, r.y + r.d, .12); }
      if (r.y + r.d < Y) { const h = open ? .42 : WALL_H, gy = r.y + r.d, g0 = r.x + r.w * (open ? .35 : .5), g1 = g0 + (open ? 70 : 34); seg(r.x, gy, g0, gy, .12, h); seg(g1, gy, r.x + r.w, gy, .12, h); }
    });
    rooms.forEach(r => furnish({ kind: r.kind, x0: wx(r.x * K) + .1, z0: wz(r.y * K) + .1, w: r.w * K * S - .2, d: r.d * K * S - .2 }, (o, x, z, y = 0, ry = 0) => {
      o.position.set(x, y, z); o.rotation.y = ry; o.userData.y0 = y; houseG.add(o); items.push(o);
    }));
    return rooms.map(r => ({ ...r, K }));
  }

  // ── devices: a small white tower with a glowing ring on the floor ──
  const SIG = new THREE.Color('#22b07f');
  const ledMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: new THREE.Color('#2fd39a'), emissiveIntensity: 2.2 });
  const devPool = [];
  const devMesh = i => {
    if (devPool[i]) return devPool[i];
    const g = new THREE.Group();
    const tower = grp([box(.26, .56, .26, M.wall, .1), 0, .28, 0], [box(.1, .03, .02, ledMat, 0), 0, .42, .135]);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.3, .38, 48), new THREE.MeshBasicMaterial({ color: SIG, transparent: true, opacity: .55, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .06; ring.renderOrder = 4;
    // always on top of the furniture: own materials without depth test, drawn after the house
    tower.traverse(o => { if (o.isMesh) { const led = o.material === ledMat; o.material = o.material.clone(); o.material.depthTest = false; o.material.transparent = true; /* drawn in the transparent pass after the floor heat and signal dome, so their tint never covers the device */ o.renderOrder = led ? 12 : 11; if (!led) o.material.color.set('#3b4660'); } }); // dark slate body: stands out over white walls and clay furniture
    tower.traverse(o => { if (o.isMesh && o.material.emissive && o.material.emissiveIntensity > 1) o.renderOrder = 12; });
    ring.material.depthTest = false; ring.renderOrder = 10;
    const dome = new THREE.Mesh(domeGeo, sigDomeMat.clone()); dome.position.y = .05; dome.renderOrder = 5;
    g.add(tower, ring, dome); g.userData = { tower, ring, dome };
    devG.add(g); devPool[i] = g; return g;
  };

  // ── coverage: floor heat (rings spreading out + a scan wave) and soft domes ──
  const MAX = 8;
  const heatMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uR: { value: Array.from({ length: MAX }, () => new THREE.Vector3()) }, uRad: { value: new Array(MAX).fill(0) }, uTime: { value: 0 }, uOn: { value: 1 }, uColor: { value: SIG }, uScan: { value: -10 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform vec3 uR[${MAX}]; uniform float uRad[${MAX}]; uniform float uTime; uniform float uOn; uniform vec3 uColor; uniform float uScan;
      varying vec3 vW;
      void main(){
        float s = 0., ring = 0., scan = 0.;
        float sd = (uTime - uScan) * 7., wave = clamp(1. - (uTime - uScan) / 3.2, 0., 1.);
        for (int i = 0; i < ${MAX}; i++) {
          float R = uRad[i]; if (R < .01) continue;
          float d = length(vW.xz - uR[i].xz);
          float k = clamp(1. - d / R, 0., 1.);
          s = max(s, k);
          float w = fract(d / 1.25 - uTime * .55);
          ring += smoothstep(0., .04, w) * (1. - smoothstep(.04, .2, w)) * pow(k, .6); // waves rolling out from each device
          scan += exp(-pow((d - sd) * 1.6, 2.)) * step(0., sd) * k;
        }
        vec3 c = mix(vec3(.94, .6, .72), vec3(.97, .7, .44), smoothstep(.02, .3, s));
        c = mix(c, vec3(.93, .84, .4), smoothstep(.3, .55, s));
        c = mix(c, vec3(.2, .74, .56), smoothstep(.55, .88, s));
        // the waves take the signal colour of where they are: green near the device, orange-red at the edge
        vec3 rc = mix(vec3(.96, .36, .22), vec3(.98, .62, .2), smoothstep(.05, .35, s));
        rc = mix(rc, vec3(.1, .72, .48), smoothstep(.4, .85, s));
        float rg = min(ring, 1.);
        c = mix(c, rc, rg * .45);
        c = mix(c, vec3(1.), min(scan, 1.) * wave * .45);
        float a = (smoothstep(0., .05, s) * (.2 + .24 * s) + rg * .16 + min(scan, 1.) * .25) * uOn;
        gl_FragColor = vec4(c, a);
      }`,
  });
  const heat = new THREE.Mesh(new THREE.PlaneGeometry(11.8, HD * 2 - .2), heatMat);
  heat.rotation.x = -Math.PI / 2; heat.position.y = .055; heat.renderOrder = 2; fx.add(heat);
  const domeMat = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uColor: { value: SIG } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uTime; uniform float uOn; uniform vec3 uColor; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ float fr = pow(1. - abs(dot(vN, vV)), 2.6); float band = exp(-pow((vY - fract(uTime * .22)) * 22., 2.));
        gl_FragColor = vec4(mix(vec3(1.), uColor, .75), (fr * .12 + band * .12 * (1. - vY)) * uOn); }`,
  });
  const domeGeo = new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2);
  void domeMat; // the old animated dome (it redrew every frame) is replaced by the static one below
  // Signal volume: a still, glassy dome over each device — rim light, a few soft contour shells and a
  // green core fading out toward the edge — so the coverage reads as 3D space, not only floor paint.
  const sigDomeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uOn: { value: 1 }, uSel: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uOn; uniform float uSel; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        float fr = pow(1. - abs(dot(vN, vV)), 2.2);
        float shells = 0.;
        for (int i = 1; i < 4; i++) { float h = float(i) * .25; shells += exp(-pow((vY - h) * 34., 2.)) * (1. - h * .6); }
        vec3 c = mix(vec3(.10, .68, .50), vec3(.42, .52, .98), smoothstep(.15, 1., vY));
        c = mix(c, vec3(1.), fr * .25);
        float a = (fr * .5 + shells * .36 + .07 + (1. - vY) * .06) * (1. + uSel * .3) * uOn;
        gl_FragColor = vec4(c, a);
      }`,
  });
  const DOME_H = 2.1; // a bit above the walls (1.15), so it is visible over them yet stays low and calm

  // ── other floors: stacked glass plates under the floor on screen ──
  const plateGeo = new THREE.BoxGeometry(12.6, .08, HD * 2 + .6), plateEdges = new THREE.EdgesGeometry(plateGeo);
  const plateMat = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: .35, roughness: .4, depthWrite: false });
  const edgeMat = new THREE.LineBasicMaterial({ color: '#9aa6bb', transparent: true, opacity: .55 });
  const platePool = [];
  function setPlates(below) {
    for (let i = 0; i < Math.max(below, platePool.length); i++) {
      if (!platePool[i]) { const g = new THREE.Group(); g.add(new THREE.Mesh(plateGeo, plateMat), new THREE.LineSegments(plateEdges, edgeMat)); g.position.y = -1.2 - i * 1.25; plates.add(g); platePool[i] = g; }
      platePool[i].userData.ty = i < below ? -1.05 - i * 1.15 : -6;
      platePool[i].userData.on = i < below;
    }
  }

  // ── camera + post: AO on the house only, then a tilt-shift depth of field ──
  const camera = new THREE.PerspectiveCamera(24, 1, .5, 300), fitCam = new THREE.PerspectiveCamera(24, 1, .5, 300);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  // AO (GTAOPass) removed: it painted dark rectangles in the door gaps between thin wall ends; the soft shadows carry the depth
  composer.addPass(new OutputPass());
  const hTilt = new ShaderPass(HorizontalTiltShiftShader), vTilt = new ShaderPass(VerticalTiltShiftShader);
  composer.addPass(hTilt); composer.addPass(vTilt);
  let VW = 1, VH = 1;
  function resize() {
    VW = innerWidth; VH = innerHeight;
    renderer.setSize(VW, VH, false); composer.setSize(VW, VH);
    camera.aspect = fitCam.aspect = VW / VH; fitCam.updateProjectionMatrix();
    const k = REDUCED ? 0 : 3;
    hTilt.uniforms.h.value = k / VW; vTilt.uniforms.v.value = k / VH;
  }
  addEventListener('resize', () => { resize(); wake(400); }); resize();

  // ── motion state ──
  const ease = t => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
  const back = t => { t = Math.min(Math.max(t, 0), 1); const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const now = () => performance.now();
  const A = { grow: null, slide: null, rise: null, first: null };
  const view = { az: .72, el: .8, dist: 60, sx: 0, sy: 0, ready: false };
  const T = new THREE.Vector3(0, .45, 0), v3 = new THREE.Vector3();
  const CORNERS = [];
  [-6.35, 6.35].forEach(x => [-.42, 1.3].forEach(y => [-HD - .3, HD + .3].forEach(z => CORNERS.push(new THREE.Vector3(x, y, z)))));
  const orbit = (cam, az, el, dist) => { cam.position.set(T.x + Math.sin(az) * Math.cos(el) * dist, T.y + Math.sin(el) * dist, T.z + Math.cos(az) * Math.cos(el) * dist); cam.lookAt(T); cam.updateMatrixWorld(); };
  // distance + screen shift so the house fills the page's box (r) at zoom z
  function fit(az, el, r, z) {
    orbit(fitCam, az, el, 40);
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    CORNERS.forEach(c => { v3.copy(c).project(fitCam); x0 = Math.min(x0, v3.x); x1 = Math.max(x1, v3.x); y0 = Math.min(y0, v3.y); y1 = Math.max(y1, v3.y); });
    const s = Math.max((x1 - x0) / 2 * VW / r.w, (y1 - y0) / 2 * VH / r.h) / z;
    return { dist: 40 * s, sx: (r.cx / VW * 2 - 1) - (x0 + x1) / 2 / s, sy: (1 - r.cy / VH * 2) - (y0 + y1) / 2 / s };
  }

  let cur = null, active = false;
  function activate(ctrl) {
    cur = ctrl; wake(1500);
    if (!active) { active = true; document.body.classList.add('has-3d'); }
    if (layoutNow < 0) { ctrl.rooms = buildHouse(ctrl.layout()); A.first = now(); A.grow = now(); }
  }
  function setLayout(li) {
    if (li === layoutNow) return null;
    const rooms = buildHouse(li);
    A.grow = now(); scan();
    return rooms;
  }
  const clock = new THREE.Clock();
  // draw only while something moves (an animation, a device, the camera settling, a wave); idle = no GPU work
  let renderUntil = 0, lastSig = '', lastFit = '';
  const wake = ms => { renderUntil = Math.max(renderUntil, now() + ms); };
  function scan() { heatMat.uniforms.uScan.value = clock.getElapsedTime(); wake(3400); }

  function frame() {
    requestAnimationFrame(frame);
    if (cur && !document.body.contains(cur.root)) { cur = null; }
    if (!cur) { if (active) { active = false; document.body.classList.remove('has-3d'); } return; }
    if (document.hidden) return;
    const t = clock.getElapsedTime(), n = now();
    let need = n < renderUntil || A.grow || A.slide || A.rise || (cur && cur.anchors.some(a => !a.el.style.transform || (a.born && !a.on))); // new page markers still need placing / revealing
    // the house growing in: walls rise from the centre out, furniture drops in
    if (A.grow) {
      const s = (n - A.grow) / 1000, sp = REDUCED ? 0 : 1;
      walls.forEach(w => (w.scale.y = Math.max(ease(sp ? (s - w.userData.d * .02) / .45 : 1), .001)));
      items.forEach((o, i) => { const k = back(sp ? (s - .2 - i * .01) / .4 : 1); o.position.y = o.userData.y0 + (1 - k) * 2; o.visible = k > 0; o.scale.setScalar(.6 + .4 * Math.min(1, k)); });
      if (s > 1.4) A.grow = null;
    }
    let yOff = 0;
    if (A.slide) { const k = ease((n - A.slide.t0) / 650); yOff += A.slide.from * (1 - k); if (k >= 1) A.slide = null; }
    if (A.rise) { const k = ease((n - A.rise) / 900); yOff += -1.6 * (1 - k); if (k >= 1) A.rise = null; }
    world.position.y = yOff;
    platePool.forEach(p => { const dy = p.userData.ty - p.position.y; if (Math.abs(dy) > .002) { p.position.y += dy * .12; need = true; } p.visible = p.position.y > -5.5; });

    // devices + coverage
    const devs = cur.devs(), R = cur.range();
    const fade = cur.heatOn ? 1 : 0, df = fade - heatMat.uniforms.uOn.value;
    if (Math.abs(df) > .003) { heatMat.uniforms.uOn.value += df * .1; need = true; }
    let sig = devs.length + ':' + R.toFixed(3) + ':' + cur.sel;
    devs.forEach(d => { sig += `|${d.x.toFixed(1)},${d.y.toFixed(1)}`; if (n - (d.born || 0) < 1800) need = true; });
    if (sig !== lastSig) { lastSig = sig; need = true; }
    heatMat.uniforms.uTime.value = t; gridMat.uniforms.uTime.value = t;
    for (let i = 0; i < MAX; i++) {
      const d = devs[i], m = d ? devMesh(i) : devPool[i];
      if (!d) { if (m) m.visible = false; heatMat.uniforms.uRad.value[i] = 0; continue; }
      const age = REDUCED ? 9e9 : n - (d.born || 0), k = back(age / 600), kr = ease((age - 250) / 1300);
      m.visible = age > 0;
      m.position.set(wx(d.x), (1 - Math.min(1, k)) * 2.6, wz(d.y));
      m.userData.tower.scale.setScalar(Math.max(.001, .5 + .5 * Math.min(1, k)));
      const sel = cur.sel === i;
      m.userData.ring.material.opacity = sel ? .95 : .6;
      m.userData.ring.scale.setScalar(sel ? 1.35 : 1);
      heatMat.uniforms.uR.value[i].set(wx(d.x), 0, wz(d.y));
      heatMat.uniforms.uRad.value[i] = age > 0 ? R * kr : 0;
      const dr = Math.max(.001, R * .46 * kr), dm = m.userData.dome; // the dome covers the strong (green–yellow) part of the floor heat
      dm.scale.set(dr, Math.max(.001, DOME_H * kr), dr);
      dm.material.uniforms.uOn.value = heatMat.uniforms.uOn.value; dm.material.uniforms.uSel.value = sel ? 1 : 0;
    }

    // camera: iso or top-down, fitted to the page's box; slow drift + a little mouse parallax
    const r = cur.fitRect();
    if (r && r.w > 40 && r.h > 40) {
      const { az: tAz, el: tEl } = cur.angle();
      const f = fit(tAz, tEl, r, cur.zoom());
      const fk = `${f.dist.toFixed(2)},${f.sx.toFixed(4)},${f.sy.toFixed(4)},${tAz},${tEl}`;
      if (fk !== lastFit) { lastFit = fk; wake(1500); need = true; }
      const intro = A.first ? ease((n - A.first) / 1100) : 1;
      if (!view.ready) { view.ready = true; view.az = tAz; view.el = tEl; view.dist = f.dist * (A.first ? 1.15 : 1); view.sx = f.sx; view.sy = f.sy; }
      view.az += (tAz - view.az) * .08;
      view.el += (tEl - view.el) * .08;
      view.dist += (f.dist * (1 + (1 - intro) * .15) - view.dist) * .14;
      view.sx += (f.sx - view.sx) * .12; view.sy += (f.sy - view.sy) * .12;
      orbit(camera, view.az, Math.min(view.el, 1.54), view.dist);
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8] -= view.sx; camera.projectionMatrix.elements[9] -= view.sy;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      hTilt.uniforms.r.value = vTilt.uniforms.r.value = 1 - r.cy / VH;
    }
    if (!REDUCED && cur.heatOn && cur.devs().length) need = true; // the signal waves move continuously
    if (!need) { if (cur.onFrame) cur.onFrame(n); return; }
    composer.render();
    // page markers follow the house
    const rr = cur.root.getBoundingClientRect(), uz = (rr.width / cur.root.offsetWidth) || 1; // the UI may be CSS-zoomed (screen px → layer px)
    cur.anchors.forEach(a => {
      const p = a.at(); if (!p) return;
      v3.set(wx(p[0]), p[2] + yOff, wz(p[1])).project(camera);
      a.el.style.transform = `translate(${(((v3.x + 1) / 2 * VW - rr.left) / uz).toFixed(1)}px, ${(((1 - v3.y) / 2 * VH - rr.top) / uz).toFixed(1)}px)`;
      if (a.born && !a.on && n > a.born + 380) { a.on = true; a.el.classList.add('on'); }
    });
    if (cur.onFrame) cur.onFrame(n);
  }
  requestAnimationFrame(frame);

  // pointer on the screen → plan coordinates on the floor
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function pick(ev) {
    ray.setFromCamera(new THREE.Vector2(ev.clientX / VW * 2 - 1, 1 - ev.clientY / VH * 2), camera);
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    return { x: Math.max(14, Math.min(406, (hit.x + HW) / S)), y: Math.max(14, Math.min(306, (hit.z + HD) / S)) };
  }

  // ── a page's scene panel ──
  const TOGGLE = '<div class="view-toggle" aria-label="住宅顯示方式"><button data-flat="0" class="selected">3D</button><button data-flat="1">2D</button></div>';
  function mount(root, opts = {}) {
    root.classList.toggle('s3-big', !!opts.static && !opts.draggable);
    root.classList.toggle('s3-drag', !!opts.draggable);
    setTheme(opts.static ? 'q' : 'base');
    if (!root || root.closest('.login-page')) return SVG.mount(root, opts);
    const st = { mode: 'rec', step: 0, flat: false, pos: [], vf: 0 };
    const STATIC = { range: 115 };
    if (opts.static) root.innerHTML = `<div class="scene-top"><span class="scene-caption">MY CONNECTED HOME${opts.draggable ? '<em class="q-live"><i></i>可互動</em>' : ''}</span>${TOGGLE}</div>
      <div class="q-note" aria-live="polite"><b></b><span></span></div>${opts.action ? `<button class="q-go" type="button"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>${opts.action.label}</button>` : ''}
      <div class="s3-layer" role="img" aria-label="住宅與 Wi-Fi 覆蓋示意"></div><div class="q-floors" aria-label="樓層"></div><div class="q-stack"></div><div class="q-foot-note">示意，非實際量測</div>`;
    else root.innerHTML = `<div class="demo-left"><div class="scene-step" role="tablist" aria-label="功能特色"></div>
        <div class="float-note" aria-live="polite"><span class="fn-step"></span><b></b><span class="fn-sub"></span></div>${TOGGLE}</div>
      <div class="demo-right"><div class="demo-card" aria-hidden="true"></div></div>
      <div class="s3-layer" role="img" aria-label="功能預覽動畫：住宅與 Wi-Fi 覆蓋示意"></div>`;
    root.classList.add('s3-host');
    const layer = root.querySelector('.s3-layer'), q = s => root.querySelector(s);
    const cfg = { p: [], top: 0, floors: 1, n: 1, ping: 0, floorUnits: null, names: null };
    let zoomT = opts.static && !opts.draggable ? .85 : 1, rooms = null, drag = null, grab = null;

    const ctrl = {
      root, anchors: [], sel: null, heatOn: true,
      get flat() { return st.flat; },
      layout: () => layoutIndex(cfg.ping),
      // home: a near top-down tilt; questionnaire / results: the iso view; 2D: straight down
      angle: () => (st.flat ? { az: 0, el: 1.53 } : opts.static ? { az: .72, el: .8 } : { az: .3, el: 1.12 }),
      zoom: () => zoomT,
      range: () => (opts.static ? STATIC.range : (DEMOS[st.mode][st.step].range || 0)) * 1.25 * 1.5 * S,
      devs: () => (opts.noDevices ? [] : st.pos),
      fitRect() {
        const r = root.getBoundingClientRect(); if (!r.width) return null;
        if (!opts.static) return { w: r.width * 1.34, h: VH * .9, cx: r.left + r.width * .27, cy: VH * .55 }; // home: big, bleeding off the screen and under the start buttons
        const bx = s => { const e = q(s); return e && e.offsetParent ? e.getBoundingClientRect() : null; };
        const top = bx('.scene-top'), note = bx('.q-note'), floors = bx('.q-floors'), go = bx('.q-go');
        const T0 = (top ? top.bottom : r.top + 60) + 6, T1 = Math.max(T0, note ? note.bottom - 34 : 0);
        const B = opts.draggable ? (floors ? floors.top : r.bottom - 60) - 6 : r.bottom - 54; // results: the CTA sits beside the floor chips, not above them // questionnaire: floor controls sit lower, the house keeps its size
        // questionnaire: as large as possible (it is only an illustration), allowed to run past the panel under the acrylic overlays
        if (!opts.draggable) return { w: r.width * 1.3, h: (B - T0) * 1.25, cx: r.left + r.width * .5, cy: T0 + (B - T0) * .6 }; // sits low: lower-floor plates may run off the bottom
        void T1; return { w: r.width * 1.08, h: (B - T0) * 1.1, cx: r.left + r.width * .52, cy: (T0 + B) / 2 + 16 }; // results: big, may tuck under the note card
      },
    };

    // ── markers on the house (HTML, follow the camera) ──
    const roomsFor = () => (rooms || []).map(r => ({ name: r.name, at: [(r.x + r.w / 2) * r.K, (r.y + r.d - 14) * r.K] }));
    const useAt = i => {
      // whole-home coverage (the default pick) always stands in the middle of the plan
      if (i === 0 && rooms && rooms.length) { const K = rooms[0].K; return [Math.max(...rooms.map(o => o.x + o.w)) * K / 2, Math.max(...rooms.map(o => o.y + o.d)) * K / 2]; }
      const r = USE_ROOMS[i] && USE_ROOMS[i].map(n => (rooms || []).find(o => o.name === n)).find(Boolean);
      if (!r) return USES[i].at;
      const before = cfg.p.filter(j => j < i && USE_ROOMS[j] && USE_ROOMS[j].map(n => rooms.find(o => o.name === n)).find(Boolean) === r).length;
      return [(r.x + r.w * .5) * r.K + before * 46, (r.y + r.d * .42) * r.K];
    };
    let shownUses = new Set(); const useBorn = new Map(); // when each picked use first appears
    function sync() {
      const A2 = [], el = (cls, html, at, extra = {}) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; Object.entries(extra.attrs || {}).forEach(([k, v]) => e.setAttribute(k, v)); layer.appendChild(e); A2.push({ el: e, at, born: extra.born, on: false }); return e; };
      layer.innerHTML = '';
      roomsFor().forEach(r => el('s3-room', `<span>${r.name}</span>`, () => [r.at[0], r.at[1], .06]));
      const d = opts.static ? STATIC : DEMOS[st.mode][st.step];
      if (!opts.noDevices) st.pos.forEach((n, i) => {
        const lbl = (d.labels && d.labels[i]) || (i === 0 ? 'Router' : 'Mesh ' + i), host = i === 0 && st.vf === 0;
        const e = opts.draggable
          ? el(`s3-dev hs-node drag${ctrl.sel === i ? ' sel' : ''}`, `<div class="s3-in"><span class="s3-tag${host ? ' host' : ''}">${lbl}</span><i class="s3-stem"></i></div><span class="s3-handle" title="拖曳移動"></span>`, () => [n.x, n.y, 0], { born: n.born, attrs: { 'data-i': i } })
          : el('s3-dev', `<div class="s3-in"><span class="s3-lbl">${lbl}</span><i class="s3-stem"></i></div>`, () => [n.x, n.y, 0], { born: n.born });
        if (!n.born || now() > n.born + 380) { e.classList.add('on'); A2[A2.length - 1].on = true; }
      });
      if (opts.static && st.ghosts) st.ghosts.forEach(g => el('s3-ghost', `<button type="button" data-vf="${g.f}" title="切換到 ${g.f + 1}F"><i></i><span>${g.label}</span></button>`, () => [g.x, g.y, 0]));
      (opts.draggable || opts.noDevices || !opts.static ? [] : cfg.p).forEach(i => {
        const at = useAt(i), main = cfg.top === i, ico = (opts.icons && opts.icons[i] || '').replace('<svg ', '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ');
        // anchored on the floor: the icon stands on a gradient stem with a small floor ring, and rises out of the floor when newly picked
        // a new pick rises at once; on a fresh page it waits until the house has finished growing in
        if (!useBorn.has(i)) useBorn.set(i, A.grow ? A.grow + 1250 : now());
        const at0 = useBorn.get(i), fresh = now() < at0 + 700; // still rising (survives re-syncs of the page)
        el(`s3-use${main ? ' main' : ''}${fresh ? ' pop' : ''}`, `<div class="s3-uin"><span title="${USES[i].label}${main ? '（最重要）' : ''}">${ico}${main ? '<em>★</em>' : ''}</span><i class="s3-ustem"></i><b class="s3-ubase"></b></div>`, () => [at[0], at[1], .04], fresh ? { born: at0 - 380 } : {});
      });
      if (opts.static) { shownUses = new Set(cfg.p); [...useBorn.keys()].forEach(k => { if (!cfg.p.includes(k)) useBorn.delete(k); }); }
      if (d.moves && st.pos[0]) el('s3-cursor', '<svg width="22" height="28" viewBox="-2 -2 22 30" aria-hidden="true"><path d="M0 0 L0 22 L6 16 L10 26 L14 24 L10 14 L18 14 Z" fill="#1d2633" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>', () => [st.pos[0].x, st.pos[0].y, .7]);
      ctrl.anchors = A2;
    }
    const born = (list, t0, gap = 140) => list.forEach((n, i) => (n.born = t0 + i * gap));

    // ── home demo (auto-playing feature preview) ──
    function setCard(d) {
      const e = q('.demo-card'); e.className = 'demo-card dc-' + d.card; e.innerHTML = CARDS[d.card]();
      if (d.card === 'devices') setTimeout(() => { const i = e.querySelector('.dc-count i'), tt = e.querySelector('.dc-total i'), plus = e.querySelector('.dc-plus'); if (i) i.textContent = '1'; if (tt) { tt.textContent = '2'; tt.parentElement.classList.add('bump'); } if (plus) plus.classList.add('hit'); }, 2100);
      if (d.card === 'meter') setMeter(d.cover[0]);
    }
    function setMeter(v) { const e = q('.demo-card'), b = e && e.querySelector('.dc-bar i'), tt = e && e.querySelector('.dc-pct'); if (b) b.style.width = v + '%'; if (tt) tt.textContent = v + '%'; }
    let raf = 0, timers = [];
    function glide(to, ms, done) {
      cancelAnimationFrame(raf);
      const n0 = st.pos[0], from = { x: n0.x, y: n0.y }, t0 = now(), e2 = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
      const f = tt => { const k = Math.min(1, (tt - t0) / ms), e = e2(k); n0.x = from.x + (to.x - from.x) * e; n0.y = from.y + (to.y - from.y) * e; if (k < 1) raf = requestAnimationFrame(f); else if (done) done(); };
      raf = requestAnimationFrame(f);
    }
    const later = (fn, ms) => timers.push(setTimeout(() => { if (document.body.contains(root)) fn(); }, ms));
    function play(step) {
      timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf);
      st.step = step;
      const list = DEMOS[st.mode], d = list[step];
      st.pos = d.nodes.map(n => ({ x: n.x, y: n.y }));
      born(st.pos, now() + (A.first && now() - A.first < 700 ? 750 - (now() - A.first) : 0), 180);
      q('.fn-step').textContent = `0${step + 1} / 0${list.length}`;
      q('.float-note b').textContent = d.title;
      q('.fn-sub').textContent = d.sub;
      q('.scene-step').innerHTML = list.map((x, i) => `<button class="pill${i === step ? ' on' : i < step ? ' done' : ''}" role="tab" aria-selected="${i === step}" data-step="${i}"><span>${x.pill}</span><i style="animation-duration:${STEP_MS}ms"></i></button>`).join('');
      setCard(d); sync(); scan();
      if (d.moves) d.moves.slice(1).forEach((m, k) => later(() => glide(m, 900, () => setMeter(d.cover[k + 1])), 600 + k * 1500));
      later(() => play((step + 1) % list.length), STEP_MS);
    }

    // ── questionnaire / results ──
    const floorSlide = up => { if (!REDUCED) { A.slide = { t0: now(), from: up ? 2.8 : -2.8 }; } scan(); };
    let lastFloors = 1, primed = false;
    const perFloor = () => { const F = Math.max(1, cfg.floors), out = []; for (let f = 0; f < F; f++) out.push(Math.floor(cfg.n / F) + (f < cfg.n % F ? 1 : 0)); return out; };
    const spots = k => (SPOTS[Math.min(k, 4) - 1] || []).slice(0, k);
    function drawStatic() {
      const counts = cfg.floorUnits && cfg.floorUnits.length === cfg.floors ? cfg.floorUnits : perFloor();
      st.vf = Math.min(st.vf || 0, cfg.floors - 1);
      STATIC.range = cfg.p.includes(0) ? 140 : 115;
      const labelsFor = f => (cfg.names ? Array.from({ length: counts[f] }, (_, i) => (f === 0 && i === 0 ? '主機 ' + cfg.names[0] : '節點 ' + cfg.names[1])) : null);
      const posFor = f => {
        st.posBy = st.posBy || {};
        if (!st.posBy[f] || st.posBy[f].length !== counts[f]) { st.posBy[f] = (f > 0 && counts[f] === 1 ? [[310, 230]] : opts.draggable && counts[f] === 1 ? [HALL] : spots(counts[f])).map(([x, y]) => ({ x, y })); born(st.posBy[f], now() + (st.introAt ? st.introAt - now() : 0)); }
        return st.posBy[f];
      };
      STATIC.labels = labelsFor(st.vf);
      st.pos = posFor(st.vf);
      st.ghosts = opts.draggable && cfg.names ? counts.flatMap((k, f) => (f === st.vf ? [] : posFor(f).map((p, i) => ({ x: p.x, y: p.y, f, label: `${f + 1}F · ${labelsFor(f)[i]}` })))) : null;
      setPlates(st.vf);
      if (!opts.draggable && st.allowLit && cfg.floors > lastFloors) st.litF = cfg.floors - 1;
      if (st.litF != null && st.litF >= cfg.floors) st.litF = null;
      const sw = 92, sh = 26, lift = 15, H = sh + (cfg.floors - 1) * lift + 6;
      let ms = `<svg viewBox="0 0 ${sw + 40} ${H}" width="${sw + 40}" height="${H}" aria-hidden="true">`;
      for (let f = 0; f < cfg.floors; f++) {
        const y = H - sh - 3 - f * lift, lit = f === st.litF, on = st.litF == null && f === st.vf, cls = [f >= lastFloors ? 'hs-drop' : '', lit ? 'hs-lit' : ''].filter(Boolean).join(' ');
        ms += `<g${cls ? ` class="${cls}"` : ''}><polygon points="${sw / 2},${y} ${sw},${y + sh / 2} ${sw / 2},${y + sh} 0,${y + sh / 2}" fill="${lit ? '#2459ed' : on ? '#dbe6ff' : '#f4f7fc'}" fill-opacity="${lit ? .85 : .9}" stroke="${lit || on ? '#2459ed' : '#c9d5e6'}" stroke-width="${lit ? 1.8 : 1.3}"/><text x="${sw + 8}" y="${y + sh / 2 + 4}" font-size="${lit ? 12.5 : 11}" font-weight="800" fill="${lit || on ? '#2459ed' : '#6a7a90'}">${f + 1}F</text></g>`;
      }
      q('.q-stack').innerHTML = cfg.floors > 1 ? ms + '</svg>' : '';
      lastFloors = cfg.floors;
      q('.q-floors').innerHTML = (counts.length > 1 ? '<span class="q-fl-lbl">預覽樓層</span>' : '') + counts.map((k, f) => `<button data-vf="${f}" class="${f === st.vf ? 'on' : ''}" aria-pressed="${f === st.vf}"><b>${f + 1}F</b>${k} 台</button>`).join('');
      sync();
    }

    root.addEventListener('click', e => {
      const b = e.target.closest('[data-step]'), f = e.target.closest('[data-flat]'), v = e.target.closest('[data-vf]');
      if (v) {
        const to = +v.dataset.vf, from = st.vf || 0;
        if (to === from) { st.litF = null; drawStatic(); return; }
        st.vf = to; st.litF = null; lastFloors = cfg.floors; drawStatic(); floorSlide(to > from);
        return;
      }
      if (b) play(+b.dataset.step);
      if (f) { st.flat = f.dataset.flat === '1'; root.querySelectorAll('[data-flat]').forEach(x => x.classList.toggle('selected', x === f)); }
    });

    activate(ctrl);
    rooms = setLayout(ctrl.layout()) || roomsOf(ctrl.layout());

    if (!opts.static) { play(0); return { setMode(m) { if (m === st.mode || !DEMOS[m]) return; st.mode = m; play(0); } }; }

    const setNote = (t, sub) => { q('.q-note b').textContent = t; q('.q-note span').textContent = sub || ''; };
    setNote(opts.title || '', opts.sub);
    if (opts.action) q('.q-go').onclick = () => opts.action.onClick();
    // results: the next-step button sits out at the bottom-right of the window (beyond the scene panel), level with the floor chips
    if (opts.action && opts.draggable) {
      const goEl = q('.q-go');
      const placeGo = () => {
        if (!document.body.contains(root)) { removeEventListener('resize', placeGo); return; }
        const b = root.getBoundingClientRect(), z = (b.width / root.offsetWidth) || 1, gap = innerWidth - b.right;
        goEl.style.right = Math.min(28, (36 - gap) / z) + 'px';
      };
      addEventListener('resize', placeGo); requestAnimationFrame(placeGo);
    }
    if (opts.draggable && opts.intro) { st.introAt = now() + 950; if (!REDUCED) { A.rise = now(); A.grow = now(); } scan(); }
    drawStatic();

    // drag hint above the host (until the user has dragged once) + a small self-demo nudge
    const HINT_KEY = 'fpw_drag_hint_done';
    let hintEl = null, demoRaf = 0, demoHome = null;
    const stopDemo = keep => { if (demoRaf) cancelAnimationFrame(demoRaf); if (demoHome && !keep) Object.assign(demoHome.n, { x: demoHome.x, y: demoHome.y }); demoRaf = 0; demoHome = null; };
    const hideHint = () => { stopDemo(); if (hintEl) { hintEl.remove(); hintEl = null; } };
    const placeHint = () => {
      const tag = layer.querySelector('.s3-dev[data-i="0"] .s3-tag'); if (!hintEl || !tag) return;
      const t = tag.getBoundingClientRect(), b = root.getBoundingClientRect(), z = (b.width / root.offsetWidth) || 1, half = hintEl.offsetWidth / 2, cx = (t.left + t.width / 2 - b.left) / z;
      const x = Math.max(half + 10, Math.min(b.width / z - half - 10, cx));
      hintEl.style.left = x + 'px'; hintEl.style.top = ((t.top - b.top) / z - 12) + 'px'; hintEl.style.setProperty('--arrow', (cx - x) + 'px');
    };
    const demoMove = () => {
      const h = st.pos[0]; if (!h || demoRaf || REDUCED) return;
      const bx = h.x, by = h.y, ax = bx + 26 > 400 ? -26 : 26, ay = by + 14 > 300 ? -14 : 14, ms = 3200, t0 = now(), sm = e => e * e * (3 - 2 * e);
      demoHome = { n: h, x: bx, y: by };
      const f = tt => {
        const u = Math.min(1, (tt - t0) / ms), a = Math.PI * 2 * sm(u);
        h.x = u >= 1 ? bx : bx + ax * Math.sin(a); h.y = u >= 1 ? by : by + ay * .5 * Math.sin(2 * a);
        if (u >= 1) { demoRaf = 0; demoHome = null; const e = hintEl; setTimeout(() => { if (e && e === hintEl) { e.classList.add('q-hint-out'); setTimeout(() => { if (e === hintEl) hideHint(); }, 300); } }, 700); }
        else demoRaf = requestAnimationFrame(f);
      };
      demoRaf = requestAnimationFrame(f);
    };
    const showHint = () => {
      if (!opts.draggable || hintEl || !st.pos[0] || !document.body.contains(root)) return;
      hintEl = document.createElement('div');
      hintEl.className = 'q-hint q-hint-above';
      hintEl.innerHTML = '<span class="q-hint-hand" aria-hidden="true">☝</span><span><b>拖曳裝置試試看</b>訊號範圍會跟著變化</span><button type="button" aria-label="關閉提示">✕</button>';
      hintEl.querySelector('button').onclick = () => { hideHint(); try { localStorage.setItem(HINT_KEY, '1'); } catch (e) { /* ignore */ } };
      root.appendChild(hintEl); placeHint(); demoMove();
    };
    ctrl.onFrame = () => { if (hintEl) placeHint(); };
    if (opts.draggable) {
      let seen = false; try { seen = localStorage.getItem(HINT_KEY) === '1'; } catch (e) { /* ignore */ }
      if (opts.intro) setTimeout(showHint, 2400); else if (!seen) setTimeout(showHint, 900);
      root.addEventListener('click', e => { if (e.target.closest('[data-vf], [data-flat]')) hideHint(); });
      root.addEventListener('pointerdown', ev => {
        const g = ev.target.closest('.hs-node.drag'); if (!g) return;
        hideHint(); try { localStorage.setItem(HINT_KEY, '1'); } catch (e) { /* ignore */ }
        stopDemo(true); drag = +g.dataset.i; const p0 = pick(ev), d0 = st.pos[drag]; grab = p0 && d0 ? { dx: d0.x - p0.x, dy: d0.y - p0.y } : { dx: 0, dy: 0 }; ctrl.sel = drag; root.setPointerCapture(ev.pointerId); root.classList.add('s3-dragging'); g.classList.add('sel'); ev.preventDefault();
      });
      root.addEventListener('pointermove', ev => { if (drag === null) return; const p = pick(ev); if (p && st.pos[drag]) Object.assign(st.pos[drag], { x: Math.max(14, Math.min(406, p.x + grab.dx)), y: Math.max(14, Math.min(306, p.y + grab.dy)) }); });
      const end = () => { if (drag === null) return; drag = null; scan(); ctrl.sel = null; root.classList.remove('s3-dragging'); layer.querySelectorAll('.s3-dev.sel').forEach(x => x.classList.remove('sel')); };
      root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
    }
    return {
      setNote,
      drop() { born(st.pos, now() + 60); sync(); scan(); },
      update(c) {
        if (!opts.draggable) zoomT = c.ping > 0 ? Math.max(.88, Math.min(1, .88 + (c.ping - 20) / 40 * .12)) : .92;
        const sig = JSON.stringify([c.floorUnits, c.names, c.floors]);
        if (sig !== st.sig) { st.sig = sig; st.posBy = {}; }
        const prevFloors = cfg.floors;
        Object.assign(cfg, c);
        const nr = setLayout(ctrl.layout()); if (nr) rooms = ctrl.rooms = nr;
        st.allowLit = primed;
        if (!primed) { primed = true; drawStatic(); return; }
        const fromVf = st.vf || 0, toVf = cfg.floors - 1, changed = !opts.draggable && cfg.floors !== prevFloors;
        if (changed) st.vf = toVf;
        drawStatic();
        if (changed && toVf !== fromVf) floorSlide(toVf > fromVf);
      },
    };
  }
  // rooms (plan units + scale) without rebuilding, when the house on screen already has this layout
  function roomsOf(li) { const L = planOf(li), K = 420 / L.W; return L.rooms.map(([name, kind, x, y, w, d]) => ({ name, kind, x, y, w, d, K })); }

  window.FPWHomeScene = { mount, layoutName: SVG.layoutName, _data: SVG._data, is3D: true, _info: renderer.info };
}
})().catch(e => { console.warn('3D 場景載入失敗，改用平面插圖', e); if (window.__fpw3d) window.__fpw3d(); });
