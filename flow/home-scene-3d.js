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
  // Questionnaire backdrop: a soft blue-teal "mica" gradient (mostly blue) with light blobs, so the acrylic cards on top read as layers
  const bgTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d');
    const lin = g.createLinearGradient(0, 0, 512, 320); lin.addColorStop(0, '#dbe6fc'); lin.addColorStop(.55, '#e1eafa'); lin.addColorStop(1, '#d6efee');
    g.fillStyle = lin; g.fillRect(0, 0, 512, 320);
    // colour only behind the question panel (left); fades to light grey toward the floor plan
    [[60, 60, 200, 'rgba(90,140,255,.62)'], [170, 260, 180, 'rgba(105,160,255,.5)'], [230, 40, 140, 'rgba(70,200,190,.4)'], [40, 300, 140, 'rgba(90,195,215,.34)']].forEach(([x, y, r, col]) => {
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
  const ghostG = new THREE.Group(); scene.add(ghostG); // questionnaire: the other floors as see-through outlines, stacked above / below

  const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647; // seeded, so a layout always gets the same planks / books
  const clay = (c, r = .92) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });
  const M = {
    slab: clay('#dfe1e6'), floor: clay('#f2f3f5'), wall: clay('#fbfbfc'), cap: clay('#c4c8d0', .8),
    soft: clay('#e4e5e9'), mid: clay('#d2d4da'), dark: clay('#9a9ea8', .7), screen: clay('#3a3e47', .35),
    rug: clay('#e8e9ed', 1), green: clay('#c9cfc9'), frame: clay('#ffffff', .6),
  };
  const glass = new THREE.MeshStandardMaterial({ color: '#dfe7f1', roughness: .12, metalness: 0, transparent: true, opacity: .42 });
  // grey floor boards: near-white planks with faint seams, tinted by the theme's floor colour
  M.floor.map = (() => {
    const W = 2048, H = Math.round(2048 * (HD * 2) / 12), px = W / 12, row = .2 * px, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), R = rnd(7);
    for (let y = 0; y < H; y += row) {
      let x = -R() * px * 1.4;
      while (x < W) { const len = px * (1 + R() * .9), v = 244 + Math.round(R() * 11); g.fillStyle = `rgb(${v},${v},${v + 1})`; g.fillRect(x, y, len, row); g.fillStyle = 'rgba(110,116,128,.16)'; g.fillRect(x, y, 1.5, row); x += len; }
      g.fillStyle = 'rgba(110,116,128,.2)'; g.fillRect(0, y, W, 1.5);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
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
  const cyl = (rt, rb, h, m, seg = 18) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.castShadow = o.receiveShadow = true; return o; };
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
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
  // small shared pieces
  const lamp = () => grp([cyl(.05, .07, .12, M.mid), 0, .06, 0], [cyl(.012, .012, .1, M.dark, 8), 0, .17, 0], [cyl(.09, .13, .17, M.wall), 0, .29, 0]);
  const nightstand = () => grp([box(.46, .44, .4, M.soft, .03), 0, .22, 0], [box(.36, .008, .01, M.mid, 0), 0, .3, .2], [box(.36, .008, .01, M.mid, 0), 0, .15, .2], [lamp(), 0, .44, -.02]);
  const leaf = (rad, m) => { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), m); o.castShadow = o.receiveShadow = true; return o; };
  function furnish(r, add) {
    const cx = r.x0 + r.w / 2, cz = r.z0 + r.d / 2;
    if (r.kind === 'living') {
      const k = Math.min(1, r.w / 6, r.d / 5.2), tz = r.z0 + r.d * .52;
      // TV wall: low console with door seams, soundbar, wall-mounted screen
      add(grp([box(2.2 * k, .34, .42, M.soft, .03), 0, .17, 0], [box(2.1 * k, .008, .01, M.mid, 0), 0, .17, .211], [box(.008, .28, .01, M.mid, 0), -.37 * k, .17, .212], [box(.008, .28, .01, M.mid, 0), .37 * k, .17, .212],
        [box(.9 * k, .06, .1, M.dark, .02), 0, .37, .05], [box(1.6 * k, .9, .04, M.screen, .02), 0, .95, -.16]), cx, r.z0 + .3);
      add(box(3.2 * k, .012, 2.2 * k, M.rug, 0), cx, tz, .046);
      const leg = h => cyl(.022, .022, h, M.dark, 8);
      add(grp([box(1.15 * k, .045, .62 * k, M.wall, .02), 0, .4, 0], [box(1.05 * k, .03, .52 * k, M.soft, 0), 0, .13, 0], [leg(.38), -.5 * k, .2, -.25 * k], [leg(.38), .5 * k, .2, -.25 * k], [leg(.38), -.5 * k, .2, .25 * k], [leg(.38), .5 * k, .2, .25 * k],
        [cyl(.06, .05, .14, M.mid, 12), -.25 * k, .49, 0], [box(.3, .04, .22, M.soft, .01), .2 * k, .445, .05]), cx, tz);
      // sofa: frame, three seat + back cushions, arms, throw pillows, short legs
      const sz = Math.min(r.z0 + r.d - .7, tz + 1.5 * k);
      const sofa = grp([box(2.7 * k, .24, .92, M.mid, .06), 0, .17, 0], [box(2.7 * k, .52, .18, M.mid, .07), 0, .4, .37], [box(.2, .5, .92, M.mid, .08), -1.25 * k, .3, 0], [box(.2, .5, .92, M.mid, .08), 1.25 * k, .3, 0]);
      [-1, 0, 1].forEach(i => { sofa.add(at(box(.76 * k, .13, .68, M.soft, .06), i * .78 * k, .355, .02)); const b = box(.74 * k, .38, .16, M.soft, .07); b.rotation.x = -.14; sofa.add(at(b, i * .78 * k, .6, .24)); });
      [-1, 1].forEach(i => { const p = box(.32, .3, .11, M.wall, .06); p.rotation.set(-.2, i * .25, i * .1); sofa.add(at(p, i * .9 * k, .58, .12)); });
      [[-1.25, -.4], [1.25, -.4], [-1.25, .4], [1.25, .4]].forEach(([x, z]) => sofa.add(at(cyl(.03, .025, .06, M.dark, 8), x * k, .03, z)));
      add(sofa, cx, sz);
      // armchairs either side of the coffee table, when the room is wide enough
      const arm = () => grp([box(.78, .26, .78, M.mid, .07), 0, .18, 0], [box(.56, .12, .56, M.soft, .05), 0, .37, -.02], [box(.78, .46, .16, M.mid, .07), 0, .45, .31], [box(.13, .34, .78, M.mid, .06), -.33, .39, 0], [box(.13, .34, .78, M.mid, .06), .33, .39, 0]);
      if (r.w > 5.2) { add(arm(), cx - 1.75 * k - .1, tz, 0, -Math.PI / 2); add(arm(), cx + 1.75 * k + .1, tz, 0, Math.PI / 2); }
      add(grp([cyl(.2, .15, .36, M.mid, 16), 0, .18, 0], [leaf(.34, M.green), 0, .64, 0], [leaf(.22, M.green), .14, .9, .06]), r.x0 + .45, r.z0 + .45);
      if (r.w > 4.4) add(grp([cyl(.14, .14, .025, M.dark, 20), 0, .012, 0], [cyl(.014, .014, .8, M.dark, 8), 0, .42, 0], [cyl(.12, .17, .2, M.wall, 20), 0, .9, 0]), cx + 1.65 * k, sz + .2);
    } else if (r.kind === 'dining' || r.kind === 'open') {
      const k = Math.min(1, r.w / 4.2, r.d / 3.2);
      const chair = () => { const g = grp([box(.42, .045, .42, M.mid, .02), 0, .46, 0], [box(.42, .4, .04, M.mid, .02), 0, .7, .19]); [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]].forEach(([x, z]) => g.add(at(box(.035, .44, .035, M.dark, 0), x, .22, z))); return g; };
      const tl = box(1.5 * k, .045, .88 * k, M.wall, .02), table = grp([tl, 0, .76, 0], [cyl(.13, .1, .07, M.mid, 16), 0, .82, 0]);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => table.add(at(box(.06, .74, .06, M.dark, 0), x * .66 * k, .37, z * .36 * k)));
      add(table, cx, cz);
      [[-.4, -.75, Math.PI], [.4, -.75, Math.PI], [-.4, .75, 0], [.4, .75, 0]].forEach(([x, z, ry]) => add(chair(), cx + x * k, cz + z * k, 0, ry));
      if (r.kind === 'open') { const L = Math.min(2.6, r.d - .6); add(grp([box(.6, .86, L, M.soft, .02), 0, .44, 0], [box(.64, .04, L + .04, M.wall, .01), 0, .88, 0], [box(.56, .06, L, M.mid, 0), 0, .03, 0]), r.x0 + .4, cz); }
    } else if (r.kind === 'kitchen') {
      // counter run: cabinets with door seams, darker toe kick, worktop, sink + tap, cooktop with four burners
      const len = r.w - .3, n = Math.max(2, Math.round(len / .6));
      const run = grp([box(len, .84, .6, M.soft, .02), 0, .44, 0], [box(len + .04, .04, .64, M.wall, .01), 0, .88, 0], [box(len, .06, .56, M.mid, 0), 0, .03, -.01]);
      for (let i = 1; i < n; i++) run.add(at(box(.01, .7, .01, M.mid, 0), -len / 2 + i * len / n, .47, .301));
      run.add(at(box(.52, .02, .38, M.dark, .01), -len * .2, .905, .02)); run.add(at(cyl(.012, .012, .2, M.mid, 8), -len * .2, .99, -.2));
      run.add(at(box(.6, .012, .5, M.screen, .005), len * .2, .906, .02));
      [[-.14, -.11], [.14, -.11], [-.14, .13], [.14, .13]].forEach(([x, z]) => run.add(at(cyl(.075, .075, .01, M.dark, 20), len * .2 + x, .915, .02 + z)));
      add(run, cx, r.z0 + .4);
      const sl = Math.max(.6, r.d - 1.9);
      add(grp([box(.6, .84, sl, M.soft, .02), 0, .44, 0], [box(.64, .04, sl + .04, M.wall, .01), 0, .88, 0], [box(.56, .06, sl, M.mid, 0), 0, .03, 0]), r.x0 + .4, cz + .2);
      add(grp([box(.7, 1.05, .66, M.wall, .04), 0, .525, 0], [box(.66, .006, .01, M.mid, 0), 0, .7, .331], [box(.025, .3, .03, M.mid, 0), -.27, .52, .34], [box(.025, .18, .03, M.mid, 0), -.27, .86, .34]), r.x0 + r.w - .5, r.z0 + r.d - .5, 0, Math.PI);
    } else if (r.kind === 'bed') {
      // bed: frame, mattress, duvet with folded edge, headboard with panel, two pillows; nightstands with lamps; wardrobe
      const k = Math.min(1, (r.w - .5) / 2.2, (r.d - .6) / 2.5);
      const bed = grp([box(2 * k, .26, 2.2 * k, M.mid, .05), 0, .17, 0], [box(1.9 * k, .2, 2.08 * k, M.wall, .07), 0, .39, .04], [box(1.96 * k, .07, 1.4 * k, M.soft, .04), 0, .5, .38 * k],
        [box(1.98 * k, .09, .18, M.wall, .04), 0, .51, -.3 * k], [box(2.1 * k, .86, .1, M.mid, .04), 0, .43, -1.12 * k], [box(1.9 * k, .5, .04, M.soft, .03), 0, .55, -1.06 * k]);
      [-1, 1].forEach(i => { const p = box(.7 * k, .13, .4, M.wall, .07); p.rotation.x = .3; bed.add(at(p, i * .46 * k, .56, -.82 * k)); });
      add(bed, cx, r.z0 + .2 + 1.1 * k);
      if (r.w > 3) { add(nightstand(), cx - 1.35 * k, r.z0 + .35); add(nightstand(), cx + 1.35 * k, r.z0 + .35); }
      if (r.d > 3.2) {
        const ww = Math.min(1.8, r.w - .8), nd = Math.max(2, Math.round(ww / .6)), wr = grp([box(ww, 1.05, .58, M.soft, .03), 0, .525, 0]);
        for (let i = 1; i < nd; i++) wr.add(at(box(.01, .98, .01, M.mid, 0), -ww / 2 + i * ww / nd, .53, -.291));
        for (let i = 0; i < nd; i++) wr.add(at(box(.02, .18, .025, M.dark, 0), -ww / 2 + (i + .5) * ww / nd + (i % 2 ? -1 : 1) * ww / nd * .36, .6, -.3));
        add(wr, cx, r.z0 + r.d - .42);
      }
    } else if (r.kind === 'study') {
      const k = Math.min(1, (r.w - .6) / 2, (r.d - .5) / 2.2);
      add(grp([box(1.7 * k, .04, .7, M.wall, .01), 0, .75, 0], [box(.04, .73, .66, M.soft, 0), -.82 * k, .365, 0], [box(.04, .73, .66, M.soft, 0), .82 * k, .365, 0], [box(.45, .3, .62, M.soft, .01), .55 * k, .58, 0],
        [box(.62, .36, .03, M.screen, .01), 0, 1.0, -.2], [cyl(.012, .012, .18, M.dark, 8), 0, .85, -.21], [box(.18, .012, .12, M.dark, 0), 0, .776, -.2], [box(.42, .015, .13, M.mid, .004), 0, .777, .05], [box(.07, .015, .1, M.mid, .004), .32, .777, .06]), cx, r.z0 + .45);
      // office chair: seat, back, gas lift, five-spoke base with casters
      const ch = grp([box(.5, .07, .5, M.mid, .04), 0, .48, 0], [box(.46, .5, .06, M.mid, .05), 0, .8, .24], [cyl(.025, .025, .36, M.dark, 8), 0, .27, 0]);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, sp = box(.26, .025, .04, M.dark, 0); sp.rotation.y = a; ch.add(at(sp, Math.cos(a) * .13, .07, -Math.sin(a) * .13)); ch.add(at(cyl(.025, .025, .04, M.dark, 8), Math.cos(a) * .25, .03, -Math.sin(a) * .25)); }
      add(ch, cx, r.z0 + 1.25);
      // open bookshelf against the side wall, filled with books of varied height / thickness / tone
      const bl = Math.min(1.6, r.d - .6), shelf = grp([box(.03, 1.05, bl, M.soft, 0), .165, .525, 0], [box(.36, 1.05, .03, M.soft, 0), 0, .525, -bl / 2 + .015], [box(.36, 1.05, .03, M.soft, 0), 0, .525, bl / 2 - .015],
        [box(.36, .03, bl, M.soft, 0), 0, 1.035, 0], [box(.36, .06, bl, M.soft, 0), 0, .03, 0], [box(.33, .02, bl - .06, M.soft, 0), .015, .35, 0], [box(.33, .02, bl - .06, M.soft, 0), .015, .68, 0]);
      const R = rnd(Math.abs(Math.round(r.x0 * 97 + r.z0 * 31)) + 11), tones = [M.mid, M.dark, M.wall, M.cap];
      [.06, .36, .69].forEach(y => { let z = -bl / 2 + .05; while (z < bl / 2 - .1) { if (R() < .12) { z += .1; continue; } const t = .035 + R() * .05, h = .17 + R() * .08; shelf.add(at(box(.22, h, t, tones[Math.floor(R() * 4)], 0), .02, y + h / 2, z + t / 2)); z += t + .004; } });
      add(shelf, r.x0 + r.w - .3, cz);
    }
  }
  function buildHouse(li) {
    dispose(houseG); walls = []; items = []; layoutNow = li;
    const L = planOf(li), K = 420 / L.W, X = L.W, Y = L.D, Dm = HD * 2;
    const slab = box(12.6, .42, Dm + .6, M.slab, .12); slab.position.y = -.21; houseG.add(slab);
    const floor = box(12, .04, Dm, M.floor, 0); floor.position.y = .02; houseG.add(floor);
    const seg = (x1, y1, x2, y2, t, h = WALL_H, y0 = 0) => {
      const ax = wx(x1 * K), az = wz(y1 * K), bx = wx(x2 * K), bz = wz(y2 * K), horiz = Math.abs(az - bz) < 1e-6;
      const len = Math.hypot(bx - ax, bz - az) + t; if (len < t + .05) return;
      const g = new THREE.Group();
      const body = box(horiz ? len : t, h - y0, horiz ? t : len, M.wall, .02); body.position.y = y0 + (h - y0) / 2; g.add(body);
      const cap = box(horiz ? len : t, .03, horiz ? t : len, M.cap, 0); cap.position.y = h + .015; g.add(cap);
      g.position.set((ax + bx) / 2, 0, (az + bz) / 2); g.userData.d = Math.hypot(g.position.x, g.position.z);
      houseG.add(g); walls.push(g);
    };
    const rooms = L.rooms.map(([name, kind, x, y, w, d]) => ({ name, kind, x, y, w, d }));
    // exterior walls with windows: each room gets one (two when long) centred on its stretch of outside wall.
    // Built along local x, then turned for the side walls: wall below the sill + above the head, white frame,
    // glazing bars and a pane of pale glass.
    const ET = .22, SILL = .36, HEAD = .9;
    const piece = (g, w, h, d, x, y, z, m, sh = true) => { const b = box(w, h, d, m, 0); b.position.set(x, y, z); b.castShadow = sh; g.add(b); };
    const ext = (horiz, fixed, A, B, spans) => {
      const P = u => (horiz ? [wx(u * K), wz(fixed * K)] : [wx(fixed * K), wz(u * K)]);
      const part = (u0, u1, win) => {
        const e0 = u0 === A ? ET / 2 : 0, e1 = u1 === B ? ET / 2 : 0, L = (u1 - u0) * K * S + e0 + e1;
        const [ax, az] = P(u0), [bx, bz] = P(u1), sh = (e1 - e0) / 2, g = new THREE.Group();
        if (!win) piece(g, L, WALL_H, ET, 0, WALL_H / 2, 0, M.wall);
        else {
          const oh = HEAD - SILL, my = (SILL + HEAD) / 2;
          piece(g, L, SILL, ET, 0, SILL / 2, 0, M.wall); piece(g, L, WALL_H - HEAD, ET, 0, (WALL_H + HEAD) / 2, 0, M.wall);
          piece(g, L + .06, .03, ET + .08, 0, SILL + .015, 0, M.frame); piece(g, L, .04, ET * .7, 0, HEAD - .02, 0, M.frame);
          piece(g, .04, oh, ET * .7, -L / 2 + .02, my, 0, M.frame); piece(g, .04, oh, ET * .7, L / 2 - .02, my, 0, M.frame);
          piece(g, L - .08, oh - .04, .012, 0, my, 0, glass, false);
          const n = Math.max(2, Math.round(L / .5));
          for (let i = 1; i < n; i++) piece(g, .022, oh, .05, -L / 2 + i * L / n, my, 0, M.frame);
          piece(g, L - .08, .022, .05, 0, my + oh * .12, 0, M.frame);
        }
        piece(g, L, .03, ET, 0, WALL_H + .015, 0, M.cap, false);
        g.position.set((ax + bx) / 2 + (horiz ? sh : 0), 0, (az + bz) / 2 + (horiz ? 0 : sh)); if (!horiz) g.rotation.y = Math.PI / 2;
        g.userData.d = Math.hypot(g.position.x, g.position.z); houseG.add(g); walls.push(g);
      };
      let u = A; spans.sort((p, q) => p[0] - q[0]).forEach(([a, b]) => { if (a > u) part(u, a); part(a, b, true); u = b; }); if (u < B) part(u, B);
    };
    const winsOn = (onSide, from, len) => {
      const out = []; rooms.filter(onSide).forEach(r => { const a = from(r), l = len(r); if (l < 70) return;
        if (l > 230) { const w = Math.min(l * .22, 50); [.27, .73].forEach(f => out.push([a + l * f - w / 2, a + l * f + w / 2])); }
        else { const w = Math.min(l * .42, 56); out.push([a + l / 2 - w / 2, a + l / 2 + w / 2]); } });
      return out;
    };
    ext(true, 0, 0, X, winsOn(r => r.y === 0, r => r.x, r => r.w));
    ext(true, Y, 0, X, winsOn(r => r.y + r.d === Y, r => r.x, r => r.w));
    ext(false, 0, 0, Y, winsOn(r => r.x === 0, r => r.y, r => r.d));
    ext(false, X, 0, Y, winsOn(r => r.x + r.w === X, r => r.y, r => r.d));
    const DOOR_H = .96; // header over each interior doorway, so openings read as doors
    rooms.forEach(r => {
      const open = r.kind === 'open' || rooms.some(o => o.kind === 'open' && o.y === r.y + r.d && o.x < r.x + r.w && o.x + o.w > r.x);
      if (r.x + r.w < X) { const gx = r.x + r.w, g0 = r.y + r.d * .45, g1 = g0 + 32; seg(gx, r.y, gx, g0, .12); seg(gx, g1, gx, r.y + r.d, .12); seg(gx, g0, gx, g1, .12, WALL_H, DOOR_H); }
      if (r.y + r.d < Y) { const h = open ? .42 : WALL_H, gy = r.y + r.d, g0 = r.x + r.w * (open ? .35 : .5), g1 = g0 + (open ? 70 : 34); seg(r.x, gy, g0, gy, .12, h); seg(g1, gy, r.x + r.w, gy, .12, h); if (!open) seg(g0, gy, g1, gy, .12, WALL_H, DOOR_H); }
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

  // ── questionnaire: every floor stacked; the one on screen is the real house, the others glass + line drawings ──
  const LEVEL = 2.9; // floor-to-floor gap in the stack (walls 1.15 + air)
  const ghostLine = new THREE.LineBasicMaterial({ color: '#7f8db0', transparent: true, opacity: .62, depthWrite: false });
  const ghostFill = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .2, depthWrite: false });
  const ghostSlab = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: .42, roughness: .4, depthWrite: false });
  const ghostLineUp = new THREE.LineBasicMaterial({ color: '#8a97b6', transparent: true, opacity: .3, depthWrite: false });
  const ghostFillUp = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .07, depthWrite: false });
  const ghostSlabUp = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: .12, roughness: .4, depthWrite: false }); // floors above stay light, so the floor on screen still reads through them
  let ghostProto = null, ghostFor = -1;
  const ghostPool = [];
  function buildGhost() {
    // walls only (no furniture): box outlines + a faint fill, from the wall pieces as built (ignoring the grow-in scale)
    const pos = [], fills = [], m = new THREE.Matrix4(), gm = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), bb = new THREE.Vector3(), c = new THREE.Vector3();
    walls.forEach(g => {
      gm.compose(g.position, g.quaternion, one);
      g.children.forEach(o => {
        if (!o.isMesh || o.material !== M.wall) return;
        o.updateMatrix(); m.multiplyMatrices(gm, o.matrix);
        o.geometry.computeBoundingBox(); o.geometry.boundingBox.getSize(bb); o.geometry.boundingBox.getCenter(c);
        const bx = new THREE.BoxGeometry(bb.x, bb.y, bb.z); bx.translate(c.x, c.y, c.z); bx.applyMatrix4(m);
        const e = new THREE.EdgesGeometry(bx); pos.push(...e.attributes.position.array); e.dispose();
        fills.push(bx);
      });
    });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const slabG = new THREE.BoxGeometry(12.6, .14, HD * 2 + .6), slabE = new THREE.EdgesGeometry(slabG);
    const make = up => {
      const g = new THREE.Group();
      const slab = new THREE.Mesh(slabG, up ? ghostSlabUp : ghostSlab); slab.position.y = -.07; slab.renderOrder = 1;
      const L = up ? ghostLineUp : ghostLine;
      const se = new THREE.LineSegments(slabE, L); se.position.y = -.07;
      const lines = new THREE.LineSegments(lg, L); lines.renderOrder = 3;
      // floors above the real one: bare lines only (no glass), so nothing washes over the floor on screen
      if (up) { g.add(se, lines); return g; }
      g.add(slab, se, lines);
      fills.forEach(f => { const w = new THREE.Mesh(f, up ? ghostFillUp : ghostFill); w.renderOrder = 2; g.add(w); });
      return g;
    };
    return { make };
  }
  // floors: how many in the stack (0 = off); vf: the floor shown as the real house
  function setStack(floors, vf) {
    if (!floors) { ghostPool.forEach(g => g && (g.visible = false)); return; }
    if (ghostFor !== layoutNow) { ghostPool.forEach(g => g && ghostG.remove(g)); ghostPool.length = 0; ghostProto = buildGhost(); ghostFor = layoutNow; }
    for (let f = 0; f < Math.max(floors, ghostPool.length); f++) {
      const up = f > vf, want = f < floors && f !== vf, dist = Math.abs(f - vf), key = (up ? 'u' : 'd') + dist;
      if (want && (!ghostPool[f] || ghostPool[f].userData.key !== key)) {
        const old = ghostPool[f]; if (old) ghostG.remove(old);
        const g = ghostProto.make(up); g.userData.key = key;
        // layered depth: the floor right below the real one is pale glass, each floor further down fades toward a bare line drawing
        const kf = up ? 1 : [0, 2.6, 1.1, .45, .2][Math.min(dist, 4)], kl = up ? 1 : [0, 1.3, 1.1, .9, .75][Math.min(dist, 4)];
        g.traverse(o => { if (!o.material) return; o.material = o.material.clone(); o.material.opacity = Math.min(.9, o.material.opacity * (o.isLineSegments ? kl : kf)); });
        g.position.y = old ? old.position.y : f * LEVEL + (REDUCED ? 0 : 1.6); ghostG.add(g); ghostPool[f] = g; // a new floor drops onto the stack
      }
      if (ghostPool[f]) { ghostPool[f].visible = want; ghostPool[f].userData.ty = f * LEVEL; }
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
  let CORNERS = [], cornersTop = null;
  const setCorners = top => { if (top === cornersTop) return; cornersTop = top; CORNERS = []; [-6.35, 6.35].forEach(x => [-.42, top].forEach(y => [-HD - .3, HD + .3].forEach(z => CORNERS.push(new THREE.Vector3(x, y, z))))); };
  setCorners(1.3);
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
    const stk = cur.stack ? cur.stack() : null;
    if (stk) {
      // the stack stays put; the real house moves to the floor on screen
      const ty = stk.vf * LEVEL, dy = ty - world.position.y;
      world.position.y = Math.abs(dy) > .002 ? world.position.y + dy * .12 : ty; if (Math.abs(dy) > .002) need = true;
      world.position.y += A.rise ? yOff : 0;
      setStack(stk.floors, stk.vf);
      ghostPool.forEach(g => { if (!g || !g.visible) return; const d = g.userData.ty - g.position.y; if (Math.abs(d) > .002) { g.position.y += d * .12; need = true; } });
      T.y = .45 + (stk.floors - 1) * LEVEL / 2; setCorners((stk.floors - 1) * LEVEL + 1.3);
    } else {
      world.position.y = yOff; setStack(0);
      T.y = .45; setCorners(1.3);
    }
    platePool.forEach(p => { const dy = p.userData.ty - p.position.y; if (Math.abs(dy) > .002) { p.position.y += dy * .12; need = true; } p.visible = p.position.y > -5.5; });

    // devices + coverage
    const devs = cur.devs(), R = cur.range();
    const fade = cur.heatOn ? 1 : 0, df = fade - heatMat.uniforms.uOn.value;
    if (Math.abs(df) > .003) { heatMat.uniforms.uOn.value += df * .1; need = true; }
    let sig = devs.length + ':' + R.toFixed(3) + ':' + cur.sel + (cur.covKey ? cur.covKey() : '');
    devs.forEach(d => { sig += `|${d.x.toFixed(1)},${d.y.toFixed(1)}`; if (n - (d.born || 0) < 1800) need = true; });
    if (sig !== lastSig) { lastSig = sig; need = true; if (cur.onCov) cur.onCov(); }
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
      const Ri = (cur.rangeOf && cur.rangeOf(i)) || R;
      heatMat.uniforms.uRad.value[i] = age > 0 ? Ri * kr : 0;
      const dr = Math.max(.001, Ri * .46 * kr), dm = m.userData.dome; // the dome covers the strong (green–yellow) part of the floor heat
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
      const tk = REDUCED ? 0 : cur.flat ? .6 : 1.6; // depth-of-field strength: light (top-down 2D almost none)
      hTilt.uniforms.h.value = tk / VW; vTilt.uniforms.v.value = tk / VH;
      if (stk) { v3.set(0, world.position.y + .5, 0).project(camera); hTilt.uniforms.r.value = vTilt.uniforms.r.value = (v3.y + 1) / 2; } // stack: keep the real floor sharp
      else hTilt.uniforms.r.value = vTilt.uniforms.r.value = 1 - r.cy / VH;
    }
    if (!REDUCED && cur.heatOn && cur.devs().length) need = true; // the signal waves move continuously
    if (!need) { if (cur.onFrame) cur.onFrame(n); return; }
    composer.render();
    // page markers follow the house
    const rr = cur.root.getBoundingClientRect(), uz = (rr.width / cur.root.offsetWidth) || 1; // the UI may be CSS-zoomed (screen px → layer px)
    cur.anchors.forEach(a => {
      const p = a.at(); if (!p) return;
      v3.set(wx(p[0]), p[2] + world.position.y, wz(p[1])).project(camera);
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
      <div class="q-note${opts.draggable ? ' q-note-cov' : ''}" aria-live="polite"><b></b><span></span>${opts.draggable ? '<div class="q-cov" hidden><small></small><b></b><i><em></em></i><span class="q-cov-f"></span></div>' : ''}</div>${opts.action ? `<button class="q-go" type="button"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>${opts.action.label}</button>` : ''}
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
      // questionnaire (picking how many floors): all floors stacked; results keep one floor
      stack: opts.static && !opts.draggable ? () => ({ floors: Math.max(1, cfg.floors), vf: Math.min(st.vf || 0, Math.max(1, cfg.floors) - 1) }) : null,
      get flat() { return st.flat; },
      layout: () => layoutIndex(cfg.ping),
      // home: a near top-down tilt; questionnaire / results: the iso view; 2D: straight down
      angle: () => (st.flat ? { az: 0, el: 1.53 } : opts.static ? { az: .72, el: !opts.draggable && cfg.floors > 1 ? .6 : .8 } : { az: .3, el: 1.12 }),
      zoom: () => zoomT,
      range: () => (opts.static ? STATIC.range : (DEMOS[st.mode][st.step].range || 0)) * 1.25 * 1.5 * S,
      devs: () => (opts.noDevices ? [] : st.pos),
      // device i on the floor on screen: heat radius from its effective area (host / node), so the picture matches the %
      rangeOf: i => (cfg.areas && rooms && cfg.floorM2 ? discR((st.vf || 0) === 0 && i === 0 ? cfg.areas[0] : cfg.areas[1], rooms, cfg.floorM2) / (1 - COV_MIN) * S : 0),
      // whole-home estimated coverage, recomputed when a device moves or the floor changes; tells the page too
      covKey: () => JSON.stringify([cfg.areas, cfg.floorM2, cfg.floorUnits, st.vf]),
      onCov: opts.draggable ? () => {
        const box = q('.q-cov'); if (!box) return;
        const counts = cfg.floorUnits || [];
        const res = cfg.areas && st.posBy ? coverageOf(rooms, counts.map((k, f) => (st.posBy[f] || []).slice(0, k).map((p, i) => ({ x: p.x, y: p.y, a: f === 0 && i === 0 ? cfg.areas[0] : cfg.areas[1] }))), cfg.floorM2) : null;
        if (!res) { box.hidden = true; return; }
        box.hidden = false; box.dataset.lv = res.total >= 80 ? 'good' : res.total >= 50 ? 'ok' : 'low'; // loose on purpose: these are already recommended sets
        box.querySelector('small').textContent = '全屋估計覆蓋率';
        box.querySelector('b').textContent = res.total + '%';
        box.querySelector('em').style.width = res.total + '%';
        box.querySelector('.q-cov-f').textContent = res.per.length > 1 ? res.per.map((v, f) => `${f + 1}F ${v}%`).join(' · ') : '';
        if (opts.onCoverage) opts.onCoverage(res.total);
      } : null,
      fitRect() {
        const r = root.getBoundingClientRect(); if (!r.width) return null;
        if (!opts.static) return { w: r.width * 1.34, h: VH * .9, cx: r.left + r.width * .27, cy: VH * .55 }; // home: big, bleeding off the screen and under the start buttons
        const bx = s => { const e = q(s); return e && e.offsetParent ? e.getBoundingClientRect() : null; };
        const top = bx('.scene-top'), note = bx('.q-note'), floors = bx('.q-floors'), go = bx('.q-go');
        const T0 = (top ? top.bottom : r.top + 60) + 6, T1 = Math.max(T0, note ? note.bottom - 34 : 0);
        const B = opts.draggable ? (floors ? floors.top : r.bottom - 60) - 6 : r.bottom - 54; // results: the CTA sits beside the floor chips, not above them // questionnaire: floor controls sit lower, the house keeps its size
        // questionnaire: as large as possible (it is only an illustration), allowed to run past the panel under the acrylic overlays
        if (!opts.draggable) return { w: r.width * 1.3, h: (B - T0) * 1.25, cx: r.left + r.width * .5, cy: T0 + (B - T0) * .6 }; // sits low: lower-floor plates may run off the bottom
        // results, 2D: the flat plan fills the frame, so keep it below the note card (now at the top right)
        if (st.flat && note) { const T = note.bottom + 10; return { w: r.width - 32, h: B - T, cx: r.left + r.width / 2, cy: (T + B) / 2 }; }
        void T1; return { w: r.width * 1.08, h: (B - T0) * 1.1, cx: r.left + r.width * .52, cy: (T0 + B) / 2 + 16 }; // results: big, may tuck under the note card
      },
    };

    // ── markers on the house (HTML, follow the camera) ──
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
    const floorSlide = up => { if (!REDUCED && !ctrl.stack) { A.slide = { t0: now(), from: up ? 2.8 : -2.8 }; } scan(); };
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
      setPlates(ctrl.stack ? 0 : st.vf);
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

    const setNote = (t, sub) => { q('.q-note > b').textContent = t; q('.q-note > span').textContent = sub || ''; };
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
  // ── coverage (shared by the results scene and the cards on the results page, so both show the same number) ──
  // A device covers a disc of its effective area (A m² × .85 wall loss, as in the engine), drawn to the plan's scale
  // (rooms' plan area ↔ the floor's m²). Coverage = share of room points inside any disc, over all floors.
  const COV_MIN = .15; // the floor heat counts as covered past this level, so the disc edge sits where the faint pink ends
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
  const discR = (a, rms, floorM2) => Math.sqrt(a * .85 * rms.reduce((t, r) => t + r.w * r.d * r.K * r.K, 0) / floorM2 / Math.PI);
  // where the results scene first puts k devices on floor f (same rule as drawStatic)
  const startPos = (k, f) => (k === 0 ? [] : f > 0 && k === 1 ? [[310, 230]] : k === 1 ? [HALL] : (SPOTS[Math.min(k, 4) - 1] || []).slice(0, k));
  // the number a set would show in the results scene before anything is dragged
  function estimateCoverage({ floorUnits, areas, floorM2, ping }) {
    const rms = roomsOf(layoutIndex(ping));
    return coverageOf(rms, floorUnits.map((k, f) => startPos(k, f).map(([x, y], i) => ({ x, y, a: f === 0 && i === 0 ? areas[0] : areas[1] }))), floorM2);
  }
  // rooms (plan units + scale) without rebuilding, when the house on screen already has this layout
  function roomsOf(li) { const L = planOf(li), K = 420 / L.W; return L.rooms.map(([name, kind, x, y, w, d]) => ({ name, kind, x, y, w, d, K })); }

  window.FPWHomeScene = { mount, estimateCoverage, layoutName: SVG.layoutName, _data: SVG._data, is3D: true, _info: renderer.info };
}
})().catch(e => { console.warn('3D 場景載入失敗，改用平面插圖', e); if (window.__fpw3d) window.__fpw3d(); });
