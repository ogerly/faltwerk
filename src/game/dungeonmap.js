// The DUNGEON MAP page (WP-2026-12-13-FEAT-UI-dungeon-map, P1): Tab BELOW opens the chart of the
// CURRENT cave's dungeon — the rooms and corridors explored so far, the lit torches and lamps, the
// EXIT room (the banner — "the way up"), the traveller's pin, and the legend strip (rooms / torches /
// lamps / the way up / the visited caves / the keys). Same paper-page idiom as atlasmap.js: one screen
// quad drawn after the post chain + two canvas textures redrawn only when the map opens, the view
// leaves the drawn window, or progress changes.
//
// Data: progress.dungeons[caveId].cells (the explored cells, PER CAVE — each cave has its own dungeon
// coordinate space) + the live generator (ctx.getGen) for cell details (floor / wall / prop / exit).
//
// Cost: nothing while closed. While open: ONE draw call + two canvas textures.
import * as THREE from 'three';
import { CONFIG, TILE_SIZE } from '../core/config.js';
import { bus } from '../core/events.js';
import { mulberry32 } from '../core/rng.js';

const INK = '#5a3a28';
const SERIF = "Georgia, 'Times New Roman', serif";
const TAU = Math.PI * 2;
const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// the dungeon's paper tones (warm, read by lantern light): floor / wall / doorway
const FLOOR_TONES = ['#d8c49a', '#d2bb8f', '#cbb487']; // the three floor palettes of the dungeon sheet
const WALL_TONE = '#6b4a33';
const DOOR_TONE = '#e8d9b4';

export function createDungeonMap(ctx) {
  const { renderer, follow, controls, traveller, progress, seed, quality } = ctx;
  const getGen = ctx.getGen || (() => null);
  const getCaveId = ctx.getCaveId || (() => null);
  const active = () => (ctx.getRealm ? ctx.getRealm() === 'dungeon' : false); // the Tab of the dungeon only
  const A = {
    duration: 0.7, lift: 0.75, liftPitch: 74, minSpan: 5, maxSpan: 90, fitMax: 24, fitPad: 1.5,
    texture: 2048, panSpeed: 0.9,
    ...((CONFIG.game && CONFIG.game.dungeonmap) || {}),
  };
  const P = CONFIG.palette || {};
  const PAPER = P.paper || '#efe0c2';
  const headless = typeof document === 'undefined' || !renderer;

  // ---- state ---------------------------------------------------------------------------------------------------
  let want = false; // target: open?
  let t = 0; // 0 closed .. 1 open
  let basePose = null;
  let cellsDirty = true; let mapDirty = true; let pageDirty = true;
  let zoomIdle = 0;
  const cells = new Map(); // key -> 1 (the explored cells of the CURRENT cave)
  const bounds = { x0: 0, x1: 0, z0: 0, z1: 0, n: 0 };
  const view = { x: 0, z: 0, span: 12, tx: 0, tz: 0, tspan: 12 };
  const win = { x: 0, z: 0, ppc: 32, ok: false }; // what the map canvas currently shows
  const frame = { x0: 0, y0: 0, x1: 1, y1: 1 };
  const held = new Set();
  let legend = { rooms: 0, torches: 0, torchLit: 0, lamps: 0, lampLit: 0, exit: false, cave: null };

  const offs = [
    bus.on('game:dungeon-explore', (e) => { if (!e || e.caveId !== getCaveId()) return; cellsDirty = true; mapDirty = true; pageDirty = true; }),
    bus.on('game:cave-visited', () => { pageDirty = true; }),
    bus.on('game:reset', () => { cells.clear(); cellsDirty = true; mapDirty = true; pageDirty = true; }),
    bus.on('resize', () => { pageDirty = true; mapDirty = true; }),
  ];

  // ---- GPU objects (created on first open) ---------------------------------------------------------------------
  let gfx = null;
  function ensureGfx() {
    if (gfx || headless) return gfx;
    const pageCanvas = document.createElement('canvas');
    const mapCanvas = document.createElement('canvas');
    const mk = (c) => {
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.NoColorSpace;
      tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    };
    const tPage = mk(pageCanvas);
    const tMap = mk(mapCanvas);
    tMap.premultiplyAlpha = true;
    const geo = new THREE.BufferGeometry();
    // the page (y -1..1) plus a strip above it that carries the shadow of its leading edge
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1.2, -1.2, 0, 1.2, -1.2, 0, 1.2, 1.5, 0, -1.2, -1.2, 0, 1.2, 1.5, 0, -1.2, 1.5, 0], 3));
    const mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
      uniforms: {
        tPage: { value: tPage }, tMap: { value: tMap },
        uView: { value: new THREE.Vector4() }, uWin: { value: new THREE.Vector4() }, uFrame: { value: new THREE.Vector4() },
        uSlide: { value: new THREE.Vector3() }, uPaper: { value: new THREE.Color(PAPER) }, uNight: { value: 1 },
        uAspect: { value: 1 }, uInk: { value: new THREE.Color(INK) }, uFeather: { value: new THREE.Vector2(0.002, 0.002) },
      },
      // the same compositing as the atlas page: the paper, the map inside the inked frame, the shadow,
      // the lantern-lit reading. (Copied from atlasmap.js — the paper idiom.)
      vertexShader: /* glsl */ `
        uniform vec3 uSlide; uniform float uAspect;
        varying vec2 vUv;
        void main() {
          vUv = position.xy * 0.5 + 0.5;
          vec2 p = position.xy;
          float c = cos(uSlide.z), s = sin(uSlide.z);
          p.x *= uAspect; p = vec2(c * p.x - s * p.y, s * p.x + c * p.y); p.x /= uAspect;
          gl_Position = vec4(p + uSlide.xy, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tPage; uniform sampler2D tMap;
        uniform vec4 uView; uniform vec4 uWin; uniform vec4 uFrame;
        uniform vec3 uPaper; uniform vec3 uInk; uniform float uNight; uniform float uAspect; uniform vec2 uFeather;
        varying vec2 vUv;
        float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main() {
          if (vUv.y > 1.0 || vUv.x < 0.0 || vUv.x > 1.0 || vUv.y < 0.0) {
            float d = max(max(vUv.y - 1.0, 0.0) / 0.25, max(max(-vUv.x, vUv.x - 1.0), -vUv.y) / 0.1);
            float a = clamp(1.0 - d, 0.0, 1.0);
            gl_FragColor = vec4(0.07, 0.04, 0.02, a * a * 0.5);
            return;
          }
          vec3 page = texture2D(tPage, vUv).rgb;
          vec3 col = page;
          vec2 e = min(vUv - uFrame.xy, uFrame.zw - vUv) / uFeather;
          float inside = clamp(min(e.x, e.y), 0.0, 1.0);
          if (inside > 0.0) {
            vec2 cell = uView.xy + (vUv - 0.5 * (uFrame.xy + uFrame.zw)) * uView.zw * vec2(1.0, -1.0);
            vec2 muv = vec2(0.5 + (cell.x - uWin.x) * uWin.z, 0.5 - (cell.y - uWin.y) * uWin.w);
            vec4 m = texture2D(tMap, muv);
            vec2 b = min(muv, 1.0 - muv);
            float ma = m.a * inside * step(0.0, min(b.x, b.y));
            vec3 mc = m.a > 0.001 ? m.rgb / m.a : uPaper;
            col = mix(col, mc * clamp(page / uPaper, 0.0, 1.08), ma);
          }
          vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
          float r = length(q);
          col *= 0.985 + 0.03 * hash(floor(gl_FragCoord.xy));
          float vig = smoothstep(0.25, 1.05, r);
          vec3 day = col * mix(vec3(1.03, 1.02, 1.0), vec3(0.78, 0.7, 0.6), vig * vig);
          float pool = exp(-r * r * 3.2);
          vec3 night = col * (vec3(0.2, 0.22, 0.34) + vec3(1.0, 0.76, 0.46) * pool * 0.92);
          gl_FragColor = vec4(mix(day, night, uNight), 1.0);
        }`,
    });
    const quad = new THREE.Mesh(geo, mat);
    quad.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(quad);
    const cam = new THREE.Camera();
    gfx = { pageCanvas, mapCanvas, tPage, tMap, geo, mat, scene, cam };
    return gfx;
  }

  const frameAspect = () => (frame.x1 - frame.x0) / Math.max(1, frame.y1 - frame.y0);

  // ---- the data: the explored cells of the current cave ---------------------------------------------------------
  function readCells() {
    cells.clear();
    const caveId = getCaveId();
    if (!caveId) { bounds.n = 0; return; }
    let n = 0;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    progress.eachDungeonCell(caveId, (cx, cz) => {
      cells.set(key(cx, cz), 1); n++;
      if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cz < z0) z0 = cz; if (cz > z1) z1 = cz;
    });
    bounds.x0 = x0; bounds.x1 = x1; bounds.z0 = z0; bounds.z1 = z1; bounds.n = n;
  }

  function computeLegend() {
    const caveId = getCaveId();
    const gen = getGen();
    let rooms = 0, torches = 0, torchLit = 0, lamps = 0, lampLit = 0, exit = false;
    if (caveId && gen) {
      progress.eachDungeonCell(caveId, (cx, cz) => {
        let rec = null; try { rec = gen.get(cx, cz); } catch { rec = null; }
        if (!rec) return;
        if (rec.floor) rooms++;
        if (rec.prop) {
          if (rec.prop.type === 'torch') { torches++; if (rec.prop.lit) torchLit++; }
          else if (rec.prop.type === 'lamp') { lamps++; if (rec.prop.lit) lampLit++; }
        }
        if (rec.exit) exit = true;
      });
    }
    legend = { rooms, torches, torchLit, lamps, lampLit, exit, cave: caveId ? progress.caveInfo(caveId) : null };
  }

  // ---- small ink glyphs (the legend + the marks) ----------------------------------------------------------------
  function drawFlame(c, x, y, r, lit) {
    if (lit) {
      const g = c.createRadialGradient(x, y, 0, x, y, r * 2.6);
      g.addColorStop(0, 'rgba(255, 190, 80, 0.7)'); g.addColorStop(1, 'rgba(255, 190, 80, 0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.6, 0, TAU); c.fill();
    }
    c.fillStyle = lit ? '#ffc45a' : 'rgba(120, 90, 50, 0.7)'; c.strokeStyle = INK; c.lineWidth = Math.max(0.75, r * 0.28);
    c.beginPath();
    c.moveTo(x, y - r);
    c.bezierCurveTo(x + r * 0.9, y - r * 0.2, x + r * 0.7, y + r * 0.8, x, y + r);
    c.bezierCurveTo(x - r * 0.7, y + r * 0.8, x - r * 0.9, y - r * 0.2, x, y - r);
    c.fill(); c.stroke();
  }
  function drawLampGlyph(c, x, y, r) {
    const g = c.createRadialGradient(x, y, 0, x, y, r * 2.4);
    g.addColorStop(0, 'rgba(255, 200, 100, 0.6)'); g.addColorStop(1, 'rgba(255, 200, 100, 0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.4, 0, TAU); c.fill();
    c.fillStyle = '#ffd98c'; c.strokeStyle = INK; c.lineWidth = Math.max(0.75, r * 0.3);
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
  }
  function drawArch(c, x, y, r) { // a cave mouth: the dark arch (the marker on the surface chart too)
    c.fillStyle = 'rgba(38, 24, 16, 0.92)';
    c.beginPath(); c.moveTo(x - r, y + r * 0.7); c.lineTo(x - r, y); c.arc(x, y, r, Math.PI, 0); c.lineTo(x + r, y + r * 0.7); c.closePath(); c.fill();
    c.strokeStyle = INK; c.globalAlpha = 0.8; c.lineWidth = Math.max(0.75, r * 0.14);
    c.beginPath(); c.moveTo(x - r, y + r * 0.7); c.lineTo(x - r, y); c.arc(x, y, r, Math.PI, 0); c.lineTo(x + r, y + r * 0.7); c.stroke(); c.globalAlpha = 1;
  }

  // ---- the page: paper + title + legend strip --------------------------------------------------------------------
  function drawPage() {
    const g = gfx;
    const dw = renderer.domElement.width || 1280; const dh = renderer.domElement.height || 720;
    const k = Math.min(1, A.texture / Math.max(dw, dh));
    const W = Math.max(64, Math.round(dw * k)); const H = Math.max(64, Math.round(dh * k));
    const cv = g.pageCanvas;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; g.tPage.dispose(); }
    const c = cv.getContext('2d');
    const u = Math.min(W, H) / 100;
    const rng = mulberry32(0xa71a5 ^ seed);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) {
      const x = rng() * W; const y = rng() * H; const r = (8 + rng() * 22) * u;
      const gr = c.createRadialGradient(x, y, 0, x, y, r);
      const light = rng() < 0.5;
      gr.addColorStop(0, light ? 'rgba(251, 246, 234, 0.16)' : 'rgba(205, 180, 134, 0.13)'); gr.addColorStop(1, light ? 'rgba(251, 246, 234, 0)' : 'rgba(205, 180, 134, 0)');
      c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.lineCap = 'round';
    const fibres = Math.round((W * H) / 520);
    for (let i = 0; i < fibres; i++) {
      const x = rng() * W; const y = rng() * H; const a = rng() * Math.PI; const l = (0.5 + rng() * 1.7) * u; const bend = (rng() - 0.5) * l * 0.6;
      c.strokeStyle = rng() < 0.55 ? `rgba(253, 249, 240, ${0.2 + rng() * 0.3})` : `rgba(176, 146, 100, ${0.1 + rng() * 0.16})`;
      c.lineWidth = Math.max(0.5, (0.05 + rng() * 0.09) * u);
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 - Math.sin(a) * bend, y + Math.sin(a) * l * 0.5 + Math.cos(a) * bend, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
    }
    for (let i = 0; i < fibres / 3; i++) { c.fillStyle = `rgba(120, 88, 56, ${0.05 + rng() * 0.12})`; c.fillRect(rng() * W, rng() * H, Math.max(1, 0.1 * u), Math.max(1, 0.1 * u)); }

    const label = (text, x, y, px, align = 'left', alpha = 1) => {
      c.save(); c.font = `600 ${px}px ${SERIF}`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = INK; c.globalAlpha = alpha;
      if ('letterSpacing' in c) c.letterSpacing = (px * 0.16).toFixed(2) + 'px';
      c.fillText(text.toUpperCase(), x, y); c.restore();
    };
    const body = (text, x, y, px, align = 'left', alpha = 0.85) => {
      c.save(); c.font = `italic ${px}px ${SERIF}`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = INK; c.globalAlpha = alpha;
      c.fillText(text, x, y); c.restore();
    };
    const caveCount = () => (progress.caveCount ? progress.caveCount() : 0);

    // the margins: a title band above, the legend band below (the map lives between)
    const margin = Math.max(10, 3.4 * u);
    const S = Math.max(9, 1.05 * u);
    const legendH = S * 3.4 + S * 0.6; // legend row + the keys line (+ headroom)
    const topH = S * 2.2;
    frame.x0 = margin; frame.y0 = topH; frame.x1 = W - margin; frame.y1 = H - margin * 0.75 - legendH;

    // the title (top band)
    label('The rooms below', W / 2, topH * 0.55, Math.max(9, 1.35 * u), 'center');
    const cave = legend.cave;
    const sub = cave && Number.isFinite(cave.x)
      ? `the dungeon of the ${cave.variant === 'mine' ? 'mine' : 'stone'} cave at (${cave.x}, ${cave.z})`
      : 'the dungeon of this cave';
    body(sub, W / 2, topH * 0.55 + Math.max(10, 1.15 * u), Math.max(7, 0.9 * u), 'center', 0.68);

    // the neat line round the map + ticks (the atlas idiom)
    const o1 = 0.55 * u;
    c.strokeStyle = INK; c.globalAlpha = 0.8; c.lineWidth = Math.max(1, 0.2 * u);
    c.strokeRect(frame.x0 - o1, frame.y0 - o1, frame.x1 - frame.x0 + o1 * 2, frame.y1 - frame.y0 + o1 * 2);
    c.globalAlpha = 0.55; c.lineWidth = Math.max(0.75, 0.08 * u);
    c.strokeRect(frame.x0, frame.y0, frame.x1 - frame.x0, frame.y1 - frame.y0);
    const tick = (frame.y1 - frame.y0) / 12;
    c.beginPath();
    for (let x = frame.x0 + tick; x < frame.x1 - 1; x += tick) { c.moveTo(x, frame.y0 - o1); c.lineTo(x, frame.y0); c.moveTo(x, frame.y1 + o1); c.lineTo(x, frame.y1); }
    for (let y = frame.y0 + tick; y < frame.y1 - 1; y += tick) { c.moveTo(frame.x0 - o1, y); c.lineTo(frame.x0, y); c.moveTo(frame.x1 + o1, y); c.lineTo(frame.x1, y); }
    c.stroke(); c.globalAlpha = 1;

    // the legend strip (bottom band): label row + icon/number row, then the keys
    const GAP = 1.1 * u;
    const items = [
      { glyph: 'rooms', label: 'Rooms', w: 3.2 * u },
      { glyph: 'torch', label: 'Torches', w: 4.2 * u },
      { glyph: 'lamp', label: 'Lamps', w: 4.2 * u },
      { glyph: 'exit', label: 'The way up', w: 4.2 * u },
      { glyph: 'caves', label: 'Caves visited', w: 4.0 * u },
    ];
    const total = items.reduce((a, it) => a + it.w, 0) + (items.length - 1) * GAP;
    let x = W / 2 - total / 2;
    const ly = frame.y1 + o1 + S * 0.42; // label baseline
    for (const it of items) {
      label(it.label, x + it.w / 2, ly, Math.max(6, S * 0.5), 'center', 0.8);
      const cy = ly + S * 0.62; // icon centre line
      if (it.glyph === 'rooms') {
        const q = S * 0.42;
        c.fillStyle = FLOOR_TONES[0]; c.globalAlpha = 1; c.fillRect(x + it.w * 0.1, cy - q / 2, q, q);
        c.strokeStyle = INK; c.globalAlpha = 0.6; c.lineWidth = Math.max(0.75, 0.07 * u); c.strokeRect(x + it.w * 0.1, cy - q / 2, q, q); c.globalAlpha = 1;
        body(`${legend.rooms}`, x + it.w * 0.6, cy + S * 0.16, Math.max(8, S * 0.72));
      } else if (it.glyph === 'torch') {
        drawFlame(c, x + it.w * 0.16, cy, S * 0.4, true);
        body(`${legend.torchLit} / ${legend.torches}`, x + it.w * 0.5, cy + S * 0.16, Math.max(8, S * 0.72));
      } else if (it.glyph === 'lamp') {
        drawLampGlyph(c, x + it.w * 0.16, cy, S * 0.34);
        body(`${legend.lampLit} / ${legend.lamps}`, x + it.w * 0.5, cy + S * 0.16, Math.max(8, S * 0.72));
      } else if (it.glyph === 'exit') {
        c.fillStyle = legend.exit ? '#b9603f' : 'rgba(90, 58, 40, 0.3)';
        c.fillRect(x + it.w * 0.1, cy - S * 0.28, S * 0.56, S * 0.56);
        c.strokeStyle = INK; c.globalAlpha = 0.7; c.lineWidth = Math.max(0.75, 0.06 * u); c.strokeRect(x + it.w * 0.1, cy - S * 0.28, S * 0.56, S * 0.56); c.globalAlpha = 1;
        body(legend.exit ? 'found' : '—', x + it.w * 0.78, cy + S * 0.16, Math.max(8, S * 0.72), 'left', legend.exit ? 1 : 0.5);
      } else if (it.glyph === 'caves') {
        drawArch(c, x + it.w * 0.2, cy, S * 0.38);
        body(`${caveCount()}`, x + it.w * 0.58, cy + S * 0.16, Math.max(8, S * 0.72));
      }
      x += it.w + GAP;
    }
    // the keys (the owner's list, SMALL print, one line under the strip)
    body('WASD moving (bewegen) · Shift schnell · Tab Karte · E einsteigen · I Invantar · V ansicht · M Musik · N Nacht', W / 2, frame.y1 + o1 + S * 1.9, Math.max(5, S * 0.42), 'center', 0.6);
    // the visited-cave names (left under the frame) — "die besuchten Höhlen"
    if (caveCount() > 0) {
      let ny = frame.y1 + o1 + S * 2.5;
      const lines = [];
      progress.eachCave((id, info) => {
        const v = info && info.variant ? (info.variant === 'mine' ? 'mine' : 'stone') : 'cave';
        const pos = info && Number.isFinite(info.x) ? `(${info.x}, ${info.z})` : '';
        lines.push(`· ${v} cave ${pos}`);
      });
      for (const line of lines.slice(0, 3)) { body(line, frame.x0, ny, Math.max(6, S * 0.54), 'left', 0.68); ny += S * 0.72; }
      if (lines.length > 3) body(`… +${lines.length - 3} more`, frame.x0, ny, Math.max(6, S * 0.54), 'left', 0.5);
    }

    g.tPage.needsUpdate = true;
    pageDirty = false;
  }

  // ---- the map: the explored rooms of this cave ------------------------------------------------------------------
  function drawMap() {
    const g = gfx;
    if (cellsDirty) readCells();
    const fa = frameAspect();
    const TW = fa >= 1 ? A.texture : Math.round(A.texture * fa);
    const TH = fa >= 1 ? Math.round(A.texture / fa) : A.texture;
    const cv = g.mapCanvas;
    if (cv.width !== TW || cv.height !== TH) { cv.width = TW; cv.height = TH; g.tMap.dispose(); }
    const span = view.tspan;
    const ppc = Math.min(A.texture * 0.06, TH / (span * 1.5));
    win.x = view.tx; win.z = view.tz; win.ppc = ppc; win.span = span; win.ok = true;
    const X = (cx) => (cx - win.x) * ppc + TW / 2;
    const Y = (cz) => (cz - win.z) * ppc + TH / 2;
    const cx0 = Math.floor(win.x - TW / 2 / ppc) - 1; const cx1 = Math.ceil(win.x + TW / 2 / ppc) + 1;
    const cz0 = Math.floor(win.z - TH / 2 / ppc) - 1; const cz1 = Math.ceil(win.z + TH / 2 / ppc) + 1;
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, TW, TH);
    const has = (cx, cz) => cells.has(key(cx, cz));
    const gen = getGen();
    const rec = (cx, cz) => { if (!gen) return null; try { return gen.get(cx, cz); } catch { return null; } };

    // faint graticule on the blank paper
    c.strokeStyle = INK; c.globalAlpha = 0.075; c.lineWidth = Math.max(0.75, ppc * 0.012);
    const stepG = ppc < 14 ? 4 : ppc < 28 ? 2 : 1;
    c.beginPath();
    for (let x = Math.ceil(cx0 / stepG) * stepG; x <= cx1; x += stepG) { c.moveTo(X(x - 0.5), 0); c.lineTo(X(x - 0.5), TH); }
    for (let z = Math.ceil(cz0 / stepG) * stepG; z <= cz1; z += stepG) { c.moveTo(0, Y(z - 0.5)); c.lineTo(TW, Y(z - 0.5)); }
    c.stroke(); c.globalAlpha = 1;

    // 1. the rooms: floors as paper squares, walls as solid ink, doorways left open
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        if (!has(cx, cz)) continue;
        const x = X(cx - 0.5); const y = Y(cz - 0.5); const sz = ppc + 0.6;
        const r = rec(cx, cz);
        if (r && r.wall) {
          c.fillStyle = WALL_TONE; c.globalAlpha = 0.92; c.fillRect(x, y, sz, sz); c.globalAlpha = 1;
          if (r.wall === 9 || r.wall === 10) { // arch (9) / door (10): the opening in the wall
            c.fillStyle = DOOR_TONE; c.fillRect(x + sz * 0.28, y + sz * 0.28, sz * 0.44, sz * 0.44);
            if (r.wall === 9) {
              c.strokeStyle = INK; c.globalAlpha = 0.6; c.lineWidth = Math.max(0.75, sz * 0.05);
              c.beginPath(); c.arc(X(cx), Y(cz), sz * 0.3, Math.PI, 0); c.stroke(); c.globalAlpha = 1;
            }
          }
        } else {
          const tone = r && r.floor ? FLOOR_TONES[r.floor % 3] : FLOOR_TONES[0];
          c.fillStyle = tone; c.globalAlpha = 0.95; c.fillRect(x, y, sz, sz); c.globalAlpha = 1;
          c.strokeStyle = INK; c.globalAlpha = 0.12; c.lineWidth = Math.max(0.5, sz * 0.02); c.strokeRect(x, y, sz, sz); c.globalAlpha = 1;
        }
      }
    }
    // a thin veil of paper keeps the print matte
    c.globalAlpha = 0.1; c.fillStyle = PAPER; c.fillRect(0, 0, TW, TH); c.globalAlpha = 1;

    // 2. the marks: torches, lamps, the way up, the traveller
    const mark = Math.max(1.1, span * 0.075) * ppc;
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        if (!has(cx, cz)) continue;
        const r = rec(cx, cz);
        if (!r) continue;
        const mx = X(cx); const my = Y(cz);
        if (r.prop) {
          if (r.prop.type === 'torch') drawFlame(c, mx, my, mark * 0.16, r.prop.lit);
          else if (r.prop.type === 'lamp') drawLampGlyph(c, mx, my, mark * 0.12);
        }
        if (r.exit) {
          // the banner (the way up): a small flag on a pole, unmistakable
          const rr = mark * 0.3;
          c.strokeStyle = INK; c.lineWidth = Math.max(1, rr * 0.18);
          c.beginPath(); c.moveTo(mx - rr * 0.6, my + rr); c.lineTo(mx - rr * 0.6, my - rr); c.stroke();
          c.fillStyle = '#b9603f'; c.beginPath(); c.moveTo(mx - rr * 0.6, my - rr); c.lineTo(mx + rr * 0.9, my - rr * 0.6); c.lineTo(mx - rr * 0.6, my - rr * 0.2); c.closePath(); c.fill();
          c.save(); c.font = `600 ${Math.max(7, mark * 0.2)}px ${SERIF}`; c.fillStyle = INK; c.globalAlpha = 0.85; c.textAlign = 'center';
          c.fillText('THE WAY UP', mx, my + rr * 2.0); c.restore();
        }
      }
    }
    const md = traveller.moveDir || { x: 0, z: -1 };
    const px = X(traveller.position.x / TILE_SIZE); const py = Y(traveller.position.z / TILE_SIZE);
    const ll = Math.hypot(md.x, md.z) || 1; const ax = md.x / ll; const az = md.z / ll;
    c.fillStyle = INK; c.globalAlpha = 0.85;
    c.beginPath();
    c.moveTo(px + ax * mark * 0.5, py + az * mark * 0.5);
    c.lineTo(px + ax * mark * 0.25 - az * mark * 0.14, py + az * mark * 0.25 + ax * mark * 0.14);
    c.lineTo(px + ax * mark * 0.25 + az * mark * 0.14, py + az * mark * 0.25 - ax * mark * 0.14);
    c.closePath(); c.fill(); c.globalAlpha = 1;
    c.fillStyle = '#b9603f'; c.beginPath(); c.arc(px, py, mark * 0.16, 0, TAU); c.fill();
    c.strokeStyle = INK; c.lineWidth = Math.max(1, mark * 0.04); c.stroke();

    g.tMap.needsUpdate = true;
    mapDirty = false;
  }

  function syncUniforms(e) {
    const U = gfx.mat.uniforms;
    const W = gfx.pageCanvas.width; const H = gfx.pageCanvas.height;
    const cpp = view.span / Math.max(1, frame.y1 - frame.y0); // cells per page pixel
    U.uView.value.set(view.x, view.z, cpp * W, cpp * H);
    U.uWin.value.set(win.x, win.z, win.ppc / gfx.mapCanvas.width, win.ppc / gfx.mapCanvas.height);
    U.uFrame.value.set(frame.x0 / W, 1 - frame.y1 / H, frame.x1 / W, 1 - frame.y0 / H);
    U.uFeather.value.set(1.5 / W, 1.5 / H);
    U.uAspect.value = W / H;
    U.uSlide.value.set(0, -(1 - e) * 2.75, (1 - e) * -0.07);
  }

  function windowStale() {
    if (!win.ok) return 2;
    const tw = gfx.mapCanvas.width / win.ppc; const thh = gfx.mapCanvas.height / win.ppc;
    const vh = view.span; const vw = vh * frameAspect();
    if (Math.abs(view.x - win.x) + vw / 2 > tw / 2 || Math.abs(view.z - win.z) + vh / 2 > thh / 2) return 2; // the view left the window
    const r = view.tspan / win.span;
    if (r < 0.62 || r > 1.25 || Math.abs(view.tx - win.x) > vw * 0.2 || Math.abs(view.tz - win.z) > vh * 0.2) return 1;
    return 0;
  }

  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  function liftCamera(e) {
    if (!follow || !follow.setPose || !basePose) return;
    if (e <= 0) { follow.setPose(basePose); return; }
    const d = basePose.distance ?? CONFIG.camera.distance; const p = basePose.pitchDeg ?? CONFIG.camera.pitchDeg;
    follow.setPose({ ...basePose, distance: d * (1 + A.lift * e), pitchDeg: p + (Math.max(p, A.liftPitch) - p) * e, driftAmp: (basePose.driftAmp || 0) * (1 - e) });
  }

  function fitView() {
    if (bounds.n > 0) {
      const cx = (bounds.x0 + bounds.x1) / 2; const cz = (bounds.z0 + bounds.z1) / 2;
      const span = clamp(Math.max(bounds.x1 - bounds.x0, bounds.z1 - bounds.z0) + A.fitPad * 2, A.minSpan, A.fitMax);
      view.x = view.tx = cx; view.z = view.tz = cz; view.span = view.tspan = span;
    } else {
      const p = traveller.position;
      view.x = view.tx = p.x / TILE_SIZE; view.z = view.tz = p.z / TILE_SIZE;
      view.span = view.tspan = 12;
    }
    clampView();
  }

  function clampView() {
    view.tspan = clamp(view.tspan, A.minSpan, A.maxSpan);
    if (bounds.n === 0) return;
    const hx = Math.max(1, bounds.x1 - bounds.x0) / 2 + 3;
    const hz = Math.max(1, bounds.z1 - bounds.z0) / 2 + 3;
    view.tx = clamp(view.tx, (bounds.x0 + bounds.x1) / 2 - hx, (bounds.x0 + bounds.x1) / 2 + hx);
    view.tz = clamp(view.tz, (bounds.z0 + bounds.z1) / 2 - hz, (bounds.z0 + bounds.z1) / 2 + hz);
  }

  function setOpen(v) {
    v = !!v;
    if (v === want || headless) return;
    want = v;
    if (v) {
      ensureGfx();
      if (t <= 0 && follow) basePose = follow.pose;
      readCells();
      computeLegend();
      drawPage(); // sets the frame
      fitView();
      drawMap();
      held.clear();
    } else {
      held.clear(); drag = null;
      if (controls && controls.clearTarget) controls.clearTarget();
    }
  }

  // ---- input (only consumed while the page is open, in the dungeon realm) -------------------------------------
  const PAN = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  let drag = null;
  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Tab') { // "Karten immer über Tab" (owner 2026-12-13) — E is the use key (reserved below)
      if (!active()) return; // the surface page owns the map above
      e.preventDefault();
      if (!e.repeat) {
        // only one paper page at a time: the chart replaces the inventory (and vice versa)
        if (ctx.game && ctx.game.inventory && ctx.game.inventory.open) ctx.game.inventory.show(false);
        api.toggle();
      }
      return;
    }
    if (!want) return;
    if (e.code === 'Escape') { e.preventDefault(); setOpen(false); return; }
    if (PAN[e.code]) { held.add(e.code); e.stopPropagation(); e.preventDefault(); return; }
    if (e.code === 'Equal' || e.code === 'NumpadAdd') { view.tspan *= 0.8; zoomIdle = 0; clampView(); } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') { view.tspan *= 1.25; zoomIdle = 0; clampView(); }
  }
  function onKeyUp(e) { held.delete(e.code); }
  function onPointerDown(e) {
    if (!want) return;
    e.stopPropagation();
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
  }
  function onPointerMove(e) {
    if (!want) return;
    e.stopPropagation();
    if (!drag) return;
    const dx = e.clientX - drag.x; const dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    const fh = ((frame.y1 - frame.y0) / Math.max(1, gfx.pageCanvas.height)) * Math.max(1, window.innerHeight);
    const k = view.span / Math.max(1, fh);
    view.tx -= dx * k; view.tz -= dy * k; clampView();
    view.x = view.tx; view.z = view.tz; // the paper follows the hand exactly
  }
  function onPointerUp(e) {
    if (!want && !drag) return;
    if (want) e.stopPropagation();
    const d = drag; drag = null;
    if (want && d && d.moved < 6) setOpen(false); // a plain click puts the map away
  }
  function onWheel(e) {
    if (!want) return;
    e.preventDefault();
    view.tspan *= Math.exp(clamp(e.deltaY, -240, 240) * 0.0016); zoomIdle = 0; clampView();
  }
  function onBlur() { held.clear(); drag = null; }
  if (!headless) {
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerUp, true);
    window.addEventListener('wheel', onWheel, { passive: false, capture: true });
    window.addEventListener('blur', onBlur);
  }

  function refresh(force) {
    if (!gfx) return;
    if (pageDirty) drawPage();
    if (mapDirty || force) drawMap();
  }

  const api = {
    /** True from the key press that opens the page until the one that closes it (walking input is ignored). */
    get open() { return want; },
    /** 0 closed .. 1 fully open (eased). */
    get amount() { return ease(t); },
    toggle() { if (!active() && !want) return want; setOpen(!want); return want; },
    show(v = true) { if (v && !active()) return; setOpen(v); },
    /** Redraw the page and the map now (they otherwise redraw only when progress changes while open). */
    redraw() { if (!gfx) return; pageDirty = true; mapDirty = true; refresh(true); },
    update(dt) {
      if (!gfx || (!want && t <= 0)) return; // closed: nothing to do
      const before = t;
      t = clamp(t + (want ? dt : -dt) / Math.max(0.05, A.duration), 0, 1);
      if (t !== before || (t > 0 && t < 1)) liftCamera(ease(t));
      if (t <= 0) { basePose = null; return; }
      if (!want) return;
      // pan / zoom
      if (held.size) {
        let px = 0; let pz = 0;
        for (const k of held) { px += PAN[k][0]; pz += PAN[k][1]; }
        view.tx += px * view.span * A.panSpeed * dt; view.tz += pz * view.span * A.panSpeed * dt; clampView();
      }
      clampView();
      const k = 1 - Math.exp(-dt * 14);
      view.x += (view.tx - view.x) * k; view.z += (view.tz - view.z) * k; view.span += (view.tspan - view.span) * k;
      zoomIdle += dt;
      refresh(false);
      const stale = windowStale();
      if (stale === 2 || (stale === 1 && zoomIdle > 0.18 && !drag && !held.size)) drawMap();
    },
    /** Finish the transition at once (captures). */
    settle() {
      if (!gfx) return;
      t = want ? 1 : 0;
      clampView();
      liftCamera(t);
      if (!want) basePose = null;
      view.x = view.tx; view.z = view.tz; view.span = view.tspan;
      if (want) { refresh(false); if (windowStale()) drawMap(); }
    },
    /** Draw the page over the finished frame (called by main.js right after post.render). Free while closed. */
    render() {
      if (!gfx || t <= 0) return;
      syncUniforms(ease(t));
      const prevTarget = renderer.getRenderTarget();
      const prevAuto = renderer.autoClear;
      renderer.setRenderTarget(null);
      renderer.autoClear = false;
      renderer.render(gfx.scene, gfx.cam);
      renderer.autoClear = prevAuto;
      renderer.setRenderTarget(prevTarget);
    },
    /** Debug / checks: the view and the helper canvases. */
    get view() { return view; },
    dispose() {
      for (const off of offs) off();
      if (!headless) {
        window.removeEventListener('keydown', onKeyDown, true);
        window.removeEventListener('keyup', onKeyUp, true);
        window.removeEventListener('pointerdown', onPointerDown, true);
        window.removeEventListener('pointermove', onPointerMove, true);
        window.removeEventListener('pointerup', onPointerUp, true);
        window.removeEventListener('pointercancel', onPointerUp, true);
        window.removeEventListener('wheel', onWheel, { capture: true });
        window.removeEventListener('blur', onBlur);
      }
      if (basePose && follow) follow.setPose(basePose);
      if (gfx) { gfx.tPage.dispose(); gfx.tMap.dispose(); gfx.geo.dispose(); gfx.mat.dispose(); gfx = null; }
      want = false; t = 0;
    },
  };
  void quality;
  return api;
}
