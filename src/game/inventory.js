// The INVENTORY page (WP-2026-12-13-FEAT-UI-inventory-I-key): I = Invantar — the owner's key for
// "das, was wir eingesammelt haben". It was the chart's legend ("liegt momentan unter der karte");
// this page takes it over under one key, in BOTH realms (above and below the save is one).
//
// Same paper-page idiom as the charts (I3): one screen quad after the post chain + ONE canvas
// texture (cream cardstock, ink, the keepsake glyphs drawn by atlasmap's scrapShape — the same
// shapes as the legend), redrawn only when it opens, progress changes, or the view resizes.
// I opens / closes it; Escape closes it; only one paper page at a time (the charts and the
// inventory replace each other). Cost while closed: nothing (no object, no draw call).
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { bus } from '../core/events.js';
import { mulberry32 } from '../core/rng.js';
import { SCRAP_IDS, SCRAPS } from './catalog.js';
import { scrapShape } from './atlasmap.js'; // the keepsake glyphs (single source of the shapes)

const INK = '#5a3a28';
const SERIF = "Georgia, 'Times New Roman', serif";
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** The inventory's content contract — pure, so it is testable without a renderer:
 *  keepsakes by kind (and total), lamps lit, lighthouses lit, the visited caves, cells explored. */
export function inventoryContent(progress) {
  const s = progress.summary();
  const keys = progress.lanternKeys ? progress.lanternKeys() : [];
  const lighthouses = keys.filter((k) => k.indexOf('lh:') === 0).length;
  const lamps = Math.max(0, (s.lanterns || 0) - lighthouses);
  const scraps = { ...(s.scraps || {}) };
  let scrapsTotal = 0; for (const k in scraps) scrapsTotal += scraps[k] || 0;
  const caves = [];
  if (progress.eachCave) progress.eachCave((id, info) => caves.push({ id, info: info || {} }));
  return {
    scraps, scrapsTotal, lamps, lighthouses, caves,
    cells: s.cells || 0,
    empty: scrapsTotal + lamps + lighthouses + caves.length === 0,
  };
}

export function createInventory(ctx) {
  const { renderer, follow, progress, seed, daynight } = ctx;
  const A = { duration: 0.6, lift: 0.6, liftPitch: 74, texture: 2048, ...((CONFIG.game && CONFIG.game.inventory) || {}) };
  const P = CONFIG.palette || {};
  const PAPER = P.paper || '#efe0c2';
  const headless = typeof document === 'undefined' || !renderer;

  // ---- state ---------------------------------------------------------------------------------------------------
  let want = false; // target: open?
  let t = 0; // 0 closed .. 1 open
  let basePose = null; // the follow pose to return to
  let pageDirty = true;
  let night = 0; // 0 day .. 1 night (the page light follows the world's)
  const nightGoal = () => (daynight && daynight.night ? 1 : 0);

  // the page is the collected stuff: redraw on everything that can change it
  const offs = [
    bus.on('game:collect', () => { pageDirty = true; }),
    bus.on('game:lantern', () => { pageDirty = true; }),
    bus.on('game:cave-visited', () => { pageDirty = true; }),
    bus.on('game:reset', () => { pageDirty = true; }),
    bus.on('resize', () => { pageDirty = true; }),
  ];

  // ---- GPU object (created on first open) -----------------------------------------------------------------------
  let gfx = null;
  function ensureGfx() {
    if (gfx || headless) return gfx;
    const pageCanvas = document.createElement('canvas');
    const mk = (c) => {
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.NoColorSpace;
      tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    };
    const tPage = mk(pageCanvas);
    const geo = new THREE.BufferGeometry();
    // the page (y -1..1) plus a strip above it that carries the shadow of its leading edge — the charts' quad
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1.2, -1.2, 0, 1.2, -1.2, 0, 1.2, 1.5, 0, -1.2, -1.2, 0, 1.2, 1.5, 0, -1.2, 1.5, 0], 3));
    const mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
      uniforms: {
        tPage: { value: tPage }, uPaper: { value: new THREE.Color(PAPER) },
        uNight: { value: 0 }, uAspect: { value: 1 },
        uSlide: { value: new THREE.Vector3() },
      },
      // the charts' vertex shader: the page slides in from below, the strip above is its shadow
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
      // the charts' paper shading without the map window: tooth, the light pool, the lantern-lit night
      fragmentShader: /* glsl */ `
        uniform sampler2D tPage; uniform vec3 uPaper; uniform float uNight; uniform float uAspect;
        varying vec2 vUv;
        float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main() {
          if (vUv.y > 1.0 || vUv.x < 0.0 || vUv.x > 1.0 || vUv.y < 0.0) {
            float d = max(max(vUv.y - 1.0, 0.0) / 0.25, max(max(-vUv.x, vUv.x - 1.0), -vUv.y) / 0.1);
            float a = clamp(1.0 - d, 0.0, 1.0);
            gl_FragColor = vec4(0.07, 0.04, 0.02, a * a * 0.5);
            return;
          }
          vec3 col = texture2D(tPage, vUv).rgb;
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
    gfx = { pageCanvas, tPage, geo, mat, scene, cam };
    return gfx;
  }

  // ---- ink helpers (the charts' label / numeral / glyph idiom) ---------------------------------------------------
  function drawLampGlyph(c, x, y, r) {
    const g = c.createRadialGradient(x, y, 0, x, y, r * 3);
    g.addColorStop(0, 'rgba(255, 196, 90, 0.75)'); g.addColorStop(1, 'rgba(255, 196, 90, 0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3, 0, TAU); c.fill();
    c.fillStyle = '#ffc45a'; c.strokeStyle = INK; c.lineWidth = Math.max(0.75, r * 0.3);
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
  }
  function drawTowerGlyph(c, x, y, s) {
    c.save(); c.translate(x, y); c.fillStyle = '#e8ddc4'; c.strokeStyle = INK; c.lineWidth = Math.max(0.75, s * 0.09);
    c.beginPath(); c.moveTo(-s * 0.3, s * 0.6); c.lineTo(s * 0.3, s * 0.6); c.lineTo(s * 0.2, -s * 0.35); c.lineTo(-s * 0.2, -s * 0.35); c.closePath(); c.fill(); c.stroke();
    drawLampGlyph(c, 0, -s * 0.45, s * 0.2);
    c.restore();
  }
  function drawArchGlyph(c, x, y, r) {
    c.fillStyle = 'rgba(38, 24, 16, 0.92)';
    c.beginPath(); c.moveTo(x - r, y + r * 0.7); c.lineTo(x - r, y); c.arc(x, y, r, Math.PI, 0); c.lineTo(x + r, y + r * 0.7); c.closePath(); c.fill();
    c.strokeStyle = INK; c.globalAlpha = 0.8; c.lineWidth = Math.max(0.75, r * 0.14);
    c.beginPath(); c.moveTo(x - r, y + r * 0.7); c.lineTo(x - r, y); c.arc(x, y, r, Math.PI, 0); c.lineTo(x + r, y + r * 0.7); c.stroke(); c.globalAlpha = 1;
  }

  // ---- the page: paper, frame, the gathered list -----------------------------------------------------------------
  function drawPage() {
    const g = gfx;
    const dw = renderer.domElement.width || 1280; const dh = renderer.domElement.height || 720;
    const k = Math.min(1, A.texture / Math.max(dw, dh));
    const W = Math.max(64, Math.round(dw * k)); const H = Math.max(64, Math.round(dh * k));
    const cv = g.pageCanvas;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; g.tPage.dispose(); }
    const c = cv.getContext('2d');
    const u = Math.min(W, H) / 100;
    const rng = mulberry32(0x1a71 ^ seed);
    // cream cardstock: mottling, fibres, specks — the charts' paper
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

    // the neatline (the charts' double rule)
    const margin = 4 * u;
    const f = { x0: margin, y0: margin, x1: W - margin, y1: H - margin };
    c.strokeStyle = INK; c.globalAlpha = 0.8; c.lineWidth = Math.max(1, 0.2 * u);
    const o1 = 0.55 * u;
    c.strokeRect(f.x0 - o1, f.y0 - o1, f.x1 - f.x0 + o1 * 2, f.y1 - f.y0 + o1 * 2);
    c.globalAlpha = 0.55; c.lineWidth = Math.max(0.75, 0.08 * u);
    c.strokeRect(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0);
    c.globalAlpha = 1;

    // ink text helpers (the charts' lettering)
    const label = (text, x, y, px, align = 'center', alpha = 0.72) => {
      c.save(); c.font = `600 ${px}px ${SERIF}`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = INK; c.globalAlpha = alpha;
      if ('letterSpacing' in c) c.letterSpacing = (px * 0.18).toFixed(2) + 'px';
      c.fillText(text.toUpperCase(), x, y); c.restore();
    };
    const numeral = (text, x, y, px, align = 'center') => {
      c.save(); c.font = `italic ${px}px ${SERIF}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = INK; c.globalAlpha = 0.86;
      c.fillText(String(text), x, y); c.restore();
    };
    const small = (text, x, y, px, alpha = 0.6) => {
      c.save(); c.font = `italic ${px}px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = INK; c.globalAlpha = alpha;
      c.fillText(text, x, y); c.restore();
    };

    const cx = W / 2;
    // ---- the heading
    label('Invantar', cx, f.y0 + 9 * u, Math.max(13, 3.4 * u), 'center', 0.9);
    small('what the world has given', cx, f.y0 + 12.4 * u, Math.max(8, 1.35 * u), 0.62);
    c.strokeStyle = INK; c.globalAlpha = 0.4; c.lineWidth = Math.max(0.75, 0.08 * u);
    c.beginPath(); c.moveTo(cx - 9 * u, f.y0 + 14 * u); c.lineTo(cx + 9 * u, f.y0 + 14 * u); c.stroke(); c.globalAlpha = 1;

    const content = inventoryContent(progress);
    let y = f.y0 + 20 * u;

    // ---- keepsakes: one glyph per kind, its count, its name (the legend's row, room to breathe)
    label('Keepsakes', cx, y, Math.max(8, 1.25 * u), 'center', 0.72);
    const SP = Math.min(7.4 * u, (f.x1 - f.x0 - 4 * u) / SCRAP_IDS.length);
    const gcy = y + 5.2 * u;
    SCRAP_IDS.forEach((id, i) => {
      const n = content.scraps[id] || 0;
      const ix = cx + (i - (SCRAP_IDS.length - 1) / 2) * SP;
      c.save(); if (!n) c.globalAlpha = 0.32; scrapShape(c, id, gcy, 1.5 * u); c.restore();
      numeral(n, ix, gcy + 3.6 * u, Math.max(9, 1.7 * u));
      small((SCRAPS[id] && SCRAPS[id].name) || id, ix, gcy + 5.4 * u, Math.max(6, 0.95 * u), n ? 0.6 : 0.4);
    });
    y = gcy + 8 * u;

    // ---- the lights: lamps + lighthouses on one row (the legend's two rows, side by side)
    label('Lights', cx, y, Math.max(8, 1.25 * u), 'center', 0.72);
    const lcy = y + 4.6 * u;
    c.save(); if (!content.lamps) c.globalAlpha = 0.32; drawLampGlyph(c, cx - 12 * u, lcy, 1.15 * u); c.restore();
    numeral(content.lamps, cx - 9 * u, lcy, Math.max(10, 1.9 * u));
    small('lamps', cx - 12 * u, lcy + 2.9 * u, Math.max(6, 0.95 * u), content.lamps ? 0.6 : 0.4);
    c.strokeStyle = INK; c.globalAlpha = 0.22; c.lineWidth = Math.max(0.75, 0.07 * u);
    c.beginPath(); c.moveTo(cx, y + 1.2 * u); c.lineTo(cx, lcy + 2.4 * u); c.stroke(); c.globalAlpha = 1;
    c.save(); if (!content.lighthouses) c.globalAlpha = 0.32; drawTowerGlyph(c, cx + 12 * u, lcy, 2.1 * u); c.restore();
    numeral(content.lighthouses, cx + 9 * u, lcy, Math.max(10, 1.9 * u), 'right');
    small('lighthouses', cx + 12 * u, lcy + 2.9 * u, Math.max(6, 0.95 * u), content.lighthouses ? 0.6 : 0.4);
    y = lcy + 6.4 * u;

    // ---- the caves visited: the arch, the count, then each one by name and place
    label('Caves visited', cx, y, Math.max(8, 1.25 * u), 'center', 0.72);
    const ccy = y + 4.6 * u;
    c.save(); if (!content.caves.length) c.globalAlpha = 0.32; drawArchGlyph(c, cx - 9 * u, ccy - 0.3 * u, 1.3 * u); c.restore();
    numeral(content.caves.length, cx - 6 * u, ccy, Math.max(10, 1.9 * u), 'right');
    y = ccy + 4 * u;
    for (const cv2 of content.caves) {
      const v = cv2.info && cv2.info.variant === 'mine' ? 'mine' : 'stone';
      small(`${v} cave · (${cv2.info.x}, ${cv2.info.z})`, cx, y, Math.max(7, 1.15 * u), 0.68);
      y += 2.15 * u;
    }

    // ---- the footnotes
    if (content.empty) small('nothing yet — the world gives, as you walk and sail', cx, H / 2 + 10 * u, Math.max(9, 1.7 * u), 0.62);
    small(`${content.cells} cells explored · Tab the chart · Esc close`, cx, f.y1 - 2.4 * u, Math.max(7, 1.05 * u), 0.5);

    g.tPage.needsUpdate = true;
    pageDirty = false;
  }

  // ---- open / close (the charts' transition: the page slides in, the camera lifts) --------------------------------
  function liftCamera(e) {
    if (!follow || !follow.setPose || !basePose) return;
    if (e <= 0) { follow.setPose(basePose); return; }
    const d = basePose.distance ?? CONFIG.camera.distance; const p = basePose.pitchDeg ?? CONFIG.camera.pitchDeg;
    follow.setPose({ ...basePose, distance: d * (1 + A.lift * e), pitchDeg: p + (Math.max(p, A.liftPitch) - p) * e, driftAmp: (basePose.driftAmp || 0) * (1 - e) });
  }

  function setOpen(v) {
    v = !!v;
    if (v === want || headless) return;
    want = v;
    if (v) {
      ensureGfx();
      if (t <= 0 && follow) basePose = follow.pose;
      night = t > 0 ? night : nightGoal();
      drawPage();
    }
  }

  // ---- input (I opens / closes; Escape closes; only while open the page eats other keys) ---------------------------
  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyI') {
      e.preventDefault();
      if (!e.repeat) {
        // only one paper page at a time: the inventory replaces the open chart
        const g = ctx.game;
        if (g && g.atlasmap && g.atlasmap.open) g.atlasmap.show(false);
        if (g && g.dungeonmap && g.dungeonmap.open) g.dungeonmap.show(false);
        setOpen(!want);
      }
      return;
    }
    if (!want) return;
    if (e.code === 'Escape') { e.preventDefault(); setOpen(false); }
  }
  if (!headless) window.addEventListener('keydown', onKeyDown, true);

  function refresh() {
    if (!gfx || !pageDirty) return;
    drawPage();
  }

  const api = {
    /** True from the key press that opens the page until the one that closes it (walking input is ignored). */
    get open() { return want; },
    /** 0 closed .. 1 fully open (eased). */
    get amount() { return ease(t); },
    toggle() { setOpen(!want); return want; },
    show(v = true) { setOpen(v); },
    /** Redraw the page now (it otherwise redraws only when progress changes while open). */
    redraw() { if (!gfx) return; pageDirty = true; refresh(); },
    update(dt) {
      if (!gfx || (!want && t <= 0)) return; // closed: nothing to do
      const before = t;
      t = clamp(t + (want ? dt : -dt) / Math.max(0.05, A.duration), 0, 1);
      if (t !== before || (t > 0 && t < 1)) liftCamera(ease(t));
      if (t <= 0) { basePose = null; return; }
      night += (nightGoal() - night) * Math.min(1, dt * 3.5);
      refresh();
    },
    /** Finish the transition at once (captures). */
    settle() {
      if (!gfx) return;
      t = want ? 1 : 0;
      night = nightGoal();
      liftCamera(t);
      if (!want) basePose = null;
      if (want) refresh();
    },
    /** Draw the page over the finished frame (called by main.js right after post.render). Free while closed. */
    render() {
      if (!gfx || t <= 0) return;
      const e = ease(t);
      const U = gfx.mat.uniforms;
      U.uSlide.value.set(0, -(1 - e) * 2.75, (1 - e) * -0.07);
      U.uNight.value = night;
      U.uAspect.value = gfx.pageCanvas.width / Math.max(1, gfx.pageCanvas.height);
      const prevTarget = renderer.getRenderTarget();
      const prevAuto = renderer.autoClear;
      renderer.setRenderTarget(null);
      renderer.autoClear = false;
      renderer.render(gfx.scene, gfx.cam);
      renderer.autoClear = prevAuto;
      renderer.setRenderTarget(prevTarget);
    },
    dispose() {
      for (const off of offs) off();
      if (!headless) window.removeEventListener('keydown', onKeyDown, true);
      if (basePose && follow) follow.setPose(basePose);
      if (gfx) { gfx.tPage.dispose(); gfx.geo.dispose(); gfx.mat.dispose(); gfx = null; }
      want = false; t = 0;
    },
  };
  return api;
}
